"""pier_booth.py: the ticket booth on the pier, 2.44 m square under a shingled pyramid roof: ticket window (its lower sash slides up), door at the back, counter with a cash drawer, three ticket rolls that turn, stool, price board, light.
Every wall is made lying before the maker (its outside to +Z) and then set round the room. Read by pier.py."""
import math

from mathutils import Matrix, Vector

import shapes as S
import ward_parts as P
from hb_parts import text
from pier_kit import DK, R, bar, grain, named, place, rect, screw, turn
from pier_kit import put as _put

CX, CZ, H, T, F, HT = -1.55, 1.00, 1.22, .10, DK + .10, 2.35      # middle, half side, thickness of a wall, floor, height of the room


B = S.node("ticket booth", (0, 0, 0))           # all of it hangs on this one: a section without a booth leaves it out


def put(name, make, at, rot=(), **o):
    return _put(name, make, at, rot, B, **o)


def side(make, deg):
    """make() builds a wall with its outside at z = 0, y = 0 the floor; then it goes to its place"""
    n = len(S.PARTS)
    make()
    m = Matrix.Translation(Vector((CX, F, CZ))) @ turn([("Y", deg)]) @ Matrix.Translation(Vector((0, 0, H)))
    for q in S.PARTS[n:]:
        q[0].data.transform(m)


def frame(w0, w1, h0, h1, d0, d1, t, mat, name, node="ticket booth", sill=True):
    """a flat frame of four boards round an opening: w, h the opening, t the boards' width, from depth d0 to d1"""
    d, z = d1 - d0, (d0 + d1) / 2
    for x in (w0 - t / 2, w1 + t / 2):
        bar(t, h1 - h0 + 2 * t if sill else h1 - h0 + t, d, (x, (h0 + h1 + (0 if sill else t)) / 2, z), node, mat, name, .003)
    for y in (h1 + t / 2, *((h0 - t / 2, ) if sill else ())):
        bar(w1 - w0, t, d, ((w0 + w1) / 2, y, z), node, mat, name, .003)


def sash(node, w, h, at, mat="sash", name="sash", cross=False, st=.042):
    """a glazed frame round its middle `at`"""
    x, y, z = at
    for s in (-1, 1):
        bar(st, h, .030, (x + s * (w - st) / 2, y, z), node, mat, name, .003)
        bar(w - 2 * st, st, .030, (x, y + s * (h - st) / 2, z), node, mat, name, .003)
    if cross:
        bar(.018, h - 2 * st, .024, (x, y, z), node, mat, name, .002)
        bar(w - 2 * st, .018, .024, (x, y, z), node, mat, name, .002)
    with named(name + " pane"):
        S.box(w - 2 * st + .010, h - 2 * st + .010, .003, (x, y, z), node, "glass", 0, None, 1)


def wall(holes, skirt=True):
    """inner boards, sheathing, clapboards split round the holes, corner boards"""
    with S.part(name="booth wall", longest=.8):
        S.plate(rect(-H + T - .018, H - T + .018, -.02, HT + .03), [rect(*q) for q in holes], .018, (0, 0, -T), B, "match", .001, None, "box", 1)
    with S.part(name="booth sheathing", longest=2):
        S.plate(rect(-H + .012, H - .012, -.10, HT + .06), [rect(*q) for q in holes], .018, (0, 0, -.030), B, "clap", .001, None, "box", 1)
    y, e = -.045, .112
    while y < HT + .02:
        cut = [(q[0] - .06, q[1] + .06) for q in holes if y + .062 > q[2] - .06 and y - .062 < q[3] + .06]
        x = -H + .055
        for a, b in [*sorted(cut), (H - .055, 9)]:
            if a - x > .02:
                bar(a - x, .126, .015, ((a + x) / 2, y, -.003), B, "clap", "clapboard", 0, [("X", -6.0)], longest=.8)
            x = b
        y += e
    for s in (-1, 1):
        bar(.075, HT + .15, .022, (s * (H - .0375 + .012), HT / 2 - .025, .006), B, "trim", "corner board", .004, longest=1.3)
    for q in holes:
        frame(*q, -T - .004, .004, .020, "trim", "booth jamb", sill=q[2] > .1)
        frame(q[0] - .012, q[1] + .012, q[2], q[3] + .012, .004, .024, .066, "trim", "booth casing", sill=q[2] > .1)
        frame(*q, -T - .014, -T, .060, "trim_in", "inner casing", sill=q[2] > .1)


# ── the four walls ──
TW = (-.36, .36, .99, 2.05)                     # ticket window
SW = (-.32, .32, 1.10, 1.92)                    # side lights
DW = (-.97, -.19, .0, 1.99)                     # door


