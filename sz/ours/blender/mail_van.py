"""mail_van.py: a 50 ft bogie railway mail van of the 1950s (after the LMS Post Office Sorting Van, diagram 2052), whole: body with its double skin, roof, ends with gangways, underframe, two bogies,
sliding load doors on their rails, a crew door, barred windows that drop; inside the sorting frame over its counter, a cupboard, a table with a drawer, a stool, open bags on hooks, twelve sacks, heater,
brake valve, lamps. Sizes: sz/ours/models/proof/mail_van/rounds.md.
Axes: +X along the track, y = 0 the rail head, +Z = the side the films look at. Output mail_van_mesh.js; module lib/en/props/mail_van.js."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S
import ward_parts as P
import ward2_parts as Q2

OUT = Path(sys.argv[-1])
S.reset()
RAD, PI = math.pi / 180, math.pi
HL, HW, FL, EAVE, ROOF = 7.62, 1.3716, 1.27, 3.17, 3.775      # half the body, half its width, floor, cantrail, crown
ZI, ZB, SK, XI = 1.235, 1.249, .030, 7.50                      # lining's face, its back, the skin's thickness, the end lining
DX, DW, DH = 1.20, 1.14, 3.08                                  # the load doors: middle, width, top
CX0, CX1 = 5.35, 6.01                                          # the crew door (+Z)
GZ, GW, GH = .38, .66, 3.17                                    # the gangways stand off the middle
BC, AX, WR = 5.105, 1.3715, .5525                              # bogie centres, half a wheelbase, wheel
TOPL = [-6.55 + .98 * i for i in range(6)]                     # toplights
WIN = {-1: 3.10, 1: 3.90}                                      # the windows that drop


def zs(y):
    """the side's section: upright, drawn in below the waist"""
    return HW - (.065 * ((2.0 - y) / .88) ** 2 if y < 2.0 else 0)


def arc(a, y0, h, n=26, top=1.0):
    """half of the roof's section and the other half: [(z, y)] from +a over the crown to -a"""
    zz = [a * math.sin(PI / 2 * (1 - 2 * i / n)) for i in range(n + 1)]
    return [(z, y0 + h * max(0, 1 - (abs(z) / a) ** 2.3) ** .62) for z in zz]


# soft goods keep their bends smooth (shapes.py cuts a crease at 40 degrees): marked objects get 80
_finish = S._finish


def _soft(ob, uv, longest):
    if not ob.get("soft"):
        return _finish(ob, uv, longest)

    class Soft:
        log, pi = math.log, math.pi
        radians = staticmethod(lambda d: math.radians(80 if d == 40 else d))
    S.math = Soft
    try:
        return _finish(ob, uv, longest)
    finally:
        S.math = math


S._finish = _soft


# ── helpers: many boxes in one mesh, a section drawn along an axis, a wall with holes ──
def boxes(L, node="", mat="black", bevel=.003, seg=1, uv="box"):
    """[(w, h, d, (x, y, z)[, turn about x, y, z in degrees])]"""
    from mathutils import Euler, Matrix, Vector
    bm = bmesh.new()
    for q in L:
        w, h, d, at = q[:4]
        m = Matrix.Translation(Vector(at))
        if len(q) > 4:
            m = m @ Euler([a * RAD for a in q[4]]).to_matrix().to_4x4()
        bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((w, h, d, 1)))
    return S._add(S._from_bm(bm), node, mat, bevel, seg, uv=uv)


def span(x0, x1, y0, y1, z0, z1):
    return (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))


def sheets(L, node="", mat="glass"):
    """panes as single sheets from the same entries as boxes(): the edges of a thick pane shone through its frame as white dots"""
    bm = bmesh.new()
    for w, h, d, (x, y, z) in L:
        a, b, c = w / 2, h / 2, d / 2
        q = [(0, -b, -c), (0, b, -c), (0, b, c), (0, -b, c)] if w < d else [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)]
        bm.faces.new([bm.verts.new((x + i, y + j, z + k)) for i, j, k in q])
    return S._add(S._from_bm(bm), node, mat, 0, 1, uv="box")


def ex(pts, a, b, axis="X", node="", mat="black", nx=1, bevel=0.0, seg=1, uv="box"):
    """a closed section carried straight from a to b; axis X: pts (y, z), Y: (x, z), Z: (x, y)"""
    put = {"X": lambda p, t: (t, p[0], p[1]), "Y": lambda p, t: (p[0], t, p[1]), "Z": lambda p, t: (p[0], p[1], t)}[axis]
    bm = bmesh.new()
    R = [[bm.verts.new(put(p, a + (b - a) * i / nx)) for p in pts] for i in range(nx + 1)]
    m = len(pts)
    for r, q in zip(R, R[1:]):
        for i in range(m):
            bm.faces.new([r[i], r[(i + 1) % m], q[(i + 1) % m], q[i]])
    bm.faces.new(R[0])
    bm.faces.new(R[-1][::-1])
    return S._add(S._from_bm(bm), node, mat, bevel, seg, uv=uv, angle=50)


def wall(xs, ys, holes, zo, zi, s, mat):
    """a side wall between x and y lines, holes [(x0, x1, y0, y1)] cut out, outside zo(y), inside zi(y), side s"""
    xs = sorted({round(x, 4) for x in [*xs, *(h[i] for h in holes for i in (0, 1))]})
    ys = sorted({round(y, 4) for y in [*ys, *(h[i] for h in holes for i in (2, 3))]})
    out = lambda i, j: 0 <= i < len(xs) - 1 and 0 <= j < len(ys) - 1 and not any(h[0] < (xs[i] + xs[i + 1]) / 2 < h[1] and h[2] < (ys[j] + ys[j + 1]) / 2 < h[3] for h in holes)
    bm = bmesh.new()
    A = [[bm.verts.new((x, y, s * zo(y))) for y in ys] for x in xs]
    B = [[bm.verts.new((x, y, s * zi(y))) for y in ys] for x in xs]
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            if not out(i, j):
                continue
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            bm.faces.new([A[a][b] for a, b in c])
            bm.faces.new([B[a][b] for a, b in reversed(c)])
            for (p, q), (di, dj) in zip(zip(c, c[1:] + c[:1]), ((0, -1), (1, 0), (0, 1), (-1, 0))):
                if not out(i + di, j + dj):
                    bm.faces.new([A[q[0]][q[1]], A[p[0]][p[1]], B[p[0]][p[1]], B[q[0]][q[1]]])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    if mat == "lining":
        bmesh.ops.dissolve_limit(bm, angle_limit=.005, verts=bm.verts, edges=bm.edges)
    return S._add(S._from_bm(bm), "", mat, 0, 1, uv="box")


def endplate(pts, holes, x0, t, mat, bevel=.003):
    """an upright plate across the van: outline and holes [(z, y)], from x0 to x0 + t"""
    turn = lambda L: [(-z, y) for z, y in L]
    return S.plate(turn(pts), [turn(h) for h in holes], t, (x0, 0, 0), "", mat, bevel, rot=[("Y", 90)], seg=1)


def rect(z0, z1, y0, y1):
    return [(z0, y0), (z1, y0), (z1, y1), (z0, y1)]


def rivets(L, r=.0085, node="", mat="black", h=.45):
    """snap heads: [(point, outward normal)], all in one mesh"""
    from mathutils import Vector
    bm = bmesh.new()
    for at, n in L:
        n, at = Vector(n).normalized(), Vector(at)
        u = n.orthogonal().normalized()
        v = n.cross(u)
        R = [[bm.verts.new(at + (u * math.cos(k * PI / 2.5) + v * math.sin(k * PI / 2.5)) * r * q + n * r * e) for k in range(5)] for q, e in ((1, -.1), (.66, h))]
        for k in range(5):
            bm.faces.new([R[0][k], R[0][(k + 1) % 5], R[1][(k + 1) % 5], R[1][k]])
        bm.faces.new(R[1])
    return S._add(S._from_bm(bm), node, mat)


