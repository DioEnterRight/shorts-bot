"""cash_register.py: a smooth brushed-brass counter cash register on a stained plank drawer case, metres, the clerk's side to +Z. Output cash_register_mesh.js; the module is lib/en/props/cash_register.js.
Profiles are lists of (z, y): the register is one side outline drawn out over its width."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
import shapes as S

OUT = Path(sys.argv[-1])
S.reset()
RAD = math.pi / 180


def rounded(pts, step=8):
    """a closed outline of corners (z, y, radius) with its corners turned as arcs, a point every `step` degrees"""
    out, n = [], len(pts)
    for i, (z, y, r) in enumerate(pts):
        p, a, b = np.array([z, y]), np.array(pts[i - 1][:2]), np.array(pts[(i + 1) % n][:2])
        u, v = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        half = math.acos(np.clip(u @ v, -1, 1)) / 2
        if r <= 0 or half > 1.55:
            out.append(p)
            continue
        c = p + (u + v) / np.linalg.norm(u + v) * r / math.sin(half)
        t0, t1 = p + u * r / math.tan(half) - c, p + v * r / math.tan(half) - c
        a0, a1 = math.atan2(t0[1], t0[0]), math.atan2(t1[1], t1[0])
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        k = max(2, round(abs(d) / RAD / step))
        out += [c + r * np.array([math.cos(a0 + d * j / k), math.sin(a0 + d * j / k)]) for j in range(k + 1)]
    return np.array(out)


def inset(o, i):
    """the outline moved inwards by i (outline runs counter-clockwise or clockwise, both work)"""
    e = np.roll(o, -1, 0) - o
    e /= np.linalg.norm(e, axis=1, keepdims=True)
    area = (o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]).sum()
    nr = np.stack([-e[:, 1], e[:, 0]], 1) * (1 if area > 0 else -1)
    m = nr + np.roll(nr, 1, 0)
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    return o + m * (i / np.maximum((m * nr).sum(1), .3))[:, None]


def loaf(o, x0, x1, r, node="", mat="satin", seg=4, rl=None, uv="box"):
    """the outline drawn out from x0 to x1 with softly rounded ends (radius r at x1, rl at x0)"""
    rl = r if rl is None else rl
    bm = bmesh.new()
    rings = []
    for end, q, s in ((x0, rl, 1), (x1, r, -1)):
        ks = range(seg + 1) if s > 0 else range(seg, -1, -1)
        if q <= 0:
            ks = [0]
        for k in ks:
            a = math.pi / 2 * k / seg
            rings.append([bm.verts.new((end + s * q * (1 - math.sin(a)) if q > 0 else end, y, z)) for z, y in (inset(o, q * (1 - math.cos(a))) if q > 0 else o)])
    n = len(o)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    # first k = 0 is the flat end: ring order runs flat end -> full width -> flat end
    return S._add(S._from_bm(bm), node, mat, uv=uv)


def cut(ob, w, h, d, at):
    """a shaft cut through a part"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    c = bpy.data.objects.new("cut", S._from_bm(bm))
    bpy.context.scene.collection.objects.link(c)
    m = ob.modifiers.new("cut", "BOOLEAN")
    m.object, m.operation, m.solver = c, "DIFFERENCE", "MANIFOLD"