def front():
    wall([TW])
    sash(B, TW[1] - TW[0], .555, (0, TW[3] - .2775, -.036), name="upper sash")
    for s in (-1, 1):                           # the beads the lower sash slides in
        bar(.012, TW[3] - TW[2], .012, (s * (TW[1] - .006), (TW[2] + TW[3]) / 2, -.0925), B, "trim_in", "sash bead", .002)
    # shelf outside, its middle worn hollow by hands and coins
    def top(u, v):
        x, z = -.52 + 1.04 * u, .285 * v
        return Vector((x, TW[2] - .004 - .0065 * math.exp(-(x / .20) ** 2 - ((z - .13) / .085) ** 2), z + .000))
    P.surface(lambda u, v: top(u, 1 - v), 20, 7, .036, B, "shelf", lambda u, v: (v * .285, u * 1.04), "ticket shelf")
    for x in (-.40, .40):
        with named("shelf bracket"):
            S.box(.024, .24, .024, (x, TW[2] - .175, .030), B, "trim", .003, None, 1, grain())
            S.box(.024, .024, .22, (x, TW[2] - .054, .115), B, "trim", .003, None, 1, grain())
            S.box(.022, .27, .022, (x, TW[2] - .155, .115), B, "trim", .003, [("X", 45)], 1, grain())
    # price board
    bar(.60, .92, .018, (-.80, 1.52, .025), B, "trim", "price board", .004, longest=.5)
    with named("price sheet"):
        S.box(.52, .84, .004, (-.80, 1.52, .0365), B, "prices", .0008, None, 1, ("plane", 0, CX - 1.06, CX - .54, 1, F + 1.10, F + 1.94))
    for x in (-1.075, -.525):
        for y in (1.09, 1.95):
            screw((x, y, .034), .006, B, "rust", "Z", R.uniform(0, 90))
    bar(.46, .34, .016, (.80, 1.66, .024), B, "trim", "hours board", .004)
    with named("hours sheet"):
        S.box(.40, .28, .004, (.80, 1.66, .0335), B, "hours", .0008, None, 1, ("plane", 0, CX + .60, CX + 1.0, 1, F + 1.52, F + 1.80))


def light(first):
    def f():
        wall([SW])
        sash(B, SW[1] - SW[0], SW[3] - SW[2], (0, (SW[2] + SW[3]) / 2, -.045), name="side window", cross=True)
        bar(.80, .030, .075, (0, SW[2] - .035, .040), B, "trim", "window sill", .005, [("X", 6)], longest=.5)
        bar(.76, .022, .080, (0, SW[2] - .011, -T - .030), B, "trim_in", "window board", .004, longest=.5)
    return f


def back():
    wall([DW])
    bar(DW[1] - DW[0] + .04, .030, .15, ((DW[0] + DW[1]) / 2, -.010, -.035), B, "sill", "door sill", .005, longest=.4)
    for y in (.22, 1.72):
        with named("hinge leaf"):
            S.box(.034, .090, .004, (DW[1] + .010, y, .006 + .001), B, "rust", .001, None, 1)


side(front, 0)
side(light(1), 90)
side(back, 180)
side(light(0), -90)

# ── the door: hangs on the pins at its left edge seen from the deck, swings out ──
DX0, DX1, DZ = CX + .19, CX + .97, CZ - H        # world: hinge edge, lock edge, outer face of the wall
PIN = (DX0 + .004, F, DZ - .014)
d = S.node("booth door", PIN, B, alone=True)
w, h, zc = DX1 - DX0 - .010, DW[3] - .012, DZ + .012
xm = (DX0 + DX1) / 2
for x in (DX0 + .005 + .05, DX1 - .005 - .05):
    bar(.10, h, .036, (x, F + .008 + h / 2, zc), d, "door", "door stile", .004, longest=.6)
for y, t in ((.10, .20), (.90, .16), (h - .06, .12)):
    bar(w - .20, t, .036, (xm, F + .008 + y, zc), d, "door", "door rail", .004, longest=.4)
bar(.08, h - .20, .034, (xm, F + .10 + h / 2 - .06, zc), d, "door", "door muntin", .004, longest=.6)
for x in (xm - .1675, xm + .1675):
    for y0, y1 in ((.20, .82), (.98, h - .12)):
        with named("door panel board"):
            S.box((w - .28) / 2 + .02, y1 - y0 + .02, .016, (x, F + .008 + (y0 + y1) / 2, zc), d, "door", .003, None, 1, grain())
