"""coffee_mill.py: a double-wheel cast-iron counter coffee mill, metres, the clerk's side to +Z. Output coffee_mill_mesh.js; the module is lib/en/props/coffee_mill.js.
The shaft runs along X with a spoked flywheel at each end; the drum sits on a waisted pedestal over a cast foot with a wooden drawer; a brass hopper with a hinged lid stands on the drum."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
import shapes as S

OUT = Path(sys.argv[-1])
S.reset()

# a bean is round all over: shapes.py marks every bend over 40 degrees as a crease, which cuts a small ellipsoid into a faceted stone. For parts with uv "round" the limit is lifted.
_finish = S._finish


def finish(ob, uv, longest):
    if uv != "round":
        return _finish(ob, uv, longest)

    class Soft:
        log, pi = math.log, math.pi
        radians = staticmethod(lambda d: math.radians(88 if d == 40 else d))
    S.math = Soft
    try:
        return _finish(ob, "box", longest)
    finally:
        S.math = math


S._finish = finish
RAD = math.pi / 180
rng = np.random.default_rng(7)

AY, WR, WX = .37, .24, .15   # the shaft's height, the wheels' radius, the wheels' planes
RED, GILT = "red", "gilt"


def loft(levels, node="", mat=RED, k=6, caps=True):
    """rounded rectangles stacked: levels [(y, half x, half z, corner radius)] -> one closed casting"""
    bm = bmesh.new()
    rings = []
    for y, a, b, r in levels:
        r = min(r, a - 1e-4, b - 1e-4)
        ring = []
        for cx, cz, a0 in ((a - r, b - r, 0), (-(a - r), b - r, 90), (-(a - r), -(b - r), 180), (a - r, -(b - r), 270)):
            for i in range(k + 1):
                t = (a0 + 90 * i / k) * RAD
                ring.append(bm.verts.new((cx + r * math.cos(t), y, cz + r * math.sin(t))))
        rings.append(ring)
    n = len(rings[0])
    for p, q in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new([p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]])
    if caps:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    return S._add(S._from_bm(bm), node, mat, angle=50)


def cut(ob, lo, hi):
    """a pocket cut out of a casting"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=[h - l for l, h in zip(lo, hi)], verts=bm.verts)
    bmesh.ops.translate(bm, vec=[(h + l) / 2 for l, h in zip(lo, hi)], verts=bm.verts)
    c = bpy.data.objects.new("cut", S._from_bm(bm))
    bpy.context.scene.collection.objects.link(c)
    m = ob.modifiers.new("cut", "BOOLEAN")
    m.object, m.operation, m.solver = c, "DIFFERENCE", "MANIFOLD"
    c.hide_viewport = False
    c.location = (0, 0, 0)


def ring(profile, at, node="", mat=RED, axis="X", seg=56, flip=1):
    """a closed section [(radius, along the axis)] turned round the axis: rims, bores, shells"""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), h * flip, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)] for r, h in profile]
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new([a[i], b[i], b[j], a[j]])
    turn = {"X": [("Z", -90)], "Y": [], "Z": [("X", 90)]}[axis]
    return S._add(S._from_bm(bm), node, mat, at=at, rot=turn)


def turned(profile, at, node="", mat=RED, axis="Y", seg=40, flip=1):
    return S.lathe([(r, h * flip) for r, h in profile], at, node, mat, axis, max(12, round(seg * .6)))


def stripe(pts, node="", r=.0011, closed=False, res=1):
    """a gilt line lying on the paint (half sunk into it): a three-sided bead, rubbed thin here and there"""
    P = [Vector(p) for p in pts]
    if res > 1:   # few points given: a smooth curve through them
        Q = [P[0], *P, P[-1]]
        P = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]) for t in (j / res for j in range(res))] + [P[-1]]
    n = len(P)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(P):
        d = (P[(i + 1) % n if closed else min(n - 1, i + 1)] - P[(i - 1) % n if closed else max(0, i - 1)]).normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        k = r * float(rng.uniform(.72, 1.08)) * (1 if closed or 0 < i < n - 1 else .35)
        rings.append([bm.verts.new(p + (u * math.cos(t) + v * math.sin(t)) * k) for t in (.5, 2.59, 4.69)])
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        twist = min(range(3), key=lambda o: sum((a[j].co - b[(j + o) % 3].co).length for j in range(3)))
        for j in range(3):
            bm.faces.new([a[j], a[(j + 1) % 3], b[(j + 1 + twist) % 3], b[(j + twist) % 3]])
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    return S._add(S._from_bm(bm), node, GILT, angle=60)


