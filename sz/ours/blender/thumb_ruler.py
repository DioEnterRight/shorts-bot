"""thumb_ruler.py: a joiner's 12-inch boxwood rule with bevelled edges, brass end caps and a brass slide with a ribbed thumb rest and an open sight. The slide runs the length of the rule.
Output thumb_ruler_mesh.js; module lib/en/props/thumb_ruler.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
L, HZ, Y0, T = .3048, .0150, .0016, .0046
with S.part(name="boxwood rule", longest=.012):
    # its section: flat below, the two long edges thinned to a bevel
    sec = [(-HZ, Y0), (HZ, Y0), (HZ, Y0 + .0018), (HZ - .0046, Y0 + T), (-HZ + .0046, Y0 + T), (-HZ, Y0 + .0018)]
    S.plate([(-z, y) for z, y in sec][::-1], [], L, (-L / 2, 0, 0), "", "box", .0004, rot=[("Y", 90)], seg=2)
for s in (1, -1):
    with S.part(name=f"brass cap {1 if s < 0 else 2}", longest=.008):
        cap = [(-HZ - .0007, 0), (HZ + .0007, 0), (HZ + .0007, Y0 + .0024), (HZ - .0042, Y0 + T + .0008), (-HZ + .0042, Y0 + T + .0008), (-HZ - .0007, Y0 + .0024)]
        S.plate([(-z, y) for z, y in cap][::-1], [], .0110, (s * (L / 2 - .0045) - .0055, 0, 0), "", "brass", .0005, rot=[("Y", 90)], seg=2)
    for z in (-.0062, .0062):
        P.screw((s * (L / 2 - .0045), Y0 + T + .0008, z), .0019, "", "brass", "Y", 35 * s)
# ── the slide: a brass sleeve open in the middle, rails over both edges, a ribbed thumb rest on the back rail ──
X = -.090
N = S.node("thumb slide", (X, .004, 0))
W = .0300
with S.part(longest=.006):
    for s in (1, -1):       # the two side cheeks go round the bevelled edges
        S.box(W, .0076, .0018, (X, .0043, s * (HZ + .0013)), N, "brass", .0005)
        S.box(W, .0009, .0060, (X, .00095, s * (HZ - .0016)), N, "brass", .0002)
    for s in (1, -1):       # the two bridges over the top
        S.box(.0072, .0016, 2 * HZ + .0044, (X + s * (W / 2 - .0036), .0077, 0), N, "brass", .0005)
    S.box(W, .0016, .0060, (X, .0077, -HZ + .0008), N, "brass", .0004)
    # the thumb rest: a dished pad on a neck, ribs across it
    S.box(.0120, .0040, .0050, (X, .0098, -HZ + .0010), N, "brass", .0010)
    pad = [(-.0085, .0118), (-.0070, .0142), (-.0040, .0134), (0, .0130), (.0040, .0134), (.0070, .0142), (.0085, .0118)]
    S.plate([(X + a, b) for a, b in pad], [], .0125, (0, 0, -HZ - .0050), N, "brass", .0007, seg=2)
for i in range(7):
    a = -.0054 + i * .0018
    y = .0130 + .0012 * (abs(a) / .0070) ** 2
    P.sweep([(X + a, y, -HZ - .0040), (X + a, y, -HZ + .0066)], .0004, N, "brass", 8)
P.sweep([(X, .0072, -HZ + .0036), (X, .0072, HZ + .0010)], .00016, N, "slot", 6)      # the sight: a fine wire across the opening
S.lathe([(0, 0), (.0030, 0), (.0034, .0006), (.0034, .0044), (.0028, .0052), (0, .0054)], (X, .0046, HZ + .0020), N, "brass", "Z", 24)    # the little clamp screw in front
S.box(.0052, .0007, .0010, (X, .0046, HZ + .0072), N, "slot", 0)
S.write(OUT / "thumb_ruler_mesh.js", longest=.012, reach=.012)
