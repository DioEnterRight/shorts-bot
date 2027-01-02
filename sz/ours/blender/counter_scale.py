"""counter_scale.py: a white enamelled fan-chart counter scale of the 1930s, metres, the clerk's side to +Z. Output counter_scale_mesh.js; the module is lib/en/props/counter_scale.js.
A hollow moulded base with a rear door on the levers, a waisted column, a fan-shaped casing glazed on both faces round a printed chart with a pointer each side, a polished pan on the left, four levelling feet."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
import shapes as S

OUT = Path(sys.argv[-1])
S.reset()
RAD = math.pi / 180
rng = np.random.default_rng(19)

PX, PY = .035, .255          # the pointer's arbor
PANX = -.125                 # the middle of the pan
BZ = .113                    # the base's flat front and back


def loft(levels, node="", mat="enamel", k=6, cx=0, caps=True):
    """rounded rectangles stacked: levels [(y, half x, half z, corner radius)] -> one closed casting"""
    bm = bmesh.new()
    rings = []
    for y, a, b, r in levels:
        r = min(r, a - 1e-4, b - 1e-4)
        ring = []
        for ox, oz, a0 in ((a - r, b - r, 0), (-(a - r), b - r, 90), (-(a - r), -(b - r), 180), (a - r, -(b - r), 270)):
            for i in range(k + 1):
                t = (a0 + 90 * i / k) * RAD
                ring.append(bm.verts.new((cx + ox + r * math.cos(t), y, oz + r * math.sin(t))))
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


def ring(profile, at, node="", mat="nickel", seg=40):
    """a closed section [(radius, height)] turned round Y: bores, rims, dishes"""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), h, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)] for r, h in profile]
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new([a[i], b[i], b[j], a[j]])
    return S._add(S._from_bm(bm), node, mat, at=at)


def printed(quads, node, mat):
    """flat printed faces with their own uv: [(3 or more points, uvs)]"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    seen = {}
    vert = lambda p: seen.get(tuple(round(c, 6) for c in p)) or seen.setdefault(tuple(round(c, 6) for c in p), bm.verts.new(p))
    for pts, uvs in quads:
        f = bm.faces.new([vert(p) for p in pts])
        for lp, uv in zip(f.loops, uvs):
            lp[lay].uv = uv
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return S._add(me, node, mat, uv="own", smooth=False)


def pol(r, phi):
    """a point of the fan: phi from the upright, to the right"""
    return (PX + r * math.sin(phi * RAD), PY + r * math.cos(phi * RAD))


def arcpts(r, a0, a1, n):
    return [pol(r, a) for a in np.linspace(a0, a1, n)]


def soften(pts, radii, step=10):
    """a closed outline of corners (x, y) with the named corners turned as arcs: {index: radius}"""
    out, n = [], len(pts)
    for i, p in enumerate(pts):
        r = radii.get(i, 0)
        p, a, b = np.array(p), np.array(pts[i - 1]), np.array(pts[(i + 1) % n])
        if not r:
            out.append(tuple(p))
            continue
        u, v = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        half = math.acos(np.clip(u @ v, -1, 1)) / 2
        c = p + (u + v) / np.linalg.norm(u + v) * r / math.sin(half)
        t0, t1 = p + u * r / math.tan(half) - c, p + v * r / math.tan(half) - c
        a0, a1 = math.atan2(t0[1], t0[0]), math.atan2(t1[1], t1[0])
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        k = max(2, round(abs(d) / RAD / step))
        out += [tuple(c + r * np.array([math.cos(a0 + d * j / k), math.sin(a0 + d * j / k)])) for j in range(k + 1)]
    return out


def offset(o, i):
    """an outline moved inwards by i"""
    o = np.array(o)
    e = np.roll(o, -1, 0) - o
    e /= np.linalg.norm(e, axis=1, keepdims=True)
    area = (o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]).sum()
    nr = np.stack([-e[:, 1], e[:, 0]], 1) * (1 if area > 0 else -1)
    pn = np.roll(nr, 1, 0)
    miter = (nr + pn) / np.maximum(1 + (nr * pn).sum(1), .35)[:, None]
    return [tuple(p) for p in o + miter * i]


def loop_tube(o, z, r, mat="nickel", node="", seg=6):
    return S.tube([(x, y, z) for x, y in o], r, node, mat, seg=seg, closed=True, res=1)


