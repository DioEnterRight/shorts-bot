"""fishing_boat_deck.py: what stands on the deck of fishing_boat: wheelhouse with all in it, engine skylight, hold hatch, companion, store hatch, winch, mast and boom, stays, lamps, anchor, bollards, net, coils, boxes."""
import math
import random

import shapes as S
import ward_parts as P
import fishing_boat_gear
import fishing_boat_lines as L
from fishing_boat_hull import HOLES, RAIL, xa
from fishing_boat_kit import PI, V, bar, boards, chain, coil, flange, heads, loft, pipe, pole, rect, sheet, side, skin, slab, span

D = L.deck
WX0, WX1, WZ = -3.04, -1.44, .80            # wheelhouse: aft face, fore face, half width
WF = 2.63                                   # its floor
EV = 4.46                                   # its eaves
DOOR = (-2.95, -2.34, 2.78, 4.36)
SWIN = (-2.03, -1.58, 3.62, 4.22)           # side windows: the sash goes down its whole height, .60
SASH = 2.91                                 # the foot of the runners and of the box it goes down into
FWIN = [(-.70, -.27), (-.215, .215), (.27, .70)]
MX, BX = 2.25, 2.105                        # mast, and the line the boom swings on
rf = lambda z: EV + .13 * (1 - min(1, abs(z) / .86) ** 2)


def lamp_fitting(at, look, node="", name="lamp", globe="opal", cage=True):
    """a ship's lamp: a round base on beam or wall, a thick glass, a cage of brass wire; look = where it points"""
    n = V(look).normalized()
    at = V(at)
    u = n.orthogonal().normalized()
    w = n.cross(u)
    rot = []
    ax = "Y" if abs(n.y) > .9 else "X" if abs(n.x) > .9 else "Z"
    e = {"X": n.x, "Y": n.y, "Z": n.z}[ax]
    f = lambda pr: [(r, h * e) for r, h in pr]
    with S.part(name=f"{name} base"):
        S.lathe(f([(0, 0), (.066, 0), (.070, .006), (.070, .020), (.056, .030), (.050, .036), (0, .036)]), at, node, "brass", ax, 28)
    with S.part(name=f"{name} glass"):
        S.lathe(f([(0, .034), (.040, .034), (.044, .050), (.044, .085), (.036, .108), (.020, .120), (0, .123)]), at, node, globe, ax, 24)
    if cage:
        with S.part(name=f"{name} guard"):
            for k in range(3):
                a = PI * k / 3
                d = u * math.cos(a) + w * math.sin(a)
                P.sweep([at + d * .055 + n * .03, at + d * .056 + n * .095, at + d * .034 + n * .130, at + n * .136, at - d * .034 + n * .130, at - d * .056 + n * .095, at - d * .055 + n * .03], .0028, node, "brass", 5)
            P.ring([(.054, -.0025), (.059, -.0025), (.059, .0025), (.054, .0025)], at + n * .078, node, "brass", ax, 20)


def build():
    house()
    helm()
    skylight()
    hatches()
    companion()
    winch()
    rig()
    fishing_boat_gear.build()