def frame_x(y0, z0, hy, hz, r, prof, mat, node="", n=4):
    """a closed section [(inset, x)] carried round an upright rounded rectangle (gangway, bellows)"""
    bm = bmesh.new()
    R = [[bm.verts.new((x, y0 + b, z0 + a)) for a, b in P.rounded(hz - d, hy - d, max(.004, r - d), 0, n)] for d, x in prof]
    m = len(R[0])
    for a, b in zip(R, R[1:] + R[:1]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    return S._add(S._from_bm(bm), node, mat, angle=50)


def helix(at, r, h, turns, wire, node="", mat="black"):
    n = int(turns * 11)
    P.sweep([(at[0] + r * math.cos(2 * PI * turns * i / n), at[1] + h * i / n, at[2] + r * math.sin(2 * PI * turns * i / n)) for i in range(n + 1)], wire, node, mat, 5)


# ── the two sides: steel skin, lining, the holes for doors and windows, reveals ──
YS = [1.12, 1.27, 1.45, 1.62, 1.80, 2.0, 2.45, EAVE]
for s in (1, -1):
    wx = WIN[s]
    doors = [(DX - DW / 2, DX + DW / 2, FL, DH)] + ([(CX0, CX1, FL, DH)] if s > 0 else [])
    drops = [(wx - .31, wx + .31, 2.05, 2.70)]
    tops = [(x - .41, x + .41, 2.86, 3.06) for x in TOPL]
    H = doors + drops + tops
    with S.part(name="body side", longest=2):
        wall([-HL + .028, *[-6 + 1.5 * i for i in range(9)], HL - .028], YS, H, zs, lambda y: zs(y) - SK, s, "maroon")
    with S.part(name="lining", longest=1.0):
        wall([-XI, -4.5, -2.25, 0, 2.25, 4.5, XI], [FL - .02, 1.80, 2.45, EAVE], H, lambda y: ZB, lambda y: ZI, s, "lining")
    with S.part(name="door jamb", longest=.5):
        for x0, x1, y0, y1 in doors:
            ys = [y0 + (y1 - y0) * i / 8 for i in range(9)]
            sec = [(y, s * (ZB - .003)) for y in ys] + [(y, s * (zs(y) - .012)) for y in reversed(ys)]
            for a, b in ((x0 - .022, x0), (x1, x1 + .022)):
                ex(sec, a, b, "X", "", "maroon")
            boxes([span(x0 - .02, x1 + .02, y1, y1 + .022, s * (ZB - .003), s * (HW - .012))], "", "maroon", 0)
            S.box(x1 - x0 - .002, .012, .143, ((x0 + x1) / 2, FL - .0005, s * 1.3035), "", "tread", .004, seg=1)      # the sill plate
    # the frame of the window that drops: its sash runs between two strips, down behind the skin
    x0, x1, y0, y1 = drops[0]
    f = []
    for a, b in ((ZB - .004, 1.272), (1.303, HW - .010)):
        f += [span(x0 - .02, x0, y0 - .03, y1 + .03, s * a, s * b), span(x1, x1 + .02, y0 - .03, y1 + .03, s * a, s * b), span(x0, x1, y0 - .02, y0, s * a, s * b), span(x0, x1, y1, y1 + .02, s * a, s * b)]
    boxes(f, "", "teak", .002)
    f = [span(x0 - .045, x1 + .045, y1, y1 + .045, s * ZI, s * (ZI - .014)), span(x0 - .045, x1 + .045, y0 - .055, y0, s * ZI, s * (ZI - .026)), span(x0 - .045, x0, y0, y1, s * ZI, s * (ZI - .014)), span(x1, x1 + .045, y0, y1, s * ZI, s * (ZI - .014))]
    with S.part(name="window architrave"):
        boxes(f, "", "teak", .003)
    with S.part(name="window bar"):
        for i in range(4):
            y = y0 + (y1 - y0) * (i + .5) / 4
            P.sweep([(x0 - .02, y, s * (ZI - .024)), (x1 + .02, y, s * (ZI - .024))], .0065, "", "brass", 12)
        boxes([span(x - .012, x + .012, y0 + .02, y1 - .02, s * (ZI - .013), s * (ZI - .024)) for x in (x0 - .022, x1 + .022)], "", "brass", .002)
    W = S.node(f"window {'right' if s > 0 else 'left'}", (wx, 2.38, s * 1.2875))
    with S.part(name=f"sash {'right' if s > 0 else 'left'}"):
        boxes([span(wx - .328, wx + .328, a, b, s * 1.276, s * 1.299) for a, b in ((2.026, 2.075), (2.680, 2.730))] + [span(a, b, 2.075, 2.680, s * 1.276, s * 1.299) for a, b in ((wx - .328, wx - .285), (wx + .285, wx + .328))], W, "teak", .002)
    with S.part(name="window pane", longest=.7):
        sheets([(.575, .610, .005, (wx, 2.3775, s * 1.2875))], W)
    # toplights: a frame in the wall, glass, two bars
    f, g, b = [], [], []
    for a0, a1, b0, b1 in tops:
        f += [span(a0, a0 + .014, b0, b1, s * ZI, s * (HW + .0015)), span(a1 - .014, a1, b0, b1, s * ZI, s * (HW + .0015)), span(a0, a1, b0, b0 + .014, s * ZI, s * (HW + .0015)), span(a0, a1, b1 - .014, b1, s * ZI, s * (HW + .0015))]
        g.append(span(a0 + .010, a1 - .010, b0 + .010, b1 - .010, s * 1.318, s * 1.323))
        b += [span(a0 + .01, a1 - .01, q - .005, q + .005, s * 1.262, s * 1.272) for q in (2.927, 2.993)]
    with S.part(name="toplight frame"):
        boxes(f, "", "door_paint", 0)   # dull: the gloss of the body threw the lamps back from the sill as white sparks
    with S.part(name="toplight glass"):
        sheets(g)
    with S.part(name="toplight bar"):
        boxes(b, "", "brass", 0)
    # the skin's joints: cover strips with two rows of rivets, two cream beads, gutter
    strips, rv = [-6.06, -4.10, -2.14, -.16, 2.30, 4.72 if s > 0 else 4.40, 6.62], []
    ys = [1.125 + (EAVE - .01 - 1.125) * i / 14 for i in range(15)]
    with S.part(name="cover strip", longest=.7):
        for x in strips:
            ex([(y, s * (zs(y) + .0035)) for y in ys] + [(y, s * (zs(y) - .004)) for y in reversed(ys)], x - .030, x + .030, "X", "", "maroon")
            for i in range(11):
                y = 1.18 + .188 * i
                n = (0, 0 if y >= 2 else -.15 * (2 - y) / .88, s)
                rv += [((x + e, y, s * (zs(y) + .0035)), n) for e in (-.018, .018) if min(abs(y - 1.965), abs(y - 2.785)) > .025]
    with S.part(name="body rivets"):
        rivets(rv, .0075, "", "maroon")
    f = []
    for y in (1.965, 2.785):
        cut = sorted([(h[0] - .012, h[1] + .012) for h in doors])
        x = -HL + .004
        for a, b in [*cut, (HL - .004, 0)]:
            f.append(span(x, a, y - .012, y + .012, s * (HW - .004), s * (HW + .0075)))
            x = b
    with S.part(name="waist bead", longest=4):
        boxes(f, "", "cream", .003)
    with S.part(name="gutter", longest=6):
        ex([(3.150, s * (HW - .004)), (3.150, s * (HW + .030)), (3.178, s * (HW + .034)), (3.178, s * (HW + .029)), (3.156, s * (HW + .025)), (3.156, s * (HW - .004))], -HL - .01, HL + .01, "X", "", "roof")
    # grab rails beside the doors
    for x in (DX - DW / 2 - .11, DX + DW / 2 + .11, *((CX0 - .10, CX1 + .10) if s > 0 else ())):
        with S.part(name="grab rail"):
            P.sweep(P.path([(x, 1.52, s * (zs(1.52) - .004)), (x, 1.52, s * (HW + .052)), (x, 2.42, s * (HW + .052)), (x, 2.42, s * (HW - .004))], .035, 4), .0135, "", "brass", 10)
        for y in (1.52, 2.42):
            S.lathe([(0, 0), (.028, 0), (.028, .004), (.018, .008), (0, .008)], (x, y, s * (zs(y) - .001)), "", "brass", "Z", 12, rot=[("Y", 0 if s > 0 else 180)])

# ── the ends: steel plate, lining, doorway, steps and rails ──
arch = arc(HW + .002, EAVE, ROOF - EAVE - .012)
for e in (1, -1):
    ys = [1.12 + .11 * i for i in range(9)]
    out = [(zs(y), y) for y in ys] + arch + [(-zs(y), y) for y in reversed(ys)]
    door = rect(GZ - GW / 2, GZ + GW / 2, FL, GH)
    with S.part(name="body end", longest=1.2):
        endplate(out, [door], HL - .030 if e > 0 else -HL, .030, "end_paint", 0)
    inn = [(ZB, FL - .02)] + arc(ZB, EAVE - .01, .488) + [(-ZB, FL - .02)]
    with S.part(name="end lining", longest=1.2):
        endplate(inn, [door], XI if e > 0 else -XI - .014, .014, "lining", 0)
    a, b = e * (XI + .012), e * (HL - .028)
    with S.part(name="end jamb"):
        boxes([span(a, b, FL - .02, GH + .02, GZ + q * GW / 2, GZ + q * (GW / 2 + .02)) for q in (1, -1)] + [span(a, b, GH, GH + .02, GZ - GW / 2, GZ + GW / 2), span(e * 7.485, e * (HL + .01), FL - .012, FL + .006, GZ - GW / 2, GZ + GW / 2)], "", "end_paint", 0)
    with S.part(name="end step"):
        for i, y in enumerate((1.42, 1.80, 2.18, 2.56)):
            z = -.98
            P.sweep(P.path([(e * (HL - .004), y + .05, z - .12), (e * (HL + .09), y, z - .12), (e * (HL + .09), y, z + .12), (e * (HL - .004), y + .05, z + .12)], .02, 2), .009, "", "black", 6)
            S.box(.075, .006, .23, (e * (HL + .055), y + .004, z), "", "black", .001, seg=1)
    with S.part(name="end rail"):
        P.sweep(P.path([(e * (HL - .004), 2.50, -.74), (e * (HL + .07), 2.50, -.74), (e * (HL + .07), 3.12, -.74), (e * (HL - .004), 3.12, -.74)], .03, 4), .0125, "", "black", 12)
    with S.part(name="lamp iron"):
        for z, y in ((-.60, 1.62), (1.10, 1.62), (-.34, 2.98)):
            boxes([(.006, .11, .045, (e * (HL + .003), y, z)), (.030, .006, .045, (e * (HL + .018), y - .02, z)), (.006, .075, .045, (e * (HL + .034), y + .015, z))], "", "black", 0)
    # gangway: rubbing plate, bellows, floor plate, its door inside
    prof, k = [], 6
    for i in range(k * 2 + 1):
        prof.append((.004 if i % 2 else .040, e * (HL + .002 + .478 * i / (k * 2))))
    prof += [(q + .009, x) for q, x in reversed(prof)]
    with S.part(name="gangway bellows", longest=3):
        frame_x(2.235, GZ, 1.055, .430, .07, prof, "bellows")
    with S.part(name="gangway plate", longest=3):
        frame_x(2.235, GZ, 1.075, .450, .05, [(0, e * (HL + .478)), (0, e * (HL + .500)), (.006, e * (HL + .506)), (.094, e * (HL + .506)), (.100, e * (HL + .500)), (.100, e * (HL + .478))], "black")
        S.box(.47, .008, .60, (e * (HL + .245), 1.262, GZ), "", "tread", .002, seg=1)
    with S.part(name="gangway stay"):
        for z in (GZ - .34, GZ + .34):
            P.sweep([(e * (HL - .01), 1.110, z), (e * (HL + .478), 1.185, z)], .013, "", "black", 10)


def face(at, outer, holes, d0, d1, node, mat, bevel):
    """a plate with holes in the plane of a door: at(u, y, d) → place"""
    from mathutils import Matrix, Vector
    o, x, y = Vector(at(0, 0, d0)), Vector(at(1, 0, d0)), Vector(at(0, 1, d0))
    z = (Vector(at(0, 0, d1)) - o).normalized()
    ob = S.plate(outer, holes, d1 - d0, (0, 0, 0), node, mat, bevel, seg=1)
    m = Matrix((x - o, y - o, z)).transposed()
    ob.data.transform(Matrix.Translation(o) @ m.to_4x4())
    if m.determinant() < 0:
        ob.data.flip_normals()
    return ob


# ── a door that slides inside the body: at(u, y, d) → place, u along its width, d from its inner face outwards ──
def slider(name, at, w, y0, y1, panes, py, turn, slide, axis):
    """w its half width; panes [(u0, u1)] between the heights py; the rail is fixed to the lining, `slide` = how far the leaf runs to -u"""
    N = S.node(name, at(0, (y0 + y1) / 2, .020))

    def bx(u0, u1, a, b, d0, d1):
        p, q = at(u0, a, d0), at(u1, b, d1)
        return span(p[0], q[0], a, b, p[2], q[2])
    st, mid = .085, (py[0] - .07 + y0 + .16) / 2
    # one plate with holes: no joints that draw light lines
    a0, a1 = -w + st, w - st
    f = [rect(p, q, *py) for p, q in panes] + [rect(a0, a1, a, b) for a, b in ((y0 + .16, mid - .035), (mid + .035, py[0] - .08))]
    with S.part(name=name, longest=.7):
        face(at, rect(-w, w, y0, y1), f, 0, .040, N, "door_paint", .003)
    with S.part(name="door sheet", longest=.7):
        boxes([bx(-w + st - .01, w - st + .01, y0 + .15, py[0] - .07, .016, .026)], N, "door_paint", 0)
    with S.part(name="door pane", longest=.7):
        sheets([bx(a - .006, b + .006, py[0] - .006, py[1] + .006, .022, .027) for a, b in panes], N)
    with S.part(name="door bar"):
        for a, b in panes:
            for i in range(3):
                u = a + (b - a) * (i + .5) / 3
                P.sweep([at(u, py[0] - .01, .010), at(u, py[1] + .01, .010)], .0055, N, "brass", 8)
    # the pull: a bar in a sunk plate outside (it must pass behind the skin), a bowed one inside
    u, y = w - .043, 2.10
    with S.part(name="door pull"):
        boxes([bx(u - .030, u + .030, y - .10, y - .085, .036, .0425), bx(u - .030, u + .030, y + .085, y + .10, .036, .0425), bx(u - .030, u - .020, y - .085, y + .085, .036, .0425), bx(u + .020, u + .030, y - .085, y + .085, .036, .0425)], N, "brass", .001)
        boxes([bx(u - .020, u + .020, y - .085, y + .085, .038, .0405)], N, "slot", 0)
        P.sweep([at(u, y - .088, .0425), at(u, y + .088, .0425)], .0035, N, "brass", 8)
        P.sweep(P.path([at(u, y - .11, .002), at(u, y - .11, -.045), at(u, y + .11, -.045), at(u, y + .11, .002)], .02, 3), .008, N, "brass", 10)
    # hangers and rollers on the bar; the bar on its brackets
    r, yb = .030, y1 + .045
    for i, q in enumerate((-w + .16, w - .16)):
        with S.part(name="door hanger"):
            boxes([bx(q - .028, q + .028, y1 - .12, yb + r + .022, -.008, .001)], N, "iron", .002)
        RN = S.node(f"{name} roller {i + 1}", at(q, yb + r, .020), parent=N)
        with S.part(name="door roller"):
            S.lathe([(0, -.013), (r + .006, -.013), (r + .006, -.008), (r, -.006), (r, .006), (r + .006, .008), (r + .006, .013), (0, .013)], at(q, yb + r, .020), RN, "steel", axis, 20)
            S.cyl(.008, .050, at(q, yb + r, .012), RN, "steel", axis, 8, 0)
            S.cyl(.0055, .028, at(q + .018, yb + r, .020), RN, "slot", axis, 6, 0)
    with S.part(name="door rail", longest=4):
        boxes([bx(-w - slide - .03, w + .10, yb - .040, yb, .0155, .0245)], "", "steel", .002)
        n = 5
        boxes([bx(q - .018, q + .018, yb - .034, yb - .010, .0240, .052) for q in (-w - slide + .02 + (2 * w + slide) * i / (n - 1) for i in range(n))], "", "iron", 0)
        boxes([bx(q, q + .012, yb - .040, yb + .075, .004, .036) for q in (-w - slide - .030, w + .088)], "", "iron", .002)
    with S.part(name="door guide", longest=4):      # the foot runs behind a low iron
        boxes([bx(-w - slide, w + .02, y0 - .014, y0 + .020, .0425, .0490), bx(-w - slide, w + .02, y0 - .014, y0 + .020, -.0095, -.0030)], "", "iron", 0)
    return N


Y0 = FL + .013
for s, nm in ((1, "right"), (-1, "left")):
    slider(f"main door {nm}", lambda u, y, d, s=s: (DX + u, y, s * (1.185 + d)), .605, Y0, 3.115, [(-.46, -.04), (.04, .46)], (2.30, 2.80), 0, 1.18, "Z")
for e, nm in ((1, 1), (-1, 2)):
    slider(f"end door {nm}", lambda u, y, d, e=e: (e * (7.448 + d), y, GZ + u), .360, Y0, 3.195, [(-.20, .20)], (2.30, 2.85), 0, .72, "X")

# ── the crew door: hinged on its +X edge, opens inwards; a window in it that drops between its two sheets ──
CP = (CX1 - .002, 2.10, 1.240)
C = S.node("crew door", CP)
c0, c1, cy0, cy1 = CX0 + .005, CX1 - .005, FL + .012, DH - .006
hole = rect(c0 + .115, c1 - .115, 2.30, 2.80)
hole = [(x, y) for x, y in hole]
with S.part(name="crew door", longest=.6):
    S.plate([(c0, cy0), (c1, cy0), (c1, cy1), (c0, cy1)], [hole], .006, (0, 0, 1.279), C, "maroon", .001, seg=1)
    S.plate([(c0, cy0), (c1, cy0), (c1, cy1), (c0, cy1)], [hole], .006, (0, 0, 1.245), C, "lining", .001, seg=1)
boxes([span(c0, c0 + .075, cy0, cy1, 1.2505, 1.2795), span(c1 - .075, c1, cy0, cy1, 1.2505, 1.2795), span(c0 + .075, c1 - .075, cy1 - .11, cy1, 1.2505, 1.2795), span(c0 + .075, c1 - .075, cy0, cy0 + .12, 1.2505, 1.2795)], C, "teak", 0)
boxes([span(c0 + .11, c1 - .11, y, y + .012, a, b) for y in (2.294, 2.794) for a, b in ((1.249, 1.257), (1.273, 1.281))] + [span(x, x + .012, 2.30, 2.80, a, b) for x in (c0 + .107, c1 - .119) for a, b in ((1.249, 1.257), (1.273, 1.281))], C, "teak", 0)
CW = S.node("crew window", ((c0 + c1) / 2, 2.55, 1.265), parent=C)
with S.part(name="crew sash"):
    boxes([span(c0 + .095, c1 - .095, a, b, 1.258, 1.272) for a, b in ((2.270, 2.330), (2.785, 2.835))] + [span(a, b, 2.330, 2.785, 1.258, 1.272) for a, b in ((c0 + .095, c0 + .140), (c1 - .140, c1 - .095))], CW, "teak", .001)
with S.part(name="crew pane"):
    sheets([span(c0 + .135, c1 - .135, 2.325, 2.790, 1.263, 1.267)], CW)
with S.part(name="crew window bar"):
    for i in range(3):
        y = 2.30 + .5 * (i + .5) / 3
        P.sweep([(c0 + .10, y, 1.232), (c1 - .10, y, 1.232)], .0055, C, "brass", 10)
    boxes([span(x - .010, x + .010, 2.33, 2.77, 1.232, 1.246) for x in (c0 + .098, c1 - .098)], C, "brass", .002)
with S.part(name="crew door handle"):
    S.lathe([(0, 0), (.026, 0), (.026, .005), (.012, .010), (.011, .040), (0, .040)], (c0 + .055, 2.10, 1.285), C, "brass", "Z", 24)
    P.sweep(P.path([(c0 + .055, 2.10, 1.320), (c0 + .085, 2.10, 1.324), (c0 + .165, 2.095, 1.324)], .015, 4), .0095, C, "brass", 14)
    boxes([span(c0 + .018, c0 + .092, 1.98, 2.17, 1.2385, 1.2455)], C, "brass", .002)
    S.lathe([(0, 0), (.011, 0), (.010, .022), (.022, .030), (.024, .042), (.016, .052), (0, .054)], (c0 + .055, 2.10, 1.240), C, "brass", "Z", 24, rot=[("Y", 180)])
with S.part(name="crew door stop"):
    boxes([span(CX0 - .004, CX0 + .018, FL, DH, 1.2885, 1.302), span(CX1 - .018, CX1 + .004, FL, DH, 1.2885, 1.302), span(CX0, CX1, DH - .020, DH + .004, 1.2885, 1.302), span(CX0, CX1, FL - .004, FL + .030, 1.2885, 1.302)], "", "maroon", 0)
with S.part(name="crew door hinge"):
    for y in (1.50, 2.12, 2.90):
        S.cyl(.0085, .085, (CP[0] + .004, y, 1.2335), "", "brass", "Y", 16)
        boxes([span(CX1 + .002, CX1 + .045, y - .042, y + .042, ZI - .003, ZI + .002)], "", "brass", 0)

# ── roof, ceiling, ventilators, floor ──
with S.part(name="roof", longest=3.2):
    o, i = arc(HW + .010, EAVE - .012, ROOF - EAVE + .012, 26), arc(HW - .022, EAVE - .012, ROOF - EAVE - .022, 26)
    ex([(y, z) for z, y in o] + [(y, z) for z, y in reversed(i)], -HL - .018, HL + .018, "X", "", "roof", 5)
with S.part(name="ceiling", longest=3.2):
    o, i = arc(ZB, EAVE - .02, .492, 22), arc(ZB - .012, EAVE - .02, .478, 22)
    ex([(y, z) for z, y in o] + [(y, z) for z, y in reversed(i)], -XI - .004, XI + .004, "X", "", "ceiling", 5)
with S.part(name="roof strip"):
    for x in (-5.72, -3.81, -1.90, 0, 1.90, 3.81, 5.72):
        o, i = arc(HW + .0135, EAVE - .012, ROOF - EAVE + .0155, 26), arc(HW + .006, EAVE - .012, ROOF - EAVE + .008, 4)
        ex([(y, z) for z, y in o] + [(y, z) for z, y in reversed(i)], x - .030, x + .030, "X", "", "roof")
with S.part(name="roof batten", longest=1.0):
    for x in (-5.6, -4.0, -2.4, -.82, 2.06, 3.9, 5.8):
        o, i = ([(z, y) for z, y in arc(ZB - q, EAVE - .02, h, 24) if abs(z) < 1.232] for q, h in ((.011, .479), (.022, .466)))
        ex([(y, z) for z, y in o] + [(y, z) for z, y in reversed(i)], x - .022, x + .022, "X", "", "teak")
yr = lambda z: EAVE - .012 + (ROOF - EAVE + .012) * (1 - (abs(z) / (HW + .010)) ** 2.3) ** .62
for i in range(8):
    x, z = -6.62 + 1.905 * i - (.0 if i < 4 else .05), .42 if i % 2 else -.42
    with S.part(name="ventilator"):
        S.lathe([(0, -.165), (.024, -.163), (.052, -.100), (.052, -.060), (.036, -.052), (.036, .052), (.052, .060), (.052, .100), (.024, .163), (0, .165)], (x, 3.818, z), "", "roof", "X", 20)
        S.lathe([(0, -.03), (.075, -.03), (.075, .004), (.045, .012), (.040, .085)], (x, yr(z) + .002, z), "", "roof", "Y", 20)
S.box(2 * XI + .02, .055, 2 * ZB, (0, FL - .0275, 0), "", "planks", 0, seg=1, uv=("box", 0, 0, True))
S.PARTS[-1][4]["name"] = "plank floor"
with S.part(name="floor pan", longest=4):
    boxes([span(-HL + .02, HL - .02, 1.195, 1.214, -1.262, 1.262)], "", "black", 0)
with S.part(name="skirting", longest=4):
    f = []
    for s in (1, -1):
        cut = [(DX - DW / 2 - 1.24, DX + DW / 2 + .06)] + ([(CX0 - .01, CX1 + .05)] if s > 0 else [])
        x = -XI
        for a, b in [*cut, (XI, 0)]:
            f.append(span(x, a, FL, FL + .11, s * ZI, s * (ZI - .014)))
            x = b
    boxes(f, "", "teak", .003)

# ── underframe: solebars, headstocks, cross members, trussing, boxes, brake gear, steps ──
with S.part(name="solebar", longest=3):
    for s in (1, -1):
        ex([(.945, s * 1.262), (1.192, s * 1.262), (1.192, s * 1.180), (1.180, s * 1.178), (1.176, s * 1.250), (.961, s * 1.250), (.957, s * 1.178), (.945, s * 1.180)], -HL + .06, HL - .06, "X", "", "black")
rv = []
for s in (1, -1):
    for i in range(27):
        x = -7.41 + .57 * i
        rv += [((x, y, s * 1.262), (0, 0, s)) for y in (1.005, 1.135)]
with S.part(name="solebar rivets"):
    rivets(rv, .011, "", "black")
with S.part(name="headstock"):
    for e in (1, -1):
        boxes([span(e * (HL - .075), e * (HL - .008), .93, 1.192, -1.262, 1.262)], "", "black", .006)
        rivets([((e * (HL - .008), y, z), (e, 0, 0)) for z in (-1.18, -.55, -.30, .30, .55, 1.18) for y in (.985, 1.14)], .012, "", "black")
with S.part(name="cross member", longest=3):
    boxes([span(x - .035, x + .035, 1.03, 1.196, -1.25, 1.25) for x in (-2.7, -1.6, -.5, .6, 1.7, 2.7)] + [span(e * BC - .16, e * BC + .16, 1.150, 1.196, -1.25, 1.25) for e in (1, -1)] + [span(-7.5, 7.5, 1.150, 1.196, z - .04, z + .04) for z in (-.30, .30)], "", "black", 0)
with S.part(name="truss", longest=3):
    for s in (1, -1):
        z = s * 1.205
        for a, b in (((-3.05, .95), (-1.45, .595)), ((-1.45, .595), (1.45, .595)), ((1.45, .595), (3.05, .95))):
            (xa, ya), (xb, yb) = a, b
            ex([(xa, ya - .032), (xb, yb - .032), (xb, yb + .032), (xa, ya + .032)], z - .008, z + .008, "Z", "", "black")
            ex([(xa, ya - .032), (xb, yb - .032), (xb, yb - .020), (xa, ya - .020)], z - s * .070, z, "Z", "", "black")
        boxes([span(x - .035, x + .035, .57, .955, z - .011, z + .011) for x in (-1.45, 1.45)] + [span(x - .11, x + .11, .915, .96, z - .012, z + .012) for x in (-3.05, 3.05)], "", "black", 0)
        rivets([((x + q, y, z + s * .011), (0, 0, s)) for x in (-1.45, 1.45) for q in (-.02, .02) for y in (.60, .66, .90)], .011, "", "black")
with S.part(name="battery box"):
    for x, z in ((-.55, .84), (-.55, -.84)):
        S.box(1.02, .40, .56, (x, .735, z), "", "black", .008, seg=2)
        q = 1 if z > 0 else -1
        S.box(1.06, .035, .60, (x, .945, z), "", "black", .006, seg=1)
        boxes([span(x - .47, x + .47, .56, .90, z + q * .280, z + q * .288)], "", "black", .003)
        boxes([span(x + a - .02, x + a + .02, .80, .86, z + q * .288, z + q * .305) for a in (-.30, .30)] + [span(x + a - .035, x + a + .035, .545, .565, z + q * .288, z + q * .302) for a in (-.33, .33)], "", "steel", .003)
with S.part(name="vacuum cylinder"):
    for x in (.62, -1.95):
        S.lathe([(0, .50), (.05, .50), (.06, .56), (.20, .575), (.265, .60), (.272, .63), (.272, .93), (.285, .935), (.285, .960), (.268, .965), (.24, .99), (0, 1.01)], (x, 0, .02), "", "black", "Y", 32)
        P.sweep([(x, .40, .02), (x, .52, .02)], .022, "", "steel", 16)
        boxes([span(x - .035, x + .035, .37, .43, -.03, .07)], "", "black", .008)
        for z in (-.30, .34):
            boxes([span(x - .05, x + .05, .76, 1.05, z - .012, z + .012)], "", "black", .003)
with S.part(name="brake rod"):
    for x in (.62, -1.95):
        P.sweep([(x - .30, .40, -.34), (x - .30, .40, .38)], .034, "", "black", 20)
        for z in (-.34, .38):
            boxes([span(x - .33, x - .27, .36, 1.05, z - .010, z + .010)], "", "black", .004)
        boxes([(.34, .055, .020, (x - .15, .40, .055)), (.022, .22, .06, (x - .30, .31, .02))], "", "black", .004)
    P.sweep([(.32, .22, .02), (3.55, .30, .02)], .015, "", "steel", 12)
    P.sweep([(-2.25, .22, .02), (-3.55, .30, .02)], .015, "", "steel", 12)
with S.part(name="dynamo"):
    S.lathe([(0, -.31), (.05, -.31), (.05, -.27), (.13, -.25), (.155, -.22), (.155, .22), (.13, .25), (.05, .27), (.05, .33), (0, .33)], (2.35, .72, -.42), "", "black", "X", 32)
    boxes([span(2.22, 2.27, .84, 1.05, -.50, -.34), span(2.43, 2.48, .84, 1.05, -.50, -.34)], "", "black", .004)
with S.part(name="vacuum tank"):
    S.lathe([(0, -.62), (.12, -.61), (.18, -.57), (.19, -.53), (.19, .53), (.18, .57), (.12, .61), (0, .62)], (2.25, .80, .62), "", "black", "X", 32)
    boxes([span(x - .02, x + .02, .82, 1.05, .42, .82) for x in (1.90, 2.60)], "", "black", .004)
with S.part(name="train pipe", longest=6):
    P.sweep(P.path([(-HL + .02, 1.02, -.44), (-7.2, 1.02, -.44), (-6.9, 1.135, -.44), (6.9, 1.135, -.44), (7.2, 1.02, -.44), (HL - .02, 1.02, -.44)], .12, 4), .026, "", "black", 10)
with S.part(name="foot step"):
    for s in (1, -1):
        S.box(1.34, .032, .185, (DX, .66, s * 1.352), "", "step_wood", .006, seg=2)
        boxes([span(DX + q - .020, DX + q + .020, .635, .643, s * 1.20, s * 1.44) for q in (-.50, .50)] + [span(DX + q - .020, DX + q + .020, .635, 1.10, s * 1.264, s * 1.274) for q in (-.50, .50)], "", "black", .002)
    for y in (.80, .43):
        S.box(.62, .030, .165, ((CX0 + CX1) / 2, y, 1.362), "", "step_wood", .006, seg=2)
    boxes([span(x - .020, x + .020, .405, 1.12, 1.264, 1.276) for x in (CX0 + .06, CX1 - .06)] + [span(x - .020, x + .020, y - .024, y - .016, 1.270, 1.440) for x in (CX0 + .06, CX1 - .06) for y in (.80, .43)], "", "black", .002)

# ── buffers, draw hooks, screw couplings, hoses ──
for e in (1, -1):
    turn = [] if e > 0 else [("Y", 180)]
    x = e * (HL - .010)
    for z in (-.8636, .8636):
        with S.part(name="buffer"):
            S.lathe([(0, 0), (.165, 0), (.165, .022), (.112, .030), (.094, .300), (.100, .306), (.100, .330), (.050, .334)], (x, 1.054, z), "", "black", "X", 32, rot=turn)
            S.lathe([(.050, .518), (.160, .540), (.1725, .546), (.1725, .554), (.166, .560), (.100, .567), (0, .570)], (x, 1.054, z), "", "buffer_steel", "X", 96, rot=turn)
            S.lathe([(.056, .325), (.056, .521)], (x, 1.054, z), "", "buffer_steel", "X", 24, rot=turn)
            rivets([((x + e * .022, 1.054 + .140 * math.sin(a), z + .140 * math.cos(a)), (e, 0, 0)) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)], .017, "", "black", .8)
    with S.part(name="draw hook"):
        hk = [(-.02, -.045), (.10, -.045), (.150, -.075), (.215, -.075), (.262, -.035), (.262, .040), (.238, .085), (.205, .085), (.212, .040), (.200, .000), (.165, -.012), (.140, .012), (.138, .050), (.10, .045), (-.02, .045)]
        ex([(x + e * a, 1.02 + b) for a, b in hk], -.022, .022, "Z", "", "steel", 1, .006, 2)
        S.box(.022, .20, .20, (x + e * .010, 1.02, 0), "", "black", .004, seg=1)
    K = S.node(f"screw coupling {1 if e > 0 else 2}", (x + e * .110, 1.02, 0))
    with S.part(name=f"screw coupling {1 if e > 0 else 2}"):
        kx, ky = x + e * .110, 1.02
        P.sweep([(kx, ky, -.060), (kx, ky, .060)], .0135, K, "steel", 16)      # the pin through the hook's shank
        for z in (-.048, .048):
            P.sweep([(kx, ky, z), (kx, ky - .200, z)], .0155, K, "steel", 10)
            S.lathe([(0, -.012), (.031, -.012), (.031, .012), (0, .012)], (kx, ky, z), K, "steel", "Z", 24)
        S.lathe([(0, -.085), (.028, -.083), (.028, .083), (0, .085)], (kx, ky - .200, 0), K, "steel", "Z", 24)
        P.sweep([(kx, ky - .215, 0), (kx, ky - .420, 0)], .0165, K, "steel", 16)
        P.sweep([(kx, ky - .315, 0), (kx + e * .115, ky - .335, 0)], .0095, K, "steel", 12)      # the tommy bar and its ball
        S.lathe([(0, -.030), (.017, -.025), (.029, -.009), (.029, .009), (.017, .025), (0, .030)], (kx + e * .125, ky - .337, 0), K, "steel", "Y", 24)
        S.lathe([(0, -.085), (.028, -.083), (.028, .083), (0, .085)], (kx, ky - .420, 0), K, "steel", "Z", 24)
        P.sweep(P.path([(kx, ky - .420, -.062), (kx, ky - .640, -.055), (kx, ky - .640, .055), (kx, ky - .420, .062)], .05, 5), .0155, K, "steel", 10)
    with S.part(name="brake hose"):
        z = -.44
        P.sweep(P.path([(x - e * .02, 1.02, z), (x + e * .10, 1.02, z), (x + e * .10, 1.30, z)], .06, 4), .026, "", "black", 10)
        S.lathe([(0, -.03), (.034, -.03), (.034, .03), (0, .03)], (x + e * .10, 1.30, z), "", "steel", "Y", 20)
        P.sweep(P.path([(x + e * .10, 1.32, z), (x + e * .10, 1.40, z), (x + e * .19, 1.40, z), (x + e * .20, .86, z - .02), (x + e * .13, .80, z - .03)], .045, 4), .031, "", "rubber", 8)
        S.lathe([(0, -.03), (.040, -.03), (.044, .0), (.040, .03), (0, .03)], (x + e * .12, .795, z - .032), "", "steel", "X", 24)
    with S.part(name="steam hose"):
        z = .34
        P.sweep(P.path([(x - e * .02, .955, z), (x + e * .09, .955, z), (x + e * .12, .70, z), (x + e * .15, .58, z)], .05, 5), .030, "", "rubber", 10)
        S.lathe([(0, -.04), (.036, -.04), (.040, 0), (.030, .045), (0, .045)], (x + e * .155, .555, z), "", "steel", "Y", 24)


