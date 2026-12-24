"""cash_register.py: the ornate brass cash register, metres, the clerk's side to +Z. Output cash_register_mesh.js; the module is lib/en/props/cash_register.js."""
import math
import sys
import tempfile
from pathlib import Path

import numpy as np
import shapes as S

OUT = Path(sys.argv[-1])
S.reset()
W = .215   # half the width of the case


def curve(pts, n=9):
    """Catmull-Rom through points, n steps each"""
    p = np.array(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(q) for q in [*out, p[-2]]]


# ── the foot: feet, a moulded skirt, the drawer's housing, the marble shelf ──
for x in (-.185, .185):
    for z in (-.16, .16):
        S.lathe([(0, 0), (.016, 0), (.02, .004), (.017, .01), (.022, .016), (0, .016)], (x, 0, z), mat="iron")
S.box(.462, .02, .43, (0, .026, 0), bevel=.007)
S.box(.446, .012, .414, (0, .041, 0), bevel=.005)
for s in (-1, 1):
    S.box(.01, .092, .392, (s * .212, .089, -.004), bevel=.002)
S.box(.42, .092, .01, (0, .089, -.196), bevel=.002)
S.box(.446, .01, .414, (0, .139, 0), bevel=.004)
S.box(.456, .017, .424, (0, .1525, 0), mat="marble", bevel=.005)
S.box(.4, .004, .37, (0, .046, -.01), mat="walnut", bevel=.001)
# rails round the drawer's mouth
S.box(.42, .008, .012, (0, .049, .192), bevel=.002)
S.box(.42, .008, .012, (0, .13, .192), bevel=.002)

# ── the drawer: cast front, walnut box, five coin bowls, four note bays with their clips ──
D = S.node("register drawer", (0, .0895, .198))
S.plate([(-.2, -.036), (.2, -.036), (.2, .036), (-.2, .036)], [], .012, (0, .0895, .188), D, bevel=.003)
S.plate([(-.192, -.0305), (.192, -.0305), (.192, .0305), (-.192, .0305)], [], .0012, (0, .0895, .2), D, "frieze", 0, uv=("plane", 0, -.192, .192, 1, .059, .12))
S.box(.392, .004, .35, (0, .055, .012), D, "walnut", .001)
for s in (-1, 1):
    S.box(.006, .052, .35, (s * .193, .081, .012), D, "walnut", .0015)
S.box(.38, .052, .006, (0, .081, -.16), D, "walnut", .0015)
S.box(.38, .044, .005, (0, .077, .07), D, "walnut", .0015)
for x in (-.095, 0, .095):
    S.box(.005, .044, .225, (x, .077, -.045), D, "walnut", .0015)
for i, x in enumerate((-.152, -.076, 0, .076, .152)):   # turned coin bowls
    S.lathe([(.0, .008), (.016, .01), (.028, .02), (.0335, .038), (.0365, .038), (.0365, .001), (0, .001)], (x, .057, .125), D, "walnut", seg=36)
    g = np.random.default_rng(i)
    for k in range(9):
        a, r = g.uniform(0, 6.28), g.uniform(0, .015)
        S.cyl(.0088 + .0016 * (i % 3), .0016, (x + r * math.cos(a), .0675 + .0019 * k, .125 + r * math.sin(a)), D, "copper" if i == 0 else "nickel", seg=20, bevel=.0003, rot=[("X", g.uniform(-14, 14)), ("Z", g.uniform(-14, 14))])
for i, x in enumerate((-.1425, -.0475, .0475, .1425)):
    for k in range(5):
        S.box(.07, .0008, .16, (x + .0008 * (k % 3), .058 + .0011 * k, -.045 + .0012 * (k % 2)), D, "notes", 0, rot=[("Y", (-1) ** k * .9)], uv=("plane", 0, x - .035, x + .035, 2, .035, -.125))
    S.tube([(x, .1, -.15), (x, .098, -.12), (x, .07, -.08), (x, .0645, -.03), (x, .067, -.015)], .0022, D, "nickel")
    S.cyl(.006, .012, (x, .098, -.15), D, "nickel", "X", 18)
S.tube([(-.034, .0895, .2), (-.034, .0885, .219), (-.02, .083, .226), (0, .081, .228), (.02, .083, .226), (.034, .0885, .219), (.034, .0895, .2)], [.004, .0042, .0046, .005, .0046, .0042, .004], D, "nickel")
for s in (-1, 1):
    S.lathe([(0, .0), (.0085, 0), (.0085, .002), (.005, .0045), (0, .005)], (s * .034, .0895, .2005), D, "nickel", "Z", 24)