# ── the casing: a fan, hollow, two glazed faces ──
boss = [(PX + .056 * math.sin(a * RAD), PY + .056 * math.cos(a * RAD)) for a in np.linspace(108, 252, 17)]
outer = arcpts(.303, -41.5, 41.5, 25) + boss
n_top = 25
outer = soften(outer, {0: .022, n_top - 1: .022, n_top: .030, len(outer) - 1: .030})
window = arcpts(.276, -35.5, 35.5, 23) + arcpts(.078, 35.5, -35.5, 9)
window = soften(window, {0: .012, 22: .012, 29: .008, len(window) - 1: .008})
with S.part(name="casing", longest=.09):
    S.plate(outer, [offset(outer, .010)], .050, (0, 0, -.025), "", "enamel", .0016)
    for z in (.022, -.031):
        S.plate(offset(outer, .0004), [window], .009, (0, 0, z), "", "enamel", .0038, seg=2)
with S.part(name="casing trim"):
    for z in (.0318, -.0318):
        loop_tube(offset(outer, .0075), z, .0026)
        loop_tube(window, z, .0036)
with S.part(name="casing screws"):
    for s, z in (("Z", .0312), ("-Z", -.0312)):
        for r, a in ((.2895, -34), (.2895, 34), (.2895, 0), (.062, -62), (.062, 62)):
            x, y = pol(r, a)
            S.screw((x, y, z), .0046, "", "nickel", s, turn=int(rng.integers(0, 180)))
with S.part(name="chart glass"):
    for z in (.0205, -.0225):
        S.plate(offset(window, -.004), [], .002, (0, 0, z), "", "glass", 0)

# the chart: one card, printed on both faces
TW, TB, TT = .19, PY + .04, PY + .29   # the printed picture's window: x PX ± TW, y TB .. TT
for z, mat, m in ((.0017, "chart", 1), (-.0017, "chart_back", -1)):
    quads = []
    rs, ph = np.linspace(.064, .284, 7), np.linspace(-38.5, 38.5, 25)
    uv = lambda p: (.5 + m * (p[0] - PX) / (2 * TW), (p[1] - TB) / (TT - TB))
    for r0, r1 in zip(rs, rs[1:]):
        for a0, a1 in zip(ph, ph[1:]):
            q = [pol(r0, a0), pol(r0, a1), pol(r1, a1), pol(r1, a0)]
            if m < 0:
                q = q[::-1]
            quads.append(([(x, y, z) for x, y in q], [uv(p) for p in q]))
    with S.part(name="chart", longest=.2):
        printed(quads, "", mat)

# the two pointers on their arbor, at rest on zero
P = S.node("scale pointer", (PX, PY, 0))
REST = -25.0
with S.part(name="pointer"):
    for z in (.0095, -.0115):
        shape = [(-.0045, -.034), (.0045, -.034), (.0052, -.012), (.0034, .040), (.0022, .200), (.0007, .264), (-.0007, .264), (-.0022, .200), (-.0034, .040), (-.0052, -.012)]
        c, s = math.cos(REST * RAD), math.sin(REST * RAD)
        S.plate([(PX + x * c + y * s, PY - x * s + y * c) for x, y in shape], [], .0021, (0, 0, z), P, "pointer_red", .0004)
        S.cyl(.0105, .004, (PX, PY, z + .001), P, "nickel", "Z", 24, .0008)
    S.cyl(.0032, .030, (PX, PY, 0), P, "nickel", "Z", 10, .0004)