def printed(quads, node, mat, name=None):
    """flat printed faces with their own uv: [(4 or more points, uvs)]"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    for pts, uvs in quads:
        f = bm.faces.new([bm.verts.new(p) for p in pts])
        for lp, uv in zip(f.loops, uvs):
            lp[lay].uv = uv
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return S._add(me, node, mat, uv="own", smooth=False)


def card(w, h, t, at, node, mat):
    """a stiff card printed on both faces (the back reads right from the back)"""
    x, y, z = at
    a, b, c = w / 2, h / 2, t / 2
    P = lambda i, j, k: (x + i * a, y + j * b, z + k * c)
    U, B = [(0, 0), (.5, 0), (.5, 1), (0, 1)], [(.5, 0), (1, 0), (1, 1), (.5, 1)]   # left half of the picture = the clerk's face, right half = the customer's
    q = [([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], U), ([P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], B)]
    e = [(.02, .02)] * 4
    q += [([P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], e), ([P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], e), ([P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], e), ([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], e)]
    return printed(q, node, mat)


rng = np.random.default_rng(11)
grain = lambda axis=None: ("grain", float(rng.uniform(0, 3)), float(rng.uniform(0, 3)), axis)   # every board its own piece of timber

# ── the drawer case: standing planks on three sides, a lining behind them, a framed mouth ──
BW, BD, BH = .23, .215, .1
with S.part(name="case planks", longest=.11):
    n = 4
    for s in (-1, 1):
        for i in range(n):
            L = (2 * BD - .018) / n
            S.box(.017, BH - .0015 * (i % 2), L - .0014, (s * (BW - .0085 - .0004 * ((i * 7) % 3)), BH / 2, -BD + L * (i + .5)), mat="walnut", bevel=.0028, seg=2, uv=grain(1))
    for i in range(n):
        L = (2 * BW - .034) / n
        S.box(L - .0014, BH - .001 * (i % 2), .017, (-BW + .017 + L * (i + .5), BH / 2, -BD + .0085 + .0004 * (i % 3)), mat="walnut", bevel=.0028, seg=2, uv=grain(1))
    for s in (-1, 1):
        S.box(.0355, BH, .018, (s * (BW - .01775), BH / 2, BD - .009), mat="walnut", bevel=.0028, seg=2, uv=grain(1))
    S.box(.392, .0135, .018, (0, BH - .00675, BD - .0095), mat="walnut", bevel=.0022, uv=grain())
    S.box(.392, .0165, .018, (0, .00825, BD - .0095), mat="walnut", bevel=.0022, uv=grain())
with S.part(name="case lining", longest=.14):
    S.box(.426, .012, .396, (0, .0062, -.002), mat="oak_dark", bevel=.001, seg=1, uv=grain())
    S.box(.426, .009, .396, (0, .0925, -.002), mat="oak_dark", bevel=.001, seg=1, uv=grain())
    for s in (-1, 1):
        S.box(.007, .078, .396, (s * .2095, .05, -.002), mat="oak_dark", bevel=.001, seg=1, uv=grain())
        S.box(.012, .006, .37, (s * .199, .0155, -.005), mat="oak_dark", bevel=.001, seg=1, uv=grain())
    S.box(.42, .078, .007, (0, .05, -.1965), mat="oak_dark", bevel=.001, seg=1, uv=grain())
S.box(.44, .006, .41, (0, .003, 0), mat="walnut", bevel=.001, seg=1, uv=grain())

# ── the drawer: a panelled front with a brass cup pull, a tray with five lanes, bowls for coins, notes under spring clips ──
D = S.node("register drawer", (0, .051, .215), alone=True)
with S.part(name="drawer front", longest=.1):
    S.box(.3885, .0665, .017, (0, .0512, .2065), D, "walnut", .0026, uv=grain())
    S.box(.3985, .0765, .0045, (0, .0512, .2174), D, "walnut", .0018, seg=2, uv=grain())   # the lip that covers the joint
    f = [(-.18, -.0245), (.18, -.0245), (.18, .0245), (-.18, .0245)]
    S.plate(f, [[(x * .966, y * .76) for x, y in f]], .0032, (0, .0512, .2194), D, "walnut", .0014, uv=grain())
with S.part(name="drawer pull"):
    prof = [(.0, .0), (.0325, 0), (.0325, .003), (.029, .011), (.021, .0175), (.010, .0205), (0, .021)]
    # half a turned cup, its mouth downwards
    bm = bmesh.new()
    rings = [[bm.verts.new((math.cos(a) * r, math.sin(a) * r * .72, h)) for a in np.linspace(0, math.pi, 21)] for r, h in [(.0325, 0), (.032, .006), (.029, .012), (.0225, .0172), (.012, .0205), (.002, .0212)]]
    inner = [[bm.verts.new((v.co.x * .93, v.co.y * .93, max(0, v.co.z - .0016))) for v in r] for r in rings]
    for R, flip in ((rings, 0), (inner, 1)):
        for a, b in zip(R, R[1:]):
            for i in range(20):
                q = [a[i], a[i + 1], b[i + 1], b[i]]
                bm.faces.new(q[::-1] if flip else q)
    for a, b, p, q in zip(rings, rings[1:], inner, inner[1:]):
        bm.faces.new([a[0], b[0], q[0], p[0]])
        bm.faces.new([b[-1], a[-1], p[-1], q[-1]])
    bm.faces.new([*[r[-1] for r in rings[-1:]], *rings[-1][:-1][::-1], *inner[-1]])
    for i in range(20):
        bm.faces.new([rings[0][i + 1], rings[0][i], inner[0][i], inner[0][i + 1]])
    S._add(S._from_bm(bm), D, "brass", at=(0, .046, .2195))
    for s in (-1, 1):
        S.box(.012, .011, .0018, (s * .0365, .049, .2203), D, "brass", .0006)
        S.screw((s * .038, .049, .221), .0028, D, "brass", turn=25 + 60 * s)
DI = .1905
with S.part(name="drawer box", longest=.12):
    S.box(2 * DI, .005, .355, (0, .0235, .0215), D, "oak_dark", .001, uv=grain())
    for s in (-1, 1):
        S.box(.007, .047, .355, (s * (DI - .0035), .0475, .0215), D, "oak_dark", .0018, seg=2, uv=grain())
    S.box(2 * DI - .014, .047, .007, (0, .0475, -.1525), D, "oak_dark", .0018, seg=2, uv=grain())
LN = (2 * DI - .014 - 4 * .0055) / 5
lane = [-(2 * DI - .014) / 2 + LN / 2 + i * (LN + .0055) for i in range(5)]
with S.part(name="dividers", longest=.12):
    for i in range(4):
        S.box(.0055, .0385, .345, (lane[i] + LN / 2 + .00275, .045, .0235), D, "oak_dark", .0016, seg=2, uv=grain())
    for x in lane:
        S.box(LN, .032, .0055, (x, .042, .092), D, "oak_dark", .0016, seg=2, uv=grain())
with S.part(name="coin bowls"):
    for x in lane:
        o = [(-LN / 2, .0), (LN / 2, .0), (LN / 2, .1), (-LN / 2, .1)]
        S.lathe([(0, .0025), (.014, .003), (.024, .0075), (.0305, .017), (.0322, .024), (.0338, .024), (.0338, 0), (0, 0)], (x, .0262, .1345), D, "oak_dark", seg=22)
        S.box(LN, .015, .026, (x, .0335, .1835), D, "oak_dark", .002, uv=grain())
with S.part(name="coins"):
    COIN = [("copper", .0095, .0015), ("nickel", .0106, .0019), ("nickel", .009, .0014), ("nickel", .0121, .0017), ("nickel", .0153, .0021)]
    for i, x in enumerate(lane):
        m, r, t = COIN[i]
        C = lambda px, py, pz, tx, tz: S.lathe([(0, .2 * t), (.8 * r, .2 * t), (.87 * r, .5 * t), (r, .4 * t), (r, -.4 * t), (.87 * r, -.5 * t), (0, -.3 * t)], (px, py, pz), D, m, seg=14, rot=[("X", tx), ("Z", tz)])
        for k in range(6 if i < 2 else 4):
            a, q = rng.uniform(0, 6.28), rng.uniform(0, .024 - r * .9) if r < .02 else 0
            C(x + q * math.cos(a), .0312 + t * .95 * k * .8, .1345 + q * math.sin(a), rng.uniform(-13, 13), rng.uniform(-13, 13))
with S.part(name="notes"):
    for i, x in enumerate(lane):
        for k in range(3 + i % 2):
            w, l, y = .0315, .078, .0265 + .0009 * k
            a = rng.uniform(-1.1, 1.1) * RAD
            dx, dz = rng.uniform(-.0008, .0008), rng.uniform(-.0025, .0025)
            nz = 7
            quads = []
            Q = lambda u, v, o: (x + dx + (u * w) * math.cos(a) + v * l * math.sin(a), y + o + .0011 * math.sin(v * 3 + k) + .0013 * abs(v) ** 3 * (1 + k % 2), .0065 + dz + v * l * math.cos(a) - u * w * math.sin(a))
            for j in range(nz):
                v0, v1 = -1 + 2 * j / nz, -1 + 2 * (j + 1) / nz
                quads.append(([Q(-1, v1, 0), Q(1, v1, 0), Q(1, v0, 0), Q(-1, v0, 0)], [(j / nz + 1 / nz, 0), (j / nz + 1 / nz, 1), (j / nz, 1), (j / nz, 0)]))
                quads.append(([Q(-1, v0, -.0004), Q(1, v0, -.0004), Q(1, v1, -.0004), Q(-1, v1, -.0004)], [(j / nz, 0), (j / nz, 1), (j / nz + 1 / nz, 1), (j / nz + 1 / nz, 0)]))
            printed(quads, D, f"note{i % 3}")
with S.part(name="note clips"):
    for x in lane:
        for s in (-1, 1):
            S.tube([(x + s * .009, .061, -.147), (x + s * .009, .0625, -.13), (x + s * .008, .044, -.09), (x + s * .006, .0325, -.05), (x + s * .003, .0325, -.042), (x, .0325, -.0405)], .0011, D, "nickel", 6, res=2)
        S.cyl(.0036, .026, (x, .0615, -.1475), D, "nickel", "X", 16, .0006)

# ── the case: two cheeks with softly rounded rims, the body a hand's breadth of a line lower between them, the bowed lid over the shoulder ──
Y0 = .1
CH = [(-.186, Y0 + .008, .0095), (-.186, .47, .07), (.0, .47, .05), (.19, .206, .026), (.19, Y0 + .008, .0095)]   # corners of the cheek (z, y, radius)
cheek = rounded(CH, 8)
W = .207   # half the width over the cheeks
for s in (-1, 1):
    with S.part(name="cheeks", longest=.07):
        x0, x1 = sorted((s * .184, s * W))
        loaf(cheek, x0, x1, .0085 if s > 0 else .003, "", "satin", 4, rl=.003 if s > 0 else .0085)
with S.part(name="case foot"):   # a brass skirting the case stands in
    o = lambda a: rounded([(-.193 + a, -.2135 + a, .006), (.197 - a, -.2135 + a, .006), (.197 - a, .2135 - a, .006), (-.193 + a, .2135 - a, .006)], 15)
    bm = bmesh.new()
    R = [[bm.verts.new((x, y, z)) for z, x in o(a)] for a, y in ((.0, BH - .001), (0, BH + .005), (.0006, BH + .0068), (.002, BH + .008), (.0045, BH + .0088), (.0055, BH + .0105), (.008, BH + .0115), (.02, BH + .0115))]
    for a, b in zip(R, R[1:]):
        for i in range(len(a)):
            bm.faces.new([a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]])
    bm.faces.new(R[0])
    bm.faces.new(R[-1])
    S._add(S._from_bm(bm), "", "satin")
body = inset(cheek, .0055)
SH = (.176, .016, -.082)   # the shaft the amount tablets rise through: width, depth, its middle
with S.part(name="body", longest=.075):
    cut(loaf(body, -.1845, .1845, 0), SH[0], .14, SH[1], (0, .43, SH[2]))
# the slope: from its upper corner down to the lower one, and its normal (z, y)
C0, C1 = np.array(CH[2][:2]), np.array(CH[3][:2])
SL = np.linalg.norm(C1 - C0)
sd = (C1 - C0) / SL
nm = np.array([-sd[1], sd[0]])
TILT = math.degrees(math.atan2(nm[0], nm[1]))   # turns +Y onto the normal
on = lambda s, h=0: C0 + sd * s + nm * (h - .0055)   # a point on the slope, s along it from the corner, h above the body's face
LE = .074   # where the lid ends on the slope
q0, q1 = C0 + sd * LE + nm * -.0016, C0 + sd * LE + nm * -.014
with S.part(name="lid", longest=.1):
    lid = rounded([(-.1822, .33, .0028), (-.1822, .4672, .07), (-.09, .4752, .2), (.0, .4684, .06), (*q0, .0029), (*q1, .0045), (-.004, .455, .04), (-.166, .455, .05), (-.168, .33, .0045)], 6)
    cut(loaf(lid, -.1828, .1828, .0024, seg=3), SH[0], .14, SH[1], (0, .43, SH[2]))

# the raised trim line that follows each cheek, scooped at its back corner
for s in (-1, 1):
    i = .0235
    t = rounded([(CH[0][0] + i, .1335, .008), (CH[0][0] + i, .47 - i, .046), (.0 - i * .5, .47 - i, .034), (.19 - i, .206 - i * .36, .016), (.19 - i, .1335, .008)], 10)
    # the back corner: turned inwards instead of outwards
    c = np.array([CH[0][0] + i, .47 - i])
    a = [k for k, p in enumerate(t) if np.linalg.norm(p - c) < .0462 and p[0] < -.1]
    sc = [c + .034 * np.array([math.cos(g), math.sin(g)]) for g in np.linspace(-math.pi / 2, 0, 9)]
    lead = [c + np.array([-.0, -.044]), c + np.array([.006, -.0385])], [c + np.array([.0385, -.006]), c + np.array([.044, .0])]
    pts = [*t[:a[0]], lead[0][0], lead[0][1], *[c + np.array([.006, -.006]) + .0325 * np.array([math.cos(g), math.sin(g)]) for g in np.linspace(-math.pi / 2, 0, 9)], *lead[1], *t[a[-1] + 1:]]
    # long straight runs get points, so that the smoothing keeps them straight
    full = []
    for p, q in zip(pts, [*pts[1:], pts[0]]):
        k = max(1, int(np.linalg.norm(np.array(q) - p) / .02))
        full += [np.array(p) + (np.array(q) - p) * j / k for j in range(k)]
    with S.part(name="trim line"):
        S.tube([(s * (W + .0004), y, z) for z, y in full], .0031, mat="brass", seg=10, closed=True, res=1)

# ── the cast rosette: eight petals round a boss in a turned ring ──
RO = (.238, -.092)   # y, z of its middle
for s in (-1, 1):
    with S.part(name="rosette", longest=.05):
        bm = bmesh.new()
        nr, na, R0 = 13, 80, .0355
        rings = []
        for j in range(nr + 1):
            q = j / nr
            ring = []
            for k in range(na):
                th = 2 * math.pi * k / na
                w = abs(((th * 8 / (2 * math.pi)) % 1) * 2 - 1)   # 0 in the middle of a petal, 1 between two
                # a petal: narrow at the boss, widest at two thirds, round at its tip, a full rounded back with a shallow crease
                f = (q - .2) / .78
                half = .96 * max(0, math.sin(math.pi * min(1, max(0, f)) ** 1.35)) ** .42 if 0 < f < 1 else 0
                u = min(1, w / half) if half > .05 else 1
                h = .0062 * math.sqrt(max(0, 1 - u * u)) * (.72 + .28 * math.sin(math.pi * min(1, max(0, f)))) - (.0012 * max(0, 1 - w / .2) if .12 < f < .8 else 0)
                h = max(h, .0066 * math.sqrt(max(0, 1 - (q / .27) ** 2)) + .0016 if q < .27 else 0)
                ring.append(bm.verts.new((s * (W - .0002 + h), RO[0] + R0 * q * math.cos(th), RO[1] + R0 * q * math.sin(th))) if q else None)
            rings.append(ring)
        mid = bm.verts.new((s * (W + .008), RO[0], RO[1]))
        for k in range(na):
            bm.faces.new([mid, rings[1][k], rings[1][(k + 1) % na]])
            for a, b in zip(rings[1:], rings[2:]):
                bm.faces.new([a[k], b[k], b[(k + 1) % na], a[(k + 1) % na]])
        me = bpy.data.meshes.new("m")
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.x for f in bm.faces) * s < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        S._add(me, "", "brass")
        S.lathe([(.0352, 0), (.0362, .0032), (.0385, .0048), (.0412, .0042), (.0424, .0022), (.0444, .0018), (.0456, -.001), (.0352, -.001), (.0352, 0)], (s * (W - .0002), RO[0], RO[1]), "", "brass", "X", 48, rot=[] if s > 0 else [("Y", 180)])

# ── screws: the slope's four corners, the back ──
back = -.1805
with S.part(name="screws"):
    for x in (-.168, .168):
        for q in (LE + .016, SL - .02):
            z, y = on(q)
            c = S.screw((0, 0, 0), .0044, mat="brass", turn=30 + 300 * (x + q))
            m = S.Matrix.Translation((x, y, z)) @ S.Matrix.Rotation(math.radians(TILT - 90), 4, "X")
            for ob, *_ in S.PARTS[-2:]:
                ob.data.transform(m)
        for y in (.128, .315):
            S.screw((x, y, back), .0044, axis="-Z", mat="brass", turn=400 * x + 200 * y)
with S.part(name="back panel", longest=.09):
    o = [(-.158, .125), (.158, .125), (.158, .318), (-.158, .318)]
    r = [(x, y) for x, y in rounded([(a, b, .012) for a, b in o], 12)]
    S.plate(r, [], .0024, (0, 0, back), "", "satin", .001, rot=[("Y", 180)])
    full = []
    for p, q in zip(r, [*r[1:], r[0]]):
        k = max(1, int(np.hypot(q[0] - p[0], q[1] - p[1]) / .02))
        full += [(p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k) for j in range(k)]
    S.tube([(x * .95, .2215 + (y - .2215) * .915, back - .0025) for x, y in full], .0024, mat="brass", seg=12, closed=True, res=1)

# ── twenty keys: values under glass in nickel cups on turned brass stems ──
HR = .0163
for r in range(4):
    for q in range(5):
        i, x = r * 5 + q, -.124 + q * .062
        z, y = on(LE + .052 + r * .0505)
        with S.part(name="stem collars"):
            S.lathe([(.0056, 0), (.0056, .0026), (.0068, .0036), (.0092, .0024), (.0104, -.0002)], (x, y, z), "", "brass", "Y", 15, rot=[("X", TILT)])
            S.lathe([(.0058, .0006), (0, .0006)], (x, y, z), "", "slot", "Y", 12, rot=[("X", TILT)])
        K = S.node(f"register key {i + 1}", (x, y, z))
        rot = [("X", TILT)]
        S.lathe([(.0042, -.008), (.0042, .0115), (.0072, .0128), (.0078, .0146), (.0066, .0162), (.0043, .0182), (.0044, .0238), (.0068, .0268), (.0082, .0292)], (x, y, z), K, "brass", "Y", 14, rot=rot)
        S.lathe([(0, .0288), (.0082, .0288), (.0132, .0304), (.016, .0335), (HR + .0002, .0388), (HR - .0011, .0405), (HR - .0024, .04), (HR - .0028, .0376)], (x, y, z), K, "nickel", "Y", 20, rot=rot)
        S.lathe([(HR - .0027, .0379), (HR - .0034, .0395), (.0076, .0411), (0, .0417)], (x, y, z), K, "glass", "Y", 18, rot=rot)
        # the printed disc: +u to the clerk's right, +v up the slope
        c, u, v = S.Vector((x, *(on(LE + .052 + r * .0505, .0378)[::-1]))), S.Vector((1, 0, 0)), S.Vector((0, -sd[1], -sd[0]))
        A = [2 * math.pi * k / 20 for k in range(20)]
        printed([([tuple(c + (HR - .0028) * (math.cos(a) * u + math.sin(a) * v)) for a in A], [((q + .5 + .49 * math.cos(a)) / 5, 1 - (r + .5 - .49 * math.sin(a)) / 4) for a in A])], K, "keycard")

# ── the amount window: a framed box on the lid, glass on both sides, four tablets that rise through the shaft ──
AW, AY, AH, AD, AZ = .127, .476, .134, .096, SH[2]
def rect(w, y0, y1, r, k=22):
    return [(x, y) for x, y in rounded([(-w, y0, r), (w, y0, r), (w, y1, r), (-w, y1, r)], k)]
with S.part(name="amount frame", longest=.09):
    o = [(-.1335, AZ - AD / 2 - .0055), (.1335, AZ - AD / 2 - .0055), (.1335, AZ + AD / 2 + .0055), (-.1335, AZ + AD / 2 + .0055)]
    cut(S.box(.267, .012, AD + .011, (0, AY - .003, AZ), bevel=.0035, mat="satin", seg=2), SH[0], .1, SH[1], (0, AY, AZ))
    cut(S.plate(rect(AW, AY, AY + AH, .0075), [rect(AW - .013, AY + .013, AY + AH - .013, .003)], AD, (0, 0, AZ - AD / 2), "", "satin", .0034, seg=2), SH[0], .05, SH[1], (0, AY + .005, AZ))
    for s in (-1, 1):
        S.plate(rect(AW - .0045, AY + .0045, AY + AH - .0045, .005), [rect(AW - .0152, AY + .0152, AY + AH - .0152, .002)], .0034, (0, 0, AZ + s * (AD / 2 - .0006)), "", "brass", .0014, seg=2, rot=[] if s > 0 else [("Y", 180)])
        with S.part(name="amount frame", longest=.12):
            S.plate([(-.035, -.052), (.035, -.052), (.035, .052), (-.035, .052)], [[(-.0305, -.0475), (.0305, -.0475), (.0305, .0475), (-.0305, .0475)]], .0018, (s * (AW - .0002), AY + AH / 2, AZ), "", "brass", .0008, seg=2, rot=[("Y", s * 90)])
with S.part(name="amount glass"):
    for s in (-1, 1):
        S.box(2 * AW - .028, AH - .028, .0024, (0, AY + AH / 2, AZ + s * (AD / 2 - .0085)), "", "glass", 0)
TT = .082   # how far a tablet rises
for i, (x, w) in enumerate((q, .0416) for q in (-.0636, -.0212, .0212, .0636)):
    n = S.node(f"amount tablet {i + 1}", (x, AY - .004 - .04, AZ))   # modelled down in its shaft
    card(w, .078, .0032, (x, AY - .004 - .04, AZ), n, f"tablet{i + 1}")

# ── the crank on the clerk's right, the lock of the lid with its key ──
CY, CZ = .345, -.012
with S.part(name="boss"):
    S.lathe([(0, -.001), (.026, -.001), (.0265, .002), (.024, .0045), (.0205, .0055), (.0185, .009), (.0165, .0105), (0, .0105)], (W, CY, CZ), "", "brass", "X", 40)
K = S.node("register crank", (W + .0105, CY, CZ))
S.lathe([(0, -.002), (.0125, -.002), (.0138, .002), (.0145, .006), (.0145, .017), (.0132, .0195), (.0085, .0215), (.0055, .0245), (0, .0253)], (W + .0105, CY, CZ), K, "nickel", "X", 26)
S.tube([(W + .0205, CY - .004, CZ), (W + .0207, CY - .03, CZ + .001), (W + .0225, CY - .062, CZ + .003), (W + .0265, CY - .088, CZ + .004), (W + .0275, CY - .104, CZ + .004)], [.0088, .0072, .0058, .0066, .009], K, "nickel", 16)
S.lathe([(0, -.0095), (.0088, -.0085), (.0102, -.005), (.0102, .005), (.0082, .008), (0, .0085)], (W + .0275, CY - .104, CZ + .004), K, "nickel", "X", 26)
S.lathe([(0, 0), (.0072, 0), (.0088, .002), (.0088, .005), (.0066, .0075), (.0078, .016), (.0112, .03), (.0124, .043), (.0112, .055), (.0066, .0625), (.0036, .064), (0, .064)], (W + .035, CY - .104, CZ + .004), K, "walnut", "X", 22)
S.lathe([(0, 0), (.0052, 0), (.0048, .0022), (.0022, .0036), (0, .0038)], (W + .0988, CY - .104, CZ + .004), K, "nickel", "X", 20)
z, y = C0 + sd * .05 + nm * -.0016
LX = .15
with S.part(name="lock ring"):
    S.lathe([(.0086, -.001), (.0088, .0022), (.0104, .0034), (.0132, .0026), (.0148, .0008), (.015, -.001), (.0086, -.001)], (LX, y, z), "", "nickel", "Y", 24, rot=[("X", TILT)])
L = S.node("register lock", (LX, y, z))
S.lathe([(0, -.004), (.0083, -.004), (.0083, .0016), (.0076, .0023), (0, .0023)], (LX, y, z), L, "brass", "Y", 24, rot=[("X", TILT)])
S.cyl(.0021, .02, (LX, y + nm[1] * .012, z + nm[0] * .012), L, "nickel", "Y", 14, .0004, rot=[("X", TILT)])
bow = [(.0088 * math.cos(a) * (1 + .12 * math.cos(2 * a)), .0078 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 28, endpoint=False)]
S.plate(bow, [[(p * .56, q * .56) for p, q in bow]], .0026, (LX, y + nm[1] * .0288 - nm[0] * -.0013 * 0, z + nm[0] * .0288), L, "nickel", .0007, rot=[("X", TILT - 90), ("X", 90)])

S.write(OUT / "cash_register_mesh.js", longest=.06, reach=.045)
