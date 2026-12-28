"""hostel_drone.py: a quadcopter .69 m over its turning blades that a student built at home: orange hood and white belly over a plywood plate, four square aluminium arms, battery in a strap, a torch as its front lamp;
and what it was mended with: a kitchen ladle for the snapped arm (its bowl is the foot), a table fan's blades, an umbrella rib with black umbrella cloth, a bicycle bell, blue tape. A paper tag on a thread.
Front = +Z, y = 0 the ground. Corner 1 front right (+X), 2 front left, 3 back left, 4 back right. Output hostel_drone_mesh.js; module lib/hi/props/hostel_drone.js."""
import math
import random
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from mathutils import Vector as V

OUT = Path(sys.argv[-1])
S.reset()
TAU, C45 = 2 * math.pi, math.sqrt(.5)
MO, RR_ = .215, .304          # the motors stand at +-.215 in x and z, .304 from the middle
CORNER = {1: (1, 1), 2: (-1, 1), 3: (-1, -1), 4: (1, -1)}
HX, HZ, YS = .085, .115, .139     # the hull: half width, half length, the height of its seam
rnd = random.Random(4)


def at(i, r, y, side=0.0):
    """a point r from the middle along arm i, y high, `side` metres across it"""
    x, z = CORNER[i]
    return (x * C45 * r - z * C45 * side, y, z * C45 * r + x * C45 * side)


def loop(k, y, n=56, e=2.6):
    """an oblong with round corners, k = 1 at the hull's widest"""
    out = []
    for j in range(n):
        a = TAU * j / n
        c, s = math.cos(a), math.sin(a)
        q = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
        out.append((HX * k * q * c, y, HZ * k * q * s))
    return out


def dome(x, z, H=.047, e=2.6):
    s = (abs(x / HX) ** e + abs(z / HZ) ** e) ** (1 / e)
    return YS + .001 + H * max(0, 1 - s * s) ** .42


# ── hood (orange, on two hinges behind) and belly (white) ──
HD = S.node("hood", (0, YS + .001, -.1190))
A = [math.radians(v) for v in (2, 12, 24, 36, 48, 58, 67, 75, 82, 87, 90)]
with S.part(longest=.020):
    top = [loop(math.sin(a), YS + .001 + .047 * max(0, math.cos(a)) ** .84) for a in A]
    P.shell(top + [loop(.978 * math.sin(a), YS + .001 + .0447 * max(0, math.cos(a)) ** .84) for a in reversed(A)], HD, "orange")
    low = [loop(math.sin(a) ** .8, YS - .041 * max(0, math.cos(a)) ** .5) for a in A]
    P.shell(low + [loop(.978 * math.sin(a) ** .8, YS - .0385 * max(0, math.cos(a)) ** .5) for a in reversed(A)], "", "white")
P.surface(lambda u, v: ((u - .5) * .030, dome((u - .5) * .030, -.098 + v * .196) + .0007, -.098 + v * .196), 6, 40, .0009, HD, "white", name="painted stripe")
for x in (-.034, .034):
    S.cyl(.0022, .020, (x, YS + .001, -.1190), HD, "brass", "X", 16, .0004)
    S.box(.018, .0100, .0012, (x, YS - .0070, -.1182), "", "brass", .0003)
    P.screw((x, YS - .0072, -.1188), .0017, "", "steel", "-Z", 30 + 400 * x)
S.box(.016, .012, .0030, (0, YS + .0010, .1168), "", "rubber", .0008)      # the rubber catch in front

# ── the inside: plywood plate, circuit board, four speed controllers, wires ──
S.plate([(p[0], p[2]) for p in loop(.90, 0)], [[(.004 * math.cos(TAU * i / 16) + x, .004 * math.sin(TAU * i / 16) + z) for i in range(16)] for x in (-.050, .050) for z in (-.030, .030)], .0030, (0, .1160, 0), "", "ply", .0004, rot=[("X", -90)])
with S.part(name="circuit board"):
    S.box(.050, .0016, .064, (0, .1330, .006), "", "board", .0002)
for x in (-.021, .021):
    for z in (-.021, .033):
        S.cyl(.0024, .0140, (x, .1255, z), "", "brass", "Y", 6, .0002)
        P.screw((x, .1338, z), .0021, "", "steel", "Y", 40 * x * 100)