# the badge on the casing's boss, and a knurled cap on its crown
for z, s in ((.0312, 1), (-.0312, -1)):
    pts = [(PX + .040 * math.cos(t), PY + .014 + .0175 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
    with S.part(name="badge"):
        q = pts if s > 0 else pts[::-1]
        printed([([(x, y, z + s * .0012) for x, y in q], [(.5 + s * (x - PX) / .08, .5 + (y - PY - .014) / .035) for x, y in q])], "", "badge")
        S.plate([(PX + .0415 * math.cos(t), PY + .014 + .019 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 32, endpoint=False)], [], .0016, (0, 0, z - .0006), "", "nickel", .0005)
        loop_tube([(PX + .0412 * math.cos(t), PY + .014 + .0188 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 32, endpoint=False)], z + s * .0012, .0019)
with S.part(name="crown"):
    top = PY + .303
    S.lathe([(0, -.004), (.020, -.003), (.022, .002), (.014, .006), (.008, .008), (.011, .012), (.0095, .016), (0, .018)], (PX, top, 0), "", "nickel", "Y", 24)

# ── the column ──
with S.part(name="column", longest=.07):
    loft([(.098, .074, .062, .026), (.106, .064, .052, .024), (.122, .046, .040, .019), (.152, .036, .033, .016), (.178, .037, .033, .016), (.196, .047, .035, .017), (.214, .050, .033, .016)], cx=PX)
with S.part(name="column trim"):
    for y, a, b, r in ((.109, .061, .050, .023), (.190, .044, .0345, .0165)):
        pts = []
        for ox, oz, a0 in ((a - r, b - r, 0), (-(a - r), b - r, 90), (-(a - r), -(b - r), 180), (a - r, -(b - r), 270)):
            pts += [(PX + ox + r * math.cos((a0 + 90 * i / 4) * RAD), y, oz + r * math.sin((a0 + 90 * i / 4) * RAD)) for i in range(5)]
        S.tube(pts, .0030, "", "nickel", seg=8, closed=True, res=1)

# ── the base: hollow, on the levers ──
BASE = [(.028, .214, .104, .046), (.033, .222, .111, .052), (.039, .2245, BZ, .054), (.087, .2245, BZ, .054), (.093, .217, .107, .050), (.0995, .198, .092, .044), (.103, .182, .079, .038)]
with S.part(name="base", longest=.06):
    ob = loft(BASE, k=8)
    cut(ob, (-.135, .046, -.30), (.060, .084, .072))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=.0163, radius2=.0163, depth=.06)
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "X"))
    bmesh.ops.translate(bm, vec=(PANX, .095, 0), verts=bm.verts)
    bore = bpy.data.objects.new("bore", S._from_bm(bm))
    bpy.context.scene.collection.objects.link(bore)
    m = ob.modifiers.new("bore", "BOOLEAN")
    m.object, m.operation, m.solver = bore, "DIFFERENCE", "MANIFOLD"
# the inside is japanned, so that the brass and the steel stand out in it
with S.part(name="lining", longest=.06):
    S.box(.193, .036, .0026, (-.0375, .065, .0705), "", "japan", .0006)
    S.box(.193, .0026, .176, (-.0375, .0474, -.018), "", "japan", .0006)
    S.box(.0026, .036, .176, (.0585, .065, -.018), "", "japan", .0006)
    S.box(.0026, .020, .176, (-.1335, .057, -.018), "", "japan", .0006)   # low on the pan's side: the stem comes down past it


def band(y, grow, r, rad=.0034):
    a, b = .2245 + grow, BZ + grow
    pts = []
    for ox, oz, a0 in ((a - r, b - r, 0), (-(a - r), b - r, 90), (-(a - r), -(b - r), 180), (a - r, -(b - r), 270)):
        pts += [(ox + r * math.cos((a0 + 90 * i / 8) * RAD), y, oz + r * math.sin((a0 + 90 * i / 8) * RAD)) for i in range(9)]
    S.tube(pts, rad, "", "nickel", seg=8, closed=True, res=1)


with S.part(name="base trim"):
    band(.0322, -.001, .053)
    band(.0952, -.0112, .048, .0026)
with S.part(name="plaque"):
    q = [(-.052, .049), (.052, .049), (.052, .079), (-.052, .079)]
    printed([([(x, y, BZ + .0014) for x, y in q], [(0, 0), (1, 0), (1, 1), (0, 1)])], "", "plaque")
    S.plate([(-.056, .046), (.056, .046), (.056, .082), (-.056, .082)], [], .0016, (0, 0, BZ - .0006), "", "nickel", .0006)
    S.tube([(x, y, BZ + .0014) for x, y in soften([(-.0545, .0475), (.0545, .0475), (.0545, .0805), (-.0545, .0805)], {0: .006, 1: .006, 2: .006, 3: .006})], .0018, "", "nickel", seg=6, closed=True, res=1)
    for x in (-.062, .062):
        S.screw((x, .064, BZ + .0002), .0042, "", "nickel", "Z", turn=int(rng.integers(0, 180)))
# the spirit level on the deck
with S.part(name="spirit level"):
    ring([(.0125, .100), (.0185, .100), (.0185, .106), (.0165, .1085), (.0125, .107)], (.176, 0, .040), "", "nickel", 24)
    S.lathe([(0, .1032), (.0128, .1032), (.0128, .1046), (0, .1046)], (.176, 0, .040), "", "spirit", "Y", 24)
    S.lathe([(0, .1046), (.0022, .1049), (.0032, .1058), (.0022, .1068), (0, .107)], (.1745, 0, .0415), "", "bubble", "Y", 12)
    S.lathe([(.0125, .106), (.008, .1095), (0, .1105)], (.176, 0, .040), "", "glass", "Y", 24)

