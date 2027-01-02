"""ward_fan.py: an old Indian three-blade ceiling fan, cream-white: canopy cup, down rod, motor with its trim ring, three pressed blades on their irons. Output ward_fan_mesh.js; module lib/hi/props/ward_fan.js.
y = 0 is the ceiling; everything hangs below it. Sweep 1.2 m."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
tau, E = 2 * math.pi, "cream"

with S.part(name="canopy"):
    S.lathe([(0, 0), (.066, 0), (.068, -.004), (.066, -.009), (.052, -.016), (.046, -.040), (.030, -.062), (.018, -.066), (.0155, -.076), (0, -.076)], (0, 0, 0), "", E, "Y", 48)
    for i in range(3):
        a = tau * i / 3 + .4
        P.screw((.0585 * math.cos(a), -.0126, .0585 * math.sin(a)), .0048, "", "steel", "-Y", turn=50 * i)
with S.part(name="down rod", longest=9):
    P.sweep([(0, -.066, 0), (0, -.325, 0)], .0126, "", E, 24, step=.09)
    P.collar((0, -.318, 0), .019, .030, "", E)
    P.sweep([(-.024, -.318, 0), (.024, -.318, 0)], .0036, "", "steel", 10)
with S.part(name="lower cup"):
    S.lathe([(0, -.303), (.018, -.303), (.022, -.318), (.034, -.335), (.048, -.346), (.052, -.3525), (.040, -.357), (0, -.357)], (0, 0, 0), "", E, "Y", 40)

# ── the motor: the casing turns with the blades ──
M = S.node("fan motor", (0, -.40, 0))
with S.part(name="motor casing"):
    S.lathe([(0, -.3565), (.030, -.3570), (.052, -.360), (.088, -.368), (.108, -.377), (.117, -.386), (.119, -.394), (.114, -.398), (.114, -.404), (.119, -.408), (.117, -.420), (.108, -.431), (.090, -.440), (.066, -.445), (0, -.445)], (0, 0, 0), M, E, "Y", 72)
    S.lathe([(.1135, -.3965), (.1215, -.3975), (.1230, -.401), (.1215, -.4045), (.1135, -.4055)], (0, 0, 0), M, "trim", "Y", 72)
    for i in range(6):
        a = tau * i / 6 + .1
        P.screw((.096 * math.cos(a), -.3705, .096 * math.sin(a)), .0046, M, "steel", "Y", turn=33 * i)
with S.part(name="motor cover"):
    S.lathe([(0, -.452), (.052, -.452), (.060, -.454), (.052, -.462), (.034, -.472), (.014, -.478), (0, -.479)], (0, 0, 0), M, E, "Y", 48)
    S.lathe([(.053, -.451), (.063, -.4525), (.063, -.4565), (.053, -.458)], (0, 0, 0), M, "trim", "Y", 56)
    S.lathe([(0, -.4775), (.0105, -.4785), (.0095, -.486), (.0045, -.490), (0, -.491)], (0, 0, 0), M, "trim", "Y", 24)

# ── the blades on their irons ──
B = S.node("fan blades", (0, -.4495, 0))
PITCH = math.radians(11)


def blade_point(r, w, side):
    """w across the blade from its middle; pitched about its own length, a little cupped"""
    cup = -.008 * (1 - (2 * w / .14) ** 2)
    return (r, -.4535 + w * math.sin(PITCH) + cup * .6 - .004 * (r - .16), w * math.cos(PITCH))


def width(r):
    t = (r - .160) / .440
    base = .100 + .040 * min(1, t * 1.6)
    if r < .185:
        base *= .72 + .28 * math.sin((r - .160) / .025 * math.pi / 2)
    if r > .540:
        base *= max(.06, math.cos((r - .540) / .061 * math.pi / 2)) ** .55
    return base


for i in range(3):
    a = tau * i / 3 + math.pi / 2
    c, s = math.cos(a), math.sin(a)

    def turn(p):
        return (p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c)
    rs = [.160 + .440 * k / 26 for k in range(27)]
    rs = rs[:-1] + [.592, .5975, .600]
    with S.part(name="fan blades", longest=9):
        P.surface(lambda u, v: turn(blade_point(rs[int(round(v * (len(rs) - 1)))], (u - .5) * width(rs[int(round(v * (len(rs) - 1)))]), 0)), 12, len(rs) - 1, .0026, B, "blade", uv=lambda u, v: (u * .13, v * .44))
        P.sweep([turn(blade_point(r, -.5 * width(r), 0)) for r in rs] + [turn(blade_point(r, .5 * width(r), 0)) for r in reversed(rs)], .0021, B, "blade", 6, closed=True)
    # the iron: one pressed plate from the rotor out under the blade, with a rib down its middle
    def iron(u, v):
        r = .062 + .186 * v
        half = .024 - .008 * math.sin(math.pi * min(1, v / .62)) + .026 * max(0, (v - .55) / .45) * (1 if v < .93 else max(0, (1 - v) / .07) ** .4)
        w = (u - .5) * 2 * half
        k = min(1, max(0, (r - .118) / .050))
        k = k * k * (3 - 2 * k)
        y = -.4500 * (1 - k) + (blade_point(max(r, .160), w, 0)[1] - .0027) * k
        return turn((r, y, w))
    with S.part(name="blade irons", longest=9):
        P.surface(iron, 10, 30, .0038, B, "cream", uv=lambda u, v: (u * .06, v * .19))
        P.sweep([turn((p[0] * c + p[2] * s, p[1] - .0040, -p[0] * s + p[2] * c)) for p in (iron(.5, k / 24) for k in range(1, 23))], .0036, B, "cream", 8)
        for w in (-.030, .030, 0.0):
            r_ = .232 if not w else .192
            q = blade_point(r_, w, 0)
            S.cyl(.0064, .0036, turn((r_, q[1] - .0078, q[2])), B, "trim", "Y", 16, .0012)
        for w in (-.012, .012):
            P.screw(turn((.078, -.4542, w)), .0046, B, "steel", "-Y", turn=40 * i)
    # a gilt line pressed round the underside of each blade
    with S.part(name="blade lines", longest=9):
        P.sweep([turn((p[0], p[1] - .0030, p[2])) for p in ([blade_point(r, -.34 * width(r), 0) for r in rs[6:-4]] + [blade_point(r, .34 * width(r), 0) for r in reversed(rs[6:-4])])], .0011, B, "trim", 5, closed=True)

P.bounds()
S.write(OUT / "ward_fan_mesh.js", longest=.12, reach=.04, rays=12)