def arc(x, rad, a0, a1, n):
    return [(x, AY + rad * math.cos(a), rad * math.sin(a)) for a in np.linspace(a0, a1, n)]


def spoke(x, th, node, sx):
    """one curved, tapering spoke of oval section in the wheel's plane"""
    n, m = 13, 10
    us = np.linspace(0, 1, n)

    def at(u):
        rad = .040 + (.222 - .040) * u   # both ends sunk in metal: the cap at the rim lies slanted, so it must end well inside it
        a = th + .42 * math.sin(math.pi * u) + .10 * u
        return np.array([rad * math.cos(a), rad * math.sin(a)])
    bm = bmesh.new()
    rings, face = [], []
    for u in us:
        p = at(u)
        d = at(min(1, u + .01)) - at(max(0, u - .01))
        d /= np.linalg.norm(d)
        side = np.array([-d[1], d[0]])
        w = .0085 + .0085 * (1 - u) ** 2 + .0060 * max(0, (u - .8) / .2) ** 2   # half width: broad at the hub, a flare into the rim
        t = .0105 - .0040 * u + .0015 * max(0, (u - .85) / .15)
        ring = []
        for i in range(m):
            a = 2 * math.pi * i / m
            c, s = math.cos(a), math.sin(a)
            q = p + side * w * math.copysign(abs(c) ** .8, c)
            ring.append(bm.verts.new((x + t * math.copysign(abs(s) ** .8, s), AY + q[0], q[1])))
        rings.append(ring)
        face.append((x + sx * (t + .0002), AY + p[0], p[1]))
    for a, b in zip(rings, rings[1:]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    S._add(S._from_bm(bm), node, RED, angle=60)
    stripe(face[2:-2:2], node, .0012)


def beans(spots, node, mat, size=(.0084, .0052, .0060)):
    """coffee beans: half-round with the crease along the top, many in one mesh"""
    bm = bmesh.new()
    nu, nv = 8, 4
    for p, yaw, tip, k in spots:
        M = Matrix.Translation(Vector(p)) @ Matrix.Rotation(yaw, 4, "Y") @ Matrix.Rotation(tip, 4, "X")
        rows = []
        for j in range(1, nv):
            v = math.pi * j / nv
            row = []
            for i in range(nu):
                u = 2 * math.pi * i / nu
                c = Vector((math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)))
                q = Vector((c.x * size[0], c.y * size[1], c.z * size[2])) * k
                if c.y > .3 and abs(c.z) < .2:
                    q.y *= .45
                row.append(bm.verts.new(M @ q))
            rows.append(row)
        top, bot = bm.verts.new(M @ Vector((0, size[1] * k * .55, 0))), bm.verts.new(M @ Vector((0, -size[1] * k, 0)))
        for i in range(nu):
            j = (i + 1) % nu
            bm.faces.new([top, rows[0][j], rows[0][i]])
            bm.faces.new([bot, rows[-1][i], rows[-1][j]])
            for a, b in zip(rows, rows[1:]):
                bm.faces.new([a[i], a[j], b[j], b[i]])
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return S._add(me, node, mat, uv="round")