def house():
    yb = L.sheer(-2.2) + .005
    out = lambda k: [(WZ - k, yb), *[(z, rf(z) - .004) for z in [(WZ - k) * (1 - i / 8) for i in range(17)]], (-WZ + k, yb)]
    # fore wall with three windows, aft wall with one; outside boards and inside boards, each 3 cm
    fw = [rect(a, b, 3.62, 4.20) for a, b in FWIN]
    aw = [rect(-.60, -.08, 3.62, 4.18)]
    for nm, a, b, holes in (("fore wall", WX1 - .03, WX1 - .06, fw), ("aft wall", WX0, WX0 + .03, aw)):
        with S.part(name=f"wheelhouse {nm}", longest=.30):
            slab(out(0), holes, a, .03, "", "house")
        with S.part(name=f"{nm} lining", longest=.30):
            slab(out(.03), holes, b, .03, "", "lining")
    sr = [(WX0 + .004, yb), (WX1 - .004, yb), (WX1 - .004, EV), (WX0 + .004, EV)]
    li = [(WX0 + .05, yb), (WX1 - .05, yb), (WX1 - .05, EV + .02), (WX0 + .05, EV + .02)]
    dr, sw = rect(*DOOR), rect(*SWIN)
    for s in (1, -1):
        H = [sw, dr] if s > 0 else [sw]
        with S.part(name="wheelhouse side", longest=.30):
            side(sr, H, s * WZ, s * (WZ - .03), "", "house")
        with S.part(name="side lining", longest=.30):
            side(li, H, s * (WZ - .03), s * (WZ - .06), "", "lining")
    with S.part(name="corner post"):
        for x in (WX0 - .002, WX1 + .002):
            for s in (1, -1):
                boards([(.05, EV - yb + .02, .05, (x + (.02 if x < -2 else -.02), (EV + yb) / 2, s * (WZ - .018)))], "", "teak", .010, 2)
    # roof: a cambered slab with canvas over it, boards below
    X = [-3.17, -2.6, -2.0, -1.30]
    Z = [.92 * (1 - i / 9) for i in range(19)]
    with S.part(name="wheelhouse roof", longest=.4):
        f = lambda z: EV + .13 * (1 - (z / .86) ** 2)
        loft([[(x, f(z) + .050, z) for z in Z] + [(x, f(z) + .004, z) for z in Z[::-1]] for x in X], "", "roof")
    with S.part(name="roof edge", longest=.6):
        e = [(x, f(.92) + .022, s * .925) for s, xx in ((1, X), (-1, X[::-1])) for x in xx]
        for s in (1, -1):
            bar([(x, f(.92) + .024, s * .925) for x in (X[0], X[-1])], .020, .060, "", "teak", bevel=.005)
        for x in (X[0], X[-1]):
            bar([(x, f(z) + .024, z) for z in Z[::2]], .020, .060, "", "teak", bevel=.005)
    with S.part(name="wheelhouse ceiling", longest=.4):
        zc = [.79 * (1 - i / 8) for i in range(17)]
        loft([[(x, f(z) + .006, z) for z in zc] + [(x, f(z) - .014, z) for z in zc[::-1]] for x in (WX0 + .02, -2.2, WX1 - .02)], "", "lining")
    with S.part(name="roof beam", longest=.5):
        for x in (-2.75, -2.24, -1.75):
            loft([[(x - .025, f(z) - .012, z), (x + .025, f(z) - .012, z), (x + .025, f(z) - .062, z), (x - .025, f(z) - .062, z)] for z in [.745 * (1 - i / 5) for i in range(11)]], "", "teak")
    with S.part(name="roof rail"):
        for s in (1, -1):
            P.sweep([(-3.0, f(.78) + .10, s * .78), (-1.75, f(.78) + .10, s * .78)], .014, "", "teak", 10)
            for x in (-2.95, -2.4, -1.85):
                S.box(.035, .07, .030, (x, f(.78) + .075, s * .78), "", "teak", .006, seg=1)
    # window frames: a rebate in the wall's depth, a thin bead outside, panes as single sheets
    panes = []
    with S.part(name="front window frame", longest=.7):
        for a, b in FWIN:
            for (z0, z1, y0, y1) in ((a, a + .025, 3.62, 4.20), (b - .025, b, 3.62, 4.20), (a, b, 3.62, 3.65), (a, b, 4.17, 4.20)):
                boards([span(WX1 - .055, WX1 + .008, y0, y1, z0, z1)], "", "teak", .004)
            panes.append([(WX1 - .02, y, z) for y, z in ((3.64, a + .015), (3.64, b - .015), (4.18, b - .015), (4.18, a + .015))])
    with S.part(name="aft window frame", longest=.7):
        a, b = -.60, -.08
        for (z0, z1, y0, y1) in ((a, a + .025, 3.62, 4.18), (b - .025, b, 3.62, 4.18), (a, b, 3.62, 3.65), (a, b, 4.15, 4.18)):
            boards([span(WX0 - .008, WX0 + .055, y0, y1, z0, z1)], "", "teak", .004)
        panes.append([(WX0 + .02, y, z) for y, z in ((3.64, a + .015), (3.64, b - .015), (4.16, b - .015), (4.16, a + .015))])
        P.sweep([(WX0 + .045, 3.64, -.43), (WX0 + .045, 4.16, -.43)], .006, "", "brass", 8)
        P.sweep([(WX0 + .045, 3.64, -.25), (WX0 + .045, 4.16, -.25)], .006, "", "brass", 8)
    with S.part(name="house glass", longest=.9):
        sheet(panes)
    x0, x1, y0, y1 = SWIN
    for s, nm in ((1, "right"), (-1, "left")):
        with S.part(name="side window frame", longest=.7):
            for (a, b, c, d) in ((x0, x0 + .012, y0, y1), (x1 - .012, x1, y0, y1), (x0, x1, y0, y0 + .012), (x0, x1, y1 - .012, y1)):
                boards([span(a, b, c, d, s * (WZ + .008), s * (WZ - .058))], "", "teak", .003)
        with S.part(name="side window rail", longest=.9):      # two upright runners and the box the sash goes down into
            for x in (x0 - .045, x1 + .045):
                boards([span(x - .017, x + .017, SASH, y1 + .05, s * (WZ - .060), s * (WZ - .094))], "", "teak", .003)
        with S.part(name="window box", longest=.5):
            boards([span(x0 - .062, x1 + .062, SASH, y0 - .045, s * (WZ - .094), s * (WZ - .106))], "", "teak_boards", .003)
        N = S.node(f"side window {nm}", ((x0 + x1) / 2, (y0 + y1) / 2, s * (WZ - .076)))
        a, b, c, d = x0 - .025, x1 + .025, y0 - .032, y1 + .032
        with S.part(name=f"side window {nm}", longest=.7):
            boards([span(a, a + .045, c, d, s * (WZ - .064), s * (WZ - .088)), span(b - .045, b, c, d, s * (WZ - .064), s * (WZ - .088)), span(a + .045, b - .045, c, c + .045, s * (WZ - .064), s * (WZ - .088)), span(a + .045, b - .045, d - .045, d, s * (WZ - .064), s * (WZ - .088))], N, "teak", .004)
            S.box(.09, .012, .016, ((x0 + x1) / 2, y1 + .010, s * (WZ - .096)), N, "brass", .004, seg=1)
        with S.part(name=f"side pane {nm}", longest=.9):
            zp = s * (WZ - .076)
            sheet([[(a + .04, c + .04, zp), (b - .04, c + .04, zp), (b - .04, d - .04, zp), (a + .04, d - .04, zp)]], N)
    # the door (starboard, hinged on its aft edge, opens outwards)
    x0, x1, y0, y1 = DOOR
    N = S.node("wheelhouse door", (x0 - .004, (y0 + y1) / 2, WZ + .016))
    a, b, c, d = x0 + .006, x1 - .006, y0 + .006, y1 - .006
    with S.part(name="wheelhouse door", longest=.35):
        win = rect(a + .10, b - .10, 3.62, 4.20)
        ob = side(rect(a, b, c, d), [win, rect(a + .10, b - .10, c + .14, 3.50)], WZ - .030, WZ + .008, N, "teak", .004)
        side(rect(a + .09, b - .09, c + .13, 3.51), [], WZ - .018, WZ - .004, N, "teak_boards")
    with S.part(name="door pane", longest=.9):
        zp = WZ - .012
        sheet([[(a + .095, 3.615, zp), (b - .095, 3.615, zp), (b - .095, 4.205, zp), (a + .095, 4.205, zp)]], N)
    with S.part(name="door handle"):
        for q, e in ((WZ + .008, 1), (WZ - .030, -1)):
            S.lathe([(0, 0), (.022, 0), (.022, .004 * e), (.010, .008 * e), (.009, .034 * e), (0, .034 * e)], (b - .05, 3.55, q), N, "brass", "Z", 18)
            P.sweep(P.path([(b - .05, 3.55, q + e * .030), (b - .165, 3.55, q + e * .036)], .01, 2), [.009, .007], N, "brass", 10)
    with S.part(name="door hinge"):
        for y in (2.98, 4.16):
            P.sweep([(x0 - .004, y - .045, WZ + .016), (x0 - .004, y + .045, WZ + .016)], .008, N, "brass", 10)
            boards([span(x0 + .002, x0 + .07, y - .04, y + .04, WZ + .0075, WZ + .012)], N, "brass", .001)
    with S.part(name="door stop", longest=.7):
        for (p, q, r, t) in ((x0, x0 + .03, y0, y1), (x1 - .03, x1, y0, y1), (x0, x1, y0, y0 + .03), (x0, x1, y1 - .03, y1)):
            boards([span(p, q, r, t, WZ - .033, WZ - .064)], "", "teak", .003)
    with S.part(name="door sill", longest=.7):
        boards([span(x0 - .02, x1 + .02, y0 - .035, y0, WZ - .06, WZ + .035)], "", "teak", .005)
    # floor boards with the hole of the engine hatch
    a, b, c, d = HOLES["engine hatch"]
    f0, f1, z0, z1 = WX0 + .055, WX1 - .055, -(WZ - .06), WZ - .06
    with S.part(name="house floor", longest=.5):
        n = 11
        for i in range(n):
            p, q = z0 + (z1 - z0) * i / n + .002, z0 + (z1 - z0) * (i + 1) / n - .002
            cuts = [(f0, f1)] if p > d + .02 or q < c - .02 else [(f0, a - .002), (b + .002, f1)]
            for x_, y_ in cuts:
                boards([span(x_, y_, D(-2.2) + .002, WF, p, q)], "", "floor", 0)
        # the hatch's rim
        boards([span(a - .03, b + .03, 2.52, WF, d, d + .03), span(a - .03, b + .03, 2.52, WF, c - .03, c), span(a - .03, a, 2.52, WF, c, d), span(b, b + .03, 2.52, WF, c, d)], "", "teak", .003)
        boards([span(a, b, 2.565, 2.59, d - .02, d), span(a, b, 2.565, 2.59, c, c + .012), span(a, a + .02, 2.565, 2.59, c + .012, d - .02), span(b - .02, b, 2.565, 2.59, c + .012, d - .02)], "", "teak", .002)
    N = S.node("engine hatch", (a + .002, WF + .006, (c + d) / 2))
    with S.part(name="engine hatch", longest=.4):
        for i in range(4):
            p, q = c + .008 + (d - c - .014) * i / 4 + .001, c + .008 + (d - c - .014) * (i + 1) / 4 - .001
            boards([span(a + .006, b - .006, 2.594, WF + .001, p, q)], N, "floor", .002)
        boards([span(a + .10, a + .16, 2.572, 2.594, c + .03, d - .04), span(b - .16, b - .10, 2.572, 2.594, c + .03, d - .04)], N, "teak", .002)
    with S.part(name="hatch ring"):
        x, z = b - .07, (c + d) / 2
        S.box(.05, .003, .07, (x, WF + .0025, z), N, "brass", .001, seg=1)
        P.sweep([(x + .022 * math.cos(t), WF + .0075, z + .022 * math.sin(t)) for t in [2 * PI * i / 20 for i in range(20)]], .0035, N, "brass", 8, closed=True)
    # navigation lamps in their screens on the roof, a white one astern
    for s, nm in ((1, "starboard"), (-1, "port")):
        y, z, x = rf(.80) + .07, s * .80, -1.62
        with S.part(name=f"{nm} lamp screen", longest=.5):
            boards([span(x - .42, x + .12, y - .02, y + .24, z - s * .02, z + s * .0), span(x - .42, x + .12, y - .02, y - .0, z, z + s * .16), span(x - .14, x - .12, y, y + .24, z, z + s * .15)], "", "red_paint" if s < 0 else "green_paint", .003)
        nav((x + .0, y, z + s * .075), nm, "glass_red" if s < 0 else "glass_green")
    nav((WX0 - .09, 4.20, .35), "stern", "glass_clear", (WX0, 4.20, .35))
    # exhaust pipe of the engine: up through the deck on the port side, stayed to the house
    x, z = -1.30, -.905
    with S.part(name="exhaust pipe", longest=.5):
        S.lathe([(.05, 0), (.053, 0), (.053, 2.62), (.045, 2.62), (.045, 2.35), (0, 2.35)], (x, D(x, z) - .06, z), "", "stove", "Y", 20)
        flange((x, D(x, z) + .008, z), .10, .016, "", "iron", "Y", 6)
        S.lathe([(.056, .10), (.075, .10), (.075, 1.30), (.056, 1.30)], (x, D(x, z), z), "", "galv", "Y", 20)
        for y in (3.4, 4.36):
            P.ring([(.054 if y > 4 else .076, -.015), (.082, -.015), (.082, .015), (.054 if y > 4 else .076, .015)], (x, y, z), "", "iron", "Y", 18)
            P.sweep([(x - .05, y, z + .06), (WX1 - .01, y, z + .115)], .008, "", "iron", 8)
        S.lathe([(.048, 0), (.075, .02), (.075, .03), (.044, .012)], (x, D(x, z) + 2.62, z), "", "stove", "Y", 18)
    # lifebuoy on the port side, boat-hook and brush on the roof
    N = S.node("lifebuoy", (-2.45, 3.45, -(WZ + .056)))
    with S.part(name="lifebuoy", longest=.3):
        n = 40
        R = []
        for i in range(n):
            a = 2 * PI * i / n
            R.append([(-2.45 + (.285 + .072 * math.cos(t)) * math.cos(a), 3.45 + (.285 + .072 * math.cos(t)) * math.sin(a), -(WZ + .056) + .050 * math.sin(t)) for t in (2 * PI * k / 12 for k in range(12))])
        loft(R, N, "buoy", closed=True, angle=80)
        for k in range(4):
            a = PI / 4 + PI / 2 * k
            q = [[(-2.45 + (.285 + .077 * math.cos(t)) * math.cos(b), 3.45 + (.285 + .077 * math.cos(t)) * math.sin(b), -(WZ + .056) + .055 * math.sin(t)) for t in (2 * PI * j / 12 for j in range(12))] for b in (a - .11, a, a + .11)]
            loft(q, N, "red_cloth", angle=80)
        P.sweep([(-2.45 + (.363 + .020 * abs(math.sin(2 * a))) * math.cos(a + PI / 4), 3.45 + (.363 + .020 * abs(math.sin(2 * a))) * math.sin(a + PI / 4), -(WZ + .056)) for a in [2 * PI * i / 48 for i in range(48)]], .006, N, "rope", 6, closed=True, uv="strip")
    with S.part(name="buoy bracket"):
        for dx in (-.17, .17):
            P.sweep(P.path([(-2.45 + dx, 3.17, -WZ + .003), (-2.45 + dx, 3.17, -WZ - .115), (-2.45 + dx, 3.24, -WZ - .118)], .02, 3), .007, "", "galv", 8)
    N = S.node("boat-hook", (-2.2, rf(.45) + .10, -.45))
    with S.part(name="boat-hook pole", longest=.6):
        y = rf(.45) + .098
        pole([(-3.35 + 2.55 * i / 8, y, -.45) for i in range(9)], .017, N, "ash", 10)
        P.sweep([(-.80, y, -.45), (-.66, y, -.45), (-.60, y, -.45)], [.019, .012, .004], N, "iron", 10)
        P.sweep(P.path([(-.72, y, -.45), (-.66, y, -.41), (-.62, y, -.38), (-.66, y, -.355), (-.70, y, -.36)], .03, 4), .007, N, "iron", 8)
    with S.part(name="boat-hook chock"):
        for x in (-2.95, -1.7):
            boards([span(x - .02, x + .02, rf(.45) + .045, rf(.45) + .083, -.49, -.41)], "", "teak", .004)