# ── the case: cheeks with a cast panel in a moulded rim, a body bent over the top, the lid of cast scrollwork ──
front = [(.161, .197), (.185, .194), (.215, .184), (.25, .163), (.284, .134), (.315, .101), (.344, .077), (.376, .058), (.408, .036), (.43, .002), (.438, -.04), (.435, -.09), (.418, -.135), (.384, -.171), (.33, -.188), (.25, -.193), (.161, -.194)]   # (y, z)
P = curve(front, 7)
cut = min(range(len(P)), key=lambda i: abs(P[i][0] - .376) + (P[i][1] < 0) * 9)   # the lid's hinge
top = max(range(len(P)), key=lambda i: P[i][0])
S.strip(P[:cut + 1], -W + .006, W - .006, mat="satin", nx=30)
S.strip(P[cut:top + 26], -W + .006, W - .006, mat="lid", nx=30)
S.strip(P[top + 25:], -W + .006, W - .006, mat="back", nx=30)
S.tube([(x, P[cut][0], P[cut][1] + .001) for x in np.linspace(-W + .01, W - .01, 6)], .0045, mat="brass", seg=16)
for s in (-1, 1):
    prof = [(-s * z, y) for y, z in P]
    S.plate(prof, [], .01, (s * (W - .006), 0, 0), bevel=.0035, rot=[("Y", s * 90)])
    c = np.array([.275, .01])
    ins = [(-s * (z * .86 + .002), .161 + .028 + (y - .161) * .83) for y, z in P]
    zs = [q[0] * -s for q in ins]
    ys = [q[1] for q in ins]
    S.plate(ins, [], .0012, (s * (W + .0042), 0, 0), "", "panel", 0, rot=[("Y", s * 90)], uv=("plane", 2, *((min(zs), max(zs)) if s < 0 else (max(zs), min(zs))), 1, min(ys), max(ys)))
    x = s * (W + .005)
    S.tube([(x, q[1], q[0] * -s) for q in ins], .0042, mat="brass", closed=True, seg=16)
    S.tube([(x - s * .0006, y, z * .955) for y, z in P[2:-2]], .0026, mat="brass", seg=12)
    for y, z in ((.18, .172), (.18, -.172), (.405, -.125)):
        S.screw((x - s * .001, y, z), .0052, axis="X" if s > 0 else "-X", mat="nickel", turn=30 + 50 * z)

# ── the keyboard: five slotted columns between cast ribs, twenty keys on nickel arms ──
seg = [q for q in P if .172 < q[0] < .352 and q[1] > 0]
for i in range(6):
    x = -.165 + i * .066
    S.tube([(x, y + .001, z + .0015) for y, z in seg], [.0022, *[.0036] * (len(seg) - 2), .0022], mat="brass", seg=12)
for i in range(5):
    x = -.132 + i * .066
    S.strip([(y + .0004, z + .0007) for y, z in seg], x - .0042, x + .0042, mat="slot", nx=1)
    for q in (-1, 1):
        S.tube([(x + q * .0055, y + .0006, z + .001) for y, z in seg], .0014, mat="nickel", seg=8)
TILT = 24
ty, tz = math.sin(math.radians(TILT)), math.cos(math.radians(TILT))
for r, h in enumerate((.312, .272, .232, .192)):
    y, z = min((q for q in P if q[1] > 0), key=lambda q: abs(q[0] - h))
    for q in range(5):
        x, n = -.132 + q * .066, S.node(f"register key {r * 5 + q + 1}", (-.132 + q * .066, y, z))
        L = .034
        S.tube([(x, y - ty * .012, z - tz * .012), (x, y + ty * L * .4, z + tz * L * .4), (x, y + ty * L, z + tz * L)], .0026, n, "nickel", 10)
        S.lathe([(0, -.001), (.006, -.001), (.0125, .0015), (.0152, .0035), (.0156, .006), (.0148, .0074), (.0136, .0072), (.0132, .0058), (0, .0056)], (x, y + ty * L, z + tz * L), n, "nickel", "Z", 32, rot=[("X", -TILT)])

