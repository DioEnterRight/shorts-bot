"""ward_locker.py: a steel bedside cupboard full of medicine: a drawer that slides, a door that swings on two pin hinges, a middle shelf, tube legs in rubber shoes, a top with a bent gallery rail, a folded towel
and a steel tumbler; inside, own-brand cartons, foil strips and syrup bottles. Output ward_locker_mesh.js; module lib/hi/props/ward_locker.js."""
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
rng = np.random.default_rng(4)
RAD = math.pi / 180

# ── the cabinet: pressed panels round two shelves, a framed front ──
with S.part(name="cupboard walls", longest=.09):
    for s in (-1, 1):
        S.box(.010, .652, .372, (s * .203, .446, -.004), "", "paint", .0034)
    S.box(.400, .652, .008, (0, .446, -.188), "", "paint", .0024)
with S.part(name="cupboard floor", longest=.09):
    S.box(.400, .014, .372, (0, .127, -.004), "", "paint", .0034)
with S.part(name="upper floor", longest=.09):
    S.box(.398, .010, .368, (0, .610, -.004), "", "paint", .0028)
with S.part(name="middle shelf", longest=.09):
    S.box(.397, .007, .330, (0, .369, -.020), "", "paint", .0024)
    S.box(.397, .016, .006, (0, .3645, .146), "", "paint", .0024)
with S.part(name="front frame", longest=.09):
    for s in (-1, 1):
        S.box(.020, .652, .010, (s * .198, .446, .1865), "", "paint", .0034)
    for y, h in ((.1305, .021), (.6100, .022), (.7610, .022)):
        S.box(.376, h, .010, (0, y, .1865), "", "paint", .0034)
with S.part(name="corner beads"):
    for sx in (-1, 1):
        for sz, z in ((1, .1905), (-1, -.1905)):
            P.sweep([(sx * .2065, .122, z), (sx * .2065, .772, z)], .0052, "", "paint", 12, step=.06)
with S.part(name="side ribs"):
    for s in (-1, 1):
        for y0, y1 in ((.175, .565),):
            P.sweep([(s * .2082, y0 + (y1 - y0) / 2 + v, u - .004) for u, v in P.rounded(.130, (y1 - y0) / 2, .030, 0, 6)], .0028, "", "paint", 8, closed=True, step=.06)

# ── the top: a pressed slab with a rounded lip, a bent rail on three sides ──
with S.part(name="locker top", longest=.08):
    Q.rect_shell(.228, .208, .018, [(.010, 0), (.003, .001), (0, .005), (0, .014), (.002, .018), (.006, .0198), (.012, .020)], (0, .772, 0), "", "paint")
with S.part(name="gallery rail"):
    rail = P.path([(-.214, .826, .120), (-.214, .826, -.194), (.214, .826, -.194), (.214, .826, .120)], .030, 8)
    P.sweep(rail, .0062, "", "steel", 14, step=.05)
    for x, z in ((-.214, .120), (.214, .120), (-.214, -.050), (.214, -.050), (-.190, -.194), (0, -.194), (.190, -.194)):
        S.cyl(.0046, .036, (x, .808, z), "", "steel", "Y", 14, .0006)
        S.cyl(.0090, .004, (x, .7935, z), "", "steel", "Y", 20, .001)
    for s in (-1, 1):
        S.lathe([(0, -.008), (.0064, -.006), (.0080, 0), (.0064, .006), (0, .008)], (s * .214, .826, .126), "", "steel", "Z", 20)

# ── legs ──
for sx in (-1, 1):
    for sz in (-1, 1):
        with S.part(name="legs", longest=.06):
            S.box(.028, .105, .028, (sx * .190, .0705, sz * .170), "", "paint", .007, seg=4)
        with S.part(name="leg shoes"):
            S.lathe([(0, 0), (.017, 0), (.0205, .003), (.021, .014), (.0180, .022), (0, .022)], (sx * .190, 0, sz * .170), "", "rubber", "Y", 24)
with S.part(name="leg braces"):
    for s in (-1, 1):
        P.sweep([(s * .190, .050, -.170), (s * .190, .050, .170)], .0062, "", "paint", 10)
    P.sweep([(-.190, .050, -.170), (.190, .050, -.170)], .0062, "", "paint", 10)

# ── the drawer ──
D = S.node("locker drawer", (0, .680, .190), alone=True)
with S.part(name="drawer front", longest=.06):
    S.box(.3725, .1225, .012, (0, .6815, .1975), D, "paint", .0038)
    P.sweep([(u, .6815 + v, .2040) for u, v in P.rounded(.170, .047, .016, 0, 6)], .0024, D, "paint", 8, closed=True, step=.05)
