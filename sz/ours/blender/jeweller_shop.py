"""jeweller_shop.py: a small family jeweller's shop of Bombay in the 1980s, whole: one room 3.6 x 5 m behind a glass front, under a painted signboard and a rolled-up shutter. Inside: a long glass counter with trays that draw
out, wall showcases with glass doors and drawers, a steel safe that opens, three stools, a mirror, a gold balance, a fan and tube lights. The jewellery lies in the trays as things of its own (nodes 'goods ...').
Axes: +Z = the street, x = 0 the middle of the front, the front wall's outside at z = 0, the room runs back to z = -D; y = 0 the pavement. Output jeweller_shop_mesh.js; module lib/hi/props/jeweller_shop.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
_box = S.box
S.box = lambda *a, **k: _box(*a, **{"seg": 2, **k})      # a whole room: two steps to a rounded edge are enough
RAD = math.pi / 180
X, D, F, C, TOP = 1.80, 5.10, .15, 3.05, 3.42      # half the room, its back wall, floor, ceiling, top of the front
W = .13                                            # walls


def flat(w, h, d, at, mat, node="", name=None, longest=.55, bevel=.004):
    with S.part(name=name, longest=longest) if name else S.part(longest=longest):
        S.box(w, h, d, at, node, mat, bevel, seg=1)


# ── the shell: floor, walls, ceiling, front piers, beam ──
flat(2 * X + 2 * W - .02, F, D + W - .03, (0, F / 2, -(D + W) / 2 - .015), "terrazzo", name="shop floor")
flat(2 * X + 2 * W, .12, D + W, (0, C + .06, -(D + W) / 2), "ceiling", name="shop ceiling")
for s in (1, -1):
    flat(W, C - F, D, (s * (X + W / 2), (C + F) / 2, -D / 2), "wall", name="side wall")
flat(2 * X + 2 * W, C - F, W, (0, (C + F) / 2, -D - W / 2), "wall", name="back wall")
for s in (1, -1):
    flat(.18, C, .16, (s * (X - .09 + .02), C / 2, -.08), "front_tile", name="front pier", longest=.3)
flat(2 * X + 2 * W, C - 2.42, .14, (0, (C + 2.42) / 2, -.07), "wall", name="front beam")
flat(2 * X + 2 * W, TOP - C - .12, .20, (0, (TOP + C + .12) / 2, -.10), "wall", name="parapet")
flat(2 * X + .30, .09, .62, (0, C + .16, .24), "ceiling", name="sun shade", longest=.4)      # the concrete shade over the sign
for s in (1, -1):      # skirting and a picture rail inside
    flat(.014, .12, D - .2, (s * (X - .007), F + .06, -D / 2 - .05), "teak_dark", longest=.6, bevel=.003)
flat(2 * X - .03, .12, .014, (0, F + .06, -D + .007), "teak_dark", longest=.6, bevel=.003)
flat(1.10, .012, .42, (1.06, F + .006, .21), "front_tile", name="door step", longest=.3)
flat(1.10, F, .42, (1.06, F / 2, .21), "front_tile", name="door step", longest=.3)

# ── the window: a low tiled wall, a teak frame, one large pane, the velvet steps behind it ──
WX0, WX1, WY0, WY1 = -1.71, .46, .72, 2.40
flat(WX1 - WX0, WY0 - 0, .14, ((WX0 + WX1) / 2, WY0 / 2, -.07), "front_tile", name="window wall", longest=.35)
for y in (WY0 + .025, WY1 - .010):
    S.box(WX1 - WX0, .050, .085, ((WX0 + WX1) / 2, y, -.062), "", "teak", .006)
for x in (WX0 + .025, WX1 - .025):
    S.box(.050, WY1 - WY0, .085, (x, (WY0 + WY1) / 2, -.062), "", "teak", .006)
with S.part(name="shop window", longest=.6):
    S.box(WX1 - WX0 - .08, WY1 - WY0 - .07, .008, ((WX0 + WX1) / 2, (WY0 + WY1) / 2, -.060), "", "glass", .001, seg=1)
WZ = -.66
flat(WX1 - WX0 - .02, .035, -WZ - .12, ((WX0 + WX1) / 2, WY0 - .02, (WZ - .12) / 2), "teak", name="window floor", longest=.4)
flat(WX1 - WX0 - .02, WY0 - F - .04, .020, ((WX0 + WX1) / 2, (WY0 + F) / 2, WZ + .01), "teak", name="window back", longest=.4)
flat(WX1 - WX0 - .02, .52, .018, ((WX0 + WX1) / 2, WY0 + .25, WZ + .01), "velvet", name="window back", longest=.3)
STEPS = [(-.24, .06), (-.40, .16), (-.55, .27)]
for z, h in STEPS:
    with S.part(name="velvet steps", longest=.30):
        S.box(WX1 - WX0 - .10, h, .155, ((WX0 + WX1) / 2, WY0 + h / 2, z), "", "velvet", .010, seg=2)

# ── the door: teak frame with a transom, a glass leaf with a push bar ──
DX0, DX1, DY1 = .56, 1.60, 2.22
for x, w in ((DX0 - .052, .104), (DX1 + .030, .060)):
    S.box(w, 2.42 - F, .100, (x, (2.42 + F) / 2, -.062), "", "teak", .006)
S.box(DX1 - DX0, .050, .100, ((DX0 + DX1) / 2, DY1 + .030, -.062), "", "teak", .006)
S.box(DX1 - DX0, .030, .080, ((DX0 + DX1) / 2, 2.405, -.062), "", "teak", .004)
with S.part(name="transom pane", longest=.6):
    S.box(DX1 - DX0, .130, .006, ((DX0 + DX1) / 2, 2.322, -.062), "", "glass", .001, seg=1)
DR = S.node("front door", (DX1 - .004, F + 1.0, -.018))      # hinged on the right, opens to the street
dw, dz, y0, y1 = DX1 - DX0 - .012, -.040, F + .014, DY1 - .002
cx = (DX0 + DX1) / 2
with S.part(name="front door"):
    S.box(dw, .220, .040, (cx, y0 + .110, dz), DR, "teak", .006)
S.box(dw, .110, .040, (cx, y1 - .055, dz), DR, "teak", .006)
for x in (cx - dw / 2 + .045, cx + dw / 2 - .045):
    S.box(.090, y1 - y0 - .33, .040, (x, (y0 + .22 + y1 - .11) / 2, dz), DR, "teak", .006)
with S.part(name="door pane", longest=.6):
    S.box(dw - .17, y1 - y0 - .32, .006, (cx, (y0 + .22 + y1 - .11) / 2, dz), DR, "glass", .001, seg=1)
for sg in (1, -1):      # a brass bar to pull and one to push
    zb = dz + sg * .058
    P.sweep([(cx - dw / 2 + .045, F + .92, dz + sg * .018), (cx - dw / 2 + .045, F + .92, zb), (cx - dw / 2 + .045, F + 1.24, zb), (cx - dw / 2 + .045, F + 1.24, dz + sg * .018)], .0095, DR, "brass", 14)
S.box(.030, .060, .012, (cx - dw / 2 + .045, F + .72, dz + .024), DR, "brass", .003)      # the lock
for y in (F + .30, F + 1.0, F + 1.75):
    S.cyl(.008, .090, (DX1 + .016, y, -.004), "", "brass", "Y", 14)

# ── over the front: the rolled shutter in its box, the signboard's frame, two lamps ──
flat(2 * X - .02, .30, .26, (0, 2.60, .13), "tin_green", name="shutter box", longest=.35)
S.box(2 * X - .20, .215, .014, (0, 2.395, .058), "", "tin_green", .002)      # the slats hook into each other: no light of the room comes through
for i in range(3):
    S.box(2 * X - .20, .047, .014, (0, 2.445 - i * .050, .070 + .003 * (i % 2)), "", "tin_green", .004)
S.box(2 * X - .20, .040, .030, (0, 2.300, .070), "", "tin_green", .006)
for s in (1, -1):
    flat(.050, 2.30, .060, (s * (X - .055), 1.30, .040), "tin_green", name="shutter rail", longest=.4)
SY0, SY1, SZ = 2.50, 3.06, .285
flat(3.40, SY1 - SY0, .030, (0, (SY0 + SY1) / 2, SZ), "sign_back", name="signboard", longest=.4)
for y in (SY0, SY1):
    S.box(3.46, .036, .052, (0, y, SZ + .006), "", "teak_dark", .008)
for s in (1, -1):
    S.box(.036, SY1 - SY0, .052, (s * 1.715, (SY0 + SY1) / 2, SZ + .006), "", "teak_dark", .008)

# ── the long counter: teak foot, glass case with a shelf, four trays that draw out behind ──
KX0, KX1, KZ0, KZ1 = -.640, -.080, -4.05, -1.25      # behind, in front, back, street end
KH = F + .95
kc, kl = (KX0 + KX1) / 2, KZ1 - KZ0
flat(KX1 - KX0 - .06, .08, kl - .06, (kc, F + .04, (KZ0 + KZ1) / 2), "teak_dark", longest=.6)
flat(KX1 - KX0, .36, kl, (kc, F + .26, (KZ0 + KZ1) / 2), "teak", name="counter foot", longest=.45)
for i in range(4):      # raised panels on the customers' side
    z = KZ1 - kl * (i + .5) / 4
    S.box(.014, .250, kl / 4 - .09, (KX1 + .005, F + .26, z), "", "teak_dark", .006)
    S.box(.010, .170, kl / 4 - .17, (KX1 + .013, F + .26, z), "", "teak", .005)
for z in (KZ0 + .012, KZ1 - .012):
    for x in (KX0 + .012, KX1 - .012):
        S.box(.024, .50, .024, (x, F + .69, z), "", "brass", .003)
for x in (KX0 + .010, KX1 - .010):
    for y in (F + .450, KH - .020):
        S.box(.020, .020, kl, (x, y, (KZ0 + KZ1) / 2), "", "brass", .003, seg=1)
for z in (KZ0 + .010, KZ1 - .010):
    for y in (F + .450, KH - .020):
        S.box(KX1 - KX0, .020, .020, (kc, y, z), "", "brass", .003, seg=1)
with S.part(name="counter glass", longest=.8):
    S.box(KX1 - KX0 + .02, .010, kl + .02, (kc, KH - .005, (KZ0 + KZ1) / 2), "", "glass", .002, seg=1)
    S.box(.006, .46, kl - .04, (KX1 - .006, F + .69, (KZ0 + KZ1) / 2), "", "glass", .001, seg=1)
    for z in (KZ0 + .006, KZ1 - .006):
        S.box(KX1 - KX0 - .04, .46, .006, (kc, F + .69, z), "", "glass", .001, seg=1)
    S.box(.250, .008, kl - .05, (KX1 - .155, F + .700, (KZ0 + KZ1) / 2), "", "glass", .001, seg=1)      # the inner shelf
flat(KX1 - KX0 - .03, .012, kl - .03, (kc, F + .446, (KZ0 + KZ1) / 2), "velvet", name="counter velvet", longest=.4)
TW = kl / 4 - .062
for i in range(4):
    z = KZ1 - kl * (i + .5) / 4
    T = S.node(f"counter tray {i + 1}", (kc - .02, F + .488, z))
    with S.part(name=f"counter tray {i + 1}"):
        S.box(.440, .012, TW, (kc - .02, F + .474, z), T, "teak", .003)
    for x in (kc - .02 - .214, kc - .02 + .214):
        S.box(.012, .040, TW, (x, F + .494, z), T, "teak", .003)
    for q in (-1, 1):
        S.box(.440, .040, .012, (kc - .02, F + .494, z + q * (TW / 2 - .006)), T, "teak", .003)
    with S.part(longest=.3):
        S.box(.410, .014, TW - .03, (kc - .02, F + .487, z), T, "velvet", .005)
    P.sweep([(kc - .240, F + .494, z - .045), (kc - .262, F + .494, z - .040), (kc - .262, F + .494, z + .040), (kc - .240, F + .494, z + .045)], .0045, T, "brass", 10)

# ── the wall showcases behind the counter: three bays, each two glass doors over two drawers, a cornice with lamps ──
CX, CD = -X, .34                       # against the left wall
SZ0, BAY = -1.20, 1.00
fx = CX + CD
flat(CD, .10, 3 * BAY, (CX + CD / 2, F + .05, SZ0 - 1.5 * BAY), "teak_dark", longest=.6)
flat(CD, .014, 3 * BAY, (CX + CD / 2, F + .720, SZ0 - 1.5 * BAY), "teak", longest=.5)
flat(CD + .05, .12, 3 * BAY + .05, (CX + CD / 2 + .025, F + 2.18, SZ0 - 1.5 * BAY), "teak", name="showcase cornice", longest=.4)
S.box(CD + .09, .030, 3 * BAY + .09, (CX + CD / 2 + .035, F + 2.255, SZ0 - 1.5 * BAY), "", "teak_dark", .010, seg=2)
with S.part(name="showcase back", longest=.4):
    S.box(.012, 1.42, 3 * BAY - .04, (CX + .010, F + 1.42, SZ0 - 1.5 * BAY), "", "velvet", .002, seg=1)
flat(.014, .62, 3 * BAY - .04, (CX + .012, F + .41, SZ0 - 1.5 * BAY), "teak_dark", longest=.6)
for i in range(4):
    z = SZ0 - i * BAY
    zc = z - .015 if i == 0 else z + .015 if i == 3 else z
    flat(CD, 2.02, .030, (CX + CD / 2, F + 1.11, zc), "teak", name="showcase side", longest=.45)
for b in range(3):
    zm = SZ0 - (b + .5) * BAY
    for y in (F + 1.18, F + 1.64):
        with S.part(name="glass shelf", longest=.6):
            S.box(CD - .06, .008, BAY - .04, (CX + CD / 2 - .015, y, zm), "", "glass", .001, seg=1)
    P.sweep([(fx - .03, F + 2.085, zm - .40), (fx - .03, F + 2.085, zm + .40)], .013, "", "tube", 12)
    # two leaves
    for q, nm in ((1, 2 * b + 1), (-1, 2 * b + 2)):
        lw = (BAY - .030) / 2 - .003
        hz = zm + q * (BAY / 2 - .016)
        mz = hz - q * lw / 2
        L = S.node(f"showcase door {nm}", (fx + .012, F + 1.42, hz))
        with S.part(name=f"showcase door {nm}"):
            S.box(.020, .045, lw, (fx + .012, F + .760, mz), L, "teak", .004)
        S.box(.020, .045, lw, (fx + .012, F + 2.085, mz), L, "teak", .004)
        for e in (hz - q * .0225, hz - q * (lw - .0225)):
            S.box(.020, 1.29, .045, (fx + .012, F + 1.4225, e), L, "teak", .004)
        with S.part(name="showcase pane", longest=.6):
            S.box(.005, 1.30, lw - .08, (fx + .012, F + 1.4225, mz), L, "glass", .001, seg=1)
        S.lathe([(0, 0), (.006, 0), (.005, .010), (.011, .018), (.010, .026), (0, .029)], (fx + .022, F + 1.36, hz - q * (lw - .0225)), L, "brass", "X", 16)
    # two drawers under them, a cupboard front below
    for q, nm in ((1, 2 * b + 1), (-1, 2 * b + 2)):
        zw, zd = (BAY - .030) / 2 - .006, zm + q * (BAY - .030) / 4
        G = S.node(f"drawer {nm}", (fx, F + .600, zd))
        with S.part(name=f"drawer {nm}"):
            S.box(.020, .190, zw, (fx + .010, F + .610, zd), G, "teak", .005)
        S.box(.290, .012, zw - .03, (fx - .145, F + .530, zd), G, "teak", .002, seg=1)
        for e in (1, -1):
            S.box(.290, .110, .010, (fx - .145, F + .580, zd + e * (zw / 2 - .020)), G, "teak", .002, seg=1)
        S.box(.010, .110, zw - .03, (fx - .285, F + .580, zd), G, "teak", .002, seg=1)
        with S.part(longest=.15):
            S.box(.270, .010, zw - .06, (fx - .145, F + .542, zd), G, "velvet", .003, seg=1)
        P.sweep([(fx + .020, F + .612, zd - .040), (fx + .040, F + .610, zd - .036), (fx + .040, F + .610, zd + .036), (fx + .020, F + .612, zd + .040)], .0045, G, "brass", 10)
    S.box(.018, .380, BAY - .036, (fx + .009, F + .305, zm), "", "teak", .005)
    for q in (1, -1):
        S.box(.010, .290, BAY / 2 - .09, (fx + .020, F + .305, zm + q * BAY / 4), "", "teak_dark", .005)

# ── the safe: a steel box in the back corner, thick door, a wheel and a key plate, two shelves ──
AX0, AX1, AZ0, AZ1, AH = .98, 1.70, -D + .04, -D + .66, F + 1.42
with S.part(longest=.25):
    S.box(AX1 - AX0, .06, AZ1 - AZ0, ((AX0 + AX1) / 2, F + .060, (AZ0 + AZ1) / 2), "", "safe", .012)
    S.box(AX1 - AX0, .07, AZ1 - AZ0, ((AX0 + AX1) / 2, AH - .035, (AZ0 + AZ1) / 2), "", "safe", .014)
    S.box(AX1 - AX0, AH - F - .05, .07, ((AX0 + AX1) / 2, (AH + F) / 2, AZ0 + .035), "", "safe", .010)
    for x in (AX0 + .035, AX1 - .035):
        S.box(.07, AH - F - .05, AZ1 - AZ0, (x, (AH + F) / 2, (AZ0 + AZ1) / 2), "", "safe", .012)
for x in (AX0 + .06, AX1 - .06):
    for z in (AZ0 + .06, AZ1 - .06):
        S.cyl(.026, .032, (x, F + .016, z), "", "iron", "Y", 20)
for y in (F + .55, F + .98):
    S.box(AX1 - AX0 - .13, .012, AZ1 - AZ0 - .10, ((AX0 + AX1) / 2, y, (AZ0 + AZ1) / 2 - .02), "", "safe_in", .002, seg=1)
SD = S.node("safe door", (AX1 - .012, F + .75, AZ1 + .062))
sw, sh, sy = AX1 - AX0 - .006, AH - F - .055, (AH + F + .035) / 2
with S.part(name="safe door", longest=.25):
    S.box(sw, sh, .052, ((AX0 + AX1) / 2, sy, AZ1 + .030), SD, "safe", .012)
S.box(sw - .17, sh - .17, .036, ((AX0 + AX1) / 2, sy, AZ1 - .016), SD, "safe_in", .006)
S.box(sw - .12, sh - .12, .008, ((AX0 + AX1) / 2, sy, AZ1 + .058), SD, "safe", .004)      # raised field on the front
for y in (sy - .42, sy, sy + .42):      # the bolts it shoots
    S.cyl(.014, .040, (AX0 + .095, y, AZ1 - .016), SD, "steel", "X", 16)
WH = S.node("safe wheel", ((AX0 + AX1) / 2 - .10, sy, AZ1 + .100), parent=SD)
wx, wy, wz = (AX0 + AX1) / 2 - .10, sy, AZ1 + .100
S.lathe([(0, -.040), (.030, -.040), (.032, -.034), (.014, -.026), (.013, .004), (.020, .010), (.018, .018), (0, .021)], (wx, wy, wz), WH, "brass", "Z", 28)
P.sweep([(wx + .085 * math.cos(2 * math.pi * i / 40), wy + .085 * math.sin(2 * math.pi * i / 40), wz) for i in range(40)], .0085, WH, "brass", 12, closed=True)
for a in (90, 210, 330):
    P.sweep([(wx, wy, wz), (wx + .083 * math.cos(a * RAD), wy + .083 * math.sin(a * RAD), wz)], .0060, WH, "brass", 10)
S.lathe([(0, 0), (.022, 0), (.024, .004), (.018, .009), (0, .010)], (wx + .22, wy + .02, AZ1 + .060), SD, "brass", "Z", 24)      # key plate
S.box(.170, .055, .004, (wx + .10, sy + .36, AZ1 + .063), SD, "brass", .001)      # its plate
S.box(.018, .150, .040, (AX1 + .012, sy + .40, AZ1 + .040), "", "iron", .006)
S.box(.018, .150, .040, (AX1 + .012, sy - .40, AZ1 + .040), "", "iron", .006)

# ── the customers' side: three stools that turn, a mirror, a framed picture, a clock ──
for i, z in enumerate((-1.75, -2.65, -3.55)):
    x = .42
    S.lathe([(0, 0), (.165, 0), (.172, .006), (.160, .016), (.050, .034), (.024, .050), (.022, .400), (.030, .410), (0, .410)], (x, F, z), "", "steel", "Y", 32)
    P.sweep([(x + .125 * math.cos(2 * math.pi * k / 32), F + .170, z + .125 * math.sin(2 * math.pi * k / 32)) for k in range(32)], .0075, "", "steel", 10, closed=True)
    for a in (30, 150, 270):
        P.sweep([(x, F + .170, z), (x + .125 * math.cos(a * RAD), F + .170, z + .125 * math.sin(a * RAD))], .0060, "", "steel", 8)
    ST = S.node(f"stool seat {i + 1}", (x, F + .44, z))
    with S.part(name=f"stool seat {i + 1}", longest=.05):
        S.lathe([(0, .412), (.150, .412), (.176, .424), (.182, .446), (.174, .470), (.140, .484), (.070, .488), (0, .488)], (x, F, z), ST, "vinyl_red", "Y", 40)
    P.sweep([(x + .180 * math.cos(2 * math.pi * k / 40), F + .436, z + .180 * math.sin(2 * math.pi * k / 40)) for k in range(40)], .0052, ST, "brass", 8, closed=True)
    S.lathe([(0, 0), (.011, 0), (.010, .005), (0, .007)], (x, F + .487, z), ST, "brass", "Y", 14)
MZ, MY = -2.55, F + 1.42
with S.part(name="mirror glass", longest=.6):
    S.box(.006, 1.02, .56, (X - .026, MY, MZ), "", "mirror", .001, seg=1)
for y in (MY - .535, MY + .535):
    S.box(.036, .060, .680, (X - .020, y, MZ), "", "teak", .010)
for z in (MZ - .31, MZ + .31):
    S.box(.036, 1.13, .060, (X - .020, MY, z), "", "teak", .010)
for (z, y, w, h) in ((-3.65, F + 1.72, .42, .54), (-1.35, F + 1.72, .36, .50)):      # picture and calendar: painted in the module, framed here
    S.box(.012, h, w, (X - .010, y, z), "", "teak_dark", .002, seg=1)
    if w > .40:
        for q in (1, -1):
            S.box(.024, .026, w + .02, (X - .014, y + q * h / 2, z), "", "brass", .005)
            S.box(.024, h, .026, (X - .014, y, z + q * w / 2), "", "brass", .005)
for (x, y, w, h) in ((-.62, F + 1.78, .98, .66), (1.34, F + 1.98, .46, .56)):      # the rate board and the founder's picture on the back wall: painted in the module, framed here
    S.box(w, h, .014, (x, y, -D + .012), "", "teak_dark", .002, seg=1)
    for q in (1, -1):
        S.box(w + .05, .040, .030, (x, y + q * h / 2, -D + .018), "", "teak", .008)
        S.box(.040, h, .030, (x + q * w / 2, y, -D + .018), "", "teak", .008)
S.box(.60, .030, .16, (1.34, F + 1.62, -D + .085), "", "teak", .006)      # a shelf under it with a brass lamp
S.lathe([(0, 0), (.036, 0), (.038, .005), (.016, .014), (.008, .030), (.008, .070), (.020, .080), (.040, .090), (.044, .100), (.036, .096), (0, .090)], (1.34, F + 1.635, -D + .085), "", "brass", "Y", 28)
S.lathe([(0, 0), (.150, 0), (.156, .010), (.150, .036), (.138, .040), (.134, .024), (0, .024)], (.35, F + 2.15, -D + .001), "", "teak", "Z", 48)      # a wall clock over the safe's side

# ── light and air: two tube lights, a ceiling fan ──
for z in (-1.35, -4.05):
    flat(1.24, .040, .070, (.25, C - .024, z), "enamel", longest=.4)
    P.sweep([(-.32, C - .062, z), (.82, C - .062, z)], .0160, "", "tube", 14)
    for x in (-.34, .84):
        S.box(.030, .052, .046, (x, C - .060, z), "", "enamel", .006)
fcx, fcz, fy = .30, -2.70, C - .42
S.cyl(.055, .050, (fcx, C - .025, fcz), "", "enamel", "Y", 24)
S.cyl(.011, .300, (fcx, C - .190, fcz), "", "enamel", "Y", 14)
FN = S.node("ceiling fan", (fcx, fy, fcz))
S.lathe([(0, -.060), (.050, -.058), (.100, -.030), (.108, .004), (.090, .036), (.040, .052), (0, .054)], (fcx, fy, fcz), FN, "enamel", "Y", 36)
for a in (0, 90, 180, 270):
    c, s = math.cos(a * RAD), math.sin(a * RAD)
    S.box(.120, .008, .040, (fcx + .150 * c, fy - .008, fcz - .150 * s), FN, "steel", .002, rot=[("Y", a)])
    with S.part(name="fan blade", longest=.15):
        S.box(.420, .006, .120, (fcx + .400 * c, fy - .004, fcz - .400 * s), FN, "enamel", .002, rot=[("Y", a), ("X", 9)], seg=1)

# ── on the counter: the gold balance on its box, a bill book, a bell ──
BZ, by = -1.62, KH
with S.part(name="balance box"):
    S.box(.220, .070, .340, (kc, by + .035, BZ), "", "teak", .006)
S.box(.196, .030, .012, (kc, by + .036, BZ + .172), "", "teak_dark", .003)
P.sweep([(kc, by + .070, BZ), (kc, by + .160, BZ), (kc, by + .316, BZ)], [.0100, .0070, .0055], "", "brass", 16)
S.lathe([(0, 0), (.036, 0), (.038, .004), (.018, .012), (.011, .022), (0, .022)], (kc, by + .070, BZ), "", "brass", "Y", 28)
BM = S.node("balance beam", (kc, by + .325, BZ))
P.sweep([(kc, by + .325, BZ - .125), (kc, by + .332, BZ - .060), (kc, by + .336, BZ), (kc, by + .332, BZ + .060), (kc, by + .325, BZ + .125)], [.0028, .0040, .0052, .0040, .0028], BM, "brass", 12)
P.sweep([(kc, by + .334, BZ), (kc, by + .358, BZ)], .0014, BM, "steel", 8)      # the pointer
for q, nm in ((1, 1), (-1, 2)):
    PN = S.node(f"balance pan {nm}", (kc, by + .325, BZ + q * .125))
    for a in (90, 210, 330):
        P.sweep([(kc, by + .325, BZ + q * .125), (kc + .046 * math.cos(a * RAD), by + .150, BZ + q * .125 + .046 * math.sin(a * RAD))], .0007, PN, "brass", 6)
    P.shell([[(kc + r * math.cos(2 * math.pi * j / 32), by + y, BZ + q * .125 + r * math.sin(2 * math.pi * j / 32)) for j in range(32)] for r, y in ((.001, .1385), (.030, .1395), (.046, .1490), (.048, .1505), (.049, .1500), (.047, .1480), (.031, .1383), (.001, .1373))], PN, "brass")
S.box(.150, .012, .210, (kc - .02, by + .006, -2.62), "", "red_cloth", .004)      # the bill book
S.box(.142, .006, .202, (kc - .02, by + .014, -2.62), "", "paper", .002)
S.lathe([(0, 0), (.036, 0), (.038, .004), (.030, .010), (0, .012)], (kc + .16, by, -3.90), "", "teak_dark", "Y", 24)
S.lathe([(0, .044), (.010, .043), (.024, .034), (.030, .018), (.032, .012), (.029, .012), (.022, .030), (0, .040)], (kc + .16, by, -3.90), "", "brass", "Y", 28)

# ── display busts for the window and the showcases: a neck and shoulders in velvet ──
def bust(at, k, turn, node=""):
    w = [("Y", turn)]
    with S.part(name="display bust", longest=.05):
        key = [(.060, 0, .050), (.065, .008, .053), (.060, .018, .049), (.046, .030, .040), (.060, .044, .042), (.084, .062, .043), (.096, .082, .038), (.088, .102, .032), (.062, .118, .028), (.038, .130, .027), (.029, .146, .026), (.028, .164, .026), (.029, .180, .026), (.024, .187, .021), (.010, .190, .009)]
        rows = []      # a smooth curve through the key rings
        for m in range(len(key) - 1):
            p0, p1, p2, p3 = key[max(0, m - 1)], key[m], key[m + 1], key[min(len(key) - 1, m + 2)]
            for q in ((0, .5) if m < len(key) - 2 else (0, .5, 1)):
                rows.append(tuple(.5 * (2 * b + (c_ - a) * q + (2 * a - 5 * b + 4 * c_ - d) * q * q + (3 * b - a - 3 * c_ + d) * q ** 3) for a, b, c_, d in zip(p0, p1, p2, p3)))
        c, s = math.cos(turn * RAD), math.sin(turn * RAD)
        P.shell([[(at[0] + k * (rx * math.cos(2 * math.pi * i / 26) * c + rz * math.sin(2 * math.pi * i / 26) * s), at[1] + k * y, at[2] + k * (-rx * math.cos(2 * math.pi * i / 26) * s + rz * math.sin(2 * math.pi * i / 26) * c)) for i in range(26)] for rx, y, rz in rows], node, "velvet_cream")


for i, x in enumerate((-1.42, -1.00, -.58, -.16, .24)):
    bust((x, WY0 + STEPS[2][1], STEPS[2][0]), 1.15 if i % 2 else 1.3, 0)
for b in range(3):
    zm = SZ0 - (b + .5) * BAY
    for q in (-1, 0, 1):
        bust((CX + .17, F + 1.184, zm + q * .28), 1.25, 90)
        if q:
            bust((CX + .17, F + 1.644, zm + q * .24), 1.1, 90)
S.write(OUT / "jeweller_shop_mesh.js", longest=.34, reach=.14)
