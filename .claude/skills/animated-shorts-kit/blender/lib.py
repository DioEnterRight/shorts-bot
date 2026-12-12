"""Shared helpers for the kit's Blender asset generators (headless, bpy).

Every generator builds stylised low-poly-but-smooth assets in the reference reel's look (bevelled edges, soft
highlights, flat base colours, gold trims, emissive screens), exports one GLB per variant into
code/public/models/blend/<family>/<id>.glb and (optionally) renders a preview still.

Scale: kit metres, a standing person card = 1.5 m. Y is up after export (glTF).
Rules (budget): hero vehicles <= 40k triangles (reel detail: rivets, pipes, lathed domes), props <= 8k,
small props <= 2k, backdrops (forest hills) <= 90k. No textures, no Draco
(the kit's GLTFLoader has no Draco decoder); colours are material base colours, glows are emissive.
"""

import contextlib
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

SKILL = Path(__file__).resolve().parent.parent
OUT = SKILL / "code" / "public" / "models" / "blend"
CAT = SKILL / "blender" / "catalog"

# ---------- scene ----------


def reset():
    """build in a scene of its own, '_gen' (shown in the open Blender window while it builds); other scenes (the
    'Showcase' library display) are never touched. No factory reload (that would unload the MCP add-on)."""
    s = bpy.data.scenes.get("_gen") or bpy.data.scenes.new("_gen")
    win = bpy.context.window
    if win and win.scene != s:
        win.scene = s
    for o in list(s.objects):
        bpy.data.objects.remove(o)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.lights, bpy.data.cameras, bpy.data.worlds):
        for x in list(coll):
            if x.users == 0:
                coll.remove(x)
    s.unit_settings.system = "METRIC"
    s.unit_settings.scale_length = 1.0
    MATS.clear()
    PARTS.clear()
    _STACK.clear()
    _BMS.clear()


# ---------- moving parts (owner rule: doors open, wheels roll, turrets aim) ----------
# with lib.part("door", kind="hinge", pivot=(x, y, z), axis=(0, 0, 1), lo=0, hi=-100): everything built inside the block
# (lib primitives, bpy.ops objects, Bm/K builder geometry) becomes one separate node of the GLB, its origin on the pivot,
# parented to the body (or to the enclosing part: a barrel inside a turret block turns with the turret). Coordinates are
# the generator's Blender ones (Z up). The kit (kits/models/Model.tsx) drives the nodes from a per-frame pose.
#   kind   value the kit takes                               kit maths
#   spin   drive metres (group 'wheel') or turns (rotors)     angle = drive / radius + turns * 2pi about axis
#   track  drive metres (needs a 'roll' shape key = links shifted one link back, see shape_from)  morph = frac(drive / pitch)
#   hinge  0 closed .. 1 open (doors, lids, hatches, shutters)  angle = lo + v * (hi - lo) degrees about axis
#   turn   degrees, clamped lo..hi (turret yaw, barrel pitch, steering)  angle = v about axis
#   slide  0 .. 1 (drawers, sliding doors, barrier arms)      offset = v * hi metres along axis
# axis = the direction a POSITIVE value turns about (right hand) or slides along. Vehicles face +X (front), so a wheel
# rolls forward for positive drive about +Y, a turret yaws left about +Z, a barrel pitches UP about -Y.
PARTS = []  # [{id, name, kind, group, pivot, axis, lo, hi, radius, pitch, parent}]
_STACK = []  # open part blocks: [(id, objects present when it opened)]
_BMS = []  # live Bm builders (their part geometry is emitted when a block closes)
KINDS = ("spin", "track", "hinge", "turn", "slide")


def _pname(s):
    return "".join(c if c.isalnum() else "_" for c in str(s).lower()).strip("_") or "part"