with S.part(name="drawer handle"):
    for s in (-1, 1):
        S.lathe([(0, .203), (.0085, .203), (.0090, .205), (.0050, .208), (.0044, .221), (.0060, .224), (0, .225)], (s * .048, .668, 0), D, "steel", "Z", 24)
    P.sweep(P.path([(-.062, .668, .2225), (-.052, .668, .2255), (.052, .668, .2255), (.062, .668, .2225)], .008, 6), .0046, D, "steel", 14)
with S.part(name="drawer number"):
    S.box(.052, .034, .004, (0, .710, .2045), D, "steel", .0016)
    for s in (-1, 1):
        S.screw((s * .019, .710, .2068), .0028, D, "steel", "Z", turn=float(rng.uniform(0, 180)))
with S.part(name="drawer box", longest=.07):
    S.box(.352, .005, .340, (0, .6255, .022), D, "paint", .0012)
    for s in (-1, 1):
        S.box(.006, .066, .340, (s * .173, .6580, .022), D, "paint", .0022)
        P.sweep([(s * .173, .6920, -.146), (s * .173, .6920, .188)], .0036, D, "paint", 10)
    S.box(.352, .066, .006, (0, .6580, -.147), D, "paint", .0022)

# ── the door: hung on the left, pressed ribs for air, a round knob ──
H = S.node("cupboard door", (-.189, .369, .2040), alone=True)
with S.part(name="door leaf", longest=.08):
    S.box(.3745, .4555, .012, (.0005, .3705, .1975), H, "paint", .0038)
    P.sweep([(u + .0005, .3705 + v, .2040) for u, v in P.rounded(.158, .200, .024, 0, 6)], .0028, H, "paint", 8, closed=True, step=.06)
with S.part(name="door ribs"):
    for k in range(5):
        P.sweep([(-.070, .505 - k * .017, .2038), (.070, .505 - k * .017, .2038)], .0042, H, "paint", 10, step=.05)
with S.part(name="door knob"):
    S.lathe([(0, .203), (.0130, .203), (.0135, .2055), (.0075, .208), (.0060, .216), (.0115, .221), (.0130, .227), (.0100, .2325), (0, .234)], (.150, .355, 0), H, "steel", "Z", 32)
    S.screw((.150, .355, .2343), .0036, H, "steel", "Z", turn=64)
with S.part(name="hinges"):
    for y in (.200, .540):
        S.cyl(.0056, .060, (-.189, y, .2050), H, "steel", "Y", 18, .0012)
        for dy in (-.0335, .0335):
            S.lathe([(0, -.004), (.0042, -.0032), (.0050, .0006), (.0030, .004), (0, .0045)], (-.189, y + dy, .2050), H, "steel", "Y", 16)


# ── inside: medicine ──
def carton(name, mat, w, h, d, x, y, z, turn=0.0):
    with S.part(name=name):
        S.box(w, h, d, (x, y + h / 2, z), "", mat, .0022, rot=[("Y", turn)] if turn else None)


# bottom shelf (y .134): syrup bottles at the back and right, cartons left
SYRUP = [(.060, -.090, .030, .150, "amber"), (.130, -.060, .030, .150, "amber"), (.150, .045, .026, .122, "dark"), (.070, .030, .026, .122, "amber"), (.005, -.100, .028, .136, "dark")]
for x, z, r, h, m in SYRUP:
    with S.part(name="syrup bottles"):
        S.lathe([(0, 0), (r * .86, 0), (r, .004), (r, h * .66), (r * .93, h * .72), (r * .42, h * .80), (r * .36, h * .83), (r * .36, h * .91), (0, h * .91)], (x, .134, z), "", m, "Y", 32)
        Q.fluted((x, .134 + h * .885, z), r * .43, h * .115, "", "plastic", 24, .06)