with S.part(name="chips"):
    for x, z, w, d, h in ((0, .010, .014, .014, .0022), (-.014, .026, .008, .006, .0018), (.013, -.010, .007, .010, .0020), (.004, .030, .010, .004, .0060), (-.013, -.008, .009, .005, .0026)):
        S.box(w, h, d, (x, .1338 + h / 2, z), "", "chip", .0003)
S.cyl(.0042, .0110, (.016, .1393, .020), "", "blue_can", "Y", 24, .0006)
with S.part(name="pin row"):
    for i in range(8):
        S.box(.0007, .0070, .0007, (-.0220, .1373, -.012 + i * .0026), "", "brass", 0)
S.box(.022, .0070, .034, (0, .1225, -.060), "", "white_box", .0010)      # the receiver
for i, (sx, sz) in CORNER.items():
    with S.part(name=f"speed controller {i}"):
        S.box(.017, .0068, .030, (sx * .046, .1224, sz * .026), "", "shrink", .0018)
    for k, m in enumerate(("wire_red", "wire_black", "wire_yellow")):
        o = (k - 1) * .0034
        S.tube([(sx * .046 + o, .1240, sz * .040), (sx * .050 + o, .1300, sz * .054), (sx * (.058 + .4 * o), .1330, sz * .064), (sx * .0655 + o * .5, .1300, sz * .0700 - o * .5)], .0011, "", m, 8, res=6)
    S.tube([(sx * .044, .1240, sz * .012), (sx * .036, .1320, sz * .008), (sx * .024, .1365, sz * .006 + .004), (sx * .0195, .1345, sz * .006 + .004)], .0009, "", "wire_white", 8, res=6)
S.tube([(.006, .1230, -.076), (.012, .1330, -.092), (.022, .1310, -.110), (.030, .1330, -.128), (.040, .1230, -.170), (.046, .1010, -.200)], .0008, "", "wire_black", 8, res=8)      # the aerial hangs out behind

# ── battery in its strap under the belly ──
BY = .0776
BT = S.node("battery", (0, BY, 0))
with S.part(name="battery pack"):
    S.box(.0460, .0350, .1100, (0, BY, 0), BT, "pack", .0050, seg=5)
with S.part(name="battery band"):
    S.box(.0464, .0354, .0260, (0, BY, .020), BT, "band", .0051, seg=5)
for s, m in ((-1, "wire_red"), (1, "wire_black")):
    S.tube([(s * .006, BY + .006, -.053), (s * .006, BY + .007, -.066), (s * .010, BY + .001, -.078), (s * .005, BY - .006, -.088)], .0019, BT, m, 10, res=8)
S.box(.017, .0085, .0150, (0, BY - .0070, -.0930), BT, "plug", .0012)