class part:
    """context manager: geometry built inside is a separate movable node (see the table above)"""

    def __init__(self, name, kind="hinge", pivot=None, axis=(0, 0, 1), lo=0.0, hi=90.0, group=None, radius=None, pitch=None, parent=None):
        assert kind in KINDS, kind
        name = _pname(name)
        assert name not in {p["name"] for p in PARTS}, f"part {name} twice"
        self.rec = {
            "id": len(PARTS) + 1,
            "name": name,
            "kind": kind,
            "group": _pname(group or name.rstrip("0123456789_").split("_")[0]),
            "pivot": tuple(pivot) if pivot is not None else None,
            "axis": tuple(Vector(axis).normalized()),
            "lo": lo,
            "hi": hi,
            "radius": radius,
            "pitch": pitch,
            "parent": parent if parent is not None else (_STACK[-1][0] if _STACK else 0),
        }
        if isinstance(parent, str):
            self.rec["parent"] = next(p["id"] for p in PARTS if p["name"] == _pname(parent))
        PARTS.append(self.rec)

    def __enter__(self):
        _sync()
        _STACK.append((self.rec["id"], {o.as_pointer() for o in bpy.data.objects}))
        return self

    def __exit__(self, *exc):
        _sync()
        pid = self.rec["id"]
        for b in _BMS:
            pb = getattr(b, "_pbm", {}).pop(pid, None)
            if pb is not None and len(pb.faces):
                me = bpy.data.meshes.new(f"p{pid}")
                bmesh.ops.recalc_face_normals(pb, faces=pb.faces)
                pb.to_mesh(me)
                for m in b.mats:
                    me.materials.append(m)
                o = bpy.data.objects.new(f"p{pid}", me)
                bpy.context.collection.objects.link(o)
                o["kit_part"] = pid
            if pb is not None:
                pb.free()
        _STACK.pop()
        return False


def _sync():
    """tag objects created inside open part blocks (innermost first) with their part id"""
    for pid, before in reversed(_STACK):
        for o in bpy.data.objects:
            if "kit_part" not in o and o.as_pointer() not in before:
                o["kit_part"] = pid


def cur_part():
    return _STACK[-1][0] if _STACK else 0


def shape_from(base, shifted, key="roll"):
    """give 'base' a shape key whose vertices are 'shifted's (built by the same calls in the same order, e.g. a track
    with every link moved one link along the loop), then delete 'shifted'"""
    a, b = base.data.vertices, shifted.data.vertices
    assert len(a) == len(b), f"shape {key}: {len(a)} vs {len(b)} verts"
    base.shape_key_add(name="Basis", from_mix=False)
    k = base.shape_key_add(name=key, from_mix=False)
    for i, v in enumerate(b):
        k.data[i].co = v.co
    bpy.data.objects.remove(shifted)
    return base


# ---------- materials ----------
MATS = {}


def hexrgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def mat(color, rough=0.55, metal=0.0, emit=None, strength=2.0, name=None):
    """cached Principled material; color/emit = '#rrggbb'"""
    key = (color, rough, metal, emit, strength)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(name or f"m_{color.lstrip('#')}_{len(MATS)}")
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = hexrgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = hexrgb(emit)
        b.inputs["Emission Strength"].default_value = strength
    MATS[key] = m
    return m


# ---------- primitives (each returns the object, material assigned, bevel added) ----------


def _finish(o, m, bevel=0.0, seg=2, smooth=True):
    o.data.materials.append(m)
    if bevel > 0:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = seg
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(35)
        b.harden_normals = True
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
        w = o.modifiers.new("wn", "WEIGHTED_NORMAL")
        w.keep_sharp = True
    return o


def box(size, loc, m, bevel=0.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, m, bevel)


def cyl(r, h, loc, m, rot=(0, 0, 0), seg=28, bevel=0.02, r2=None):
    """cylinder (or cone frustum if r2) of height h along its local Z"""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    return _finish(bpy.context.object, m, bevel)


def sphere(r, loc, m, seg=24, rings=12, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, m, 0)


def mesh_from(verts, faces, m, name="mesh", bevel=0.0, smooth=False):
    import bmesh

    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    if len(faces) > 1:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return _finish(o, m, bevel, smooth=smooth)


def roof(w, d, h, loc, m, over=0.25, bevel=0.03):
    """gable roof prism: ridge along X (length w), slopes to +/-Y (depth d), overhang 'over'"""
    x, y, z = loc
    W, D = w / 2 + over, d / 2 + over
    v = [(x - W, y - D, z), (x + W, y - D, z), (x + W, y + D, z), (x - W, y + D, z), (x - W, y, z + h), (x + W, y, z + h)]
    f = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
    return mesh_from(v, f, m, "roof", bevel)