for y in (.22, 1.72):
    with named("door hinge"):
        S.cyl(.007, .092, (PIN[0], F + y, PIN[2]), d, "rust", "Y", 12, .001)
        S.box(.050, .088, .004, (PIN[0] + .028, F + y, DZ - .008), d, "rust", .001, None, 1)
        for q in (-.028, .028):
            screw((PIN[0] + .040, F + y + q, DZ - .010), .005, d, "rust", "-Z", R.uniform(0, 90))
KX, KY = DX1 - .055, F + .96
with named("door lock"):
    S.box(.085, .125, .020, (KX - .004, KY - .02, zc + .018 + .010), d, "iron", .003, None, 1)
    for s in (-1, 1):
        z0 = zc + (.038 if s > 0 else -.018)
        S.cyl(.022, .005, (KX, KY, z0 + s * .0025), d, "brass", "Z", 20, .001)
        S.cyl(.008, .034, (KX, KY, z0 + s * .020), d, "brass", "Z", 12, .001)
        S.lathe([(0, -.014), (.017, -.013), (.026, -.004), (.026, .005), (.018, .013), (0, .014)], (KX, KY, z0 + s * .046), d, "knob", "Z", 22)
with named("strike"):
    S.box(.014, .10, .018, (DX1 + .013, KY - .02, zc + .030), B, "iron", .002, None, 1)

# ── the lower sash of the ticket window ──
tw = S.node("ticket window", (CX, F + TW[2], CZ + H - .070), B, alone=True)
sash(tw, TW[1] - TW[0] - .008, .545, (CX, F + TW[2] + .2745, CZ + H - .070), name="lower sash")
with named("sash lift"):
    for x in (-.14, .14):
        S.box(.060, .020, .004, (CX + x, F + TW[2] + .022, CZ + H - .087), tw, "brass", .001, None, 1)
        S.box(.052, .005, .016, (CX + x, F + TW[2] + .014, CZ + H - .094), tw, "brass", .001, None, 1)

# ── floor, base, ceiling ──
for i in range(15):
    bar(2 * H - .06, .024, .1585, (CX, F - .012, CZ - H + .05 + .0795 + i * .1655 * .94), B, "floor", "booth floor", .003, longest=.6)
for s in (-1, 1):
    bar(2 * H - .02, .090, .06, (CX, DK + .045, CZ + s * (H - .06)), B, "sill", "booth sill", .006, longest=.6)
    bar(.06, .090, 2 * H - .14, (CX + s * (H - .06), DK + .045, CZ), B, "sill", "booth sill", .006, longest=.6)
for i in range(16):
    bar(2 * H - .16, .014, .1450, (CX, F + HT + .007, CZ - H + .115 + i * .1465 * .985), B, "match", "booth ceiling", .003, longest=.8)
for a in range(4):                              # cove
    m = turn([("Y", 90 * a)])
    q = m @ Vector((0, 0, H - T - .012))
    bar(2 * (H - T), .040, .024, (CX + q.x, F + HT - .020, CZ + q.z), B, "trim_in", "ceiling cove", .008, [("Y", 90 * a)], longest=.8)
    bar(2 * (H - T) if a != 2 else 0.80, .11, .016, (CX + q.x + (0 if a != 2 else -.72), F + .055, CZ + q.z + (0 if a % 2 else .004 * (1 if a == 0 else -1))), B, "trim_in", "skirting", .004, [("Y", 90 * a)], longest=.8)

# ── the roof ──
E, YE, RISE = 1.50, F + HT + .085, .98
SL = math.hypot(E, RISE)
A = -math.degrees(math.atan2(E, RISE))
with S.part(name="roof soffit", longest=.5):
    S.plate(rect(-E + .02, E - .02, -E + .02, E - .02), [rect(-H + .10, H - .10, -H + .10, H - .10)], .016, (CX, YE - .020, CZ), B, "trim", .001, [("X", 90)], "box", 1)
n = S.node("copy shingle", (0, 0, 0), B, alone=True)
with named("roof shingle"):
    S.box(.118, .215, .009, (0, .05, 0), n, "shingle", .0015, None, 1, ("grain", 0, 0, 1))
