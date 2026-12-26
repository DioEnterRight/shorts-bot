"""ward_table.py: a government-hospital ward table: welded square-tube legs and a pressed steel apron in hammer paint, a top of seven teak boards running along x in an aluminium edge trim, one shallow steel drawer with things in it.
Top 1.02 wide, 1.10 deep, its face at .742 (the film's size; an .88 carrom board lies toward the back). Output ward_table_mesh.js; module lib/hi/props/ward_table.js."""
import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix
import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
rng = np.random.default_rng(9)
W, D, H = 1.02, 1.10, .742   # top: width (x), depth (z), height of its face
TOP = H
HX, HZ = W / 2, D / 2
LX, LZ = HX - .051, HZ - .051      # the legs' middles
XA, ZA = HX - .043, HZ - .043      # the apron's panels
AT, AH = H - .034, .090            # the apron: its top edge and height
AB, AC = AT - AH, AT - AH / 2
IX, IZ = HX - .015, HZ - .015      # the boards inside the trim

# ── the top: seven boards running along x (their picture is one sheet seen from above) in an aluminium trim with a rounded corner ──
UV = ("plane", 0, -IX, IX, 2, IZ, -IZ)
with S.part(name="table top", longest=.2):
    step = 2 * IZ / 7
    for i in range(7):
        S.box(2 * IX, .027, step - .0014, (0, TOP - .0136 - float(rng.uniform(0, .0005)), -IZ + step * (i + .5)), "", "top", .0020, seg=2, uv=UV)
with S.part(name="table edge", longest=.2):
    Q.band(HX, HZ, .030, [(.0012, TOP - .0345), (0, TOP - .0325), (.0007, TOP - .0245), (.0024, TOP - .0232), (.0024, TOP - .0176), (.0007, TOP - .0164), (0, TOP - .0030), (.0012, TOP - .0008), (.0040, TOP + .0004),
                          (.0150, TOP + .0004), (.0160, TOP - .0014), (.0160, TOP - .0345)], mat="trim", n=8)
with S.part(name="trim screws"):
    for s in (-1, 1):
        for q in (-.38, 0.0, .38):
            S.screw((q, TOP - .0204, s * (HZ - .002)), .0032, "", "trim", "Z" if s > 0 else "-Z", turn=float(rng.uniform(0, 180)))
            S.screw((s * (HX - .002), TOP - .0204, q), .0032, "", "trim", "X" if s > 0 else "-X", turn=float(rng.uniform(0, 180)))

# ── the frame: square-tube legs in rubber shoes, a pressed apron with a raised bead, welded stretchers, gussets ──
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * LX, sz * LZ
        with S.part(name="legs", longest=.07):
            S.box(.038, H - .049, .038, (x, .022 + (H - .049) / 2, z), "", "paint", .0068, seg=4)
        with S.part(name="leg shoes"):
            S.lathe([(0, 0), (.023, 0), (.027, .003), (.028, .016), (.025, .028), (.0225, .030), (0, .030)], (x, 0, z), "", "rubber", "Y", 28)
        with S.part(name="welds"):
            for y in (AB - .0006, .1560):
                P.sweep(Q.rect_loop(.0198, .0198, .008, y, (x, 0, z), 4), .0022, "", "paint", 8, closed=True)
with S.part(name="apron", longest=.11):
    for s in (-1, 1):
        S.box(.010, AH, 2 * LZ - .032, (s * XA, AC, 0), "", "paint", .0028)
    S.box(2 * LX - .032, AH, .010, (0, AC, -ZA), "", "paint", .0028)
    pw = LX - .016 - .200
    for s in (-1, 1):
        S.box(pw, AH, .010, (s * (.200 + pw / 2), AC, ZA), "", "paint", .0028)
    S.box(.400, .007, .014, (0, AT - .0035, ZA - .001), "", "paint", .0022)
    S.box(.400, .008, .014, (0, AB + .0040, ZA - .001), "", "paint", .0028)