def gable(w, h, loc, m, y=0.0):
    """triangular wall under a gable roof (in the XZ plane at depth y)"""
    x, _, z = loc
    v = [(x - w / 2, y, z), (x + w / 2, y, z), (x, y, z + h)]
    return mesh_from(v, [(0, 1, 2)], m, "gable")


def window(loc, size, face, glass, frame, lit=None):
    """window on a wall: face = '+x','-x','+y','-y'; glass pane + frame + cross bars (lit = emissive pane)"""
    x, y, z = loc
    w, h = size
    pane = lit or glass
    thin = 0.04
    if face in ("+y", "-y"):
        s = 1 if face == "+y" else -1
        P = [
            box((w, thin, h), (x, y + s * 0.01, z), pane, 0.0),
            box((w + 0.12, thin * 1.5, 0.08), (x, y + s * 0.03, z - h / 2), frame, 0.01),
            box((w + 0.12, thin * 1.5, 0.08), (x, y + s * 0.03, z + h / 2), frame, 0.01),
            box((0.06, thin * 1.5, h), (x, y + s * 0.03, z), frame, 0.0),
            box((0.06, thin * 1.5, h), (x - w / 2, y + s * 0.03, z), frame, 0.0),
            box((0.06, thin * 1.5, h), (x + w / 2, y + s * 0.03, z), frame, 0.0),
        ]
    else:
        s = 1 if face == "+x" else -1
        P = [
            box((thin, w, h), (x + s * 0.01, y, z), pane, 0.0),
            box((thin * 1.5, w + 0.12, 0.08), (x + s * 0.03, y, z - h / 2), frame, 0.01),
            box((thin * 1.5, w + 0.12, 0.08), (x + s * 0.03, y, z + h / 2), frame, 0.01),
            box((thin * 1.5, 0.06, h), (x + s * 0.03, y, z), frame, 0.0),
            box((thin * 1.5, 0.06, h), (x + s * 0.03, y - w / 2, z), frame, 0.0),
            box((thin * 1.5, 0.06, h), (x + s * 0.03, y + w / 2, z), frame, 0.0),
        ]
    return P


def shell(scale, loc, m, thick=0.05, seg=32, rings=16, keep_below=0.0):
    """open bowl: the lower part of a scaled sphere (z < keep_below in unit space), solidified (boat hulls, bowls, pots)"""
    import bmesh

    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc)
    o = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > keep_below + 1e-4], context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    s = o.modifiers.new("solid", "SOLIDIFY")
    s.thickness = thick
    return _finish(o, m, 0)


def torus(R, r, loc, m, rot=(0, 0, 0), seg=32, mseg=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=mseg, location=loc, rotation=rot)
    return _finish(bpy.context.object, m, 0)


def wheel(r, w, loc, m_tire, m_hub, spokes=10, rot=(math.pi / 2, 0, 0), rim=None):
    """open spoked wheel, axle along Y: painted rim ring + dark steel tyre + spokes + hub (see-through like the reel)"""
    parts = [torus(r * 0.88, max(r * 0.085, w * 0.45), loc, m_tire, rot=rot, seg=36, mseg=8)]
    parts.append(torus(r * 0.975, r * 0.035, loc, rim or m_tire, rot=rot, seg=36, mseg=6))
    parts.append(cyl(r * 0.2, w * 1.5, loc, m_hub, rot=rot, seg=16, bevel=0.01))
    parts.append(cyl(r * 0.3, w * 0.8, loc, m_tire, rot=rot, seg=20, bevel=0.01))
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        o = box((0.055 * r, w * 0.55, r * 1.62), loc, m_tire, bevel=0.0)
        o.rotation_euler = (0, a, 0)
        parts.append(o)
    return parts


def rod(p1, p2, r, m, seg=8, square=False):
    """cylinder (or square bar) from point p1 to p2"""
    a, b = Vector(p1), Vector(p2)
    d = b - a
    q = d.to_track_quat("Z", "Y")
    if square:
        o = box((r * 2, r * 2, d.length), (a + b) / 2, m, bevel=0.0)
    else:
        o = cyl(r, d.length, (a + b) / 2, m, seg=seg, bevel=0.0)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = q
    return o