# ── the two flywheels on their shaft ──
W = S.node("mill wheels", (0, AY, 0))
RIM = [(.2090, 0), (.2105, -.0090), (.2150, -.0125), (.2200, -.0110), (.2240, -.0092), (.2285, -.0140), (.2340, -.0165), (.2385, -.0125), (.2405, 0), (.2385, .0125), (.2340, .0165), (.2285, .0140), (.2240, .0092), (.2200, .0110), (.2150, .0125), (.2105, .0090)]
for sx in (-1, 1):
    x = sx * WX
    with S.part(longest=.1):
        ring(RIM, (x, AY, 0), W, RED, seg=68)
    # gilt lines on the rim, rubbed through here and there
    for rad, h, gaps in ((.2172, .0126, (.4, 2.9, 5.1)), (.2338, .0166, (1.3, 3.8))):
        e = [*gaps, gaps[0] + 2 * math.pi]
        for a0, a1 in zip(e, e[1:]):
            stripe(arc(x + sx * h, rad, a0 + .045, a1 - .045, max(7, int((a1 - a0) * 7.5))), W, .0012)
    stripe(arc(x - sx * .0126, .2172, 0, 2 * math.pi * 43 / 44, 44), W, .0012, closed=True)
    for i in range(6):
        spoke(x, i * math.pi / 3 + .2, W, sx)
    turned([(0, -.022), (.034, -.022), (.040, -.018), (.048, -.0135), (.0575, -.0124), (.060, -.0085), (.060, .0085), (.0575, .0124), (.050, .0126), (.047, .0165), (.040, .0150), (.032, .020), (.030, .026), (.022, .028), (0, .028)], (x, AY, 0), W, RED, "X", 40, flip=sx)
    stripe(arc(x + sx * .0128, .0525, 0, 2 * math.pi * 23 / 24, 24), W, .0011, closed=True)
    turned([(0, .027), (.019, .027), (.020, .030), (.016, .032), (0, .032)], (x, AY, 0), W, "brass", "X", 24, flip=sx)
    S.cyl(.0125, .011, (x + sx * .0365, AY, 0), W, "brass", "X", 6, .0012)
    turned([(0, .040), (.0075, .041), (.0070, .045), (.0040, .048), (0, .049)], (x, AY, 0), W, "brass", "X", 16, flip=sx)
    for i in range(3):
        a = i * 2 * math.pi / 3 + .5
        S.screw((x + sx * .0245, AY + .030 * math.cos(a), .030 * math.sin(a)), .0046, W, "steel", "X" if sx > 0 else "-X", turn=30 + 50 * i)
S.cyl(.014, 2 * WX, (0, AY, 0), W, "steel", "X", 16, .001)

# the wooden crank handle on the right wheel's rim
a = 38 * RAD
hy, hz = AY + .2245 * math.cos(a), .2245 * math.sin(a)
with S.part(name="crank handle"):
    turned([(0, .012), (.0135, .012), (.0145, .017), (.0085, .020), (.0070, .026), (0, .026)], (WX, hy, hz), W, "brass", "X", 20)
    S.cyl(.0055, .100, (WX + .070, hy, hz), W, "steel", "X", 12, .0008)
    turned([(0, .026), (.0125, .026), (.0135, .029), (.0125, .034), (0, .034)], (WX, hy, hz), W, "brass", "X", 24)
    turned([(0, .034), (.0115, .034), (.0125, .040), (.0165, .058), (.0180, .072), (.0165, .088), (.0130, .100), (.0135, .106), (0, .106)], (WX, hy, hz), W, "oak", "X", 28)
    turned([(0, .106), (.0122, .106), (.0130, .109), (.0090, .114), (.0050, .115), (.0048, .119), (0, .120)], (WX, hy, hz), W, "brass", "X", 24)

# ── the drum (grinding chamber) ──
with S.part(name="drum", longest=.12):
    turned([(0, -.098), (.040, -.098), (.048, -.0935), (.066, -.0880), (.074, -.0840), (.0855, -.0815), (.0880, -.0740), (.0855, -.0670), (.0790, -.0640), (.0790, -.0140), (.0830, -.0110), (.0830, .0110), (.0790, .0140), (.0790, .0640), (.0855, .0670), (.0880, .0740), (.0855, .0815), (.074, .0840), (.066, .0880), (.048, .0935), (.040, .098), (0, .098)], (0, AY, 0), "", RED, "X", 48)
