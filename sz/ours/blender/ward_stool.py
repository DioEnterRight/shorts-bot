"""ward_stool.py: a revolving ward stool: round steel seat (top .45) on a screw, four bent tube legs with a foot ring. Output ward_stool_mesh.js; module lib/hi/props/ward_stool.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
tau, E = 2 * math.pi, "enamel"

for i in range(4):
    a = tau * i / 4 + math.pi / 4
    c, s = math.cos(a), math.sin(a)
    with S.part(name="legs", longest=9):
        P.sweep(P.path([(c * .019, .3408, s * .019), (c * .085, .354, s * .085), (c * .132, .298, s * .132), (c * .205, .022, s * .205)], .05, 9), .0128, "", "leg", 20, uv="strip", step=.08)
    with S.part(name="shoes"):
        S.lathe([(0, 0), (.0170, 0), (.0195, .005), (.0172, .026), (.0150, .032), (0, .032)], (c * .2065, 0, s * .2065), "", "rubber", "Y", 24)
    with S.part(name="leg joints"):
        P.collar((c * .170, .132, s * .170), .0185, .022, "", E)
        S.screw((c * .190, .132, s * .190), .0058, "", "steel", "X" if abs(c) > abs(s) and c > 0 else "-X" if abs(c) > abs(s) else "Z" if s > 0 else "-Z", turn=30 * i)
with S.part(name="foot ring"):
    P.sweep([(.168 * math.cos(tau * i / 56), .132, .168 * math.sin(tau * i / 56)) for i in range(56)], .0092, "", "chrome", 14, closed=True)
with S.part(name="hub", longest=.05):
    P.ring([(.0178, .250), (.0250, .250), (.0290, .258), (.0290, .268), (.0265, .272), (.0265, .354), (.0335, .360), (.0335, .378), (.0300, .384), (.0178, .384)], (0, 0, 0), "", E, "Y", 36)

H = S.node("screw column", (0, .35, 0), alone=True)
with S.part(name="spindle"):
    P.sweep([(0, .112, 0), (0, .412, 0)], .0128, H, "steel", 20)
    for start in (0, math.pi):   # a two-start right-hand thread, lead 12 mm as the module turns it
        P.sweep([(.0139 * math.cos(tau * i / 24 + start), .130 + .0005 * i, -.0139 * math.sin(tau * i / 24 + start)) for i in range(int(.25 / .0005))], .0018, H, "steel", 5)
    S.lathe([(0, .098), (.017, .098), (.019, .104), (.017, .118), (0, .118)], (0, 0, 0), H, "steel", "Y", 24)

T = S.node("seat", (0, .420, 0), H)
with S.part(name="seat plate", longest=.05):
    S.lathe([(0, .406), (.056, .406), (.062, .412), (.064, .418), (0, .418)], (0, 0, 0), T, "steel", "Y", 40)
    for i in range(4):
        a = tau * i / 4 + .3
        S.lathe([(0, .4018), (.0042, .4018), (.0056, .4028), (.0058, .4062), (0, .4062)], (.047 * math.cos(a), 0, .047 * math.sin(a)), T, "steel", "Y", 6)   # a bolt head
with S.part(name="seat pan", longest=.045):
    S.lathe([(0, .416), (.120, .416), (.152, .420), (.163, .428), (.167, .440), (.165, .4475), (.158, .4495), (.152, .445), (.146, .4415), (.135, .4425), (.115, .4417), (.0995, .4411), (.0970, .4421), (.0945, .4409), (.0920, .4420), (.0895, .4407), (.075, .4401), (.060, .4395), (.030, .4389), (0, .4385)], (0, 0, 0), T, "seat", "Y", 72)
    P.sweep([(.1635 * math.cos(tau * i / 72), .4438, .1635 * math.sin(tau * i / 72)) for i in range(72)], .0062, T, "seat", 10, closed=True)

P.bounds()
S.write(OUT / "ward_stool_mesh.js", longest=.08, reach=.035, rays=12)