def lumps(n, center, spread, r, m, seed=1, flat=0.6):
    """a heap of n squashed spheres (coal, snow, rocks, sacks of grain)"""
    import random

    rnd = random.Random(seed)
    out = []
    cx, cy, cz = center
    sx, sy = spread
    for i in range(n):
        x, y = cx + rnd.uniform(-sx, sx), cy + rnd.uniform(-sy, sy)
        k = 1 - 0.5 * (abs(x - cx) / sx + abs(y - cy) / sy) / 2
        rr = r * rnd.uniform(0.6, 1.1)
        out.append(sphere(rr, (x, y, cz + rr * flat * k), m, 10, 6, scale=(1, 1, flat)))
    return out


def join(objs, name):
    """join into one mesh (modifiers applied). Part objects (lib.part blocks) are left out of a body join and stay
    separate nodes; a join of objects that all belong to one part keeps that part"""
    _sync()
    objs = [o for o in objs if o]
    tags = {o.get("kit_part", 0) for o in objs}
    if len(tags) > 1:
        objs = [o for o in objs if not o.get("kit_part")]
        if not objs:
            raise ValueError(f"join {name}: only part objects of different parts")
    return _join(objs, name)


def _join(objs, name):
    if len(objs) == 1:
        o = objs[0]
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            with contextlib.suppress(Exception):  # a modifier Blender cannot apply is dropped with the join
                bpy.ops.object.modifier_apply(modifier=md.name)
        o.name = name
        return o
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # apply modifiers first so bevel/normals survive the join
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            with contextlib.suppress(Exception):  # a modifier Blender cannot apply is dropped with the join
                bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs:
        o.select_set(True)
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


