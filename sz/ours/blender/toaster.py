"""toaster.py: an automatic two-slice pop-up toaster of about 1950: a chromed shell on a black bakelite foot with bakelite end caps, two slots; inside a bread carriage, wire guards and three mica cards wound with
heating wire; a lever on the right end, a browning knob under it, a crumb tray that draws out on the left. Output toaster_mesh.js; module lib/en/props/toaster.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
HX, HZ, H = .118, .075, .188            # half length, half depth, top of the shell
SLOT, ZS = (.142, .031), (.0265, -.0265)  # a slot's length and width, the two slots' middles


def rr(hx, hy, r, cx=0, cy=0, n=6):
    return [(cx + x, y) for x, y in P.rounded(hx, hy, r, cy, n)]


# ── the shell: one drawn sheet, its shoulder rolled in to the flat top; the lip stands on the foot ──
def arc(cx, cy, r, a0, a1, n):
    return [(cx - r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


R0 = .030
with S.part(name="chrome shell", longest=.018):
    outer = [(.0010, .0220), (-.0012, .0232), (-.0012, .0262), (.0004, .0278), (.0004, .060), (0, .110), *arc(R0, H - R0, R0, 0, 86, 9)]
    inner = [(d + .0012 if y < H - .02 else d + .0004, y - (.0012 if y > H - .02 else 0)) for d, y in reversed(outer[3:])]
    Q.band(HX, HZ, .034, [*outer, *inner, (.0022, .0220)], mat="chrome", n=16)
with S.part(name="chrome top", longest=.014):
    S.plate(rr(HX - R0 + .0028, HZ - R0 + .0028, .010), [rr(SLOT[0] / 2, SLOT[1] / 2, .007, 0, z) for z in ZS], .0026, (0, H - .0002, 0), "", "chrome", .0005, rot=[("X", 90)], seg=2)
for i, z in enumerate(ZS):   # a rolled collar round each slot, its throat reaching down inside
    with S.part(name=f"slot collar {i + 1}", longest=.02):
        Q.band(SLOT[0] / 2 + .0006, SLOT[1] / 2 + .0006, .0076, [(.0000, H - .016), (-.0024, H - .0012), (-.0024, H + .0006), (-.0010, H + .0020), (.0008, H + .0014), (.0014, H - .0010), (.0010, H - .016)], at=(0, 0, z), mat="chrome")
# speed lines pressed into the long sides, three on each
for s in (1, -1):
    for j in range(3):
        y = .052 + j * .0105
        P.sweep([(-.074 + j * .006, y, s * (HZ + .0004)), (.074 - j * .006, y, s * (HZ + .0004))], .0016, "", "chrome", 10, step=.02)

# ── the foot and the two end caps: black bakelite ──
with S.part(longest=.02):
    Q.band(HX + .006, HZ + .006, .038, [(.004, .0060), (.0006, .0080), (0, .0110), (.0008, .0170), (.0040, .0218), (.0080, .0226), (.0120, .0218), (.0120, .0060)], mat="bakelite")
    for x in (-.094, .094):
        for z in (-.058, .058):
            S.lathe([(0, 0), (.0085, 0), (.0095, .0016), (.0085, .0080), (0, .0080)], (x, 0, z), "", "rubber", "Y", 24)
CAP = [(-.046, .034), (-.042, .026), (.042, .026), (.046, .034), (.041, .110), (.034, .126), (.020, .134), (-.020, .134), (-.034, .126), (-.041, .110)]


def smooth(pts, n=5):
    out = []
    m = len(pts)
    for i in range(m):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % m]
        p = [(b[0] + (q[0] - b[0]) * .32, b[1] + (q[1] - b[1]) * .32) for q in (a, c)]
        out += [((1 - t) ** 2 * p[0][0] + 2 * t * (1 - t) * b[0] + t * t * p[1][0], (1 - t) ** 2 * p[0][1] + 2 * t * (1 - t) * b[1] + t * t * p[1][1]) for t in (k / n for k in range(n + 1))]
    return out


# the right cap has the lever's slot and is a frame; the left one carries a carrying grip
LEVER = rr(.0042, .029, .0040, 0, .0790)
S.plate(smooth(CAP), [LEVER], .0100, (HX - .0012, 0, 0), "", "bakelite", .0034, rot=[("Y", 90)], seg=4)
S.plate(smooth(CAP), [], .0100, (-HX + .0012, 0, 0), "", "bakelite", .0034, rot=[("Y", -90)], seg=4)
for s in (1, -1):   # finger grips moulded under the top of both caps
    P.sweep([(s * (HX + .0085), .1165, -.026), (s * (HX + .0165), .1175, -.022), (s * (HX + .0185), .1180, 0), (s * (HX + .0165), .1175, .022), (s * (HX + .0085), .1165, .026)], .0052, "", "bakelite", 16, step=.004)
    for z in (-.033, .033):
        P.screw((s * (HX + .0086), .040, z), .0036, "", "steel", "X" if s > 0 else "X", 30)

# ── the works: a floor over the tray, end plates, three mica cards with their windings, guard wires ──
S.plate(rr(.103, .063, .004), [rr(.082, .046, .006)], .0012, (0, .0268, 0), "", "tin", .0003, rot=[("X", 90)], seg=1)      # open in the middle: the crumbs fall through
for s in (1, -1):
    S.plate([(-.058, .027), (.058, .027), (.058, .160), (-.058, .160)], [] if s < 0 else [rr(.0052, .032, .004, 0, .0790)], .0010, (s * .0860, 0, 0), "", "tin", .0003, rot=[("Y", 90)], seg=1)
for i, z in enumerate((.0500, 0, -.0500)):
    S.plate([(-.076, .034), (.076, .034), (.076, .150), (-.076, .150)], [], .0008, (0, 0, z - .0004), "", "mica", .0001, seg=1)
    with S.part(name=f"heating wires {i + 1}"):
        for j in range(13):
            y = .041 + j * .0085
            P.sweep([(-.0755, y, z + .0011), (.0755, y + .0040, z + .0011)], .00055, "", "wire", 6, step=.03)
            P.sweep([(-.0755, y + .0040, z - .0011), (.0755, y + .0080, z - .0011)], .00055, "", "wire", 6, step=.03)
for i, z in enumerate(ZS):
    for s in (1, -1):
        for j in range(7):
            x = -.060 + j * .020
            P.sweep([(x, .030, z + s * .0128), (x, .1500, z + s * .0128), (x, .1640, z + s * .0150)], .0007, "", "steel", 6, step=.04)

# ── what moves: the carriage with its two bread racks, the lever, the bread ──
LV = S.node("lever", (HX + .0166, .1000, 0))
P.sweep([(HX + .0166, .1000, 0), (HX - .020, .1000, 0), (.0890, .1000, 0)], .0022, LV, "steel", 10, step=.01)
with S.part(longest=.006):
    S.lathe([(0, -.0010), (.0065, -.0010), (.0090, .0006), (.0100, .0040), (.0092, .0072), (.0060, .0092), (0, .0098)], (HX + .0130, .1000, 0), LV, "bakelite", "X", 32)
CR = S.node("bread carriage", (0, .1000, 0))
S.box(.0016, .020, .070, (.0800, .1040, 0), CR, "tin", .0003)
for z in ZS:
    for q in (-.0055, .0055):
        P.sweep([(.0800, .1000, z + q), (.0760, .0960, z + q), (-.0700, .0960, z + q), (-.0730, .0990, z + q)], .0010, CR, "steel", 8, step=.02)
    for x in (-.05, 0, .05):
        P.sweep([(x, .0957, z - .0085), (x, .0957, z + .0085)], .0009, CR, "steel", 8)


def bread(z, node, seed):
    """a slice of a tin loaf: the crust a rounded outline with two shoulders, the crumb a hair proud inside it"""
    out = smooth([(-.050, 0), (.050, 0), (.0500, .062), (.0580, .078), (.0520, .094), (.030, .0985), (0, .1005), (-.030, .0985), (-.0520, .094), (-.0580, .078), (-.0500, .062)], 5)
    y = .0972
    with S.part(longest=.007):
        S.plate(out, [], .0130, (0, y, z - .0065), node, "crust", .0022, seg=3)
        ins = [(px * .945, .0032 + py * .938) for px, py in out]
        for s in (1, -1):
            S.plate(ins, [], .0004, (0, y, z + s * .0065 - (0 if s > 0 else .0004)), node, "crumb", .0001, seg=1)


for i, z in enumerate(ZS):
    bread(z, S.node(f"bread slice {i + 1}", (0, .0972, z), parent=CR), i)

KN = S.node("browning knob", (HX + .0088, .0340, 0))
with S.part(longest=.004):
    S.plate([(.0095 * (1 - (.06 if i % 2 else 0)) * math.cos(math.pi * i / 24), .0095 * (1 - (.06 if i % 2 else 0)) * math.sin(math.pi * i / 24)) for i in range(48)], [], .0090, (HX + .0092, .0340, 0), KN, "bakelite", .0009, rot=[("Y", 90)], seg=2)
    S.box(.0006, .0075, .0014, (HX + .0184, .0375, 0), KN, "ivory", .0002)

TR = S.node("crumb tray", (-HX - .004, .0030, 0))
S.box(.224, .0009, .088, (-.004, .0014, 0), TR, "tin", .0003)
for z in (-.0440, .0440):
    S.box(.224, .0040, .0010, (-.004, .0030, z), TR, "tin", .0003)
S.box(.0010, .0040, .088, (.1075, .0030, 0), TR, "tin", .0003)
S.box(.0030, .0046, .0900, (-HX - .0066, .0031, 0), TR, "chrome", .0008)
P.sweep([(-HX - .0076, .0032, -.018), (-HX - .0150, .0032, -.014), (-HX - .0150, .0032, .014), (-HX - .0076, .0032, .018)], .0016, TR, "chrome", 10, step=.004)
g = __import__("random").Random(4)
for i in range(40):   # crumbs in the tray
    S.box(.0012 + g.random() * .0022, .0010 + g.random() * .0014, .0012 + g.random() * .0020, (-.09 + g.random() * .18, .0024, -.040 + g.random() * .08), TR, "crust", .0002, rot=[("Y", g.random() * 90)], seg=1)

# ── the flex: cotton-covered, out at the back, round and away with its plug ──
pts = [(-.070, .0150, -HZ - .004), (-.072, .0110, -HZ - .020), (-.060, .0036, -HZ - .040), (-.020, .0034, -HZ - .054), (.040, .0034, -HZ - .050), (.080, .0034, -HZ - .034), (.112, .0034, -HZ - .046), (.140, .0036, -HZ - .064)]
S.tube(pts, .0032, "", "flex", 12, res=10)
S.lathe([(0, 0), (.0052, 0), (.0060, .004), (.0052, .012), (0, .012)], (-.070, .0150, -HZ - .0030), "", "bakelite", "Z", 20, rot=[("Y", 180)])
d = math.degrees(math.atan2(.018, .028))
S.lathe([(0, 0), (.0050, 0), (.0056, .006), (.0130, .012), (.0140, .024), (.0128, .0275), (0, .0275)], (.138, .0142, -HZ - .0630), "", "bakelite", "X", 30, rot=[("Y", d), ("Z", 0)])
for s in (1, -1):
    c, sn = math.cos(math.radians(d)), math.sin(math.radians(d))
    x, z = .138 + .0350 * c + s * .0062 * sn, -HZ - .0630 - .0350 * sn + s * .0062 * c
    S.box(.0170, .0060, .0014, (x, .0142, z), "", "brass", .0003, rot=[("Y", d)])
S.write(OUT / "toaster_mesh.js", longest=.03, reach=.03)
