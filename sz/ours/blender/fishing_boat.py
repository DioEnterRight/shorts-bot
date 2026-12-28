"""fishing_boat.py: a Danish motor cutter of the 1930s, 12.2 m, whole: carvel hull of oak with frames, stringers and beams, deck, bulwark, rudder and two-bladed propeller whose blades turn; wheelhouse with its wheel;
engine room with a hot-bulb engine; fish hold with ice pounds; forecastle with two bunks and a stove; after store; winch, mast, boom, net, anchor; the chocks it stands on ashore.
The lines: fishing_boat_lines.py; the parts: _hull, _deck, _gear, _rooms; helpers: _kit. Sizes, sources and what is assumed: sz/ours/models/proof/fishing_boat/rounds.md.
Axes: +X = the bow, y = 0 the ground, +Z = starboard = the side the films look at. Output fishing_boat_mesh.js; module lib/en/props/fishing_boat.js."""
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
import fishing_boat_deck
import fishing_boat_hull
import fishing_boat_rooms

fishing_boat_hull.build()
fishing_boat_deck.build()
fishing_boat_rooms.build()
P.bounds()
S.write(OUT / "fishing_boat_mesh.js", longest=1.0, reach=.16, rays=12)