for sx in (-1, 1):
    stripe(arc(sx * .0915, .058, 0, 2 * math.pi * 39 / 40, 40), "", .0012, closed=True)
    stripe(arc(sx * .0645, .0795, 0, 2 * math.pi * 39 / 40, 40), "", .0010, closed=True)
    with S.part(name="drum bolts"):
        for i in range(6):
            a = i * math.pi / 3 + .55
            S.cyl(.0062, .006, (sx * .0885, AY + .0700 * math.cos(a), .0700 * math.sin(a)), "", "steel", "X", 6, 0)
    with S.part(name="bearings"):
        ring([(.0172, .094), (.0300, .094), (.0330, .099), (.0262, .105), (.0250, .118), (.0300, .121), (.0290, .126), (.0172, .126)], (0, AY, 0), "", RED, seg=22, flip=sx)
        S.screw((sx * .1105, AY + .0252, 0), .0042, "", "steel", "Y", turn=15)
# the seam flange round the drum's two halves, with its screws
with S.part(name="drum bolts"):
    for i in range(10):
        a = i * math.pi / 5 + .3
        if abs(math.sin(a)) < .97 or math.sin(a) < 0:
            S.cyl(.0042, .006, (0, AY + .0835 * math.cos(a), .0835 * math.sin(a)), "", "steel", "Y" if abs(math.cos(a)) > .7 else "Z", 6, 0)

# the grind adjuster on the drum's front: a boss and a lobed hand wheel
with S.part(name="adjuster boss"):
    turned([(0, .072), (.031, .072), (.033, .080), (.026, .086), (.020, .088), (.018, .096), (0, .096)], (0, AY, 0), "", RED, "Z", 32)
    stripe([(.0265 * math.cos(a), AY + .0265 * math.sin(a), .0862) for a in np.linspace(0, 2 * math.pi * 31 / 32, 32)], "", .0010, closed=True)
G = S.node("grind screw", (0, AY, .105))
S.cyl(.007, .014, (0, AY, .1005), G, "steel", "Z", 16, .001)
S.plate([((.0245 + .0055 * math.cos(6 * t)) * math.cos(t), (.0245 + .0055 * math.cos(6 * t)) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 72, endpoint=False)], [], .010, (0, AY, .1032), G, "brass", .0025)
turned([(0, .112), (.0125, .112), (.0135, .116), (.009, .121), (0, .123)], (0, AY, 0), G, "brass", "Z", 24)
S.screw((0, AY, .1232), .0062, G, "steel", "Z", turn=55)

# ── the pedestal: a waisted casting from the foot up to the drum ──
PED = [(.124, .094, .100, .032), (.133, .086, .092, .034), (.142, .074, .080, .034), (.162, .054, .064, .030), (.195, .040, .051, .026), (.235, .037, .047, .022), (.266, .046, .052, .024), (.290, .062, .062, .028), (.303, .074, .072, .030), (.316, .070, .070, .030)]
with S.part(name="pedestal", longest=.07):
    loft(PED)
    for sx in (-1, 1):   # the flowing ribs down both flanks
        for sz in (-1, 1):
            S.tube([(sx * (a - r * .34), y, sz * (b - r * .34)) for y, a, b, r in [(.117, .094, .100, .032), *PED[1:]]], [.0062, .0064, .0058, .0050, .0042, .0042, .0046, .0056, .0046, .0014], "", RED, seg=6, res=3)
for sx in (-1, 1):
    stripe([(sx * max(.006, a - r), y, b + .0004) for y, a, b, r in PED[2:8]], "", .0010, res=4)
with S.part(name="medallion"):
    turned([(0, .040), (.024, .040), (.026, .048), (.022, .052), (.018, .0525), (0, .054)], (0, .222, 0), "", RED, "Z", 32)
    stripe([(.0225 * math.cos(t), .222 + .0225 * math.sin(t), .0522) for t in np.linspace(0, 2 * math.pi * 31 / 32, 32)], "", .0013, closed=True)
    for i in range(8):
        t = i * math.pi / 4
        S.tube([(.0045 * math.cos(t), .222 + .0045 * math.sin(t), .0538), (.0105 * math.cos(t), .222 + .0105 * math.sin(t), .0558), (.0170 * math.cos(t), .222 + .0170 * math.sin(t), .0532)], [.0012, .0038, .0006], "", GILT, seg=6, res=4)
    turned([(0, .053), (.0058, .0535), (.0042, .058), (0, .059)], (0, .222, 0), "", GILT, "Z", 16)
