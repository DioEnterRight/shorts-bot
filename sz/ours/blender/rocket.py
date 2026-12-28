"""rocket.py: a two-stage launcher of the 1960s with its crew capsule, whole (rocket_first.py: stand and first stage, rocket_second.py: interstage ring, second stage, instrument ring, rocket_top.py: adapter, service module, capsule, escape tower).
Metres, +Y up, y = 0 the ground under the stand, the rocket's axis at x = z = 0, +Z the side that faces the camera. Writes rocket_mesh.js for rocket.js."""
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
import rocket_first
import rocket_second
import rocket_top

rocket_first.build()
rocket_second.build()
rocket_top.build()
P.bounds()
S.write(OUT / "rocket_mesh.js", longest=2.2, reach=.16, rays=12)
