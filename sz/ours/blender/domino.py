"""domino.py: an old bone-and-ebony domino tile, 50 x 25 x 10 mm: a bone face with sunk frames and a sunk divider, an ebony back, held by a brass pin whose domed head is the spinner in the middle of the face.
It stands on its short edge, face to +Z, and falls forward round its lower front edge. Output domino_mesh.js; module lib/en/props/domino.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
W, H, T, BONE = .025, .050, .010, .0058      # the face of bone is thicker than the ebony back
T0 = -T / 2
N = S.node("tile", (0, 0, T / 2))


def rr(hx, hy, r, cy=0, n=6):
    return [(x, y) for x, y in P.rounded(hx, hy, r, cy, n)]


C = H / 2
with S.part(longest=.004):
    S.plate(rr(W / 2, H / 2, .0022, C), [], T - BONE - .00008, (0, 0, T0), N, "ebony", .0007, seg=3)
    # the face: a slab with two sunk panels, a rim round each and the bar between them
    top = T / 2
    S.plate(rr(W / 2, H / 2, .0022, C), [], BONE - .0006, (0, 0, top - BONE), N, "bone", .0004, seg=2)
    holes = [rr(W / 2 - .0022, H / 4 - .0024, .0012, C + s * (H / 4 - .0003)) for s in (1, -1)]
    S.plate(rr(W / 2 - .0002, H / 2 - .0002, .0021, C), holes, .0007, (0, 0, top - .0007), N, "bone", .00022, seg=2)
# the two printed cards lie on the panels (module); the pin goes right through
S.lathe([(0, .0011), (.0008, .00105), (.0016, .0007), (.0020, .0002), (.0020, -.0004), (0, -.0004)], (0, C, top), N, "brass", "Z", 28)
S.lathe([(0, .0006), (.0010, .0005), (.0014, .0001), (.0014, -.0003), (0, -.0003)], (0, C, T0), N, "brass", "Z", 24, rot=[("Y", 180)])
S.write(OUT / "domino_mesh.js", longest=.004, reach=.006)