carton("carton 1", "card_a", .100, .150, .055, -.130, .134, -.100, 6)
carton("carton 2", "card_b", .090, .120, .050, -.120, .134, -.020, -9)
carton("carton 3", "card_c", .110, .045, .080, -.115, .134, .080, 7)
carton("carton 4", "card_d", .080, .035, .070, -.112, .179, .082, -8)
# middle shelf (y .3725): cartons, strips, a kidney bowl of cotton
carton("carton 5", "card_d", .105, .140, .050, -.135, .3725, -.110, -5)
carton("carton 6", "card_a", .075, .100, .045, -.040, .3725, -.115, 8)
carton("carton 7", "card_c", .095, .110, .060, .070, .3725, -.105, -4)
carton("carton 8", "card_b", .120, .040, .075, -.105, .3725, .035, 10)
carton("carton 9", "card_a", .085, .038, .065, -.100, .4125, .032, -6)
for x, z, r, h, m in ((.158, -.085, .024, .105, "amber"), (.150, .010, .022, .095, "dark"), (.020, -.040, .022, .100, "amber")):
    with S.part(name="syrup bottles"):
        S.lathe([(0, 0), (r * .86, 0), (r, .004), (r, h * .66), (r * .93, h * .72), (r * .42, h * .80), (r * .36, h * .83), (r * .36, h * .91), (0, h * .91)], (x, .3725, z), "", m, "Y", 28)
        Q.fluted((x, .3725 + h * .885, z), r * .43, h * .115, "", "plastic", 22, .06)


def strips(name, node_, x, y, z, turn, k):
    """foil blister strips, one over the other"""
    with S.part(name=name):
        for i in range(k):
            a = turn + float(rng.uniform(-16, 16))
            cx, cz = x + float(rng.uniform(-.008, .008)), z + float(rng.uniform(-.008, .008))
            yy = y + .0007 + i * .0052
            S.box(.094, .0012, .042, (cx, yy, cz), node_, "foil", .0004, rot=[("Y", a)])
            c, s = math.cos(a * RAD), math.sin(a * RAD)
            for u in range(5):
                for v in (-1, 1):
                    du, dv = (u - 2) * .0175, v * .0100
                    S.lathe([(0, 0), (.0060, 0), (.0052, .0022), (.0028, .0038), (0, .0042)], (cx + du * c + dv * s, yy + .0006, cz - du * s + dv * c), node_, "blister" if (u + v + i) % 3 else "pill", "Y", 10)


strips("strips on the shelf", "", .085, .3725, .075, 14, 3)
# in the drawer (floor .628): strips, a thermometer in its case, a roll of bandage, a small jar
strips("strips", D, -.095, .628, .055, -20, 3)
strips("strips", D, -.070, .628, -.075, 33, 2)
with S.part(name="thermometer"):
    P.sweep([(.020, .6330, .105), (.150, .6330, .070)], .0046, D, "glass_th", 14)
    P.sweep([(.032, .6330, .1017), (.142, .6330, .0722)], .0011, D, "red", 8)
    P.sweep([(.0195, .6330, .1051), (.036, .6330, .1007)], .0049, D, "steel", 14)
    P.sweep([(.146, .6330, .0711), (.154, .6330, .0689)], .0052, D, "steel", 14)
with S.part(name="bandage roll"):
    S.lathe([(0, 0), (.0075, 0), (.0080, .001), (.0250, .001), (.0265, .003), (.0265, .044), (.0250, .046), (.0080, .046), (.0075, .047), (0, .047)], (.095, .628, -.070), D, "bandage", "Y", 36)
with S.part(name="ointment tin"):
    S.lathe([(0, 0), (.029, 0), (.031, .002), (.031, .016), (.0322, .017), (.0322, .026), (.029, .028), (0, .0285)], (.040, .628, -.030), D, "tin", "Y", 36)

# ── on the top (face .792): a folded towel and a steel tumbler ──
with S.part(name="folded towel", longest=.03):
    for i, (w, d, h, y, dx, dz, a) in enumerate(((.108, .082, .0105, .7925, 0, 0, 0), (.107, .081, .0100, .8030, .001, .0015, 1.6), (.104, .079, .0095, .8130, -.0015, -.001, -1.4))):
        Q.rect_shell(w, d, .016, [(.008, 0), (.002, .0012), (0, h * .35), (0, h * .65), (.002, h - .0012), (.008, h)], (-.085 + dx, y, -.040 + dz), "", "towel", n=6)
with S.part(name="steel tumbler"):
    S.lathe([(0, .001), (.0250, 0), (.0262, .0015), (.0322, .098), (.0338, .100), (.0340, .1025), (.0325, .104), (.0308, .1022), (.0248, .006), (.0230, .0045), (0, .0045)], (.115, .792, .060), "", "steel", "Y", 48)
    P.ring([(.0272 + .0009 * math.cos(a * math.pi / 3), .0009 * math.sin(a * math.pi / 3)) for a in range(6)], (.115, .813, .060), "", "steel", "Y", 48)

Q.soften()
P.bounds()
S.write(OUT / "ward_locker_mesh.js", longest=.08, reach=.05, rays=12)