with S.part(name="hopper collar"):
    turned([(0, .436), (.047, .436), (.052, .447), (.046, .452), (.040, .454), (.037, .462), (.040, .466), (.036, .470), (0, .470)], (0, 0, 0), "", RED, "Y", 40)
    for i in range(4):
        t = i * math.pi / 2 + math.pi / 4
        S.cyl(.0055, .007, (.043 * math.cos(t), .4555, .043 * math.sin(t)), "", "steel", "Y", 6, .0009)

# ── the foot: a moulded casting on four buttons, with the drawer's pocket ──
FOOT = [(.012, .128, .132, .034), (.018, .135, .139, .038), (.025, .131, .135, .034), (.0285, .119, .123, .022), (.0305, .118, .122, .020), (.1020, .118, .122, .020), (.1045, .123, .127, .026), (.1085, .129, .133, .034), (.1150, .128, .132, .034), (.1190, .118, .122, .030), (.1240, .112, .116, .032), (.1290, .100, .104, .032)]
with S.part(name="foot", longest=.10):
    ob = loft(FOOT, k=7)
    cut(ob, (-.089, .034, -.092), (.089, .097, .20))
with S.part(name="foot buttons"):
    for sx in (-1, 1):
        for sz in (-1, 1):
            turned([(0, 0), (.017, 0), (.023, .004), (.024, .009), (.018, .014), (0, .016)], (sx * .108, 0, sz * .112), "", RED, "Y", 28)
# gilt panels on the foot's flanks and back, a line each side of the drawer
for sx in (-1, 1):
    x = sx * .1183
    stripe([(x, .044, -.084), (x, .044, .084)], "", .0011)
    stripe([(x, .090, -.084), (x, .090, .084)], "", .0011)
    for z in (-.090, .090):
        stripe([(x, .050, z), (x, .084, z)], "", .0011)
    for z, s in ((-.084, -1), (.084, 1)):
        stripe([(x, .044, z), (x, .0465, z + s * .0035), (x, .050, z + s * .006)], "", .0011, res=4)
        stripe([(x, .090, z), (x, .0875, z + s * .0035), (x, .084, z + s * .006)], "", .0011, res=4)
    stripe([(sx * .1035, .037, .1224), (sx * .1035, .096, .1224)], "", .0011)
for y in (.044, .090):
    stripe([(-.090, y, -.1223), (.090, y, -.1223)], "", .0011)
for x in (-.096, .096):
    stripe([(x, .050, -.1223), (x, .084, -.1223)], "", .0011)
with S.part(name="foot bolts"):
    for sx in (-1, 1):
        for sz in (-1, 1):
            turned([(0, .127), (.0085, .127), (.0085, .131), (.005, .135), (0, .136)], (sx * .066, 0, sz * .075), "", "steel", "Y", 12)

# ── the drawer ──
D = S.node("mill drawer", (0, .065, .122), alone=True)
with S.part(name="drawer front"):
    S.box(.192, .0705, .012, (0, .06625, .1283), D, "walnut", .0045, uv=("grain", .3, .7, None))
with S.part(name="drawer lines"):
    for y in (.037, .0955):
        S.tube([(-.082, y, .1345), (.082, y, .1345)], .0010, D, GILT, seg=4, res=1)
    for x in (-.084, .084):
        S.tube([(x, .040, .1345), (x, .0925, .1345)], .0010, D, GILT, seg=4, res=1)
with S.part(name="drawer knob"):
    turned([(0, .134), (.017, .134), (.0175, .137), (.012, .1385), (0, .139)], (0, .065, 0), D, "brass", "Z", 32)
    turned([(0, .137), (.007, .137), (.0065, .143), (.0135, .147), (.0158, .153), (.0135, .159), (.007, .1625), (0, .1632)], (0, .065, 0), D, "porcelain", "Z", 32)
    S.screw((0, .065, .1632), .0042, D, "brass", "Z", turn=70)