# honest chips in the enamel: a brown halo and the black iron in it
def chip(at, size, axis="Z", s=1):
    for k, mat, lift in ((1.0, "rust", .00025), (.52, "iron", .0005)):
        n = 11
        rr = [size * k * float(rng.uniform(.3, 1.5)) for _ in range(n)]
        pts = []
        for i, r in enumerate(rr):
            a = 2 * math.pi * i / n
            u, v = r * math.cos(a) * 1.5, r * math.sin(a)
            pts.append((at[0] + s * u, at[1] + v, at[2] + s * lift) if axis == "Z" else (at[0] + s * lift, at[1] + v, at[2] - s * u))
        printed([(pts, [(0, 0)] * n)], "", mat)


with S.part(name="chips", longest=.2):
    chip((-.166, .047, BZ), .0038)
    chip((-.153, .0425, BZ), .0017)
    chip((.163, .081, BZ), .0024)
    chip((.2245, .052, .030), .0034, "X")
    chip((-.2245, .078, -.020), .0028, "X")
    chip((PX - .037, PY - .022, .031), .0022)

# ── the pan on its stem ──
with S.part(name="pan boss"):
    ring([(.0165, .100), (.036, .100), (.040, .106), (.031, .108), (.026, .117), (.029, .121), (.027, .124), (.0165, .124)], (PANX, 0, 0), "", "enamel", 32)
    ring([(.0300, .1095), (.0335, .1095), (.0335, .1135), (.0300, .1135)], (PANX, 0, 0), "", "nickel", 32)
N = S.node("scale pan", (PANX, .175, 0))
with S.part(name="pan stem"):
    S.cyl(.0115, .064, (PANX, .117, 0), N, "steel", "Y", 16, .0008)
    S.lathe([(0, .1425), (.018, .1425), (.022, .1465), (.016, .1500), (0, .1500)], (PANX, 0, 0), N, "nickel", "Y", 24)
with S.part(name="pan spider"):
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        S.tube([(PANX + .012 * math.cos(a), .1455, .012 * math.sin(a)), (PANX + .045 * math.cos(a), .1468, .045 * math.sin(a)), (PANX + .072 * math.cos(a), .1505, .072 * math.sin(a))], [.0052, .0042, .0034], N, "nickel", seg=8, res=4)
with S.part(name="pan", longest=.045):
    ring([(.001, .1548), (.058, .1555), (.079, .1580), (.0905, .1660), (.0945, .1735), (.0985, .1762), (.1015, .1735), (.1000, .1708), (.0975, .1718), (.0942, .1665), (.0840, .1550), (.0600, .1515), (.001, .1508)], (PANX, 0, 0), N, "pan", 56)

# ── the works behind the rear door ──
B = S.node("works beam", (-.035, .062, -.072))
with S.part(name="beam"):
    for z in (-.078, -.066):
        S.box(.162, .0080, .0036, (-.049, .062, z), B, "steel", .0010)
    for x in (-.126, -.080, -.035, .028):
        S.cyl(.0042, .022, (x, .062, -.072), B, "brass", "Z", 12, .0006)
with S.part(name="poise weight"):
    S.lathe([(0, -.012), (.012, -.012), (.0155, -.009), (.0155, .009), (.012, .012), (0, .012)], (.006, .062, -.072), B, "brass", "X", 24)
    for x in (-.0002, .0122):
        ring([(.0150, -.0016), (.0168, -.0016), (.0168, .0016), (.0150, .0016)], (0, 0, 0), B, "brass", 20).data.transform(__import__("mathutils").Matrix.Translation((x, .062, -.072)) @ __import__("mathutils").Matrix.Rotation(math.pi / 2, 4, "Z"))
with S.part(name="tare screw"):
    S.cyl(.0024, .024, (.040, .062, -.072), B, "steel", "X", 8, .0004)
    for i in range(9):
        ring([(.0022, -.0005), (.0033, 0), (.0022, .0005)], (0, 0, 0), B, "steel", 10).data.transform(__import__("mathutils").Matrix.Translation((.031 + i * .0020, .062, -.072)) @ __import__("mathutils").Matrix.Rotation(math.pi / 2, 4, "Z"))
    S.cyl(.0075, .006, (.049, .062, -.072), B, "brass", "X", 14, .0008)