with S.part(name="apron bead"):
    bw, bh, mx = (LX - .016 - .200) / 2 - .022, AH / 2 - .013, (.200 + LX - .016) / 2
    for s in (-1, 1):
        P.sweep([(s * mx + u, AC + v, ZA + .0056) for u, v in P.rounded(bw, bh, .012, 0, 6)], .0024, "", "paint", 8, closed=True)
        P.sweep([(s * (XA + .0056), AC + v, u) for u, v in P.rounded(LZ - .085, bh, .012, 0, 6)], .0024, "", "paint", 8, closed=True, step=.09)
    P.sweep([(u, AC + v, -(ZA + .0056)) for u, v in P.rounded(LX - .085, bh, .012, 0, 6)], .0024, "", "paint", 8, closed=True, step=.09)
with S.part(name="stretchers", longest=.11):
    for s in (-1, 1):
        P.sweep([(s * LX, .170, -LZ), (s * LX, .170, LZ)], .0118, "", "paint", 16, step=.06)
    P.sweep([(-LX, .170, -LZ), (LX, .170, -LZ)], .0118, "", "paint", 16, step=.06)
    P.sweep([(-LX, .170, 0), (LX, .170, 0)], .0094, "", "paint", 14, step=.06)
with S.part(name="stretcher collars"):
    for s in (-1, 1):
        for z in (-LZ + .025, 0.0, LZ - .025):
            P.collar((s * LX, .170, z), .0148, .011, "", "paint", "Z", 24)
with S.part(name="gussets"):
    for sx in (-1, 1):
        for sz in (-1, 1):
            tri = [(0, 0), (.085, 0), (.080, -.013), (.013, -.076), (0, -.080)]
            x, z = sx * (LX - .018), sz * (LZ - .018)
            S.plate([(q * -sx, y) for q, y in tri], [], .004, (x, AB + .001, z + sz * .008), "", "paint", .0012)
            S.plate([(q * sz, y) for q, y in tri], [], .004, (x + sx * .008, AB + .001, z), "", "paint", .0012, rot=[("Y", 90)])
with S.part(name="apron rivets"):
    for sz in (-1, 1):
        for sx in (-1, 1):
            for y in (AC - .021, AC + .021):
                S.screw((sx * (LX - .028), y, sz * (ZA + .0056)), .0046, "", "nickel", "Z" if sz > 0 else "-Z", turn=float(rng.uniform(0, 180)))
                S.screw((sx * (XA + .0056), y, sz * (LZ - .028)), .0046, "", "nickel", "X" if sx > 0 else "-X", turn=float(rng.uniform(0, 180)))
with S.part(name="dust board", longest=.22):
    S.box(2 * XA - .014, .006, 2 * ZA - .014, (0, AB - .0015, 0), "", "inside", .0012)
with S.part(name="runners"):
    for s in (-1, 1):
        S.box(.012, .012, 2 * ZA - .014, (s * .1965, AB + .0075, -.004), "", "inside", .0015)

# ── the drawer: a pressed steel front with a raised panel and a bar handle ──
FZ = ZA + .0055   # the drawer front's middle
D_ = S.node("table drawer", (0, AC, ZA - .002), alone=True)
with S.part(name="drawer front", longest=.08):
    S.box(.392, AH - .0175, .012, (0, AC - .0002, FZ), D_, "paint", .0032)
    P.sweep([(u, AC + v, FZ + .0065) for u, v in P.rounded(.180, AH / 2 - .019, .010, 0, 6)], .0020, D_, "paint", 8, closed=True, step=.05)
with S.part(name="drawer handle"):
    for s in (-1, 1):
        S.lathe([(0, .0055), (.0085, .0055), (.0090, .0075), (.0050, .0105), (.0044, .0245), (.0060, .0275), (0, .0285)], (s * .052, AC, FZ), D_, "nickel", "Z", 24)
    P.sweep(P.path([(-.066, AC, FZ + .025), (-.056, AC, FZ + .028), (.056, AC, FZ + .028), (.066, AC, FZ + .025)], .008, 6), .0048, D_, "nickel", 14)
with S.part(name="drawer box", longest=.08):
    S.box(.366, .005, .390, (0, AB + .012, ZA - .196), D_, "inside", .0012)
    for s in (-1, 1):
        S.box(.006, .058, .390, (s * .183, AB + .041, ZA - .196), D_, "paint", .0022)
        P.sweep([(s * .183, AB + .0702, ZA - .389), (s * .183, AB + .0702, ZA - .004)], .0034, D_, "paint", 10)
    S.box(.366, .058, .006, (0, AB + .041, ZA - .388), D_, "paint", .0022)

