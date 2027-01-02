"""carrom_powder.py: the round tin of carrom powder (7 cm across, 11 cm high): seamed tin body, a sifter top with holes, white powder, a press-on lid. For sz/ours/lib/hi/props/carrom_powder.js"""
import math
import sys
from pathlib import Path

import shapes as S

OUT = Path(sys.argv[sys.argv.index("--") + 1])
S.reset()
P = S.part
with P(name="powder tin", longest=.03):
    S.lathe([(0, .002), (.0325, .002), (.0335, 0), (.0350, .0004), (.0356, .0022), (.0350, .0040), (.0340, .0050), (.0340, .0900), (.0350, .0908), (.0356, .0922), (.0350, .0936), (.0338, .0942), (.0318, .0942), (.0318, .0900), (.0316, .0870), (.0316, .0060), (0, .0060)], (0, 0, 0), mat="tin", seg=72)
    S.box(.0022, .083, .0008, (0, .0475, -.0341), mat="tin", bevel=.0003)
# the sifter: a tin plate with a ring of round holes
holes = [[(cx + .0021 * math.cos(q * math.pi / 8), cy + .0021 * math.sin(q * math.pi / 8)) for q in range(16)] for n, R in ((1, 0), (6, .0085), (12, .0165)) for k in range(n) for cx, cy in [(R * math.cos(2 * math.pi * k / n), R * math.sin(2 * math.pi * k / n))]]
with P(name="sifter", longest=.012):
    S.plate([(.0317 * math.cos(q * math.pi / 32), .0317 * math.sin(q * math.pi / 32)) for q in range(64)], holes, .0007, (0, .0890, 0), mat="tin", bevel=.0002, rot=[("X", -90)], seg=1)
with P(name="powder", longest=.01):
    S.lathe([(0, .0865), (.008, .0862), (.017, .0845), (.026, .0832), (.0314, .0828), (.0314, .0700), (0, .0700)], (0, 0, 0), mat="powder", seg=48)
L = S.node("powder lid", (0, .0905, 0), alone=True)
S.lathe([(0, .1062), (.0120, .1062), (.0135, .1072), (.0262, .1072), (.0276, .1062), (.0330, .1062), (.0352, .1056), (.0362, .1042), (.0364, .0950), (.0370, .0944), (.0370, .0938), (.0362, .0936), (.0359, .0940), (.0358, .1040), (.0345, .1052), (0, .1052)], (0, 0, 0), L, "lid", seg=72)
with P(longest=.02):
    for i in range(48):
        a = 2 * math.pi * i / 48
        S.box(.0011, .0062, .0011, (.0364 * math.sin(a), .0995, .0364 * math.cos(a)), L, "lid", .0004, rot=[("Y", math.degrees(a))], seg=1)
S.write(OUT / "carrom_powder_mesh.js", longest=.03, reach=.02, rays=14)