# ── a bogie: 9 ft wheelbase, riveted side frames, leaf springs over the boxes, one bolster on coils ──
def bogie(n, bx):
    B = S.node(f"bogie {n}", (bx, .80, 0))
    fz = .930
    for s in (1, -1):
        o = [(-2.02, .60), (-1.86, .60), (-1.72, .40), (-1.575, .335), (-1.525, .335), (-1.525, .69), (-1.218, .69), (-1.218, .335), (-1.165, .335), (-1.03, .42), (-.80, .60), (-.42, .60), (-.30, .50)]
        o = o + [(-x, y) for x, y in reversed(o)] + [(2.02, .875), (-2.02, .875)]
        with S.part(name="bogie frame", longest=1.2):
            ex([(bx + x, y) for x, y in o], s * (fz - .009), s * (fz + .009), "Z", B, "black")
            boxes([span(bx - 2.02, bx + 2.02, .857, .875, s * (fz - .004), s * (fz + .070))] + [span(bx + q * AX - .19, bx + q * AX - .155, .335, .69, s * fz, s * (fz + .075)) for q in (1, -1)] + [span(bx + q * AX + .155, bx + q * AX + .19, .335, .69, s * fz, s * (fz + .075)) for q in (1, -1)]
                  + [span(bx + q * AX - .20, bx + q * AX + .20, .312, .336, s * (fz - .010), s * (fz + .070)) for q in (1, -1)], B, "black", 0)
        rv = [((bx + x, .835, s * (fz + .009)), (0, 0, s)) for x in (-1.95 + .26 * i for i in range(16))]
        rv += [((bx + q * AX + a, y, s * (fz + .009)), (0, 0, s)) for q in (1, -1) for a in (-.225, .225) for y in (.40, .47, .54, .61, .68)]
        rv += [((bx + x, y, s * (fz + .009)), (0, 0, s)) for x in (-.36, -.26, .26, .36) for y in (.66, .73)]
        with S.part(name="bogie rivets"):
            rivets(rv, .011, B, "black")
        for q in (1, -1):
            x = bx + q * AX
            with S.part(name="axle box"):
                S.box(.300, .255, .150, (x, .555, s * 1.005), B, "iron", .016, seg=1)
                S.box(.215, .185, .022, (x, .545, s * 1.088), B, "iron", .008, seg=1)
                rivets([((x + a, .545 + b, s * 1.098), (0, 0, s)) for a in (-.085, .085) for b in (-.070, .070)], .013, B, "steel", .8)
                S.box(.060, .036, .030, (x, .665, s * 1.082), B, "iron", .004, seg=1)
            with S.part(name="leaf spring"):
                for i in range(5):      # the longest on top, short ones under it, bent up at the ends
                    L, t = .60 - .095 * i, .0150
                    up = lambda u: .045 * (u / .60) ** 2 + .764 - i * .0156
                    u = [L * (k / 4 - 1) for k in range(9)]
                    ex([(x + a, up(a)) for a in u] + [(x + a, up(a) - t) for a in reversed(u)], s * .958, s * 1.052, "Z", B, "spring", 1, 0)
                S.box(.105, .125, .108, (x, .727, s * 1.005), B, "iron", .008, seg=1)
            with S.part(name="spring hanger"):
                for a in (-.580, .580):
                    P.sweep([(x + a, .60, s * 1.005), (x + a, .85, s * 1.005)], .0135, B, "steel", 8)
                    S.lathe([(0, 0), (.030, 0), (.030, .030), (.020, .036), (0, .036)], (x + a, .808, s * 1.005), B, "steel", "Y", 10)
                    boxes([span(x + a - .035, x + a + .035, .610, .634, s * (fz + .005), s * 1.045)], B, "black", 0)
                    S.lathe([(0, 0), (.024, 0), (.024, .022), (0, .022)], (x + a, .588, s * 1.005), B, "steel", "Y", 6)
        with S.part(name="bolster spring"):
            for a in (-.10, .10):
                helix((bx + a, .372, s * .845), .066, .270, 4, .0165, B, "spring")
        with S.part(name="bogie bolster"):
            boxes([span(bx - .215, bx + .215, .640, .668, s * .74, s * .92), span(bx - .215, bx + .215, .345, .372, s * .72, s * .925)], B, "black", 0)
            for a in (-.255, .255):
                P.sweep([(bx + a, .33, s * .890), (bx + a, .80, s * .890)], .0145, B, "steel", 8)
        with S.part(name="side bearer"):
            S.lathe([(0, .60), (.075, .60), (.080, .61), (.080, .86), (0, .86)], (bx, .065, s * .62), B, "black", "Y", 20)
    with S.part(name="bogie bolster", longest=2):
        boxes([span(bx - .15, bx + .15, .668, .850, -.90, .90), span(bx - .155, bx + .155, .335, .350, -.90, .90)], B, "black", .008)
        S.lathe([(0, .84), (.21, .84), (.22, .85), (.22, .905), (.12, .915), (.12, 1.148), (0, 1.148)], (bx, 0, 0), B, "black", "Y", 32)
    with S.part(name="bogie transom", longest=2):
        boxes([span(bx + q * .24, bx + q * .262, .60, .857, -.925, .925) for q in (1, -1)] + [span(bx + q * .262, bx + q * .335, a, a + .014, -.925, .925) for q in (1, -1) for a in (.60, .843)] + [span(bx + q * 1.985, bx + q * 2.005, .66, .857, -.925, .925) for q in (1, -1)] + [span(bx + q * .335, bx + q * 2.0, .815, .855, z - .035, z + .035) for q in (1, -1) for z in (-.42, .42)], B, "black", 0)
    # brakes: a hanger, a shoe on each side of every wheel, the beams across
    for q in (1, -1):
        for d in (1, -1):
            x, a0 = bx + q * AX, 0 if d > 0 else PI
            for s in (1, -1):
                arcs = [(-.40 + .58 * i / 7) for i in range(8)]
                with S.part(name="brake block"):
                    ex([(x + d * (WR + .012) * math.cos(a), WR + (WR + .012) * math.sin(a)) for a in arcs] + [(x + d * (WR + .062) * math.cos(a), WR + (WR + .062) * math.sin(a)) for a in reversed(arcs)], s * .712, s * .800, "Z", B, "iron")
                with S.part(name="brake hanger"):
                    boxes([(.020, .40, .034, (x + d * (WR + .078), .655, s * .756)), (.05, .05, .05, (x + d * (WR + .076), .500, s * .756))], B, "black", 0)
            with S.part(name="brake beam", longest=2):
                P.sweep([(x + d * (WR + .078), .455, -.80), (x + d * (WR + .078), .455, .80)], .021, B, "black", 10)
    with S.part(name="brake rod"):
        for d in (1, -1):
            P.sweep([(bx + d * (AX - WR - .078), .445, .02), (bx + d * .30, .425, .02)], .012, B, "steel", 10)
    return B


