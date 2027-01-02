"""ward_drip.py: a ward drip stand on five castors with a sliding pole, hooks, the bottle's hanger and the drip set's solid parts. Output ward_drip_mesh.js; module lib/hi/props/ward_drip.js
(which draws the clear bottle, the saline, the chamber and the line)."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
tau = 2 * math.pi

# ── the five-leg base ──
with S.part(name="base hub"):
    S.lathe([(0, .070), (.030, .070), (.040, .078), (.042, .100), (.034, .108), (.024, .120), (.019, .150), (0, .150)], (0, 0, 0), "", "enamel", "Y", 40)
for i in range(5):
    a = tau * i / 5 + math.pi / 2 + .31
    c, s = math.cos(a), math.sin(a)
    with S.part(name="base legs", longest=9):
        P.sweep(P.path([(c * .030, .094, s * .030), (c * .16, .098, s * .16), (c * .262, .088, s * .262)], .09, 8), .0125, "", "enamel", 16, step=.05)
        P.collar((c * .262, .088, s * .262), .016, .018, "", "enamel")
    P.castor(c * .262, s * .262, f"castor wheel {i + 1}", R=.029, w=.019, top=.086, trail=.006)

# ── the outer tube (bored), its clamp collar and knob ──
with S.part(name="stand tube", longest=9):
    up = [.105 + 1.095 * i / 10 for i in range(11)]
    P.ring([(.0160, y) for y in up] + [(.0118, y) for y in reversed(up)], (0, 0, 0), "", "steel", "Y", 28)
    P.ring([(.0118, -.028), (.0205, -.028), (.0225, -.022), (.0225, .022), (.0205, .028), (.0118, .028)], (0, 1.212, 0), "", "steel", "Y", 28)
    P.collar((.0235, 1.212, 0), .0095, .012, "", "steel", "X")
K = S.node("height knob", (.030, 1.212, 0))
with S.part(name="height knob"):
    S.cyl(.0045, .012, (.033, 1.212, 0), K, "steel", "X", 12, .0006)
    S.plate([((.0150 + .0028 * math.cos(6 * t)) * math.cos(t), (.0150 + .0028 * math.cos(6 * t)) * math.sin(t)) for t in (tau * i / 48 for i in range(48))], [], .011, (.038, 1.212, 0), K, "bakelite", .0022, rot=[("Y", 90)])
    S.screw((.0492, 1.212, 0), .0055, K, "steel", "X", turn=25)

# ── the inner pole with its hooks ──
Y = S.node("drip pole", (0, 1.212, 0))
with S.part(name="inner pole", longest=9):
    P.sweep([(0, .760, 0), (0, 1.628, 0)], .0102, Y, "steel", 18, step=.12)
    P.collar((0, 1.612, 0), .0165, .034, Y, "steel")
    S.lathe([(0, 1.628), (.012, 1.628), (.0128, 1.636), (.008, 1.646), (0, 1.649)], (0, 0, 0), Y, "steel", "Y", 24)
with S.part(name="hooks"):
    for i in range(4):
        a = tau * i / 4
        c, s = math.cos(a), math.sin(a)
        pts = [(.012, 1.612), (.045, 1.616), (.074, 1.606), (.090, 1.610), (.096, 1.628), (.092, 1.640)]
        P.sweep(P.path([(c * r, y, s * r) for r, y in pts], .012, 6), .0032, Y, "steel", 10)
        S.lathe([(0, -.0045), (.0045, -.0028), (.0050, 0), (.0038, .0032), (0, .0045)], (c * .092, 1.641, s * .092), Y, "steel", "Y", 16)

# ── the bottle's hanger, neck fittings and the drip set ──
BX = .082
with S.part(name="bottle hanger"):
    P.sweep(P.path([(BX - .016, 1.556, 0), (BX - .012, 1.590, 0), (BX, 1.6035, 0), (BX + .012, 1.590, 0), (BX + .016, 1.556, 0)], .01, 5), .0021, Y, "nylon", 8)
with S.part(name="bottle stopper"):
    S.lathe([(0, 1.352), (.0125, 1.352), (.0150, 1.356), (.0150, 1.372), (.0135, 1.374), (0, 1.374)], (BX, 0, 0), Y, "nylon", "Y", 28)
    S.lathe([(0, 1.344), (.0105, 1.344), (.0112, 1.348), (.0105, 1.353), (0, 1.353)], (BX, 0, 0), Y, "rubber", "Y", 24)
with S.part(name="chamber ends"):
    S.lathe([(0, 1.318), (.0035, 1.318), (.0050, 1.326), (.0132, 1.329), (.0132, 1.340), (.004, 1.345), (0, 1.345)], (BX, 0, 0), Y, "nylon", "Y", 24)
    S.lathe([(0, 1.247), (.0030, 1.247), (.0048, 1.258), (.0130, 1.262), (.0130, 1.270), (0, 1.270)], (BX, 0, 0), Y, "nylon", "Y", 24)
# the roller clamp: a shell open at the front, the wheel in its slot
CX, CY = BX, 1.040
with S.part(name="clamp body"):
    S.box(.020, .066, .005, (CX, CY, -.0085), Y, "nylon", .0022)
    for sx in (-1, 1):
        S.box(.0036, .066, .019, (CX + sx * .0088, CY, .0022), Y, "nylon", .0014)
    for sy in (-1, 1):
        S.box(.0212, .006, .019, (CX, CY + sy * .033, .0022), Y, "nylon", .0022)
R = S.node("clamp roller", (CX, CY + .014, .0090), Y)
with S.part(name="clamp roller"):
    P.ring([(.0022, -.0060), (.0080, -.0060), (.0088, -.0044), (.0088, .0044), (.0080, .0060), (.0022, .0060)], (CX, CY + .014, .0090), R, "blue", "X", 24)
    for i in range(14):
        a = tau * i / 14
        S.box(.0092, .0016, .0016, (CX, CY + .014 + .0088 * math.cos(a), .0090 + .0088 * math.sin(a)), R, "blue", .0004, rot=[("X", math.degrees(a))])
    S.cyl(.0021, .0132, (CX, CY + .014, .0090), R, "steel", "X", 10, .0003)
# the lower end: the connector with its blue guard, parked in a clip on the pole
with S.part(name="line connector"):
    S.lathe([(0, .752), (.0030, .752), (.0034, .762), (.0062, .766), (.0062, .786), (.0042, .790), (.0036, .806), (0, .806)], (.046, 0, .028), Y, "nylon", "Y", 20)
    S.lathe([(0, .726), (.0012, .726), (.0024, .752), (.0048, .752), (.0048, .757), (0, .757)], (.046, 0, .028), Y, "blue", "Y", 16)
with S.part(name="line clip"):
    P.sweep(P.path([(.0100, .776, .002), (.030, .776, .018), (.040, .776, .026)], .012, 6), .0022, Y, "steel", 8)
    P.ring([(.0066, -.006), (.0088, -.006), (.0088, .006), (.0066, .006)], (.046, .776, .028), Y, "steel", "Y", 20)
    P.collar((0, .776, 0), .0145, .016, Y, "steel")

P.bounds()
S.write(OUT / "ward_drip_mesh.js", longest=.12, reach=.035, rays=12)