def floor_origin(o):
    """origin at the bottom centre (kit places models by floor position)"""
    bpy.context.view_layer.update()
    vs = [o.matrix_world @ v.co for v in o.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    for v, w in zip(o.data.vertices, vs):
        v.co = w - c
    o.matrix_world.identity()
    o.data.update()
    bpy.context.view_layer.update()
    return mx - mn


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


# ---------- export + catalog ----------


def _bake(o):
    """modifiers applied, object transform baked into the mesh (and its shape keys), object at identity"""
    _join([o], o.name)
    o.data.transform(o.matrix_world, shape_keys=True)
    o.matrix_world = Matrix.Identity(4)


def gl_axis(a):
    """Blender (Z up) direction -> glTF/kit (Y up) direction"""
    return [round(a[0], 5), round(a[2], 5), round(-a[1], 5)]


def export(o, family, vid, meta):
    """one variant -> GLB + catalog line; returns the catalog dict. The body o is the root node; every lib.part block
    is a child node (or grandchild, under its parent part) with its origin on the pivot and kit_* extras the kit reads"""
    _sync()
    while _STACK:
        _STACK.pop()
    nodes = {}
    for p in PARTS:
        ps = [x for x in bpy.context.scene.objects if x.type == "MESH" and x.get("kit_part") == p["id"]]
        if ps:
            nodes[p["id"]] = _join(ps, "p_" + p["name"])
        else:
            print("WARN part", p["name"], "has no geometry", vid)
    allo = [o] + list(nodes.values())
    for x in allo:
        _bake(x)
    bpy.context.view_layer.update()
    vs = [v.co for x in allo for v in x.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    size = mx - mn
    o.data.transform(Matrix.Translation(-c), shape_keys=True)
    piv = {0: Vector((0, 0, 0))}
    for p in PARTS:
        po = nodes.get(p["id"])
        if not po:
            continue
        if p["pivot"] is not None:
            pv = Vector(p["pivot"])
        else:  # default pivot: the part's bounding-box centre (wheels, rotors)
            pts = [v.co for v in po.data.vertices]
            pv = Vector([(min(q[i] for q in pts) + max(q[i] for q in pts)) / 2 for i in range(3)])
        po.data.transform(Matrix.Translation(-pv), shape_keys=True)
        piv[p["id"]] = pv - c
    parts = []
    for p in PARTS:
        po = nodes.get(p["id"])
        if not po:
            continue
        par = p["parent"] if p["parent"] in nodes else 0
        po.parent = nodes[par] if par else o
        po.matrix_parent_inverse = Matrix.Identity(4)
        po.location = piv[p["id"]] - piv[par]
        po.name = po.data.name = "p_" + p["name"]
        ex = {"kit_kind": p["kind"], "kit_group": p["group"], "kit_axis": gl_axis(p["axis"]), "kit_lo": p["lo"], "kit_hi": p["hi"]}
        if p["radius"]:
            ex["kit_radius"] = p["radius"]
        if p["pitch"]:
            ex["kit_pitch"] = p["pitch"]
        for k_, v_ in ex.items():
            po[k_] = v_
        parts.append(
            {
                "name": p["name"],
                "kind": p["kind"],
                "group": p["group"],
                "range": [p["lo"], p["hi"]],
                **({"parent": next(q["name"] for q in PARTS if q["id"] == par)} if par else {}),
            }
        )
    if p_err := [p["name"] for p in PARTS if p["kind"] == "track" and p["id"] in nodes and not nodes[p["id"]].data.shape_keys]:
        raise ValueError(f"{vid}: track part without a 'roll' shape key: {p_err}")
    path = OUT / family / f"{vid}.glb"
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for x in allo:
        x.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        use_active_scene=True,
        export_apply=False,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
        export_extras=True,
        export_morph=True,
        export_morph_normal=False,
        export_animations=False,
        export_meshopt_compression_enable=True,
        export_meshopt_extension="EXT_meshopt_compression",
    )
    rec = {
        "name": f"blend/{vid}",
        "file": f"blend/{family}/{vid}.glb",
        "family": family,
        "size": [round(size.x, 2), round(size.z, 2), round(size.y, 2)],  # w x h x d (kit Y-up)
        "tris": sum(tris(x) for x in allo),
        "kb": round(path.stat().st_size / 1024, 1),
    }
    if parts:
        rec["parts"] = parts
    rec.update(meta)
    LOG.append(f"{vid} {rec['tris']}t {rec['kb']}KB {len(parts)} parts")
    return rec


LOG = []


def write_catalog(family, recs, merge=False):
    """merge=True (a partial --only run): replace those ids in the family catalog, keep the rest in order"""
    CAT.mkdir(parents=True, exist_ok=True)
    f = CAT / f"{family}.json"
    if merge and f.exists():
        old = json.loads(f.read_text(encoding="utf-8"))
        new = {r["name"]: r for r in recs}
        recs = [new.pop(r["name"], r) for r in old] + list(new.values())
    f.write_text(json.dumps(recs, indent=1), encoding="utf-8")
    print("CATALOG", family, len(recs), "variants", "max_tris", max(r["tris"] for r in recs))


# ---------- preview (EEVEE, reel-like sun + sky + AO) ----------


def preview(o, png, res=480, sun_az=-35, sun_el=38, sky="#9fc4e8", warm="#ffe2b8", ground="#7a9a4a"):
    s = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            s.render.engine = eng
            break
        except TypeError:
            continue
    s.render.resolution_x = s.render.resolution_y = res
    s.render.film_transparent = False
    s.view_settings.view_transform = "AgX"
    try:
        s.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    try:
        s.eevee.taa_render_samples = 16
    except AttributeError:
        pass
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hexrgb(sky)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(90 - sun_el), 0, math.radians(sun_az)))
    sun = bpy.context.object
    sun.data.energy = 3.2
    sun.data.color = hexrgb(warm)[:3]
    sun.data.angle = math.radians(6)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    g = bpy.context.object
    g.data.materials.append(mat(ground, 0.9))
    bpy.context.view_layer.update()
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    cen = sum(bb, Vector()) / 8
    rad = max((v - cen).length for v in bb)
    d = rad * 2.6
    cam_loc = cen + Vector((d * 0.62, -d * 0.72, d * 0.42))
    bpy.ops.object.camera_add(location=cam_loc)
    cam = bpy.context.object
    cam.data.lens = 50
    direction = cen - cam_loc
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    s.camera = cam
    s.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    for x in (sun, g, cam):
        bpy.data.objects.remove(x, do_unlink=True)


