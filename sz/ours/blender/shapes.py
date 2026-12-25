"""shapes.py: hard-surface parts for library models, made in headless Blender and written as a mesh pack for the engine.

What Blender does here, and three.js primitives do not: every edge gets a real bevel with weighted normals (it catches the light), plates have holes with bevelled rims,
and every vertex carries two baked numbers, `ao` (how deep it sits in a corner: grime gathers there) and `edge` (how much it sticks out: wear shows there).
Surfaces are NOT baked: the engine's own materials are put on by name (lib/meshpack.js), so light states and grade work as on every other model.

Coordinates are the engine's all the way (metres, +Y up, +Z to the front): Blender only holds the numbers, it never draws them.
A part belongs to a `node` (what moves together, with its pivot) and has a `mat` (a material name).
`with part(name="coins"):` gives what is built inside it a mesh name of its own (the checks count named things); `with part(longest=.02):` cuts its faces finer than the rest.
Speed: a vertex costs more than anything else here. Give tube() as few points as the curve needs (it smooths them itself: res steps between two points).
"""
import base64
import json
import math
import time
from contextlib import contextmanager
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

PARTS = []   # (object, node, mat, uv mode, options)
NODES = {"": (0, 0, 0)}
PARENT = {}   # node -> the node it rides on
ALONE = set()   # nodes that the standing parts do not shade (a drawer that is seen run out)
OPT = {"name": "", "longest": None, "wear_from": 0}
CUT = {"wear": 0}   # the part being finished: its wear_from


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()
    NODES.clear()
    PARENT.clear()
    ALONE.clear()
    NODES[""] = (0, 0, 0)


def node(name, at, parent="", alone=False):
    """a part that moves, with its pivot in the model's frame; parent = the node it rides on; alone = no grime from the standing parts round it"""
    NODES[name] = tuple(at)
    if parent:
        PARENT[name] = parent
    if alone:
        ALONE.add(name)
    return name


@contextmanager
def part(**o):
    """options for everything built inside: name (the mesh's own name), longest (cut its edges to this length), wear_from (0..1: wear weaker than this is none: a wide round corner is no worn edge)"""
    old = dict(OPT)
    OPT.update(o)
    try:
        yield
    finally:
        OPT.update(old)


def _add(mesh, node_, mat, bevel=0.0, seg=3, angle=35, uv="box", smooth=True, at=None, rot=None):
    """mesh in the engine's frame -> object, bevelled, with weighted normals"""
    ob = bpy.data.objects.new(f"{node_ or 'body'}|{mat}", mesh)
    bpy.context.scene.collection.objects.link(ob)
    m = Matrix.Translation(Vector(at)) if at else Matrix.Identity(4)
    if rot:
        for ax, deg in rot:
            m = m @ Matrix.Rotation(math.radians(deg), 4, ax)
    mesh.transform(m)
    if m.determinant() < 0:
        mesh.flip_normals()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if bevel:
        b = ob.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, "ANGLE", math.radians(angle)
        b.harden_normals = False
    PARTS.append((ob, node_, mat, uv, dict(OPT)))
    return ob


def _from_bm(bm):
    me = bpy.data.meshes.new("m")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mid = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
    if sum((f.calc_center_median() - mid).dot(f.normal) * f.calc_area() for f in bm.faces) < 0:   # recalc can turn a shape inside out, open turned parts most of all
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return me