for a in range(4):
    base = [("Y", 90 * a), ("X", A)]
    m = turn(base)
    o = Vector((CX, YE, CZ)) + turn([("Y", 90 * a)]) @ Vector((0, 0, E))
    with S.part(name="roof boards", longest=.6):
        S.plate([(-E, 0), (E, 0), (0, SL)], [], .016, o, B, "sill", .001, base, "box", 1)
    row, s = 0, -.018
    while s < SL - .08:
        hw = E * (1 - max(0, s) / SL) - .012
        x = -hw + (.03 if row % 2 else -.03)
        while x < hw - .015:
            w = min(R.uniform(.085, .150), hw - x)
            if hw - x - w < .05:
                w = hw - x
            c = o + m @ Vector((x + w / 2, s + .058, .016 + .010))
            if x + w / 2 > -hw:
                place("shingle", c, [*base, ("X", 2.6)], ((w - .004) / .118, 1, 1), R.uniform(.62, 1.15))
            x += w
        s += .135
        row += 1
    dx = E * math.sqrt(2)
    hl = math.hypot(dx, RISE)
    mid = Vector((CX, YE + RISE / 2, CZ)) + turn([("Y", 45 + 90 * a)]) @ Vector((0, 0, dx / 2))
    up = turn([("Y", 45 + 90 * a), ("X", -math.degrees(math.atan2(dx, RISE)))])
    for sg in (-1, 1):
        q = mid + up @ Vector((sg * .034, 0, .034))
        bar(.085, hl - .02, .014, q, B, "trim", "hip board", .003, [("Y", 45 + 90 * a), ("X", -math.degrees(math.atan2(dx, RISE))), ("Y", sg * 20)], longest=.7)
    # eaves board with a scalloped edge
    k, pts = 12, [(-E - .010, .035), (-E - .010, -.055)]
    st = 2 * (E + .010) / k
    for i in range(k):
        for j in range(1, 7):
            t = math.pi * j / 6
            pts.append((-E - .010 + st * (i + .5 - .5 * math.cos(t)), -.055 - .048 * math.sin(t)))
    pts.append((E + .010, .035))
    with S.part(name="scalloped eaves", longest=1.6):
        S.plate(pts[::-1], [], .014, Vector((CX, YE, CZ)) + turn([("Y", 90 * a)]) @ Vector((0, 0, E - .004)), B, "trim_red", 0, [("Y", 90 * a)], "box", 1)
# the sign stands on the front eave, held by two posts and two stays
ZS, YS = CZ + E - .13, YE + .10
arch = [(-.95, 0), (.95, 0), (.95, .30), (.80, .30), *[(.80 * math.cos(q), .30 + .10 * math.sin(q)) for q in [math.pi * i / 16 for i in range(1, 16)]], (-.80, .30), (-.95, .30)]
with named("sign board", .5):
    S.plate(arch, [], .026, (CX, YS, ZS), B, "trim", .004, None, "box", 1)
    S.plate([(x * .965, .018 + y * .92) for x, y in arch], [], .006, (CX, YS, ZS + .026), B, "sign", .001, None, "box", 1)
with named("sign letters"):
    text("TICKETS", .270, (CX, YS + .185, ZS + .032), B, "gilt", .014, fat=.02, space=1.22)
for s in (-1, 1):
    bar(.045, .42, .035, (CX + s * .70, YS + .085, ZS - .019), B, "trim", "sign post", .004)
    with named("sign stay"):
        P.sweep([(CX + s * .70, YS + .26, ZS - .030), (CX + s * .70, YS + .255, ZS - .46)], .006, B, "iron", 8)
with named("roof finial"):
    S.lathe([(0, -.10), (.075, -.10), (.075, -.02), (.05, .0), (.035, .05), (.055, .07), (.028, .09), (.02, .13), (.062, .18), (.072, .215), (.062, .25), (.018, .29), (.010, .40), (0, .46)], (CX, YE + RISE + .045, CZ), B, "trim_red", "Y", 24, .002)

# ══ inside ══
YC, Z0, Z1 = F + .935, CZ + H - T - .50, CZ + H - T
X0, X1 = CX - H + T, CX + H - T
bar(X1 - X0, .034, Z1 - Z0 + .02, (CX, YC - .017, (Z0 + Z1) / 2 - .01), B, "counter", "ticket counter", .006, longest=.4)
DC, DW2 = CX + .02, .46                          # the drawer: middle, width
for x in (X0 + .012, DC - DW2 / 2 - .030, DC + DW2 / 2 + .030, X1 - .012):
    bar(.022, YC - .034 - F, .44, (x, F + (YC - .034 - F) / 2, Z1 - .23), B, "trim_in", "counter side", .003, longest=.5)
for a, b in ((X0 + .023, DC - DW2 / 2 - .041), (DC + DW2 / 2 + .041, X1 - .023)):
    bar(b - a, .10, .020, ((a + b) / 2, YC - .084, Z0 + .055), B, "trim_in", "counter apron", .003, longest=.6)
    bar(b - a, .020, .42, ((a + b) / 2, F + .40, Z1 - .22), B, "match", "counter shelf", .003, longest=.6)
