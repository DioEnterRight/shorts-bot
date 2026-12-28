"""old_telephone.py: a black bakelite desk telephone with a rotary dial, of the kind used from the 1940s to the 1980s: hollow moulded cover with the cradle, two plungers, chrome finger wheel over a number ring, finger stop;
handset with screwed caps; under the cover the bells, clapper, coils and terminal block on a steel base. Output old_telephone_mesh.js; module lib/en/props/old_telephone.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
RAD = math.pi / 180
TILT = 43.3                                      # the slope of the front: the dial looks up at the caller
NRM = (0, math.sin(TILT * RAD), math.cos(TILT * RAD))
DC = (0, .0660, .0500)                           # the middle of the dial on the slope


def on(px, py, pz=0):
    """a point of the dial's own plane (px right, py up the slope, pz out of it) in the model's frame"""
    c, s = math.cos(TILT * RAD), math.sin(TILT * RAD)
    return (DC[0] + px, DC[1] + py * c + pz * s, DC[2] - py * s + pz * c)


FLAT = [("X", -TILT)]
CV = S.node("telephone cover", (0, .006, -.0890))      # it tips up on its rear edge


def ring(hx, z0, z1, r, y, d=0.0):
    hz, cz = (z1 - z0) / 2 - d, (z0 + z1) / 2
    return [(x, y, cz + z) for x, z in P.rounded(hx - d, hz, max(.004, r - d), 0, 9)]


PRO = [(.0790, -.0880, .0900, .020, .0060), (.0800, -.0890, .0910, .021, .0085), (.0800, -.0890, .0910, .021, .0150), (.0785, -.0875, .0895, .021, .0180), (.0745, -.0835, .0860, .022, .0195), (.0730, -.0820, .0840, .022, .0225),
       (.0712, -.0800, .0785, .023, .0330), (.0690, -.0775, .0650, .024, .0500), (.0660, -.0740, .0465, .024, .0700), (.0625, -.0695, .0300, .022, .0880), (.0595, -.0650, .0200, .020, .0990), (.0560, -.0610, .0130, .018, .1050), (.0500, -.0550, .0060, .015, .1082), (.0420, -.0470, -.0020, .012, .1090)]
with S.part(name="telephone cover", longest=.018):
    inner = [ring(a, b, c, r, max(.0060, y - (.0034 if y > .09 else 0)), .0032) for a, b, c, r, y in PRO[::-1]]
    P.shell([*inner, *[ring(*p) for p in PRO]], CV, "bakelite")
# the dial's seat: a boss grown out of the slope, chrome ring round it
with S.part(longest=.02):
    S.lathe([(0, -.0060), (.0435, -.0060), (.0450, .0020), (.0440, .0058), (.0415, .0070), (.0395, .0062), (0, .0062)], DC, CV, "bakelite", "Z", 64, rot=FLAT)
S.lathe([(.0384, .0058), (.0412, .0062), (.0410, .0078), (.0394, .0086), (.0382, .0078), (.0384, .0058)], DC, CV, "chrome", "Z", 64, rot=FLAT)
S.lathe([(0, .0062), (.0382, .0062), (.0382, .0068), (0, .0068)], DC, CV, "enamel", "Z", 64, rot=FLAT)      # the plate the numbers stand on (printed in the module)

# ── the finger wheel: ten holes, seen from the front they run from the 1 on the right over the top to the 0 below ──
DL = S.node("telephone dial", on(0, 0, .0100), parent=CV)
HOLES = [(45 + i * 28.33) * RAD for i in range(10)]
with S.part(longest=.010):
    out = [(.0362 * math.cos(2 * math.pi * i / 90), .0362 * math.sin(2 * math.pi * i / 90)) for i in range(90)]
    holes = [[(.0268 * math.cos(a) + .0064 * math.cos(2 * math.pi * i / 24), .0268 * math.sin(a) + .0064 * math.sin(2 * math.pi * i / 24)) for i in range(24)] for a in HOLES] + [[(.0112 * math.cos(2 * math.pi * i / 40), .0112 * math.sin(2 * math.pi * i / 40)) for i in range(40)]]      # the last one: round the fixed post of the card
    S.plate(out, holes, .0014, on(0, 0, .0090), DL, "chrome", .0005, rot=FLAT, seg=2)
for a in HOLES:      # every hole has a rolled lip
    c = on(.0268 * math.cos(a), .0268 * math.sin(a), .0104)
    S.lathe([(.0062, -.0003), (.0074, -.0002), (.0072, .0006), (.0064, .0007), (.0062, -.0003)], c, DL, "chrome", "Z", 22, rot=FLAT)
S.lathe([(.0170, .0004), (.0168, .0012), (.0155, .0017), (.0146, .0012), (.0146, .0002), (.0170, .0004)], on(0, 0, .0108), CV, "chrome", "Z", 64, rot=FLAT)      # the frame of the number card: it stands still, the finger wheel turns round it
S.lathe([(0, .0002), (.0148, .0002), (.0148, .0007), (0, .0007)], on(0, 0, .0108), CV, "enamel", "Z", 48, rot=FLAT)
S.lathe([(0, .0066), (.0100, .0066), (.0100, .0111), (0, .0111)], on(0, 0, 0), CV, "chrome", "Z", 40, rot=FLAT)      # the post it sits on
A = -28 * RAD      # the finger stop: a bent steel hook that reaches in over the wheel
P.sweep([on(.0430 * math.cos(A), .0430 * math.sin(A), .0060), on(.0425 * math.cos(A), .0425 * math.sin(A), .0125), on(.0395 * math.cos(A), .0395 * math.sin(A), .0150), on(.0300 * math.cos(A), .0300 * math.sin(A), .0148), on(.0225 * math.cos(A), .0225 * math.sin(A), .0128)], [.0021, .0021, .0021, .0019, .0014], CV, "chrome", 12)

# ── the cradle: a saddle with two horns at each end of the top, the plungers between ──
ZC = -.0270
for s in (1, -1):
    with S.part(longest=.010):
        S.box(.0200, .0120, .0500, (s * .0400, .1120, ZC), CV, "bakelite", .0050, seg=4)
        for q in (1, -1):
            P.sweep([(s * .0400, .1130, ZC + q * .0170), (s * .0400, .1220, ZC + q * .0215), (s * .0402, .1310, ZC + q * .0250), (s * .0405, .1390, ZC + q * .0262), (s * .0406, .1425, ZC + q * .0262)], [.0082, .0072, .0062, .0054, .0036], CV, "bakelite", 16)
    PL = S.node(f"cradle plunger {1 if s > 0 else 2}", (s * .0230, .1100, ZC), parent=CV)
    S.lathe([(0, -.0080), (.0052, -.0080), (.0052, .0052), (.0040, .0066), (0, .0070)], (s * .0230, .1100, ZC), PL, "bakelite", "Y", 24)
    S.lathe([(.0056, -.0012), (.0086, -.0010), (.0080, .0012), (.0056, .0016), (.0056, -.0012)], (s * .0230, .1096, ZC), CV, "chrome", "Y", 28)

# ── the handset, across the cradle ──
HS = S.node("handset", (0, .1220, ZC))      # not a part of the cover: it lies on it, and stays in the hand when the cover tips
with S.part(name="handset", longest=.012):
    n = 22
    pts = [(-.0900 + .180 * i / n, .1225 + .0150 * math.sin(math.pi * i / n), ZC) for i in range(n + 1)]
    P.sweep(pts, [.0135 - .0028 * math.sin(math.pi * i / n) for i in range(n + 1)], HS, "bakelite", 24)
for s, nm in ((1, "mouth"), (-1, "ear")):
    r = [("Z", s * 14)]
    k = 1.06 if s > 0 else 1
    at = (s * .0960, .1210, ZC)
    with S.part(longest=.012):
        S.lathe([(.0268 * k * math.sin(q * RAD), -.0060 + .0275 * math.cos(q * RAD)) for q in range(0, 91, 6)] + [(.0272 * k, -.0095), (0, -.0095)], at, HS, "bakelite", "Y", 48, rot=r)
    P.shell([[(at[0] + (q * k * (1 - (.018 if i % 2 and -.0195 < y < -.0120 else 0)) * math.cos(math.pi * i / 36)) * math.cos(s * 14 * RAD) - y * math.sin(s * 14 * RAD), at[1] + (q * k * (1 - (.018 if i % 2 and -.0195 < y < -.0120 else 0)) * math.cos(math.pi * i / 36)) * math.sin(s * 14 * RAD) + y * math.cos(s * 14 * RAD), at[2] + q * k * (1 - (.018 if i % 2 and -.0195 < y < -.0120 else 0)) * math.sin(math.pi * i / 36)) for i in range(72)]
             for q, y in ((.0262, -.0098), (.0286, -.0100), (.0294, -.0108), (.0296, -.0125), (.0296, -.0190), (.0290, -.0208), (.0270, -.0225), (.0225, -.0230), (.0185, -.0205), (.0080, -.0190))], HS, "bakelite")      # the screwed cap, dished to the ear
    c, sn = math.cos(s * 14 * RAD), math.sin(s * 14 * RAD)
    for rr, m in ((0, 1), (.0062, 6), (.0118, 12)):      # the sound holes
        for i in range(m):
            a = 2 * math.pi * i / m
            x, z, y = rr * math.cos(a), rr * math.sin(a), -.0190 - .0016 * max(0, (rr - .008) / .01)
            S.lathe([(0, .0006), (.0011, .0006), (.0011, -.0006), (0, -.0006)], (at[0] + x * c - y * sn, at[1] + x * sn + y * c, at[2] + z), HS, "slot", "Y", 10, rot=r)
S.lathe([(0, 0), (.0046, 0), (.0052, .0030), (.0040, .0110), (.0030, .0120), (0, .0120)], (.1130, .1170, ZC), HS, "bakelite", "X", 18, rot=[("Z", -20)])      # where the cord goes in

# ── the base and the works under the cover ──
with S.part(longest=.02):
    Q.rect_shell(.0742, .0842, .019, [(.0300, .0050), (.0022, .0050), (.0004, .0060), (0, .0078), (0, .0130), (.0014, .0130), (.0014, .0082), (.0028, .0066), (.0300, .0066)], at=(0, 0, .001), mat="tin", n=8)
for x in (-.058, .058):
    for z in (-.066, .068):
        S.lathe([(0, 0), (.0075, 0), (.0082, .0012), (.0074, .0054), (0, .0054)], (x, 0, z), "", "rubber", "Y", 24)
for i, x in enumerate((-.0270, .0270)):      # two gongs of slightly different size, each on its post
    k = 1 + .06 * i
    with S.part(name=f"brass gong {i + 1}", longest=.012):
        dome = [(math.sin(a), math.cos(a)) for a in (math.pi / 2 * n / 16 for n in range(1, 17))]      # a true curve, close steps: a profile of five straight pieces looked cut in flats
        line = [(.0236 * s, .0136 * c ** .8 if c > 1e-6 else 0) for s, c in dome] + [(.0246 * s, .0151 * c ** .8 if c > 1e-6 else 0) for s, c in reversed(dome)]
        P.shell([[(x + q * k * math.cos(2 * math.pi * j / 80), .0200 + y, -.0480 + q * k * math.sin(2 * math.pi * j / 80)) for j in range(80)] for q, y in line], "", "brass")
    S.lathe([(0, 0), (.0050, 0), (.0040, .0040), (.0026, .0050), (.0026, .0300), (.0052, .0306), (.0050, .0330), (0, .0334)], (x, .0066, -.0480), "", "steel", "Y", 20)
P.sweep([(0, .0190, -.0150), (0, .0210, -.0300), (0, .0240, -.0440)], .0011, "", "steel", 8)      # the clapper on its spring
S.lathe([(0, -.0040), (.0030, -.0028), (.0040, 0), (.0030, .0028), (0, .0040)], (0, .0243, -.0462), "", "brass", "Y", 18)
for x in (-.0120, .0120):      # the ringer's two coils
    S.lathe([(0, -.0150), (.0098, -.0150), (.0098, -.0135), (.0080, -.0132), (.0080, .0132), (.0098, .0135), (.0098, .0150), (0, .0150)], (x, .0180, .0020), "", "copper", "Z", 28)
S.box(.0440, .0170, .0030, (0, .0160, .0190), "", "steel", .0006)
S.box(.0400, .0100, .0160, (.0420, .0120, .0420), "", "bakelite", .0010)      # terminal block, its screws and wires
for i in range(5):
    P.screw((.0280 + i * .0070, .0172, .0400), .0024, "", "brass", "Y", 30 * i)
for i, m in enumerate(("wire_red", "wire_green", "wire_white", "wire_blue")):
    x = .0280 + i * .0070
    S.tube([(x, .0170, .0440), (x - .004, .0210, .0500 - i * .002), (x - .030, .0200, .0520 - i * .003), (-.0100 - i * .006, .0140, .0400), (-.0120 - i * .004, .0170, .0180)], .0010, "", m, 8, res=6)
S.lathe([(0, 0), (.0085, 0), (.0085, .0380), (.0070, .0390), (0, .0390)], (-.0520, .0170, .0380), "", "tin", "Z", 26)      # the condenser can
# the line cord out of the back
S.tube([(.030, .0028, -.0780), (.030, .0028, -.0980), (.046, .0028, -.1180), (.100, .0028, -.1300), (.150, .0028, -.1220), (.200, .0028, -.1350)], .0026, "", "cord", 12, res=10)
S.write(OUT / "old_telephone_mesh.js", longest=.02, reach=.03)
