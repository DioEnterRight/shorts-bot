"""house_on_silver.py: a silver serving tray (.30 x .21 m, two handles) with a small painted wooden model house on it. The house lifts off; its roof is hinged at the back, its door opens, inside stand a bed, a table,
a chair, a stove, a chest and a shelf. Output house_on_silver_mesh.js; module lib/en/props/house_on_silver.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
RAD = math.pi / 180
F = .0040
with S.part(name="silver tray", longest=.012):
    roll = [(.0040 - .0040 * math.cos(a * RAD), .0205 + .0040 * math.sin(a * RAD)) for a in (-60, -20, 20, 60, 100, 140, 180)]
    Q.rect_shell(.150, .105, .040, [(.0300, 0), (.0250, .0006), (.0205, .0028), (.0165, .0080), (.0070, .0165), *roll, (.0092, .0190), (.0190, .0100), (.0230, .0056), (.0270, .0042), (.0320, F)], mat="silver", n=8)
    for k in (.036, .040):      # two chased lines round the floor
        P.sweep(Q.rect_loop(.150 - k, .105 - k, .024, F - .0002), .0005, "", "silver", 8, closed=True, step=.012)
for s in (1, -1):
    P.sweep(P.path([(s * .1455, .0215, -.036), (s * .158, .0260, -.034), (s * .172, .0300, -.022), (s * .175, .0310, 0), (s * .172, .0300, .022), (s * .158, .0260, .034), (s * .1455, .0215, .036)], .012, 6), .0032, "", "silver", 14)
    for z in (-.036, .036):
        S.lathe([(0, -.0020), (.0058, -.0016), (.0066, .0004), (.0048, .0026), (0, .0032)], (s * .1455, .0222, z), "", "silver", "Y", 20)

# ── the house: walls with real openings, 3 mm thick ──
H = S.node("small house", (0, F, 0))
W, D, WH, GH, T = .100, .076, .050, .083, .0030     # width, depth, height of the walls, of the ridge, wall thickness
B = F + .0030                                         # the top of its floor board


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


S.box(W + .010, .0029, D + .010, (0, F + .00165, 0), H, "stain", .0008)
DOOR = rect(-.0095, .0095, .0012, .0330)
WIN = [rect(s * .030 - .0090, s * .030 + .0090, .0150, .0330) for s in (1, -1)]
with S.part(longest=.010):
    S.plate(rect(-W / 2, W / 2, 0, WH), [DOOR, *WIN], T, (0, B, D / 2 - T), H, "wall", .0003, seg=1)
    S.plate(rect(-W / 2, W / 2, 0, WH), [rect(-.010, .010, .0160, .0330)], T, (0, B, -D / 2), H, "wall", .0003, seg=1)
    gable = [(-D / 2 + T, 0), (D / 2 - T, 0), (D / 2 - T, WH), (0, GH - .0035), (-D / 2 + T, WH)]
    for s in (1, -1):
        S.plate(gable, [rect(-.0085, .0085, .0160, .0330)], T, (s * (W / 2 - T / 2) - T / 2, B, 0), H, "wall", .0003, rot=[("Y", 90)], seg=1)


def window(cx, y0, y1, hw, at, turn):
    """frame, cross bars, a sill and a pane, in the wall's depth"""
    c, s = math.cos(turn * RAD), math.sin(turn * RAD)

    def bar(w, h, d, x, y, z, m="trim"):
        S.box(w, h, d, (at[0] + x * c + z * s, B + y, at[1] - x * s + z * c), H, m, .0002, rot=[("Y", turn)], seg=1)
    m = (y0 + y1) / 2
    for x in (-hw, hw):
        bar(.0022, y1 - y0 + .0022, .0046, cx + x, m, 0)
    for y in (y0, y1):
        bar(2 * hw + .0022, .0022, .0046, cx, y, 0)
    bar(.0010, y1 - y0, .0016, cx, m, 0)
    bar(2 * hw, .0010, .0016, cx, m, 0)
    bar(2 * hw + .0060, .0014, .0070, cx, y0 - .0016, .0016)
    bar(2 * hw, y1 - y0, .0004, cx, m, -.0006, "glass")


for s in (1, -1):
    window(s * .030, .0150, .0330, .0090, (0, D / 2 - T / 2), 0)
    window(0, .0160, .0330, .0085, (s * (W / 2 - T / 2), 0), 90 * s)
window(0, .0160, .0330, .0100, (0, -D / 2 + T / 2), 180)
for x in (-.0106, .0106):       # the door's casing
    S.box(.0022, .0340, .0046, (x, B + .0170, D / 2 - T / 2), H, "trim", .0002, seg=1)
S.box(.0256, .0024, .0050, (0, B + .0342, D / 2 - T / 2), H, "trim", .0002, seg=1)
S.box(.0220, .0022, .0070, (0, F + .0028, D / 2 + .0035), H, "stain", .0005)
for sx in (1, -1):              # corner boards
    for sz in (1, -1):
        S.box(.0034, WH, .0034, (sx * W / 2, B + WH / 2, sz * D / 2), H, "trim", .0004, seg=1)