bar(DW2 + .04, .014, .42, (DC, YC - .034 - .142, Z1 - .23), B, "match", "drawer rail", .003, longest=.5)

# cash drawer
dr = S.node("cash drawer", (DC, YC - .10, Z0 + .06), B, alone=True)
yb, zf, dl = YC - .034 - .130, Z0 + .046, .40
bar(DW2 - .006, .122, .020, (DC, YC - .034 - .066, zf), dr, "counter", "drawer front", .004, longest=.4)
for s in (-1, 1):
    bar(.012, .085, dl, (DC + s * (DW2 / 2 - .012), yb + .046, zf + .010 + dl / 2), dr, "match", "drawer side", .002, longest=.5)
bar(DW2 - .03, .085, .012, (DC, yb + .046, zf + dl), dr, "match", "drawer back", .002, longest=.5)
bar(DW2 - .03, .008, dl, (DC, yb + .008, zf + .010 + dl / 2), dr, "match", "drawer bottom", .001, longest=.5)
bar(DW2 - .04, .050, .008, (DC, yb + .036, zf + .21), dr, "match", "till bar", .001)
for x in (-.105, 0, .105):
    bar(.008, .050, .19, (DC + x, yb + .036, zf + .305), dr, "match", "till bar", .001)
with named("drawer pull"):
    P.sweep(P.path([(DC - .045, YC - .100, zf - .009), (DC - .045, YC - .100, zf - .032), (DC + .045, YC - .100, zf - .032), (DC + .045, YC - .100, zf - .009)], .012, 4), .0045, dr, "brass", 8)
    S.cyl(.009, .003, (DC, YC - .062, zf - .011), dr, "brass", "Z", 16, .0006)
for i in range(4):                               # coin bowls, turned of wood, with coins
    x, z = DC - .1575 + .105 * i, zf + .105
    with named("coin bowl"):
        S.lathe([(0, .0), (.040, .0), (.046, .030), (.043, .032), (.037, .010), (0, .007)], (x, yb + .012, z), dr, "bowl", "Y", 22, .0008)
    c = S.node(f"coins {i + 1}", (x, yb + .020, z), parent=dr, alone=True)
    with named("coins"):
        for j in range(11):
            a, r = R.uniform(0, 6.28), R.uniform(0, .022)
            S.cyl(.0106 if i > 1 else .0090, .0018, (x + r * math.cos(a), yb + .0205 + .0017 * j, z + r * math.sin(a)), c, "coin" if i > 1 else "cent", "Y", 11, 0, rot=[("X", R.uniform(-9, 9)), ("Z", R.uniform(-9, 9))])
for i, k in ((0, 5), (1, 3), (3, 2)):            # bank notes, plain sheets
    c = S.node(f"notes {i + 1}", (DC - .1575 + .105 * i, yb + .012, zf + .305), parent=dr, alone=True)
    with named("bank notes"):
        for j in range(k):
            S.box(.076, .0012, .172, (DC - .1575 + .105 * i + R.uniform(-.003, .003), yb + .013 + j * .0016, zf + .305 + R.uniform(-.003, .003)), c, "note", 0, [("Y", R.uniform(-2, 2))], 1)

# the ticket holder: a wooden box open on top, a rod through three rolls, a brass lip in front of each
TX, TZ, RR = CX + .66, Z1 - .235, .062
hd = S.node("ticket holder", (TX, YC, TZ), B, alone=True)
for x in (-.103, -.0345, .0345, .103):
    with named("ticket holder"):
        S.plate([(-.075, 0), (.075, 0), (.075, .06), (.045, .098), (-.045, .098), (-.075, .06)], [], .006, (TX + x - .003, YC + .001, TZ), hd, "box", .001, [("Y", 90)], "box", 1)
with named("ticket holder"):
    S.box(.212, .010, .15, (TX, YC + .006, TZ), hd, "box", .002, None, 1, grain())
    S.box(.200, .045, .006, (TX, YC + .033, TZ + .070), hd, "box", .001, None, 1, grain())
    S.box(.200, .020, .006, (TX, YC + .021, TZ - .070), hd, "box", .001, None, 1, grain())
    S.cyl(.0045, .226, (TX, YC + .080, TZ), hd, "brass", "X", 12, .001)
    for s in (-1, 1):
        S.cyl(.009, .006, (TX + s * .113, YC + .080, TZ), hd, "brass", "X", 14, .001)
    for x in (-.069, 0, .069):
        S.box(.050, .003, .020, (TX + x, YC + .0335, TZ - .078), hd, "brass", .0008, None, 1)