# ── the window on top: a cast frame on both sides under an ogee roof, plate glass, a marquee ──
B = .432
arch = [(-.17, 0), (.17, 0), (.17, .147), *curve([(.168, .15), (.15, .16), (.118, .163), (.09, .178), (.055, .204), (0, .214), (-.055, .204), (-.09, .178), (-.118, .163), (-.15, .16), (-.168, .15)], 5), (-.17, .147)]
inner = [(x * .965, .004 + y * .965) for x, y in arch]
win = [(-.138, .062), (.138, .062), (.138, .137), (-.138, .137)]
S.plate(arch, [inner], .106, (0, B, -.128), bevel=.0025)
for s in (-1, 1):
    zf = -.022 if s > 0 else -.128
    rot = [] if s > 0 else [("Y", 180)]
    S.plate(arch, [win], .006, (0, B, zf), bevel=.002, rot=rot)
    o = [(-.146, .054), (.146, .054), (.146, .145), (-.146, .145)]
    S.plate(o, [win], .0035, (0, B, zf + s * .006), bevel=.0014, rot=rot)
    S.plate([(-.155, .008), (.155, .008), (.155, .047), (-.155, .047)], [], .0012, (0, B, zf + s * .006), mat="frieze", bevel=0, rot=rot, uv=("plane", 0, -s * .155, s * .155, 1, B + .008, B + .047))
    S.plate([(-.078, .15), (.078, .15), (.07, .172), (.045, .186), (-.045, .186), (-.07, .172)], [], .003, (0, B, zf + s * .006), mat="brass", bevel=.0012, rot=rot)
    S.plate([(-.066, .1535), (.066, .1535), (.06, .1695), (-.06, .1695)], [], .0008, (0, B, zf + s * .009), mat="marquee", bevel=0, rot=rot, uv=("plane", 0, -s * .066, s * .066, 1, B + .1535, B + .1695))
    S.box(.282, .08, .0025, (0, B + .0995, zf - s * .0005), mat="glass", bevel=0)
    for x in (-.158, .158):
        S.screw((x, B + .1, zf + s * .006), .0045, axis="Z" if s > 0 else "-Z", mat="nickel", turn=35)
S.lathe([(0, 0), (.011, 0), (.012, .003), (.006, .007), (.0055, .011), (.011, .018), (.0125, .025), (.009, .032), (.003, .037), (0, .038)], (0, B + .211, -.075), seg=32)
for s in (-1, 1):
    S.lathe([(0, 0), (.008, 0), (.009, .002), (.0045, .006), (.008, .012), (.008, .016), (.004, .021), (0, .022)], (s * .15, B + .156, -.075), seg=28)
for i, x in enumerate((-.099, -.033, .033, .099)):   # the number tablets on their rods, raised by the keys
    n = S.node(f"amount tablet {i + 1}", (x, B + .066, -.078))
    S.box(.058, .064, .005, (x, B + .098, -.078), n, "tablet", .0015, uv=("plane", 0, x - .029, x + .029, 1, B + .066, B + .13))
    S.box(.01, .052, .003, (x, B + .042, -.078), n, "nickel", .0005)

# ── the crank on the clerk's right, the lock of the lid, a maker's plate without a name ──
C = S.node("register crank", (W + .012, .3, -.04))
S.lathe([(0, 0), (.022, 0), (.024, .003), (.018, .006), (.016, .012), (0, .012)], (W + .004, .3, -.04), "", "brass", "X", 36)
S.lathe([(0, 0), (.0135, 0), (.0145, .004), (.0145, .018), (.011, .022), (.006, .0245), (0, .025)], (W + .012, .3, -.04), C, "nickel", "X", 32)
S.tube([(W + .026, .3, -.04), (W + .027, .272, -.038), (W + .03, .235, -.03), (W + .032, .2, -.022), (W + .032, .183, -.02)], [.0085, .0075, .0062, .0066, .008], C, "nickel", 16)
S.lathe([(0, 0), (.0075, 0), (.0085, .004), (.0065, .008), (.0095, .018), (.0125, .034), (.012, .05), (.008, .06), (.003, .064), (0, .064)], (W + .034, .183, -.02), C, "walnut", "X", 32)
S.lathe([(0, .0), (.0055, 0), (.005, .003), (0, .0045)], (W + .098, .183, -.02), C, "nickel", "X", 20)
i = min(range(len(P)), key=lambda i: abs(P[i][0] - .398) + (P[i][1] < 0) * 9)
S.lathe([(0, 0), (.0125, 0), (.013, .002), (.0095, .0042), (.0088, .003), (0, .003)], (0, P[i][0], P[i][1]), "", "nickel", "Z", 32, rot=[("X", -38)])
S.box(.0024, .0095, .001, (0, P[i][0] + .0022, P[i][1] + .003), "", "slot", 0, rot=[("X", -38)])

S.write(OUT / "cash_register_mesh.js", longest=.022, textures=None, reach=.045)