for n, bx in ((1, BC), (2, -BC)):
    B = bogie(n, bx)
    for i, q in enumerate((1, -1)):
        k = 2 * (n - 1) + i + 1
        x = bx + q * AX
        A = S.node(f"wheelset {k}", (x, WR, 0), parent=B)
        with S.part(name="axle"):
            S.lathe([(0, -.985), (.060, -.985), (.062, -.89), (.092, -.80), (.092, -.64), (.078, -.60), (.078, .60), (.092, .64), (.092, .80), (.062, .89), (.060, .985), (0, .985)], (x, WR, 0), A, "axle_steel", "Z", 12)
        for s in (1, -1):
            for m, L in (("wheel_black", [(.080, .640), (.138, .640), (.150, .712), (.440, .738), (.482, .684), (.482, .812), (.455, .768), (.155, .744), (.138, .800), (.080, .800)]), ("tyre", [(.478, .681), (.572, .681), (.580, .691), (.5570, .716), (.5480, .812), (.478, .815)])):
                with S.part(name="wheel tyre" if m == "tyre" else "wheel disc", longest=.4):
                    S.lathe([(r, s * z) for r, z in L], (x, WR, 0), A, m, "Z", 96 if m == "tyre" else 28)

# ── INSIDE ─────────────────────────────────────────────────────────────────────────────────────────────────────
# the sorting side: counter with a raised lip, three frames of pigeon holes, a cupboard under it
SX0, SX1, CT = -6.90, -.90, FL + .80
with S.part(name="sorting counter", longest=1.6):
    S.box(SX1 - SX0, .034, .605, ((SX0 + SX1) / 2, CT - .017, -.9325), "", "counter_top", .006, seg=1, uv=("grain", 0, 0))
    S.box(SX1 - SX0, .052, .022, ((SX0 + SX1) / 2, CT - .002, -.620), "", "teak", .006, seg=1, uv=("grain", .3, 0))
    boxes([span(SX0, SX1, CT - .115, CT - .034, -.675, -.655)], "", "teak", .003)
