"""fishing_boat_kit.py: shapes shared by the parts of fishing_boat (fishing_boat*.py): many boards in one mesh with the grain along each, timbers and skins along sections, panes, chain, rope coils."""
import math
import random

import bmesh
import bpy
import shapes as S
import ward_parts as P
from mathutils import Euler, Matrix, Vector

PI, RAD = math.pi, math.pi / 180
V = Vector
RND = random.Random(1932)


def _mesh(bm):
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def span(x0, x1, y0, y1, z0, z1):
    return (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))


def boards(L, node="", mat="oak", bevel=.003, seg=1):
    """[(w, h, d, (x, y, z)[, turn about x, y, z in degrees])] in one mesh, the grain (v) along the longest side of each, every one its own piece of the wood"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    for q in L:
        w, h, d, at = q[:4]
        m = Matrix.Translation(V(at))
        if len(q) > 4:
            m = m @ Euler([a * RAD for a in q[4]]).to_matrix().to_4x4()
        dim, off = (w, h, d), (RND.random() * 3, RND.random() * 3)
        vs = [bm.verts.new((sx * w / 2, sy * h / 2, sz * d / 2)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        for f, ax in (((0, 1, 3, 2), 0), ((4, 6, 7, 5), 0), ((0, 4, 5, 1), 1), ((2, 3, 7, 6), 1), ((0, 2, 6, 4), 2), ((1, 5, 7, 3), 2)):
            fc = bm.faces.new([vs[i] for i in f])
            a, b = sorted((k for k in range(3) if k != ax), key=lambda k: dim[k])
            for lp in fc.loops:
                lp[lay].uv = (lp.vert.co[a] + off[0], lp.vert.co[b] + off[1])
        for v in vs:
            v.co = m @ v.co
    return S._add(_mesh(bm), node, mat, bevel, seg, uv="strip")


def loft(rings, node="", mat="oak", caps=True, bevel=0.0, angle=50, closed=False, seg=1, k=1.0):
    """closed sections of the same count, one after the other: u goes round the section, v along the timber (metres)"""
    R = [[V(p) for p in r] for r in rings]
    m, off = len(R[0]), RND.random() * 3
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    A = [[bm.verts.new(p) for p in r] for r in R]
    mid = [sum(r, V()) / m for r in R]
    per = [0]
    for a, b in zip(R[0], R[0][1:] + R[0][:1]):
        per.append(per[-1] + (b - a).length)
    v = [0]
    for a, b in zip(mid, mid[1:] + mid[:1]):
        v.append(v[-1] + (b - a).length)
    n = len(R)
    for i in range(n if closed else n - 1):
        for j in range(m):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            fc = bm.faces.new([A[a % n][b % m] for a, b in q])
            for lp, (a, b) in zip(fc.loops, q):
                lp[lay].uv = ((per[b] + off) * k, (v[a] + off) * k)
    if caps and not closed:
        for r, e in ((0, 1), (-1, -1)):
            fc = bm.faces.new(A[r][::e])
            for lp in fc.loops:
                lp[lay].uv = (lp.vert.co.z + lp.vert.co.x, lp.vert.co.y)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = sum((f.calc_center_median() * f.calc_area() for f in bm.faces), V()) / max(1e-9, sum(f.calc_area() for f in bm.faces))
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return S._add(_mesh(bm), node, mat, bevel, seg, uv="strip", angle=angle)


def bar(pts, w, h, node="", mat="oak", up=(0, 1, 0), bevel=0.0, seg=1, closed=False):
    """a squared timber along points: h along `up`, w across"""
    Q = [V(p) for p in pts]
    n, U = len(Q), V(up)
    rings = []
    for i, p in enumerate(Q):
        d = (Q[(i + 1) % n if closed else min(n - 1, i + 1)] - Q[(i - 1) % n if closed else max(0, i - 1)]).normalized()
        s = d.cross(U).normalized()
        t = s.cross(d).normalized()
        rings.append([p + s * a * w / 2 + t * b * h / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    return loft(rings, node, mat, bevel=bevel, seg=seg, closed=closed, angle=35)


def skin(grid, uv, look, node="", mat="oak", smooth=True, drop=None):
    """an open sheet of points grid[i][j] with uv[i][j]; its faces look the way look(centre) points; drop(i, j) leaves a cell out"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    A = [[bm.verts.new(p) for p in r] for r in grid]
    for i in range(len(A) - 1):
        for j in range(len(A[0]) - 1):
            if drop and drop(i, j):
                continue
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            try:
                f = bm.faces.new([A[a][b] for a, b in q])
            except ValueError:
                continue
            for lp, (a, b) in zip(f.loops, q):
                lp[lay].uv = uv[a][b]
            f.normal_update()
            if f.normal.dot(V(look(f.calc_center_median()))) < 0:
                f.normal_flip()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    return S._add(_mesh(bm), node, mat, uv="strip", smooth=smooth)


def slab(outer, holes, x0, t, node="", mat="oak", bevel=0.0):
    """an upright plate across the boat: outline and holes [(z, y)], from x0 to x0 + t"""
    turn = lambda L: [(-z, y) for z, y in L]
    return S.plate(turn(outer), [turn(h) for h in holes], t, (x0, 0, 0), node, mat, bevel, rot=[("Y", 90)], seg=1)


def side(outer, holes, z0, z1, node="", mat="oak", bevel=0.0):
    """a plate along the boat: outline and holes [(x, y)], from z0 to z1"""
    return S.plate(outer, holes, abs(z1 - z0), (0, 0, min(z0, z1)), node, mat, bevel, seg=1)


def rect(a0, a1, b0, b1):
    return [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]


