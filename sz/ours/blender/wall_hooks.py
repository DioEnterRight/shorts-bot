"""wall_hooks.py: a hall coat rail: a moulded oak board with four cast-iron double coat hooks, each held by two slotted brass screws that turn. Its back stands against the wall (z = 0).
Output wall_hooks_mesh.js; module lib/en/props/wall_hooks.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
L, HB, T = .72, .130, .022
XS = (-.255, -.085, .085, .255)


def bez(a, b, c, d, n=14):
    return [tuple((1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * d[k] for k in range(3)) for t in (i / n for i in range(n + 1))]


with S.part(name="oak board", longest=.03):
    # a board with an ogee along its long edges and clipped, rounded ends: a thick back plate, a raised field on it
    S.plate([(x, y) for x, y in P.rounded(L / 2, HB / 2, .016, HB / 2, 6)], [], .0135, (0, 0, 0), "", "oak", .0030, seg=3)
    S.plate([(x, y) for x, y in P.rounded(L / 2 - .013, HB / 2 - .013, .009, HB / 2, 6)], [], .0090, (0, 0, .0130), "", "oak", .0065, seg=5)
Y0, ZF = HB / 2, T
for i, x in enumerate(XS):
    with S.part(name=f"coat hook {i + 1}", longest=.006):
        # the back plate: a drawn-out shield with a waist, thick in the middle
        prof = [(0, -.048), (.007, -.046), (.0125, -.039), (.0120, -.030), (.0085, -.022), (.0080, -.008), (.0085, .010), (.0125, .022), (.0135, .032), (.0100, .041), (0, .0455)]
        out = prof + [(-a, b) for a, b in prof[-2:0:-1]]
        S.plate([(x + a, Y0 + b) for a, b in out], [], .0052, (0, 0, ZF), "", "iron", .0018, seg=3)
        # the long upper prong: out, down in a sag and up to its ball
        up = bez((x, Y0 + .004, ZF + .002), (x, Y0 + .002, ZF + .046), (x, Y0 + .022, ZF + .074), (x, Y0 + .062, ZF + .079), 18)
        P.sweep(up, [.0066 - .0024 * math.sin(math.pi * k / 18 * .8) - .0008 * k / 18 for k in range(19)], "", "iron", 16)
        S.lathe([(0, -.0085), (.0042, -.0080), (.0060, -.0060), (.0052, -.0040), (.0088, -.0010), (.0104, .0035), (.0088, .0082), (.0048, .0108), (0, .0116)], (x, Y0 + .0690, ZF + .0796), "", "iron", "Y", 28, rot=[("X", -3)])
        # the short lower prong
        dn = bez((x, Y0 - .010, ZF + .002), (x, Y0 - .040, ZF + .016), (x, Y0 - .046, ZF + .044), (x, Y0 - .020, ZF + .047), 16)
        P.sweep(dn, [.0056 - .0016 * math.sin(math.pi * k / 16 * .8) - .0008 * k / 16 for k in range(17)], "", "iron", 14)
        S.lathe([(0, -.0060), (.0034, -.0056), (.0046, -.0042), (.0040, -.0028), (.0066, -.0006), (.0078, .0026), (.0066, .0060), (.0034, .0078), (0, .0084)], (x, Y0 - .0145, ZF + .0474), "", "iron", "Y", 24)
        # a cast bead where the prongs leave the plate
        S.lathe([(0, 0), (.0105, 0), (.0100, .0022), (.0070, .0040), (0, .0044)], (x, Y0 - .002, ZF + .0046), "", "iron", "Z", 26)
    for j, dy in enumerate((.0315, -.0380)):
        n = S.node(f"screw {i * 2 + j + 1}", (x, Y0 + dy, ZF + .0052))
        S.lathe([(0, -.0030), (.0050, -.0030), (.0062, -.0006), (.0062, .0002), (.0040, .0014), (0, .0018)], (x, Y0 + dy, ZF + .0050), n, "brass", "Z", 26)
        S.box(.0110, .0012, .0006, (x, Y0 + dy, ZF + .0066), n, "slot", 0, rot=[("Z", 25 + 37 * (i * 2 + j) % 90)])
S.write(OUT / "wall_hooks_mesh.js", longest=.03, reach=.02)
