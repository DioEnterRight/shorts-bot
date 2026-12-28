"""workshop.py: a small woodworker's workshop of about 1935, whole: a weatherboarded shed on a brick foot under a corrugated iron roof, a wide three-light window over the joiner's bench, a ledged and braced
door, open rafters. Inside: the bench with its quick-release vice, a chest of six drawers with their contents, a tool board with every tool on its own pegs, a treadle grindstone, a timber rack, shelves, a lamp.
Every tool is a node of its own, whole on all sides: lib/en/props/workshop_part.js takes them out one by one. Module: lib/en/props/workshop.js. Facts: models/proof/workshop/rounds.md.
Frame: metres, y = 0 the ground, front +Z (window and door), x = z = 0 the middle of the room; the room is 4.60 x 3.60, its floor at F."""
import math
import random
import sys
from pathlib import Path

from mathutils import Matrix, Vector

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
R = random.Random(35)
_box = S.box
X, Z, F, WT = 2.30, 1.80, .15, .14            # half width, half depth, floor, wall
PL = F + 2.25                                 # top of the wall plate
TAN = .649                                    # 33 degrees


def roof_y(z):
    """underside of the roof boards"""
    return 2.50 + (1.87 - abs(z)) * TAN


def grain(ax=None):
    return ("grain", R.random() * 3, R.random() * 3, ax)


def box(w, h, d, at, node="", mat="pine", bevel=.003, seg=2, rot=None, ax=None):
    return _box(w, h, d, at, node, mat, bevel, rot, seg, grain(ax))