def sheet(L, node="", mat="glass"):
    """panes as single sheets: ((x, y, z) of four corners)"""
    bm = bmesh.new()
    for q in L:
        bm.faces.new([bm.verts.new(p) for p in q])
    return S._add(S._from_bm(bm), node, mat, 0, 1, uv="box")


def heads(L, r=.0085, node="", mat="iron", h=.45, n=5):
    """rivet and bolt heads: [(point, outward normal)], all in one mesh"""
    bm = bmesh.new()
    for at, nn in L:
        nn, at = V(nn).normalized(), V(at)
        u = nn.orthogonal().normalized()
        w = nn.cross(u)
        R = [[bm.verts.new(at + (u * math.cos(k * 2 * PI / n) + w * math.sin(k * 2 * PI / n)) * r * q + nn * r * e) for k in range(n)] for q, e in ((1, -.1), (.7, h))]
        for k in range(n):
            bm.faces.new([R[0][k], R[0][(k + 1) % n], R[1][(k + 1) % n], R[1][k]])
        bm.faces.new(R[1])
    return S._add(S._from_bm(bm), node, mat)


def pipe(pts, r, node="", mat="iron", bend=.05, seg=10, n=4):
    return P.sweep(P.path(pts, bend, n), r, node, mat, seg)


def pole(pts, r, node="", mat="ash", seg=10):
    """a round spar: like a sweep, with the grain (v) along it"""
    ob = P.sweep(pts, r, node, mat, seg, uv="strip")
    for q in ob.data.uv_layers[0].data:
        q.uv = (q.uv[1], q.uv[0])
    return ob


def flange(at, r, t, node="", mat="iron", axis="Y", bolts=4, seg=20):
    S.lathe([(0, -t / 2), (r - .002, -t / 2), (r, -t / 2 + .002), (r, t / 2 - .002), (r - .002, t / 2), (0, t / 2)], at, node, mat, axis, seg)
    d = {"X": V((1, 0, 0)), "Y": V((0, 1, 0)), "Z": V((0, 0, 1))}[axis]
    u = d.orthogonal().normalized()
    w = d.cross(u)
    heads([(V(at) + d * e * t / 2 + (u * math.cos(2 * PI * k / bolts) + w * math.sin(2 * PI * k / bolts)) * r * .78, d * e) for k in range(bolts) for e in (1, -1)], r * .16, node, mat, .9)


def coil(at, r, rope, turns, layers, node="", mat="rope", seg=6, n=22, seed=1):
    """a rope laid down in a coil: flat turns, a few layers, no two quite the same"""
    g = random.Random(seed)
    pts = []
    for l in range(layers):
        rr = [r - rope * 1.9 * k for k in range(turns)]
        for k, q in enumerate(rr if l % 2 == 0 else rr[::-1]):
            dx, dz, e = (g.random() - .5) * rope * 1.6, (g.random() - .5) * rope * 1.6, 1 + (g.random() - .5) * .03
            for i in range(n):
                a = 2 * PI * i / n
                pts.append((at[0] + dx + q * e * math.cos(a), at[1] + rope * (1 + l * 1.75) + rope * .25 * math.sin(a * 2 + k), at[2] + dz + q / e * math.sin(a)))
    return P.sweep(pts, rope, node, mat, seg, uv="strip")


def chain(pts, wire, node="", mat="galv", seg=5, n=8):
    """links along points (one link per step of 3.3 wires... the points give the way, the links are set on it)"""
    Q = [V(p) for p in pts]
    pitch, L = wire * 5.2, [0]
    for a, b in zip(Q, Q[1:]):
        L.append(L[-1] + (b - a).length)
    bm = bmesh.new()
    k, s = 0, pitch / 2
    while s < L[-1]:
        i = next(i for i in range(len(Q) - 1) if L[i + 1] >= s)
        p = Q[i].lerp(Q[i + 1], (s - L[i]) / max(1e-9, L[i + 1] - L[i]))
        d = (Q[i + 1] - Q[i]).normalized()
        u = d.cross(V((0, 1, 0)))
        u = (u if u.length > .1 else V((0, 0, 1))).normalized()
        w = d.cross(u)
        if k % 2:
            u, w = (u + w * .6).normalized(), (w - u * .6).normalized()
        else:
            u, w = (w + u * .35).normalized(), (-u + w * .35).normalized()
        R = []
        for j in range(n):
            a = 2 * PI * j / n
            c = p + d * (math.cos(a) * wire * 2.1 + (wire * 1.35 if math.cos(a) > 0 else -wire * 1.35)) + u * math.sin(a) * wire * 1.75
            o = (d * math.cos(a) + u * math.sin(a)).normalized()
            R.append([bm.verts.new(c + (o * math.cos(q) + w * math.sin(q)) * wire) for q in (2 * PI * z / seg for z in range(seg))])
        for a, b in zip(R, R[1:] + R[:1]):
            for z in range(seg):
                bm.faces.new([a[z], a[(z + 1) % seg], b[(z + 1) % seg], b[z]])
        k += 1
        s += pitch
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return S._add(_mesh(bm), node, mat, angle=70)


def hollow(ob, eight):
    """cut the box with these eight corners (in the order of itertools.product) out of a closed part"""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in eight]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cut = bpy.data.objects.new("cut", _mesh(bm))
    bpy.context.scene.collection.objects.link(cut)
    m = ob.modifiers.new("cut", "BOOLEAN")
    m.object, m.operation, m.solver = cut, "DIFFERENCE", "EXACT"
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.remove(m)
    ob.data = me
    bpy.data.objects.remove(cut)


def disc_lathe(prof, at, node="", mat="iron", axis="X", seg=40, bevel=0.0):
    return S.lathe(prof, at, node, mat, axis, seg, bevel)