for i, (x, mat) in enumerate(((-.069, "ticket_red"), (0, "ticket_blue"), (.069, "ticket_buff"))):
    r = RR - .006 * i
    k = S.node(f"ticket roll {i + 1}", (TX + x, YC + .080, TZ), B, alone=True)
    with named(f"ticket roll {i + 1}"):
        P.ring([(.012, -.0235), (r, -.0235), (r, .0235), (.012, .0235)], (TX + x, YC + .080, TZ), k, mat, "X", 40)
        for q in (.4, .62, .82):                 # the turns of the paper show at its ends
            P.ring([(r * q, -.0240), (r * q + .0012, -.0240), (r * q + .0012, .0240), (r * q, .0240)], (TX + x, YC + .080, TZ), k, "paper_edge", "X", 32)
        P.ring([(.0055, -.0236), (.012, -.0236), (.012, .0236), (.0055, .0236)], (TX + x, YC + .080, TZ), k, "kraft", "X", 18)
    t = S.node(f"ticket strip {i + 1}", (TX + x, YC + .036, TZ - .078), B, alone=True)
    y0, z0 = YC + .080 - r * .55, TZ - r * .84

    def strip(u, v, x=x, y0=y0, z0=z0, i=i):
        # off the roll, over the brass lip, down on the counter toward the seller
        q = [(z0, y0), (TZ - .078, YC + .0368), (TZ - .100, YC + .030), (TZ - .128, YC + .006), (TZ - .160 - .012 * i, YC + .0035)]
        f = v * (len(q) - 1)
        j = min(len(q) - 2, int(f))
        g = f - j
        a, b = q[j], q[j + 1]
        return Vector((TX + x + (u - .5) * .045, a[1] + (b[1] - a[1]) * g, a[0] + (b[0] - a[0]) * g))
    P.surface(lambda u, v: strip(u, v), 1, 12, .0006, t, mat, lambda u, v: (u * .045, v * .16), f"ticket strip {i + 1}")


# ── loose things ──
def ledger(n):
    with named("ledger"):
        S.box(.215, .004, .300, (0, .002, 0), n, "book", .001, None, 1)
        S.box(.206, .020, .290, (.003, .014, 0), n, "page", .001, None, 1)
        S.box(.215, .004, .300, (0, .026, 0), n, "book", .001, None, 1)
        S.box(.006, .026, .300, (-.107, .014, 0), n, "book", .002, None, 1)
        for z in (-.09, .09):
            S.box(.009, .029, .012, (-.107, .014, z), n, "book_dark", .002, None, 1)


def pencil(n):
    with named("pencil"):
        S.cyl(.0036, .150, (0, .0036, 0), n, "pencil", "X", 6, .0002)
        S.cyl(.0034, .020, (.085, .0036, 0), n, "bowl", "X", 10, 0, .0010)


def spike(n):
    with named("spike file"):
        S.lathe([(0, 0), (.045, 0), (.047, .004), (.036, .010), (.008, .013), (0, .013)], (0, 0, 0), n, "iron", "Y", 24, .001)
        S.cyl(.0016, .130, (0, .076, 0), n, "steel", "Y", 8, .0003, .0006)
    for i in range(6):
        with named("spiked slips"):
            S.box(.070, .0010, .105, (R.uniform(-.006, .006), .020 + i * .0065, R.uniform(-.006, .006)), n, "page", 0, [("Y", R.uniform(-25, 25)), ("X", R.uniform(-3, 3))], 1)


def bag(n):
    """a canvas money bag, tied at the neck"""
    prof = [(0, 0), (.055, 0), (.074, .012), (.083, .045), (.074, .085), (.046, .118), (.022, .134), (.020, .144), (.034, .166), (.040, .176), (.036, .177), (.014, .150), (0, .148)]
    P.surface(lambda u, v: (lambda r, y, a: Vector((r * (1 + .06 * math.sin(a * 5 + y * 40) * min(1, y * 14)) * math.cos(a), y, r * (1 + .07 * math.sin(a * 4 + 1 + y * 30) * min(1, y * 14)) * .86 * math.sin(a))))(*(lambda f, j: [prof[j][k] + (prof[j + 1][k] - prof[j][k]) * (f - j) for k in (0, 1)])(v * 12, min(11, int(v * 12))), -2 * math.pi * u), 26, 24, .0022, n, "canvas", lambda u, v: (u * .5, v * .3), "money bag")
    with named("money bag"):
        P.ring([(.0195, .136), (.0240, .1385), (.0195, .141)], (0, 0, 0), n, "string", "Y", 20)