def band(cx, cy, cz, d, hx, hy, w, t, node, mat, r=.004, twist=0.0, n=6):
    """a flat band w wide round a square section: d = its axis (level), hx across, hy up"""
    d = V(d).normalized()
    s = V((0, 1, 0)).cross(d).normalized()
    c = V((cx, cy, cz))
    rings = []
    for a, k in ((-w / 2, 0), (-w / 2, t), (w / 2, t), (w / 2, 0)):
        o = P.rounded(hx + k, hy + k, r + k, 0, n)
        rings.append([c + s * x + V((0, 1, 0)) * y + d * (a + twist * x + .5 * twist * y) for x, y in o])
    bm = bmesh.new()
    R = [[bm.verts.new(p) for p in q] for q in rings]
    m = len(R[0])
    for a, b in zip(R, R[1:] + R[:1]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    return S._add(S._from_bm(bm), node, mat, angle=50)


for z in (-.030, .036):
    with S.part(name=f"strap {1 if z < 0 else 2}"):
        band(0, BY + .0004, z, (0, 0, 1), .0246, .0192, .016, .0015, "", "strap", .0060)
        S.box(.020, .0022, .0170, (.012, BY - .0196, z + .0004), "", "strap", .0006)
    S.box(.0030, .0150, .0210, (.0268, BY, z), "", "chip", .0008)      # its buckle

# ── the front lamp: the head of a pocket torch ──
LY, LZ = .1240, .1140
S.lathe([(0, 0), (.0110, 0), (.0125, .0040), (.0128, .0140), (.0165, .0200), (.0172, .0215), (.0172, .0280), (.0160, .0292), (.0150, .0286), (.0150, .0262)], (0, LY, LZ - .010), "", "lampcase", "Z", 64)
S.lathe([(.0148, .0262), (.0118, .0215), (.0070, .0180), (.0030, .0170), (0, .0170)], (0, LY, LZ - .010), "", "mirror", "Z", 64)
with S.part(name="lamp bulb"):
    S.lathe([(0, .0170), (.0022, .0172), (.0028, .0200), (.0020, .0225), (0, .0232)], (0, LY, LZ - .010), "", "bulb", "Z", 24)
with S.part(name="lamp glass"):
    S.lathe([(0, .0276), (.0080, .0273), (.0149, .0264), (.0149, .0254), (.0080, .0262), (0, .0265)], (0, LY, LZ - .010), "", "lens", "Z", 48)


# ── arms, motors, legs ──
def arm(i, r0, r1, node="", torn=0):
    """a square tube along arm i; torn = +1 / -1: that end is snapped off, its edge jagged"""
    hw = .0066
    ring = P.rounded(hw, hw, .0014, 0, 3)
    bore = P.rounded(hw - .0012, hw - .0012, .0006, 0, 3)
    n = len(ring)
    jag = [rnd.uniform(-.004, .006) for _ in range(n)]
    rs = [r0 + (r1 - r0) * k / 8 for k in range(9)]

    def row(sec, r, end):
        return [at(i, r + (jag[j] if torn == end else 0), .1250 + y, x) for j, (x, y) in enumerate(sec)]
    rows = [row(ring, r, -1 if k == 0 else 1 if k == 8 else 0) for k, r in enumerate(rs)] + [row(bore, r, -1 if k == 8 else 1 if k == 0 else 0) for k, r in enumerate(reversed(rs))]
    rows[9:] = [row(bore, r, 1 if k == 0 else -1 if k == 8 else 0) for k, r in enumerate(reversed(rs))]
    bm = bmesh.new()
    Rw = [[bm.verts.new(p) for p in q] for q in rows]
    for a, b in zip(Rw, Rw[1:] + Rw[:1]):
        for j in range(n):
            bm.faces.new([a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]])
    S._add(S._from_bm(bm), node, "alu", angle=50)


def leg(i, node=""):
    P.sweep(P.path([at(i, .300, .1180), at(i, .304, .1080), at(i, .322, .0300), at(i, .3235, .0090)], .02, 8), .0030, node, "white", 14)
    S.lathe([(0, 0), (.0070, .0004), (.0092, .0030), (.0092, .0090), (.0066, .0140), (.0034, .0156), (0, .0156)], at(i, .3235, 0), node, "rubber", "Y", 28)


def motor(i, y, node):
    p = at(i, RR_, y)
    q = lambda h: (p[0], y + h, p[2])
    S.lathe([(0, 0), (.0190, 0), (.0196, .0008), (.0190, .0024), (0, .0024)], q(0), node, "alu", "Y", 40)
    S.lathe([(0, .0024), (.0132, .0024), (.0138, .0032), (.0138, .0056), (0, .0056)], q(0), node, "motor_low", "Y", 48)
    with S.part(name=f"windings {i}"):
        for k in range(9):
            a = TAU * k / 9
            S.cyl(.0034, .0060, (p[0] + .0086 * math.cos(a), y + .0086, p[2] + .0086 * math.sin(a)), node, "copper", "Y", 10, .0008)
    S.lathe([(.0121, .0118), (.0121, .0074), (.0140, .0074), (.0140, .0200), (.0126, .0222), (.0040, .0230), (0, .0230)], q(0), node, "motor_top", "Y", 56)
    S.cyl(.0019, .0100, q(.0275), node, "steel", "Y", 16, .0003)
    for k in (0, 1):
        P.screw((p[0] + (.0160 if k else -.0160), y + .0024, p[2]), .0016, node, "steel", "Y", 50 * i + 70 * k)


for i in (2, 3, 4):
    arm(i, .080, .312)
    motor(i, .1318, "")
for i in (3, 4):
    leg(i)
arm(1, .080, .166, "", 1)                                     # what is left of the snapped arm
BA = S.node("broken arm end", at(1, .3235, 0))      # the snapped piece with its leg: it stands on the ground on its foot, its torn end down
arm(1, .172, .312, BA, -1)
leg(1, BA)
M1 = S.node("motor 1", at(1, RR_, .1360))
motor(1, .1360, M1)