with S.part(name="link rod"):
    S.tube([(PANX, .062, -.072), (PANX, .065, -.040), (PANX, .066, 0)], .0028, B, "steel", seg=8, res=4)
    S.tube([(.022, .062, -.072), (.024, .076, -.064), (.030, .0835, -.050)], .0024, B, "steel", seg=8, res=4)
    S.cyl(.0085, .0024, (PANX, .0688, 0), B, "brass", "Y", 16, .0004)
with S.part(name="knife blocks"):
    for z in (-.089, -.055):
        S.box(.020, .014, .006, (-.035, .055, z), "", "iron", .0012)
        S.box(.030, .004, .012, (-.035, .0503, z), "", "iron", .0010)
        S.screw((-.046, .0524, z), .0028, "", "brass", "Y", turn=30)
    S.cyl(.0030, .040, (-.035, .0605, -.072), "", "steel", "Z", 10, .0004)
with S.part(name="oil damper"):
    S.lathe([(0, .042), (.022, .042), (.023, .045), (.019, .048), (.019, .066), (.022, .068), (.022, .071), (.006, .072), (.005, .074), (0, .074)], (-.092, .004, -.030), "", "brass", "Y", 32)
    for i in range(5):
        a = i * 2 * math.pi / 5
        S.screw((-.092 + .0135 * math.cos(a), .0758, -.030 + .0135 * math.sin(a)), .0026, "", "steel", "Y", turn=30 * i)
    S.cyl(.0030, .008, (-.092, .079, -.030), "", "steel", "Y", 8, .0004)
with S.part(name="return spring"):
    S.tube([(.034 + .0095 * math.cos(t), .0495 + .024 * t / (14 * math.pi), -.040 + .0095 * math.sin(t)) for t in np.linspace(0, 14 * math.pi, 140)], .0013, "", "steel", seg=6, res=1)
    for y in (.0492, .0745):
        S.cyl(.0118, .0026, (.034, y, -.040), "", "brass", "Y", 16, .0005)
    S.cyl(.0022, .012, (.034, .079, -.040), "", "steel", "Y", 8, .0004)

# ── the rear door on its hinge ──
HY, HZ = .0372, -BZ - .0056
R = S.node("rear door", (-.0375, HY, HZ))
with S.part(name="rear door", longest=.05):
    S.box(.207, .051, .0048, (-.0375, .0665, -BZ - .0028), R, "enamel", .0018)
    S.tube([(x, y, -BZ - .0056) for x, y in soften([(-.136, .0465), (.061, .0465), (.061, .0865), (-.136, .0865)], {0: .008, 1: .008, 2: .008, 3: .008})], .0017, R, "nickel", seg=6, closed=True, res=1)
    S.lathe([(0, 0), (.0085, 0), (.0095, .003), (.006, .005), (.0045, .009), (.0075, .012), (.006, .015), (0, .016)], (-.0375, .078, -BZ - .0052), R, "nickel", "Z", 24, rot=[("Y", 180)])
    for x in (-.112, .037):
        S.cyl(.0034, .030, (x, HY, HZ), R, "nickel", "X", 12, .0005)
with S.part(name="hinge knuckles"):
    for x in (-.136, -.088, .013, .061):
        S.cyl(.0034, .012, (x, HY, HZ), "", "nickel", "X", 12, .0005)
        S.box(.012, .0040, .0030, (x, HY - .0022, -BZ - .0017), "", "nickel", .0006)

# ── four levelling feet ──
for i, (x, z) in enumerate(((-.180, .072), (.180, .072), (-.180, -.072), (.180, -.072)), 1):
    F = S.node(f"levelling foot {i}", (x, .012, z))
    knurl = [((.0205 + (.0016 if k % 2 else 0)) * math.cos(k * math.pi / 18), (.0205 + (.0016 if k % 2 else 0)) * math.sin(k * math.pi / 18)) for k in range(36)]
    S.plate(knurl, [], .0105, (x, .0145, z), F, "nickel", .0006, rot=[("X", 90)], seg=1)
    S.lathe([(0, 0), (.0125, 0), (.015, .0022), (.011, .0045), (0, .0045)], (x, 0, z), F, "iron", "Y", 20)
    S.cyl(.0080, .022, (x, .024, z), F, "steel", "Y", 14, .0006)
    S.box(.011, .0012, .0032, (x + .010, .0148, z), F, "brass", .0004)
    S.lathe([(0, .0235), (.0165, .0235), (.0175, .027), (.014, .031), (0, .031)], (x, 0, z), "", "enamel", "Y", 24)

S.write(OUT / "counter_scale_mesh.js", longest=.06, reach=.045)
