"""STREET family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_street.py -- [--only ids] [--preview DIR]
Reel-detail pass 2026-12-06: lathed cast-iron lamp posts with glazed lanterns, weathered grey telegraph poles with
tarred feet, glass insulators and drooping line-wire stubs, traffic lights with cap hoods on a white-bordered backboard,
cast-iron benches with gapped grained slats, period border booms (thick banded round pole, timber pivot post,
counterweight, forked rest), big billowing cloth flags (Czech wedge, stripes and chakra in the cloth) on hemp halyards,
picket / split-rail / chunky barbed-wire fences, a lowered lower-quadrant semaphore with spectacle and lamp, enamel
mailboxes, an all-red bolted hydrant, bunting in three swags. Every footprint is kept (qa.py: +-15 % per axis).
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lib
from mathutils import Vector

M = lib.mat
PI = math.pi
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
TO_NY, TO_PY, TO_PX, TO_NX = (PI / 2, 0, 0), (-PI / 2, 0, 0), (0, PI / 2, 0), (0, -PI / 2, 0)  # lathe/cone +Z -> axis
SQ2 = math.sqrt(2)
GLASS = dict(color="#22313f", rough=0.12, metal=0.2)
LIT = dict(color="#ffe2a0", rough=0.3, emit="#ffc860", strength=2.5)
TRUNK = "#6e4a2e"


# ---------------- in-file mesh helpers (bmesh, no operators: cheap for hundreds of small parts) ----------------
def prism(b, pts, axis, d0, d1, m, smooth=False):
    """2D polygon extruded: axis 'y' -> pts are (x, z), extruded d0..d1 along Y; axis 'x' -> pts are (y, z) along X"""

    def P(u, w, d):
        return (u, d, w) if axis == "y" else (d, u, w)

    A = [b.bm.verts.new(P(u, w, d0)) for u, w in pts]
    B = [b.bm.verts.new(P(u, w, d1)) for u, w in pts]
    fs = [b.bm.faces.new(A), b.bm.faces.new(list(reversed(B)))]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        fs.append(b.bm.faces.new((A[i], A[j], B[j], B[i])))
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, smooth


def tube(b, pts, r, m, sides=6, smooth=True):
    """round tube swept along a polyline (wire, rope, scroll); r may be a function of the point index"""
    P = [Vector(p) for p in pts]
    n = len(P)
    T = []
    for i in range(n):
        t = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
        T.append(t.normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    N = T[0].cross(up).normalized()
    rings = []
    for i in range(n):
        N2 = N - T[i] * N.dot(T[i])
        if N2.length > 1e-6:
            N = N2.normalized()
        Bv = T[i].cross(N)
        rr = r(i) if callable(r) else r
        rings.append([b.bm.verts.new(P[i] + (N * math.cos(2 * PI * k / sides) + Bv * math.sin(2 * PI * k / sides)) * rr) for k in range(sides)])
    fs = []
    for a, c in zip(rings, rings[1:]):
        for k in range(sides):
            fs.append(b.bm.faces.new((a[k], a[(k + 1) % sides], c[(k + 1) % sides], c[k])))
    fs += [b.bm.faces.new(rings[0]), b.bm.faces.new(list(reversed(rings[-1])))]
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, smooth


def slab(b, rows, th, matf, smooth=True, normal=(0, 1, 0)):
    """thin closed sheet (cloth, pennant) from rows of mid-surface points; consecutive rows have equal length, the last
    row may be a single point (a tip). matf(i, j) -> material of cell i in row band j. Thickness th along normal."""
    off = Vector(normal) * (th / 2)
    F = [[b.bm.verts.new(Vector(p) - off) for p in row] for row in rows]
    K = [[b.bm.verts.new(Vector(p) + off) for p in row] for row in rows]
    out = []
    n = len(rows) - 1
    for j in range(n):
        L = len(rows[j])
        for i in range(L - 1):
            m = matf(i, j)
            if len(rows[j + 1]) == 1:
                out.append((b.bm.faces.new((F[j][i], F[j][i + 1], F[j + 1][0])), m))
                out.append((b.bm.faces.new((K[j][i + 1], K[j][i], K[j + 1][0])), m))
            else:
                out.append((b.bm.faces.new((F[j][i], F[j][i + 1], F[j + 1][i + 1], F[j + 1][i])), m))
                out.append((b.bm.faces.new((K[j][i + 1], K[j][i], K[j + 1][i], K[j + 1][i + 1])), m))
    L0 = len(rows[0])
    loop = [(0, i) for i in range(L0)] + [(j, len(rows[j]) - 1) for j in range(1, n + 1)]
    if len(rows[n]) > 1:
        loop += [(n, i) for i in range(len(rows[n]) - 2, -1, -1)]
    loop += [(j, 0) for j in range(n - 1, 0, -1)]
    for p, q in zip(loop, loop[1:] + loop[:1]):
        if p == q:
            continue
        m = matf(min(p[1], L0 - 2), min(p[0], n - 1))
        out.append((b.bm.faces.new((F[p[0]][p[1]], F[q[0]][q[1]], K[q[0]][q[1]], K[p[0]][p[1]])), m))
    for f, m in out:
        f.material_index, f.smooth = b._mi(m), smooth


def fluted(b, z0, z1, r0, r1, n, depth, m, seg=None):
    """fluted cast column (n vertical grooves) from z0 (radius r0) to z1 (r1)"""
    seg = seg or n * 4
    rings = []
    for z, r in ((z0, r0), (z1, r1)):
        ring = []
        for k in range(seg):
            a = 2 * PI * k / seg
            rr = r * (1 - depth * 0.5 * (1 - math.cos(n * a)))
            ring.append(b.bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
        rings.append(ring)
    fs = [b.bm.faces.new((rings[0][k], rings[0][(k + 1) % seg], rings[1][(k + 1) % seg], rings[1][k])) for k in range(seg)]
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, True


def sqf(b, z0, z1, h0, h1, m, cx=0.0, cy=0.0):
    """axis-aligned square frustum (half sides h0 at z0 -> h1 at z1): lantern panes, canopies, posts"""
    b.cone((cx, cy, (z0 + z1) / 2), h0 * SQ2, h1 * SQ2, z1 - z0, m, seg=4, rot=(0, 0, PI / 4), smooth=False)


def nut(b, loc, r, h, m, rot=(0, 0, 0)):
    """hex nut / bolt head"""
    b.cone(loc, r, r, h, m, seg=6, rot=rot, smooth=False)


def dome(b, loc, r, m, rot=(0, 0, 0)):
    """rivet / nail / carriage-bolt head (flattened half sphere toward local +Z)"""
    b.uvs(loc, r, m, seg=8, rings=4, scale=(1, 1, 0.5), rot=rot)


def chamf_post(b, z0, z1, h0, h1, c, m, cx=0.0, cy=0.0):
    """square timber post with chamfered corners (octagon section: 4 wide faces + 4 narrow chamfers), half side h0 at z0
    -> h1 at z1, chamfer c"""
    rings = []
    for z, h in ((z0, h0), (z1, h1)):
        cc = c * h / h0
        pts = [(h, -h + cc), (h, h - cc), (h - cc, h), (-h + cc, h), (-h, h - cc), (-h, -h + cc), (-h + cc, -h), (h - cc, -h)]
        rings.append([b.bm.verts.new((cx + x, cy + y, z)) for x, y in pts])
    fs = [b.bm.faces.new((rings[0][k], rings[0][(k + 1) % 8], rings[1][(k + 1) % 8], rings[1][k])) for k in range(8)]
    fs += [b.bm.faces.new(rings[0]), b.bm.faces.new(list(reversed(rings[1])))]
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, False


def cloth(b, nx, nz, pos, matf, th=0.012, diag=None):
    """two-sided flag cloth on an nx x nz grid of parameter cells (u across 0..1, w up 0..1) at pos(u, w). Every quad
    is split into two triangles (diag(i, j) True -> '/' diagonal, else '\\'), each taking matf(u, w) at its centroid,
    so colour borders that run along grid lines or cell diagonals stay sharp (the Czech wedge). Smooth shaded."""
    off = Vector((0, th / 2, 0))
    G = [[Vector(pos(i / nx, j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
    F = [[b.bm.verts.new(p - off) for p in row] for row in G]
    K = [[b.bm.verts.new(p + off) for p in row] for row in G]
    out = []

    def tri(a, c, d):
        m = matf((a[0] + c[0] + d[0]) / 3 / nx, (a[1] + c[1] + d[1]) / 3 / nz)
        out.append((b.bm.faces.new([F[q[1]][q[0]] for q in (a, c, d)]), m))
        out.append((b.bm.faces.new([K[q[1]][q[0]] for q in (d, c, a)]), m))

    for j in range(nz):
        for i in range(nx):
            p00, p10, p11, p01 = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            if diag is None or diag(i, j):
                tri(p00, p10, p11)
                tri(p00, p11, p01)
            else:
                tri(p00, p10, p01)
                tri(p10, p11, p01)
    loop = (
        [(i, 0) for i in range(nx + 1)]
        + [(nx, j) for j in range(1, nz + 1)]
        + [(i, nz) for i in range(nx - 1, -1, -1)]
        + [(0, j) for j in range(nz - 1, 0, -1)]
    )
    for p, q in zip(loop, loop[1:] + loop[:1]):
        u = min(max((p[0] + q[0]) / 2 / nx, 0.01), 0.99)
        w = min(max((p[1] + q[1]) / 2 / nz, 0.01), 0.99)
        out.append((b.bm.faces.new((F[p[1]][p[0]], F[q[1]][q[0]], K[q[1]][q[0]], K[p[1]][p[0]])), matf(u, w)))
    for f, m in out:
        f.material_index, f.smooth = b._mi(m), True


def hood(b, cx, y0, cz, r0, r1, a0, a1, d_top, d_end, m, seg=20):
    """lamp hood over a lens facing -Y: an arc a0..a1 (radians from +X toward +Z) of a thin ring r0..r1, reaching
    d_top forward at the top and tapering to d_end at the arc ends (the classic traffic-light cap)"""
    R = []
    mid, half = (a0 + a1) / 2, (a1 - a0) / 2
    for k in range(seg + 1):
        a = a0 + (a1 - a0) * k / seg
        d = d_end + (d_top - d_end) * (1 - (abs(a - mid) / half) ** 1.6)
        c, sn = math.cos(a), math.sin(a)
        R.append([b.bm.verts.new((cx + c * r, y, cz + sn * r)) for r, y in ((r1, y0), (r0, y0), (r0, y0 - d), (r1, y0 - d))])
    fs = []
    for p, q in zip(R, R[1:]):
        for i in range(4):
            j = (i + 1) % 4
            fs.append(b.bm.faces.new((p[i], q[i], q[j], p[j])))
    fs += [b.bm.faces.new(R[0]), b.bm.faces.new(list(reversed(R[-1])))]
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, False


def rough_rail(b, x0, x1, zc, sag, rr, m, mend, rnd, n=14, ns=7, grain=None):
    """split-log rail: irregular faceted section, sagging by 'sag' in the middle, slanted uneven end cuts with end grain;
    optional dark grain grooves along the front"""
    ph = rnd.uniform(0, 2 * PI)
    base = [rr * rnd.uniform(0.78, 1.1) for _ in range(ns)]
    cut0, cut1 = rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04)
    zz = lambda t: zc - sag * math.sin(PI * t)
    rings = []
    for k in range(n + 1):
        t = k / n
        x = x0 + (x1 - x0) * t
        ring = []
        for q in range(ns):
            a = 2 * PI * q / ns + ph
            r = base[q] * (1 + 0.05 * math.sin(3.1 * PI * t + 1.7 * q))
            dx = (cut0 * math.cos(a + 0.6) if k == 0 else 0) + (cut1 * math.cos(a - 0.5) if k == n else 0)
            ring.append(b.bm.verts.new((x + dx, r * math.cos(a), zz(t) + 0.9 * r * math.sin(a))))
        rings.append(ring)
    fs = []
    for A, B in zip(rings, rings[1:]):
        for q in range(ns):
            fs.append(b.bm.faces.new((A[q], A[(q + 1) % ns], B[(q + 1) % ns], B[q])))
    k = b._mi(m)
    for f in fs:
        f.material_index, f.smooth = k, False
    ke = b._mi(mend)
    for f in (b.bm.faces.new(rings[0]), b.bm.faces.new(list(reversed(rings[-1])))):
        f.material_index, f.smooth = ke, False
    if grain:  # grooves along the facets that face front (-Y) and front-up
        mids = sorted(range(ns), key=lambda q: math.cos(2 * PI * (q + 0.5) / ns + ph))
        for q in mids[:2]:
            a = 2 * PI * (q + 0.5) / ns + ph
            t0, t1 = rnd.uniform(0.03, 0.35), rnd.uniform(0.65, 0.97)
            pts = []
            for t in [t0 + (t1 - t0) * s_ / 8 for s_ in range(9)]:
                r = 0.5 * (
                    base[q] * (1 + 0.05 * math.sin(3.1 * PI * t + 1.7 * q)) + base[(q + 1) % ns] * (1 + 0.05 * math.sin(3.1 * PI * t + 1.7 * ((q + 1) % ns)))
                )
                r = r * math.cos(PI / ns) + 0.0008
                pts.append((x0 + (x1 - x0) * t, r * math.cos(a), zz(t) + 0.9 * r * math.sin(a)))
            tube(b, pts, 0.0038, grain, sides=3, smooth=False)


# ---------------- street & rail furniture ----------------
def lamp_post(v):
    """cast-iron Dutch town lamp (reel r5): stone footing, octagonal plinth, bell base with ribs and a service door,
    fluted shaft with collars, ladder bar with brass balls and scroll brackets, square glazed lantern (panes glow,
    iron corner posts + glazing bars), pyramid canopy with brass corner knobs, crown and finial. 0.62 x 4.9 m."""
    iron = M(v.get("iron", "#26292d"), 0.4, 0.35)
    brass = M("#d0a548", 0.26, 0.88)
    glow = M("#fff1c4", 0.2, emit="#ffd27a", strength=v.get("glow", 3.0))
    stone, bolt = M("#8f8a80", 0.9), M("#3a3d42", 0.3, 0.8)
    P = [lib.box((0.6, 0.6, 0.06), (0, 0, 0.03), stone, 0.015)]
    P.append(lib.lathe([(0.27, 0.06), (0.27, 0.15), (0.245, 0.19), (0.0, 0.19)], (0, 0, 0), iron, seg=8, rot=(0, 0, PI / 8), smooth=False))
    P.append(
        lib.lathe(
            [
                (0.215, 0.19),
                (0.215, 0.25),
                (0.19, 0.285),
                (0.168, 0.31),
                (0.162, 0.56),
                (0.188, 0.59),
                (0.188, 0.63),
                (0.15, 0.67),
                (0.128, 0.76),
                (0.112, 0.92),
                (0.098, 1.0),
                (0.118, 1.03),
                (0.118, 1.07),
                (0.088, 1.1),
                (0.08, 1.17),
            ],
            (0, 0, 0),
            iron,
            seg=32,
        )
    )
    P.append(lib.torus(0.104, 0.014, (0, 0, 1.05), brass, seg=32, mseg=8))
    b = lib.Bm()
    for k in range(8):  # cast ribs on the bell (skipping the door side)
        a = 2 * PI * k / 8 + PI / 8
        if abs(a - 3 * PI / 2) < 0.5:
            continue
        b.cube((math.cos(a) * 0.166, math.sin(a) * 0.166, 0.435), (0.03, 0.03, 0.22), iron, rot=(0, 0, a))
    for sx in (-1, 1):
        for sy in (-1, 1):
            nut(b, (sx * 0.17, sy * 0.17, 0.2), 0.022, 0.025, bolt)
    # service door with hinge + brass keyhole (front -Y)
    b.cube((0, -0.166, 0.435), (0.13, 0.03, 0.19), iron)
    b.cube((0, -0.178, 0.435), (0.1, 0.012, 0.15), iron)
    b.cone((0.045, -0.188, 0.44), 0.012, 0.012, 0.012, brass, seg=10, rot=TO_NY)
    b.cone((-0.065, -0.183, 0.435), 0.01, 0.01, 0.17, bolt, seg=8)
    # fluted shaft + collars
    fluted(b, 1.16, 3.56, 0.078, 0.062, 16, 0.14, iron)
    P.append(b.obj("lamp_base"))
    for z, r in ((1.2, 0.082), (2.25, 0.074), (2.33, 0.073)):
        P.append(lib.torus(r, 0.013, (0, 0, z), iron, seg=28, mseg=6))
    P.append(
        lib.lathe(
            [
                (0.062, 3.55),
                (0.08, 3.58),
                (0.08, 3.62),
                (0.066, 3.66),
                (0.066, 3.74),
                (0.095, 3.78),
                (0.095, 3.83),
                (0.072, 3.87),
                (0.062, 3.95),
                (0.09, 3.975),
                (0.1, 3.99),
                (0.06, 4.0),
            ],
            (0, 0, 0),
            iron,
            seg=28,
        )
    )
    P.append(lib.torus(0.096, 0.012, (0, 0, 3.805), brass, seg=28, mseg=6))
    # ladder bar with brass balls + scroll brackets under it
    P.append(lib.rod((-0.26, 0, 3.7), (0.26, 0, 3.7), 0.021, iron, seg=12))
    b = lib.Bm()
    for s in (-1, 1):
        b.uvs((s * 0.278, 0, 3.7), 0.034, brass, seg=14, rings=8)
        # scroll bracket: a spiral curl beside the shaft that unwinds and sweeps up under the ladder bar end
        sp = []
        for k in range(17):
            t = k / 16
            a = 5 * PI / 6 + 2.25 * PI * (1 - t)
            r = 0.01 + 0.025 * t
            sp.append((s * (0.108 + r * math.cos(a)), 0, 3.36 + r * math.sin(a)))
        tube(b, sp + [(s * 0.115, 0, 3.44), (s * 0.17, 0, 3.53), (s * 0.212, 0, 3.61), (s * 0.226, 0, 3.682)], 0.014, iron, sides=8)
    # lantern: pan, glowing panes, corner posts, glazing bars, band, canopy, corner knobs, crown, finial
    sqf(b, 3.99, 4.07, 0.07, 0.15, iron)
    sqf(b, 4.07, 4.1, 0.155, 0.155, iron)
    sqf(b, 4.1, 4.47, 0.135, 0.195, glow)
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(b, [(sx * 0.145, sy * 0.145, 4.09), (sx * 0.205, sy * 0.205, 4.48)], 0.014, iron, sides=6)
            b.uvs((sx * 0.245, sy * 0.245, 4.54), 0.024, brass, seg=10, rings=6)
    zc, hc = 4.285, 0.165
    for s in (-1, 1):  # glazing cross on each face + mid band
        tube(b, [(s * 0.137, 0, 4.1), (s * 0.198, 0, 4.47)], 0.008, iron, sides=5)
        tube(b, [(0, s * 0.137, 4.1), (0, s * 0.198, 4.47)], 0.008, iron, sides=5)
        tube(b, [(s * (hc + 0.004), -hc, zc), (s * (hc + 0.004), hc, zc)], 0.008, iron, sides=5)
        tube(b, [(-hc, s * (hc + 0.004), zc), (hc, s * (hc + 0.004), zc)], 0.008, iron, sides=5)
    sqf(b, 4.47, 4.5, 0.2, 0.21, iron)
    sqf(b, 4.5, 4.535, 0.25, 0.25, iron)
    sqf(b, 4.535, 4.7, 0.25, 0.07, iron)
    P.append(b.obj("lantern"))
    P.append(lib.lathe([(0.075, 4.69), (0.075, 4.72), (0.055, 4.745), (0.07, 4.765), (0.05, 4.8), (0.02, 4.82), (0, 4.825)], (0, 0, 0), iron, seg=20))
    P.append(lib.sphere(0.03, (0, 0, 4.845), brass, 14, 8))
    P.append(lib.cyl(0.014, 0.05, (0, 0, 4.875), brass, seg=10, bevel=0, r2=0.0))
    return lib.join(P, "lamp")


def pole(v):
    """weathered telegraph pole (reels v10/v12, grid frame 2): grey sun-bleached wood with raised grain and dark checks,
    a deep black tarred foot with a ragged top edge, steel cap, two grey cross-arms on through-bolts and diagonal
    straps, wooden pins with green glass / white porcelain insulators, tie wires and drooping line-wire stubs leaving
    each insulator both ways, step bolts, number tag, copper earth wire. 2.2 x 8.0 x 0.29 m."""
    wood, tar, crack = M("#6c665e", 0.9), M("#16130f", 0.6), M("#221f1c", 0.95)
    grain, arm = M("#48433d", 0.92), M("#645e56", 0.88)
    steel, cap = M("#4a4d52", 0.35, 0.75), M("#7d8288", 0.3, 0.85)
    glassg, porc = M("#4fb3a2", 0.06, 0.05), M("#f2efe6", 0.22)
    wire, line, alu = M("#b8784a", 0.3, 0.9), M("#2e2c2a", 0.45, 0.6), M("#c9ccd0", 0.3, 0.85)
    rz = lambda z: 0.13 - 0.025 * z / 7.9  # pole radius at height z
    P = [lib.lathe([(0.13, 0), (rz(2.0), 2.0), (rz(7.9), 7.9), (0, 7.9)], (0, 0, 0), wood, seg=18)]
    P.append(lib.lathe([(0.1345, 0.0), (0.1338, 1.42), (0.128, 1.46)], (0, 0, 0), tar, seg=18, cap=False))
    P.append(lib.lathe([(0.112, 7.88), (0.112, 7.93), (0.085, 7.98), (0, 8.0)], (0, 0, 0), cap, seg=18))
    rnd = random.Random(7)
    b = lib.Bm()
    for k in range(7):  # tar runs above the band
        a = rnd.uniform(0, 2 * PI)
        h = rnd.uniform(0.05, 0.16)
        r = rz(1.45) + 0.002
        b.cube((math.cos(a) * r, math.sin(a) * r, 1.44 + h / 2), (0.03, 0.006, h), tar, rot=(0, 0, a + PI / 2))
    for k in range(26):  # raised grain lines all round, following the taper
        a = 2 * PI * k / 26 + rnd.uniform(-0.08, 0.08)
        z0 = rnd.uniform(1.5, 4.5)
        z1 = min(7.85, z0 + rnd.uniform(1.2, 3.6))
        tube(b, [(math.cos(a) * rz(z) * 0.985, math.sin(a) * rz(z) * 0.985, z) for z in (z0, (z0 + z1) / 2, z1)], 0.0045, grain, sides=3, smooth=False)
    for i in range(11):  # checks (deep dark cracks)
        z = rnd.uniform(1.6, 6.8)
        a = rnd.uniform(0, 2 * PI)
        r = rz(z) - 0.002
        b.cube((math.cos(a) * r, math.sin(a) * r, z), (0.016, 0.02, rnd.uniform(0.6, 1.8)), crack, rot=(0, 0, a))
    for z in (7.3, 6.75):
        P.append(lib.box((2.2, 0.095, 0.11), (0, 0, z), arm, 0.02))
        for k in range(4):  # grain on the arm faces
            for sy in (-1, 1):
                x0 = rnd.uniform(-1.0, 0.3)
                b.cube((x0 + 0.35, sy * 0.0478, z + rnd.uniform(-0.035, 0.035)), (rnd.uniform(0.4, 0.8), 0.003, 0.004), grain)
        for s in (-1, 1):
            b.cube((0, s * 0.052, z), (0.09, 0.008, 0.09), steel)
            nut(b, (0, s * 0.06, z), 0.022, 0.018, steel, rot=TO_PY if s > 0 else TO_NY)
            b.cube((s * 1.1, 0, z), (0.006, 0.07, 0.08), crack)  # end grain check
            for sy in (-1, 1):  # diagonal straps front + back
                p1, p2 = (s * 0.46, sy * 0.058, z - 0.04), (s * 0.03, sy * (rz(z - 0.44) + 0.004), z - 0.44)
                tube(b, [p1, p2], 0.012, steel, sides=4, smooth=False)
                nut(b, (s * 0.46, sy * 0.066, z - 0.03), 0.015, 0.012, steel, rot=TO_PY if sy > 0 else TO_NY)
                if s > 0:
                    nut(b, (0, sy * (rz(z - 0.44) + 0.014), z - 0.44), 0.02, 0.014, steel, rot=TO_PY if sy > 0 else TO_NY)
            for x in (s * 0.5, s * 0.95):  # pin + insulator + tie wire + line-wire stubs drooping away both ways
                b.cone((x, 0, z + 0.09), 0.02, 0.016, 0.08, arm, seg=8)
                prof = [
                    (0.022, 0),
                    (0.05, 0.0),
                    (0.055, 0.014),
                    (0.05, 0.032),
                    (0.04, 0.042),
                    (0.047, 0.056),
                    (0.047, 0.074),
                    (0.032, 0.098),
                    (0.013, 0.11),
                    (0, 0.113),
                ]
                P.append(lib.lathe(prof, (x, 0, z + 0.12), glassg if z > 7 else porc, seg=16))
                P.append(lib.torus(0.041, 0.007, (x, 0, z + 0.169), wire, seg=16, mseg=4))
                for sy in (-1, 1):
                    tube(
                        b,
                        [
                            (x, sy * 0.03, z + 0.17),
                            (x, sy * 0.07, z + 0.169),
                            (x, sy * 0.098, z + 0.162),
                            (x, sy * 0.118, z + 0.148),
                            (x, sy * 0.131, z + 0.128),
                            (x, sy * 0.138, z + 0.104),
                        ],
                        0.011,
                        line,
                        sides=6,
                    )
                    for q in range(3):  # binding turns on the wire beside the insulator
                        b.cone((x, sy * (0.052 + 0.012 * q), z + 0.1685), 0.0145, 0.0145, 0.007, wire, seg=8, rot=R90X)
    for i in range(11):  # step bolts, alternating sides
        z = 2.2 + i * 0.4
        s = 1 if i % 2 else -1
        r = rz(z)
        tube(b, [(s * (r - 0.02), 0, z), (s * (r + 0.15), 0, z), (s * (r + 0.17), 0, z + 0.04)], 0.012, steel, sides=6)
        nut(b, (s * (r + 0.005), 0, z), 0.02, 0.014, steel, rot=TO_PX if s > 0 else TO_NX)
    # copper earth wire down the back of the pole, held by staples, into the ground
    tube(b, [(0, rz(z) + 0.004, z) for z in (0.0, 2.0, 4.0, 6.0, 6.62)], 0.006, wire, sides=5)
    for z in (0.6, 1.6, 2.6, 3.6, 4.6, 5.6):
        b.cube((0, rz(z) + 0.006, z), (0.03, 0.006, 0.01), steel)
    b.cube((0, -rz(1.75) - 0.003, 1.75), (0.1, 0.008, 0.07), alu)
    for k in range(3):
        b.cube((-0.025 + k * 0.025, -rz(1.75) - 0.008, 1.75), (0.012, 0.004, 0.04), crack)
    for sx in (-1, 1):
        dome(b, (sx * 0.04, -rz(1.75) - 0.008, 1.775), 0.005, steel, rot=TO_NY)
    P.append(b.obj("pole_parts"))
    return lib.join(P, "pole")


def traffic_light(v):
    """Dutch traffic light (reel v07): galvanised pole on a bolted foot, reflective band, yellow push-button box, collar,
    a slim 3-lamp housing with seams and door hinges in front of a wide black backboard with a white reflective border,
    deep cap hoods over each lens, domed lenses (the lit one bright and glowing, the others tinted glass). Lenses face
    -Y. 0.38 x 4.1 x 0.34 m."""
    galv, body = M("#8d9298", 0.34, 0.7), M("#25282c", 0.4, 0.25)
    plate, white = M("#111214", 0.78), M("#f4f2ec", 0.4)
    inner, steel, btn = M("#08090a", 0.9), M("#5a5e63", 0.3, 0.85), M("#f2c230", 0.4)
    P = [lib.lathe([(0.16, 0), (0.16, 0.035), (0.12, 0.05), (0.1, 0.12), (0.082, 0.22), (0.07, 0.27), (0, 0.27)], (0, 0, 0), galv, seg=28)]
    P.append(lib.cyl(0.07, 2.8, (0, 0, 0.27 + 1.4), galv, seg=24, bevel=0))
    P.append(lib.lathe([(0.082, 3.0), (0.09, 3.02), (0.09, 3.08), (0.1, 3.1), (0.1, 3.13), (0, 3.13)], (0, 0, 0), body, seg=24))
    b = lib.Bm()
    for k in range(4):
        a = PI / 4 + k * PI / 2
        nut(b, (math.cos(a) * 0.132, math.sin(a) * 0.132, 0.045), 0.02, 0.02, steel)
    for z in (2.05, 2.15):  # reflective band
        b.cone((0, 0, z), 0.073, 0.073, 0.05, white, seg=24)
    # push button box (front, at hand height)
    b.cube((0, -0.1, 1.15), (0.13, 0.07, 0.22), btn)
    b.cube((0, -0.137, 1.08), (0.09, 0.006, 0.06), plate)
    b.cone((0, -0.137, 1.2), 0.028, 0.028, 0.012, plate, seg=14, rot=TO_NY)
    b.cone((0, -0.144, 1.2), 0.02, 0.018, 0.008, steel, seg=14, rot=TO_NY)
    for z in (1.065, 1.095):
        b.cube((0, -0.141, z), (0.06, 0.003, 0.01), white)
    # housing (y -0.03 .. 0.13) seams, back door hinges + latch
    YF, YC = -0.03, 0.05
    for z in (3.445, 3.695):
        b.cube((0, YC, z), (0.206, 0.166, 0.01), plate)
    for z in (3.25, 3.85):
        b.cone((-0.07, 0.135, z), 0.011, 0.011, 0.08, steel, seg=8)
    b.cube((0.07, 0.135, 3.57), (0.024, 0.012, 0.08), steel)
    # backboard (behind the lamp faces) with a white reflective border on its front
    BY = 0.06
    for z in (3.087, 4.053):
        b.cube((0, BY - 0.011, z), (0.38, 0.005, 0.034), white)
    for x in (-0.173, 0.173):
        b.cube((x, BY - 0.011, 3.57), (0.034, 0.005, 1.0), white)
    for z, c, dim, on in (
        (3.82, "#ff3a22", "#3a0d08", v["on"] == "red"),
        (3.57, "#ffb020", "#3a2608", v["on"] == "amber"),
        (3.32, "#3cf070", "#08301a", v["on"] == "green"),
    ):
        lens = M(c, 0.12, emit=c, strength=9.0) if on else M(dim, 0.06, 0.15)
        hood(b, 0.0, YF + 0.002, z, 0.082, 0.09, -0.42, PI + 0.42, 0.15, 0.05, body)
        halo = M(dim, 0.3, emit=c, strength=1.6) if on else inner  # the lit lamp's reflector glows a soft halo
        b.cone((0, YF - 0.004, z), 0.081, 0.081, 0.008, halo, seg=28, rot=R90X)  # reflector ring inside the hood
        P.append(lib.torus(0.078, 0.008, (0, YF - 0.006, z), body, rot=R90X, seg=28, mseg=6))
        P.append(lib.lathe([(0.072, 0), (0.07, 0.01), (0.058, 0.022), (0.03, 0.03), (0, 0.032)], (0, YF - 0.006, z), lens, seg=28, rot=TO_NY))
    P.append(b.obj("tl_parts"))
    P.append(lib.box((0.2, 0.16, 0.9), (0, YC, 3.57), body, 0.04))
    P.append(lib.box((0.38, 0.018, 1.0), (0, BY, 3.57), plate, 0.008))
    P.append(lib.lathe([(0.09, 4.0), (0.088, 4.03), (0.06, 4.065), (0.025, 4.09), (0, 4.095)], (0, YC, 0), body, seg=24))
    return lib.join(P, "tlight")


def bench(v):
    """park / station bench (reel r5 street, r1 station): two cast-iron ends (cabriole front leg, raked rear leg rising
    to the back, armrest with a scroll, ring ornament, stretcher), five bevelled seat slats and three raked back slats
    with clear gaps and grain, dark flush carriage bolts over the supports, centre support, foot pads. Faces -Y."""
    paint = v.get("paint", False)
    if paint:
        woods, grainm = [M(v["wood"], 0.48), M("#456f50", 0.48)], M("#2c4a33", 0.62)
    else:
        woods, grainm = [M(c, 0.78) for c in (v.get("wood", "#6e4e39"), "#654833", "#775641")], M("#47321f", 0.86)
    iron, bolt, pad = M(v.get("iron", "#2a2c2f"), 0.42, 0.4), M("#1c1d1f", 0.45, 0.55), M("#1c1d1f", 0.85)
    rnd = random.Random(3)
    P = []
    b = lib.Bm()
    seat = [-0.21 + i * 0.118 for i in range(4)]
    for k, y in enumerate(seat):  # four wide seat slats (front at -Y), 33 mm gaps that read at frame scale
        P.append(lib.box((1.8, 0.085, 0.038), (0, y, 0.45), woods[k % len(woods)], 0.008))
        if not paint:  # one long soft grain streak per slat
            L = rnd.uniform(0.9, 1.4)
            x = rnd.uniform(-0.86 + L / 2, 0.86 - L / 2)
            b.cube((x, y + rnd.uniform(-0.02, 0.02), 0.4692), (L, 0.006, 0.0024), grainm)
    ang = math.radians(11)
    nrm = Vector((0, -math.cos(ang), math.sin(ang)))
    backs = []
    for i in range(3):  # back slats, raked, 35 mm gaps
        t = 0.055 + i * 0.11
        y, z = 0.155 + t * math.sin(ang), 0.57 + t * math.cos(ang)
        backs.append((y, z))
        P.append(lib.box((1.8, 0.03, 0.075), (0, y, z), woods[(i + 1) % len(woods)], 0.007, rot=(-ang, 0, 0)))
        for k in range(0 if paint else 1):
            L = rnd.uniform(0.4, 1.2)
            x = rnd.uniform(-0.88 + L / 2, 0.88 - L / 2)
            c = Vector((x, y, z)) + nrm * 0.0152 + Vector((0, math.sin(ang), math.cos(ang))) * rnd.uniform(-0.025, 0.025)
            b.cube(tuple(c), (L, 0.0024, 0.004), grainm, rot=(-ang, 0, 0))
    for x in (-0.77, 0.77, 0.0):  # dark flush carriage bolts over the supports only
        for y in seat:
            for dy in (-0.02, 0.02):
                dome(b, (x, y + dy, 0.469), 0.0075, bolt)
        if x != 0.0:
            for y, z in backs:
                for dz in (-0.02, 0.02):
                    c = Vector((x, y, z)) + nrm * 0.015 + Vector((0, math.sin(ang), math.cos(ang))) * dz
                    dome(b, tuple(c), 0.007, bolt, rot=(PI / 2 - ang, 0, 0))
    for x in (-0.77, 0.77):
        w = 0.045
        b.cube((x, -0.02, 0.415), (w, 0.48, 0.035), iron)  # seat rail
        tube(b, [(x, -0.25, 0.0), (x, -0.215, 0.06), (x, -0.2, 0.2), (x, -0.205, 0.32), (x, -0.215, 0.43)], 0.022, iron, sides=8)  # front leg
        tube(
            b, [(x, 0.255, 0.0), (x, 0.215, 0.15), (x, 0.19, 0.32), (x, 0.185, 0.45), (x, 0.2, 0.6), (x, 0.235, 0.78), (x, 0.262, 0.92)], 0.024, iron, sides=8
        )  # rear leg -> back
        tube(
            b,
            [
                (x, 0.215, 0.7),
                (x, 0.05, 0.69),
                (x, -0.15, 0.665),
                (x, -0.235, 0.655),
                (x, -0.262, 0.62),
                (x, -0.245, 0.585),
                (x, -0.215, 0.595),
                (x, -0.222, 0.62),
            ],
            0.02,
            iron,
            sides=8,
        )  # armrest + scroll
        tube(b, [(x, -0.185, 0.655), (x, -0.19, 0.55), (x, -0.205, 0.44)], 0.016, iron, sides=8)  # arm post
        tube(b, [(x, -0.2, 0.13), (x, 0.0, 0.11), (x, 0.205, 0.13)], 0.016, iron, sides=8)  # stretcher
        ring = [(x, 0.012 + 0.075 * math.cos(2 * PI * k / 16), 0.27 + 0.075 * math.sin(2 * PI * k / 16)) for k in range(17)]
        tube(b, ring, 0.013, iron, sides=6)
        tube(b, [(x, 0.0, 0.125), (x, 0.005, 0.195)], 0.012, iron, sides=6)
        tube(b, [(x, 0.01, 0.345), (x, 0.0, 0.405)], 0.012, iron, sides=6)
        for y in (-0.25, 0.255):
            b.cube((x, y, 0.012), (0.07, 0.08, 0.024), pad)
    b.cube((0, -0.02, 0.415), (0.04, 0.46, 0.03), iron)  # centre support under the seat
    tube(b, [(0, -0.2, 0.41), (0, -0.19, 0.2), (0, -0.21, 0.0)], 0.018, iron, sides=8)
    tube(b, [(0, 0.19, 0.41), (0, 0.18, 0.2), (0, 0.21, 0.0)], 0.018, iron, sides=8)
    for y in (-0.21, 0.21):
        b.cube((0, y, 0.012), (0.06, 0.07, 0.024), pad)
    P.append(b.obj("bench_parts"))
    return lib.join(P, "bench")


def barrier(v):
    """period border boom (reels v10/v12 'border', 'officer'): concrete footing, a plain timber pivot post (solid stock
    with two cheeks and rounded tops, iron straps with bolts, an iron pin with washers and nuts), a thick round boom with
    long bold c1/c2 bands tapering to a domed tip, a banded cast-iron counterweight block on the short end, and a forked
    timber rest post with an iron strap under the tip. Boom toward +X. 4.58 x 1.12 x 0.31 m.
    Moving part (blender/PARTS.md): the boom + counterweight is 'arm' (turn about the pin, positive raises the tip,
    0..85 deg). The weight is narrower than the fork and the stock stops below its swing, so it drops between the
    cheeks when the boom goes up."""
    c1, c2 = M(v["c1"], 0.36), M(v["c2"], 0.4)
    wood, wdark, grain = M("#6f6961", 0.85), M("#4a4540", 0.9), M("#56514a", 0.9)
    iron, steel, conc = M("#2b2d30", 0.55, 0.45), M("#7d8288", 0.3, 0.85), M("#9a958c", 0.9)
    Z = 0.95
    P = [lib.box((0.34, 0.3, 0.08), (0, 0, 0.04), conc, 0.015)]
    P.append(lib.box((0.2, 0.2, 0.39), (0, 0, 0.275), wood, 0.02))  # stock between the cheeks (below the weight's swing)
    for s in (-1, 1):
        P.append(lib.box((0.2, 0.042, 0.95), (0, s * 0.121, 0.555), wood, 0.012))  # cheeks with rounded tops
        P.append(lib.cyl(0.1, 0.042, (0, s * 0.121, 1.02), wood, rot=R90X, seg=24, bevel=0.01))
    b = lib.Bm()
    for z in (0.22, 0.42):  # iron straps round the post (stock + cheeks), bolted through
        b.cube((0, 0, z), (0.212, 0.3, 0.035), iron)
        for s in (-1, 1):
            dome(b, (0.055, s * 0.151, z), 0.012, steel, rot=TO_PY if s > 0 else TO_NY)
            dome(b, (-0.055, s * 0.151, z), 0.012, steel, rot=TO_PY if s > 0 else TO_NY)
    for s in (-1, 1):  # upper strap: one band round each cheek, the fork between them left open for the weight
        b.cube((0, s * 0.1255, 0.68), (0.212, 0.051, 0.035), iron)
        for x in (-0.055, 0.055):
            dome(b, (x, s * 0.151, 0.68), 0.012, steel, rot=TO_PY if s > 0 else TO_NY)
    for s in (-1, 1):  # grain + a check on the cheeks
        for k, (x, z0, z1) in enumerate(((-0.06, 0.12, 0.9), (0.03, 0.28, 1.05), (0.07, 0.1, 0.55))):
            b.cube((x, s * 0.1425, (z0 + z1) / 2), (0.005, 0.003, z1 - z0), grain)
        b.cube((-0.02, s * 0.1425, 0.85), (0.01, 0.004, 0.25), wdark)
    for s in (-1, 1):  # pivot pin: washer + nut each side
        b.cone((0, s * 0.146, Z), 0.05, 0.05, 0.008, steel, seg=20, rot=R90X)
        nut(b, (0, s * 0.154, Z), 0.028, 0.012, iron, rot=TO_PY if s > 0 else TO_NY)
    b.cone((0, 0, Z), 0.024, 0.024, 0.32, iron, seg=12, rot=R90X)
    # boom: long bold bands (tip band c1), tapering 0.095 -> 0.07 m radius; raises about the pin (axis -Y: tip up)
    r = lambda x: 0.095 - 0.025 * max(0.0, x) / 4.1
    edges = [-0.36, 0.12, 0.72, 1.32, 1.92, 2.52, 3.12, 3.62, 4.1]
    nb = len(edges) - 1
    with lib.part("arm", kind="turn", pivot=(0, 0, Z), axis=(0, -1, 0), lo=0, hi=85):
        for k in range(nb):
            x0, x1 = edges[k], edges[k + 1]
            m = c1 if (nb - 1 - k) % 2 == 0 else c2
            b.cone(((x0 + x1) / 2, 0, Z), r(x0), r(x1), x1 - x0, m, seg=28, rot=TO_PX, cap=False)
        lib.lathe([(r(4.1), 0), (r(4.1) * 0.94, 0.025), (r(4.1) * 0.7, 0.05), (0.0, 0.062)], (4.1, 0, Z), c1, seg=28, rot=TO_PX)
        # counterweight on the short end: a cast block 0.19 thick (fits the 0.2 fork), two steel bands, end nut
        lib.box((0.245, 0.19, 0.29), (-0.2975, 0, Z), iron, 0.03)
        for x in (-0.36, -0.235):
            b.cube((x, 0, Z), (0.016, 0.194, 0.296), steel)
        b.cone((-0.4225, 0, Z), 0.055, 0.055, 0.008, steel, seg=16, rot=TO_NX)
        nut(b, (-0.43, 0, Z), 0.03, 0.02, steel, rot=TO_NX)
    # forked timber rest post under the boom tip, iron strap, dark damp foot
    fx = 3.85
    b.cone((fx, 0, 0.43), 0.062, 0.055, 0.86, wood, seg=8, smooth=False)
    b.cone((fx, 0, 0.06), 0.064, 0.063, 0.12, wdark, seg=8, smooth=False)
    zb = Z - r(fx)
    for s in (-1, 1):
        tube(b, [(fx, 0, 0.82), (fx, s * 0.05, zb - 0.01), (fx, s * 0.1, Z - 0.01), (fx, s * 0.105, Z + 0.04)], 0.026, wood, sides=7)
    b.cube((fx, 0, zb - 0.02), (0.07, 0.07, 0.04), wood)
    b.cone((fx, 0, 0.74), 0.058, 0.058, 0.03, iron, seg=8, smooth=False)
    for k in range(3):
        b.cube((fx + 0.058 * math.cos(1.2 * k), 0.058 * math.sin(1.2 * k), 0.5 + 0.12 * k), (0.004, 0.004, 0.2), grain, rot=(0, 0, 1.2 * k))
    P.append(b.obj("barrier_parts"))
    return lib.join(P, "barrier")


def flagpole(v):
    """flag pole (reels v10/v12 border posts): bolted ground sleeve, tapered aluminium pole, truck with pulley sheave,
    gold ball finial, a hemp halyard (both runs) down to a brass cleat with a hanging rope hank, and a big billowing
    cloth flag: 2.5 deep diagonal fold waves, the fly edge kicking out, the fly corner drooping; stripes / the Czech
    wedge / the chakra are in the cloth. Hoist hem with snap hooks. 1.86 x 6.14 m, flag flies toward +X."""
    alu, gold = M("#d6d8db", 0.28, 0.85), M("#d9a441", 0.24, 0.9)
    rope, dark = M("#a88d62", 0.85), M("#3a3d42", 0.45, 0.6)
    cloth_m = [M(c, 0.7) for c in v["cols"]]
    n = len(cloth_m)
    P = [lib.lathe([(0.09, 0), (0.09, 0.05), (0.075, 0.08), (0.07, 0.25), (0.078, 0.27), (0.078, 0.3), (0.056, 0.32), (0, 0.32)], (0, 0, 0), dark, seg=24)]
    P.append(lib.lathe([(0.056, 0.3), (0.036, 5.95), (0, 5.95)], (0, 0, 0), alu, seg=20))
    P.append(lib.lathe([(0.044, 5.94), (0.05, 5.96), (0.05, 6.0), (0.04, 6.01), (0, 6.01)], (0, 0, 0), alu, seg=20))
    P.append(lib.sphere(0.085, (0, 0, 6.055), gold, 20, 12))
    b = lib.Bm()
    b.cone((0, 0, 6.0), 0.014, 0.014, 0.05, gold, seg=10)
    for k in range(4):
        a = PI / 4 + k * PI / 2
        nut(b, (math.cos(a) * 0.08, math.sin(a) * 0.08, 0.055), 0.012, 0.012, dark)
    b.cone((0.052, 0, 5.98), 0.03, 0.03, 0.016, alu, seg=14, rot=R90X)  # pulley sheave
    X0, Z0, Wc, Hc = 0.1, 4.7, 1.82, 1.21
    ZC = 1.38  # cleat height
    # halyard: free run straight down (front), flag run over the sheave to the top snap hook, from the bottom hook to the cleat
    tube(b, [(0.074, -0.016, 5.985), (0.074, -0.017, 4.2), (0.07, -0.018, ZC + 0.09)], 0.0105, rope, sides=6)
    tube(b, [(0.04, 0, 6.0), (0.074, 0.004, 5.985), (0.096, 0.012, 5.94), (X0, 0.012, Z0 + Hc + 0.03)], 0.0105, rope, sides=6)
    tube(b, [(X0, 0.016, Z0 - 0.03), (0.092, 0.017, Z0 - 0.5), (0.078, 0.018, 3.0), (0.07, 0.018, ZC + 0.09)], 0.0105, rope, sides=6)
    # cleat: base plate, two tapered horns, figure-eight turns, a coiled hank hanging below
    b.cube((0.058, 0, ZC), (0.016, 0.03, 0.09), gold)
    b.cube((0.072, 0, ZC), (0.02, 0.026, 0.05), gold)
    for s in (-1, 1):
        b.cone((0.082, 0, ZC + s * 0.06), 0.014, 0.008, 0.09, gold, seg=8, rot=(0, 0, 0) if s > 0 else (PI, 0, 0))
    for k, a in enumerate((0.5, -0.5, 0.45)):
        ring = [
            (0.082 + 0.018 * math.cos(2 * PI * q / 10), 0.018 * math.sin(2 * PI * q / 10) * 1.2, ZC + 0.012 * (k - 1) + 0.03 * math.sin(2 * PI * q / 10) * a)
            for q in range(11)
        ]
        tube(b, ring, 0.0085, rope, sides=5)
    hank = [(0.11 + 0.05 * math.sin(2 * PI * q / 14), -0.002 * q, ZC - 0.1 - 0.075 + 0.075 * math.cos(2 * PI * q / 14)) for q in range(15)]
    tube(b, hank, 0.009, rope, sides=5)
    tube(b, [(0.108, -0.02, ZC - 0.17), (0.115, -0.024, ZC - 0.27), (0.12, -0.026, ZC - 0.33)], 0.0085, rope, sides=5)

    # cloth: 2.5 diagonal folds whose depth grows from the hoist, a trailing-edge kick and a drooping fly corner
    def pos(u, w):
        ph = 2 * PI * (2.5 * u - 0.6 * w) + 0.6
        amp = 0.08 * u**0.6
        kick = 0.022 * max(0.0, (u - 0.78) / 0.22) ** 2
        y = amp * math.sin(ph) + kick * (1 if math.sin(ph) >= 0 else 0.4)
        x = X0 + Wc * u - 0.035 * u * (1 - math.cos(ph)) * 0.5
        z = Z0 + Hc * w - 0.1 * u**1.7 * (1 - 0.45 * w) + 0.018 * u * math.cos(ph)
        return (x, y, z)

    kind = v.get("kind", "h")
    diag = None
    if kind == "czech":  # white over red, blue wedge from the hoist to the centre (edges on cell diagonals)
        nx = nz = 22
        blue, white, red = cloth_m
        matf = lambda u, w: blue if (u < w and u < 1 - w) else (white if w >= 0.5 else red)
        diag = lambda i, j: i + j != nz - 1
    elif kind == "v":
        nx, nz = 30, 16
        matf = lambda u, w: cloth_m[min(n - 1, int(u * n))]
    else:
        nx, nz = 28, 18
        matf = lambda u, w: cloth_m[min(n - 1, int((1 - w) * n))]
    cloth(b, nx, nz, pos, matf, diag=diag)
    if v.get("chakra"):  # navy wheel laid onto both faces of the white band
        navy = M(v["chakra"], 0.55)
        R = 0.165

        def on(du, dw, side):
            p = Vector(pos(0.5 + du / Wc, 0.5 + dw / Hc))
            return p + Vector((0, side * 0.0095, 0))

        for side in (-1, 1):
            tube(b, [on(R * math.cos(2 * PI * k / 36), R * math.sin(2 * PI * k / 36), side) for k in range(37)], 0.0095, navy, sides=5)
            for k in range(24):
                a = 2 * PI * k / 24
                tube(b, [on(R * t * math.cos(a), R * t * math.sin(a), side) for t in (0.12, 0.55, 0.96)], 0.0042, navy, sides=4)
            b.uvs(tuple(on(0, 0, side)), 0.026, navy, seg=10, rings=5, scale=(1, 0.35, 1))
    b.cube((X0, 0, Z0 + Hc / 2), (0.035, 0.026, Hc + 0.01), rope)  # hoist hem
    for z in (Z0 - 0.015, Z0 + Hc + 0.015):  # snap hooks
        b.cone((X0, 0, z), 0.013, 0.013, 0.045, gold, seg=8)
        tube(b, [(X0 + 0.018 * math.cos(2 * PI * q / 8), 0.018 * math.sin(2 * PI * q / 8), z) for q in range(9)], 0.004, gold, sides=4)
    P.append(b.obj("flag_parts"))
    return lib.join(P, "flag")


def fence(v):
    """5 m fence bays. picket: off-white pointed pickets (uneven heights, grey dirt and green grime near the ground)
    nailed on two shadow-grey rails, posts with moulded rounded caps; rail: weathered grey-brown hewn posts leaning a
    little, sagging split rails with slanted uneven ends, end grain, grain grooves, knots and nails; barbed: grey split
    posts, four drooping chunky strands (main wire + twisted second wire) with 4-point barb clusters every 15 cm,
    staples and wraps round the posts."""
    kind = v["kind"]
    b = lib.Bm()
    rnd = random.Random(11)
    if kind == "picket":
        paint, cap = M(v.get("color", "#dcd8cc"), 0.6), M("#e4e0d5", 0.5)
        dirt, grime = M("#b3ae9e", 0.75), M("#7d8366", 0.86)
        rail, nail = M("#9c978b", 0.72), M("#4a4c50", 0.35, 0.7)
        for x in (-2.455, 0.0, 2.455):
            b.cube((x, 0, 0.065), (0.085, 0.074, 0.13), grime)
            b.cube((x, 0, 0.19), (0.085, 0.074, 0.12), dirt)
            b.cube((x, 0, 0.625), (0.085, 0.074, 0.75), paint)
            b.cube((x, 0, 1.014), (0.103, 0.092, 0.028), cap)
            b.cube((x, 0, 1.034), (0.093, 0.082, 0.014), cap)
            b.uvs((x, 0, 1.041), 0.046, cap, seg=14, rings=8, scale=(1, 0.9, 0.62))
        for z in (0.27, 0.74):
            b.cube((0, 0.012, z), (4.9, 0.03, 0.07), rail)
        xs = [x for x in [-2.31 + k * 0.193 for k in range(25)] if abs(x) > 0.1]
        for x in xs:
            h = 0.9 + 0.02 * math.cos(x * 1.3) + rnd.uniform(-0.028, 0.022)
            g1 = 0.12 + rnd.uniform(-0.02, 0.02)
            g2 = g1 + 0.1 + rnd.uniform(-0.02, 0.03)
            for z0, z1, m in ((0.04, g1, grime), (g1, g2, dirt)):
                prism(b, [(x - 0.045, z0), (x + 0.045, z0), (x + 0.045, z1), (x - 0.045, z1)], "y", -0.033, -0.006, m)
            prism(b, [(x - 0.045, g2), (x + 0.045, g2), (x + 0.045, h), (x, h + 0.075), (x - 0.045, h)], "y", -0.033, -0.006, paint)
            for z in (0.27, 0.74):
                dome(b, (x, -0.033, z), 0.006, nail, rot=TO_NY)
        return b.obj("fence")
    if kind == "rail":
        wood, wood2 = M("#7d7164", 0.86), M("#6f6457", 0.86)
        end, dark, grain = M("#a69d8f", 0.9), M("#4c4741", 0.9), M("#48433d", 0.92)
        nail = M("#3e4044", 0.4, 0.7)
        for x, lean in ((-2.4, 0.03), (0.0, -0.022), (2.4, -0.035)):
            b.cube((x, 0, 0.56), (0.15, 0.14, 1.12), wood, rot=(0, lean, 0))
            tx = x + 0.56 * math.sin(lean)
            sqf(b, 1.115, 1.2, 0.075, 0.035, dark, cx=tx)
            b.cube((x - 0.5 * math.sin(lean), 0, 0.06), (0.154, 0.144, 0.12), dark, rot=(0, lean, 0))
            for k in range(3):  # vertical grain + a check on the post front
                zc_ = rnd.uniform(0.35, 0.75)
                L = rnd.uniform(0.3, 0.6)
                xo = rnd.uniform(-0.05, 0.05)
                b.cube((x + xo + (zc_ - 0.56) * math.sin(lean), -0.0705, zc_), (0.004 if k else 0.009, 0.003, L), grain if k else dark, rot=(0, lean, 0))
            for z in (0.45, 0.95):
                for s in (-1, 1):
                    dome(b, (x + (z - 0.56) * math.sin(lean) + s * 0.03, -0.071, z + 0.03 * s), 0.008, nail, rot=TO_NY)
        for z in (0.45, 0.95):  # one sagging split rail per bay, overlapping at the middle post
            rough_rail(b, -2.5 + rnd.uniform(-0.02, 0.02), 0.13, z - 0.012, 0.03, 0.066, wood2, end, rnd, grain=grain)
            rough_rail(b, -0.13, 2.5 + rnd.uniform(-0.02, 0.02), z + 0.012, 0.026, 0.066, wood, end, rnd, grain=grain)
        return b.obj("fence")
    # barbed wire on weathered split posts
    wood, top = M("#6f685f", 0.88), M("#4b4640", 0.9)
    wire, rust = M("#3f3c39", 0.45, 0.65), M("#6b4a36", 0.7, 0.3)
    for x in (-2.4, 0.0, 2.4):
        rz_ = rnd.uniform(0, 1)
        b.cone((x, 0, 0.88), 0.058, 0.05, 1.76, wood, seg=7, rot=(0, 0, rz_), smooth=False)
        b.cone((x, 0, 1.775), 0.05, 0.03, 0.03, top, seg=7, rot=(0, 0, rz_), smooth=False)
        b.cone((x, 0, 0.07), 0.06, 0.059, 0.14, top, seg=7, rot=(0, 0, rz_), smooth=False)
        for k in range(3):
            a = rz_ + 2 * PI * (k + 0.5) / 7
            b.cube((x + 0.05 * math.cos(a), 0.05 * math.sin(a), 0.9 + 0.2 * k), (0.006, 0.006, rnd.uniform(0.4, 0.9)), top, rot=(0, 0, a))
    S = 0.08

    def zw(x, z0):
        for a, c in ((-2.4, 0.0), (0.0, 2.4)):
            if a <= x <= c:
                return z0 - S * math.sin(PI * (x - a) / (c - a))
        return z0

    for si, z0 in enumerate((0.4, 0.8, 1.2, 1.6)):
        main = [(x, 0.0, zw(x, z0)) for x in [-2.5 + 5.0 * k / 50 for k in range(51)]]
        tube(b, main, 0.011, wire, sides=5)
        hel = []
        for k in range(185):
            x = -2.5 + 5.0 * k / 184
            ang = 2 * PI * x / 0.16 + si
            hel.append((x, 0.0115 * math.cos(ang), zw(x, z0) + 0.0115 * math.sin(ang)))
        tube(b, hel, 0.0075, wire, sides=4, smooth=False)
        for a, c in ((-2.4, 0.0), (0.0, 2.4)):
            for k in range(1, 16):
                x = a + 0.15 * k
                z = zw(x, z0)
                r0 = 0.45 + 0.6 * ((k + si) % 2)
                for rr in (r0, r0 + PI / 2):
                    b.ico((x, 0, z), 1.0, wire, sub=0, scale=(0.0075, 0.0075, 0.05), rot=(rr, 0, 0), smooth=False)
                b.uvs((x, 0, z), 0.017, wire, seg=6, rings=4, scale=(1.5, 1, 1))
        for x in (-2.4, 0.0, 2.4):  # staple + wrap round the post
            r = 0.056
            b.cube((x, -r - 0.004, z0), (0.034, 0.008, 0.014), rust)
            tube(
                b,
                [(x + (r + 0.002) * math.cos(2 * PI * q / 12), (r + 0.002) * math.sin(2 * PI * q / 12), z0 + 0.012 * math.sin(PI * q / 12)) for q in range(13)],
                0.006,
                wire,
                sides=4,
                smooth=False,
            )
    return b.obj("fence")


def track(v):
    """railway track 8 m (reel r1): low gravel shoulder, weathered sleepers, I-section steel rails on tie plates.
    Rail top at 0.40 m: put trains at y 0.4 on it."""
    L = v.get("len", 8.0)
    rnd = random.Random(v.get("seed", 31))
    wood = [M(c, 0.85) for c in ("#5b4430", "#4e3a2a", "#665038")]
    steel, rust = M("#9a9ca0", 0.28, 0.9), M("#6a4a36", 0.75, 0.3)
    bal = M(v.get("ballast", "#6e6a62"), 0.95)
    b = lib.Bm()
    # shoulder: trapezoid prism along X (top 3.0 m, base 4.2 m, 0.2 m high)
    v0 = [b.bm.verts.new(p) for x in (-L / 2, L / 2) for p in ((x, -2.1, 0), (x, -1.5, 0.2), (x, 1.5, 0.2), (x, 2.1, 0))]
    for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (0, 4, 7, 3)):
        b.bm.faces.new([v0[i] for i in f])
    for f in b.bm.faces:
        f.material_index = b._mi(bal)
    # stones scattered on the shoulder (break the flat top like real ballast)
    stones = [M(c, 0.9) for c in v.get("stones", ("#5a5650", "#6e6a62", "#4a4642", "#7a7266", "#625a50"))]
    for _ in range(int(L * 110)):
        x, y = rnd.uniform(-L / 2, L / 2), rnd.uniform(-1.95, 1.95)
        z = 0.2 if abs(y) < 1.5 else 0.2 * (2.1 - abs(y)) / 0.6
        b.ico((x, y, z), rnd.uniform(0.04, 0.08), rnd.choice(stones), sub=0, scale=(1, 1, 0.55), rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), 0), smooth=False)
    n = int(L / 0.6)
    for i in range(n):
        x = -L / 2 + 0.3 + i * 0.6 + rnd.uniform(-0.03, 0.03)
        b.cube((x, rnd.uniform(-0.04, 0.04), 0.255), (0.24, 2.4, 0.13), rnd.choice(wood), rot=(0, 0, rnd.uniform(-0.03, 0.03)))
        for y in (-0.72, 0.72):
            b.cube((x, y, 0.325), (0.22, 0.3, 0.02), rust)
    for y in (-0.72, 0.72):  # I-section rail: foot, web, head
        b.cube((0, y, 0.345), (L, 0.13, 0.025), steel)
        b.cube((0, y, 0.37), (L, 0.035, 0.05), steel)
        b.cube((0, y, 0.39), (L, 0.07, 0.025), steel)
    if v.get("snow"):
        sn = M("#eef2f7", 0.7)
        for _ in range(int(L * 6)):
            b.uvs(
                (rnd.uniform(-L / 2, L / 2), rnd.choice((-1, 1)) * rnd.uniform(1.0, 1.9), 0.22),
                rnd.uniform(0.25, 0.45),
                sn,
                seg=10,
                rings=5,
                scale=(1.6, 1, 0.35),
            )
    return b.obj("track")


def signal(v):
    """lower-quadrant railway semaphore 'off' (reels r1/r7): concrete footing, chamfered square timber post (black foot,
    white upper) with cap and finial, a big tapered red arm lowered 35 deg (white band, white back with a black band,
    iron edging) on a boss, the spectacle casting on the short end carrying the red and the lit green glass (now in
    front of the lamp), the oil lamp with chimney and handle on its bracket, a slatted platform and a sturdy ladder,
    balance lever with weight and the operating rod. Arm toward +X, lamp faces -Y. 1.35 x 5.0 x 0.19 m."""
    black, white, red = M("#1e2023", 0.45, 0.35), M("#efede6", 0.42), M("#c8302a", 0.36)
    iron, steel, conc = M("#2a2c2f", 0.45, 0.4), M("#7d8288", 0.3, 0.85), M("#9a958c", 0.9)
    green = M("#40f070", 0.12, emit="#30e060", strength=7.0)
    redg = M("#7a1a12", 0.06, 0.1)
    P = [lib.box((0.34, 0.16, 0.16), (0, 0, 0.08), conc, 0.02)]
    b = lib.Bm()
    chamf_post(b, 0.16, 1.3, 0.086, 0.084, 0.017, black)
    chamf_post(b, 1.3, 4.72, 0.084, 0.072, 0.016, white)
    sqf(b, 4.72, 4.75, 0.082, 0.082, black)
    sqf(b, 4.75, 4.84, 0.082, 0.026, black)
    P.append(lib.lathe([(0.03, 4.83), (0.036, 4.86), (0.02, 4.88), (0.034, 4.905), (0.034, 4.93), (0.012, 4.955), (0, 4.96)], (0, 0, 0), black, seg=16))
    b.cone((0, 0, 4.98), 0.012, 0.0, 0.04, black, seg=8)
    # arm: pivot on the post front, blade tapering toward the pivot, lowered th = -35 deg. The arm, boss and spectacle
    # casting are turn part 'arm' about the boss (positive raises the blade: 35 = level, 'on'); lamp + rod stay fixed
    Z, PY = 4.36, -0.098
    armp = lib.part("arm", kind="turn", pivot=(0, PY, Z), axis=(0, -1, 0), lo=0, hi=35)
    armp.__enter__()
    th = math.radians(-35)
    d, nn = (math.cos(th), math.sin(th)), (-math.sin(th), math.cos(th))
    W = lambda r, h: (r * d[0] + h * nn[0], Z + r * d[1] + h * nn[1])
    hh = lambda r: 0.075 + 0.045 * (r - 0.08) / 1.1
    blade = [W(0.08, -hh(0.08)), W(1.18, -hh(1.18)), W(1.18, hh(1.18)), W(0.08, hh(0.08))]
    prism(b, blade, "y", PY - 0.012, PY, red)
    prism(b, blade, "y", PY, PY + 0.012, white)
    band = [W(0.94, -hh(0.94) - 0.002), W(1.04, -hh(1.04) - 0.002), W(1.04, hh(1.04) + 0.002), W(0.94, hh(0.94) + 0.002)]
    prism(b, band, "y", PY - 0.0145, PY - 0.0115, white)
    prism(b, band, "y", PY + 0.0115, PY + 0.0145, black)
    # iron edging + centre rib
    edge = lambda p: (p[0], PY - 0.006, p[1])
    tube(b, [edge(W(0.08, -hh(0.08))), edge(W(1.18, -hh(1.18)))], 0.0085, iron, sides=5)
    tube(b, [edge(W(0.08, hh(0.08))), edge(W(1.18, hh(1.18)))], 0.0085, iron, sides=5)
    tube(b, [edge(W(1.18, -hh(1.18))), edge(W(1.18, hh(1.18)))], 0.0085, iron, sides=5)
    tube(b, [(W(0.12, 0)[0], PY - 0.014, W(0.12, 0)[1]), (W(0.9, 0)[0], PY - 0.014, W(0.9, 0)[1])], 0.006, iron, sides=4)
    b.cone((0, PY - 0.005, Z), 0.055, 0.05, 0.03, iron, seg=18, rot=R90X)  # boss
    nut(b, (0, PY - 0.024, Z), 0.024, 0.012, steel, rot=TO_NY)
    # spectacle casting (rotates with the arm): green at 200 deg in front of the lamp, red at 165 deg
    RS, LR = 0.24, 0.054
    YS = PY - 0.004
    cen = {}
    for nm, ang, m in (("g", 200, green), ("r", 165, redg)):
        a = math.radians(ang)
        cx, cz = RS * math.cos(a), Z + RS * math.sin(a)
        cen[nm] = (cx, cz)
        b.cone((cx, YS - 0.004, cz), LR, LR, 0.01, m, seg=24, rot=R90X)
        tube(
            b,
            [(cx + (LR + 0.008) * math.cos(2 * PI * k / 22), YS - 0.004, cz + (LR + 0.008) * math.sin(2 * PI * k / 22)) for k in range(23)],
            0.011,
            iron,
            sides=6,
        )
        ux, uz = math.cos(a), math.sin(a)
        tube(b, [(0.04 * ux, YS, Z + 0.04 * uz), ((RS - LR - 0.01) * ux, YS, Z + (RS - LR - 0.01) * uz)], 0.013, iron, sides=5)
    (gx, gz), (rx, rz_) = cen["g"], cen["r"]
    u = Vector((rx - gx, 0, rz_ - gz)).normalized()
    tube(b, [Vector((gx, YS, gz)) + u * 0.062, Vector((rx, YS, rz_)) - u * 0.062], 0.012, iron, sides=5)
    armp.__exit__(None, None, None)
    # lamp behind the green glass on a bracket from the post: body, lens barrel, chimney, handle
    LX, LY = gx, -0.015
    b.cone((LX, LY, gz), 0.052, 0.052, 0.21, black, seg=18)
    b.cone((LX, LY - 0.06, gz), 0.034, 0.03, 0.025, black, seg=16, rot=TO_NY)
    b.cone((LX, LY - 0.074, gz), 0.026, 0.026, 0.003, M("#fff0c0", 0.2, emit="#ffd27a", strength=2.0), seg=16, rot=TO_NY)
    P.append(lib.lathe([(0.052, 0), (0.04, 0.03), (0.022, 0.05), (0.022, 0.09), (0.036, 0.1), (0.036, 0.112), (0, 0.118)], (LX, LY, gz + 0.105), black, seg=14))
    tube(b, [(LX - 0.04, LY, gz + 0.13), (LX - 0.03, LY, gz + 0.17), (LX + 0.03, LY, gz + 0.17), (LX + 0.04, LY, gz + 0.13)], 0.006, steel, sides=5)
    b.cube((LX, LY, gz - 0.12), (0.1, 0.1, 0.02), iron)
    tube(b, [(-0.065, LY, gz - 0.12), (LX, LY, gz - 0.12)], 0.012, iron, sides=5)
    tube(b, [(-0.065, LY, gz - 0.3), (LX + 0.02, LY, gz - 0.125)], 0.01, iron, sides=5)
    # platform (slatted) on a bracket + sturdy ladder up to it
    PZ = 3.98
    b.cube((-0.19, 0, PZ), (0.22, 0.15, 0.016), iron)
    for k in range(5):
        b.cube((-0.28 + k * 0.045, 0, PZ + 0.014), (0.022, 0.14, 0.012), steel)
    tube(b, [(-0.07, 0.0, PZ - 0.36), (-0.27, 0.0, PZ - 0.01)], 0.014, iron, sides=6)
    for s in (-1, 1):
        b.cube((-0.215, s * 0.064, (0.16 + PZ) / 2), (0.048, 0.022, PZ - 0.16), iron)
        tube(b, [(-0.215, s * 0.064, PZ), (-0.215, s * 0.064, PZ + 0.16)], 0.014, iron, sides=6)
    for k in range(12):
        z = 0.45 + k * 0.3
        tube(b, [(-0.215, -0.056, z), (-0.215, 0.056, z)], 0.021, steel, sides=6)
    for z in (1.0, 2.2, 3.3):
        for s in (-1, 1):
            b.cube((-0.14, s * 0.064, z), (0.12, 0.022, 0.034), iron)
    # balance lever + weight at the foot, operating rod up to the arm
    b.cone((0.085, 0, 0.9), 0.03, 0.03, 0.08, iron, seg=12, rot=R90X)
    b.cube((0.25, 0, 0.9), (0.36, 0.025, 0.03), iron)
    b.cone((0.42, 0, 0.9), 0.07, 0.07, 0.05, iron, seg=18, rot=R90X)
    ax, az = W(0.26, 0)
    tube(b, [(0.12, -0.04, 0.92), (0.12, -0.1, 3.6), (ax, PY + 0.02, az)], 0.009, steel, sides=5)
    for z in (1.8, 3.0):
        b.cube((0.1, -0.075, z), (0.05, 0.05, 0.02), iron)
    P.append(b.obj("signal_parts"))
    return lib.join(P, "signal")


def mailbox(v):
    """enamel street mailbox on a post (reel v07 town): flanged post with collar, bracket plate, body with arched top and
    rim, plinth band, brass-framed mail slot under a rain hood, door outline with hinges and keyhole, collection-times
    plate, posthorn badges on both sides, corner rivets. Slot faces -Y. 0.45 x 1.62 x 0.35 m.
    Moving part: the front door is hinge part 'door' on its left hinges (0 shut .. 1 open 110 deg); behind it the box is
    hollow: dark lining, letters on the floor."""
    paint, dark, slot = M(v["color"], 0.36), M("#2a2c2f", 0.45, 0.4), M("#0e0f10", 0.85)
    brass, enamel, ink = M("#d0a548", 0.26, 0.88), M("#f4f1e8", 0.3), M("#1d1f22", 0.5)
    P = [
        lib.lathe(
            [(0.11, 0), (0.11, 0.02), (0.08, 0.04), (0.062, 0.09), (0.05, 0.12), (0.05, 0.86), (0.065, 0.88), (0.065, 0.915), (0.05, 0.93), (0, 0.93)],
            (0, 0, 0),
            dark,
            seg=20,
        )
    ]
    P.append(lib.box((0.3, 0.24, 0.025), (0, 0, 0.94), dark, 0.008))
    T = 0.02  # hollow body: back, sides, floor, roof, and a front frame round the door opening (x +-0.17, z 0.99..1.25)
    P.append(lib.box((0.44, T, 0.5), (0, 0.17 - T / 2, 1.2), paint, 0.008))
    for sx in (-1, 1):
        P.append(lib.box((T, 0.34, 0.5), (sx * (0.22 - T / 2), 0, 1.2), paint, 0.008))
        P.append(lib.box((0.05, T, 0.5), (sx * 0.195, -0.17 + T / 2, 1.2), paint, 0.006))
    P.append(lib.box((0.44, 0.34, T), (0, 0, 0.95 + T / 2), paint, 0.006))
    P.append(lib.box((0.44, 0.34, T), (0, 0, 1.45 - T / 2), paint, 0.006))
    P.append(lib.box((0.34, T, 0.04), (0, -0.17 + T / 2, 0.97), paint, 0.004))
    P.append(lib.box((0.34, T, 0.2), (0, -0.17 + T / 2, 1.35), paint, 0.004))
    lin = M("#1a1b1d", 0.9)
    P.append(lib.box((0.39, 0.004, 0.46), (0, 0.17 - T - 0.002, 1.2), lin, 0.0))  # dark lining, back + floor
    P.append(lib.box((0.39, 0.29, 0.004), (0, 0, 0.95 + T + 0.002), lin, 0.0))
    paper = M("#efe7d4", 0.8)
    for k, (x, y, a) in enumerate(((-0.06, 0.02, 0.3), (0.07, -0.04, -0.4), (0.0, 0.06, 1.2))):  # letters in the box
        P.append(lib.box((0.14, 0.09, 0.006), (x, y, 0.975 + 0.007 * k), paper, 0.0, rot=(0, 0, a)))
    P.append(lib.cyl(0.17, 0.44, (0, 0, 1.45), paint, rot=R90Y, seg=36, bevel=0.015))
    P.append(lib.box((0.46, 0.352, 0.045), (0, 0, 0.975), dark, 0.012))
    b = lib.Bm()
    for s in (-1, 1):  # arch rims + lower edge band
        tube(b, [(s * 0.222, 0.172 * math.cos(PI * k / 18), 1.45 + 0.172 * math.sin(PI * k / 18)) for k in range(19)], 0.011, paint, sides=6)
    b.cube((0, 0, 1.452), (0.452, 0.352, 0.02), paint)
    # mail slot, brass frame, rain hood
    b.cube((0, -0.168, 1.36), (0.22, 0.012, 0.032), slot)
    for s in (-1, 1):
        b.cube((0, -0.175, 1.36 + s * 0.022), (0.24, 0.006, 0.012), brass)
        b.cube((s * 0.116, -0.175, 1.36), (0.012, 0.006, 0.056), brass)
    b.cube((0, -0.183, 1.398), (0.27, 0.028, 0.012), paint, rot=(-0.3, 0, 0))
    # door (panel with its edge bead, keyhole, collection plate) on the hinge pins at x -0.17; fixed hinge knuckles
    for z in (1.02, 1.22):
        b.cone((-0.185, -0.17, z), 0.012, 0.012, 0.06, dark, seg=8)
    with lib.part("door", pivot=(-0.17, -0.172, 1.12), axis=(0, 0, -1), lo=0, hi=110):
        b.cube((0, -0.162, 1.12), (0.334, 0.016, 0.254), paint)
        for s in (-1, 1):
            b.cube((0, -0.172, 1.12 + s * 0.13), (0.34, 0.006, 0.014), paint)
            b.cube((s * 0.17, -0.172, 1.12), (0.014, 0.006, 0.274), paint)
        b.cone((0.13, -0.175, 1.12), 0.018, 0.018, 0.008, brass, seg=14, rot=R90X)
        b.cube((0.13, -0.18, 1.115), (0.005, 0.004, 0.018), slot)
        b.cube((-0.02, -0.174, 1.12), (0.16, 0.006, 0.1), enamel)
        for k in range(4):
            b.cube((-0.02, -0.178, 1.15 - k * 0.02), (0.12 - (k % 2) * 0.03, 0.003, 0.008), ink)
    # posthorn badges on both sides
    for s in (-1, 1):
        x = s * 0.222
        b.cone((x, 0, 1.22), 0.08, 0.08, 0.012, brass, seg=28, rot=R90Y)
        b.cone((s * 0.226, 0, 1.22), 0.075, 0.075, 0.008, enamel, seg=28, rot=R90Y)
        hx = s * 0.232  # posthorn: coiled tube open toward +Y, a lead pipe and a flared bell
        horn = [(hx, -0.018 + 0.03 * math.cos(a), 1.225 + 0.03 * math.sin(a)) for a in [0.5 + (2 * PI - 1.0) * k / 18 for k in range(19)]]
        horn += [(hx, 0.012, 1.207), (hx, 0.035, 1.205)]
        tube(b, horn, 0.0065, ink, sides=6)
        prism(b, [(0.033, 1.199), (0.07, 1.18), (0.07, 1.232), (0.033, 1.211)], "x", s * 0.228, s * 0.238, ink)
        b.uvs((hx, -0.018, 1.225), 0.009, ink, seg=8, rings=4, scale=(0.6, 1, 1))
    for sx in (-1, 1):  # corner rivets on the front
        for z in (1.0, 1.42):
            dome(b, (sx * 0.2, -0.171, z), 0.008, brass, rot=TO_NY)
    P.append(b.obj("mail_parts"))
    return lib.join(P, "mailbox")


def hydrant(v):
    """fire hydrant, all red with brass (no white): concrete pad, lathed barrel on a stepped base flange with rounded
    bolt heads seated on it, waist ring, red bonnet on a bolted flange, brass pentagon operating nut, a front pumper and
    two side hose nozzles with brass caps, small brass nuts, chain lugs and hanging chains. 0.42 x 0.79 m, pumper -Y."""
    red, dred = M(v.get("color", "#c8302a"), 0.36), M("#8e2420", 0.42)
    brass, steel, conc = M("#cfa14a", 0.26, 0.88), M("#5a5e63", 0.32, 0.85), M("#9a958c", 0.9)
    P = [lib.cyl(0.21, 0.03, (0, 0, 0.015), conc, seg=32, bevel=0.008)]
    P.append(
        lib.lathe(
            [
                (0.19, 0.03),
                (0.19, 0.058),
                (0.186, 0.064),
                (0.157, 0.064),
                (0.15, 0.085),
                (0.145, 0.3),
                (0.14, 0.5),
                (0.15, 0.52),
                (0.15, 0.55),
                (0.135, 0.575),
                (0, 0.575),
            ],
            (0, 0, 0),
            red,
            seg=32,
        )
    )
    P.append(lib.torus(0.146, 0.011, (0, 0, 0.3), red, seg=32, mseg=6))
    P.append(
        lib.lathe(
            [(0.165, 0.565), (0.168, 0.598), (0.143, 0.602), (0.132, 0.64), (0.115, 0.68), (0.085, 0.715), (0.05, 0.735), (0, 0.74)], (0, 0, 0), red, seg=32
        )
    )
    b = lib.Bm()
    for k in range(8):  # bolt heads seated on the two flanges (hex base + dome)
        a = 2 * PI * k / 8 + PI / 8
        for R, z0 in ((0.172, 0.064), (0.155, 0.6)):
            nut(b, (math.cos(a) * R, math.sin(a) * R, z0 + 0.005), 0.0105, 0.01, dred, rot=(0, 0, a))
            dome(b, (math.cos(a) * R, math.sin(a) * R, z0 + 0.01), 0.008, dred)
    b.cone((0, 0, 0.742), 0.034, 0.034, 0.012, brass, seg=20)
    b.cone((0, 0, 0.766), 0.026, 0.024, 0.036, brass, seg=5, smooth=False)
    for d, z, r, reach in (((0, -1), 0.4, 0.068, 0.21), ((1, 0), 0.45, 0.044, 0.2), ((-1, 0), 0.45, 0.044, 0.2)):
        dx, dy = d
        rot = TO_NY if dy < 0 else (TO_PX if dx > 0 else TO_NX)
        base = 0.12
        L = reach - base - 0.03
        P.append(
            lib.lathe(
                [(r * 1.12, 0), (r * 1.12, 0.018), (r * 0.92, 0.026), (r * 0.92, L - 0.012), (r * 1.06, L - 0.006), (r * 1.06, L)],
                (dx * base, dy * base, z),
                red,
                seg=24,
                rot=rot,
            )
        )
        cb = base + L  # brass cap
        P.append(
            lib.lathe(
                [(r * 1.1, 0), (r * 1.12, 0.006), (r * 1.12, 0.02), (r * 1.0, 0.026), (r * 0.55, 0.03), (0, 0.031)],
                (dx * cb, dy * cb, z),
                brass,
                seg=24,
                rot=rot,
            )
        )
        nut(b, (dx * (cb + 0.037), dy * (cb + 0.037), z), r * 0.3, 0.014, brass, rot=rot)
        # chain: lug under the cap, links of alternating orientation down to a lug on the barrel
        p0 = Vector((dx * (cb + 0.012), dy * (cb + 0.012), z - r * 1.1))
        p1 = Vector((dx * 0.152, dy * 0.152, z - r * 1.1 - 0.02))
        b.cube(tuple(p0 + Vector((0, 0, 0.004))), (0.012, 0.012, 0.012), brass)
        b.cube(tuple(p1 + Vector((0, 0, 0.006))), (0.014, 0.014, 0.016), dred)
        for k in range(6):
            t = (k + 0.5) / 6
            p = p0.lerp(p1, t) - Vector((0, 0, 0.03 * math.sin(PI * t)))
            yaw = math.atan2(p1.y - p0.y, p1.x - p0.x)
            ring = [(0.009 * math.cos(2 * PI * q / 8), 0.0, 0.006 * math.sin(2 * PI * q / 8)) for q in range(9)]
            spin = (k % 2) * PI / 2
            pts = []
            for rx, ry, rz in ring:  # link lies along the chain direction, every second one turned 90 deg
                lx, lz = rx, rz
                ly = 0.0
                if spin:
                    ly, lz = lz, 0.0
                pts.append((p.x + lx * math.cos(yaw) - ly * math.sin(yaw), p.y + lx * math.sin(yaw) + ly * math.cos(yaw), p.z + lz))
            tube(b, pts, 0.0028, steel, sides=4, smooth=False)
    P.append(b.obj("hydrant_parts"))
    return lib.join(P, "hydrant")


def bunting(v):
    """string of pennants 6 m in three catenary swags between four tie loops (reel v08 'one morning'): a thick laid
    cord, tie rings at the hanging points and two bigger end loops, each pennant a thin cloth triangle sewn to a binding
    tape that follows the cord, fluttering and twisting a little (tips swing out of the line). XZ plane."""
    rope, tape, ring = M("#7d6c52", 0.85), M("#f2efe6", 0.6), M("#9a9ea4", 0.3, 0.85)
    cols = [M(c, 0.6) for c in v["cols"]]
    rnd = random.Random(5)
    Z0, S = 3.0, 0.14
    ties = [-2.95, -0.985, 0.985, 2.95]

    def cz(x):
        for a, c in zip(ties, ties[1:]):
            if a - 1e-6 <= x <= c + 1e-6:
                t = (x - a) / (c - a)
                return Z0 - S * 4 * t * (1 - t)
        return Z0

    def slope(x):
        return (cz(x + 0.01) - cz(x - 0.01)) / 0.02

    b = lib.Bm()
    for a, c in zip(ties, ties[1:]):  # cord: one tube per swag (kinks at the ties)
        tube(b, [(a + (c - a) * k / 24, 0, cz(a + (c - a) * k / 24)) for k in range(25)], 0.018, rope, sides=7)
    for s in (-1, 1):  # end loops
        tube(b, [(s * 2.985 + 0.032 * math.cos(2 * PI * k / 14), 0, Z0 + 0.032 * math.sin(2 * PI * k / 14)) for k in range(15)], 0.008, ring, sides=5)
    for x in ties[1:3]:  # hanging rings at the middle ties
        tube(b, [(x + 0.022 * math.cos(2 * PI * k / 12), 0, Z0 + 0.024 + 0.022 * math.sin(2 * PI * k / 12)) for k in range(13)], 0.007, ring, sides=5)
        b.uvs((x, 0, Z0), 0.022, rope, seg=8, rings=5, scale=(1.3, 1, 1))  # knot
    hw, L = 0.116, 0.262
    i = 0
    for a, c in zip(ties, ties[1:]):
        for t0 in (0.075, 0.2175, 0.36, 0.5, 0.64, 0.7825, 0.925):
            x = a + (c - a) * t0
            m = cols[i % len(cols)]
            i += 1
            fl = rnd.uniform(0.02, 0.048) * (1 if i % 2 else -1)
            tw = rnd.uniform(-0.035, 0.035)
            sway = rnd.uniform(-0.045, 0.045)
            rows = []
            for j in range(5):
                tt = j / 5
                row = []
                for u in (-1, -0.5, 0, 0.5, 1):
                    xx = x + hw * u * (1 - tt) + sway * tt**1.5
                    top = cz(x + hw * u) - 0.017
                    yy = fl * tt**1.3 + tw * u * (1 - tt) + 0.008 * math.sin(PI * (u + 1) / 2) * (1 - tt)
                    row.append((xx, yy, top - L * tt))
                rows.append(row)
            rows.append([(x + sway, fl * 1.05, cz(x) - 0.017 - L)])
            slab(b, rows, 0.006, lambda p, q, m=m: m)
            b.cube((x, 0.0, cz(x) - 0.012), (2 * hw + 0.012, 0.016, 0.03), tape, rot=(0, -math.atan(slope(x)), 0))
    return b.obj("bunting")


STREET = {
    "lamp_post_iron": (lamp_post, dict(tags=["night", "town", "street", "dusk"], what="classic iron street lamp, warm glow")),
    "lamp_post_green": (lamp_post, dict(iron="#2f4f3a", glow=1.0, tags=["day", "park", "town"], what="green park lamp post")),
    "telegraph_pole": (pole, dict(tags=["day", "countryside", "railway", "border"], what="wooden telegraph pole with two cross-arms")),
    "traffic_light_red": (traffic_light, dict(on="red", tags=["city", "town", "night"], what="traffic light on red")),
    "traffic_light_green": (traffic_light, dict(on="green", tags=["city", "town", "day"], what="traffic light on green")),
    "bench_wood": (bench, dict(tags=["day", "park", "station", "town"], what="wooden park bench, iron legs")),
    "bench_green": (bench, dict(wood="#3f6b4a", paint=True, tags=["day", "station"], what="green station bench")),
    "border_barrier_red": (barrier, dict(c1="#c8302a", c2="#f2f2f2", tags=["border", "day", "checkpoint"], what="red and white striped border boom barrier")),
    "border_barrier_black": (barrier, dict(c1="#1d1d1f", c2="#f2f2f2", tags=["border", "rail"], what="black and white boom barrier")),
    "flag_czech": (
        flagpole,
        dict(cols=["#11457e", "#ffffff", "#d7141a"], kind="czech", tags=["border", "day"], what="flag pole with the Czech flag (white-red with a blue wedge)"),
    ),
    "flag_tricolour_v": (
        flagpole,
        dict(cols=["#1d3f8c", "#ffffff", "#c8202a"], kind="v", tags=["day", "france"], what="flag pole, blue-white-red vertical tricolour"),
    ),
    "flag_tricolour_h": (flagpole, dict(cols=["#c8202a", "#ffffff", "#1d3f8c"], tags=["day", "netherlands"], what="flag pole, red-white-blue horizontal flag")),
    "flag_saffron": (
        flagpole,
        dict(cols=["#ff9933", "#ffffff", "#138808"], chakra="#0a2a8a", tags=["day", "india"], what="flag pole, saffron-white-green flag"),
    ),
    "fence_picket_white": (fence, dict(kind="picket", color="#dcd8cc", tags=["day", "town", "garden"], what="white picket fence, 5 m")),
    "fence_rail_wood": (fence, dict(kind="rail", tags=["day", "farm", "countryside"], what="wooden rail fence, 5 m")),
    "fence_barbed": (fence, dict(kind="barbed", tags=["camp", "border", "trench", "night"], what="barbed wire fence on wooden posts, 5 m")),
    "rail_track": (track, dict(ballast="#57534c", tags=["day", "railway", "countryside"], what="railway track segment 8 m, sleepers on ballast")),
    "rail_track_snow": (track, dict(snow=True, ballast="#8a8680", tags=["snow", "winter", "railway"], what="snowy railway track segment 8 m")),
    "rail_signal": (signal, dict(tags=["railway", "day", "night"], what="railway semaphore signal with green light")),
    "mailbox_red": (mailbox, dict(color="#c8302a", tags=["day", "town"], what="red mailbox on a post")),
    "mailbox_blue": (mailbox, dict(color="#2c5ea8", tags=["day", "town"], what="blue mailbox on a post")),
    "hydrant_red": (hydrant, dict(tags=["day", "city", "town"], what="red fire hydrant")),
    "bunting_party": (
        bunting,
        dict(cols=["#d22e2a", "#ffffff", "#2c5ea8", "#f1c232"], tags=["day", "race", "fair", "festival"], what="string of triangle party flags 6 m"),
    ),
    "bunting_india": (bunting, dict(cols=["#ff9933", "#ffffff", "#138808"], tags=["day", "festival", "india"], what="saffron-white-green bunting 6 m")),
}


FAMILIES = {"street": STREET}
WORDS = {
    "hill": ["hill", "hills", "forest", "woods", "pahadi"],
    "treeline": ["trees", "forest", "woods", "jungle"],
    "pine": ["pine", "tree", "forest", "fir", "jungle"],
    "tree": ["tree", "trees", "ped", "forest"],
    "bush": ["bush", "shrub", "jhaadi"],
    "rock": ["rock", "stone", "boulder", "pathar"],
    "mound": ["mound", "heap", "pile", "snow", "dirt"],
    "mountain": ["mountain", "mountains", "hills", "pahad"],
    "cloud": ["cloud", "clouds", "badal", "sky"],
    "grass": ["grass", "ghaas", "field"],
    "house": ["house", "home", "building", "ghar"],
    "town": ["town hall", "hall", "clock tower", "city hall"],
    "supermarket": ["supermarket", "store", "shop"],
    "shop": ["shop", "store", "market", "bar", "dukaan"],
    "cabin": ["cabin", "hut", "lodge"],
    "barracks": ["barracks", "hut", "camp", "prison camp"],
    "watchtower": ["tower", "watchtower", "guard tower"],
    "hangar": ["hangar", "shed", "airfield"],
    "sentry": ["sentry box", "guard post", "checkpoint"],
    "lamp": ["lamp", "street light", "lamppost"],
    "telegraph": ["pole", "telegraph", "wires"],
    "traffic": ["traffic light", "signal"],
    "bench": ["bench"],
    "border": ["barrier", "border", "checkpoint", "boom"],
    "flag": ["flag", "jhanda"],
    "fence": ["fence", "wire", "barbed wire"],
    "rail": ["track", "tracks", "railway", "rail", "signal"],
    "station": ["station", "depot", "railway station", "platform"],
    "mailbox": ["mailbox", "letter box", "post"],
    "hydrant": ["hydrant"],
    "bunting": ["flags", "bunting", "decorations"],
}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    fams = list(FAMILIES)
    for fam in fams:
        recs = []
        for vid, (build, v) in FAMILIES[fam].items():
            if only and vid not in only:
                continue
            lib.reset()
            o = build(v)
            words = WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