def showcase(family, row=None):
    """import every GLB of a family into the 'Showcase' scene (a row per family) and show it in the open window"""
    import glob

    sc = bpy.data.scenes.get("Showcase") or bpy.data.scenes.new("Showcase")
    win = bpy.context.window
    if win:
        win.scene = sc
    col = bpy.data.collections.get("lib_" + family)
    if col:
        for o in list(col.objects):
            bpy.data.objects.remove(o)
    else:
        col = bpy.data.collections.new("lib_" + family)
        sc.collection.children.link(col)
    fams = sorted(c.name for c in sc.collection.children)
    y = -6.0 * (fams.index(col.name) if row is None else row)
    x = 0.0
    for f in sorted(glob.glob(str(OUT / family / "*.glb"))):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f)
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
        w = max(o.dimensions.x for o in new)
        for o in new:
            o.location = (x + w / 2, y, 0)
        x += w + 1.0
    if not sc.world:
        sc.world = bpy.data.worlds.new("show")
        sc.world.use_nodes = True
        sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.7, 0.9, 1)
        bpy.ops.object.light_add(type="SUN", rotation=(math.radians(52), 0, math.radians(-35)))
        bpy.context.object.data.energy = 3.5
        bpy.context.object.data.angle = math.radians(6)
        if bpy.context.object.name not in sc.objects:
            sc.collection.objects.link(bpy.context.object)
    if win:
        for a in win.screen.areas:
            if a.type == "VIEW_3D":
                a.spaces.active.shading.type = "MATERIAL"
                r3 = a.spaces.active.region_3d
                r3.view_location = (x / 2, y, 1.5)
                r3.view_distance = max(12.0, x * 0.75)
    return {"family": family, "shown": len(col.objects)}


