"""Shared helpers for the kit's Blender asset generators (headless, bpy).

Every generator builds stylised low-poly-but-smooth assets in the reference reel's look (bevelled edges, soft
highlights, flat base colours, gold trims, emissive screens), exports one GLB per variant into
code/public/models/blend/<family>/<id>.glb and (optionally) renders a preview still.

Scale: kit metres, a standing person card = 1.5 m. Y is up after export (glTF).
Rules (budget): hero vehicles <= 12k triangles, props <= 3k, small props <= 800. No textures, no Draco
(the kit's GLTFLoader has no Draco decoder); colours are material base colours, glows are emissive.
"""

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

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
        P = [box((w, thin, h), (x, y + s * 0.01, z), pane, 0.0), box((w + 0.12, thin * 1.5, 0.08), (x, y + s * 0.03, z - h / 2), frame, 0.01),
             box((w + 0.12, thin * 1.5, 0.08), (x, y + s * 0.03, z + h / 2), frame, 0.01), box((0.06, thin * 1.5, h), (x, y + s * 0.03, z), frame, 0.0),
             box((0.06, thin * 1.5, h), (x - w / 2, y + s * 0.03, z), frame, 0.0), box((0.06, thin * 1.5, h), (x + w / 2, y + s * 0.03, z), frame, 0.0)]
    else:
        s = 1 if face == "+x" else -1
        P = [box((thin, w, h), (x + s * 0.01, y, z), pane, 0.0), box((thin * 1.5, w + 0.12, 0.08), (x + s * 0.03, y, z - h / 2), frame, 0.01),
             box((thin * 1.5, w + 0.12, 0.08), (x + s * 0.03, y, z + h / 2), frame, 0.01), box((thin * 1.5, 0.06, h), (x + s * 0.03, y, z), frame, 0.0),
             box((thin * 1.5, 0.06, h), (x + s * 0.03, y - w / 2, z), frame, 0.0), box((thin * 1.5, 0.06, h), (x + s * 0.03, y + w / 2, z), frame, 0.0)]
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
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=mseg,
                                     location=loc, rotation=rot)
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
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # apply modifiers first so bevel/normals survive the join
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=md.name)
            except Exception:
                pass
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
    return (mx - mn)


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


# ---------- export + catalog ----------

def export(o, family, vid, meta):
    """one variant -> GLB + catalog line; returns the catalog dict"""
    size = floor_origin(o)
    path = OUT / family / f"{vid}.glb"
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, use_active_scene=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT", export_normals=True,
                              export_meshopt_compression_enable=True, export_meshopt_extension="EXT_meshopt_compression")
    rec = {"name": f"blend/{vid}", "file": f"blend/{family}/{vid}.glb", "family": family,
           "size": [round(size.x, 2), round(size.z, 2), round(size.y, 2)],  # w x h x d (kit Y-up)
           "tris": tris(o), "kb": round(path.stat().st_size / 1024, 1)}
    rec.update(meta)
    LOG.append(f"{vid} {rec['tris']}t {rec['kb']}KB")
    return rec


LOG = []


def write_catalog(family, recs):
    CAT.mkdir(parents=True, exist_ok=True)
    (CAT / f"{family}.json").write_text(json.dumps(recs, indent=1), encoding="utf-8")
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
        k = cell / max(sizes[i], 1e-3) if sizes[i] > cell * 1.6 else 1.0   # giants shrunk to fit their cell (QA only)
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