def mug(n):
    with named("enamel mug"):
        S.lathe([(0, 0), (.036, 0), (.040, .004), (.040, .082), (.042, .084), (.038, .084), (.036, .008), (0, .006)], (0, 0, 0), n, "enamel", "Y", 28, .0008)
        P.sweep(P.path([(.038, .068, 0), (.070, .066, 0), (.066, .026, 0), (.038, .020, 0)], .016, 5), .0040, n, "enamel", 8)
        S.cyl(.0355, .002, (0, .060, 0), n, "coffee", "Y", 24, 0)


def stool(n):
    with named("stool"):
        S.lathe([(0, .660), (.168, .660), (.175, .668), (.175, .684), (.166, .692), (.10, .688), (0, .686)], (0, 0, 0), n, "stool", "Y", 32, .002)
        for a in range(4):
            q, c = math.radians(45 + 90 * a), .125
            P.sweep([(c * math.cos(q), .664, c * math.sin(q)), (.185 * math.cos(q), .0, .185 * math.sin(q))], .0155, n, "stool", 10)
        for y, k in ((.22, 0), (.30, 1)):
            r = .125 + .060 * (1 - y / .664)
            for s in (0, 2):
                a, b = (math.radians(45 + 90 * (k + s + j)) for j in (0, 1))
                P.sweep([(r * math.cos(a), y, r * math.sin(a)), (r * math.cos(b), y, r * math.sin(b))], .0095, n, "stool", 8)


def boater(n):
    """a straw hat on its peg, its crown to the room"""
    with named("straw hat"):
        S.lathe([(0, .092), (.070, .092), (.078, .086), (.080, .004), (.142, .002), (.144, .005), (.142, .008), (.084, .010), (.083, .090), (.073, .098), (0, .098)], (0, 0, 0), n, "straw", "Z", 40, .001)
        P.ring([(.0815, .012), (.0850, .012), (.0850, .046), (.0815, .046)], (0, 0, 0), n, "ribbon", "Z", 36)


def bucket(n):
    with named("fire bucket"):
        S.lathe([(0, .0), (.088, .0), (.092, .010), (.134, .262), (.140, .266), (.136, .272), (.129, .266), (.087, .016), (0, .014)], (0, 0, 0), n, "red", "Y", 32, .001)
        for s in (-1, 1):
            S.box(.004, .040, .030, (s * .135, .245, 0), n, "iron", .001, None, 1)
        P.sweep([(.138 * math.cos(a), .250 - .10 * math.sin(a) * 0 + .012 * math.sin(a), .150 * math.sin(a)) for a in [math.pi * i / 16 for i in range(17)]], .0035, n, "iron", 8)
    with named("bucket sand"):
        S.lathe([(0, .225), (.05, .222), (.119, .205), (.112, .190), (0, .190)], (0, 0, 0), n, "sand", "Y", 26)


def broom(n):
    with named("broom"):
        S.cyl(.0125, 1.12, (0, .84, 0), n, "stool", "Y", 12, .003)
        S.box(.20, .040, .040, (0, .275, 0), n, "stool", .010, None, 1, grain())
        for i in range(13):                      # the straw in bunches, spread toward the floor
            for k in (-1, 1):
                x = (i - 6) / 6
                P.sweep([(x * .088, .262, k * .010), (x * .118, .13, k * .014), (x * .150, .004 + .006 * abs(x), k * .020 + R.uniform(-.004, .004))], [.0095, .0115, .0125], n, "straw", 6)
        for y, w in ((.185, .222), (.225, .208)):
            S.box(w, .006, .046, (0, y, 0), n, "string", .002, None, 1)


def lantern(n):
    """a kerosene lantern"""
    with named("oil lantern"):
        S.lathe([(0, 0), (.078, 0), (.082, .006), (.082, .040), (.060, .056), (.036, .060), (.036, .074), (0, .074)], (0, 0, 0), n, "tin", "Y", 28, .001)
        S.lathe([(0, .196), (.040, .196), (.052, .204), (.052, .212), (.030, .230), (.030, .250), (.040, .254), (.036, .266), (0, .270)], (0, 0, 0), n, "tin", "Y", 24, .001)
        for s in (-1, 1):
            P.sweep(P.path([(s * .076, .030, 0), (s * .094, .060, 0), (s * .094, .200, 0), (s * .034, .240, 0)], .02, 4), .0055, n, "tin", 8)
        S.lathe([(0, .074), (.012, .074), (.010, .090), (0, .090)], (0, 0, 0), n, "brass", "Y", 14)
        P.sweep([(.098 * math.cos(a), .200 + .125 * math.sin(a), 0) for a in [math.pi * i / 14 for i in range(15)]], .0022, n, "tin", 6)
    with named("lantern glass"):
        P.ring([(.034, .076), (.050, .100), (.052, .130), (.040, .180), (.036, .195), (.034, .195), (.038, .180), (.050, .130), (.048, .100), (.032, .076)], (0, 0, 0), n, "glass_jar", "Y", 26)


