"""wallet_card.py: a worn brown leather bifold wallet, 112 x 90 mm closed: the cover folds over on its spine, three stepped card pockets with a card in each, a note pocket with two folded notes.
The bending spine is made in the module. Output wallet_card_mesh.js; module lib/en/props/wallet_card.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
HX, HZ = .054, .045
FLAT = [("X", 90)]      # a plate laid flat: its top at the given height, its thickness downwards, its y towards +Z


def slab(x0, x1, z0, z1, top, t, node, mat, bevel=.0004, r=.006):
    hx, hz = (x1 - x0) / 2, (z1 - z0) / 2
    out = [((x0 + x1) / 2 + x, y) for x, y in P.rounded(hx, hz, r, (z0 + z1) / 2, 6)]
    return S.plate(out, [], t, (0, top, 0), node, mat, min(bevel, t * .45), rot=FLAT, seg=2)


def stitches(x0, x1, z0, z1, y, node, step=.0042):
    """waxed thread: short bars sunk a little into the leather, along three sides"""
    n = int((x1 - x0) / step)
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        S.box(.0027, .0005, .0006, (x, y, z1), node, "thread", .00015, seg=1)
    m = int((z1 - z0) / step)
    for i in range(m):
        z = z0 + (i + .5) * (z1 - z0) / m
        S.box(.0006, .0005, .0027, (x1, y, z), node, "thread", .00015, seg=1)


# ── the lower half ──
with S.part(name="lower half", longest=.008):
    slab(-HX, HX, -HZ, HZ, .0021, .0021, "", "leather", .0009)
    slab(-HX + .001, HX - .0008, -HZ + .0030, HZ - .0008, .0041, .0007, "", "lining", .0003)
    for x in (HX - .0024,):      # the seam that holds the note pocket shut; on the other side the spine's leather runs in between skin and lining
        S.box(.0030, .0018, .080, (x, .0027, .002), "", "lining", .0003)
    S.box(.100, .0018, .0030, (0, .0027, HZ - .0024), "", "lining", .0003)
EDGE = (-.018, -.007, .004)
for j, z0 in enumerate(EDGE):
    top = .0041 + .0017 * (j + 1)
    with S.part(name="card pockets", longest=.008):
        slab(-HX + .0025, HX - .0012, z0, HZ - .0012, top, .0006, "", "leather", .00025, .003)
    with S.part(name="stitches", longest=.02):
        P.sweep([(-HX + .004, top - .0001, z0 + .0012), (HX - .003, top - .0001, z0 + .0012)], .00022, "", "thread", 6, step=.01)
    c = S.node(f"card {j + 1}", (0, top - .0011, z0 + .0118))
    with S.part(longest=.012):
        out = [(x, y) for x, y in P.rounded(.0428, .0270, .0032, z0 + .0118, 6)]
        S.plate(out, [], .00076, (0, top - .00070, 0), c, f"card_{j + 1}", .0001, rot=FLAT, seg=1)
with S.part(name="stitches", longest=.02):
    stitches(-HX + .006, HX - .0030, -.012, HZ - .0032, .0093, "")

# ── two notes folded once, in the note pocket ──
N = S.node("folded notes", (0, .0028, -.010))
for i in range(4):
    with S.part(longest=.010):
        slab(-.0465 + .0009 * i, .0380 + .0006 * i, -.0530 + .0010 * i, .0130, .0025 + .00020 * i, .00012, N, "notes", .00003, .0008)
for i in (0, 2):
    P.sweep([(-.0465 + .0009 * i, .0025 + .00020 * i, z / 1000) for z in range(-52, 13, 8)], .00018, N, "notes", 8)

# ── the cover ──
C = S.node("cover", (-.0580, .00625, 0))
with S.part(longest=.008):
    slab(-HX, HX, -HZ, HZ, .0125, .0021, C, "leather", .0007)
    slab(-HX + .0025, HX - .0012, -.026, HZ - .0012, .0106, .0006, C, "leather", .00025, .003)
    P.sweep([(-HX + .004, .0101, -.0248), (HX - .003, .0101, -.0248)], .00022, C, "thread", 6, step=.01)
stitches(-HX + .004, HX - .0030, -HZ + .004, HZ - .0032, .01252, C)
S.write(OUT / "wallet_card_mesh.js", longest=.012, reach=.010)