# the drawer's things: the score book, a pencil, chalk, a pack of cards, three spare coins, a matchbox
F = AB + .0146


def at(x, y, back):
    """a place in the shut drawer: `back` = how far behind the apron (the back ones are what is seen through the open drawer's mouth)"""
    return (x, F + y, ZA - back)


with S.part(name="score book"):
    S.box(.112, .0100, .152, at(-.106, .0052, .150), D_, "book", .0016, rot=[("Y", 9)])
    S.box(.104, .0076, .148, at(-.1025, .0052, .1505), D_, "leaves", .0008, rot=[("Y", 9)])
with S.part(name="pencil"):
    P.sweep([at(-.140, .0042, .046), at(.000, .0042, .022)], .0042, D_, "pencil", 8)
    P.sweep([at(.000, .0042, .022), at(.0158, .0042, .0193)], [.0042, .0006], D_, "wood_in", 8)
    P.collar(at(-.138, .0042, .0456), .0047, .010, D_, "nickel", "X", 16)
with S.part(name="chalk"):
    S.cyl(.0062, .048, at(.050, .0062, .046), D_, "chalk", "X", 16, .0016, rot=[("Y", 26)])
with S.part(name="card pack"):
    S.box(.064, .020, .090, at(.116, .0100, .112), D_, "cards", .0022, rot=[("Y", -13)])
    S.box(.0646, .0206, .020, at(.116, .0101, .112), D_, "cards_band", .0012, rot=[("Y", -13)])
with S.part(name="spare coins"):
    for x, back, y, m in ((.004, .082, 0, "coin_b"), (.036, .104, 0, "coin_b"), (.006, .084, .0081, "coin_w")):
        S.lathe([(0, 0), (.0145, 0), (.0155, .0015), (.0155, .0065), (.0145, .008), (.0105, .008), (.0096, .0070), (.0060, .0070), (.0052, .0079), (0, .0079)], at(x, y, back), D_, m, "Y", 36)
with S.part(name="matchbox"):
    S.box(.056, .017, .038, at(.150, .0086, .040), D_, "match", .0018, rot=[("Y", -24)])
with S.part(name="chalk box"):
    S.box(.074, .040, .056, at(-.006, .0202, .232), D_, "match", .0030, rot=[("Y", 7)])
with S.part(name="wax tin"):
    S.lathe([(0, 0), (.028, 0), (.030, .002), (.030, .027), (.0314, .028), (.0314, .040), (.028, .042), (.010, .0425), (0, .0425)], at(.078, 0, .215), D_, "tin", "Y", 40)
with S.part(name="ink bottle"):
    S.lathe([(0, 0), (.019, 0), (.022, .003), (.022, .028), (.012, .036), (.010, .038), (.010, .043), (0, .043)], at(-.100, 0, .262), D_, "ink", "Y", 32)
    Q.fluted(at(-.100, .042, .262), .0118, .0110, D_, "rubber", 24, .06)
with S.part(name="spare net"):   # a new pocket net lying loose: a corded rim, the bag's cords crossing both ways, knotted at the bottom
    cx, cz, ra, rb = .140, ZA - .240, .030, .025

    def on_bag(q, a):
        """q 0 = the rim, 1 = the knot: the bag lies slumped toward one side"""
        return (cx + ra * (1 - .86 * q) * math.cos(a) + .006 * q, F + .0028 + .0085 * math.sin(q * math.pi * .62), cz + rb * (1 - .86 * q) * math.sin(a) - .004 * q)

    P.sweep([on_bag(0, 2 * math.pi * i / 28) for i in range(28)], .0024, D_, "leaves", 8, closed=True)
    for k in range(11):
        for turn in (-1, 1):
            P.sweep([on_bag(i / 9, 2 * math.pi * k / 11 + turn * 1.5 * i / 9) for i in range(10)], .00075, D_, "leaves", 5)
    S.lathe([(0, -.0024), (.0030, -.0012), (.0034, .0006), (.0022, .0024), (0, .0028)], on_bag(1, 0), D_, "leaves", "Y", 14)

Q.soften()
P.bounds()
S.write(OUT / "ward_table_mesh.js", longest=.13, reach=.05, rays=12)
