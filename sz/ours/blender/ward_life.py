"""ward_life.py: what makes an Indian hospital ward lived in, four models in one run: the folding screen, the wall clock, the clay water pot on its stand, the enamel pedal bin (sz/ours/lib/hi/props/ward_*_mesh.js)."""
import math
import sys
from pathlib import Path

import shapes as S

OUT = Path(sys.argv[sys.argv.index("--") + 1])
P = S.part
PI = math.pi

# ── the folding screen: three frames of steel tube on castors, wires for the cloth above and below; leaf 1 and 3 swing on leaf 2 ──
S.reset()
W, H, R = .56, 1.62, .0125


def leaf(x0, node, wheels):
    a, b, y0 = x0 + R, x0 + W - R, .10
    c = .06
    pts = [(a, y0, 0), (a, H - c, 0), (a, H - c * .3, 0), (a + c * .3, H, 0), (a + c, H, 0), (b - c, H, 0), (b - c * .3, H, 0), (b, H - c * .3, 0), (b, H - c, 0), (b, y0, 0)]
    S.tube(pts, R, node, "paint", 16, res=3)
    for y in (.26, .30):
        S.cyl(R * (.85 if y < .28 else .4), b - a, ((a + b) / 2, y, 0), node, "paint" if y < .28 else "steel", "X", 16, .0008)
    S.cyl(.0035, b - a - .01, ((a + b) / 2, H - .07, 0), node, "steel", "X", 10, .0006)
    for x in wheels:
        S.tube([(x, y0 + .02, -.085), (x, y0 + .022, 0), (x, y0 + .02, .085)], .010, node, "paint", 12, res=2)
        for z in (-.085, .085):
            S.cyl(.011, .030, (x, y0 + .006, z), node, "steel", "Y", 16, .001)
            S.lathe([(0, -.010), (.026, -.010), (.0285, -.007), (.029, 0), (.0285, .007), (.026, .010), (0, .010)], (x, .029, z + .010), node, "rubber", "X", 28)
            for s in (-1, 1):
                S.box(.002, .050, .018, (x + s * .0125, .052, z + .006), node, "steel", .0006, seg=1)
            S.cyl(.0035, .032, (x, .029, z + .010), node, "steel", "X", 12, .0005)


leaf(-W / 2, "", (-W / 2 + R, W / 2 - R))
L1 = S.node("screen leaf left", (-W / 2 - .003, 0, .016))
L3 = S.node("screen leaf right", (W / 2 + .003, 0, .016))
leaf(-W / 2 - .006 - W, L1, (-W / 2 - .006 - W + R,))
leaf(W / 2 + .006, L3, (W / 2 + .006 + W - R,))
for n, x in ((L1, -W / 2 - .003), (L3, W / 2 + .003)):
    for y in (.45, 1.35):
        S.cyl(.0065, .055, (x, y, .016), n, "steel", "Y", 14, .001)
S.write(OUT / "ward_screen_mesh.js", longest=.35, reach=.06, rays=12)

# ── the wall clock: pressed-steel case with a stepped rim, domed glass, hands on one arbor; the middle of its back is the origin, it hangs on the wall behind it ──
S.reset()
with P(name="clock case", longest=.06):
    S.lathe([(0, 0), (.128, 0), (.134, .004), (.140, .016), (.150, .024), (.1565, .034), (.1570, .042), (.1530, .049), (.1450, .051), (.1400, .047), (.1370, .040), (.1365, .028), (0, .028)], (0, 0, 0), mat="case", axis="Z", seg=96)
with P(name="clock glass", longest=.05):
    S.lathe([(.1372, .0405), (.110, .0455), (.070, .0490), (.030, .0505), (0, .0508)], (0, 0, 0), mat="glass", axis="Z", seg=64)
hd = [("hour hand", .068, .0058, .0300), ("minute hand", .104, .0042, .0325), ("second hand", .110, .0011, .0350)]
for nm, l, w, z in hd:
    N = S.node(nm, (0, 0, z), alone=True)
    if w > .002:
        S.plate([(-w * .55, -.018), (w * .55, -.018), (w * .8, l * .55), (w, l * .72), (0, l), (-w, l * .72), (-w * .8, l * .55)], [], .0010, (0, 0, z), N, "hand", .0002, seg=1)
        S.cyl(.0080 if l < .08 else .0065, .0016, (0, 0, z + .0006), N, "hand", "Z", 28, .0003)
    else:
        S.plate([(-w * 1.8, -.032), (w * 1.8, -.032), (w, l), (-w, l)], [], .0007, (0, 0, z), N, "second", .0001, seg=1)
        S.cyl(.0050, .0022, (0, 0, z + .0008), N, "second", "Z", 24, .0004)
S.write(OUT / "ward_clock_mesh.js", longest=.05, reach=.03, rays=12)

# ── the water pot: a clay matka with a brass tap on a round iron stand, a steel plate for a lid, a steel tumbler upside down on it ──
S.reset()
with P(name="pot stand", longest=.2):
    for y, r in ((.555, .128), (.20, .165)):
        S.tube([(r * math.cos(2 * PI * i / 32), y, r * math.sin(2 * PI * i / 32)) for i in range(32)], .0062, mat="iron", seg=12, closed=True, res=1)
    for i in range(4):
        a = PI / 4 + i * PI / 2
        S.tube([((.130 + .042 * t) * math.cos(a), .600 - .600 * t, (.130 + .042 * t) * math.sin(a)) for t in (0, .35, .7, 1)], .0068, mat="iron", seg=12, res=2)
        S.cyl(.0105, .012, (.172 * math.cos(a), .006, .172 * math.sin(a)), mat="rubber", seg=20, bevel=.002)
