"""umbrella.py: the rigid parts of a gents' walking umbrella: elm crook, brass collar, steel shaft with its two spring catches, the runner with its crown, the top notch, the ferrule, and a small oak
display stand that holds the crook upright. Ribs, stretchers and cloth change shape as it opens: the module computes them. Output umbrella_mesh.js; module lib/en/props/umbrella.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
Y0 = .022          # the bottom of the crook's bend above the floor: it lies in the stand's groove
RH = .014          # half the crook's stick
BEND = .041        # the bend's middle line
NOTCH = Y0 + .835  # where the ribs are pinned
RUN = NOTCH - .505  # the runner's pins when shut


def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), 0) for i in range(n + 1)]


# ── the crook: straight grip, a half round, the short end coming up, domed ──
cy = Y0 + RH + BEND
pts = [(0, Y0 + .176, 0), (0, cy, 0), *arc(-BEND, cy, BEND, 0, -180, 48)[1:], (-2 * BEND, cy + .022, 0)]
rad = [RH * .86] + [RH] * (len(pts) - 1)
for i, k in enumerate((.97, .86, .62, .28)):
    pts.append((-2 * BEND, cy + .022 + .0045 * (i + 1), 0))
    rad.append(RH * k)
S.node("handle", (0, Y0 + .11, 0))
with S.part(name="handle", longest=.02):
    P.sweep(pts, rad, "handle", "elm", 56)
with S.part(name="collar", longest=.02):
    S.lathe([(.0055, 0), (.0122, .0004), (.0130, .0030), (.0118, .0055), (.0122, .0180), (.0128, .0205), (.0100, .0225), (.0056, .0228)], (0, Y0 + .174, 0), "", "brass", "Y", 48)

# ── the shaft and the top ──
S.cyl(.0050, NOTCH - Y0 - .185, (0, (NOTCH + Y0 + .185) / 2, 0), "", "shaft", "Y", 32, .0004)
with S.part(name="top notch", longest=.01):
    S.lathe([(.0050, -.012), (.0085, -.011), (.0085, -.004), (.0128, -.003), (.0128, .0028), (.0085, .0036), (.0075, .012), (.0050, .013)], (0, NOTCH, 0), "", "brass", "Y", 40)
with S.part(name="ferrule", longest=.012):
    S.lathe([(.0050, .012), (.0090, .015), (.0088, .022), (.0062, .027), (.0055, .050), (.0042, .060), (.0046, .066), (.0030, .070), (0, .0715)], (0, NOTCH, 0), "", "ferrule", "Y", 40)

# ── the two spring catches: a sprung tongue standing out of a slot; the runner presses it in ──
for name, y in (("lower spring", NOTCH - .539), ("upper spring", NOTCH - .279)):
    S.node(name, (0, y, 0))
    with S.part(name=name):
        S.plate([(.0030, .000), (.0082, .0085), (.0078, .0105), (.0030, .022)], [], .0022, (0, y, -.0011), name, "brass", .0003)
    with S.part(name=f"{name} slot"):
        S.box(.0006, .030, .0030, (.0050, y + .010, 0), "", "slot", 0)

# ── the runner: a brass tube round the shaft with a collar to push by and a slotted crown for the stretchers ──
S.node("runner", (0, RUN, 0))
with S.part(name="runner", longest=.012):
    P.ring([(.0058, -.040), (.0090, -.040), (.0103, -.038), (.0103, -.033), (.0086, -.031), (.0086, -.006), (.0132, -.005), (.0132, .004), (.0090, .006), (.0058, .006)], (0, RUN, 0), "runner", "brass", "Y", 48)

# ── the stand: a turned oak disc with two cheeks round the crook's bend ──
with S.part(name="stand foot", longest=.03):
    S.lathe([(0, 0), (.104, 0), (.110, .004), (.110, .016), (.104, .0215), (0, .0215)], (-.041, 0, 0), "", "oak", "Y", 72)
for i, s in enumerate((1, -1)):
    with S.part(name=f"stand cheek {i + 1}", longest=.02):
        S.box(.112, .020, .016, (-.041, .031, s * (RH + .0085)), "", "oak", .005)
    for x in (-.084, .002):
        P.screw((x, .031, s * (RH + .0172)), .0032, "", "brass", "Z" if s > 0 else "-Z", 25)
S.write(str(OUT / "umbrella_mesh.js"), longest=.03)