def nav(at, nm, glass, hang=None):
    """a small oil-type lantern with an electric bulb: tin body, coloured glass all round the front, a chimney cap, a ring"""
    x, y, z = at
    N = S.node(f"{nm} lamp", (x, y, z))
    with S.part(name=f"{nm} lamp"):
        S.lathe([(0, .0), (.058, 0), (.060, .006), (.060, .040), (.052, .048), (0, .048)], (x, y + .003, z), N, "copper", "Y", 24)
        S.lathe([(0, .136), (.056, .136), (.060, .142), (.060, .150), (.040, .180), (.034, .184), (.034, .200), (.044, .204), (.040, .214), (0, .220)], (x, y + .003, z), N, "copper", "Y", 24)
        for k in range(4):
            a = PI / 4 + PI / 2 * k
            P.sweep([(x + .054 * math.cos(a), y + .045, z + .054 * math.sin(a)), (x + .054 * math.cos(a), y + .142, z + .054 * math.sin(a))], .003, N, "copper", 6)
        P.sweep([(x + .030 * math.cos(t), y + .238 + .022 * math.sin(t), z) for t in [PI * i / 10 for i in range(11)]], .0028, N, "copper", 6)
    with S.part(name=f"{nm} lamp glass"):
        S.lathe([(.046, .048), (.049, .060), (.049, .124), (.046, .138)], (x, y + .003, z), N, glass, "Y", 24)
    with S.part(name=f"{nm} lamp bulb"):
        S.lathe([(0, .052), (.012, .052), (.012, .070), (.018, .082), (.020, .096), (.014, .110), (0, .116)], (x, y + .003, z), N, "glow_red" if "red" in glass else "glow_green" if "green" in glass else "glow_white", "Y", 14)
    if hang:
        with S.part(name=f"{nm} lamp bracket"):
            boards([span(hang[0] - .16, hang[0], y - .012, y + .001, z - .06, z + .06), span(hang[0] - .012, hang[0], y - .10, y - .012, z - .03, z + .03)], "", "teak", .003)