def spare(n, w=.26, h=.13, d=.17):
    """a cardboard box of spare rolls"""
    with named("ticket box"):
        S.box(w, h, d, (0, h / 2, 0), n, "kraft", .003, None, 1)
        S.box(w + .006, .035, d + .006, (0, h - .012, 0), n, "kraft", .003, None, 1)
        S.box(w * .5, h * .42, .0016, (0, h * .40, -d / 2 - .0005), n, "label", 0, None, 1, "box")


put("ledger", ledger, (CX - .60, YC, Z0 + .20), [("Y", 6)])
put("pencil", pencil, (CX - .60, YC + .028, Z0 + .22), [("Y", 38)])
put("spike file", spike, (CX - .30, YC, Z1 - .13))
put("money bag", bag, (CX - .93, YC, Z1 - .16))
put("enamel mug", mug, (CX + .95, YC, Z0 + .15), [("Y", 130)])
put("stool", stool, (CX - .30, F, Z0 - .22), [("Y", 20)])
put("fire bucket", bucket, (X0 + .20, F, CZ - H + T + .20), [("Y", 30)])
put("broom", broom, (X0 + .15, F + .002, CZ - H + T + .60), [("Y", 90), ("X", -4.6)])
put("ticket box 1", spare, (CX - .62, F + .410, Z1 - .24), [("Y", 4)])
put("ticket box 2", spare, (CX - .60, F + .540, Z1 - .23), [("Y", -7)])
put("ticket box 3", spare, (CX + .72, F + .410, Z1 - .24), [("Y", -3)])
# a peg rail and a calendar on the back wall, a shelf on the wall toward the walk
bar(.60, .070, .018, (CX - .72, F + 1.66, CZ - H + T + .009), B, "trim_in", "peg rail", .004, longest=.4)
for i in range(3):
    with named("coat peg"):
        S.cyl(.009, .075, (CX - .94 + .22 * i, F + 1.665, CZ - H + T + .050), B, "stool", "Z", 12, .003, rot=[("X", -8)])
put("straw hat", boater, (CX - .94, F + 1.590, CZ - H + T + .024), [("X", -6)])
with named("wall calendar"):
    S.box(.24, .34, .003, (CX - .60, F + 1.33, CZ - H + T + .003), B, "calendar", .0005, None, 1, ("plane", 0, CX - .72, CX - .48, 1, F + 1.16, F + 1.50))
    S.cyl(.003, .008, (CX - .60, F + 1.485, CZ - H + T + .006), B, "rust", "Z", 8, .0006)
bar(.18, .020, .52, (X1 - .090, F + 1.02, CZ - .55 + .0), B, "match", "wall shelf", .003, longest=.4)
for z in (-.74, -.36):
    with named("wall bracket"):
        S.box(.012, .13, .014, (X1 - .006, F + .945, CZ + z), B, "iron", .002, None, 1)
        S.box(.15, .012, .014, (X1 - .075, F + 1.004, CZ + z), B, "iron", .002, None, 1)
        S.box(.165, .010, .012, (X1 - .068, F + .955, CZ + z), B, "iron", .002, [("Z", 40)], 1)
put("oil lantern", lantern, (X1 - .100, F + 1.030, CZ - .72), [("Y", 90)])
put("ticket box 4", spare, (X1 - .095, F + 1.030, CZ - .42), [("Y", 94)], w=.20, h=.10, d=.14)

# the lamp over the seller: flex, enamel shade, bulb
LX, LZ, YL = CX, CZ + .18, F + 2.13
with named("hanging lamp"):
    S.lathe([(0, -.022), (.045, -.022), (.050, -.010), (.050, 0), (0, 0)], (LX, F + HT, LZ), B, "knob", "Y", 24, .002)
    S.cyl(.0035, HT - 2.13 - .06, (LX, F + (HT + 2.13) / 2 + .03, LZ), B, "string", "Y", 8, 0)
    S.lathe([(0, .080), (.022, .080), (.024, .040), (.040, .030), (.150, -.020), (.156, -.024), (.150, -.026), (.036, .024), (.020, .030), (0, .030)], (LX, YL, LZ), B, "shade", "Y", 36, .001)
with named("lamp bulb"):
    S.lathe([(0, .030), (.013, .030), (.013, .010), (.026, -.018), (.028, -.034), (.018, -.056), (0, -.062)], (LX, YL, LZ), B, "bulb", "Y", 22)