with S.part(name="knob nut"):
    S.cyl(.0078, .006, (0, .065, .1194), D, "steel", "Z", 6, .0008)
    S.cyl(.0035, .012, (0, .065, .1162), D, "steel", "Z", 8, .0005)
with S.part(name="drawer box", longest=.16):
    S.box(.164, .007, .206, (0, .0385, .019), D, "pine_raw", .0008, uv=("grain", .1, .2, None))
    for sx in (-1, 1):
        S.box(.008, .048, .206, (sx * .0780, .0655, .019), D, "pine_raw", .0014, uv=("grain", .4 + sx * .2, .1, None))
    S.box(.148, .048, .008, (0, .0655, -.080), D, "pine_raw", .0014, uv=("grain", .7, .9, None))
    for sx in (-1, 1):   # dovetail pins at the back corners
        for y in (.049, .066, .083):
            S.box(.0022, .008, .0085, (sx * .0815, y, -.080), D, "walnut", .0005)

# the ground coffee: a heap with a slip face, rough with grains
nx, nz = 22, 28
bm = bmesh.new()


def heap(x, z):
    u, v = x / .074, (z - .020) / .096
    h = .040 + .024 * math.exp(-((x + .014) / .045) ** 2 - ((z - .004) / .055) ** 2) + .010 * math.exp(-((x - .03) / .03) ** 2 - ((z - .07) / .04) ** 2)
    return h + .003 + .0022 * math.sin(x * 190 + z * 77) * math.sin(z * 160 - x * 40) + .002 * (max(abs(u), abs(v)) ** 6)


top = [[bm.verts.new((x, heap(x, z) + float(rng.uniform(-.0009, .0009)), z)) for x in np.linspace(-.074, .074, nx)] for z in np.linspace(-.076, .116, nz)]
for j in range(nz - 1):
    for i in range(nx - 1):
        bm.faces.new([top[j][i], top[j + 1][i], top[j + 1][i + 1], top[j][i + 1]])
edge = [*[top[0][i] for i in range(nx)], *[top[j][nx - 1] for j in range(1, nz)], *[top[nz - 1][i] for i in range(nx - 2, -1, -1)], *[top[j][0] for j in range(nz - 2, 0, -1)]]
low = [bm.verts.new((v.co.x, .042, v.co.z)) for v in edge]
for i in range(len(edge)):
    j = (i + 1) % len(edge)
    bm.faces.new([edge[i], edge[j], low[j], low[i]])
bm.faces.new(low)
with S.part(name="ground coffee", longest=.1):
    S._add(S._from_bm(bm), D, "grounds", angle=60)
with S.part(name="coffee scoop"):
    cx, cz = .030, .052
    cy = heap(cx, cz) + .004
    prof = [(.0030, -.0085), (.0150, -.0070), (.0205, -.0010), (.0215, .0085), (.0198, .0095), (.0188, .0010), (.0138, -.0045), (.0030, -.0060)]
    ring(prof, (cx, cy, cz), D, "brass", "Y", 18)
    turned([(0, -.0070), (.0034, -.0070), (.0034, -.0058), (0, -.0058)], (cx, cy, cz), D, "brass", "Y", 12)
    S.tube([(cx - .019, cy + .006, cz - .004), (cx - .030, cy + .0105, cz - .009), (cx - .040, cy + .0125, cz - .0145), (cx - .048, cy + .0125, cz - .0186), (cx - .055, cy + .012, cz - .022)], [.0040, .0028, .0046, .0054, .0034], D, "brass", seg=14, res=5)
    turned([(0, -.0058), (.0042, -.0042), (.0058, 0), (.0042, .0042), (0, .0058)], (cx - .0575, cy + .012, cz - .0233), D, "brass", "Y", 28)
    turned([(0, -.0052), (.0048, -.0040), (.0056, 0), (.0046, .0030), (0, .0036)], (cx - .0205, cy + .0064, cz - .0047), D, "brass", "Y", 24)