def lineup(family, png, per_row=8, res=(1800, 900)):
    """QA: every GLB of a family laid out in rows in scene 'Lineup', rendered once (EEVEE, sun + sky, AgX)"""
    import glob

    sc = bpy.data.scenes.get("Lineup") or bpy.data.scenes.new("Lineup")
    win = bpy.context.window
    if win:
        win.scene = sc
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    files = sorted(glob.glob(str(OUT / family / "*.glb")))
    objs = []
    for f in files:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f)
        objs.append([o for o in bpy.data.objects if o not in before])
    sizes = [max(max(o.dimensions) for o in g) for g in objs]
    cell = sorted(sizes)[len(sizes) // 2] * 1.25 + 0.5
    for i, g in enumerate(objs):
        k = cell / max(sizes[i], 1e-3) if sizes[i] > cell * 1.6 else 1.0  # giants shrunk to fit their cell (QA only)
        for o in g:
            o.scale = [s * k for s in o.scale]
            o.location = ((i % per_row) * cell, -(i // per_row) * cell * 1.1, 0)
    rows = (len(objs) + per_row - 1) // per_row
    s = sc
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            s.render.engine = eng
            break
        except TypeError:
            continue
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.view_transform = "AgX"
    w = bpy.data.worlds.get("lineup") or bpy.data.worlds.new("lineup")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hexrgb("#9fc4e8")
    s.world = w
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), 0, math.radians(-35)))
    bpy.context.object.data.energy, bpy.context.object.data.angle = 3.2, math.radians(6)
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    bpy.context.object.data.materials.append(mat("#b9b3a6", 0.9))
    cx, cy = (per_row - 1) * cell / 2, -(rows - 1) * cell * 1.1 / 2
    span = max(per_row * cell, rows * cell * 1.1 * res[0] / res[1])
    bpy.ops.object.camera_add(location=(cx, cy - span * 0.95, span * 0.62))
    cam = bpy.context.object
    cam.data.lens = 40
    cam.rotation_euler = (Vector((cx, cy, 0.5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    s.camera = cam
    s.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    return {"family": family, "n": len(objs), "png": str(png)}


def argv():
    a = sys.argv
    return a[a.index("--") + 1 :] if "--" in a else []


# ---------- reel-detail helpers (2026-12 quality pass) ----------


class Bm:
    """fast many-part builder: thousands of parts (trees on a hill, rivets) go straight into one bmesh, no operators.
    b = Bm(); b.ico((x, y, z), r, mat); b.cone(...); o = b.obj('name')"""

    def __init__(self, route=True):
        self.route = route  # False: a builder made for one part (its obj() is tagged with the open block), never split
        self.bm = bmesh.new()
        self.mats = []

    # inside a lib.part block every write goes to that part's own bmesh (emitted as a part node when the block closes)
    @property
    def bm(self):
        pid = cur_part()
        if not pid or not getattr(self, "route", True):
            return self._bm0
        if not hasattr(self, "_pbm"):
            self._pbm = {}
        if pid not in self._pbm:
            self._pbm[pid] = bmesh.new()
        return self._pbm[pid]

    @bm.setter
    def bm(self, v):
        self._bm0 = v
        if self not in _BMS:
            _BMS.append(self)

    def _mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _paint(self, verts, m, smooth=True):
        i = self._mi(m)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = i
            f.smooth = smooth

    @staticmethod
    def _mx(loc, scale=(1, 1, 1), rot=(0, 0, 0)):
        from mathutils import Euler

        return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))

    def ico(self, loc, r, m, sub=1, scale=(1, 1, 1), rot=(0, 0, 0), smooth=True):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0, matrix=self._mx(loc, [r * s for s in scale], rot))
        self._paint(res["verts"], m, smooth)

    def uvs(self, loc, r, m, seg=8, rings=5, scale=(1, 1, 1), rot=(0, 0, 0)):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=self._mx(loc, [r * s for s in scale], rot))
        self._paint(res["verts"], m)

    def cone(self, loc, r1, r2, h, m, seg=8, rot=(0, 0, 0), smooth=True, cap=True):
        """frustum centred at loc along local Z"""
        res = bmesh.ops.create_cone(self.bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=self._mx(loc, rot=rot))
        self._paint(res["verts"], m, smooth)

    def cube(self, loc, size, m, rot=(0, 0, 0)):
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=self._mx(loc, size, rot))
        self._paint(res["verts"], m, smooth=False)

    def grid(self, fz, x0, x1, y0, y1, nx, ny, m, smooth=True):
        """height field z = fz(x, y) on a regular grid (hills, terrain); returns nothing"""
        V = [[self.bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, 0)) for i in range(nx + 1)] for j in range(ny + 1)]
        for row in V:
            for v in row:
                v.co.z = fz(v.co.x, v.co.y)
        fs = []
        for j in range(ny):
            for i in range(nx):
                fs.append(self.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])))
        k = self._mi(m)
        for f in fs:
            f.material_index = k
            f.smooth = smooth

    def sector(self, loc, r0, r1, a0, a1, w, m, seg=12):
        """annular sector in the XZ plane (angles from +X toward +Z), extruded w along Y: wheel counterweights, arches"""
        cx, cy, cz = loc
        ring = []
        for k in range(seg + 1):
            a = a0 + (a1 - a0) * k / seg
            ring.append((math.cos(a), math.sin(a)))
        front, back = [], []
        for y in (-w / 2, w / 2):
            outer = [self.bm.verts.new((cx + c * r1, cy + y, cz + s_ * r1)) for c, s_ in ring]
            inner = [self.bm.verts.new((cx + c * r0, cy + y, cz + s_ * r0)) for c, s_ in reversed(ring)]
            (front if y < 0 else back).append(outer + inner)
        F, Bk = front[0], back[0]
        fs = [self.bm.faces.new(F), self.bm.faces.new(list(reversed(Bk)))]
        n = len(F)
        for k in range(n):
            fs.append(self.bm.faces.new((F[k], F[(k + 1) % n], Bk[(k + 1) % n], Bk[k])))
        i = self._mi(m)
        for f in fs:
            f.material_index = i
            f.smooth = False

    def obj(self, name):
        me = bpy.data.meshes.new(name)
        bm = self.bm
        pid = cur_part()
        if pid and getattr(self, "route", True) and pid in getattr(self, "_pbm", {}):
            # finished inside the open part block (a helper made its own builder there, e.g. driver_wheel): the object
            # becomes part of that block (tagged by _sync); take its bmesh out so the block's exit does not emit it twice
            self._pbm.pop(pid)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        return o