with S.part(name="counter leg", longest=1.2):
    boxes([span(x - .03, x + .03, FL, CT - .034, z - .03, z + .03) for x in (SX0 + .035, -4.9, -2.9, -1.56) for z in (-.685,)] + [span(x - .02, x + .02, FL, CT - .034, -ZI + .015, -.72) for x in (SX0 + .035, -4.9, -2.9)] + [span(SX0, -1.56, FL + .10, FL + .135, -.70, -.67)], "", "teak", .004)
for b in range(3):
    x0, x1 = SX0 + 2 * b, SX0 + 2 * b + 2
    y0, dz0, dz1 = CT, -ZI + .002, -.935
    with S.part(name="sorting frame", longest=1.1):
        boxes([span(x0, x0 + .018, y0, y0 + .775, dz0, dz1 + .012), span(x1 - .018, x1, y0, y0 + .775, dz0, dz1 + .012), span(x0, x1, y0 + .760, y0 + .782, dz0, dz1 + .016), span(x0, x1, y0, y0 + .775, dz0, dz0 + .008)], "", "frame_wood", .002)
        boxes([span(x0 + .018, x1 - .018, y0 + .010 + .125 * j, y0 + .017 + .125 * j, dz0 + .008, dz1) for j in range(6)], "", "frame_wood", 0)
        boxes([span(x0 + 2 / 16 * i - .003, x0 + 2 / 16 * i + .003, y0 + .010, y0 + .765, dz0 + .008, dz1 - .002) for i in range(1, 16)], "", "frame_wood", 0)
    with S.part(name="label strip", longest=3):
        boxes([span(x0 + .02, x1 - .02, y0 + .003 + .125 * j, y0 + .024 + .125 * j, dz1 - .001, dz1 + .0025) for j in range(6)], "", "label", 0)