with S.part(name="stray beans"):
    spots = []
    for x, z in ((-.050, .070), (-.038, .094), (.052, -.020), (.022, .100), (-.055, -.040), (.046, .028), (-.020, .060), (.000, .088), (.058, .075), (-.062, .022)):
        spots.append(((x, heap(x, z) + .0032, z), float(rng.uniform(0, 6.3)), float(rng.uniform(-.5, .5)), 1.0))
    beans(spots, D, "bean")

# ── the brass hopper ──
with S.part(name="hopper", longest=.12):
    ring([(.0300, .466), (.0345, .474), (.0325, .480), (.0360, .486), (.0520, .505), (.0700, .532), (.0800, .560), (.0825, .576), (.0885, .582), (.0900, .589), (.0860, .593), (.0795, .5905), (.0775, .578), (.0745, .560), (.0645, .532), (.0465, .505), (.0300, .488), (.0240, .470)], (0, 0, 0), "", "brass", "Y", 64)
for y, rad in ((.5045, .0522), (.5735, .0828)):
    with S.part(name="hopper bands"):
        S.tube([(rad * math.cos(t), y, rad * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 44, endpoint=False)], .0022, "", "brass", seg=4, closed=True, res=1)
with S.part(name="hopper bands"):
    for i in range(8):   # rivets under the rim
        t = i * math.pi / 4 + .2
        S.cyl(.0032, .004, (.0822 * math.cos(t), .5665, .0822 * math.sin(t)), "", "copper", "X" if abs(math.cos(t)) > .7 else "Z", 6, 0)


def mound(r):
    return .5615 - .022 * (r / .074) ** 2


with S.part(name="beans", longest=.1):
    turned([(0, .500), (.040, .502), (.062, .530), (.0715, mound(.0715) - .004), (.050, mound(.05) - .006), (.025, mound(.025) - .006), (0, mound(0) - .006)], (0, 0, 0), "", "bean_dark", "Y", 28)
    spots = []
    i = 0
    while len(spots) < 82:
        i += 1
        r, t = .071 * math.sqrt(i / 82.0), i * 2.399963
        r = min(r, .070) * float(rng.uniform(.93, 1.0))
        y = mound(r) - .0036 + float(rng.uniform(-.001, .0045))
        spots.append(((r * math.cos(t), y, r * math.sin(t)), float(rng.uniform(0, 6.3)), float(rng.uniform(-.7, .7)), float(rng.uniform(.9, 1.1))))
    beans(spots[::2], "", "bean")
    beans(spots[1::2], "", "bean_light")

# the lid on its hinge
HY, HZ = .598, -.0990   # 2 mm behind the lid's rim: the knuckles never touch it
L = S.node("hopper lid", (0, HY, HZ))
with S.part(name="hopper lid", longest=.12):
    turned([(0, .6105), (.030, .6080), (.060, .5990), (.078, .5952), (.090, .5950), (.0935, .5975), (.091, .6008), (.081, .6025), (.074, .6070), (.062, .6120), (.040, .6190), (.016, .6230), (0, .6235)], (0, 0, 0), L, "brass", "Y", 96)
    S.tube([(.068 * math.cos(t), .6102, .068 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 44, endpoint=False)], .0022, L, "brass", seg=4, closed=True, res=1)
    turned([(0, .623), (.012, .6235), (.0125, .626), (.0065, .629), (.0060, .633), (.0115, .639), (.0120, .645), (.0075, .650), (0, .652)], (0, 0, 0), L, "brass", "Y", 24)
    S.cyl(.0046, .020, (0, HY, HZ), L, "brass", "X", 16, .0006)
    S.box(.018, .0026, .020, (0, .5992, -.091), L, "brass", .0006)
with S.part(name="hinge leaf"):
    for sx in (-1, 1):
        S.cyl(.0046, .012, (sx * .0172, HY, HZ), "", "brass", "X", 16, .0006)
        S.box(.012, .010, .0028, (sx * .0172, .5935, HZ), "", "brass", .0006)
        S.box(.012, .0030, .0121, (sx * .0172, .5892, -.09435), "", "brass", .0006)
    S.cyl(.0020, .052, (0, HY, HZ), "", "steel", "X", 8, .0003)

S.write(OUT / "coffee_mill_mesh.js", longest=.06, reach=.045)