def lathe(profile, loc, m, seg=32, rot=(0, 0, 0), smooth=True, cap=True):
    """surface of revolution: profile = [(radius, z), ...] bottom to top around local Z (domes, stacks, bells, lamps,
    bottles, wheels hubs). Caps close r>0 ends."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(seg):
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[(i + 1) % seg]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[(i + 1) % seg], b[0]))
            else:
                bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if cap:
        for ring in (rings[0], rings[-1]):
            if len(ring) > 2:
                bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("lathe")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("lathe", me)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, m, 0, smooth=smooth)


def pipe(points, r, m, seg=10, res=6):
    """smooth tube along points (bezier, auto handles): copper pipes, handrails, cables, hoses"""
    cu = bpy.data.curves.new("pipe", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = max(1, seg // 4)
    cu.resolution_u = res
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new("pipe", cu)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    return _finish(o, m, 0)


def rivet_ring(center, axis, R, n, r, m, phase=0.0, arc=(0.0, 2 * math.pi)):
    """n rivet heads (flattened half spheres) round a cylinder of radius R; axis 'x'|'y'|'z'; arc limits the ring"""
    b = Bm()
    cx, cy, cz = center
    for i in range(n):
        a = arc[0] + (arc[1] - arc[0]) * (i + 0.5) / n + phase
        c, s = math.cos(a), math.sin(a)
        if axis == "x":
            p, rot = (cx, cy + c * R, cz + s * R), (a - math.pi / 2, 0, 0)
        elif axis == "y":
            p, rot = (cx + c * R, cy, cz + s * R), (0, -a + math.pi / 2, 0)
        else:
            p, rot = (cx + c * R, cy + s * R, cz), (0, math.pi / 2, a)
        b.uvs(p, r, m, seg=8, rings=4, scale=(1, 1, 0.55), rot=rot)
    return b.obj("rivets")


def rivet_row(p1, p2, n, r, m, normal=(0, 0, 1)):
    """n rivets on a straight line from p1 to p2, domed toward normal"""
    b = Bm()
    q = Vector(normal).to_track_quat("Z", "Y").to_euler()
    for i in range(n):
        t = (i + 0.5) / n
        b.uvs(tuple(Vector(p1).lerp(Vector(p2), t)), r, m, seg=8, rings=4, scale=(1, 1, 0.55), rot=q)
    return b.obj("rivets")


def driver_wheel(r, w, loc, m_paint, m_steel, m_hub, spokes=14, cw=True, crank=0.0):
    """reel-quality spoked wheel, axle along Y: steel tyre with flange, painted rim, tapered spokes, boss, gold hub cap,
    crescent counterweight (drivers) and a crank pin boss at angle crank"""
    rot = (math.pi / 2, 0, 0)
    x, y, z = loc
    side = 1 if y >= 0 else -1
    ring = lambda r0, r1, h: [(r0, -h / 2), (r1, -h / 2), (r1, h / 2), (r0, h / 2), (r0, -h / 2)]
    P = [
        lathe(ring(r * 0.88, r, w), (x, y, z), m_steel, seg=48, rot=rot, cap=False),  # tyre (open ring)
        lathe(ring(r * 0.95, r * 1.06, w * 0.28), (x, y - side * w * 0.36, z), m_steel, seg=48, rot=rot, cap=False),
    ]  # flange
    P.append(torus(r * 0.86, r * 0.07, (x, y + side * w * 0.12, z), m_paint, rot=rot, seg=48, mseg=8))  # painted rim
    b = Bm()
    for i in range(spokes):
        a = 2 * math.pi * i / spokes + crank
        mid = (x + math.cos(a) * r * 0.5, y + side * w * 0.1, z + math.sin(a) * r * 0.5)
        b.cone(mid, r * 0.06, r * 0.035, r * 0.72, m_paint, seg=6, rot=(0, math.pi / 2 - a, 0))
    if cw:  # counterweight opposite the crank
        b.sector((x, y + side * w * 0.12, z), r * 0.26, r * 0.8, crank + math.pi - 0.75, crank + math.pi + 0.75, w * 0.5, m_paint, seg=14)
    P.append(b.obj("spokes"))
    P.append(cyl(r * 0.24, w * 1.1, (x, y + side * w * 0.15, z), m_paint, rot=rot, seg=24, bevel=0.015))  # boss
    P.append(
        lathe([(r * 0.13, 0), (r * 0.12, 0.04), (r * 0.08, 0.09), (0, 0.11)], (x, y + side * w * 0.7, z), m_hub, seg=20, rot=(-side * math.pi / 2, 0, 0))
    )  # hub cap
    if cw:
        px, pz = x + math.cos(crank) * r * 0.45, z + math.sin(crank) * r * 0.45
        P.append(cyl(r * 0.075, w * 0.9, (px, y + side * w * 0.5, pz), m_hub, rot=rot, seg=14, bevel=0.005))
    return P