# the cupboard at the counter's end
Q0, Q1 = -1.50, -.90
with S.part(name="cupboard side", longest=.6):
    boxes([span(Q0, Q0 + .018, FL, CT - .034, -ZI + .015, -.672), span(Q1 - .018, Q1, FL, CT - .034, -ZI + .015, -.672)], "", "teak", .002)
with S.part(name="cupboard back", longest=.6):
    boxes([span(Q0, Q1, FL + .05, CT - .034, -ZI + .001, -ZI + .015), span(Q0 + .018, Q1 - .018, FL + .040, FL + .060, -ZI + .015, -.672)], "", "frame_wood", .001)
with S.part(name="cupboard shelf"):
    boxes([span(Q0 + .018, Q1 - .018, FL + .385, FL + .403, -ZI + .015, -.70)], "", "frame_wood", .002)
boxes([span(Q0, Q1, FL, FL + .055, -.690, -.672)], "", "teak", .002)
CD = S.node("cupboard door", (Q1 - .002, FL + .38, -.644))
with S.part(name="cupboard door", longest=.4):
    yy0, yy1 = FL + .060, CT - .120
    boxes([span(Q0 + .003, Q0 + .068, yy0, yy1, -.668, -.648), span(Q1 - .068, Q1 - .003, yy0, yy1, -.668, -.648), span(Q0 + .068, Q1 - .068, yy1 - .065, yy1, -.668, -.648), span(Q0 + .068, Q1 - .068, yy0, yy0 + .065, -.668, -.648)], CD, "teak", .003)
    boxes([span(Q0 + .060, Q1 - .060, yy0 + .060, yy1 - .060, -.664, -.655)], CD, "teak", 0)
with S.part(name="cupboard knob"):
    S.lathe([(0, 0), (.012, 0), (.008, .010), (.017, .020), (.015, .030), (0, .033)], (Q0 + .036, FL + .42, -.649), CD, "brass", "Z", 24)
for y in (FL + .16, FL + .58):
    S.cyl(.006, .060, (Q1 + .003, y, -.642), "", "brass", "Y", 12)
# in it: two ledgers, a tin box, a ball of string, sealing things
for i, (x, y, z, r, m) in enumerate(((-1.33, FL + .060, -.96, 4, "book_green"), (-1.32, FL + .101, -.955, -5, "book_red"))):
    L = S.node(f"ledger {i + 1}", (x, y, z))
    with S.part(name=f"ledger {i + 1}"):
        c, s_ = math.cos(r * RAD), math.sin(r * RAD)
        S.box(.225, .0385, .315, (x, y + .0205, z), L, "paper", .002, rot=[("Y", r)], seg=1)
        for q in (.0015, .0395):
            S.box(.240, .0030, .330, (x, y + q, z), L, m, .001, rot=[("Y", r)], seg=1)
        S.box(.0035, .041, .330, (x - .1185 * c, y + .0205, z + .1185 * s_), L, m, .0015, rot=[("Y", r)], seg=1)
TB = S.node("tin box", (-1.05, FL + .060, -.93))
with S.part(name="tin box"):
    S.box(.215, .120, .270, (-1.05, FL + .121, -.93), TB, "tin", .008, seg=2)
    S.box(.224, .034, .279, (-1.05, FL + .189, -.93), TB, "tin", .007, seg=2)
    P.sweep(P.path([(-1.05, FL + .204, -.965), (-1.05, FL + .228, -.965), (-1.05, FL + .228, -.895), (-1.05, FL + .204, -.895)], .012, 4), .0035, TB, "brass", 8)
    S.box(.030, .040, .006, (-1.05, FL + .172, -.789), TB, "brass", .002, seg=1)
SB = S.node("ball of string", (-1.32, FL + .403, -.93))
with S.part(name="ball of string"):
    Q2.lump((-1.32, FL + .403 + .052, -.93), .055, SB, "string", .05, 3, .94, 2)
    for a, t in ((0, 20), (60, -25), (120, 35)):
        c = (-1.32, FL + .455, -.93)
        P.sweep([(c[0] + .0555 * (math.cos(k * PI / 12) * math.cos(a * RAD)), c[1] + .052 * math.sin(k * PI / 12), c[2] + .0555 * math.cos(k * PI / 12) * math.sin(a * RAD) + .012 * math.sin(k * PI / 6 + t)) for k in range(24)], .0022, SB, "string", 6, closed=True)
for i, (x, z, h) in enumerate(((-1.13, -.98, .20), (-1.03, -.93, .17))):
    N = S.node(f"ink bottle {i + 1}", (x, FL + .403, z))
    with S.part(name=f"ink bottle {i + 1}"):
        S.lathe([(0, 0), (.036, 0), (.040, .006), (.040, h * .60), (.034, h * .70), (.016, h * .78), (.016, h * .90), (0, h * .90)], (x, FL + .403, z), N, "bottle", "Y", 28)
        S.lathe([(0, h * .86), (.018, h * .86), (.018, h), (0, h)], (x, FL + .403, z), N, "cork", "Y", 20)

# the table under the window, its drawer, what lies on it
TX0, TX1, TY = 2.45, 3.75, FL + .755
with S.part(name="table top", longest=.6):
    S.box(TX1 - TX0, .032, .600, ((TX0 + TX1) / 2, TY - .016, -.930), "", "counter_top", .007, seg=2, uv=("grain", 0, .4))
with S.part(name="table leg", longest=1):
    boxes([span(x - .030, x + .030, FL, TY - .032, z - .030, z + .030) for x in (TX0 + .05, TX1 - .05) for z in (-ZI + .045, -.680)] + [span(TX0 + .05, TX1 - .05, TY - .140, TY - .032, -ZI + .024, -ZI + .044), span(TX0 + .080, 2.835, TY - .140, TY - .032, -.672, -.652), span(3.365, TX1 - .080, TY - .140, TY - .032, -.672, -.652)]
          + [span(x - .010, x + .010, TY - .140, TY - .032, -ZI + .05, -.70) for x in (TX0 + .05, TX1 - .05)] + [span(x - .010, x + .010, TY - .150, TY - .032, -ZI + .044, -.655) for x in (2.825, 3.375)] + [span(2.825, 3.375, TY - .150, TY - .140, -ZI + .044, -.655)], "", "teak", .003)
DR = S.node("table drawer", (3.10, TY - .086, -.650))
with S.part(name="table drawer"):
    boxes([span(2.842, 3.358, TY - .137, TY - .036, -.672, -.650)], DR, "teak", .004, 2)
    boxes([span(2.850, 2.860, TY - .130, TY - .060, -1.150, -.672), span(3.340, 3.350, TY - .130, TY - .060, -1.150, -.672), span(2.850, 3.350, TY - .130, TY - .060, -1.160, -1.150), span(2.850, 3.350, TY - .133, TY - .126, -1.160, -.672)], DR, "frame_wood", .001)
    P.sweep(P.path([(3.055, TY - .088, -.652), (3.055, TY - .090, -.622), (3.145, TY - .090, -.622), (3.145, TY - .088, -.652)], .012, 4), .0048, DR, "brass", 10)
    S.lathe([(0, 0), (.009, 0), (.0135, .008), (.012, .040), (.007, .046), (.009, .062), (0, .064)], (2.93, TY - .1105, -.80), DR, "book_red", "X", 16)
    boxes([span(3.06, 3.27, TY - .126, TY - .112, -1.00, -.86)], DR, "paper", .001)
ST = S.node("stool", (3.10, FL, -.30))
with S.part(name="stool legs"):
    for a in (45, 135, 225, 315):
        c, s_ = math.cos(a * RAD), math.sin(a * RAD)
        P.sweep([(3.10 + .205 * c, FL, -.30 + .205 * s_), (3.10 + .090 * c, FL + .415, -.30 + .090 * s_)], [.0165, .0185], ST, "teak", 16)
    for y, k in ((FL + .15, .166), (FL + .26, .134)):
        for a in (45, 135, 225, 315):
            b = a + 90
            P.sweep([(3.10 + k * math.cos(a * RAD), y, -.30 + k * math.sin(a * RAD)), (3.10 + k * math.cos(b * RAD), y, -.30 + k * math.sin(b * RAD))], .0095, ST, "teak", 10)
    S.lathe([(0, .402), (.120, .402), (.125, .408), (.125, .424), (.120, .430), (0, .430)], (3.10, FL, -.30), ST, "teak", "Y", 40)
    S.cyl(.021, .055, (3.10, FL + .450, -.30), ST, "steel", "Y", 24)
SS = S.node("stool seat", (3.10, FL + .475, -.30), parent=ST)
with S.part(name="stool seat", longest=.2):
    S.lathe([(0, .470), (.158, .470), (.170, .476), (.174, .488), (.168, .500), (.150, .5045), (.080, .4975), (0, .496)], (3.10, FL, -.30), SS, "counter_top", "Y", 64)