# ── rotors: two twisted blades, front to back pairs turn against each other ──
def rotor(i, y, node, turn, way):
    p = at(i, RR_, y)
    R = .130

    def blade(half):
        def f(u, v):
            r = .010 + (R - .010) * u
            s = v - .5
            c = (.0120 + .0160 * math.sin(math.pi * min(1, u * 1.18 + .06)) ** .9) * max(.02, 1 - max(0, (u - .86) / .14) ** 2.4) ** .5
            b = math.radians(34 - 25 * u ** .7)
            x, yy, z = r, way * s * c * math.sin(b) + .0016 * (1 - 4 * s * s), s * c * math.cos(b) - way * .0
            a = turn + (math.pi if half else 0)
            return (p[0] + x * math.cos(a) - z * math.sin(a), y + yy, p[2] + x * math.sin(a) + z * math.cos(a))
        return f
    with S.part(name=f"blades {i}", longest=.02):
        for h in (0, 1):
            P.surface(blade(h), 34, 8, lambda u, v: .0007 + .0016 * (1 - u) + .0007 * (1 - (2 * v - 1) ** 2), node, "prop")
    S.lathe([(0, -.0040), (.0088, -.0040), (.0096, -.0030), (.0096, .0030), (.0086, .0042), (0, .0042)], p, node, "prop", "Y", 36)
    S.lathe([(0, .0042), (.0050, .0042), (.0050, .0050), (.0038, .0058), (.0032, .0100), (.0016, .0116), (0, .0118)], p, node, "steel", "Y", 6)


YR = .1318 + .0320
for i, y, turn, way in ((1, .1360 + .0320, math.radians(80), 1), (3, YR, math.radians(8), 1), (4, YR, math.radians(-48), -1)):
    N = S.node(f"rotor {i}", at(i, RR_, y), parent=M1 if i == 1 else "")
    rotor(i, y, N, turn, way)

# ── the repair, 1: the ladle. Its flat handle is the arm, it is bent down behind the motor, the bowl stands on the ground ──
LA = S.node("ladle arm", at(1, .110, .1332))
BR, BC = .0370, .3260
w0 = P.path([V((r, y, 0)) for r, y in ((.108, .1339), (.334, .1339), (.3640, .1180), (.3680, .0700), (BC + .0404, .0440), (BC + .0403, .0360), (BC + .0375, .0248))], .026, 10)   # outside the bowl all the way: over the rim it never goes
way = [0]
for a, b in zip(w0, w0[1:]):
    way.append(way[-1] + (b - a).length)


def along(u):
    d = u * way[-1]
    for k in range(len(w0) - 1):
        if d <= way[k + 1]:
            return w0[k].lerp(w0[k + 1], (d - way[k]) / (way[k + 1] - way[k]))
    return w0[-1]


def hw(u):
    d = u * way[-1]
    e = way[-1] - d   # both ends are round
    return max(.0012, min(.0088, math.sqrt(max(0, .0088 ** 2 - max(0, .0088 - d) ** 2)))) * (1 - .30 * max(0, min(1, (d - .24) / .09))) * max(.2, math.sqrt(max(0, 1 - max(0, 1 - e / .0062) ** 2)))


with S.part(name="ladle handle", longest=.02):
    P.surface(lambda u, v: at(1, along(u).x, along(u).y, (.5 - v) * 2 * hw(u)), 90, 8, .0021, LA, "ladle")
with S.part(name="ladle bowl", longest=.014):
    B = [math.radians(a) for a in (2, 10, 20, 32, 44, 56, 68, 80, 90)]
    c = at(1, BC, .0370)
    ringed = lambda r, y: [(c[0] + r * math.cos(TAU * j / 64), y, c[2] + r * math.sin(TAU * j / 64)) for j in range(64)]
    P.shell([ringed(BR * math.sin(a), .0370 - .0370 * math.cos(a)) for a in B] + [ringed(BR + .0008, .0380), ringed(BR - .0006, .0386)] + [ringed((BR - .0014) * math.sin(a), .0370 - .0356 * math.cos(a)) for a in reversed(B)], LA, "ladle")
