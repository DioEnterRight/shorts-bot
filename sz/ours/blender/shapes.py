"""shapes.py: hard-surface parts for library models, made in headless Blender and written as a mesh pack for the engine.

What Blender does here, and three.js primitives do not: every edge gets a real bevel with weighted normals (it catches the light), plates have holes with bevelled rims,
and every vertex carries two baked numbers, `ao` (how deep it sits in a corner: grime gathers there) and `edge` (how much it sticks out: wear shows there).
Surfaces are NOT baked: the engine's own materials are put on by name (lib/meshpack.js), so light states and grade work as on every other model.

Coordinates are the engine's all the way (metres, +Y up, +Z to the front): Blender only holds the numbers, it never draws them.
A part belongs to a `node` (what moves together, with its pivot) and has a `mat` (a material name).
"""
import base64
import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

PARTS = []   # (object, node, mat, uv mode)
NODES = {"": (0, 0, 0)}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()
    NODES.clear()
    NODES[""] = (0, 0, 0)


def node(name, at):
    NODES[name] = tuple(at)
    return name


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
    PARTS.append((ob, node_, mat, uv))
    return ob


def _from_bm(bm):
    me = bpy.data.meshes.new("m")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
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


def tube(pts, r, node_="", mat="brass", seg=12, closed=False, res=8):
    """a round bar along points; r a number or one radius per point"""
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
    for _ in range(6):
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
    # how much each vertex sticks out: its neighbours lie below the plane of its normal
    ed = np.array([e.vertices[:] for e in out.edges], np.int32)
    vn = np.array([v.normal for v in out.vertices], np.float32)
    d = co[ed[:, 1]] - co[ed[:, 0]]
    L = np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    acc, cnt = np.zeros(len(co)), np.zeros(len(co))
    for a, b, sg in ((0, 1, 1), (1, 0, -1)):
        c = -(vn[ed[:, a]] * d * sg / L).sum(1)
        np.add.at(acc, ed[:, a], c)
        np.add.at(cnt, ed[:, a], 1)
    edge = np.clip(acc / np.maximum(cnt, 1) * 2.6, 0, 1)
    if uv == "box":
        ax = np.abs(fn).argmax(1)
        c = co[vi]
        tx = np.where((ax == 0)[:, None], c[:, [2, 1]], np.where((ax == 1)[:, None], c[:, [0, 2]], c[:, [0, 1]]))
    elif isinstance(uv, tuple):   # ("plane", axis, from, to, axis, from, to): 0..1 over a flat ornament or a printed face; from > to mirrors it
        c = co[vi]
        a, a0, a1, b, b0, b1 = uv[1:]
        tx = np.stack([(c[:, a] - a0) / (a1 - a0), (c[:, b] - b0) / (b1 - b0)], 1)
    else:
        tx = np.empty(n * 2, np.float32)
        out.uv_layers[0].data.foreach_get("uv", tx)
        tx = tx.reshape(-1, 2)
    return {"v": co, "vi": vi, "n": nr, "uv": tx.astype(np.float32), "edge": edge, "tris": co[vi].reshape(-1, 3, 3)}


