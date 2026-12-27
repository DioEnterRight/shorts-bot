"""flag.py: a 6 m ground flagpole for a 1.50 x 1.00 m flag: conical white pole (120 mm at its foot, 60 mm at its top) on a tilting foot bolted to a concrete block, a turning truck with its rope wheel, a gilded ball, a cast
cleat with the rope belayed on it, the endless halyard with two toggles and a counterweight ring. The cloth itself is made and moved in the module. Output flag_mesh.js; module lib/en/props/flag.js. y = 0 the ground, the flag flies to +X."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
TAU = 2 * math.pi
H, R0, R1 = 6.0, .060, .030
rad = lambda y: R0 + (R1 - R0) * max(0, y - .16) / (H - .16)
RX, RZ, CL = .0800, .0170, 1.180      # the two falls of the halyard, the height of the cleat

# ── the block, the foot and its bolts ──
S.box(.46, .080, .46, (0, .040, 0), "", "concrete", .012)
S.box(.260, .012, .200, (0, .086, 0), "", "zinc", .003)
for x in (-.105, .105):
    for z in (-.075, .075):
        S.cyl(.0105, .0030, (x, .0935, z), "", "zinc", "Y", 28, .0006)
        S.cyl(.0088, .0090, (x, .0995, z), "", "zinc", "Y", 6, .0010, rot=[("Y", 17 * x * 100 + 9 * z * 100)])
        S.cyl(.0048, .0120, (x, .1085, z), "", "zinc", "Y", 16, .0010)
for z in (-.0700, .0700):      # the two cheeks the pole tilts between
    S.plate([(-.075, 0), (.075, 0), (.062, .150), (.040, .190), (-.040, .190), (-.062, .150)], [[(.0075 * math.cos(TAU * i / 20) + 0, .150 + .0075 * math.sin(TAU * i / 20)) for i in range(20)], [(.0075 * math.cos(TAU * i / 20), .050 + .0075 * math.sin(TAU * i / 20)) for i in range(20)]], .0080, (0, .092, z - .004), "", "zinc", .0016)
for y in (.142, .242):
    S.cyl(.0070, .1720, (0, y, 0), "", "steel", "Z", 24, .0010)
    for s in (-1, 1):
        S.cyl(.0130, .0100, (0, y, s * .0800), "", "steel", "Z", 6, .0012)
        S.cyl(.0155, .0022, (0, y, s * .0748), "", "zinc", "Z", 28, .0005)

# ── the pole: one conical tube with a skirt at its foot, its joint sleeve at 3 m ──
with S.part(name="flag pole", longest=.10):
    n = 60
    S.lathe([(0, .1020), (R0 - .003, .1020), (R0, .1050)] + [(rad(.16 + (H - .16) * i / n), .16 + (H - .16) * i / n) for i in range(n + 1)] + [(R1 - .002, H + .002), (0, H + .002)], (0, 0, 0), "", "polewhite", "Y", 56)
with S.part(name="pole sleeve"):
    S.lathe([(rad(3.0) - .001, 2.940), (rad(2.94) + .0022, 2.9415), (rad(3.0) + .0022, 3.0), (rad(3.06) + .0022, 3.0585), (rad(3.06) - .001, 3.060)], (0, 0, 0), "", "alu", "Y", 56)

# ── the truck: a cap that turns with the wind, its arm, the rope wheel, the ball ──
TR = S.node("truck", (0, H + .004, 0))
S.lathe([(0, H + .030), (.012, H + .030), (.0300, H + .026), (.0350, H + .018), (.0350, H - .040), (.0325, H - .043), (.0318, H - .040), (.0318, H + .0035), (0, H + .0035)], (0, 0, 0), TR, "alu", "Y", 56)
for s in (-1, 1):      # the wheel stands across the arm: its rope falls before and behind
    S.box(.0045, .0440, .0100, (RX + s * .0085, H - .0010, 0), TR, "alu", .0010)
S.box(.0215, .0060, .0100, (RX, H + .0180, 0), TR, "alu", .0010)
S.box(.0460, .0100, .0120, (.0510, H + .0160, 0), TR, "alu", .0020)
S.box(.0520, .0100, .0120, (-.0540, H + .0160, 0), TR, "alu", .0020)      # the other arm, an eye for a second halyard
S.lathe([(.0060, -.0050), (.0120, -.0050), (.0135, -.0030), (.0135, .0030), (.0120, .0050), (.0060, .0050), (.0060, -.0050)], (-.0900, H + .0160, 0), TR, "alu", "Z", 36)
SH = S.node("rope wheel", (RX, H - .0140, 0), parent=TR)
S.lathe([(.0038, -.0050), (RZ + .0015, -.0050), (RZ + .0022, -.0040), (RZ - .0036, -.0012), (RZ - .0040, 0), (RZ - .0036, .0012), (RZ + .0022, .0040), (RZ + .0015, .0050), (.0038, .0050)], (RX, H - .0140, 0), SH, "nylon", "X", 48)
for k in range(5):
    a = TAU * k / 5
    S.cyl(.0022, .0104, (RX, H - .0140 + .0078 * math.sin(a), .0078 * math.cos(a)), SH, "slot", "X", 12, .0002)
S.cyl(.0030, .0250, (RX, H - .0140, 0), TR, "steel", "X", 16, .0005)
S.lathe([(0, H + .029), (.0110, H + .029), (.0095, H + .036), (.0080, H + .044), (.0110, H + .049)] + [(.0480 * math.sin(a), H + .096 - .0480 * math.cos(a)) for a in (math.radians(14 + 166 * i / 26) for i in range(26))] + [(0, H + .144)], (0, 0, 0), TR, "gilt", "Y", 64)

# ── the cleat, the rope belayed on it in figures of eight ──
cx = rad(CL)
S.plate([(-.013, -.038), (.013, -.038), (.016, -.030), (.016, .030), (.013, .038), (-.013, .038), (-.016, .030), (-.016, -.030)], [], .0060, (cx - .0012, CL, 0), "", "alu", .0014, rot=[("Y", 90)])
for y in (-.030, .030):
    P.screw((cx + .0048, CL + y, 0), .0042, "", "steel", "X", 30 + 900 * y)
S.cyl(.0088, .0200, (cx + .0140, CL, 0), "", "alu", "X", 28, .0020)
P.sweep([(cx + .0225 + .0060 * abs(q) ** 2.2, CL + .072 * q, 0) for q in (i / 14 for i in range(-14, 15))], [.0084 - .0040 * abs(i / 14) ** 1.6 for i in range(-14, 15)], "", "alu", 20)
eight = []
for k in range(3 * 40 + 1):
    a = TAU * k / 40
    q = math.sin(a)
    lift = .0052 * (k / 40)
    eight.append((cx + .0310 + lift + .0050 * abs(q) - .0165 * (math.cos(2 * a) < -.2) * 0, CL + .046 * q, .0135 * math.sin(2 * a) + .0004 * k / 40))
with S.part(name="belayed rope"):
    P.sweep(eight, .0036, "", "rope", 10, uv="strip")
with S.part(name="rope tail"):
    coil = [(cx + .0345 + .0040 * math.sin(3 * a), CL - .150 + .110 * math.sin(a) - .004 * a, .0300 * math.cos(a) + .0012 * a) for a in (TAU * i / 36 for i in range(-9, 3 * 36 + 1))]
    P.sweep([(cx + .046, CL - .010, .006), (cx + .043, CL - .026, .004), *coil], .0036, "", "rope", 8, uv="strip")

# ── the halyard: up before, over the wheel, down behind ──
arc = [(RX, H - .0140 + (RZ + .0002) * math.sin(a), (RZ + .0002) * math.cos(a)) for a in (math.pi * i / 16 for i in range(17))]
with S.part(name="halyard", longest=.12):
    fall = lambda z, up: [(RX + .0100 * math.sin(math.pi * q) * 0 + (cx + .034 - RX) * max(0, 1 - q * 7) ** 2, CL + .030 + (H - .014 - CL - .030) * q, z * min(1, .35 + q * 6)) for q in ((i / 40) if up else (1 - i / 40) for i in range(41))]
    P.sweep([*fall(RZ, True)[:-1], *arc, *fall(-RZ, False)[1:]], .0034, "", "rope", 8, uv="strip")

# ── what holds the cloth: two toggles in their loops, the sleeve's ends; they ride with the flag ──
FL = S.node("hoisted flag", (RX, 5.780, RZ))
for y in (5.780, 4.780):
    S.lathe([(0, -.0300), (.0050, -.0290), (.0068, -.0200), (.0056, -.0050), (.0056, .0050), (.0068, .0200), (.0050, .0290), (0, .0300)], (RX + .0060, y, RZ), FL, "toggle", "Y", 28)
    P.sweep([(RX + .0060 + .0092 * math.cos(a), y, RZ + .0092 * math.sin(a)) for a in (TAU * i / 28 for i in range(28))], .0026, FL, "rope", 8, closed=True)
    P.sweep([(RX + .0140, y, RZ), (RX + .0220, y - .001, RZ), (RX + .0300, y - .001, RZ)], .0030, FL, "rope", 8)
P.bounds()
S.write(OUT / "flag_mesh.js", longest=.08, reach=.10)