def flat(w, h, d, at, mat, node="", name=None, longest=.6, bevel=.004, rot=None, ax=None, uv=None):
    with S.part(**({"name": name} if name else {}), longest=longest):
        return _box(w, h, d, at, node, mat, bevel, rot, 1, uv or grain(ax))


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def smooth(pts, n=5):
    """a closed soft outline through the points"""
    out, m = [], len(pts)
    for i in range(m):
        a, b, c, d = (pts[(i + k) % m] for k in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    return out


def ring2(x, y, r, n=14):
    return [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def put(name, make, at, rot=(), parent="", **o):
    """a thing made round its own zero, then turned and set down as a node of its own"""
    nd, n = S.node(name, at, parent=parent, alone=True), len(S.PARTS)
    make(nd, **o)
    m = Matrix.Translation(Vector(at))
    for ax, deg in rot:
        m = m @ Matrix.Rotation(math.radians(deg), 4, ax)
    for q in S.PARTS[n:]:
        q[0].data.transform(m)
    return nd


# ══ the shell ══
WX0, WX1, WY0, WY1 = -1.95, .25, 1.11, 2.23   # the big window's hole
DX0, DX1, DY1 = .80, 1.70, 2.23               # the door's hole
LZ0, LZ1, LY0, LY1 = -.95, -.15, 1.39, 2.09   # the small window in the left gable
XO, ZO = X + WT, Z + WT
with S.part(name="brick foot", longest=.8):
    _box(2 * XO + .06, .125, 2 * ZO + .06, (0, .0625, 0), "", "brick", .004, None, 1)
with S.part(name="floor boards", longest=.8):
    _box(2 * X + .06, .035, 2 * Z + .06, (0, F - .0175, 0), "", "floor", 0, None, 1, ("box", 0, 0, True))
flat(1.10, .115, .34, ((DX0 + DX1) / 2, .0575, ZO + .20), "stone", name="door step", bevel=.012)


def skin(outer, holes, t, at, mat, name, rot=None):
    with S.part(name=name, longest=.7):
        S.plate(outer, holes, t, at, "", mat, 0, rot, "box", 1)


gable = [(-Z - .02, .10), (Z + .02, .10), (Z + .02, roof_y(Z + .02) + .012), (0, roof_y(0) + .012), (-Z - .02, roof_y(Z + .02) + .012)]
gable_out = [(-ZO, .12), (ZO, .12), (ZO, roof_y(ZO) + .012), (0, roof_y(0) + .012), (-ZO, roof_y(ZO) + .012)]
WIN, DOOR = rect(WX0, WX1, WY0, WY1), rect(DX0, DX1, F - .02, DY1)
hi, ho = roof_y(Z) + .010, roof_y(ZO - .02) + .010
skin(rect(-X - .02, X + .02, .10, hi), [WIN, DOOR], .02, (0, 0, Z), "wall", "front wall")
skin(rect(-X - .02, X + .02, .10, hi), [], .02, (0, 0, -Z - .02), "wall", "back wall")
skin(gable, [rect(-LZ1, -LZ0, LY0, LY1)], .02, (-X - .02, 0, 0), "wall", "left wall", [("Y", 90)])
skin(gable, [], .02, (X, 0, 0), "wall", "right wall", [("Y", 90)])
skin(rect(-XO, XO, .12, ho), [WIN, DOOR], .02, (0, 0, ZO - .02), "sheath", "front sheathing")
skin(rect(-XO, XO, .12, ho), [], .02, (0, 0, -ZO), "sheath", "back sheathing")
skin(gable_out, [rect(-LZ1, -LZ0, LY0, LY1)], .02, (-XO, 0, 0), "sheath", "gable sheathing", [("Y", 90)])
skin(gable_out, [], .02, (XO - .02, 0, 0), "sheath", "gable sheathing", [("Y", 90)])

# weatherboards: each laps the one below; cut at the openings
ROW, Y0 = .14, .125


def boards(half, holes, place, top):
    i = 0
    while Y0 + i * ROW < top:
        y, i = Y0 + i * ROW, i + 1
        h, s = half(y + ROW), None
        cuts = sorted((a, b, c, d) for a, b, c, d in holes if y < d and y + ROW > c)
        s = -h
        for a, b, c, d in cuts:
            if a - s > .06:
                place((s + a) / 2, y, a - s)
            if c - y > .015:                       # the narrow piece under the sill
                place((a + b) / 2, y, b - a, c - y)
            if y + ROW - d > .015:                 # and the one over the head
                place((a + b) / 2, d, b - a, y + ROW - d + .032)
            s = b
        if h - s > .06:
            place((s + h) / 2, y, h - s)


def lay(n, face):
    def one(c, y, w, h=.172):
        with S.part(name="weatherboard", longest=1.7):
            m = R.uniform(-.8, .8)
            if n == "z":
                h = min(h, roof_y(ZO + .03) - .030 - y)     # the last row ends under the roof boards
                if h < .02:
                    return
                _box(w, h, .016, (c, y + h / 2 - .003, face * (ZO + .0145)), "", "weather", 0, [("X", (6.2 + m * .3) * -face)], 1, grain(0))
            else:
                _box(.016, h, w, (face * (XO + .0145), y + h / 2 - .003, c), "", "weather", 0, [("Z", (6.2 + m * .3) * face)], 1, grain(2))
    return one


def slope(y):
    return max(0, min(ZO, 1.87 - (y - 2.50) / TAN)) if y > 2.45 else ZO


boards(lambda y: XO, [(WX0 - .06, WX1 + .06, WY0 - .05, WY1 + .05), (DX0 - .06, DX1 + .06, F, DY1 + .05)], lay("z", 1), 2.42)
boards(lambda y: XO, [], lay("z", -1), 2.42)
boards(slope, [(LZ0 - .06, LZ1 + .06, LY0 - .05, LY1 + .05)], lay("x", -1), 3.55)
boards(slope, [], lay("x", 1), 3.55)
for sx in (-1, 1):
    for sz in (-1, 1):
        ct = roof_y(ZO + .055) - .030                       # their tops too
        flat(.055, ct - .12, .10, (sx * (XO + .024), (ct + .12) / 2, sz * (ZO - .020)), "trim", name="corner board", ax=1)
        flat(.10, ct - .12, .055, (sx * (XO - .020), (ct + .12) / 2, sz * (ZO + .024)), "trim", name="corner board", ax=1)

# the roof: boards, rafters, ridge, corrugated iron, barge and fascia boards
ang = math.degrees(math.atan(TAN))
EV = 2.10                                     # the eaves, from the middle
L = EV / math.cos(math.atan(TAN))
nx, ny = math.sin(math.atan(TAN)), math.cos(math.atan(TAN))
GX = XO + .16
for s in (-1, 1):
    mid = (roof_y(0) + roof_y(EV)) / 2
    with S.part(name="roof boards", longest=.8):
        _box(2 * GX - .04, .022, L + .012, (0, mid + ny * .011, s * (EV / 2 + nx * .011)), "", "roof_board", 0, [("X", s * ang)], 1, ("box", 0, 0, True))
    for i in range(8):
        x = -2.15 + i * 4.30 / 7
        flat(.046, .096, L - .06, (x, mid - ny * .046, s * (EV / 2 - nx * .046)), "stud", name="rafter", rot=[("X", s * ang)], longest=.9)
    # corrugated iron, 76 mm waves
    n = int(2 * GX / .076)

    def wave(u, v, s=s, n=n):
        q = (v if s > 0 else 1 - v) * (EV + .06)
        h = .046 + .009 * math.cos(2 * math.pi * n * u)
        return (-GX + 2 * GX * u, roof_y(0) - q * TAN + h, s * q)
    with S.part(name="iron roof", longest=3):
        P.surface(wave, n * 5, 1, .0022, "", "roof_iron", lambda u, v: (u * 2 * GX, v * 2.5))
    for x in (-GX + .010, GX - .010):
        flat(.024, .165, L + .03, (x, mid - ny * .040, s * (EV / 2 - nx * .040)), "trim", name="barge board", rot=[("X", s * ang)], longest=.9)
    flat(2 * GX, .11, .022, (0, roof_y(EV) - .028, s * EV), "trim", name="fascia board", longest=.9, ax=0)
flat(2 * X + .03, .15, .030, (0, roof_y(0) - .075, 0), "stud", name="ridge beam", longest=.9, ax=0)
with S.part(name="iron roof", longest=1.3):
    cap = [(roof_y(.20) + .062, .20), (roof_y(0) + .072, .05), (roof_y(0) + .086, 0), (roof_y(0) + .072, -.05), (roof_y(.20) + .062, -.20)]
    P.surface(lambda u, v: ((u * 2 - 1) * (GX + .01), *cap[round(v * 4)]), 6, 4, .003, "", "roof_iron", lambda u, v: (u * 2 * GX, v * .45))
# plates, posts, rails, ties
for s in (-1, 1):
    flat(2 * X + .02, .085, .070, (0, PL - .040, s * (Z - .033)), "stud", name="wall plate", longest=.9, ax=0)
    flat(.060, .080, 2 * Z - .13, (s * (X - .028), PL - .040, 0), "stud", name="wall plate", longest=.9, ax=2)
POST = .038
for x in (-2.245, .52, 2.245):
    flat(.07, PL - .08 - F, POST, (x, (PL - .08 + F) / 2, Z - POST / 2 + .002), "stud", name="wall post", ax=1)
for x in (-2.245, -1.28, -.05, 1.13, 2.245):
    flat(.07, PL - .08 - F, POST, (x, (PL - .08 + F) / 2, -Z + POST / 2 - .002), "stud", name="wall post", ax=1)
for s, zs in ((-1, (-1.30, .20, .98)), (1, (-1.20, -.42, .36, 1.14))):
    for z in zs:
        flat(POST, PL - .08 - F, .07, (s * (X - POST / 2 + .002), (PL - .08 + F) / 2, z), "stud", name="wall post", ax=1)
    z0 = -Z + .01
    for z in (-.55, .55):   # studs of the gable above the plate
        flat(POST, roof_y(z) - PL + .03, .06, (s * (X - POST / 2 + .002), (roof_y(z) + PL) / 2, z), "stud", name="wall post", ax=1)
for x in (-.80, .92):
    flat(.095, .140, 2 * Z + .03, (x, PL + .068, 0), "stud", name="tie beam", longest=.9, ax=2)
    flat(.075, roof_y(0) - PL - .24, .075, (x, (roof_y(0) - .10 + PL + .138) / 2, 0), "stud", name="king post", ax=1)

# ── the big window: a lining, two mullions, three lights; the middle one opens outward ──
ZI, ZF = Z - .018, ZO + .036     # the lining runs from the inside board to the outside trim


def lining(x0, x1, y0, y1, sill=True, name="window frame", t=.042):
    zc, d = (ZI + ZF) / 2, ZF - ZI
    for x in (x0 + t / 2 - .006, x1 - t / 2 + .006):
        flat(t, y1 - y0 + .010, d, (x, (y0 + y1) / 2, zc), "sash", name=name, ax=1)
    flat(x1 - x0 + .010, t, d - .002, ((x0 + x1) / 2, y1 - t / 2 + .006, zc), "sash", name=name, ax=0)
    if sill:
        flat(x1 - x0 + .16, t, d + .060, ((x0 + x1) / 2, y0 + t / 2 - .006, zc + .032), "sash", name=name, ax=0, bevel=.006)
    for z, d2 in ((Z - .009, .020), (ZO + .026, .036)):   # inside and outside boards round it
        for x in (x0 - .030, x1 + .030):
            flat(.075, y1 - y0 + .13, d2, (x, (y0 + y1) / 2 + .010, z), "trim" if z > Z else "sash", name=name, ax=1)
        flat(x1 - x0 - .015, .075, d2 - .002, ((x0 + x1) / 2, y1 + .030, z), "trim" if z > Z else "sash", name=name, ax=0)


def light(x0, x1, y0, y1, node, name, bars=(1, 2), z=ZO - .045, s=.046):
    """one glazed light: stiles, rails, glazing bars, the pane"""
    d = .040
    for x in (x0 + s / 2, x1 - s / 2):
        flat(s, y1 - y0, d, (x, (y0 + y1) / 2, z), "sash", node, name, ax=1)
    for y, h in ((y0 + .032, .064), (y1 - s / 2, s)):
        flat(x1 - x0 - 2 * s + .004, h, d - .002, ((x0 + x1) / 2, y, z), "sash", node, name, ax=0)
    for i in range(1, bars[0] + 1):
        flat(.020, y1 - y0 - .10, d - .010, (x0 + (x1 - x0) * i / (bars[0] + 1), (y0 + y1) / 2 + .01, z), "sash", node, name, ax=1)
    for i in range(1, bars[1] + 1):
        flat(x1 - x0 - 2 * s + .004, .020, d - .012, ((x0 + x1) / 2, y0 + .064 + (y1 - y0 - .064 - s) * i / (bars[1] + 1), z), "sash", node, name, ax=0)
    with S.part(name="window pane", longest=.9):
        _box(x1 - x0 - 2 * s + .012, y1 - y0 - .064 - s + .012, .003, ((x0 + x1) / 2, (y0 + .064 + y1 - s) / 2, z), node, "glass", 0, None, 1)


lining(WX0, WX1, WY0, WY1)
IX0, IX1, IY0, IY1, MU = WX0 + .036, WX1 - .036, WY0 + .036, WY1 - .036, .050
LW = (IX1 - IX0 - 2 * MU) / 3
for i in (1, 2):
    flat(MU, IY1 - IY0 + .01, .125, (IX0 + i * LW + (i - .5) * MU, (IY0 + IY1) / 2, ZO - .046), "sash", name="window frame", ax=1)
light(IX0, IX0 + LW, IY0, IY1, "", "fixed light")
light(IX0 + 2 * (LW + MU), IX1, IY0, IY1, "", "fixed light")
CX0, CX1 = IX0 + LW + MU + .003, IX0 + 2 * LW + MU - .003
WC = S.node("window casement", (CX0, (IY0 + IY1) / 2, ZO - .024))
light(CX0, CX1, IY0 + .004, IY1 - .003, WC, "window casement")
for x0, x1, y0, y1 in ((IX0 + LW + MU - .001, IX0 + LW + MU + .016, IY0, IY1), (IX0 + 2 * LW + MU - .016, IX0 + 2 * LW + MU + .001, IY0, IY1), (IX0 + LW + MU, IX0 + 2 * LW + MU, IY0 - .001, IY0 + .018), (IX0 + LW + MU, IX0 + 2 * LW + MU, IY1 - .016, IY1 + .001)):
    flat(x1 - x0, y1 - y0, .018, ((x0 + x1) / 2, (y0 + y1) / 2, ZO - .076), "sash", name="window frame")   # the stops it shuts against
P.sweep([(CX1 - .024, 1.62, ZO - .066), (CX1 - .024, 1.62, ZO - .094), (CX1 - .024, 1.56, ZO - .102), (CX1 - .024, 1.50, ZO - .098)], [.0055, .0055, .007, .005], WC, "iron", 10)   # its catch
flat(WX1 - WX0 + .13, .026, .125, ((WX0 + WX1) / 2, WY0 - .013, Z - .056), "sash", name="window board", bevel=.008, ax=0)

# the small fixed window in the left gable: the same light, turned
n0 = len(S.PARTS)
lw, lh = LZ1 - LZ0, LY1 - LY0
lining(-lw / 2, lw / 2, 0, lh)
light(-lw / 2 + .036, lw / 2 - .036, .036, lh - .036, "", "fixed light", (1, 1))
flat(lw + .13, .024, .10, (0, -.012, Z - .044), "sash", name="window board", bevel=.008, ax=0)
m = Matrix.Translation(Vector((-(X - Z), LY0, (LZ0 + LZ1) / 2))) @ Matrix.Rotation(math.radians(-90), 4, "Y")
for q in S.PARTS[n0:]:
    q[0].data.transform(m)

# ── the door: ledged and braced, hung to open outward ──
lining(DX0, DX1, F - .02, DY1, sill=False, name="door frame")
flat(DX1 - DX0 + .01, .045, ZF - ZI + .02, ((DX0 + DX1) / 2, F - .018, (ZI + ZF) / 2 + .010), "stud", name="door sill", bevel=.006, ax=0)
AX0, AX1, AY0, AY1, DZ = DX0 + .036 + .004, DX1 - .036 - .004, F + .010, DY1 - .036 - .004, ZO + .050
for x0, x1, y0, y1 in ((AX0 - .005, AX0 + .015, F, AY1 + .005), (AX1 - .015, AX1 + .005, F, AY1 + .005), (AX0 - .004, AX1 + .004, AY1 - .015, AY1 + .005), (AX0 - .004, AX1 + .004, F - .002, F + .022)):
    flat(x1 - x0, y1 - y0, .030, ((x0 + x1) / 2, (y0 + y1) / 2, DZ - .067), "sash", name="door frame")
D = S.node("front door", (AX1, (AY0 + AY1) / 2, DZ))
w = (AX1 - AX0) / 6
for i in range(6):
    flat(w + .0004, AY1 - AY0, .024, (AX0 + (i + .5) * w, (AY0 + AY1) / 2, DZ - .012), "door", D, "front door", bevel=.004, ax=1)
LG = [AY0 + .20, (AY0 + AY1) / 2 + .02, AY1 - .20]
for y in LG:
    flat(AX1 - AX0 - .050, .115, .025, ((AX0 + AX1) / 2, y, DZ - .0365), "door", D, "door ledge", bevel=.005, ax=0)
for y0, y1 in ((LG[0], LG[1]), (LG[1], LG[2])):
    a = math.atan2(y1 - y0 - .115, -(AX1 - AX0 - .16))
    flat(math.hypot(AX1 - AX0 - .16, y1 - y0 - .115) + .03, .095, .021, ((AX0 + AX1) / 2, (y0 + y1) / 2, DZ - .0345), "door", D, "door brace", rot=[("Z", math.degrees(a))], ax=0)
for y in (LG[0], LG[2]):   # strap hinges
    with S.part(name="strap hinge", longest=.2):
        S.plate([(AX1 - .008, y - .022), (AX1 - .008, y + .022), (AX1 - .42, y + .012), (AX1 - .46, y), (AX1 - .42, y - .012)], [], .005, (0, 0, DZ - .001), D, "iron", .0015, None, "box", 1)
        S.cyl(.0075, .075, (AX1 + .001, y, DZ + .007), D, "iron", "Y", 14)
    for k in range(4):
        P.screw((AX1 - .06 - k * .10, y, DZ + .004), .0055, D, "iron", "Z", R.random() * 90)
with S.part(name="door pull"):
    S.plate([(AX0 + .055 + dx, 1.17 + dy) for dx, dy in rect(-.020, .020, -.085, .085)], [], .004, (0, 0, DZ - .001), D, "iron", .0015, None, "box", 1)
    P.sweep(P.path([(AX0 + .055, 1.225, DZ + .002), (AX0 + .055, 1.225, DZ + .040), (AX0 + .055, 1.115, DZ + .040), (AX0 + .055, 1.115, DZ + .002)], .018, 5), .0065, D, "iron", 10)
    S.box(.032, .10, .020, (AX0 + .040, 1.17, DZ - .034), D, "iron", .003, seg=1)
    S.cyl(.014, .030, (AX0 + .040, 1.17, DZ - .058), D, "brass", "Z", 18)

# ══ the joiner's bench under the window ══
BX0, BX1, BZ0, BT = -2.10, .35, .98, F + .813
with S.part(name="bench top"):
    for z0, z1 in ((BZ0 + .001, 1.262), (1.264, 1.500), (1.502, 1.735)):
        flat(BX1 - BX0, .058, z1 - z0, ((BX0 + BX1) / 2, BT - .029, (z0 + z1) / 2), "bench", name="bench top", longest=.4, bevel=.004, ax=0)
VX = -.08
VY = BT - .118
PEGS = [(x, BT - .105 - .090 * j) for j in range(2) for i in range(13) for x in [BX0 + .24 + i * .17 + j * .085] if x < VX - .19]   # two rows of peg holes, 32 mm
peg = [ring2(x, y, .016, 14) for x, y in PEGS]
with S.part(name="bench apron", longest=.16):
    S.plate(rect(BX0, BX1, BT - .270, BT), [*peg, ring2(VX, VY, .021, 16), ring2(VX - .072, VY, .0155, 14), ring2(VX + .072, VY, .0155, 14)], .030, (0, 0, BZ0 - .030), "", "apron", .003, None, grain(0), 1)
for y in (BT - .105, BT - .195):               # the bottoms of the holes, dark with age: one strip behind each row, ended before the vice
    with S.part(name="bench apron"):
        S.box(1.74, .044, .004, (-1.09, y, BZ0 + .0015), "", "hole", 0, seg=1)
for x, y in (PEGS[7], PEGS[-4]):               # two pegs stand in their holes: long boards rest on them
    with S.part(name="bench peg"):
        S.lathe([(0, -.112), (.0125, -.110), (.0150, -.104), (.0152, .0), (0, .0)], (x, y, BZ0 - .001), "", "beech", "Z", 22)
for x in (BX0 + .15, BX1 - .080):
    for z in (BZ0 + .046, 1.685):
        flat(.090, BT - .058 - F, .090, (x, (BT - .058 + F) / 2, z), "bench", name="bench leg", bevel=.005, ax=1)
    flat(.060, .10, .56, (x, F + .22, 1.355), "bench", name="bench leg", ax=2)
    flat(.060, .11, .56, (x, BT - .115, 1.355), "bench", name="bench leg", ax=2)
for z in (1.09, 1.24, 1.39, 1.54, 1.67):
    flat(2.30, .022, .135, ((BX0 + .13 + BX1 - .06) / 2, F + .281, z), "bench", name="bench shelf", bevel=.003, ax=0)
flat(.045, .11, .045, (BX0 + .16, BT + .002, BZ0 + .10), "beech", name="bench stop", bevel=.003)
# the vice: 9 in jaws, about 4 in of wood over the bars; the casting under the top, the back jaw and its cheek on the apron
with S.part(name="vice body"):
    S.box(.235, .105, .024, (VX, BT - .062, BZ0 - .0415), "", "vice", .005, seg=2)
    box(.235, .112, .018, (VX, BT - .058, BZ0 - .0622), "", "beech", .003, ax=0)
    for q in (-1, 1):
        S.box(.012, .095, .37, (VX + q * .108, BT - .108, BZ0 + .188), "", "vice", .004, seg=1)
    S.box(.226, .095, .016, (VX, BT - .108, BZ0 + .372), "", "vice", .004, seg=1)
    S.box(.226, .012, .10, (VX, BT - .162, BZ0 + .060), "", "vice", .004, seg=1)
JZ = BZ0 - .0722
J = S.node("vice jaw", (VX, VY, JZ))
with S.part(name="vice jaw"):
    box(.235, .112, .018, (VX, BT - .058, JZ - .009), J, "beech", .003, ax=0)
    S.plate(smooth([(-.117, -.110), (-.117, -.02), (-.117, -.003), (0, -.003), (.117, -.003), (.117, -.02), (.117, -.110), (.075, -.150), (0, -.168), (-.075, -.150)], 4), [], .026, (VX, BT, JZ - .044), J, "vice", .005, None, "box", 2)
    S.lathe([(0, 0), (.036, 0), (.034, .012), (.027, .022), (.026, .030), (0, .030)], (VX, VY, JZ - .042), J, "vice", "Z", 26, rot=[("Y", 180)])
    for q in (-1, 1):
        S.cyl(.0130, .385, (VX + q * .072, VY, JZ + .165), J, "bright", "Z", 16)
        S.cyl(.019, .006, (VX + q * .072, VY, JZ - .046), J, "steel", "Z", 18)
    S.cyl(.0155, .395, (VX, VY, JZ + .170), J, "bright", "Z", 18)
    S.box(.018, .012, .060, (VX + .040, VY - .028, JZ - .062), J, "steel", .003, seg=1)   # the trigger of the half nut
H = S.node("vice handle", (VX, VY, JZ - .092), parent=J)
with S.part(name="vice handle"):
    S.lathe([(0, 0), (.024, 0), (.025, .004), (.025, .034), (.021, .040), (0, .041)], (VX, VY, JZ - .0725), H, "vice", "Z", 26, rot=[("Y", 180)])
    S.cyl(.0078, .270, (VX, VY, JZ - .093), H, "steel", "X", 16, rot=None)
    for q in (-1, 1):
        S.lathe([(0, -.013), (.008, -.012), (.0125, -.006), (.0135, 0), (.0125, .006), (.008, .012), (0, .013)], (VX + q * .135, VY, JZ - .093), H, "steel", "X", 18)

# ══ the tools, each made round its own zero ══


def saw(nd, length, heel, toe, tooth, back=False, holes=True):
    """a saw hanging by its open handle: zero = the peg in the handle's hole, the blade runs down, the teeth look to -x, the flat side to +z"""
    n = int(length / tooth)
    top = -.070
    t = [(-(heel * (1 - i / n) + toe * i / n) + (.0 if i % 2 else .0034) + .045, top - length * i / n) for i in range(n + 1)]
    sp = [(.045, top - length), (.045, top)] if back else [(.045 - .10 * (heel - toe), top - length), (.045, top - length * .45), (.045, top)]
    with S.part(longest=.12):
        S.plate([*t, *sp], [], .0021, (0, 0, -.00105), nd, "steel", 0, None, "box", 1)
        if back:
            S.box(.022, length + .004, .0085, (.050, top - length / 2, 0), nd, "brass", .002, seg=2)
    out = smooth([(.050, -.100), (.058, -.040), (.052, .000), (.060, .030), (.040, .052), (.012, .040), (-.020, .040), (-.052, .050), (-.074, .030), (-.062, .004), (-.072, -.030), (-.078, -.070), (-.060, -.105), (-.020, -.120), (.020, -.118)], 4)
    hole = smooth([(.022, -.030), (.026, -.004), (.010, .010), (-.022, .010), (-.034, -.008), (-.034, -.036), (-.012, -.052), (.010, -.048)], 4)
    S.plate(out, [hole], .022, (0, 0, -.011), nd, "beech", .0065, None, grain(0), 3)
    for x, y in ((-.045, -.080), (-.010, -.090), (.028, -.086)):
        for q in (1, -1):
            S.cyl(.0055, .002, (x, y, q * .0115), nd, "brass", "Z", 14, .0004)


def hammer(nd):
    """claw hammer, head up, zero = under the head; the face looks to -x"""
    S.lathe([(0, 0), (.0125, 0), (.0135, .0015), (.0135, .014), (.0105, .022), (.0105, .034), (0, .034)], (-.062, .017, 0), nd, "steel", "X", 22)
    S.box(.032, .030, .025, (-.013, .017, 0), nd, "steel", .005, seg=2)
    for q in (-1, 1):
        P.sweep([(.000, .018, q * .006), (.020, .022, q * .008), (.040, .020, q * .0095), (.058, .010, q * .011), (.070, -.006, q * .012)], [.0105, .0090, .0070, .0050, .0025], nd, "steel", 12)
    S.lathe([(0, -.296), (.013, -.294), (.0165, -.286), (.0165, -.200), (.0130, -.130), (.0100, -.060), (.0105, 0), (.0095, .032), (0, .034)], (-.013, 0, 0), nd, "ash", "Y", 22)


def mallet(nd):
    """joiner's mallet lying on its side: zero = under the head's middle; the handle runs to +x"""
    S.plate([(-.050, -.070), (.050, -.082), (.050, .082), (-.050, .070)], [], .076, (0, 0, 0), nd, "beech", .006, [("X", -90)], grain(1), 2)
    S.box(.270, .030, .020, (.175, .038, 0), nd, "beech", .007, seg=3, uv=grain(0))
    S.box(.030, .032, .022, (-.044, .038, 0), nd, "beech", .003, seg=1, uv=grain(0))


def plane(nd, L=.356, W=.060):
    """an iron bench plane on its sole; the toe looks to -x"""
    k = L / 2
    S.box(L, .006, W, (0, .003, 0), nd, "japan", .0015, seg=1)
    side = [(-k, .001), (k, .001), (k, .012), (k * .55, .016), (k * .30, .040), (0, .050), (-k * .22, .046), (-k * .45, .018), (-k, .012)]
    for z in (-W / 2, W / 2 - .0035):
        S.plate(side, [], .0035, (0, 0, z), nd, "steel", .001, None, "box", 1)
    S.box(L - .004, .0022, W + .001, (0, .0011, 0), nd, "steel", .0006, seg=1)
    S.box(.060, .030, W - .012, (.020, .020, 0), nd, "japan", .004, seg=1)
    r = [("Z", -45)]
    S.box(.0035, .165, .0508, (.018, .062, 0), nd, "steel", .0008, r, 1)
    S.box(.0050, .100, .048, (.0095, .053, 0), nd, "steel", .0015, r, 2)
    S.cyl(.011, .012, (.012, .062, 0), nd, "brass", "Y", 18, rot=[("Z", 45)])
    S.cyl(.013, .007, (.052, .034, 0), nd, "brass", "X", 20)
    tote = smooth([(.055, .006), (.115, .006), (.118, .022), (.098, .045), (.098, .075), (.118, .108), (.104, .122), (.078, .112), (.066, .082), (.072, .046), (.056, .026)], 4)
    S.plate(tote, [], .022, (.014 * L / .356 - .010, 0, -.011), nd, "rosewood", .0075, None, grain(1), 3)
    S.lathe([(0, 0), (.0135, 0), (.0135, .006), (.0085, .016), (.0085, .024), (.0155, .036), (.0185, .048), (.0160, .060), (.0080, .067), (0, .068)], (-k * .62, .006, 0), nd, "rosewood", "Y", 26)


def chisel(nd, w, h=.140):
    """a bevel-edged chisel, blade down: zero = the shoulder that stands on the rack"""
    S.plate([(-w / 2, -.128), (w / 2, -.128), (w / 2, -.006), (.0055, .004), (-.0055, .004), (-w / 2, -.006)], [], .0040, (0, 0, -.002), nd, "steel", .0009, None, "box", 1)
    S.cyl(.0052, .020, (0, .006, 0), nd, "steel", "Y", 14)
    S.lathe([(0, 0), (.0105, 0), (.0110, .003), (.0110, .012), (.0098, .014), (.0120, .040), (.0148, .085), (.0142, h - .022), (.0150, h - .020), (.0150, h - .008), (.0120, h - .001), (0, h)], (0, .008, 0), nd, "box", "Y", 22)
    P.collar((0, .009, 0), .0112, .012, nd, "brass", "Y", 20)


def driver(nd, w, L=.150):
    S.cyl(.0032, L, (0, -L / 2 + .012, 0), nd, "steel", "Y", 12)
    S.box(w, .018, .0024, (0, -L + .010, 0), nd, "steel", .0006, seg=1)
    S.box(.0165, .018, .004, (0, .008, 0), nd, "steel", .001, seg=1)
    S.lathe([(0, 0), (.0085, 0), (.0100, .004), (.0085, .016), (.0125, .040), (.0155, .070), (.0140, .096), (.0060, .104), (0, .105)], (0, .010, 0), nd, "ash", "Y", 20)
    P.collar((0, .010, 0), .0092, .010, nd, "brass", "Y", 18)


def square(nd):
    """a 9 in try square hung over a peg in its corner: zero = the corner's inside"""
    S.box(.170, .046, .017, (.062, .024, 0), nd, "rosewood", .0025, seg=2, uv=grain(0))
    S.box(.170, .003, .0175, (.062, .0012, 0), nd, "brass", .0006, seg=1)
    S.box(.046, .270, .0021, (-.045 + .023, -.110, 0), nd, "steel", .0004, seg=1)
    for x, y in ((-.010, .016), (.004, .032), (-.014, .034)):
        S.cyl(.0032, .0182, (x, y, 0), nd, "brass", "Z", 12)


def brace(nd):
    """a 10 in ratchet brace hanging by its bow: zero = the middle of the hand grip's axis"""
    P.sweep(P.path([(-.125, .125, 0), (-.125, .072, 0), (0, .072, 0), (0, -.072, 0), (-.125, -.072, 0), (-.125, -.120, 0)], .030, 6), .0062, nd, "steel", 14)
    S.lathe([(0, -.050), (.012, -.050), (.0150, -.042), (.0165, 0), (.0150, .042), (.012, .050), (0, .050)], (0, 0, 0), nd, "rosewood", "Y", 24)
    S.lathe([(0, 0), (.012, 0), (.013, .010), (.022, .018), (.038, .026), (.040, .032), (.034, .041), (.018, .047), (0, .048)], (-.125, .120, 0), nd, "rosewood", "Y", 28)
    S.lathe([(0, 0), (.009, 0), (.0135, .010), (.0160, .024), (.0160, .062), (.0130, .066), (.0130, .078), (.0170, .080), (.0170, .100), (.0100, .104), (0, .104)], (-.125, -.215, 0), nd, "steel", "Y", 26)


def shave(nd):
    """a metal spokeshave, 10 in over the handles; zero = the middle, its face to +z"""
    for q in (-1, 1):
        P.sweep([(q * .020, 0, 0), (q * .045, .010, .002), (q * .070, .014, .003), (q * .105, .012, .003), (q * .126, .010, .003)], [.0075, .0068, .0080, .0098, .0060], nd, "japan", 14)
    S.box(.062, .030, .012, (0, -.004, 0), nd, "japan", .003, seg=2)
    S.box(.053, .044, .0022, (0, .006, .0075), nd, "steel", .0004, seg=1)
    S.plate([(-.024, -.012), (.024, -.012), (.020, .020), (-.020, .020)], [], .0045, (0, 0, .0085), nd, "japan", .0015, None, "box", 1)
    S.cyl(.0085, .008, (0, .004, .0160), nd, "brass", "Z", 18)


def gauge(nd):
    """a marking gauge lying on its fence's edge and its stem's end; the stem runs along x"""
    S.box(.026, .058, .068, (0, .029, 0), nd, "beech", .006, seg=2, uv=grain(2))
    S.box(.225, .019, .019, (.020, .030, 0), nd, "beech", .003, seg=2, uv=grain(0))
    S.cyl(.0085, .016, (0, .064, 0), nd, "boxwood", "Y", 16)
    S.cyl(.0014, .008, (-.082, .0175, 0), nd, "steel", "Y", 8)


def pincers(nd):
    """pincers hung by their jaws over a peg; zero = the peg between the arms, under the joint"""
    for q in (-1, 1):
        P.sweep([(q * .010, -.150, -q * .003), (q * .026, -.110, -q * .003), (q * .028, -.060, -q * .003), (q * .012, -.004, -q * .003), (-q * .006, .018, -q * .003), (-q * .024, .034, -q * .002), (-q * .021, .054, 0), (-q * .003, .062, 0)], [.0050, .0055, .0060, .0065, .0085, .0085, .0080, .0035], nd, "japan", 12)
    S.cyl(.0085, .024, (0, .012, 0), nd, "steel", "Z", 18)


def cramp(nd, op=.150):
    """a G-cramp hung on a rail by its frame: zero = the middle of the rail; the frame's plane is x, y"""
    P.sweep(P.path([(.052, .030, 0), (-.045, .030, 0), (-.045, .030 - op - .050, 0), (.038, .030 - op - .050, 0)], .022, 5), .0100, nd, "cramp", 12)
    S.cyl(.0125, .012, (.050, .020, 0), nd, "cramp", "Y", 18)
    S.cyl(.0140, .030, (.046, -op - .020, 0), nd, "cramp", "Y", 18)
    S.cyl(.0062, .165, (.046, -op - .025, 0), nd, "steel", "Y", 14)
    S.cyl(.0120, .010, (.046, -op + .060, 0), nd, "steel", "Y", 18)
    S.cyl(.0032, .080, (.046, -op - .100, 0), nd, "steel", "X", 10)


def rule(nd):
    """a folding boxwood rule, shut, on its side"""
    for i, z in enumerate((-.0078, .0078)):
        S.box(.232, .0060, .0150, (0, .0032, z), nd, "boxwood", .0008, seg=1, uv=grain(0))
    for x in (-.112, .112):
        S.box(.012, .0068, .0310, (x, .0034, 0), nd, "brass", .001, seg=1)


def stone(nd):
    """an oilstone in its wooden box, the lid beside is off"""
    S.box(.240, .030, .080, (0, .015, 0), nd, "stud", .004, seg=2, uv=grain(0))
    S.box(.200, .016, .050, (0, .034, 0), nd, "oilstone", .002, seg=1)


def oiler(nd):
    """an oil can with a long spout"""
    S.lathe([(0, 0), (.044, 0), (.047, .003), (.047, .014), (.043, .026), (.030, .044), (.014, .056), (.0110, .062), (.0110, .074), (.0070, .078), (0, .078)], (0, 0, 0), nd, "tin", "Y", 34)
    P.sweep([(0, .076, 0), (.010, .115, 0), (.030, .160, 0), (.058, .200, 0)], [.0062, .0050, .0036, .0020], nd, "tin", 12)


def gluepot(nd):
    """a cast-iron glue kettle: the outer pot for hot water, the inner for the glue, a wire bail, the brush in it"""
    S.lathe([(0, .004), (.050, .004), (.062, .016), (.070, .050), (.066, .088), (.060, .096), (.066, .104), (.066, .108), (.050, .108), (.050, .060), (0, .056)], (0, 0, 0), nd, "iron", "Y", 34)
    S.lathe([(0, .060), (.047, .064), (.048, .118), (.054, .122), (.054, .126), (.044, .126), (.043, .096), (0, .096)], (0, 0, 0), nd, "glue", "Y", 30)
    for i in range(3):
        a = i * 2.094
        S.cyl(.007, .012, (.045 * math.cos(a), .006, .045 * math.sin(a)), nd, "iron", "Y", 12)
    P.sweep([(-.066 * math.cos(t), .100 + .010 * math.sin(t), .078 * math.sin(t)) for t in (i * math.pi / 14 for i in range(15))], .0028, nd, "iron", 8)
    P.sweep([(.012, .098, -.010), (-.030, .170, -.034), (-.055, .215, -.048)], [.0085, .0062, .0070], nd, "ash", 12)


def tin(nd, r=.042, h=.105, mat="paint_red", lid="tin"):
    S.lathe([(0, 0), (r, 0), (r + .001, .003), (r, .005), (r, h - .008), (r + .001, h - .006), (r, h - .003), (r - .004, h - .003), (r - .005, h - .008), (0, h - .008)], (0, 0, 0), nd, mat, "Y", 32)
    S.lathe([(0, 0), (r - .006, 0), (r - .005, .006), (r - .010, .006), (r - .012, .002), (0, .002)], (0, h - .009, 0), nd, lid, "Y", 28)


def jar(nd, r=.036, h=.100):
    """a jar of screws"""
    S.lathe([(0, 0), (r, 0), (r + .002, .004), (r + .002, h - .022), (r - .004, h - .012), (r - .004, h), (r - .007, h), (r - .007, h - .012), (r - .001, h - .024), (r - .001, .006), (0, .005)], (0, 0, 0), nd, "glass_jar", "Y", 30)
    S.lathe([(0, 0), (r - .001, 0), (r + .001, .003), (r + .001, .015), (r - .001, .018), (0, .018)], (0, h - .010, 0), nd, "tin", "Y", 28)
    q = random.Random(int(r * 1e4))
    for i in range(34):
        a, k, y = q.random() * 6.3, math.sqrt(q.random()) * (r - .013), .010 + q.random() * h * .42
        S.cyl(.0022, .022, (k * math.cos(a), y, k * math.sin(a)), nd, "brass" if i % 3 else "steel", "X", 5, 0, .0012, [("Y", q.random() * 360), ("Z", q.random() * 60 - 30)])


# ══ the tool board on the back wall ══
BZ, BB0, BB1, BY0, BY1 = -Z + .060, -1.20, 1.06, F + 1.02, F + 2.02
with S.part(name="tool board", longest=.4):
    nb = 7
    for i in range(nb):
        h = (BY1 - BY0) / nb
        _box(BB1 - BB0, h - .0012, .022, ((BB0 + BB1) / 2, BY0 + (i + .5) * h, BZ - .011), "", "board", .0025, None, 1, grain(0))
for y in (BY0 - .012, BY1 + .012):
    flat(BB1 - BB0 + .05, .030, .032, ((BB0 + BB1) / 2, y, BZ - .008), "stud", name="tool board", ax=0)


def pin(x, y, L=.050, r=.0070, tip=True, z=BZ):
    with S.part(name="wooden peg"):
        S.cyl(r, L + .010, (x, y, z + L / 2 - .005), "", "beech", "Z", 14, .0012)


def iron_pin(x, y, L=.040, r=.0032, z=BZ):
    with S.part(name="iron nail"):
        S.cyl(r, L + .008, (x, y, z + L / 2 - .004), "", "iron", "Z", 10, .0004)


TY = BY1 - .115
# saws: the top of the handle's hole rests on its peg
for name, x, o in (("rip saw", -1.050, dict(length=.660, heel=.170, toe=.085, tooth=.0100)), ("hand saw", -.810, dict(length=.560, heel=.150, toe=.075, tooth=.0070)), ("tenon saw", -.590, dict(length=.305, heel=.105, toe=.098, tooth=.0050, back=True))):
    put(name, saw, (x, TY, BZ + .022), **o)
    pin(x - .006, TY + .0025)
pin(-.395 - .026, TY - .012), pin(-.395 + .000, TY - .012)      # the hammer's head lies on two pegs, its shaft between them
put("claw hammer", hammer, (-.395, TY, BZ + .025))
put("try square", square, (-.250, TY, BZ + .014))
iron_pin(-.250 + .006, TY - .0032 - .0002), iron_pin(-.250 + .110, TY - .0034)
put("brace", brace, (.170, TY - .072, BZ + .045))
pin(.105, TY - .072 + .072 - .0062 - .0072, .060)
put("spokeshave", shave, (.360, TY - .010, BZ + .020))
iron_pin(.360 - .075, TY - .010 - .0002 + .0035 - .0008), iron_pin(.360 + .075, TY - .010 + .0025)
put("pincers", pincers, (.545, TY - .040, BZ + .016))
pin(.545, TY - .040 - .016, .045, .0060)
# the lower half: the rack with chisels and screwdrivers
RY, RX0, RX1 = BY0 + .270, -.420, .660
CH = [("chisel 1 in", chisel, dict(w=.0254)), ("chisel three quarter in", chisel, dict(w=.0190)), ("chisel half in", chisel, dict(w=.0127)), ("chisel quarter in", chisel, dict(w=.0064)), ("firmer chisel", chisel, dict(w=.0160, h=.150)), ("screwdriver large", driver, dict(w=.0095, L=.170)), ("screwdriver small", driver, dict(w=.0065, L=.125))]
slots, step = [], (RX1 - RX0) / 8
for i, (name, make, o) in enumerate(CH):
    x = RX0 + (i + 1) * step
    w = (o["w"] + .003) if make is chisel else .009
    slots.append([(x - w / 2, .021), (x + w / 2, .021), (x + w / 2, .029), (x - w / 2, .029)] if make is chisel else ring2(x, .025, .0046, 12))
with S.part(name="chisel rack"):
    S.plate(rect(RX0, RX1, 0, .046), slots, .024, (0, RY, BZ), "", "beech", .002, [("X", 90)], grain(0), 1)
for (name, make, o), i in zip(CH, range(9)):
    x = RX0 + (i + 1) * step
    put(name, make, (x, RY + (.0065 if make is chisel else .0015), BZ + .025), [("Y", R.uniform(-3, 3))] if make is driver else (), **o)
# two more pegs: the chalk line and the coping saw
for x in (.790, .930):
    pin(x, TY + .005)


def line_reel(nd):
    """a chalk line on its wooden reel, hung by its hole"""
    S.lathe([(.0085, -.020), (.034, -.020), (.034, -.014), (.018, -.012), (.018, .012), (.034, .014), (.034, .020), (.0085, .020), (.0085, -.020)], (0, 0, 0), nd, "beech", "Z", 30)
    for i in range(6):
        S.lathe([(.017, -.0022), (.0255 + .0012 * (i % 2), 0), (.017, .0022)], (0, 0, -.0100 + i * .0040), nd, "string", "Z", 26)


put("chalk line", line_reel, (.790, TY + .005 - .0015, BZ + .024))


def coping(nd):
    """a coping saw, bow up: zero = under the bow's bar; the blade below, the handle to -x"""
    P.sweep(P.path([(-.068, -.122, 0), (-.068, .0045, 0), (.092, .0045, 0), (.092, -.122, 0)], .014, 5), .0042, nd, "steel", 12)
    S.box(.166, .0060, .0021, (.012, -.115, 0), nd, "steel", .0003, seg=1)
    for x in (-.068, .092):
        S.cyl(.0060, .014, (x, -.115, 0), nd, "steel", "X", 14)
    S.lathe([(0, 0), (.0100, 0), (.0110, .006), (.0095, .012), (.0135, .040), (.0155, .075), (.0135, .100), (.0060, .108), (0, .109)], (-.075, -.115, 0), nd, "ash", "X", 20, rot=[("Y", 180)])


put("coping saw", coping, (.930, TY + .005 + .0070, BZ + .030))

# ══ the chest of drawers under the board, a crate of offcuts beside it ══
CX0, CX1, CZ0, CZ1, CT = -.12, 1.04, -1.755, -1.285, F + .860
GAP = .010
with S.part(name="drawer chest"):
    for x in (CX0 + .011, CX1 - .011):
        flat(.022, CT - .028 - F, CZ1 - CZ0, (x, (CT - .028 + F) / 2, (CZ0 + CZ1) / 2), "chest", name="drawer chest", ax=1)
    flat(CX1 - CX0 + .05, .030, CZ1 - CZ0 + .030, ((CX0 + CX1) / 2, CT - .015, (CZ0 + CZ1) / 2 + .012), "bench", name="drawer chest", bevel=.006, ax=0, longest=.3)
    flat(CX1 - CX0 - .042, CT - F - .06, .012, ((CX0 + CX1) / 2, (CT + F) / 2, CZ0 + .008), "chest", name="drawer chest", ax=1)
    XM = (CX0 + CX1) / 2
    flat(.022, CT - F - .032, CZ1 - CZ0 - .020, (XM, (CT + F) / 2 - .010, (CZ0 + CZ1) / 2), "chest", name="drawer chest", ax=1)
    ROWS = [(F + .092, F + .345), (F + .367, F + .592), (F + .614, F + .806)]
    for y in (F + .081, F + .356, F + .603, F + .817):
        flat(CX1 - CX0 - .040, .022, CZ1 - CZ0 - .010, ((CX0 + CX1) / 2, y, (CZ0 + CZ1) / 2), "chest", name="drawer chest", ax=0)
    flat(CX1 - CX0 - .042, .068, .020, ((CX0 + CX1) / 2, F + .035, CZ1 - .040), "chest", name="drawer chest", ax=0)
DR = {}
k = 0
for (y0, y1) in reversed(ROWS):
    for x0, x1 in ((CX0 + .022, XM - .011), (XM + .011, CX1 - .022)):
        k += 1
        xa, xb, ya, yb, xm = x0 + .003, x1 - .003, y0 + .003, y1 - .003, (x0 + x1) / 2
        D1 = S.node(f"drawer {k}", (xm, (ya + yb) / 2, CZ1), alone=True)
        with S.part(name=f"drawer {k}"):
            box(xb - xa, yb - ya, .020, (xm, (ya + yb) / 2, CZ1 - .008), D1, "chest_front", .003, ax=0)
            hs = yb - ya - .030
            for x in (xa + .010, xb - .010):
                box(.012, hs, .400, (x, ya + .004 + hs / 2, CZ1 - .216), D1, "pine", .001, 1, ax=2)
            box(xb - xa - .030, hs, .012, (xm, ya + .004 + hs / 2, CZ1 - .410), D1, "pine", .001, 1, ax=0)
            box(xb - xa - .010, .008, .398, (xm, ya + .012, CZ1 - .216), D1, "pine", .001, 1, ax=0)
            for x in (xm - .125, xm + .125):
                S.lathe([(0, 0), (.0100, 0), (.0085, .010), (.0140, .018), (.0180, .026), (.0165, .033), (.0080, .037), (0, .0375)], (x, (ya + yb) / 2, CZ1 + .001), D1, "rosewood", "Z", 24)
        DR[k] = (D1, xm, ya + .016, CZ1 - .216)


def bits(nd):
    """six auger bits in their wooden rest"""
    for z in (-.085, .070):
        S.box(.230, .022, .020, (0, .011, z), nd, "beech", .002, seg=1)
    for i in range(6):
        x, r = -.095 + i * .038, .0040 + i * .0011
        S.cyl(.0032, .190, (x, .0225 + r * .55, -.010), nd, "steel", "Z", 10)
        S.box(.0065, .0065, .026, (x, .0225 + r * .55, -.112), nd, "steel", .001, seg=1)
        for q in (0, math.pi):
            P.sweep([(x + r * .62 * math.cos(q + t * .9), .0225 + r * .55 + r * .62 * math.sin(q + t * .9), .000 + t * .0052) for t in range(22)], r * .36, nd, "steel", 6)


def files(nd):
    for i, (L1, w1, m1) in enumerate(((.200, .020, 0), (.200, .016, 4), (.175, .014, -3), (.150, .012, 2))):
        z = -.105 + i * .070
        S.box(L1, .0045, w1, (.040, .0135, z), nd, "file", .001, seg=1)
        P.sweep([(-.055, .0135, z), (-.075, .0135, z), (-.110, .0135, z), (-.150, .0132, z), (-.172, .0132, z)], [.0060, .0085, .0110, .0128, .0070], nd, "ash", 14)


def tins(nd):
    """flat tins of screws and nails, two of them open"""
    q = random.Random(4)
    for i, (x, z, op) in enumerate(((-.140, -.080, 1), (-.010, -.090, 0), (.130, -.080, 1), (-.080, .070, 0), (.070, .070, 1))):
        r, h = .046, .032
        S.lathe([(0, 0), (r, 0), (r, h), (r - .0025, h), (r - .0025, .003), (0, .003)], (x, 0, z), nd, ("paint_red", "paint_green", "tin")[i % 3], "Y", 30)
        if not op:
            S.lathe([(0, h - .004), (r - .004, h - .004), (r + .0015, h - .008), (r + .0022, h + .002), (r - .002, h + .0045), (0, h + .0045)], (x, 0, z), nd, ("paint_red", "paint_green", "tin")[i % 3], "Y", 30)
        else:
            for k in range(46):
                a, d = q.random() * 6.3, math.sqrt(q.random()) * (r - .015)
                S.cyl(.0018, .024, (x + d * math.cos(a), .0055 + q.random() * .014, z + d * math.sin(a)), nd, ("steel", "brass", "iron")[i % 3], "X", 5, 0, .0010, [("Y", q.random() * 360), ("Z", q.random() * 30 - 15)])


def papers(nd):
    """glass paper: a pile of sheets and a cork block"""
    for i in range(7):
        S.box(.230, .0022, .180, (-.050 + R.uniform(-.004, .004), .0011 + i * .0022, R.uniform(-.004, .004)), nd, "sandpaper", 0, [("Y", R.uniform(-4, 4))], 1)
    S.box(.110, .032, .065, (-.050, .0325, .010), nd, "cork", .004, [("Y", 14)], 2)
    for i in range(4):
        S.cyl(.0042, .170, (.135 + i * .0088, .0042, 0), nd, "paint_red", "Z", 6)
        S.cyl(.0042, .014, (.135 + i * .0088, .0042, -.092), nd, "pine", "Z", 6, .0002, .0012)


def cords(nd):
    """two hanks of sash cord and a ball of string"""
    for x, z, a in ((-.105, -.030, 0), (.030, .020, 25)):
        for i in range(5):
            y, sx, sz = .0055 + i * .0088, .085 - i * .004, .050 - i * .003
            c, s1 = math.cos(math.radians(a)), math.sin(math.radians(a))
            P.sweep([(x + sx * math.cos(t) * c - sz * math.sin(t) * s1, y, z + sx * math.cos(t) * s1 + sz * math.sin(t) * c) for t in (2 * math.pi * k / 26 for k in range(26))], .0052, nd, "string", 8, True)
    for i in range(9):
        a = i * math.pi / 9
        S.lathe([(.034, -.006), (.0385, -.002), (.0385, .002), (.034, .006), (.034, -.006)], (.165, .0385, -.040), nd, "string", "Y", 26, rot=[("Y", i * 47), ("X", math.degrees(a))])
    S.lathe([(0, -.0345), (.020, -.028), (.0345, 0), (.020, .028), (0, .0345)], (.165, .0385, -.040), nd, "string", "Y", 20)


def rasps(nd):
    """a drawing knife in its corks and a hand drill's box: the big things of the bottom drawer"""
    S.box(.260, .036, .0030, (-.030, .022, -.060), nd, "steel", .0008, [("X", 20)], 1)
    for q in (-1, 1):
        P.sweep([(-.030 + q * .128, .022, -.058), (-.030 + q * .142, .020, -.040), (-.030 + q * .146, .0185, -.005), (-.030 + q * .148, .0180, .050), (-.030 + q * .149, .0180, .092)], [.0050, .0055, .0110, .0160, .0100], nd, "ash", 14)
    S.box(.100, .052, .190, (.185, .026, .015), nd, "paint_green", .004, seg=1)


for k, (name, make) in enumerate((("auger bits", bits), ("files", files), ("screw tins", tins), ("glass paper", papers), ("sash cord", cords), ("drawing knife", rasps)), 1):
    D1, x, y, z = DR[k]
    put(name, make, (x, y, z), parent=D1)

put("smoothing plane", plane, (.200, CT, -1.480), [("Y", 14)], L=.248)
put("glue pot", gluepot, (.860, CT, -1.560), [("Y", 30)])
put("oil can", oiler, (.620, CT, -1.480), [("Y", 200)])
put("oilstone", stone, (.440, CT, -1.620), [("Y", -4)])


def crate(nd):
    """a slatted box of offcuts, some standing on end"""
    w, h, d = .50, .34, .36
    for i in range(3):
        y = .060 + i * .108
        for q in (-1, 1):
            box(w, .094, .013, (0, y, q * (d / 2 - .0065)), nd, "crate", .002, 1, ax=0)
            box(.013, .094, d - .028, (q * (w / 2 - .0065), y, 0), nd, "crate", .002, 1, ax=2)
    for a in (-1, 1):
        for b in (-1, 1):
            box(.030, h - .010, .030, (a * (w / 2 - .029), h / 2, b * (d / 2 - .029)), nd, "crate", .002, 1, ax=1)
    box(w - .028, .012, d - .028, (0, .020, 0), nd, "crate", .001, 1, ax=0)
    q = random.Random(8)
    for i in range(13):
        a, b, L1 = q.uniform(.03, .07), q.uniform(.018, .045), q.uniform(.40, .66)
        x, z = -.170 + (i % 5) * .082, -.095 + (i // 5) * .088
        rx, rz = q.uniform(-4, 4), q.uniform(-4, 4)
        box(a, L1, b, (x, .034 + L1 / 2, z), nd, ("pine", "ash", "beech")[i % 3], .002, 1, [("X", rx), ("Z", rz)], 1)


put("offcut crate", crate, (-.62, F, -1.50), [("Y", 3)])

# ══ shelves in the right back corner ══
SX0, SX1 = 1.17, 2.24
for j, y in enumerate((F + 1.18, F + 1.56)):
    flat(SX1 - SX0, .024, .200, ((SX0 + SX1) / 2, y - .012, -Z + .102 + .036), "bench", name="wall shelf", ax=0)
    for x in (SX0 + .12, SX1 - .12):
        with S.part(name="shelf bracket"):
            S.plate(smooth([(0, 0), (.165, 0), (.160, -.018), (.070, -.055), (.022, -.150), (0, -.165)], 3), [], .020, (x + .010, y - .0242, -Z + .037), "", "stud", .003, [("Y", -90)], "box", 1)
SH = [("tin red", tin, dict(r=.048, h=.120)), ("screw jar 1", jar, dict()), ("tin green", tin, dict(r=.040, h=.100, mat="paint_green")), ("tin plain", tin, dict(r=.055, h=.085, mat="tin"))]
for i, (n, f, o) in enumerate(SH):
    put(n, f, (SX0 + .17 + i * .235, F + 1.18, -Z + .150), [("Y", i * 50)], **o)
SH = [("screw jar 2", jar, dict(r=.041, h=.115)), ("tin blue", tin, dict(r=.050, h=.130, mat="paint_blue")), ("screw jar 3", jar, dict(r=.034, h=.090))]
for i, (n, f, o) in enumerate(SH):
    put(n, f, (SX0 + .20 + i * .30, F + 1.56, -Z + .150), [("Y", i * 70)], **o)


def trestle(nd):
    """a sawing trestle: a stout top, four splayed legs, end boards"""
    box(.80, .062, .090, (0, .520, 0), nd, "stud", .005, 2, ax=0)
    for a in (-1, 1):
        for b in (-1, 1):
            box(.062, .555, .036, (a * .318, .2660, b * .108), nd, "stud", .003, 1, [("Z", a * 7), ("X", -b * 14)], 1)
        box(.018, .150, .225, (a * .322, .330, 0), nd, "stud", .003, 1, [("Z", a * 7)], 2)


put("sawing trestle", trestle, (1.72, F + .008, -1.42))

# ══ the timber rack on the right wall ══
for z in (-1.20, -.42, .36):
    for y in (F + 1.02 + .20, F + 1.62):
        if z < -1.0:
            continue
        flat(.250, .046, .040, (X - .040 - .118, y - .023, z), "stud", name="timber rack", ax=0)
        with S.part(name="timber rack"):
            box(.19, .034, .030, (X - .040 - .078, y - .098, z), "", "stud", .002, 1, [("Z", -40)], 0)
q = random.Random(12)
i = 0
for y in (F + 1.22, F + 1.62):
    for lay_ in range(3):
        x, yy = X - .055, y + lay_ * .030
        while x > X - .27:
            w1 = q.choice((.055, .075, .095))
            if x - w1 < X - .285:
                break
            Lz = q.uniform(1.18, 1.62)
            i += 1
            with S.part(name="stored board", longest=.6):
                _box(w1 - .004, .0285, Lz, (x - w1 / 2, yy + .0145, -.030 + q.uniform(-.06, .06)), "", ("pine", "ash", "stud", "pine")[i % 4], .002, None, 1, grain(2))
            x -= w1

def broom(nd):
    """a birch-handled broom hung head down by a cord loop; zero = the nail under the loop"""
    P.sweep([(0, .0010, 0), (.012, -.012, 0), (.014, -.036, 0), (.004, -.060, 0), (-.004, -.060, 0), (-.014, -.036, 0), (-.012, -.012, 0)], .0022, nd, "string", 8, True)
    S.lathe([(0, -1.120), (.0125, -1.120), (.0135, -.600), (.0125, -.060), (.0105, -.042), (0, -.038)], (0, 0, 0), nd, "ash", "Y", 20)
    S.box(.300, .042, .052, (0, -1.135, 0), nd, "beech", .008, seg=2, uv=grain(0))
    q = random.Random(5)
    for i in range(23):
        for j in range(4):
            x, z = -.135 + i * .01227, -.017 + j * .0113
            S.cyl(.0052, .120, (x * 1.03 + q.uniform(-.002, .002), -1.212, z * 1.15), nd, "bristle", "Y", 5, 0, .0030, [("Z", x * 34), ("X", -z * 160)])


def apron(nd):
    """a canvas apron hung by its neck band; zero = the peg under the band, its face to -x"""
    def f(u, v):   # u across, v down
        w = .115 + (.330 - .115) * min(1, max(0, (v - .24) / .20)) ** .8
        z = (u - .5) * 2 * w * (.62 - .10 * v)
        fold = .016 * math.sin(u * 5 * math.pi + v * 1.6) * (.35 + .65 * v) + .010 * math.sin(u * 11 + 2)
        return (-.030 - fold, -.170 - v * .780, z)
    P.surface(f, 32, 16, .0022, nd, "canvas", lambda u, v: (u * .6, v * .8))
    P.sweep([(-.030, -.176, -.070), (-.024, -.090, -.050), (-.016, -.018, -.018), (-.016, .0035, 0), (-.016, -.018, .018), (-.024, -.090, .050), (-.030, -.176, .070)], [.0042] * 7, nd, "canvas", 8)


def stool(nd):
    """a three-legged stool"""
    S.lathe([(0, .430), (.150, .430), (.160, .436), (.163, .448), (.160, .461), (.150, .467), (0, .464)], (0, 0, 0), nd, "bench", "Y", 40)
    for i in range(3):
        a = math.radians(90 + i * 120)
        c, d = math.cos(a), math.sin(a)
        P.sweep([(.098 * c, .436, .098 * d), (.112 * c, .330, .112 * d), (.140 * c, .130, .140 * d), (.158 * c, .002, .158 * d)], [.0140, .0185, .0170, .0125], nd, "ash", 14)


RX = X - .036 - .0005
for z, y in ((-.92, F + 1.62), (.76, F + 1.50)):
    flat(.030, .060, .34, (X - .015, y, z), "stud", name="hook board", ax=2)
with S.part(name="iron nail"):
    S.cyl(.0032, .060, (X - .055, F + 1.62, -.92), "", "iron", "X", 10, .0004)
with S.part(name="wooden peg"):
    S.cyl(.0080, .080, (X - .066, F + 1.50, .76), "", "beech", "X", 14, .0012)
put("broom", broom, (X - .064, F + 1.62 + .0032 + .0012, -.92), [("Y", 90)])
put("canvas apron", apron, (X - .050, F + 1.50 + .0080, .76))
put("three-legged stool", stool, (1.86, F, .22), [("Y", 20)])

# ══ the cramps on their rail on the left wall ══
flat(.030, .026, .62, (-X + .070, F + 1.78, .59), "beech", name="cramp rail", ax=2)
for z in (.32, .86):
    flat(.052, .040, .040, (-X + .030, F + 1.78, z), "stud", name="cramp rail", ax=0)
for i, (z, o) in enumerate(((.42, .150), (.58, .110), (.74, .110))):
    put(f"g-cramp {i + 1}", cramp, (-X + .070 + .008, F + 1.78 - .0068, z), op=o)

# ══ the treadle grindstone ══
GX0, GZ, GY = -1.72, -.42, F + .640
with S.part(name="grindstone stand"):
    for q1 in (-1, 1):
        box(.055, .065, .880, (GX0 + q1 * .125, F + .575, GZ), "", "stud", .005, 2, ax=2)
        for q2 in (-1, 1):
            box(.052, .575, .058, (GX0 + q1 * .152, F + .284, GZ + q2 * .375), "", "stud", .004, 1, [("Z", q1 * 4), ("X", -q2 * 5)], 1)
        S.box(.050, .040, .090, (GX0 + q1 * .125, F + .628, GZ), "", "iron", .006, seg=2)   # bearings
    for q2 in (-1, 1):
        box(.200, .060, .040, (GX0, F + .572, GZ + q2 * .400), "", "stud", .003, 1, ax=0)
        box(.300, .050, .032, (GX0, F + .180, GZ + q2 * .392), "", "stud", .003, 1, ax=0)
    # the water trough under the stone
    n = 18
    A = [(-.250 + .5 * i / n) for i in range(n + 1)]
    arc = [(-math.sqrt(max(0, .262 ** 2 - a * a)) if abs(a) < .25 else -.075, a) for a in A]
    ro = [(GY + min(-.080, y - .012), GZ + z * 1.04) for y, z in arc]
    P.surface(lambda u, v: (GX0 - .066 + .132 * u, *ro[round(v * n)]), 2, n, .004, "", "trough", lambda u, v: (u * .132, v * .7))
    for q1 in (-1, 1):
        pts = [(z, y) for y, z in ro]
        S.plate([(p[0], p[1]) for p in pts], [], .004, (GX0 + q1 * .066 - .002, 0, 0), "", "trough", 0, [("Y", -90)], "box", 1)
G = S.node("grindstone", (GX0, GY, GZ))
with S.part(name="grindstone"):
    S.lathe([(.0, -.034), (.212, -.034), (.225, -.030), (.227, -.010), (.226, .012), (.225, .030), (.212, .034), (0, .034)], (GX0, GY, GZ), G, "sandstone", "X", 56)
    for q1 in (-1, 1):
        S.cyl(.050, .008, (GX0 + q1 * .037, GY, GZ), G, "iron", "X", 28)
        S.box(.012, .026, .026, (GX0 + q1 * .046, GY, GZ), G, "iron", .003, seg=1)
    S.cyl(.0125, .400, (GX0 + .012, GY, GZ), G, "iron", "X", 18)
    S.box(.012, .030, .086, (GX0 + .215, GY, GZ + .028), G, "iron", .004, seg=1)      # the crank arm: 56 mm throw
    S.cyl(.0080, .040, (GX0 + .236, GY, GZ + .056), G, "iron", "X", 14)
TP = (GX0 + .236, F + .125, GZ - .340)        # the treadle's pivot
T = S.node("treadle", TP)
with S.part(name="treadle"):
    box(.040, .026, .640, (TP[0], TP[1], TP[2] + .300), T, "stud", .003, 1, ax=2)
    box(.150, .018, .130, (TP[0] - .040, TP[1] + .020, TP[2] + .600), T, "stud", .003, 1, ax=0)
    S.cyl(.0060, .060, (TP[0], TP[1], TP[2] + .396), T, "iron", "X", 12)
with S.part(name="grindstone stand"):
    S.cyl(.0070, .150, (TP[0] - .040, TP[1], TP[2]), "", "iron", "X", 12)
    box(.030, .155, .050, (TP[0] - .052, F + .0775, TP[2]), "", "iron", .004, 1)      # a cast foot that stands on the floor
    box(.070, .010, .120, (TP[0] - .052, F + .005, TP[2]), "", "iron", .003, 1)
ROD = S.node("treadle rod", (GX0 + .236, GY, GZ + .056))
with S.part(name="treadle rod"):   # made hanging straight down from its pin, .515 long
    S.box(.008, .515, .014, (GX0 + .250, GY - .2575, GZ + .056), ROD, "iron", .002, seg=1)
    for y in (0, -.515):
        S.cyl(.0145, .012, (GX0 + .250, GY + y, GZ + .056), ROD, "iron", "X", 20)

# ══ the lamp on the tie beam ══
LX, LZ, LY = -.80, .35, PL - .02
with S.part(name="hanging lamp"):
    S.cyl(.036, .022, (LX, PL - .012, LZ), "", "beech", "Y", 28)
    P.sweep([(LX, PL - .02, LZ), (LX, F + 1.955, LZ)], .0032, "", "flex", 8)
    S.lathe([(0, .0), (.020, 0), (.024, -.010), (.024, -.052), (.030, -.060), (0, -.060)][::-1], (LX, F + 1.975, LZ), "", "brass", "Y", 26)
    S.lathe([(.022, .070), (.030, .066), (.045, .050), (.150, .006), (.156, 0), (.153, -.002), (.146, .003), (.043, .044), (.028, .060), (.022, .062), (.022, .070)], (LX, F + 1.855, LZ), "", "enamel", "Y", 44)
with S.part(name="lamp bulb"):
    S.lathe([(0, 0), (.012, .001), (.025, .012), (.030, .030), (.026, .046), (.015, .062), (.013, .078), (0, .078)], (LX, F + 1.845, LZ), "", "bulb", "Y", 26)

# ══ on the bench: a board being planed ══
WB = BT + .0225
flat(1.02, .022, .140, (-1.40, BT + .0112, BZ0 + .135), "pine", name="work piece", bevel=.0015, ax=0)
put("jack plane", plane, (-1.18, WB, BZ0 + .135), [("Y", -3)], L=.356)
put("mallet", mallet, (-.46, BT, 1.300), [("Y", 24)])
put("marking gauge", gauge, (-.72, BT, 1.480), [("Y", -18)])
put("folding rule", rule, (-1.62, BT, 1.400), [("Y", 9)])


def shaving(nd, turns, r, w, seed):
    """a curl of wood lying on its side along z"""
    q, n = random.Random(seed), int(11 * turns)
    P.surface(lambda u, v: ((r * (1 - .45 * u)) * math.cos(u * turns * 2 * math.pi) + .1 * r, (r * (1 - .45 * u)) * math.sin(u * turns * 2 * math.pi) + r, (v - .5) * w + u * .3 * w), n, 1, .0007, nd, "shaving", lambda u, v: (v * w, u * turns * 6 * r))


q = random.Random(21)
SHV = [(-1.18 + .24 * i + q.uniform(-.05, .05), BT, q.uniform(1.18, 1.62)) for i in range(5)]
SHV += [(q.uniform(-1.95, .30), F, q.uniform(.42, .93)) for _ in range(20)] + [(q.uniform(-1.7, -.5), F, q.uniform(.15, .42)) for _ in range(5)]
with S.part(name="wood shaving"):
    for i, (x, y, z) in enumerate(SHV):
        n = len(S.PARTS)
        shaving("", q.choice((1.2, 1.5, 1.8)), q.uniform(.017, .029), q.uniform(.028, .048), i)
        m = Matrix.Translation(Vector((x, y - .0002, z))) @ Matrix.Rotation(q.random() * 6.28, 4, "Y")
        for p in S.PARTS[n:]:
            p[0].data.transform(m)
with S.part(name="joiner's tool box"):
    bx, bz, by = -1.25, 1.36, F + .292
    for s in (-1, 1):
        box(.560, .150, .014, (bx, by + .075, bz + s * .110), "", "crate", .002, 1, ax=0)
        S.plate([(-.110, 0), (.110, 0), (.110, .150), (.030, .260), (-.030, .260), (-.110, .150)], [], .016, (bx + s * .272 - .008, by, bz), "", "crate", .002, [("Y", 90)], grain(1), 1)
    box(.530, .012, .210, (bx, by + .008, bz), "", "crate", .001, 1, ax=0)
    S.cyl(.013, .545, (bx, by + .225, bz), "", "ash", "X", 18)
    for i in range(3):
        box(.40 - .05 * i, .022, .040, (bx - .02, by + .026, bz - .060 + i * .055), "", ("beech", "pine", "ash")[i], .002, 1, ax=0)
for ob, nd_, mat_, uv_, o_ in S.PARTS:   # no part may be inside out
    me, c = ob.data, ob.data.vertices[0].co
    vol = sum((me.vertices[t[0]].co - c).dot((me.vertices[t[i]].co - c).cross(me.vertices[t[i + 1]].co - c)) for t in (tuple(f.vertices) for f in me.polygons) for i in range(1, len(t) - 1))
    if vol < 0:
        print("PACK inside out:", nd_, mat_, o_["name"], round(vol * 1e6, 2))
S.write(OUT / "workshop_mesh.js", longest=.34, reach=.14)
