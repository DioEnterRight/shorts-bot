"""park_bench.py: the single-sided Paris bench of the 1860s: two moulded cast-iron sides with scrolls and raised edges, two oak seat slats, one back slat, round-headed bolts with nuts under them.
Output park_bench_mesh.js; module lib/en/props/park_bench.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
SEAT, BACK, SW, ST, BT, IRON, L = .43, .98, .135, .035, .045, .046, 2.0
F, U = .3075, .43 - .035


def spline(p, n=20):
    """a smooth curve through the points, n steps in all"""
    q = [tuple(2 * a - b for a, b in zip(p[0], p[1])), *p, tuple(2 * a - b for a, b in zip(p[-1], p[-2]))]
    out = []
    for i in range(n + 1):
        u = i / n * (len(p) - 1)
        k = min(len(p) - 2, int(u))
        t = u - k
        a, b, c, d = q[k:k + 4]
        out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(len(b))))
    return out


def ribbon(pts, widths, x, thick=IRON, rim=True):
    """a member of the casting: drawn in (z, y) with its width at every point, its edges rounded, a raised bead along both edges of both faces"""
    c = spline([(z, y, w) for (z, y), w in zip(pts, [widths[0] + (widths[-1] - widths[0]) * i / (len(pts) - 1) if len(widths) == 2 else widths[i] for i in range(len(pts))])])
    left, right = [], []
    for i, (z, y, w) in enumerate(c):
        a, b = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]
        dz, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dz, dy)
        left.append((z - dy / n * w / 2, max(.010, y + dz / n * w / 2)))
        right.append((z + dy / n * w / 2, max(.010, y - dz / n * w / 2)))
    S.plate([(-z, y) for z, y in left + right[::-1]], [], thick, (x - thick / 2, 0, 0), "", "iron", .0065, rot=[("Y", 90)], seg=2)
    if rim:
        for side, s in ((left, 1), (right, -1)):
            for f in (1, -1):
                line = []
                for (z, y), (cz, cy, w) in zip(side, c):
                    k = .0105 / max(.02, w / 2)
                    line.append((x + f * (thick / 2 - .0004), y + (cy - y) * k, z + (cz - z) * k))
                P.sweep(line, .0032, "", "iron", 6)


def scroll(z, y, r, tube, x, turns=1.0):
    """a cast volute: it winds in on itself and ends in a boss"""
    n = 24
    pts = [(x, y + r * (1 - .55 * i / n) * math.sin(2 * math.pi * turns * i / n + 1.2), z + r * (1 - .55 * i / n) * math.cos(2 * math.pi * turns * i / n + 1.2)) for i in range(n + 1)]
    P.sweep(pts, [tube * (1 - .25 * i / n) for i in range(n + 1)], "", "iron", 10)
    S.lathe([(0, -.013), (.0070, -.012), (.0105, -.006), (.0105, .006), (.0070, .012), (0, .013)], (x, *pts[-1][1:]), "", "iron", "X", 20)


XS = (-(L / 2 - .17), L / 2 - .17)
lean = math.atan2(.04, .14)
for i, x in enumerate(XS):
    with S.part(name=f"cast iron side {i + 1}", longest=.03):
        ribbon([(-F + .035, .012), (-.2, .12), (-.155, .27), (-.145, U - .03), (-.17, .55), (-.212, .72), (-.248, .86), (-.268, .955)], [.07, .05, .058, .07, .05, .046, .042, .034], x)
        ribbon([(F - .035, .012), (.225, .1), (.165, .2), (.155, .3), (.175, U - .025)], [.07, .044, .042, .05, .07], x)
        ribbon([(-.165, U - .028), (-.04, U - .034), (.09, U - .028), (.2, U - .02)], [.056, .042, .044, .036], x)
        ribbon([(-.172, .15), (-.08, .235), (.01, .262), (.09, .23), (.172, .165)], [.032, .03, .036, .03, .032], x, IRON * .7)
        for z, y, r, t in ((-.085, .315, .050, .0105), (.075, .322, .044, .0105), (-.004, .318, .026, .0085), (-.268, .962, .021, .0110), (.208, U - .032, .017, .0095)):
            scroll(z, y, r, t, x, 1.15 if r > .03 else .9)
        S.lathe([(0, 0), (.030, 0), (.034, .004), (.030, .010), (.021, .013), (.019, .018), (.010, .022), (0, .023)], (x + IRON * .35, .262, .006), "", "iron", "X", 32)      # a rosette on the middle of the brace, both faces
        S.lathe([(0, 0), (.030, 0), (.034, .004), (.030, .010), (.021, .013), (.019, .018), (.010, .022), (0, .023)], (x - IRON * .35, .262, .006), "", "iron", "X", 32, rot=[("Z", 180)])
        for z in (-F + .045, F - .045):
            S.box(IRON + .034, .015, .092, (x, .0075, z), "", "iron", .0050)
    for z in (-F + .045, F - .045):
        for dz in (-.030, .030):
            P.screw((x + .0, .0148, z + dz), .0075, "", "steel", "Y", 20 + 300 * dz)


def slat(t, y, z, tilt, name):
    with S.part(name=name, longest=.06):
        S.box(L, t, SW, (0, y, z), "", "wood", .0070, rot=[("X", tilt)], seg=4)


def bolt(at, tilt, deep):
    """a round head on top, a washer and a nut under the iron"""
    r = [("X", tilt)]
    S.lathe([(.0145, 0), (.0140, .0024), (.0112, .0052), (.0060, .0070), (0, .0076)], at, "", "steel", "Y", 20, rot=r)
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    b = (at[0], at[1] - deep * c, at[2] - deep * s)
    S.lathe([(0, 0), (.0135, 0), (.0135, .0022), (0, .0022)], b, "", "steel", "Y", 16, rot=[*r, ("X", 180)])
    S.plate([(.0105 * math.cos(math.pi * i / 3), .0105 * math.sin(math.pi * i / 3)) for i in range(6)], [], .0085, (b[0], b[1] - .0022 * c, b[2] - .0022 * s), "", "steel", .0010, rot=[*r, ("X", 90)], seg=1)


for i, z in enumerate((-.048, .102)):
    slat(ST, SEAT - ST / 2, z, 0, f"seat slat {i + 1}")
    for x in XS:
        for dz in (-.035, .035):
            bolt((x, SEAT - .0004, z + dz), 0, ST + .052)
by, bz, tl = BACK - SW / 2 - .002, -.214, 90 - math.degrees(lean)
slat(BT, by, bz, tl, "back slat")
for x in XS:
    for k in (-.035, .035):
        up, out = (math.cos(lean), -math.sin(lean)), (math.sin(lean), math.cos(lean))
        bolt((x, by + up[0] * k + out[0] * (BT / 2 - .0004), bz + up[1] * k + out[1] * (BT / 2 - .0004)), tl, BT + .046)
S.write(OUT / "park_bench_mesh.js", longest=.08, reach=.10)