LT = S.node("letter tray", (3.44, TY, -.95))
with S.part(name="letter tray"):
    boxes([span(3.28, 3.60, TY + .001, TY + .009, -1.17, -.73), span(3.28, 3.288, TY + .009, TY + .075, -1.17, -.73), span(3.592, 3.60, TY + .009, TY + .075, -1.17, -.73), span(3.288, 3.592, TY + .009, TY + .075, -1.17, -1.162), span(3.288, 3.592, TY + .009, TY + .045, -.738, -.73)], LT, "frame_wood", .002)
SP = S.node("date stamp", (2.98, TY, -.98))
with S.part(name="date stamp"):
    S.lathe([(0, 0), (.0165, 0), (.0165, .018), (.010, .024), (.010, .040), (0, .040)], (2.98, TY, -.98), SP, "brass", "Y", 28)
    S.lathe([(0, .036), (.0105, .036), (.012, .046), (.0095, .066), (.0175, .096), (.0185, .108), (.013, .120), (0, .123)], (2.98, TY, -.98), SP, "teak", "Y", 28)
IP = S.node("ink pad", (3.07, TY, -.90))
with S.part(name="ink pad"):
    S.box(.115, .012, .080, (3.07, TY + .0065, -.90), IP, "tin", .003, seg=2, rot=[("Y", 12)])
    S.box(.098, .006, .063, (3.07, TY + .0145, -.90), IP, "slot", .002, seg=1, rot=[("Y", 12)])
MG = S.node("tea mug", (2.62, TY, -.84))
with S.part(name="tea mug"):
    S.lathe([(0, .001), (.036, .001), (.040, .006), (.041, .082), (.0425, .088), (.040, .089), (.0375, .084), (.0365, .062), (0, .061)], (2.62, TY, -.84), MG, "enamel", "Y", 40)
    P.sweep(P.path([(2.580, TY + .070, -.84), (2.548, TY + .070, -.84), (2.548, TY + .026, -.84), (2.581, TY + .022, -.84)], .016, 5), .0048, MG, "enamel", 10)
    S.lathe([(0, .0605), (.0364, .0605), (.0364, .0655), (0, .0655)], (2.62, TY, -.84), MG, "tea", "Y", 28)

# the bags' side: two boards with hooks, ten open bags
with S.part(name="hook board", longest=1.0):
    S.box(5.98, .110, .020, (-3.90, 2.565, ZI - .010), "", "teak", .005, seg=2, uv=("grain", .7, 0))


def bag(i, x):
    """an open canvas bag on two hooks: its back against the wall, its mouth a little open"""
    N = S.node(f"hanging bag {i}", (x, 2.50, ZI - .045))
    seg, rows = 26, []
    fat = .9 + .22 * math.sin(i * 2.3) ** 2
    for k, (y, w, d) in enumerate(((2.488, .190, .062), (2.42, .188, .064), (2.28, .186, .068), (2.10, .188, .080), (1.92, .186, .092), (1.78, .172, .088), (1.725, .140, .060), (1.715, .07, .03))):
        d = d * (1 if k < 3 else fat)
        ring_ = []
        for j in range(seg):
            a = 2 * PI * j / seg
            c, s_ = math.cos(a), math.sin(a)
            zz = ZI - .024 - d * (1 - s_) - .004 * math.sin(3 * a + i + y * 9)
            ring_.append((x + w * math.copysign(abs(c) ** .75, c) * (1 + .02 * math.sin(7 * a + i)), y - (.045 * max(0, -s_) + .012 * math.sin(5 * a + i)) * max(0, 1 - 3 * (2.488 - y)), zz))
        rows.append(ring_)
    inn = [[(x + (p[0] - x) * .965, p[1] + e, ZI - .024 - (ZI - .024 - p[2]) * .93 - .003) for p in rows[q]] for q, e in ((0, .002), (1, 0), (2, 0))]
    low = [[(x + (p[0] - x) * .5, p[1] - .02, p[2]) for p in inn[2]]]
    with S.part(name=f"hanging bag {i}"):
        P.shell([*reversed(rows), *inn, *low], N, "canvas")["soft"] = True


BAGS = [-6.56 + .59 * i for i in range(10)]
for i, x in enumerate(BAGS):
    bag(i + 1, x)
    with S.part(name="bag hook"):
        for q in (-.135, .135):
            P.sweep(P.path([(x + q, 2.545, ZI - .018), (x + q, 2.540, ZI - .060), (x + q, 2.475, ZI - .064)][:2] + [(x + q, 2.470, ZI - .055), (x + q, 2.462, ZI - .085), (x + q, 2.490, ZI - .100)], .012, 2), .0045, "", "brass", 4)
            S.box(.024, .034, .003, (x + q, 2.545, ZI - .0212), "", "brass", 0)


# the sacks: the profile of gpo_mailbag.js at its real size, filled, the neck gathered and tied, the end of the cloth turned in
TIED = [(.02, 0), (.17, .006), (.212, .05), (.216, .15), (.207, .29), (.168, .375), (.105, .425), (.045, .448), (.0262, .468), (.0245, .52), (.0262, .572), (.044, .604), (.062, .636)]


def smooth(u):
    x = min(len(TIED) - 1.0001, max(0, u * (len(TIED) - 1)))
    i, f = int(x), x - int(x)
    g = lambda k: TIED[max(0, min(len(TIED) - 1, k))]
    return [.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3) for a, b, d, e in zip(g(i - 1), g(i), g(i + 1), g(i + 2))]


def sack(i, at, turn, k=1.12):
    N = S.node(f"mail sack {i}", at)
    seg, seed = 32, i * 1.7
    us = [0, .05, .09, .14, .20, .27, .34, .40, .46, .52, .58, .64, .70, .77, .87, 1]

    def pt(u, a, inn=1.0, dy=0.0):
        r, y = smooth(u)
        up = max(0, u * 12 - 5.2)
        full, g = max(0, 1 - max(0, u * 12 - 4.6) / 1.6), min(1, up / 2)
        lump = 1 + full * (.050 * math.sin(a * 4 + y * 19 + seed) * math.sin(y * 13 + a * 3 + seed) + .02 * math.sin(a * 9 + y * 27))
        pleat = 1 + g * (.075 * math.sin(a * 9) + .03 * math.sin(a * 14 + seed))
        sag = 1 + .06 * max(0, .3 - y) / .3 * math.cos(a - seed)
        deep = .81 + .19 * g
        q = r * lump * pleat * sag * k * inn
        tip = .05 * max(0, y - .45) * math.sin(seed * 2)
        ca, sa = math.cos(a), math.sin(a) * deep
        t = turn * RAD
        x, z = ca * q + tip, sa * q
        return (at[0] + x * math.cos(t) + z * math.sin(t), at[1] + k * y + dy + (.006 * math.sin(a * 7 + 1) * (u - .9) * 10 if u > .9 else 0), at[2] - x * math.sin(t) + z * math.cos(t))
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rows = [(u, 1.0, 0.0) for u in us] + [(1, .80, -.004), (.93, .30, 0)]
    R = [[bm.verts.new(pt(u, 2 * PI * j / seg, q, dy)) for j in range(seg)] for u, q, dy in rows]
    top = max(j for j, u in enumerate(us) if u <= .70)
    for r in range(len(R) - 1):
        for j in range(seg):
            f = bm.faces.new([R[r][j], R[r][(j + 1) % seg], R[r + 1][(j + 1) % seg], R[r + 1][j]])
            v = [min(1, rows[q][0] / .70) if r < len(us) - 1 else .98 for q in (r, r + 1)]
            for lp, (a, b) in zip(f.loops, ((j, v[0]), (j + 1, v[0]), (j + 1, v[1]), (j, v[1]))):
                lp[lay].uv = (1 - a / seg, b)
    for r in (0, -1):
        f = bm.faces.new(R[r])
        for lp in f.loops:
            lp[lay].uv = (.05, .02 if r == 0 else .98)
    with S.part(name=f"sack cloth {i}"):
        S._add(S._from_bm(bm), N, "sack", uv="strip")["soft"] = True
    with S.part(name=f"sack cord {i}"):
        for q, (u, d) in enumerate(((.655, .0025), (.690, .0025))):
            P.sweep([pt(u + .006 * math.sin(2 * PI * j / 18 + q), 2 * PI * j / 18, 1.10) for j in range(18)], .0045, N, "string", 5, closed=True)["soft"] = True
        a = 1.45 + .3 * math.sin(seed)
        p0, p1 = pt(.67, a, 1.16), pt(.52, a, 1.03)
        p2 = pt(.45, a, 1.03)
        P.sweep([p0, [(b + c) / 2 for b, c in zip(p0, p1)], p1], .0034, N, "string", 6)
    if True:      # a lead label tag on the cord's end
        from mathutils import Vector
        v0, v1 = Vector(p1), Vector(p2)
        d = (v1 - v0).normalized()
        nrm = Vector((math.sin(a) * math.sin(turn * RAD) + math.cos(a) * math.cos(turn * RAD), .55, -math.cos(a) * math.sin(turn * RAD) + math.sin(a) * math.cos(turn * RAD)))
        nrm = (nrm - d * nrm.dot(d)).normalized()
        w = d.cross(nrm)
        with S.part(name=f"sack label {i}"):
            bm = bmesh.new()
            for h in (.004, .0065):
                [bm.verts.new(v0 + d * b + w * c + nrm * h) for b, c in ((0, -.012), (.012, -.021), (.062, -.021), (.062, .021), (.012, .021), (0, .012))]
            bm.verts.ensure_lookup_table()
            V = list(bm.verts)
            bm.faces.new(V[:6][::-1])
            bm.faces.new(V[6:])
            for j in range(6):
                bm.faces.new([V[j], V[(j + 1) % 6], V[6 + (j + 1) % 6], V[6 + j]])
            S._add(S._from_bm(bm), N, "label")


SACKS = [(2.12, .86, 10), (2.62, .90, 75), (3.12, .84, 200), (2.14, .42, 130), (2.64, .44, 300), (3.14, .40, 20), (2.36, -.02, 95), (2.72, -.0, 250), (.86, -.22, 40), (1.36, -.30, 165), (4.45, .92, 290), (4.92, .90, 60)]
for i, (x, z, t) in enumerate(SACKS):
    sack(i + 1, (x, FL, z), t)