def helm():
    """what is in the wheelhouse: wheel on its column, compass, two engine levers, switches, shelf, stool, bell, clock and glass, a mug, a log book, an oilskin"""
    y, x = 3.45, -1.90
    with S.part(name="helm column", longest=.5):
        boards([span(-1.70, -1.51, WF, 3.60, -.13, .13)], "", "teak", .010, 2)
        boards([span(-1.72, -1.505, WF, WF + .07, -.15, .15)], "", "teak", .006)
        S.lathe([(0, 0), (.050, 0), (.050, .014), (.028, .024), (.028, .075), (0, .075)], (-1.70, y, 0), "", "brass", "X", 24, rot=[("Y", 180)])
    N = S.node("steering wheel", (x, y, 0))
    with S.part(name="steering wheel"):
        S.lathe([(0, -.045), (.030, -.045), (.052, -.036), (.058, -.028), (.058, .028), (.052, .036), (.030, .045), (0, .045)], (x, y, 0), N, "teak", "X", 28)
        S.lathe([(0, -.056), (.018, -.056), (.026, -.050), (.026, -.044), (0, -.044)], (x, y, 0), N, "brass", "X", 20)
        n = 48
        for r, w, t, m in ((.245, .040, .042, "teak"), (.245, .010, .0445, "brass")):
            R = []
            for i in range(n):
                a = 2 * PI * i / n
                R.append([(x + b * t / 2, y + (r + c * w / 2) * math.cos(a), (r + c * w / 2) * math.sin(a)) for b, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            loft(R, N, m, closed=True, bevel=.006 if m == "teak" else 0, seg=2, angle=35)
        for i in range(8):
            a = 2 * PI * i / 8
            d = V((0, math.cos(a), math.sin(a)))
            c = V((x, y, 0))
            rr = [(.05, .013), (.075, .016), (.10, .011), (.13, .015), (.165, .017), (.20, .013), (.226, .015), (.264, .012), (.275, .016), (.290, .012), (.315, .016), (.338, .016), (.350, .010), (.353, .003)]
            P.sweep([c + d * q for q, _ in rr], [q for _, q in rr], N, "teak", 8)
        P.sweep([(x, y, 0), (-1.765, y, 0)], .016, N, "brass", 12)
        S.lathe([(.016, -.006), (.045, -.006), (.045, .006), (.016, .006)], (x + .052, y, 0), N, "brass", "X", 20)
    # shelf under the windows, compass in its box
    with S.part(name="chart shelf", longest=.5):
        boards([span(-1.505, -1.72, 3.565, 3.59, .15, .685), span(-1.505, -1.72, 3.565, 3.59, -.685, -.15), span(-1.72, -1.735, 3.56, 3.605, .15, .685), span(-1.72, -1.735, 3.56, 3.605, -.685, -.15)], "", "teak", .004)
        boards([span(-1.505, -1.68, 3.40, 3.565, s * .56 - .012, s * .56 + .012) for s in (1, -1)], "", "teak", .003)
    N = S.node("compass", (-1.615, 3.60, 0))
    with S.part(name="compass box", longest=.4):
        a, b, c = -1.705, -1.525, 3.602
        boards([span(a, b, c, c + .012, -.09, .09), span(a, a + .012, c, c + .115, -.09, .09), span(b - .012, b, c, c + .115, -.09, .09), span(a, b, c, c + .115, -.09, -.078), span(a, b, c, c + .115, .078, .09)], N, "teak", .003)
    with S.part(name="compass bowl"):
        S.lathe([(0, 0), (.045, .004), (.062, .022), (.068, .050), (.068, .082), (.072, .084), (.072, .094), (.062, .094), (.062, .050), (.055, .028), (.040, .014), (0, .012)], (-1.615, 3.618, 0), N, "brass", "Y", 36)
        S.cyl(.003, .038, (-1.615, 3.650, 0), N, "brass", "Y", 8, 0)
        for s in (1, -1):
            P.sweep([(-1.615, 3.690, s * .066), (-1.615, 3.690, s * .080)], .004, N, "brass", 8)
    CC = S.node("compass card", (-1.615, 3.672, 0), "compass")
    with S.part(name="compass card"):
        S.lathe([(0, 0), (.058, 0), (.058, .0025), (0, .0025)], (-1.615, 3.671, 0), CC, "card", "Y", 48, uv=("plane", 2, -.058, .058, 0, -1.615 + .058, -1.615 - .058))
    with S.part(name="compass glass"):
        S.lathe([(0, 0), (.063, 0)], (-1.615, 3.709, 0), N, "glass", "Y", 36)
    # the engine's two levers on one quadrant: pitch of the propeller, and fuel
    for z, nm in ((.36, "pitch lever"), (.47, "fuel lever")):
        with S.part(name=f"{nm} quadrant"):
            c = V((-1.80, 3.10, z))
            sec = [(c.x + .115 * math.cos(a), c.y + .115 * math.sin(a)) for a in [PI * (.08 + .84 * i / 14) for i in range(15)]]
            side(sec + [(c.x + .080 * math.cos(a), c.y + .080 * math.sin(a)) for a in [PI * (.92 - .84 * i / 14) for i in range(15)]], [], z - .003 + .020, z + .004 + .020, "", "brass", .001)
            for a in (PI * .08, PI * .92):
                P.sweep([(c.x + .098 * math.cos(a), c.y + .098 * math.sin(a), z + .021), (c.x + .06 * math.cos(a), c.y - .05, z + .021)], .006, "", "brass", 8)
        N = S.node(nm, (-1.80, 3.10, z))
        with S.part(name=nm):
            t = PI * (.5 + (.18 if nm[0] == "p" else .20))
            d = V((math.cos(t), math.sin(t), 0))
            c = V((-1.80, 3.10, z))
            S.lathe([(0, -.013), (.022, -.013), (.024, -.010), (.024, .010), (.022, .013), (0, .013)], c, N, "brass", "Z", 20)
            P.sweep([c + d * .015, c + d * .16, c + d * .235], [.009, .008, .007], N, "steel", 10)
            S.lathe([(0, 0), (.010, .002), (.019, .018), (.021, .034), (.017, .050), (.008, .058), (0, .059)], c + d * .225, N, "bakelite", "Y", 18, rot=[("Z", math.degrees(t) - 90)])
            P.sweep([c + d * .098, c + d * .098 + V((0, 0, .030))], .004, N, "brass", 8)
    with S.part(name="lever stand", longest=.5):
        boards([span(-1.88, -1.72, WF, 3.02, .37, .46), span(-1.90, -1.70, 3.02, 3.052, .31, .53), span(-1.90, -1.70, WF, WF + .03, .34, .49)], "", "teak", .006)
        for z in (.36, .47):
            P.sweep([(-1.80, 3.05, z - .018), (-1.80, 3.10, z - .018)], .009, "", "brass", 8)
            P.sweep([(-1.80, 3.10, z - .024), (-1.80, 3.10, z + .012)], .006, "", "brass", 8)
        boards([span(-1.715, -1.700, 2.90, 3.0, .34, .50)], "", "brass", .001)
    # switches on the fore wall between the windows and the shelf
    with S.part(name="switch board"):
        S.box(.016, .13, .22, (-1.508, 3.42, -.38), "", "teak", .004, seg=1)
        for z in (-.43, -.33):
            S.lathe([(0, 0), (.030, 0), (.032, .003), (.030, .014), (.012, .017), (0, .017)], (-1.516, 3.42, z), "", "bakelite", "X", 24, rot=[("Y", 180)])
    for z, nm in ((-.43, "cabin light switch"), (-.33, "lantern switch")):
        N = S.node(nm, (-1.533, 3.42, z))
        with S.part(name=nm):
            S.lathe([(0, 0), (.012, 0), (.012, .006), (.009, .009), (0, .009)], (-1.533, 3.42, z), N, "brass", "X", 16, rot=[("Y", 180)])
            boards([span(-1.542, -1.553, 3.42 - .016, 3.42 + .016, z - .0035, z + .0035)], N, "brass", .002)
    lamp_fitting((-2.24, rf(0) - .062, .0), (0, -1, 0), name="house lamp")
    # clock and glass on the aft wall
    for y, z, nm in ((3.98, .12, "clock"), (3.72, .12, "barometer")):
        with S.part(name=f"{nm} case"):
            S.lathe([(0, 0), (.070, 0), (.074, .004), (.074, .012), (.062, .018), (.062, .034), (.056, .040), (.052, .040), (.052, .024), (0, .024)], (WX0 + .060, y, z), "", "brass", "X", 32)
        with S.part(name=f"{nm} face"):
            S.lathe([(0, 0), (.0525, 0), (.0525, .001), (0, .001)], (WX0 + .0845, y, z), "", "dial_clock" if nm == "clock" else "dial_glass", "X", 32, uv=("plane", 2, z + .0525, z - .0525, 1, y - .0525, y + .0525))
    # a stool, a bell, chart, log book, mug, an oilskin and a sou'wester on hooks
    N = S.node("stool", (-2.10, WF, -.46))
    with S.part(name="stool"):
        S.lathe([(0, .50), (.140, .50), (.150, .506), (.150, .528), (.140, .536), (0, .538)], (-2.10, WF, -.46), N, "teak", "Y", 28)
        for k in range(4):
            a = PI / 4 + PI / 2 * k
            P.sweep([(-2.10 + .09 * math.cos(a), WF + .505, -.46 + .09 * math.sin(a)), (-2.10 + .145 * math.cos(a), WF + .003, -.46 + .145 * math.sin(a))], [.015, .012], N, "teak", 8)
        P.sweep([(-2.10 + .122 * math.cos(a), WF + .20, -.46 + .122 * math.sin(a)) for a in [2 * PI * k / 24 for k in range(24)]], .007, N, "teak", 6, closed=True)
    N = S.node("ship's bell", (-1.33, 4.30, 0))
    with S.part(name="ship's bell"):
        x, y = -1.335, 4.26
        S.lathe([(0, .0), (.018, 0), (.032, -.010), (.042, -.050), (.050, -.085), (.066, -.112), (.068, -.118), (.060, -.114), (.044, -.085), (.036, -.050), (.026, -.018), (0, -.012)], (x, y, 0), N, "brass", "Y", 32)
        P.sweep([(x, y - .010, 0), (x, y - .100, 0)], .004, N, "iron", 8)
        S.lathe([(0, -.014), (.010, -.010), (.014, 0), (.010, .010), (0, .014)], (x, y - .105, 0), N, "iron", "Y", 12)
        P.sweep([(x, y - .115, 0), (x + .002, y - .20, .004)], .004, N, "rope", 6, uv="strip")
    with S.part(name="bell bracket"):
        P.sweep(P.path([(WX1 - .002, y - .06, 0), (WX1 + .04, y + .015, 0), (x, y + .012, 0), (x, y - .002, 0)], .02, 3), .008, "", "brass", 8)
    N = S.node("log book", (-1.61, 3.592, .34))
    with S.part(name="log book"):
        boards([(.150, .004, .205, (-1.61, 3.594, .33), (0, 8, 0)), (.150, .004, .205, (-1.61, 3.614, .33), (0, 8, 0))], N, "book", .001)
        boards([(.142, .016, .198, (-1.61, 3.604, .33), (0, 8, 0))], N, "paper", .001)
    N = S.node("house mug", (-1.61, 3.592, .56))
    mug((-1.61, 3.592, .56), N)
    N = S.node("binoculars", (-1.61, 3.592, -.50))
    with S.part(name="binoculars"):
        for s in (1, -1):
            S.lathe([(0, 0), (.026, 0), (.027, .004), (.026, .075), (.019, .092), (.017, .150), (.020, .152), (.020, .162), (.016, .164), (0, .160)], (-1.61, 3.592, -.50 + s * .034), N, "leather_black", "Y", 20)
        S.box(.012, .06, .030, (-1.61, 3.67, -.50), N, "iron", .003, seg=1)
    with S.part(name="coat hook"):
        for x in (-2.71,):
            P.sweep(P.path([(x, 4.06, -(WZ - .062)), (x, 4.04, -(WZ - .10)), (x, 4.07, -(WZ - .115))], .012, 3), .005, "", "brass", 8)
        boards([span(-2.86, -2.56, 4.03, 4.09, -(WZ - .050), -(WZ - .064))], "", "teak", .003)
    N = S.node("oilskin coat", (-2.71, 4.05, -(WZ - .10)))
    with S.part(name="oilskin coat", longest=.2):
        g = random.Random(5)

        def coat(u, v):
            a = 2 * PI * u
            w = .05 + .15 * min(1, v * 2.4) ** .6 + .03 * v
            t = .016 + .035 * min(1, v * 2) + .008 * math.sin(a * 5 + v * 2) * v
            return (-2.71 + w * math.cos(a) + .010 * math.sin(v * 7), 4.045 - .79 * v, -(WZ - .118) + t * math.sin(a) + .006 * math.sin(a * 7 + 1) * v)
        P.surface(coat, 40, 14, .003, N, "oilskin", uv=lambda u, v: (u * .8, v * .9))
        for s in (1, -1):
            P.sweep([(-2.71 + s * .10, 3.98, -(WZ - .118)), (-2.71 + s * .200, 3.80, -(WZ - .120)), (-2.71 + s * .215, 3.45, -(WZ - .122))], [.050, .046, .036], N, "oilskin", 14, uv="strip")
    N = S.node("sou'wester", (-2.10, WF + .54, -.46))
    with S.part(name="sou'wester"):
        S.lathe([(0, .10), (.05, .092), (.085, .06), (.095, 0), (.14, -.035), (.143, -.038), (.138, -.040), (.090, -.008), (.080, .055), (.045, .085), (0, .092)], (-2.10, WF + .579, -.46), N, "oilskin", "Y", 28)


def mug(at, N, mat="enamel"):
    x, y, z = at
    with S.part(name="tin mug"):
        S.lathe([(0, 0), (.034, 0), (.037, .003), (.038, .072), (.040, .075), (.036, .075), (.034, .006), (0, .006)], at, N, mat, "Y", 20)
        S.lathe([(0, .052), (.0344, .052), (.0344, .048), (0, .048)], at, N, "tea", "Y", 24)
        P.sweep(P.path([(x, y + .062, z + .037), (x, y + .060, z + .062), (x, y + .022, z + .060), (x, y + .016, z + .037)], .014, 3), .0035, N, mat, 6)


def skylight():
    """the box over the engine: coamings, a ridge, two lids with round lights that lift from below"""
    a, b, c, d = HOLES["skylight"]
    y0, y1, yr = 2.40, 2.96, 3.10
    w = .045
    with S.part(name="skylight coaming", longest=.5):
        end = lambda k: [(-d - k, y0), (d + k, y0), (d + k, y1), (0, yr), (-d - k, y1)]
        for x in (a - w, b):
            slab(end(w), [], x, w, "", "teak", .005)
        for s in (1, -1):
            boards([span(a, b, y0, y1 - .004, s * d, s * (d + w))], "", "teak", .005)
    with S.part(name="skylight ridge", longest=.7):
        boards([span(a - .01, b + .01, yr - .075, yr - .022, -.022, .022)], "", "teak", .004)
        P.sweep([(a - .05, yr + .022, 0), (b + .05, yr + .022, 0)], .006, "", "brass", 8)
    sl = (yr - y1) / (d + w)
    th = math.atan(sl)
    for s, nm in ((1, "right"), (-1, "left")):
        N = S.node(f"skylight lid {nm}", ((a + b) / 2, yr + .022, s * .006))
        # drawn flat along z and then leant: at(u, h) = u down the slope from the ridge, h over it
        at = lambda u, h: (yr + .016 - math.sin(th) * u + math.cos(th) * h, s * (.010 + math.cos(th) * u + math.sin(th) * h))
        Lw = (d + w + .035) / math.cos(th)
        with S.part(name=f"skylight lid {nm}", longest=.5):
            holes = [(a + .21, Lw * .52), (b - .21, Lw * .52)]
            n = 28
            out = [(a - .055, 0), (b + .055, 0), (b + .055, Lw), (a - .055, Lw)]
            ob = S.plate(out, [[(hx + .100 * math.cos(2 * PI * i / n), hu + .100 * math.sin(2 * PI * i / n)) for i in range(n)] for hx, hu in holes], .034, (0, 0, 0), N, "teak", .002, seg=1)
            for v in ob.data.vertices:
                x, u, h = v.co
                q = at(u, h)
                v.co = (x, q[0], q[1])
            if s > 0:
                ob.data.flip_normals()
        for hx, hu in holes:
            c0, c1 = at(hu, .034), at(hu, 0)
            rr = [("X", (90 - 0) - 90 + s * math.degrees(th))]
            with S.part(name="lid light rim"):
                P.ring([(.090, -.040), (.101, -.040), (.101, -.002), (.118, .002), (.118, .008), (.090, .010)], (0, 0, 0), N, "brass", "Y", 28)
                ob = S.PARTS[-1][0]
                from mathutils import Matrix
                ob.data.transform(Matrix.Translation(V((hx, c0[0], c0[1]))) @ Matrix.Rotation(s * th, 4, "X"))
            with S.part(name="lid light glass"):
                ob = S.lathe([(0, -.012), (.094, -.012)], (0, 0, 0), N, "glass", "Y", 32)
                ob.data.transform(Matrix.Translation(V((hx, c0[0], c0[1]))) @ Matrix.Rotation(s * th, 4, "X"))
            with S.part(name="lid light bars"):
                for q in (-.045, 0, .045):
                    p0, p1 = at(hu - .108, .056), at(hu + .108, .056)
                    P.sweep([(hx + q, *p0), (hx + q, *p1)], .005, N, "brass", 6)
        with S.part(name="lid lift"):
            p0, p1 = at(Lw - .05, .034), at(Lw - .05, .062)
            m = (a + b) / 2
            P.sweep(P.path([(m - .05, *p0), (m - .05, *p1), (m + .05, *p1), (m + .05, *p0)], .015, 3), .006, N, "brass", 8)
        with S.part(name="lid hinge"):
            for x in (a + .10, b - .10):
                p0, p1 = at(.005, .036), at(.085, .036)
                bar([(x, *p0), (x, *p1)], .045, .005, N, "brass", up=(0, 1, .2 * s))


def hatches():
    # the hold's coaming and its two loose lids: tipped over the coaming's edge, they come to rest leaning on it
    a, b, c, d = HOLES["hold hatch"]
    w, yt = .055, D(1.3) + .33
    with S.part(name="hatch coaming", longest=.5):
        for s in (1, -1):
            boards([span(a - w, b + w, 2.42, yt, s * d, s * (d + w))], "", "teak", .008)
        for x0, x1 in ((a - w, a), (b, b + w)):
            boards([span(x0, x1, 2.42, yt, -d, d)], "", "teak", .008)
        for s in (1, -1):
            boards([span(a, b, yt - .05, yt - .03, s * d, s * (d - .025))], "", "teak", .003)
        for x in (a + .2, b - .2):
            for s in (1, -1):
                S.box(.05, .05, .012, (x, yt - .13, s * (d + w + .006)), "", "galv", .003, seg=1)
    with S.part(name="hatch beam", longest=.6):
        boards([span(a - .0, b + .0, yt - .105, yt - .0, -.03, .03)], "", "teak", .005)
    for s, nm in ((1, "right"), (-1, "left")):
        zz = s * (d + w + .018)
        N = S.node(f"hold hatch lid {nm}", ((a + b) / 2, yt + .004, zz))
        W = d + w + .018 - .003
        with S.part(name=f"hold hatch lid {nm}", longest=.5):
            for i in range(4):
                p, q = .003 + W * i / 4 + .0015, .003 + W * (i + 1) / 4 - .0015
                boards([span(a - w - .015, b + w + .015, yt + .004, yt + .040, s * p, s * q)], N, "hatch_wood", .004)
            boards([span(x - .035, x + .035, yt + .040, yt + .062, s * .05, s * (W - .04)) for x in (a + .15, b - .15)], N, "hatch_wood", .004)
        with S.part(name="lid ring"):
            for x in (a + .15, b - .15):
                z0 = s * (W * .5)
                P.sweep([(x + .030 * math.cos(t), yt + .066, z0 + .030 * math.sin(t)) for t in [2 * PI * i / 16 for i in range(16)]], .0045, N, "galv", 6, closed=True)
                P.sweep([(x + .030, yt + .058, z0 - .012), (x + .030, yt + .074, z0), (x + .030, yt + .058, z0 + .012)], .004, N, "galv", 6)
    print("PACK lid width", round(W, 3), "coaming over deck", round(yt - D(1.3, d + w), 3))
    # the flush hatch of the after store: hinged on its fore edge
    a, b, c, d = HOLES["store hatch"]
    y = max(D(a), D(b)) + .035
    with S.part(name="store hatch rim", longest=.5):
        boards([span(a - .05, b + .05, 2.52, y, s * d, s * (d + .05)) for s in (1, -1)] + [span(a - .05, a, 2.52, y, -d, d), span(b, b + .05, 2.52, y, -d, d)], "", "teak", .006)
        boards([span(a, b, y - .055, y - .035, s * d, s * (d - .02)) for s in (1, -1)] + [span(a, a + .02, y - .055, y - .035, -d, d), span(b - .02, b, y - .055, y - .035, -d, d)], "", "teak", .002)
    N = S.node("store hatch", (b + .002, y + .012, 0))
    with S.part(name="store hatch", longest=.5):
        for i in range(5):
            p, q = -d + .005 + (2 * d - .01) * i / 5 + .001, -d + .005 + (2 * d - .01) * (i + 1) / 5 - .001
            boards([span(a + .005, b - .005, y - .033, y - .001, p, q)], N, "hatch_wood", .003)
        boards([span(x - .03, x + .03, y - .053, y - .033, -d + .03, d - .03) for x in (a + .10, b - .10)], N, "hatch_wood", .003)
    with S.part(name="store hatch ring"):
        x = a + .07
        P.sweep([(x + .026 * math.cos(t), y + .004, .026 * math.sin(t)) for t in [2 * PI * i / 20 for i in range(20)]], .004, N, "galv", 8, closed=True)
        boards([span(x - .045, x + .045, y - .001, y + .001, -.045, .045)], N, "galv", 0)
    with S.part(name="store hatch strap"):
        for z in (-.18, .18):
            boards([span(b - .24, b + .0, y - .001, y + .006, z - .02, z + .02)], N, "galv", .001)
            P.sweep([(b + .002, y + .012, z - .03), (b + .002, y + .012, z + .03)], .008, N, "galv", 8)


def companion():
    """the hood over the ladder to the forecastle: a lid that slides forward on runners, two small doors aft"""
    a, b, c, d = HOLES["companion"]
    w = .04
    y0, yt = 2.70, 3.44
    cam = lambda z: yt + .045 * (1 - (z / (d + w)) ** 2)
    with S.part(name="companion hood", longest=.4):
        for s in (1, -1):
            side([(a - w, y0), (b + w, y0), (b + w, yt), (a - w, yt)], [], s * d, s * (d + w), "", "house", .006)
        end = [(-d - w, y0), (d + w, y0), *[(z, cam(z)) for z in [(d + w) * (1 - i / 5) for i in range(11)]]]
        slab(end, [], b, w, "", "house", .006)
        # aft: a low board under the doors, a beam over them
        ys = D(a) + .14
        slab(rect(-d - w, d + w, y0, ys), [], a - w, w, "", "house", .005)
        # the fixed half of the roof, over the fore part
        xm = a + .42
        zc = [(d + w + .02) * (1 - i / 5) for i in range(11)]
        loft([[(x, cam(z) + .030, z) for z in zc] + [(x, cam(z) + .002, z) for z in zc[::-1]] for x in (xm, b + w + .02)], "", "house")
    with S.part(name="companion runner", longest=.7):
        for s in (1, -1):
            bar([(a - w, yt + .055, s * (d + w + .032)), (b + w, yt + .055, s * (d + w + .032))], .022, .075, "", "teak", bevel=.004)
    N = S.node("companion slide", ((a + xm) / 2, yt + .06, 0))
    with S.part(name="companion slide", longest=.4):
        zc = [(d + w + .014) * (1 - i / 5) for i in range(11)]
        loft([[(x, cam(z) + .064, z) for z in zc] + [(x, cam(z) + .034, z) for z in zc[::-1]] for x in (a - w - .035, xm + .035)], N, "house", bevel=.004)
        boards([span(a - w - .035, a - w - .008, yt + .004, yt + .036, -d - w, d + w)], N, "teak", .004)
        P.sweep(P.path([(a - w - .02, cam(0) + .062, -.06), (a - w - .02, cam(0) + .095, -.06), (a - w - .02, cam(0) + .095, .06), (a - w - .02, cam(0) + .062, .06)], .015, 3), .007, N, "brass", 8)
    for s, nm in ((1, "right"), (-1, "left")):
        N = S.node(f"companion door {nm}", (a - w - .012, (ys + yt) / 2, s * (d + .006)))
        with S.part(name=f"companion door {nm}", longest=.4):
            z0, z1 = s * .002, s * (d - .003)
            y1 = yt - .008
            boards([span(a - w - .010, a - w + .018, ys + .004, y1, z0 + (z1 - z0) * i / 3 + s * .001, z0 + (z1 - z0) * (i + 1) / 3 - s * .001) for i in range(3)], N, "teak", .003)
            boards([span(a - w + .018, a - w + .034, y, y + .06, s * .02, s * (d - .03)) for y in (ys + .05, y1 - .13)], N, "teak", .003)
        with S.part(name="companion door hinge"):
            for y in (ys + .10, yt - .12):
                P.sweep([(a - w - .012, y - .03, s * (d + .006)), (a - w - .012, y + .03, s * (d + .006))], .007, N, "brass", 8)
                boards([span(a - w - .0135, a - w - .010, y - .025, y + .025, s * (d - .10), s * (d + .004))], N, "brass", 0)
        if s > 0:
            with S.part(name="companion door knob"):
                S.lathe([(0, 0), (.010, 0), (.008, -.016), (.017, -.026), (.017, -.036), (.010, -.042), (0, -.043)], (a - w - .010, (ys + yt) / 2 + .03, .05), N, "brass", "X", 16)


def winch():
    """the seine winch: a shaft across the boat with a warping head at each end, spur gear, clutch and band brake between two cast cheeks; an upright shaft from the engine room ends in its gear case"""
    x, z = .14, 0
    y = D(x) + .50
    yb = D(x)
    with S.part(name="winch cheek", longest=.4):
        for s in (1, -1):
            pr = [(x - .20, yb - .01), (x + .20, yb - .01), (x + .18, yb + .10), (x + .085, y - .02), (x + .080, y + .05), (x + .035, y + .085), (x - .035, y + .085), (x - .080, y + .05), (x - .085, y - .02), (x - .18, yb + .10)]
            hole = [(x + .06 * math.cos(t) * 1.0, yb + .20 + .07 * math.sin(t)) for t in [2 * PI * i / 16 for i in range(16)]]
            side(pr, [hole], s * .36, s * .40, "", "winch_paint", .008)
        boards([span(x - .24, x + .24, yb - .035, yb + .004, s * .31, s * .47) for s in (1, -1)], "", "teak", .006)
        for q in (-.12, .12):
            P.sweep([(x + q, yb + .10, -.37), (x + q, yb + .10, .37)], .016, "", "winch_paint", 10)
        heads([((x + q, yb + .004, s * u), (0, 1, 0)) for q in (-.17, .17) for s in (1, -1) for u in (.335, .435)], .014, "", "iron")
    N = S.node("winch shaft", (x, y, 0))
    with S.part(name="winch shaft"):
        P.sweep([(x, y, -.74), (x, y, .74)], .024, N, "steel", 14)
        for s in (1, -1):
            S.lathe([(r, h * s) for r, h in [(0, .44), (.135, .44), (.145, .450), (.142, .465), (.105, .505), (.088, .560), (.090, .620), (.112, .665), (.128, .680), (.128, .692), (.110, .700), (.040, .702), (.034, .725), (0, .727)]], (x, y, 0), N, "winch_iron", "Z", 40)
            for k in range(6):   # the whelps that grip the rope
                a = 2 * PI * k / 6
                P.sweep([(x + r * math.cos(a), y + r * math.sin(a), s * h) for r, h in ((.142, .462), (.108, .505), (.092, .560), (.094, .620), (.114, .664))], .011, N, "winch_iron", 6)
        spur(N, x, y, .165, .20, 40, .185, "winch_iron")
        S.lathe([(0, -.22), (.11, -.22), (.115, -.215), (.115, -.155), (.11, -.15), (0, -.15)], (x, y, 0), N, "steel", "Z", 36)
    yp = y - .2375
    N = S.node("winch pinion", (x, yp, 0))
    with S.part(name="winch pinion"):
        spur(N, x, yp, .165, .20, 10, .0525, "winch_iron")
        P.sweep([(x, yp, -.30), (x, yp, .34)], .016, N, "steel", 12)
    with S.part(name="winch gear case", longest=.4):      # bevel wheels in it: the upright shaft from the engine room ends here
        pr = [(x + .085 * math.cos(t), yp + .085 * math.sin(t)) for t in [PI * i / 10 for i in range(11)]] + [(x - .085, yb - .01), (x + .085, yb - .01)]
        side(pr, [], -.07, .07, "", "winch_paint", .010)
        boards([span(x - .13, x + .13, yb - .012, yb + .014, -.11, .11)], "", "winch_paint", .004)
        heads([((x + q, yb + .014, u), (0, 1, 0)) for q in (-.11, .11) for u in (-.09, .09)], .011, "", "iron")
    with S.part(name="winch brake band"):
        P.sweep([(x + .121 * math.cos(t), y + .121 * math.sin(t), -.185) for t in [PI * (-.30 + 1.6 * i / 22) for i in range(23)]], .006, "", "iron", 6)
        P.sweep([(x + .121 * math.cos(-.3 * PI), y + .121 * math.sin(-.3 * PI), -.185), (x + .16, yb + .19, -.185)], .006, "", "iron", 6)
    for nm, zz, xx in (("winch clutch lever", .275, x - .12), ("winch brake lever", -.185, x + .12)):
        N = S.node(nm, (xx, yb + .10, zz))
        with S.part(name=nm):
            s = -1 if xx < x else 1
            S.lathe([(0, -.022), (.026, -.022), (.028, -.018), (.028, .018), (.026, .022), (0, .022)], (xx, yb + .10, zz), N, "iron", "Z", 18)
            P.sweep([(xx + s * .015, yb + .11, zz), (xx + s * .10, yb + .36, zz), (xx + s * .17, yb + .62, zz)], [.013, .012, .011], N, "iron", 10)
            pole([(xx + s * .17, yb + .62, zz), (xx + s * .203, yb + .74, zz)], .016, N, "ash", 12)


def spur(N, x, y, z0, z1, teeth, r, mat):
    """a spur wheel round Z with real teeth; r = its pitch circle"""
    m = 2 * r / teeth
    pr = []
    for i in range(teeth):
        a = 2 * PI * i / teeth
        for q, rr in ((-.30, r - 1.2 * m), (-.20, r + .9 * m), (.20, r + .9 * m), (.30, r - 1.2 * m)):
            pr.append((x + rr * math.cos(a + q * 2 * PI / teeth), y + rr * math.sin(a + q * 2 * PI / teeth)))
    holes = [[(x + r * .55 * math.cos(b) + r * .20 * math.cos(t), y + r * .55 * math.sin(b) + r * .20 * math.sin(t)) for t in [2 * PI * i / 12 for i in range(12)]] for b in [2 * PI * k / 5 for k in range(5)]] if teeth > 20 else []
    side(pr, holes, z0, z1, N, mat, 0)


def rig():
    """mast through the deck to the keelson, stays, a boom for the catch with its lift, tackle and hook"""
    yd = D(MX)
    TOP = 8.05
    r = lambda y: .098 - .040 * max(0, (y - 3.2) / 4.85) ** 1.3
    with S.part(name="mast", longest=.6):
        ys = [.62, 1.4, 2.2, 3.0, 4.0, 5.0, 6.0, 7.0, 7.6, TOP]
        pole([(MX, y, 0) for y in ys], [r(y) for y in ys], "", "spar", 20)
        S.lathe([(0, 0), (.070, 0), (.078, .010), (.078, .030), (.055, .050), (0, .056)], (MX, TOP, 0), "", "white_wood", "Y", 24)
    with S.part(name="mast collar"):
        S.lathe([(.096, -.10), (.19, -.10), (.19, .012), (.165, .045), (.125, .070), (.112, .130), (.104, .134), (.096, .134)], (MX, yd, 0), "", "canvas_dark", "Y", 28)
        P.ring([(.112, -.010), (.121, 0), (.112, .010)], (MX, yd + .108, 0), "", "rope", "Y", 24)
    bandy = {"boom": 4.05, "lift": 7.30, "stay": 7.55}
    with S.part(name="mast band"):
        for y in (4.00, 4.12, 7.30, 7.55):
            q = r(y)
            P.ring([(q - .004, -.025), (q + .009, -.025), (q + .009, .025), (q - .004, .025)], (MX, y, 0), "", "galv", "Y", 24)
        # the pin the boom swings on
        P.sweep([(BX, 3.97, 0), (BX, 4.15, 0)], .013, "", "galv", 10)
        for y in (4.00, 4.12):
            boards([span(BX - .02, MX - .085, y - .010, y + .010, -.030, .030)], "", "galv", .003)
        boards([span(BX - .02, MX - .055, 7.29, 7.31, -.022, .022)], "", "galv", .003)
    # shrouds and forestay: wire, a turnbuckle and a chain plate each
    ends = []
    for s in (1, -1):
        for x in (2.02, 2.62):
            ends.append(((MX, 7.55, s * .05), (x, RAIL(x) + .06, s * (L.beam(x) - .03))))
    fx = 5.74
    ends.append(((MX + .05, 7.55, 0), (fx, RAIL(5.6) + .16, 0)))
    with S.part(name="stay wire", longest=1.2):
        for a, b in ends:
            a, b = V(a), V(b)
            d = (b - a).normalized()
            P.sweep([a, a.lerp(b, .5), b - d * .30], .006, "", "wire", 6)
    with S.part(name="turnbuckle"):
        for a, b in ends:
            a, b = V(a), V(b)
            d = (b - a).normalized()
            P.sweep([b - d * .32, b - d * .27, b - d * .265, b - d * .10, b - d * .095, b], [.007, .008, .016, .016, .008, .008], "", "galv", 8)
    with S.part(name="chain plate"):
        for a, b in ends[:4]:
            s = 1 if b[2] > 0 else -1
            x = b[0]
            z = L.beam(x)
            boards([span(x - .022, x + .022, L.sheer(x) + .02, RAIL(x) + .08, s * (z - .040), s * (z - .032))], "", "galv", .002)
        boards([span(fx - .06, fx + .10, RAIL(5.6) + .02, RAIL(5.6) + .19, -.008, .008)], "", "galv", .002)
    # the boom: heel fitting on the pin, spar, band at its end; the lift from masthead to end lies in the same swing
    N = S.node("boom", (BX, 4.06, 0))
    ang = math.radians(24)
    d = V((-math.cos(ang), math.sin(ang), 0))
    o = V((BX, 4.06, 0))
    LB = 2.95
    with S.part(name="boom", longest=.6):
        pole([o + d * (.16 + (LB - .16) * i / 8) for i in range(9)], [.050, .054, .057, .058, .058, .056, .052, .048, .043], N, "spar", 16)
    with S.part(name="boom iron"):
        P.ring([(.0145, -.030), (.030, -.030), (.030, .030), (.0145, .030)], o, N, "galv", "Y", 18)
        bar([o + d * .028, o + d * .12], .030, .050, N, "galv", up=(0, 1, 0), bevel=.004)
        P.sweep([o + d * .11, o + d * .26], [.055, .056], N, "galv", 16)
        P.sweep([o + d * (LB - .16), o + d * (LB - .10)], [.052, .051], N, "galv", 16)
    tip = o + d * (LB - .13)
    m = V((BX, 7.30, 0))
    with S.part(name="boom lift", longest=1.0):
        e = (m - tip).normalized()
        up = tip + V((0, .052, 0))
        P.sweep([up, up.lerp(m, .33), up.lerp(m, .66), m], .009, N, "rope", 6, uv="strip")
        P.ring([(.012, -.012), (.026, -.012), (.026, .012), (.012, .012)], m, N, "galv", "Y", 14)
    # the tackle under its end: two blocks, the fall, a hook; the fall goes along the boom to a cleat at its heel
    top = tip + V((0, -.052, 0))
    h1, h2 = top.y - .17, 3.55
    with S.part(name="tackle block"):
        for y in (h1, h2):
            for s in (1, -1):
                S.lathe([(0, 0), (.040, 0), (.055, .006 * s), (.055, .014 * s), (.040, .020 * s), (0, .020 * s)], (tip.x, y, s * .013), N, "ash", "Z", 20)
            S.cyl(.045, .022, (tip.x, y, 0), N, "bronze", "Z", 20, .002)
        P.sweep([(tip.x, h1 + .05, 0), (tip.x, top.y, 0)], .009, N, "galv", 8)
        P.sweep([(tip.x, h2 - .05, 0), (tip.x, h2 - .10, 0)], .009, N, "galv", 8)
        P.sweep(P.path([(tip.x, h2 - .09, 0), (tip.x, h2 - .15, 0), (tip.x - .045, h2 - .20, 0), (tip.x - .01, h2 - .255, 0), (tip.x + .045, h2 - .225, 0), (tip.x + .05, h2 - .18, 0)], .03, 4), .011, N, "galv", 8)
    with S.part(name="tackle rope", longest=1.0):
        for q in (-.042, .042):
            P.sweep([(tip.x + q, h1, 0), (tip.x + q, (h1 + h2) / 2, .003), (tip.x + q, h2, 0)], .007, N, "rope", 6, uv="strip")
        a, b = V((tip.x + .045, h1 + .01, 0)), o + d * .55 + V((0, -.075, .0))
        P.sweep([a, a.lerp(b, .5) + V((0, -.05, 0)), b], .007, N, "rope", 6, uv="strip")
        c = o + d * .55
        P.sweep([c + V((.05 * math.cos(2 * PI * i / 10) * (1 - .02 * i), -.082 - .0 + .012 * math.sin(4 * PI * i / 10), .030 * math.sin(2 * PI * i / 10))) for i in range(21)], .007, N, "rope", 6, uv="strip")
    with S.part(name="boom cleat"):
        c = o + d * .55 + V((0, -.062, 0))
        P.sweep([c + d * -.085 + V((0, -.030, 0)), c + V((0, -.022, 0)), c + d * .085 + V((0, -.030, 0))], [.006, .011, .006], N, "galv", 8)
        P.sweep([c + V((0, .012, 0)), c + V((0, -.022, 0))], .012, N, "galv", 8)
    # white lamp before the mast
    nav((MX + .17, 5.30, 0), "mast", "glass_clear")
    with S.part(name="mast lamp bracket"):
        boards([span(MX + .07, MX + .24, 5.285, 5.301, -.055, .055), span(MX + .07, MX + .085, 5.18, 5.29, -.03, .03)], "", "white_wood", .003)
    print("PACK boom end", [round(q, 3) for q in tip], "hook", round(h2 - .26, 3))