for side in (-.0030, .0030):   # two rivets hold the handle on the outside of the bowl
    o, n_ = V(at(1, BC + .0393, .0318, side)), V(at(1, .970, -.243))
    t1 = V(at(1, 0, 0, 1)); t2 = n_.cross(t1)
    with S.part(name=f"ladle rivet {1 if side < 0 else 2}"):
        P.shell([[tuple(o + n_ * h + (t1 * math.cos(TAU * j / 24) + t2 * math.sin(TAU * j / 24)) * q) for j in range(24)] for q, h in ((.0004, -.0012), (.0017, -.0012), (.0017, .0002), (.0014, .0007), (.0008, .0010), (.0002, .0011))], LA, "steel")


# ── 2: the blades of a table fan, three broad ones ──
F2 = S.node("fan rotor", at(2, RR_, YR))
f0 = at(2, RR_, YR)


def fan(k):
    def f(u, v):
        r = .0150 + .0850 * u
        s = v - .5
        a = TAU * k / 3 + .35 + s * math.radians(84) * (.62 + .38 * math.sin(math.pi * min(1, .15 + u * .8))) * (1 - .32 * max(0, (u - .75) / .25) ** 2) + .25 * u
        return (f0[0] + r * math.cos(a), YR + .0040 - s * .0240 * (.55 + .45 * u) + .003 * u * u, f0[2] + r * math.sin(a))
    return f


with S.part(name="fan blades", longest=.014):
    for k in range(3):
        P.surface(fan(k), 20, 16, .0016, F2, "fan")
S.lathe([(0, .0140), (.0100, .0138), (.0160, .0120), (.0182, .0080), (.0186, -.0050), (.0174, -.0050), (.0170, .0074), (.0060, .0100), (.0060, -.0030), (0, -.0030)], f0, F2, "fan", "Y", 56)
P.screw((f0[0], YR + .0138, f0[2]), .0042, F2, "steel", "Y", 25)

# ── 3: the umbrella rib with a piece of black umbrella cloth as a foot ──
UF = S.node("umbrella foot", at(2, .304, .1180))
rib = [at(2, .304, .1290), at(2, .3060, .1000), at(2, .3150, .0500), at(2, .3200, .0060)]
P.sweep(P.path(rib, .02, 8), .0021, UF, "rib", 12)
P.sweep(P.path([at(2, .2520, .1180, .0), at(2, .2560, .1080, .0), at(2, .3140, .0560, .0)], .012, 8), .0016, UF, "rib", 12)
S.cyl(.0034, .0060, at(2, .3142, .0555), UF, "rib", "X", 16, .0006, rot=[("Y", 45)])
fc = at(2, .3195, 0)


def cloth(u, v):
    a = TAU * u
    k = v ** 1.25
    r = .0040 + .0330 * k * (1 + .20 * math.sin(6 * a + 1.0) * v + .07 * math.sin(13 * a) * v)
    y = .0500 - .0470 * v ** .92 + .0050 * v * max(0, math.sin(6 * a + 1.0)) - .0012 * v
    b = at(2, .3150 + .0045 * v, 0)
    return (b[0] + r * math.cos(a), max(.0016, y), b[2] + r * math.sin(a))


with S.part(name="umbrella cloth", longest=.012):
    P.surface(cloth, 96, 14, -.0010, UF, "cloth", uv=lambda u, v: (u * .16, v * .06))
with S.part(name="cloth pad"):
    S.lathe([(0, .0004), (.0130, .0008), (.0175, .0040), (.0150, .0100), (.0070, .0160), (0, .0180)], fc, UF, "cloth", "Y", 32)
with S.part(name="thread round the cloth"):
    for k in range(5):
        b = at(2, .3150, .0470 + .0014 * k)
        P.sweep([(b[0] + .0052 * math.cos(TAU * j / 24), b[1] + .0003 * math.sin(5 * j), b[2] + .0052 * math.sin(TAU * j / 24)) for j in range(24)], .0008, UF, "thread", 6, closed=True)

# ── 4: the bicycle bell on the hood ──
by = dome(0, .010) + .0010
BL = S.node("bicycle bell", (0, by, .010), parent=HD)
S.lathe([(0, 0), (.0180, 0), (.0200, .0010), (.0200, .0030), (.0150, .0042), (.0060, .0046), (0, .0046)], (0, by, .010), BL, "bellmetal", "Y", 56)
S.cyl(.0042, .0230, (0, by + .0155, .010), BL, "steel", "Y", 20, .0006)
with S.part(name="bell cup"):
    D = [math.pi / 2 * n / 14 for n in range(1, 15)]
    cup = [(.0268 * math.sin(a), .0080 + .0205 * math.cos(a) ** .82 if a < 1.57 else .0080) for a in D] + [(.0276, .0072), (.0270, .0066)] + [(.0256 * math.sin(a), .0080 + .0192 * math.cos(a) ** .82 if a < 1.57 else .0078) for a in reversed(D)]
    P.shell([[(r * math.cos(TAU * j / 72), by + y + .0030, .010 + r * math.sin(TAU * j / 72)) for j in range(72)] for r, y in cup], BL, "bellmetal")
