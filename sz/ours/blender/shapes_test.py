"""shapes_test.py: one of each helper, small and fast: `bash sz/ours/blender/run.sh shapes_test <folder>`, then `node sz/ours/tests/meshpack_test.mjs <folder>`."""
import sys
from pathlib import Path

import shapes as S

S.reset()
S.box(.3, .1, .2, (0, .05, 0), mat="oak", bevel=.006, uv=("box", .3, .1, True))
with S.part(name="turned foot"):
    S.lathe([(0, 0), (.02, 0), (.03, .01), (.012, .04), (0, .04)], (.1, .1, 0), bevel=.001)
S.tube([(-.1, .1, 0), (-.1, .16, 0), (0, .18, 0), (.05, .15, 0)], .006)
S.plate([(-.05, 0), (.05, 0), (.05, .06), (-.05, .06)], [[(-.02, .02), (.02, .02), (.02, .04), (-.02, .04)]], .008, (0, .02, .1), bevel=.0015)
S.screw((.1, .05, .1), .006)
D = S.node("tray", (0, .12, .05), alone=True)
S.box(.1, .01, .1, (0, .12, .05), D, "oak", .002)
C = S.node("coin", (.02, .13, .05), parent=D)
S.cyl(.01, .003, (.02, .13, .05), C, "nickel", seg=20, bevel=.0004)
S.write(Path(sys.argv[-1]) / "shapes_test_mesh.js")