def box(w, h, d, at, node_="", mat="brass", bevel=.002, rot=None, seg=3, uv="box"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return _add(_from_bm(bm), node_, mat, min(bevel, .45 * min(w, h, d)), seg, at=at, rot=rot, uv=uv)


def lathe(profile, at, node_="", mat="brass", axis="Y", seg=40, bevel=0.0, rot=None, uv="box"):
    """profile [(radius, height)] turned round `axis` ('X' | 'Y' | 'Z'); closed at the axis where the radius is 0"""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        rings.append([bm.verts.new((0, y, 0))] if r <= 1e-6 else [bm.verts.new((r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            f = [a[0], b[i], b[j]] if len(a) == 1 else [a[i], b[0], a[j]] if len(b) == 1 else [a[i], b[i], b[j], a[j]]
            if len(a) > 1 or len(b) > 1:
                bm.faces.new(f)
    turn = {"X": [("Z", -90)], "Y": [], "Z": [("X", 90)]}[axis]
    return _add(_from_bm(bm), node_, mat, bevel, 2, at=at, rot=[*(rot or []), *turn], uv=uv)


def cyl(r, h, at, node_="", mat="brass", axis="Y", seg=32, bevel=.001, r2=None, rot=None):
    r2 = r if r2 is None else r2
    return lathe([(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)], at, node_, mat, axis, seg, min(bevel, .4 * h, .4 * min(r, r2)), rot)


def plate(outer, holes, t, at, node_="", mat="brass", bevel=.002, rot=None, uv="box", seg=3):
    """a flat plate with holes: outlines in its own x, y; thickness t along z, its back at z = 0"""
    cu = bpy.data.curves.new("p", "CURVE")
    cu.dimensions, cu.fill_mode, cu.extrude = "2D", "BOTH", t / 2
    for pts in [outer, *holes]:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new("p", cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1), verts=bm.verts, edges=bm.edges)
    bmesh.ops.translate(bm, vec=(0, 0, t / 2), verts=bm.verts)
    return _add(_from_bm(bm), node_, mat, bevel, seg, at=at, rot=rot, uv=uv)


def strip(path, x0, x1, node_="", mat="brass", nx=24, uv="strip", thick=0.0, bevel=0.0):
    """a sheet bent along a path [(y, z)], from x0 to x1; uv 0..1 over it (u along x, v along the path). The path runs so that its left side is the outside"""
    p = [Vector((y, z)) for y, z in path]
    s = [0]
    for a, b in zip(p, p[1:]):
        s.append(s[-1] + (b - a).length)
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    grid = [[bm.verts.new((x0 + (x1 - x0) * i / nx, q.x, q.y)) for i in range(nx + 1)] for q in p]
    for j in range(len(p) - 1):
        for i in range(nx):
            f = bm.faces.new([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]])
            for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[lay].uv = (a / nx, s[b] / s[-1])
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return _add(me, node_, mat, bevel, uv=uv)


def tube(pts, r, node_="", mat="brass", seg=12, closed=False, res=None):
    """a round bar along points; r a number or one radius per point; res = steps between two points (few points: 6, many: 1)"""
    res = res or (6 if len(pts) <= 8 else 3 if len(pts) <= 16 else 1)
    cu = bpy.data.curves.new("t", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps, cu.resolution_u = "3D", 1, max(1, seg // 4), not closed, res
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for i, q in enumerate(pts):
        sp.points[i].co, sp.points[i].radius = (*q, 1), r[i] if isinstance(r, (list, tuple)) else r
    sp.use_cyclic_u, sp.use_endpoint_u, sp.order_u = closed, not closed, min(4, len(pts))
    tmp = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    return _add(me, node_, mat)


def screw(at, r=.004, node_="", mat="brass", axis="Z", turn=20):
    """a slotted screw head: a low dome with a cut across it"""
    bm = bmesh.new()
    n = 24
    prof = [(1, 0), (1, .25), (.86, .42), (.55, .52), (0, .56)]
    rings = [[bm.verts.new((q * r * math.cos(2 * math.pi * i / n), q * r * math.sin(2 * math.pi * i / n), h * r)) for i in range(n)] if q else [bm.verts.new((0, 0, h * r))] for q, h in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]] if len(b) > 1 else [a[i], a[(i + 1) % n], b[0]])
    rot = {"Z": [], "-Z": [("Y", 180)], "X": [("Y", 90)], "-X": [("Y", -90)], "Y": [("X", -90)], "-Y": [("X", 90)]}[axis]
    _add(_from_bm(bm), node_, mat, at=at, rot=rot)
    c = math.cos(math.radians(turn))
    s = math.sin(math.radians(turn))
    m = Matrix.Identity(4)
    for ax, deg in rot:
        m = m @ Matrix.Rotation(math.radians(deg), 4, ax)
    q = Vector(at) + m @ Vector((0, 0, r * .47))
    return box(r * 1.7, r * .26, r * .2, q, node_, "slot", 0, rot=[*rot, ("Z", math.degrees(math.atan2(s, c)))])


def _finish(ob, uv, longest):
    """bevel, cut long edges (so that grime can fade over a big face), triangles, weighted normals -> arrays in the engine's frame"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="BEAUTY", ngon_method="BEAUTY")
    for _ in range(8):
        e = [q for q in bm.edges if q.calc_length() > longest]
        if not e:
            break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-7)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(me)
    bm.free()
    tmp = bpy.data.objects.new("f", me)
    bpy.context.scene.collection.objects.link(tmp)
    for p in me.polygons:
        p.use_smooth = True
    # an edge that stays sharper than 40 degrees after the bevel is a real crease
    me.set_sharp_from_angle(angle=math.radians(40))
    w = tmp.modifiers.new("wn", "WEIGHTED_NORMAL")
    w.keep_sharp, w.weight = True, 60
    bpy.context.view_layer.update()
    out = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    n = len(out.loops)
    vi = np.empty(n, np.int32)
    out.loops.foreach_get("vertex_index", vi)
    co = np.empty(len(out.vertices) * 3, np.float32)
    out.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    nr = np.empty(n * 3, np.float32)
    out.corner_normals.foreach_get("vector", nr)
    nr = nr.reshape(-1, 3)
    fn = np.repeat(np.array([p.normal for p in out.polygons], np.float32), 3, axis=0)
    # how much a face sticks out: the bend of the normals over it, against its size (1/m): a radius of 33 mm and more is 0, of 1.6 mm and less is 1. Flat faces and hollows stay 0,
    # so wear is a thin line on the bevel and never bleeds over the plate beside it
    c3, n3 = co[vi].reshape(-1, 3, 3), nr.reshape(-1, 3, 3)
    k = np.zeros(len(c3))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        d = c3[:, b] - c3[:, a]
        q = ((n3[:, b] - n3[:, a]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-10)
        k = np.where(np.abs(q) > np.abs(k), q, k)
    face = np.clip(np.log(np.maximum(k, 1) / 30) / math.log(600 / 30), 0, 1)
    face = np.where(face < CUT["wear"], 0, face)   # before the vertices share it: else the bevel over a round corner bleeds down its side
    acc, cnt, fc = np.zeros(len(co)), np.zeros(len(co)), np.repeat(face, 3)
    np.add.at(acc, vi, fc)
    np.add.at(cnt, vi, 1)
    edge = np.where(fc > 0, np.round((acc / np.maximum(cnt, 1))[vi] * 32) / 32, 0)
    if uv == "box" and max(ob.dimensions) < .035:   # a small turned part: one slanted projection, no seams, half the vertices
        c = co[vi]
        tx = np.stack([c[:, 0] + .6 * c[:, 2], c[:, 1] - .7 * c[:, 2]], 1)
    elif uv == "box" or (isinstance(uv, tuple) and uv[0] == "box"):   # ("box", du, dv, turned): the same, moved (every board its own grain) and turned a quarter
        ax = np.abs(fn).argmax(1)
        c = co[vi]
        tx = np.where((ax == 0)[:, None], c[:, [2, 1]], np.where((ax == 1)[:, None], c[:, [0, 2]], c[:, [0, 1]]))
        if uv != "box":
            tx = (tx[:, ::-1] if len(uv) > 3 and uv[3] else tx) + np.array(uv[1:3])
    elif isinstance(uv, tuple) and uv[0] == "grain":   # ("grain", du, dv, axis): a board: v (the way the grain runs in lib/aged.js) goes along its longest side, or along `axis` (0, 1, 2) on the faces that have it
        dim, ax, c = np.array(ob.dimensions), np.abs(fn).argmax(1), co[vi]
        if len(uv) > 3 and uv[3] is not None:
            dim[uv[3]] = 1e9
        tx = np.zeros((len(c), 2), np.float32)
        for q in range(3):
            a, b = sorted((k for k in range(3) if k != q), key=lambda k: dim[k])
            tx[ax == q] = c[ax == q][:, [a, b]]
        tx += np.array(uv[1:3], np.float32)
    elif isinstance(uv, tuple) and uv[0] == "mitre":   # ("mitre", du, dv): a square frame in one piece, its middle at x = z = 0: the grain runs along each of its four sides and turns at the diagonals (cut them first)
        c, m, up = co[vi], np.repeat(co[vi].reshape(-1, 3, 3).mean(1), 3, axis=0), np.abs(fn[:, 1]) > .5
        side = np.abs(m[:, 0]) > np.abs(m[:, 2])   # the left and the right side run along z
        own = np.where(side, np.where(m[:, 0] > 0, 1, 3), np.where(m[:, 2] > 0, 0, 2))[:, None]
        tx = np.stack([np.where(up, np.where(side, c[:, 0], c[:, 2]), c[:, 1]), np.where(side, c[:, 2], c[:, 0])], 1) + own * np.array(uv[1:3], np.float32)
    elif isinstance(uv, tuple):   # ("plane", axis, from, to, axis, from, to): 0..1 over a flat ornament or a printed face; from > to mirrors it
        c = co[vi]
        a, a0, a1, b, b0, b1 = uv[1:]
        tx = np.stack([(c[:, a] - a0) / (a1 - a0), (c[:, b] - b0) / (b1 - b0)], 1)
    else:
        tx = np.empty(n * 2, np.float32)
        out.uv_layers[0].data.foreach_get("uv", tx)
        tx = tx.reshape(-1, 2)
    return {"v": co, "vi": vi, "n": nr, "uv": tx.astype(np.float32), "edge": edge, "tris": co[vi].reshape(-1, 3, 3)}


def bake(parts, reach=.05, rays=14):
    """ao per vertex: rays over the half sphere against the node itself, the nodes it rides on and (unless it is `alone`) what stands still. One tree per node, each ray asks the trees it needs."""
    g = np.random.default_rng(3)
    u, v = (np.arange(rays) + .5) / rays, np.arange(rays) * .618034 % 1
    loc = np.c_[np.sqrt(u) * np.cos(2 * np.pi * v), np.sqrt(u) * np.sin(2 * np.pi * v), np.sqrt(1 - u)].astype(np.float32)
    trees = {}
    for nd in {p["node"] for p in parts}:
        t = [p["tris"].reshape(-1, 3) for p in parts if p["node"] == nd and not p["mat"].startswith("glass")]
        if t:
            t = np.concatenate(t)
            trees[nd] = BVHTree.FromPolygons(t.tolist(), np.arange(len(t)).reshape(-1, 3).tolist())
    for p in parts:
        nd, co = p["node"], p["v"]
        p["ao"] = np.ones(len(co))
        if p["mat"].startswith("glass"):
            continue
        up, q = [nd], nd
        while q in PARENT:
            q = PARENT[q]
            up.append(q)
        if "" not in up and not any(x in ALONE for x in up):
            up.append("")
        cast = [trees[x].ray_cast for x in up if x in trees]
        nv = np.zeros_like(co)
        np.add.at(nv, p["vi"], p["n"])
        nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-9
        a = np.where((np.abs(nv[:, :1]) < .8), [[1, 0, 0]], [[0, 1, 0]])
        t = np.cross(nv, a)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        w = np.cross(nv, t)
        turn = g.random(len(co)) * 2 * np.pi   # every vertex its own turn of the fan: no bands
        cs, sn = np.cos(turn)[:, None], np.sin(turn)[:, None]
        t, w = t * cs + w * sn, w * cs - t * sn
        dirs = (loc[None, :, :1] * t[:, None] + loc[None, :, 1:2] * w[:, None] + loc[None, :, 2:] * nv[:, None]).tolist()
        org = (co + nv * 4e-4).tolist()
        ao = []
        for o, ds in zip(org, dirs):
            s = 0.0
            for d in ds:
                m = reach
                for f in cast:
                    h = f(o, d, m)[3]
                    if h is not None:
                        m = h
                s += 1 if m == reach else (m / reach) ** .5 * .8
            ao.append(s / rays)
        # one smoothing round over the edges takes the grain of so few rays away
        ao, tri = np.array(ao), p["vi"].reshape(-1, 3)
        acc, cnt = ao * 2, np.full(len(ao), 2.0)
        for i, j in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
            np.add.at(acc, tri[:, i], ao[tri[:, j]])
            np.add.at(cnt, tri[:, i], 1)
        p["ao"] = acc / cnt


def write(path, longest=.06, textures=None, reach=.05, rays=14):
    """everything built so far -> <path>.js: `export const DATA = '<base64>'`, `export const HEAD = {...}`. A .js on purpose: the module that imports it changes its hash with it.
    longest = faces are cut so that no edge is longer than this or a sixth of the part (the grime needs corners to stand on); a part may have its own (part(longest=...))"""
    t0 = time.time()
    bpy.context.view_layer.update()
    groups, cost = {}, {}
    col = bpy.context.scene.collection
    for ob in list(col.objects):   # one part in the scene at a time: Blender works out every part it holds on each update, and that is what made 200 parts slow
        col.objects.unlink(ob)
    for ob, node_, mat, uv, o in PARTS:
        t = time.time()
        col.objects.link(ob)
        CUT["wear"] = o.get("wear_from", 0)
        f = _finish(ob, uv, o["longest"] or max(longest, max(ob.dimensions) / 6))
        col.objects.unlink(ob)
        groups.setdefault((node_, mat, o["name"]), []).append(f)
        c = cost.setdefault((o["name"] or node_.rstrip("0123456789 ") or "body", mat), [0, 0, 0.0])
        c[0], c[1], c[2] = c[0] + 1, c[1] + len(f["tris"]), c[2] + time.time() - t
    t1 = time.time()
    for (n, m), (c, tr, sec) in sorted(cost.items(), key=lambda q: -q[1][1])[:14]:
        print(f"PACK   {tr:7d} triangles {sec:5.1f} s  {n} | {m} ({c} parts)")
    parts = []
    for (node_, mat, name), fs in groups.items():
        off, vi = 0, []
        for f in fs:
            vi.append(f["vi"] + off)
            off += len(f["v"])
        parts.append({"node": node_, "mat": mat, "name": name, "vi": np.concatenate(vi), **{k: np.concatenate([f[k] for f in fs]) for k in ("v", "n", "uv", "edge", "tris")}})
    bake(parts, reach, rays)
    t2 = time.time()
    blob, head, tris = bytearray(), [], 0
    for p in parts:
        # one vertex per different corner (place, normal, uv, age)
        o = np.array(NODES[p["node"]], np.float32)
        rec = np.zeros(len(p["vi"]), dtype=[("p", "<f4", 3), ("t", "<f4", 2), ("n", "i1", 4), ("c", "u1", 4)])
        rec["p"], rec["t"] = np.round(p["v"][p["vi"]] - o, 6) + 0.0, np.round(p["uv"], 5) + 0.0
        rec["n"][:, :3] = np.clip(np.round(p["n"] * 127), -127, 127)
        rec["c"][:, 0], rec["c"][:, 1] = np.clip(p["ao"][p["vi"]] * 255, 0, 255), np.clip(p["edge"] * 255, 0, 255)
        w = rec.view("<u4").reshape(-1, 7).astype(np.uint64)
        key = (w * np.array([0x9E3779B97F4A7C15, 0xC2B2AE3D27D4EB4F, 0x165667B19E3779F9, 0x27D4EB2F165667C5, 0x85EBCA77C2B2AE63, 0xD6E8FEB86659FD93, 0xA0761D6478BD642F], np.uint64)).sum(1)
        _, first, idx = np.unique(key, return_index=True, return_inverse=True)
        h = {"node": p["node"], "mat": p["mat"], "at": len(blob), "verts": len(first), "tris": len(idx) // 3, "ix": 2 if len(first) < 65536 else 4}
        if p["name"]:
            h["name"] = p["name"]
        head.append(h)
        blob += rec[first].tobytes() + idx.astype("<u2" if h["ix"] == 2 else "<u4").tobytes()
        blob += bytes(-len(blob) % 4)
        tris += len(idx) // 3
    tex = {k: "data:image/png;base64," + base64.b64encode(Path(f).read_bytes()).decode() for k, f in (textures or {}).items()}
    js = f"// {Path(path).name}: written by sz/ours/blender (shapes.py); do not edit. {tris} triangles.\nexport const HEAD = {json.dumps({'nodes': NODES, **({'parent': PARENT} if PARENT else {}), 'parts': head})};\nexport const TEX = {json.dumps(tex)};\nexport const DATA = '{base64.b64encode(bytes(blob)).decode()}';\n"
    Path(path).write_text(js, encoding="utf-8", newline="\n")
    print(f"PACK {Path(path).name}: {tris} triangles, {sum(h['verts'] for h in head)} vertices, {len(head)} meshes, {len(js) / 1e6:.2f} MB; {t1 - t0:.1f} s shapes, {t2 - t1:.1f} s rays, {time.time() - t2:.1f} s packing")