def bake(parts, reach=.05, rays=28):
    """ao per vertex: rays over the half sphere against everything of the same node and the nodes that stand still"""
    g = np.random.default_rng(3)
    u, v = g.random(rays), g.random(rays)
    loc = np.c_[np.sqrt(u) * np.cos(2 * np.pi * v), np.sqrt(u) * np.sin(2 * np.pi * v), np.sqrt(1 - u)]
    trees = {}
    for node_ in {p["node"] for p in parts}:
        tr = [p["tris"] for p in parts if p["node"] in (node_, "") and p["mat"] != "glass"]
        if tr:
            t = np.concatenate(tr).reshape(-1, 3)
            trees[node_] = BVHTree.FromPolygons(t.tolist(), np.arange(len(t)).reshape(-1, 3).tolist())
    for p in parts:
        co, tree = p["v"], trees.get(p["node"])
        nv = np.zeros_like(co)
        np.add.at(nv, p["vi"], p["n"])
        nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-9
        ao = np.ones(len(co))
        if tree and p["mat"] != "glass":
            for i, (c, n) in enumerate(zip(co, nv)):
                a = np.array([1, 0, 0]) if abs(n[0]) < .8 else np.array([0, 1, 0])
                t = np.cross(n, a)
                t /= np.linalg.norm(t) + 1e-9
                w = loc[:, :1] * t + loc[:, 1:2] * np.cross(n, t) + loc[:, 2:] * n
                o = Vector(c + n * 4e-4)
                s = 0.0
                for q in w:
                    h = tree.ray_cast(o, Vector(q), reach)
                    s += 1 if h[0] is None else (h[3] / reach) ** .5 * .8
                ao[i] = s / rays
        p["ao"] = ao


def write(path, longest=.03, textures=None, reach=.05):
    """everything built so far -> <path>.js: `export const DATA = '<base64>'`, `export const HEAD = {...}`. A .js on purpose: the module that imports it changes its hash with it."""
    bpy.context.view_layer.update()
    groups = {}
    for ob, node_, mat, uv in PARTS:
        f = _finish(ob, uv, longest)
        groups.setdefault((node_, mat), []).append(f)
    parts = []
    for (node_, mat), fs in groups.items():
        off, v, vi, n, uv, ed = 0, [], [], [], [], []
        for f in fs:
            v.append(f["v"])
            vi.append(f["vi"] + off)
            n.append(f["n"])
            uv.append(f["uv"])
            ed.append(f["edge"])
            off += len(f["v"])
        parts.append({"node": node_, "mat": mat, "v": np.concatenate(v), "vi": np.concatenate(vi), "n": np.concatenate(n), "uv": np.concatenate(uv), "edge": np.concatenate(ed), "tris": np.concatenate([f["tris"] for f in fs])})
    bake(parts, reach)
    blob, head, tris = bytearray(), [], 0
    for p in parts:
        # one vertex per different corner (place, normal, uv)
        o = np.array(NODES[p["node"]], np.float32)
        pos = (p["v"][p["vi"]] - o).astype(np.float32)
        nq = np.clip(np.round(p["n"] * 127), -127, 127).astype(np.int8)
        col = np.stack([np.clip(p["ao"][p["vi"]] * 255, 0, 255), np.clip(p["edge"][p["vi"]] * 255, 0, 255)], 1).astype(np.uint8)
        rec = np.zeros(len(pos), dtype=[("p", "<f4", 3), ("t", "<f4", 2), ("n", "i1", 4), ("c", "u1", 4)])
        rec["p"], rec["t"], rec["n"][:, :3], rec["c"][:, :2] = pos, p["uv"], nq, col
        uniq, idx = np.unique(rec, return_inverse=True)
        head.append({"node": p["node"], "mat": p["mat"], "at": len(blob), "verts": len(uniq), "tris": len(idx) // 3})
        blob += uniq.tobytes() + idx.astype("<u4").tobytes()
        tris += len(idx) // 3
    tex = {k: "data:image/png;base64," + base64.b64encode(Path(f).read_bytes()).decode() for k, f in (textures or {}).items()}
    js = f"// {Path(path).name}: written by sz/ours/blender (shapes.py); do not edit. {tris} triangles.\nexport const HEAD = {json.dumps({'nodes': NODES, 'parts': head})};\nexport const TEX = {json.dumps(tex)};\nexport const DATA = '{base64.b64encode(bytes(blob)).decode()}';\n"
    Path(path).write_text(js, encoding="utf-8", newline="\n")
    print(f"PACK {Path(path).name}: {tris} triangles, {len(head)} meshes, {len(js) / 1e6:.2f} MB")