prof = [(0, .432), (.050, .436), (.095, .455), (.135, .492), (.160, .540), (.168, .590), (.158, .640), (.128, .684), (.092, .708), (.078, .720), (.076, .734), (.084, .746), (.096, .752), (.098, .758), (.092, .762), (.080, .758), (.068, .742), (.066, .722), (.080, .700), (.060, .690), (0, .688)]


def smooth(p, k=3):
    q = []
    for i in range(len(p) - 1):
        a, b, c, d = (p[max(0, min(len(p) - 1, j))] for j in (i - 1, i, i + 1, i + 2))
        for t in range(k):
            t /= k
            q.append(tuple(.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3) for n in (0, 1)))
    return [(max(0, r), y) for r, y in q] + [p[-1]]


with P(name="clay pot", longest=.08):
    S.lathe(smooth(prof[:16]) + prof[16:], (0, 0, 0), mat="clay", seg=72)
    for y, r in ((.668, .1445), (.676, .1385)):   # two lines cut while it turned
        S.tube([(r * math.cos(2 * PI * i / 40), y, r * math.sin(2 * PI * i / 40)) for i in range(40)], .0016, mat="clay_dark", seg=6, closed=True, res=1)
with P(name="pot tap"):
    S.cyl(.019, .010, (0, .505, .150), mat="brass", axis="Z", seg=28, bevel=.002)
    S.tube([(0, .505, .145), (0, .505, .190), (0, .503, .206), (0, .492, .214), (0, .474, .215)], [.0090, .0090, .0090, .0085, .0080], mat="brass", seg=20)
    S.cyl(.0105, .008, (0, .474, .215), mat="brass", seg=24, bevel=.0015)
    S.cyl(.0088, .026, (0, .521, .190), mat="brass", seg=20, bevel=.0015)
T = S.node("tap key", (0, .536, .190), alone=True)
S.cyl(.0060, .012, (0, .540, .190), T, "brass", seg=16, bevel=.001)
S.tube([(-.024, .549, .190), (-.012, .5465, .190), (0, .546, .190), (.012, .5465, .190), (.024, .549, .190)], [.0058, .0038, .0046, .0038, .0058], T, "brass", 14, res=2)
L = S.node("pot lid", (0, .763, 0), alone=True)
S.lathe([(0, .7635), (.080, .7635), (.092, .7650), (.112, .7700), (.1155, .7722), (.1165, .7738), (.1150, .7746), (.111, .7726), (.091, .7672), (.080, .7655), (0, .7655)], (0, 0, 0), L, "steel", seg=72)
S.lathe([(.0375, .7660), (.0385, .7664), (.0384, .7680), (.0340, .8080), (.0315, .8520), (.0302, .8560), (.0270, .8575), (.0004, .8570), (.0004, .8560), (.0265, .8562), (.0302, .8510), (.0328, .8080), (.0372, .7680), (.0370, .7664)], (.022, 0, .010), L, "steel", seg=56)
S.write(OUT / "ward_water_mesh.js", longest=.12, reach=.06, rays=14)

# ── the pedal bin: white enamel, a rolled rim, a domed lid that the pedal lifts ──
S.reset()
with P(name="bin body", longest=.10):
    S.lathe([(0, .012), (.118, .012), (.124, .006), (.129, .008), (.131, .016), (.137, .200), (.1405, .345), (.1445, .350), (.1455, .355), (.1440, .360), (.1390, .360), (.1375, .345), (.1340, .200), (.1280, .024), (0, .024)], (0, 0, 0), mat="enamel", seg=80)
with P(name="bin fittings"):
    S.box(.030, .046, .014, (0, .332, -.151), mat="iron", bevel=.002)
    S.cyl(.0045, .076, (0, .352, -.158), mat="steel", axis="X", seg=14, bevel=.001)
    S.box(.040, .020, .024, (0, .012, .130), mat="iron", bevel=.002)
    for s in (-1, 1):
        S.cyl(.006, .010, (s * .1455, .300, 0), mat="steel", axis="X", seg=16, bevel=.0015)
    S.tube([(-.1480, .300, 0), (-.158, .285, .060), (-.120, .262, .132), (0, .250, .172), (.120, .262, .132), (.158, .285, .060), (.1480, .300, 0)], .0030, mat="steel", seg=10, res=5)
LID = S.node("bin lid", (0, .352, -.158), alone=True)
S.lathe([(.1480, .3560), (.1505, .3580), (.1495, .3660), (.1380, .3800), (.105, .3960), (.055, .4050), (.0004, .4075), (.0004, .4055), (.054, .4030), (.104, .3940), (.1365, .3780), (.1475, .3650), (.1482, .3590)], (0, 0, 0), LID, "enamel", seg=80)
S.lathe([(0, .4065), (.010, .4065), (.011, .412), (.017, .418), (.018, .424), (.013, .430), (0, .431)], (0, 0, 0), LID, "black", seg=28)
S.box(.046, .020, .012, (0, .3600, -.1560), LID, "iron", .002)
PD = S.node("bin pedal", (0, .020, .128), alone=True)
S.tube([(-.016, .020, .128), (-.016, .018, .165), (-.022, .016, .188)], .0040, PD, "steel", 12)
S.tube([(.016, .020, .128), (.016, .018, .165), (.022, .016, .188)], .0040, PD, "steel", 12)
S.box(.062, .007, .034, (0, .0155, .196), PD, "black", .003)
S.write(OUT / "ward_bin_mesh.js", longest=.10, reach=.05, rays=14)
