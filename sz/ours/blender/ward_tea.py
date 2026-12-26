"""ward_tea.py: the small fluted "cutting chai" glass: thick pressed glass, twelve flutes with sharp ridges, a smooth band and a rounded lip, a heavy base. Output ward_tea_mesh.js; module lib/hi/props/ward_tea.js
(which pours the tea)."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
H, N = .085, 144
R0, R1 = .0223, .0276   # outside, at the foot and at the lip
WALL, BASE = .0028, .0096


def outer(y, d=0.0, inset=0.0):
    """a ring outside at height y; d = how deep the flutes are here"""
    R = R0 + (R1 - R0) * y / H - inset
    return [((R - d * abs(math.sin(6 * a)) ** .62) * math.cos(a), y, (R - d * abs(math.sin(6 * a)) ** .62) * math.sin(a)) for a in (2 * math.pi * i / N for i in range(N))]


def plain(y, r):
    return [(r * math.cos(2 * math.pi * i / N), y, r * math.sin(2 * math.pi * i / N)) for i in range(N)]


D = .00185
rings = [plain(.0012, R0 * .62), plain(.0002, R0 * .74), plain(0, R0 * .90), plain(.0008, R0 - .0005), outer(.0030), outer(.0055, D * .25), outer(.0085, D * .85), outer(.0125, D), outer(.0260, D), outer(.0400, D),
         outer(.0505, D), outer(.0545, D * .82), outer(.0575, D * .35), outer(.0596), outer(.0700), outer(.0795), outer(.0820, inset=-.00025), outer(.0838, inset=-.0001), outer(H, inset=.0009),
         outer(.0848, inset=.0019), outer(.0832, inset=.0026)]
rings += [plain(y, R0 + (R1 - R0) * y / H - WALL) for y in (.0780, .0600, .0420, .0260, .0150)]
ri = R0 + (R1 - R0) * BASE / H - WALL
rings += [plain(.0118, ri - .0005), plain(.0102, ri - .0016), plain(BASE, ri - .0040), plain(BASE - .0003, ri * .5)]
P.shell(rings, "", "glass")

Q.soften()
P.bounds()
S.write(OUT / "ward_tea_mesh.js", longest=.03, reach=.02, rays=8)