S.lathe([(0, .0300), (.0056, .0312), (.0060, .0326), (.0046, .0342), (0, .0346)], (0, by, .010), BL, "bellmetal", "Y", 32)
ST = S.node("bell striker", (.0165, by + .0036, .0135), parent=BL)
P.sweep(P.path([(.0165, by + .0060, .0135), (.0300, by + .0060, .0190), (.0400, by + .0080, .0270)], .006, 6), .0014, ST, "steel", 10)
S.lathe([(0, -.0014), (.0050, -.0012), (.0058, 0), (.0050, .0014), (0, .0018)], (.0412, by + .0084, .0280), ST, "steel", "Y", 24)
S.cyl(.0024, .0034, (.0165, by + .0056, .0135), ST, "steel", "Y", 14, .0004)

# ── 5: blue tape ──
TP = S.node("blue tape", at(1, .140, .1290))
d1, d2 = V((C45, 0, C45)), V((-C45, 0, C45))
for k, (r, w, tw) in enumerate(((.121, .0180, .10), (.135, .0185, -.14), (.148, .0180, .06), (.160, .0160, -.10))):
    with S.part(name=f"tape {k + 1}"):
        p = at(1, r, .1262)
        band(*p, d1, .0092 + .0003 * (k % 2), .0104 + .0003 * (k % 2), w, .0005, TP, "tape", .0022, tw)
with S.part(name="tape 5"):
    band(*at(1, .272, .1335), d1, .0094, .0021, .0150, .0005, TP, "tape", .0009, .12)
T2 = S.node("blue tape on the rib", at(2, .285, .1250))
for k, (r, tw) in enumerate(((.2640, .12), (.2800, -.10))):
    with S.part(name=f"tape {k + 6}"):
        band(*at(2, r - .010, .1238), d2, .0072 + .0003 * k, .0090, .0150, .0005, T2, "tape", .0020, tw)
T3 = S.node("blue tape on the hood", (0, dome(0, .010), .010), parent=BL)
for k, (q, l, w, cz) in enumerate(((.30, .064, .0170, .026), (-.24, .060, .0170, -.006))):
    with S.part(name=f"tape {k + 8}", longest=.02):
        def f(u, v, q=q, l=l, w=w, cz=cz, k=k):
            a, b = (u - .5) * 2 * l, (v - .5) * w
            x, z = a * math.cos(q) - b * math.sin(q), cz + a * math.sin(q) + b * math.cos(q)
            g = math.hypot(x, z - .010)
            return (x, dome(x, z) + .0012 + .0006 * k + .0030 * max(0, min(1, (.0235 - g) / .004)), z)
        P.surface(lambda u, v, f=f: f(1 - u, v), 44, 6, .0006, T3, "tape")

# ── the paper tag on its thread, below the lamp ──
TG = S.node("tag on its thread", (0, .1070, .1290))
with S.part(name="tag", longest=.02):
    P.surface(lambda u, v: ((u - .5) * .160, .1030 - .0900 * v, .1290 + .0026 * math.sin(math.pi * u) * v + .0010 * math.sin(5 * u + 3 * v)), 28, 16, .0005, TG, "paper", uv=lambda u, v: (u, 1 - v))
with S.part(name="thread"):
    P.sweep(P.path([(-.003, .0985, .1300), (-.0015, .1050, .1302), (0, .1095, .1290), (.0015, .1050, .1278), (.003, .0985, .1278)], .003, 5), .0005, TG, "thread", 6)
S.lathe([(.0018, 0), (.0036, 0), (.0038, .0005), (.0034, .0009), (.0018, .0008), (.0018, 0)], (0, .0975, .1300), TG, "brass", "Z", 24)
P.bounds()
S.write(OUT / "hostel_drone_mesh.js", longest=.05, reach=.05)