DR = S.node("front door", (-.0092, B + .0170, D / 2 + .0008), parent=H)
S.box(.0180, .0312, .0016, (0, B + .0171, D / 2 - .0004), DR, "door", .0003)
for y in (.0100, .0235):
    S.box(.0120, .0092, .0008, (0, B + y, D / 2 + .0006), DR, "door", .0003)
    S.box(.0120, .0092, .0008, (0, B + y, D / 2 - .0014), DR, "door", .0003)
for z in (.0018, -.0026):
    S.lathe([(0, -.0010), (.0010, -.0008), (.0013, 0), (.0010, .0008), (0, .0010)], (.0066, B + .0165, D / 2 + z), DR, "brass", "Y", 14)

# ── what stands inside ──
S.box(.0300, .0060, .0170, (-.0300, B + .0050, -.0230), H, "stain", .0006)          # bed
S.box(.0285, .0036, .0158, (-.0300, B + .0095, -.0230), H, "linen", .0014)
S.box(.0060, .0030, .0120, (-.0412, B + .0122, -.0230), H, "linen", .0012)
S.box(.0014, .0170, .0174, (-.0452, B + .0085, -.0230), H, "stain", .0004)
S.box(.0190, .0014, .0130, (.0200, B + .0130, .0070), H, "stain", .0004)             # table
for sx in (1, -1):
    for sz in (1, -1):
        S.box(.0014, .0124, .0014, (.0200 + sx * .0080, B + .0062, .0070 + sz * .0050), H, "stain", .0002, seg=1)
S.lathe([(0, 0), (.0022, 0), (.0028, .0014), (.0020, .0036), (.0022, .0040), (0, .0040)], (.0225, B + .0137, .0060), H, "brass", "Y", 18)
S.box(.0080, .0012, .0080, (.0200, B + .0080, -.0080), H, "stain", .0003)            # chair
S.box(.0080, .0110, .0010, (.0200, B + .0140, -.0116), H, "stain", .0003)
for sx in (1, -1):
    for sz in (1, -1):
        S.box(.0010, .0076, .0010, (.0200 + sx * .0032, B + .0038, -.0080 + sz * .0032), H, "stain", .0001, seg=1)
S.box(.0120, .0150, .0110, (.0390, B + .0085, -.0270), H, "iron", .0008)             # stove and its pipe
S.box(.0076, .0060, .0008, (.0390, B + .0080, -.0212), H, "iron", .0003)
P.sweep([(.0390, B + .0150, -.0270), (.0390, B + .0560, -.0270)], .0016, H, "iron", 14)
S.box(.0180, .0100, .0100, (-.0340, B + .0055, .0230), H, "door", .0010)             # chest
S.box(.0190, .0024, .0110, (-.0340, B + .0112, .0230), H, "stain", .0008)
S.box(.0200, .0010, .0060, (-.0100, B + .0390, -.0315), H, "stain", .0002)           # shelf with three pots
for i in range(3):
    S.lathe([(0, 0), (.0018, 0), (.0024, .0016), (.0018, .0038), (0, .0038)], (-.0160 + i * .0060, B + .0396, -.0315), H, "brass" if i == 1 else "linen", "Y", 16)

# ── the roof: two shingled slopes in one piece, hinged along the back eave, a chimney on it ──
EV = .0070
rise, half = GH - WH, D / 2
ang = math.degrees(math.atan2(rise, half))
R = S.node("roof", (0, B + WH - .0068, -D / 2 - .0078), parent=H)
ln = math.hypot(rise, half) + EV
for s in (1, -1):
    c, sn = math.cos(ang * RAD), math.sin(ang * RAD)
    S.box(W + .0120, .0022, ln, (0, B + GH + .0014 - sn * ln / 2, s * c * ln / 2), R, "stain", .0003, rot=[("X", s * ang)])
    rows = 9
    for r in range(rows):       # split shingles, every row laid over the one below it
        d = (r + .5) / rows * ln
        n = 17
        for i in range(n):
            w = (W + .0130) / n
            j = ((i * 7 + r * 5) % 5 - 2) * .00022
            S.box(w - .0004, .0010, ln / rows + .0026, (-(W + .0130) / 2 + (i + .5) * w + (.0010 if r % 2 else -.0010), B + GH + .0032 + j * .4 - sn * d, s * (c * d + .0008 + j)), R, "shingle", .0002, rot=[("X", s * (ang - 3.5))], seg=1)
P.sweep([(-W / 2 - .0062, B + GH + .0036, 0), (W / 2 + .0062, B + GH + .0036, 0)], .0018, R, "shingle", 12, step=.01)
CH = [(-.0060, -.0055), (.0060, -.0055), (.0060, .0055), (-.0060, .0055)]      # its foot is cut to the slope and ends inside the boards: nothing of it shows under the roof
P.shell([[(.0390 + x, B + GH + .0014 - abs(z - .0170) * math.tan(ang * RAD), z - .0170) for x, z in CH], [(.0390 + x, B + GH + .0085, z - .0170) for x, z in CH]], R, "brick")
S.box(.0144, .0024, .0134, (.0390, B + GH + .0090, -.0170), R, "brick", .0004)
S.lathe([(.0026, 0), (.0034, 0), (.0030, .0060), (.0022, .0060), (.0026, 0)], (.0390, B + GH + .0100, -.0170), R, "clay", "Y", 18)
S.write(OUT / "house_on_silver_mesh.js", longest=.012, reach=.02)