# parcels tied with string
for i, (x, y, z, w, h, d, r) in enumerate(((3.72, FL, .86, .42, .30, .34, 6), (3.70, FL + .30, .87, .30, .20, .26, -9), (3.70, FL, .42, .36, .22, .28, 14), (.36, FL, -.62, .34, .24, .28, 8))):
    if i == 3:
        x, z = 4.62, .34
    N = S.node(f"parcel {i + 1}", (x, y, z))
    with S.part(name=f"parcel {i + 1}"):
        S.box(w, h, d, (x, y + h / 2, z), N, "kraft", .006, seg=2, rot=[("Y", r)])
        for a, b in ((w + .006, .005), (.005, d + .006)):
            S.box(a, h + .006, b, (x, y + h / 2 + .0005, z), N, "string", .002, seg=1, rot=[("Y", r)])
        S.box(.095, .0025, .062, (x + (w * .26) * math.cos(r * RAD) - .0, y + h + .001, z + d * .26), N, "label", 0, rot=[("Y", r)], seg=1)

# the heater: two steam pipes behind a slatted guard, a wheel valve
with S.part(name="heater pipe"):
    for y in (FL + .12, FL + .25):
        P.sweep([(4.20, y, -1.165), (5.62, y, -1.165)], .034, "", "pipe", 16)
    P.sweep(P.path([(5.62, FL + .12, -1.165), (5.70, FL + .12, -1.165), (5.70, FL + .25, -1.165), (5.62, FL + .25, -1.165)], .06, 6), .034, "", "pipe", 16)
    P.sweep(P.path([(4.22, FL + .25, -1.165), (4.10, FL + .25, -1.165), (4.10, FL - .01, -1.165)], .05, 6), .024, "", "pipe", 16)
    P.sweep(P.path([(4.22, FL + .12, -1.165), (4.17, FL + .12, -1.165), (4.17, FL - .01, -1.165)], .03, 6), .020, "", "pipe", 16)
with S.part(name="heater guard", longest=.8):
    boxes([span(4.28, 5.78, FL + .355, FL + .372, -1.232, -1.075), span(4.28, 4.30, FL, FL + .355, -1.232, -1.080), span(5.76, 5.78, FL, FL + .355, -1.232, -1.080), span(4.30, 5.76, FL + .030, FL + .052, -1.094, -1.080), span(4.30, 5.76, FL + .322, FL + .344, -1.094, -1.080)], "", "guard_green", .003)
    boxes([span(4.345 + .0445 * i, 4.367 + .0445 * i, FL + .045, FL + .330, -1.090, -1.083) for i in range(32)], "", "guard_green", 0)
VH = (4.10, FL + .47, -1.165)
with S.part(name="heater valve"):
    P.sweep([(4.10, FL + .20, -1.165), (4.10, FL + .34, -1.165)], .024, "", "pipe", 16)
    S.lathe([(0, .29), (.034, .29), (.040, .31), (.040, .36), (.026, .385), (.018, .400), (.010, .405), (.010, .465), (0, .465)], (4.10, FL, -1.165), "", "brass", "Y", 32)
HV = S.node("heater wheel", VH)
with S.part(name="heater wheel"):
    P.sweep([(VH[0] + .058 * math.cos(2 * PI * i / 36), VH[1], VH[2] + .058 * math.sin(2 * PI * i / 36)) for i in range(36)], .0075, HV, "red_paint", 8, closed=True)
    for a in (0, 90, 180, 270):
        P.sweep([(VH[0] + .010 * math.cos(a * RAD), VH[1] - .004, VH[2] + .010 * math.sin(a * RAD)), (VH[0] + .057 * math.cos(a * RAD), VH[1], VH[2] + .057 * math.sin(a * RAD))], .0055, HV, "red_paint", 6)
    S.lathe([(0, -.012), (.014, -.012), (.016, .002), (.010, .012), (0, .014)], VH, HV, "brass", "Y", 20)

# the emergency brake: a pipe up the wall, a valve, a red handle to pull down, the gauge over it
BX, BY, BZ = 6.46, FL + 1.18, 1.165
with S.part(name="brake pipe"):
    P.sweep(P.path([(BX, FL - .01, BZ), (BX, BY - .05, BZ)], .02), .021, "", "pipe", 16)
    P.sweep(P.path([(BX, BY + .05, BZ), (BX, BY + .30, BZ)], .02), .008, "", "copper", 12)
    boxes([span(BX - .045, BX + .045, y - .014, y + .014, 1.186, ZI) for y in (FL + .35, FL + .85)], "", "iron", .003)
with S.part(name="brake valve"):
    S.lathe([(0, -.075), (.030, -.075), (.032, -.050), (.043, -.040), (.045, .030), (.030, .046), (.022, .062), (0, .062)], (BX, BY, BZ), "", "brass", "Y", 36)
    S.lathe([(0, 0), (.030, 0), (.030, .030), (.018, .034), (.012, .050), (0, .050)], (BX, BY, BZ - .034), "", "brass", "Z", 32, rot=[("Y", 180)])
BH = S.node("emergency brake handle", (BX, BY, BZ - .092))
with S.part(name="emergency brake handle"):
    S.lathe([(0, -.012), (.026, -.012), (.028, -.006), (.028, .008), (.024, .012), (0, .012)], (BX, BY, BZ - .096), BH, "red_paint", "Z", 32)
    P.sweep([(BX - .012, BY, BZ - .096), (BX - .12, BY + .004, BZ - .096), (BX - .20, BY + .003, BZ - .098), (BX - .29, BY - .002, BZ - .100)], [.0105, .0095, .0125, .0135], BH, "red_paint", 18)
    S.lathe([(0, -.016), (.010, -.013), (.016, 0), (.010, .013), (0, .016)], (BX - .292, BY - .002, BZ - .100), BH, "red_paint", "X", 20)
with S.part(name="vacuum gauge"):
    S.lathe([(0, 0), (.080, 0), (.082, .004), (.082, .036), (.076, .044), (.069, .044), (.067, .034), (0, .034)], (BX, BY + .37, ZI - .012), "", "brass", "Z", 64, rot=[("Y", 180)])
    boxes([span(BX - .10, BX + .10, BY + .27, BY + .47, ZI - .013, ZI)], "", "teak", .004)

# the lamp switch, five roof lamps, a fire extinguisher, a sack barrow
SWX, SWY = 5.14, 2.52
with S.part(name="switch box"):
    S.box(.085, .125, .034, (SWX, SWY, ZI - .017), "", "bakelite", .008, seg=3)
    P.sweep([(SWX, SWY + .06, ZI - .012), (SWX, 3.20, ZI - .012)], .0095, "", "pipe", 12)
SW = S.node("light switch", (SWX, SWY, ZI - .036))
with S.part(name="light switch"):
    S.lathe([(0, 0), (.021, 0), (.021, .007), (.016, .012), (0, .012)], (SWX, SWY, ZI - .034), SW, "bakelite", "Z", 32, rot=[("Y", 180)])
    S.box(.010, .038, .015, (SWX, SWY, ZI - .052), SW, "bakelite", .003, seg=2)
for i, x in enumerate((-6.55, -4.65, -2.75, 1.05, 4.85)):
    y = EAVE - .02 + .478
    with S.part(name=f"roof lamp {i + 1}"):
        S.lathe([(0, .004), (.105, .004), (.110, -.004), (.110, -.024), (.098, -.030), (0, -.030)], (x, y, 0), "", "brass", "Y", 32)
        S.lathe([(0, -.026), (.092, -.026), (.099, -.038), (.099, -.052), (.093, -.072), (.080, -.088), (.060, -.100), (.034, -.107), (0, -.110)], (x, y, 0), "", "opal", "Y", 36)["soft"] = True
FE = S.node("fire extinguisher", (6.32, FL, -1.13))
with S.part(name="fire extinguisher"):
    S.lathe([(0, .006), (.072, .006), (.080, 0), (.084, .010), (.084, .030), (.080, .036), (.080, .430), (.072, .470), (.040, .500), (.030, .505), (0, .505)], (6.32, FL, -1.13), FE, "red_paint", "Y", 40)
    S.lathe([(0, .50), (.034, .50), (.036, .505), (.036, .545), (.020, .552), (.012, .575), (.022, .582), (.022, .594), (0, .597)], (6.32, FL, -1.13), FE, "brass", "Y", 24)
    P.sweep(P.path([(6.350, FL + .525, -1.13), (6.425, FL + .520, -1.12), (6.425, FL + .24, -1.11), (6.408, FL + .15, -1.11)], .04, 6), .0095, FE, "rubber", 12)
    S.lathe([(0, 0), (.0095, 0), (.0125, .030), (0, .032)], (6.407, FL + .125, -1.11), FE, "brass", "Y", 16)
    S.box(.085, .110, .003, (6.32, FL + .300, -1.0495), FE, "label", .001, seg=1)
SBW = S.node("sack barrow", (6.95, FL, -1.02))
with S.part(name="barrow frame"):
    lean = lambda y: -.985 - .165 * y / 1.15
    for q in (-.165, .165):
        P.sweep(P.path([(6.95 + q, FL + .045, lean(.045)), (6.95 + q, FL + .98, lean(.98)), (6.95 + q, FL + 1.13, lean(1.13) + .10)], .06, 6), .0155, SBW, "barrow_paint", 14)
    for y in (.13, .42, .70, .93):
        P.sweep([(6.785, FL + y, lean(y)), (7.115, FL + y, lean(y))], .0105, SBW, "barrow_paint", 10)
    P.sweep([(6.95, FL + .13, lean(.13)), (6.95, FL + .93, lean(.93))], .009, SBW, "barrow_paint", 10)
    S.box(.36, .010, .215, (6.95, FL + .010, -.862), SBW, "barrow_paint", .003, seg=1)
    boxes([span(6.95 + q - .012, 6.95 + q + .012, FL + .005, FL + .16, -.995, -.955) for q in (-.165, .165)], SBW, "barrow_paint", .003)
    P.sweep([(6.735, FL + .095, -1.075), (7.165, FL + .095, -1.075)], .0105, SBW, "steel", 12)
    for q in (-.165, .165):
        P.sweep([(6.95 + q, FL + .095, -1.075), (6.95 + q, FL + .16, lean(.16))], .010, SBW, "barrow_paint", 10)
        P.sweep([(6.95 + q, FL + 1.12, lean(1.13) + .092), (6.95 + q, FL + 1.133, lean(1.13) + .185)], .020, SBW, "rubber", 14)
with S.part(name="barrow roll"):
    for q in (-.200, .200):
        S.lathe([(0, -.016), (.030, -.016), (.034, -.010), (.070, -.008), (.073, -.017), (.090, -.015), (.095, -.006), (.095, .006), (.090, .015), (.073, .017), (.070, .008), (.034, .010), (.030, .016), (0, .016)], (6.95 + q, FL + .095, -1.075), SBW, "rubber", "X", 32)

P.bounds()
S.write(OUT / "mail_van_mesh.js", longest=1.0, reach=.16, rays=12)
