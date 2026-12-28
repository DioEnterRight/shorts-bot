"""bank.py: a small one-storey American town bank of 1901 (HABS GA-2218, Plains Bank): 7.01 x 13.72 m brick, three front bays in a round-arched blind arcade, date panel, corbelled cornice, tin canopy
on posts, side and rear sash windows, double doors; inside a banking room with a marble counter and cage, a vault with deposit boxes and a safe, a back office with a fireplace. Front +Z, y 0 the pavement.
Output bank_mesh.js; module lib/en/props/bank.js. Facts: models/proof/bank/rounds.md."""
import math
import random
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from hb_parts import text

OUT = Path(sys.argv[-1])
S.reset()
g = random.Random(19)
HX, T, D = 3.505, .33, 13.72            # half width, wall, depth: the front face at z = 0, the back face at -D
IX, FL, CE = HX - T, .12, 4.39          # inside half width, floor, ceiling
PF, PS0, PS1 = 6.86, 5.62, 5.12         # parapet: front; sides at the front and at the back
BAYS = (-2.17, 0.0, 2.17)               # the three front bays: door, window, window
SP, RI = 2.86, .78                      # arch: springing line, inner radius


def B(x0, x1, y0, y1, z0, z1, mat, node="", bevel=.004, seg=1, rot=None):
    return S.box(x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), node, mat, bevel, rot, seg)


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def notched(x0, x1, y0, y1, *cuts):
    """the outline of a wall from x0 to x1 with openings cut up from its foot, left to right; a cut is (a, b, top) or ("arch", centre)"""
    out = [(x0, y0)]
    for c in cuts:
        if c[0] == "arch":
            out += [(c[1] - RI, y0)] + [(c[1] + RI * math.cos(math.pi * (1 - i / 20)), SP + RI * math.sin(math.pi * i / 20)) for i in range(21)] + [(c[1] + RI, y0)]
        else:
            out += [(c[0], y0), (c[0], c[2]), (c[1], c[2]), (c[1], y0)]
    return out + [(x1, y0), (x1, y1), (x0, y1)]


DOOR = (BAYS[0] - .66, BAYS[0] + .66, FL, 2.26)
WINS = [(cx - .6, cx + .6, .55, 2.80) for cx in BAYS[1:]]
OPEN_F = [DOOR, *WINS]

# ---- front wall: two brick skins, the outer one cut with the three arcades
with S.part(name="front wall", longest=1.2):
    S.plate(notched(-HX, HX, 0, PF, *[("arch", cx) for cx in BAYS]), [], .07, (0, 0, -.07), "", "brick", .004, seg=1)
    S.plate(rect(-HX, HX, 0, PF), [rect(*o) for o in OPEN_F], T - .07, (0, 0, -T), "", "brickdark", .003, seg=1)
with S.part(name="front plaster", longest=1.2):
    S.plate(notched(-IX, IX, FL, CE, (DOOR[0], DOOR[1], DOOR[3])), [rect(*o) for o in WINS], .016, (0, 0, -T - .016), "", "plaster", 0)

# three rings of header bricks over each arcade, painted
for k, cx in enumerate(BAYS):
    with S.part(name=f"arch {k + 1}", longest=2.4):
        for ring in range(3):
            r = RI + .042 + ring * .083
            n = int(math.pi * r / .072)
            for i in range(n):
                a = math.pi * (i + .5) / n
                S.box(.078, math.pi * r / n - .007, .05 + .004 * ring, (cx + r * math.cos(a), SP + r * math.sin(a), .006 + g.uniform(-.0015, .0015)), "", "paint", .004, [("Z", math.degrees(a))], 1)

# pilasters, the dentil course, two corbel courses and the coping
with S.part(name="front trim", longest=1.4):
    for s in (-1, 1):
        B(min(s * HX, s * (HX - .22)), max(s * HX, s * (HX - .22)), 0, 6.42, -.02, .045, "brick")
    n = 48
    for i in range(n):
        x = -HX + .06 + (2 * HX - .12) * i / (n - 1)
        B(x - .036, x + .036, 6.42, 6.60, -.02, .075, "brick", bevel=.005)
    B(-HX, HX, 6.60, 6.68, -.05, .09, "brick")
    B(-HX - .01, HX + .01, 6.68, 6.75, -.07, .115, "brick")
    B(-HX - .02, HX + .02, PF, PF + .085, -T - .035, .09, "stone", bevel=.012, seg=2)

# the long panel, the date panel and the sign
with S.part(name="front panels", longest=1.0):
    B(-2.5, 2.5, 4.50, 4.76, -.02, .022, "stone", bevel=.008)
    S.plate(P.rounded(1.75, .34, .13, 5.86, 5), [], .035, (0, 0, -.008), "", "paint", .006, seg=1)
    for y in (5.47, 6.25):
        B(-1.78, 1.78, y - .025, y + .025, -.02, .05, "brick", bevel=.008)
    for i, ch in enumerate("1901"):
        text(ch, .52, (-.93 + .62 * i, 5.86, .027), "", "paintdark", .02)
with S.part(name="bank sign", longest=1.0):
    cx = BAYS[0]
    B(cx - .62, cx + .62, 2.44, 2.79, -.075, -.045, "sign", bevel=.006)
    for y in (2.455, 2.775):
        B(cx - .62, cx + .62, y - .012, y + .012, -.05, -.032, "gold", bevel=.003)
    text("BANK", .25, (cx, 2.615, -.045), "", "signgold", .008, space=1.25)

# ---- side walls, rear wall
U4 = [2.3, 5.3, 8.3, 11.4]              # the four windows of the east side, metres back from the front face
WW, WS, WH, RISE = .95, 1.05, 2.82, .11


def seg_arch(c, w=WW, y=WH, rise=RISE, n=10):
    """the head of a segmental opening, right to left"""
    R = (w * w / 4 + rise * rise) / (2 * rise)
    a = math.asin(w / 2 / R)
    return [(c + R * math.sin(a - 2 * a * i / n), y - (R - rise) + R * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]


def sidewall(name, x, holes, mat):
    # local u = metres back from the front; turned a quarter it runs along -z, its thickness along +x from x
    top = [(D - T, PS1), (T, PS0)]
    with S.part(name=name, longest=1.2):
        S.plate([(T, 0), (D - T, 0), *top], holes, T, (x, 0, 0), "", mat, .004, [("Y", 90)], seg=1)
        for k in range(14):             # the coping, laid in lengths down the slope
            u0, u1 = T + (D - 2 * T) * k / 14, T + (D - 2 * T) * (k + 1) / 14
            y = PS0 + (PS1 - PS0) * ((u0 + u1) / 2 - T) / (D - 2 * T)
            S.box(T + .06, .07, u1 - u0 - .006, (x + T / 2, y + .03, -(u0 + u1) / 2), "", "stone", .008, [("X", -math.degrees(math.atan((PS0 - PS1) / (D - 2 * T))))], 1)


east = [[(u - WW / 2, WS), (u + WW / 2, WS), *seg_arch(u)] for u in U4]
sidewall("wall E brick", -HX, east, "brickside")
sidewall("wall W brick", HX - T, [], "brickside")
with S.part(name="wall E plaster", longest=1.2):
    S.plate(rect(T + .016, D - T - .016, FL, CE), east, .016, (-IX, 0, 0), "", "plaster", 0, [("Y", 90)])
with S.part(name="wall W plaster", longest=1.4):
    S.plate(rect(T + .016, D - T - .016, FL, CE), [], .016, (IX - .016, 0, 0), "", "plaster", 0, [("Y", 90)])

# rowlock heads (two rows) and concrete lug sills over and under the side windows
for k, u in enumerate(U4):
    with S.part(name=f"wall E head {k + 1}", longest=2.4):
        R = (WW * WW / 4 + RISE * RISE) / (2 * RISE)
        for ring in range(2):
            r = R + .058 + ring * .112
            a0 = math.asin((WW / 2 + .02) / R)
            n = int(2 * a0 * r / .074)
            for i in range(n):
                a = -a0 + 2 * a0 * (i + .5) / n
                S.box(.066, .105, .045, (-HX - .004 + g.uniform(-.0015, .0015), WH - (R - RISE) + r * math.cos(a), -u + r * math.sin(a)), "", "brick", .004, [("X", math.degrees(a))], 1)
        B(-HX - .05, -HX + .1, WS - .095, WS, -u - WW / 2 - .09, -u + WW / 2 + .09, "stone", bevel=.01, seg=2)

# S-shaped tie-rod ends at the ceiling line, east side and rear
with S.part(name="wall E tie rods", longest=2.4):
    for u in (.9, 3.8, 6.8, 9.85, 12.9):
        pts = [(-HX - .022, CE + .05 + .13 * math.sin(t), -u + .085 * math.sin(2 * t)) for t in [-math.pi / 2 + math.pi * i / 20 for i in range(21)]]
        P.sweep(pts, .016, "", "iron", 8)
        S.cyl(.032, .025, (-HX - .02, CE + .05, -u), "", "iron", "X", 10, .004)

RW = (1.45, 2.40, WS, WH)                # the rear window, west bay
RD = (-2.60, -1.60, FL, 2.30)            # the rear door, east bay
with S.part(name="rear wall", longest=1.2):
    S.plate(rect(-HX, HX, 0, PS1), [rect(*RW[:2], RW[2], RW[3]), rect(*RD)], T, (0, 0, -D), "", "brickside", .004, seg=1)
    B(-HX - .02, HX + .02, PS1, PS1 + .075, -D - .035, -D + T + .035, "stone", bevel=.012, seg=2)
with S.part(name="rear plaster", longest=1.2):
    S.plate(notched(-IX, IX, FL, CE, (RD[0], RD[1], RD[3])), [rect(*RW)], .016, (0, 0, -D + T), "", "plaster", 0)
with S.part(name="rear lintels", longest=1.4):
    for o in (RW, RD):
        B(o[0] - .1, o[1] + .1, o[3], o[3] + .15, -D - .012, -D + .04, "stone", bevel=.008)
    B(RW[0] - .09, RW[1] + .09, WS - .095, WS, -D - .05, -D + .1, "stone", bevel=.01, seg=2)
    B(RD[0] - .08, RD[1] + .08, 0, FL, -D - .3, -D, "concrete", bevel=.01)


# ---- windows. u along the wall, y up, d out of the wall; to() puts a box into the world
def window(to, c, y0, y1, w, hung, tag):
    def b(u0, u1, v0, v1, d0, d1, mat, bevel=.003):
        (ax, ay, az), (bx, by, bz) = to(c + u0, v0, d0), to(c + u1, v1, d1)
        B(min(ax, bx), max(ax, bx), min(ay, by), max(ay, by), min(az, bz), max(az, bz), mat, bevel=bevel)
    F = .065
    with S.part(name=tag, longest=2.9):
        b(-w / 2, -w / 2 + F, y0, y1, -.07, .03, "trim")
        b(w / 2 - F, w / 2, y0, y1, -.07, .03, "trim")
        b(-w / 2 + F, w / 2 - F, y1 - F, y1, -.07, .03, "trim")
        b(-w / 2 + F, w / 2 - F, y0, y0 + F, -.07, .045, "trim")
        ym = (y0 + y1) / 2
        inner = w / 2 - F
        if hung:                                        # two sashes of four lights, the upper one in front
            for v0, v1, d in ((y0 + F, ym + .02, -.04), (ym - .02, y1 - F, -.008)):
                for s in (-1, 1):
                    b(min(s * inner, s * (inner - .045)), max(s * inner, s * (inner - .045)), v0, v1, d - .018, d + .018, "trim")
                b(-inner + .045, inner - .045, v0, v0 + .05, d - .018, d + .018, "trim")
                b(-inner + .045, inner - .045, v1 - .04, v1, d - .018, d + .018, "trim")
                b(-.012, .012, v0 + .05, v1 - .04, d - .012, d + .012, "trim", .002)
                b(-inner + .045, inner - .045, (v0 + v1) / 2 - .012, (v0 + v1) / 2 + .012, d - .011, d + .011, "trim", .002)
                b(-inner + .03, inner - .03, v0 + .03, v1 - .025, d - .002, d + .002, "glass", 0)
            b(-.03, .03, ym - .005, ym + .035, -.06, -.048, "brass")
        else:                                           # one fixed sash of four lights
            b(-.028, .028, y0 + F, y1 - F, -.045, .0, "trim")
            b(-inner, -.028, ym - .026, ym + .026, -.044, -.002, "trim")
            b(.028, inner, ym - .026, ym + .026, -.044, -.002, "trim")
            b(-inner - .01, inner + .01, y0 + F - .01, y1 - F + .01, -.024, -.019, "glass", 0)
        b(-w / 2 - .03, w / 2 + .03, y0 - .035, y0, -T + .02, -.07, "oak")   # the window board inside


front_to = lambda u, v, d: (u, v, -.14 + d)
for i, cx in enumerate(BAYS[1:]):
    window(front_to, cx, .55, 2.80, 1.2, False, f"front window {i + 1}")
    with S.part(name=f"front sill {i + 1}", longest=2.4):
        B(cx - .66, cx + .66, .47, .55, -.2, -.02, "stone", bevel=.01, seg=2)
for k, u in enumerate(U4):
    window(lambda a, v, d, x=-HX + .16: (x - d, v, -a), u, WS, WH + .02, WW, True, f"wall E window {k + 1}")
    with S.part(name=f"wall E head board {k + 1}", longest=2.4):   # fills the segment over the square sash
        S.plate([(u - WW / 2, WH - .045), (u + WW / 2, WH - .045), *seg_arch(u)], [], .05, (-HX + .13, 0, 0), "", "trim", .002, [("Y", 90)], seg=1)
window(lambda a, v, d: (a, v, -D + .16 - d), (RW[0] + RW[1]) / 2, WS, WH, RW[1] - RW[0], True, "rear window")


# ---- doors: each leaf its own node, hung on its hinges
def frame_round(o, z0, z1, name):
    x0, x1, y0, y1 = o
    with S.part(name=name, longest=2.4):
        B(x0, x0 + .055, y0, y1, z0, z1, "trim")
        B(x1 - .055, x1, y0, y1, z0, z1, "trim")
        B(x0 + .055, x1 - .055, y1 - .055, y1, z0, z1, "trim")
        B(x0, x1, y0 - .03, y0, z0, z1 + .03, "stone", bevel=.006)


def leaf(node, x0, x1, y0, y1, z, out, pulls, lights=1):
    """a panelled leaf with glass above; out = +1 when its street face looks to +z; pulls = x of the handle"""
    with S.part(name=node, longest=1.9):
        for a, c in ((x0, x0 + .09), (x1 - .09, x1)):
            B(a, c, y0, y1, z - .024, z + .024, "door", node, .003)
        for v0, v1 in ((y0, y0 + .2), (y0 + .84, y0 + .98), (y1 - .11, y1)):
            B(x0 + .09, x1 - .09, v0, v1, z - .023, z + .023, "door", node, .003)
        B(x0 + .085, x1 - .085, y0 + .195, y0 + .845, z - .01, z + .01, "door", node, .002)
        B(x0 + .14, x1 - .14, y0 + .25, y0 + .79, z - .017, z + .017, "door", node, .014)
        B(x0 + .08, x1 - .08, y0 + .975, y1 - .105, z - .003, z + .003, "glass", node, 0)
        if lights == 4:
            B((x0 + x1) / 2 - .012, (x0 + x1) / 2 + .012, y0 + .98, y1 - .11, z - .012, z + .012, "door", node, .002)
            B(x0 + .09, x1 - .09, (y0 + 1.0 + y1) / 2 - .012, (y0 + 1.0 + y1) / 2 + .012, z - .012, z + .012, "door", node, .002)
        else:
            B(x0 + .03, x1 - .03, y0 + .025, y0 + .19, z + out * .024, z + out * .027, "brass", node, .001)
    with S.part(name=node + " handle", longest=2.4):
        for side in (out, -out):
            zf = z + side * .024
            for v in (y0 + .97, y0 + 1.19):
                S.cyl(.011, .05, (pulls, v, zf + side * .025), node, "brass", "Z", 10, .002)
            P.sweep([(pulls, y0 + .95, zf + side * .052), (pulls, y0 + 1.21, zf + side * .052)], .013, node, "brass", 10)
            S.cyl(.022, .008, (pulls, y0 + .84, zf + side * .004), node, "brass", "Z", 12, .002)


dx0, dx1 = DOOR[0] + .055, DOOR[1] - .055
mid = (dx0 + dx1) / 2
frame_round(DOOR, -.2, -.075, "front door frame")
S.node("front door L", (dx0 + .004, FL, -.159))
S.node("front door R", (dx1 - .004, FL, -.159))
leaf("front door L", dx0 + .004, mid - .002, FL + .006, 2.20, -.135, 1, mid - .085)
leaf("front door R", mid + .002, dx1 - .004, FL + .006, 2.20, -.135, 1, mid + .085)
frame_round(RD, -D + .06, -D + .19, "rear door frame")
S.node("rear door", (RD[0] + .06, FL, -D + .149))
B(mid - .014, mid + .014, FL + .02, 2.19, -.165, -.1595, "door", "front door L", .001)          # the astragal over the meeting edges, inside
for name, o, z0, z1 in (("front door frame", DOOR, -.108, -.09), ("rear door frame", RD, -D + .08, -D + .098)):
    x0, x1, y0, y1 = o
    with S.part(name=name, longest=2.4):
        B(x0 + .05, x0 + .075 + (.0 if name[0] == "f" else .012), y0, y1 - .05, z0, z1, "trim", bevel=.002)
        B(x1 - .075 - (.0 if name[0] == "f" else .012), x1 - .05, y0, y1 - .05, z0, z1, "trim", bevel=.002)
        B(x0 + .05, x1 - .05, y1 - .075 - (.0 if name[0] == "f" else .012), y1 - .05, z0, z1, "trim", bevel=.002)
        B(x0 + .05, x1 - .05, y0, y0 + .016, z0, z1, "brass", bevel=.002)
with S.part(name="rear sill", longest=2.4):
    B(RD[0], RD[1], 0, FL - .002, -D, -D + T, "stone", bevel=.006)
with S.part(name="front threshold", longest=2.4):
    B(DOOR[0], DOOR[1], 0, FL - .002, -T - .005, -.02, "stone", bevel=.006)
leaf("rear door", RD[0] + .06, RD[1] - .06, FL + .006, 2.24, -D + .125, -1, RD[1] - .15, 4)

# ---- canopy on posts, the pavement
CZ, CY0, CY1 = 2.32, 4.12, 3.66
ANG = math.degrees(math.atan((CY0 - CY1) / CZ))
CL = math.hypot(CZ, CY0 - CY1)


def slope_y(z):
    return CY0 - (CY0 - CY1) * z / CZ


with S.part(name="canopy roof", longest=1.4):
    S.box(2 * HX + .04, .012, CL, (0, (CY0 + CY1) / 2, CZ / 2), "", "tin", .003, [("X", ANG)], 1)
    for i in range(17):
        S.box(.022, .032, CL, (-HX + .03 + (2 * HX - .06) * i / 16, (CY0 + CY1) / 2 + .02, CZ / 2), "", "tin", .006, [("X", ANG)], 1)
    for k in range(17):                # painted sheathing boards under the tin
        z = (k + .5) * CZ / 17
        S.box(2 * HX + .02, .014, CL / 17 - .007, (0, slope_y(z) - .015, z), "", "post", .003, [("X", ANG)], 1)
with S.part(name="canopy frame", longest=1.4):
    for i in range(9):
        S.box(.055, .1, CL - .12, (-HX + .12 + (2 * HX - .24) * i / 8, (CY0 + CY1) / 2 - .06, CZ / 2), "", "post", .004, [("X", ANG)], 1)
    B(-HX, HX, slope_y(2.2) - .22, slope_y(2.2) - .11, 2.14, 2.26, "post", bevel=.008)
    B(-HX, HX, 3.96, 4.08, -.02, .09, "post", bevel=.008)
ytop = slope_y(2.2) - .22
with S.part(name="canopy posts", longest=1.4):
    for x in (-3.38, -1.11, 1.11, 3.38):
        S.lathe([(0, 0), (.25, 0), (.245, .02), (.17, .5), (.155, .52), (0, .52)], (x, FL, 2.2), "", "concrete", "Y", 4, .012, [("Y", 45)])
        B(x - .058, x + .058, FL + .52, ytop, 2.142, 2.258, "post", bevel=.012, seg=2)
        B(x - .07, x + .07, FL + .52, FL + .6, 2.13, 2.27, "post", bevel=.006)
        for s in (-1, 1):
            if abs(x + s * .3) < HX:
                S.box(.05, .42, .05, (x + s * .17, ytop - .14, 2.2), "", "post", .004, [("Z", s * 45)], 1)
with S.part(name="pavement", longest=1.4):
    for k in range(5):
        x0 = -HX + 2 * HX * k / 5
        B(x0 + .004, x0 + 2 * HX / 5 - .004, 0, FL - .004, .02, 2.42, "concrete", bevel=.012, seg=2)
    B(-HX, HX, 0, FL - .02, -T, .03, "concrete")

# ---- floors, ceiling, roof, chimney
ZP = -8.75                             # the partition to the back room
with S.part(name="marble floor", longest=1.4):
    B(-IX, IX, .0, FL, ZP, -T, "tile", bevel=0)
with S.part(name="board floor", longest=1.4):
    B(-IX, IX, .0, FL, -D + T, ZP, "boards", bevel=0)
with S.part(name="ceiling", longest=1.4):
    B(-IX - .15, IX + .15, CE, CE + .03, -D + T - .15, -T + .15, "ceiling", bevel=0)      # into the walls: no sun through the joint
    for x0, x1, z0, z1 in ((-IX, -IX + .09, -D + T, -T), (IX - .09, IX, -D + T, -T), (-IX + .09, IX - .09, -T - .09, -T), (-IX + .09, IX - .09, -D + T, -D + T + .09)):
        B(x0, x1, CE - .07, CE, z0, z1, "ceilingtrim", bevel=.025, seg=1)
with S.part(name="roof", longest=1.9):
    RL = D - 2 * T
    S.box(2 * IX + .3, .09, math.hypot(RL + .3, .2), (0, 4.66, -D / 2), "", "tar", .004, [("X", -math.degrees(math.atan(.2 / RL)))], 1)
    B(2.55, 3.17, 4.6, 5.95, -11.6, -11.0, "brickside", bevel=.006)
    B(2.5, 3.22, 5.95, 6.05, -11.66, -10.94, "stone", bevel=.012)
    for z in (-11.45, -11.15):
        S.lathe([(.085, 0), (.075, .22), (.09, .25), (.06, .25), (.055, .02)], (2.86, 6.05, z), "", "terracotta", "Y", 12)

# ---- skirting
with S.part(name="skirting W", longest=1.9):
    B(IX - .032, IX - .016, FL, FL + .16, -D + T, -T, "oak")
with S.part(name="wall E skirting", longest=1.9):
    B(-IX + .016, -IX + .032, FL, FL + .16, -D + T, -T, "oak")

# ---- the oak dado round the banking room: boards to 1 m under a cap rail
def dado(name, ax, face, out, a, b):
    """boards on the wall face at x or z = face, from a to b along the wall, standing out toward out"""
    n = max(1, round((b - a) / .14))
    s = (b - a) / n
    with S.part(name=name, longest=2.4):
        for i in range(n):
            u = a + i * s
            for lo, hi, d0, d1 in ((u + .004, u + s - .004, 0, .016),):
                p = sorted((face + out * d0, face + out * d1))
                if ax == "x":
                    B(p[0], p[1], FL + .16, 1.02, lo, hi, "oak", bevel=.003, seg=1)
                else:
                    B(lo, hi, FL + .16, 1.02, p[0], p[1], "oak", bevel=.003, seg=1)
        p = sorted((face, face + out * .032))
        if ax == "x":
            B(p[0], p[1], 1.02, 1.07, a, b, "walnut", bevel=.008, seg=1)
        else:
            B(a, b, 1.02, 1.07, p[0], p[1], "walnut", bevel=.008, seg=1)


dado("wall E dado", "x", -IX + .016, 1, ZP, -T - .02)
dado("dado W front", "x", IX - .016, -1, -6.19, -T - .02)
dado("dado partition L", "z", ZP, 1, -IX + .05, -2.14)
dado("dado partition R", "z", ZP, 1, -.96, .71)          # up to the vault


# ---- the counter: marble front, ledge, oak cage with glass, grilles and spear points
CX = -.45                               # the lobby face
ZF, ZB = -1.55, -4.65                   # its front and back ends
LY = FL + 1.07                          # the ledge's top


def marble_run(a, b, axis, at, face, name, brackets):
    """a run of counter from a to b along `axis`; its lobby face at `at` looking to `face` (+-1)"""
    def bx(u0, u1, v0, v1, d0, d1, mat, bevel=.004):
        if axis == "z":
            B(min(at + face * d0, at + face * d1), max(at + face * d0, at + face * d1), v0, v1, u0, u1, mat, bevel=bevel)
        else:
            B(u0, u1, v0, v1, min(at + face * d0, at + face * d1), max(at + face * d0, at + face * d1), mat, bevel=bevel)
    with S.part(name=name, longest=1.2):
        bx(a, b, FL, LY - .05, -.09, -.02, "marble")
        bx(a, b, FL, FL + .13, -.02, .015, "marbledark")
        bx(a - .02, b + .02, LY - .05, LY, -.3, .09, "marble", .012)
        bx(a, b, LY - .075, LY - .05, -.02, .025, "marbledark", .006)
        n = brackets
        for i in range(n + 1):
            u = a + .08 + (b - a - .16) * i / n
            bx(u - .065, u + .065, FL + .13, LY - .2, -.02, .02, "marble", .008)
            bx(u - .08, u + .08, LY - .2, LY - .075, -.02, .065, "marble", .03)
        for i in range(n):
            u0 = a + .08 + (b - a - .16) * i / n + .14
            u1 = a + .08 + (b - a - .16) * (i + 1) / n - .14
            if u1 - u0 > .1:
                for v0, v1 in ((FL + .24, FL + .27), (LY - .26, LY - .23)):
                    bx(u0, u1, v0, v1, -.02, .0, "marbledark", .004)
                for c in (u0, u1 - .03):
                    bx(c, c + .03, FL + .27, LY - .26, -.02, .0, "marbledark", .004)


marble_run(ZB, ZF, "z", CX, -1, "counter lobby side", 3)
marble_run(CX + .09, IX - .02, "x", ZF, 1, "counter front return", 3)
marble_run(CX + .09, 2.12, "x", ZB, -1, "counter back return", 2)
with S.part(name="counter gate post", longest=1.4):
    B(3.02, IX - .016, FL, LY, ZB - .09, ZB + .02, "marble")


def spear(x, y, z):
    S.lathe([(0, 0), (.011, 0), (.006, .02), (.006, .07), (.019, .095), (.009, .125), (0, .175)], (x, y, z), "", "brass", "Y", 6)


CT = FL + 2.18                          # the cage's top rail


def cage(a, b, axis, at, bays, wickets, name):
    def bx(u0, u1, v0, v1, d0, d1, mat, bevel=.004):
        if axis == "z":
            B(at + d0, at + d1, v0, v1, u0, u1, mat, bevel=bevel)
        else:
            B(u0, u1, v0, v1, at + d0, at + d1, mat, bevel=bevel)

    def pt(u, v):
        return (at, v, u) if axis == "z" else (u, v, at)
    with S.part(name=name, longest=1.4):
        w = (b - a) / bays
        for i in range(bays + 1):
            u = a + w * i
            bx(u - .032, u + .032, LY, CT + .06, -.032, .032, "oak", .006)
            spear(*pt(u, CT + .06))
        bx(a, b, CT - .1, CT, -.026, .026, "oak", .006)
        bx(a, b, CT - .2, CT - .17, -.014, .014, "brass")
        for i in range(bays):
            u0, u1 = a + w * i + .032, a + w * (i + 1) - .032
            um = (u0 + u1) / 2
            for k in range(1, int((u1 - u0) / .085)):     # the crest and its points
                u = u0 + (u1 - u0) * k / int((u1 - u0) / .085)
                P.sweep([pt(u, CT - .17), pt(u, CT - .1)], .006, "", "brass", 6)
                spear(*pt(u, CT)) if k % 2 else None
            if i in wickets:                              # a wicket: bars, an arched mouth, a brass deal tray
                for k in range(int((u1 - u0) / .07) + 1):
                    u = u0 + .02 + (u1 - u0 - .04) * k / int((u1 - u0) / .07)
                    d = abs(u - um)
                    low = LY + .24 + math.sqrt(max(0, .17 ** 2 - d * d)) if d < .17 else LY
                    P.sweep([pt(u, low), pt(u, CT - .2)], .0075, "", "brass", 7)
                for y in (LY + .62, LY + .88):
                    P.sweep([pt(u0, y), pt(u1, y)], .009, "", "brass", 7)
                P.sweep([pt(um - .17, LY)] + [pt(um - .17 * math.cos(math.pi * t / 14), LY + .24 + .17 * math.sin(math.pi * t / 14)) for t in range(15)] + [pt(um + .17, LY)], .016, "", "brass", 9)
                bx(um - .17, um + .17, LY, LY + .008, -.12, .1, "brass", .002)
            else:
                for c, d in ((u0, u0 + .028), (u1 - .028, u1)):
                    bx(c, d, LY + .04, CT - .24, -.012, .012, "oak", .003)
                bx(u0, u1, LY, LY + .04, -.02, .02, "oak")
                bx(u0, u1, CT - .24, CT - .2, -.014, .014, "oak")
                bx(u0 + .02, u1 - .02, LY + .03, CT - .23, -.003, .003, "glass", 0)


cage(ZB, ZF, "z", CX + .1, 5, (1, 3), "cage lobby side")
cage(CX + .1, IX - .05, "x", ZF - .1, 5, (), "cage front")
cage(CX + .1, 2.12, "x", ZB + .1, 3, (), "cage back")

# the gate in the back return, on its own hinges
GX0, GX1 = 2.18, 2.98
S.node("counter gate", (GX1, FL, ZB + .05))
with S.part(name="counter gate", longest=1.4):
    for x0, x1 in ((GX0, GX0 + .06), (GX1 - .06, GX1)):
        B(x0, x1, FL + .08, FL + 1.12, ZB + .028, ZB + .072, "oak", "counter gate", .005)
    for y0, y1 in ((FL + .08, FL + .17), (FL + .6, FL + .68), (FL + 1.04, FL + 1.12)):
        B(GX0 + .06, GX1 - .06, y0, y1, ZB + .032, ZB + .068, "oak", "counter gate", .005)
    B(GX0 + .055, GX1 - .055, FL + .165, FL + .605, ZB + .042, ZB + .058, "oak", "counter gate", .003)
    for k in range(1, 8):
        x = GX0 + .06 + (GX1 - GX0 - .12) * k / 8
        P.sweep([(x, FL + .68, ZB + .05), (x, FL + 1.04, ZB + .05)], .007, "counter gate", "brass", 7)
    P.sweep([(GX0 - .0, FL + 1.135, ZB + .05), (GX1, FL + 1.135, ZB + .05)], .017, "counter gate", "brass", 10)

# the teller side: a shelf with drawers under the ledge, one drawer draws out; stools, books, coin trays
with S.part(name="teller shelf", longest=1.4):
    B(CX + .09, CX + .56, FL + .74, FL + .78, ZB + .2, ZF - .2, "oak", bevel=.006)
    for z in (ZF - .22, -3.1, ZB + .22):
        B(CX + .09, CX + .52, FL, FL + .74, z - .02, z + .02, "oak")
    for z in (-2.48, -3.72):
        for y0, y1 in ((FL + .60, FL + .62),):
            B(CX + .1, CX + .56, y0, y1, z - .24, z + .24, "oak")   # the drawer rests on it when drawn out
        for s in (-1, 1):
            B(CX + .1, CX + .5, FL + .62, FL + .74, z + s * .25 - .008, z + s * .25 + .008, "oak")
S.node("cash drawer", (CX + .1, FL + .625, -2.48))
for z, node in ((-2.48, "cash drawer"), (-3.72, "")):
    with S.part(name=node or f"drawer {z:.1f}", longest=2.4):
        x0, x1 = CX + .11, CX + .505
        B(x0, x1, FL + .625, FL + .635, z - .22, z + .22, "oak", node, .002)
        for s in (-1, 1):
            B(x0, x1, FL + .635, FL + .72, z + s * .214 - .006, z + s * .214 + .006, "oak", node, .002)
        B(x0, x0 + .014, FL + .635, FL + .72, z - .208, z + .208, "oak", node, .002)
        B(x1 - .018, x1 + .004, FL + .622, FL + .735, z - .238, z + .238, "oak", node, .004)
        S.cyl(.016, .026, (x1 + .016, FL + .68, z), node, "brass", "X", 12, .003)
        for i in range(4):
            for j in range(3):
                S.cyl(.022, .012 + .022 * g.random(), (x0 + .08 + .1 * i, FL + .648, z - .13 + .13 * j), node, "silver" if j < 2 else "brass", "Y", 14, .002)
        for j in range(3):
            B(x0 + .28, x1 - .03, FL + .636, FL + .65 + .012 * g.random(), z - .19 + .14 * j, z - .09 + .14 * j, "paper", node, .002)


def stool(x, z):
    with S.part(name="stool", longest=2.4):
        S.lathe([(0, 0), (.17, 0), (.175, .02), (.16, .045), (0, .05)], (x, FL + .7, z), "", "oak", "Y", 20, .004)
        for sx in (-1, 1):
            for sz in (-1, 1):
                P.sweep([(x + sx * .16, FL, z + sz * .16), (x + sx * .1, FL + .7, z + sz * .1)], .021, "", "oak", 8)
        P.sweep([(x + .14 * math.cos(t * math.pi / 8), FL + .22, z + .14 * math.sin(t * math.pi / 8)) for t in range(17)], .011, "", "brass", 7)


for z in (-2.48, -3.72):
    stool(.62 + g.uniform(-.05, .05), z + g.uniform(-.1, .1))
with S.part(name="ledgers", longest=2.4):
    for k, (x, z, a) in enumerate(((-.12, -3.05, 8), (-.14, -4.2, -12), (-.1, -4.25, 5))):
        y = FL + .78 + (.055 if k == 2 else 0)
        S.box(.3, .055, .24, (x, y + .028, z), "", "leather", .008, [("Y", a)], 2)
        S.box(.28, .04, .225, (x + .012, y + .028, z), "", "paper", .002, [("Y", a)], 1)


def table(x, z, w, d, h, name, mat="oak"):
    with S.part(name=name, longest=1.4):
        B(x - w / 2, x + w / 2, FL + h - .04, FL + h, z - d / 2, z + d / 2, mat, bevel=.01, seg=2)
        for sx in (-1, 1):
            for sz in (-1, 1):
                S.lathe([(0, 0), (.022, 0), (.03, .05), (.022, .09), (.034, h - .2), (.036, h - .04), (0, h - .04)], (x + sx * (w / 2 - .06), FL, z + sz * (d / 2 - .06)), "", mat, "Y", 10)
        for sz in (-1, 1):
            B(x - w / 2 + .08, x + w / 2 - .08, FL + h - .14, FL + h - .04, z + sz * (d / 2 - .06) - .012, z + sz * (d / 2 - .06) + .012, mat)
        for sx in (-1, 1):
            B(x + sx * (w / 2 - .06) - .012, x + sx * (w / 2 - .06) + .012, FL + h - .14, FL + h - .04, z - d / 2 + .08, z + d / 2 - .08, mat)


def chair(x, z, face, name):
    """face = +1: the sitter looks to -z"""
    with S.part(name=name, longest=1.9):
        B(x - .22, x + .22, FL + .44, FL + .475, z - .21, z + .21, "oak", bevel=.012, seg=2)
        for sx in (-1, 1):
            P.sweep([(x + sx * .19, FL, z + face * .18), (x + sx * .19, FL + .5, z + face * .18), (x + sx * .19, FL + .95, z + face * .25)], .021, "", "oak", 9)
            P.sweep([(x + sx * .19, FL, z - face * .18), (x + sx * .19, FL + .45, z - face * .18)], .021, "", "oak", 9)
        for y, o in ((.93, .248), (.78, .224), (.63, .2)):
            B(x - .19, x + .19, FL + y - .03, FL + y + .03, z + face * o - .009, z + face * o + .009, "oak", bevel=.006)
        for sz in (-1, 1):
            P.sweep([(x - .19, FL + .18, z + sz * .18), (x + .19, FL + .18, z + sz * .18)], .012, "", "oak", 7)


# the cashier's desk in the teller room, against the west wall
table(2.6, -2.6, .7, 1.3, .77, "cashier desk")
chair(1.98, -2.5, 1, "cashier chair")
with S.part(name="desk things", longest=2.4):
    B(2.35, 2.75, FL + .77, FL + .776, -2.85, -2.35, "leather", bevel=.002)
    for k in range(4):
        S.box(.2, .002 + .001 * k, .28, (2.55, FL + .778 + .002 * k, -2.6), "", "paper", 0, [("Y", g.uniform(-14, 14))])
    S.lathe([(0, 0), (.04, 0), (.045, .012), (.028, .05), (.014, .06), (.016, .072), (0, .072)], (2.75, FL + .77, -2.1), "", "iron", "Y", 16)
    for k in range(3):
        B(2.62, 2.86, FL + .77 + .05 * k, FL + .815 + .05 * k, -3.2 + .01 * k, -3.02 + .01 * k, "leather", bevel=.008)

# ---- the lobby: a standing check desk, a bench, a clock, a calendar, a spittoon
with S.part(name="check desk", longest=1.4):
    x, z = -IX + .34, -3.8
    for sz in (-1, 1):
        B(x - .2, x + .2, FL, FL + .06, z + sz * .42 - .04, z + sz * .42 + .04, "oak", bevel=.012)
        B(x - .04, x + .04, FL + .06, FL + 1.0, z + sz * .42 - .035, z + sz * .42 + .035, "oak", bevel=.008)
    B(x - .03, x + .03, FL + .25, FL + .31, z - .39, z + .39, "oak")
    B(x - .27, x + .27, FL + 1.0, FL + 1.04, z - .56, z + .56, "oak", bevel=.012, seg=2)
    B(x - .27, x - .2, FL + 1.04, FL + 1.2, z - .54, z + .54, "oak", bevel=.008)
    B(x - .16, x + .2, FL + 1.04, FL + 1.046, z - .4, z - .02, "leather", bevel=.002)
    B(x - .1, x + .16, FL + 1.046, FL + 1.05, z + .1, z + .36, "paper", bevel=0)
    for dz in (-.45, .45):
        S.lathe([(0, 0), (.035, 0), (.04, .01), (.026, .045), (.012, .055), (.014, .065), (0, .065)], (x - .12, FL + 1.04, z + dz), "", "iron", "Y", 16)
        P.sweep([(x - .12, FL + 1.09, z + dz), (x - .02, FL + 1.21, z + dz + .03)], .0045, "", "oak", 6)
with S.part(name="bench", longest=1.4):
    x, z = -IX + .28, -6.85
    B(x - .2, x + .22, FL + .42, FL + .465, z - .75, z + .75, "oak", bevel=.012, seg=2)
    B(x - .22, x - .18, FL + .62, FL + .9, z - .75, z + .75, "oak", bevel=.012, seg=2)
    for s in (-1, 0, 1):
        for dx in (-.17, .17):
            B(x + dx - .025, x + dx + .025, FL, FL + (.66 if dx < 0 else .42), z + s * .7 - .025, z + s * .7 + .025, "oak", bevel=.006)
with S.part(name="lobby things", longest=2.4):
    S.lathe([(0, 0), (.11, 0), (.12, .02), (.07, .1), (.075, .13), (.13, .17), (.12, .175), (.06, .14), (0, .13)], (-IX + .3, FL, -5.3), "", "brass", "Y", 20)
with S.part(name="wall E hangings", longest=2.4):
    S.cyl(.24, .07, (-IX + .06, 2.55, -6.8), "", "oak", "X", 28, .012)
    S.cyl(.2, .012, (-IX + .098, 2.55, -6.8), "", "paper", "X", 28, .002)
    for a, l, w in ((60, .11, .016), (-25, .16, .01)):
        S.box(.006, l, w, (-IX + .108, 2.55 + l / 2 * math.cos(math.radians(a)), -6.8 + l / 2 * math.sin(math.radians(a))), "", "iron", .002, [("X", a)])
    for k in range(12):
        t = math.pi * k / 6
        B(-IX + .104, -IX + .107, 2.55 + .17 * math.cos(t) - .012, 2.55 + .17 * math.cos(t) + .012, -6.8 + .17 * math.sin(t) - .004, -6.8 + .17 * math.sin(t) + .004, "iron", bevel=0)
    B(-IX + .016, -IX + .022, 1.45, 2.05, -1.35, -.95, "paper", bevel=.002)
    B(-IX + .016, -IX + .03, 2.02, 2.07, -1.36, -.94, "iron", bevel=.004)

# ---- the vault: thick walls in the west half, an iron door with a thin one behind it, deposit boxes, a safe
VX, VZ0, VZ1, VW, VH = .75, -6.2, -8.75, .34, FL + 2.55
VD = (1.45, 2.45, FL, FL + 2.02)
with S.part(name="vault walls", longest=1.2):
    S.plate(notched(VX, IX - .016, FL, VH, (VD[0], VD[1], VD[3])), [], VW, (0, 0, VZ0 - VW), "", "plaster", .008, seg=1)
    B(VX, VX + VW, FL, VH, VZ1, VZ0 - VW, "plaster", bevel=.008)
    B(VX + VW, IX - .016, FL, VH, VZ1, VZ1 + VW, "plaster", bevel=.008)
    B(VX - .03, IX - .016, VH, VH + .22, VZ1 - .02, VZ0 + .02, "plaster", bevel=.012)
    B(VX - .06, IX - .016, VH + .22, VH + .28, VZ1 - .05, VZ0 + .05, "stone", bevel=.014)
    B(VX + VW, IX - .016, FL, FL + .012, VZ1 + VW, VZ0 - VW, "concrete", bevel=.002)
with S.part(name="vault frame", longest=1.4):
    x0, x1, y0, y1 = VD
    for a, b in ((x0 - .1, x0 + .02), (x1 - .02, x1 + .1)):
        B(a, b, FL, y1 + .02, VZ0 - .02, VZ0 + .035, "steel", bevel=.012)
    B(x0 - .1, x1 + .1, y1 - .02, y1 + .12, VZ0 - .02, VZ0 + .035, "steel", bevel=.012)
    B(x0 - .02, x1 + .02, FL - .002, FL + .03, VZ0 - VW, VZ0 + .03, "steel", bevel=.006)
    for y in (FL + .28, FL + 1.72):
        S.cyl(.032, .15, (x1 + .045, y, VZ0 + .075), "", "steel", "Y", 16, .006)
S.node("vault door", (x1 + .045, FL, VZ0 + .075))
with S.part(name="vault door", longest=.16):   # fine faces: with corners only, the grime baked in the corners ran over the whole plate
    n = "vault door"
    B(x0 - .02, x1 + .02, y0 + .022, y1 - .0, VZ0 + .037, VZ0 + .115, "steel", n, .012, 2)
with S.part(name="vault door", longest=1.2):
    for a, b in ((x0 + .07, x0 + .1), (x1 - .1, x1 - .07)):
        B(a, b, y0 + .14, y1 - .12, VZ0 + .11, VZ0 + .127, "steel", n, .006)
    for a, b in ((y0 + .14, y0 + .17), (y1 - .15, y1 - .12)):
        B(x0 + .1, x1 - .1, a, b, VZ0 + .11, VZ0 + .127, "steel", n, .006)
    for y in (FL + .28, FL + 1.72):
        B(x1 - .28, x1 + .02, y - .035, y + .035, VZ0 + .11, VZ0 + .13, "steel", n, .008)
        S.cyl(.038, .09, (x1 + .045, y + .12, VZ0 + .075), n, "steel", "Y", 16, .006)
    for y in (FL + .5, FL + 1.0, FL + 1.5):   # the bolts that shoot into the frame
        S.cyl(.022, .07, (x0 - .02, y, VZ0 + .076), n, "silver", "X", 14, .004)
    for y in [y0 + .075, y1 - .06]:
        for k in range(7):
            S.screw((x0 + .08 + .14 * k, y, VZ0 + .115), .012, n, "silver")
with S.part(name="vault dial", longest=2.4):
    n = "vault door"
    xm = (x0 + x1) / 2
    S.lathe([(0, 0), (.085, 0), (.09, .012), (.062, .02), (.06, .034), (.03, .04), (.028, .06), (0, .062)], (xm, FL + 1.36, VZ0 + .115), n, "silver", "Z", 40)
    for k in range(24):
        t = 2 * math.pi * k / 24
        S.box(.003, .014, .002, (xm + .074 * math.sin(t), FL + 1.36 + .074 * math.cos(t), VZ0 + .1325), n, "iron", 0, [("Z", -math.degrees(t))])
    S.cyl(.045, .04, (xm, FL + 1.02, VZ0 + .135), n, "brass", "Z", 24, .006)
    for k in range(3):
        t = 2 * math.pi * k / 3 + .4
        P.sweep([(xm, FL + 1.02, VZ0 + .158), (xm + .14 * math.sin(t), FL + 1.02 + .14 * math.cos(t), VZ0 + .162)], .011, n, "brass", 9)
        S.lathe([(0, -.024), (.016, -.016), (.022, 0), (.016, .016), (0, .024)], (xm + .15 * math.sin(t), FL + 1.02 + .15 * math.cos(t), VZ0 + .162), n, "brass", "Y", 14)
    B(xm - .24, xm + .24, FL + 1.66, FL + 1.78, VZ0 + .115, VZ0 + .12, "brass", n, .002)
S.node("vault inner door", (x1 + .03, FL, VZ0 - VW - .004))
with S.part(name="vault inner door", longest=1.4):
    n = "vault inner door"
    z0, z1 = VZ0 - VW - .034, VZ0 - VW - .006
    for a, b in ((x0 - .03, x0 + .04), (x1 - .04, x1 + .03)):
        B(a, b, FL + .016, y1 + .03, z0, z1, "steel", n, .004)
    for a, b in ((FL + .016, FL + .12), (FL + .98, FL + 1.06), (y1 - .05, y1 + .03)):
        B(x0 + .04, x1 - .04, a, b, z0 + .002, z1 - .002, "steel", n, .004)
    with S.part(name="vault inner door", longest=.12):
        B(x0 + .035, x1 - .035, FL + .115, FL + .985, z0 + .01, z1 - .01, "steel", n, .001)
    for k in range(1, 8):
        x = x0 + .04 + (x1 - x0 - .08) * k / 8
        P.sweep([(x, FL + 1.055, (z0 + z1) / 2), (x, y1 - .045, (z0 + z1) / 2)], .009, n, "steel", 8)
    P.sweep([(x0 + .04, FL + 1.55, (z0 + z1) / 2), (x1 - .04, FL + 1.55, (z0 + z1) / 2)], .008, n, "steel", 8)
    S.cyl(.022, .045, (x0 + .1, FL + 1.02, z1 + .02), n, "brass", "Z", 14, .004)

# deposit boxes on the west wall of the vault
with S.part(name="deposit boxes", longest=2.4):
    bx0 = IX - .016
    z0, z1, y0 = VZ1 + VW + .08, VZ0 - VW - .24, FL + .32
    B(bx0 - .3, bx0 - .004, y0 - .05, y0 + 9 * .19 + .05, z0 - .05, z1 + .05, "steel", bevel=.006)
    cols = 7
    cw = (z1 - z0) / cols
    for i in range(cols):
        for j in range(9):
            zc, yc = z0 + cw * (i + .5), y0 + .19 * (j + .5)
            B(bx0 - .318, bx0 - .3, yc - .085, yc + .085, zc - cw / 2 + .008, zc + cw / 2 - .008, "steel", bevel=.004)
            S.cyl(.013, .012, (bx0 - .322, yc - .02, zc), "", "brass", "X", 8, 0)
            B(bx0 - .322, bx0 - .317, yc + .028, yc + .052, zc - .035, zc + .035, "brass", bevel=0)
with S.part(name="vault shelves", longest=1.9):
    for y in (FL + .5, FL + 1.05, FL + 1.6):
        B(VX + VW + .02, 2.6, y - .022, y, VZ1 + VW, VZ1 + VW + .3, "oak", bevel=.004)
    for x in (VX + VW + .03, 2.57):
        B(x - .012, x + .012, FL, FL + 1.62, VZ1 + VW + .27, VZ1 + VW + .295, "iron")


def bag(x, y, z, s):
    """a full canvas coin sack: a heavy bottom that lies flat, coins pressing dents and bulges into the cloth, folds running up into a corded neck, a loose ruffled mouth, all of it leaning a little"""
    seg, lean, turn, ph = 40, g.uniform(-.22, .22), g.uniform(0, 6.28), [g.uniform(0, 6.28) for _ in range(6)]
    prof = [(.030, 0, 0), (.078, 0, .02), (.100, .010, .05), (.112, .035, .07), (.112, .070, .08), (.102, .105, .09), (.080, .135, .13), (.050, .156, .20), (.027, .170, .22), (.021, .180, .16), (.027, .190, .24), (.044, .207, .34), (.055, .226, .40), (.050, .230, .40), (.030, .206, .30), (.012, .190, .10)]
    bm, rings = bmesh.new(), []
    for r, h, fold in prof:
        ring, up = [], h / .23
        for i in range(seg):
            q = 2 * math.pi * i / seg
            w = fold * (.55 * math.sin(9 * q + ph[0]) + .30 * math.sin(14 * q + ph[1] + 3 * up)) + .075 * (1 - up) * math.sin(2 * q + ph[2] + 2 * up) + .055 * (1 - up) * math.sin(3 * q + ph[3] - 3 * up) + .030 * (1 - up) * math.sin(5 * q + ph[4] + 7 * up)
            rr = r * (1 + w)
            ring.append(bm.verts.new((rr * math.cos(q) * 1.10 + lean * h * h * 3.2, h + (.010 * math.sin(3 * q + ph[5]) if r > .04 and h > .2 else 0), rr * math.sin(q) * .92)))
        rings.append(ring)
    for u, v in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new([u[i], v[i], v[j], u[j]])
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    bmesh.ops.scale(bm, vec=(s, s, s), verts=bm.verts)
    S._add(S._from_bm(bm), "", "canvas", at=(x, y, z), rot=[("Y", math.degrees(turn))])
    n = lean * .180 ** 2 * 3.2 * s
    nx, nz = x + n * math.cos(turn), z - n * math.sin(turn)
    for dy in (.175, .184):
        P.sweep([(nx + .0255 * s * math.cos(k * math.pi / 8), y + dy * s, nz + .0235 * s * math.sin(k * math.pi / 8)) for k in range(17)], .0045 * s, "", "leather", 6)


with S.part(name="money bags", longest=2.4):
    zz = VZ1 + VW + .15
    for x, y, s in ((1.3, 1.05, 1.0), (1.55, 1.05, .9), (2.3, .5, 1.05), (2.05, .5, .85), (1.35, 1.6, .8), (1.3, 0, 1.3), (1.62, 0, 1.15)):
        bag(x, FL + y, zz + g.uniform(-.03, .03), s)
    for i, x in enumerate((1.9, 2.18, 2.44)):
        B(x - .11, x + .11, FL + 1.05, FL + 1.17, zz - .1, zz + .1, "iron", bevel=.008)
        P.sweep([(x - .04, FL + 1.17, zz), (x - .03, FL + 1.2, zz), (x + .03, FL + 1.2, zz), (x + .04, FL + 1.17, zz)], .007, "", "brass", 7)
S.node("safe door", (1.93, FL + .05, -7.93))
with S.part(name="safe", longest=2.4):
    x0, x1, y0, y1, z0, z1 = 1.32, 1.98, FL, FL + .84, -8.0 - .28, -7.96
    z0 = VZ1 + VW + .34
    z1 = z0 + .5
    for a, b, c, d, e, f in ((x0, x1, y0 + .06, y0 + .11, z0, z1), (x0, x1, y1 - .05, y1, z0, z1), (x0, x0 + .05, y0 + .11, y1 - .05, z0, z1), (x1 - .05, x1, y0 + .11, y1 - .05, z0, z1), (x0 + .05, x1 - .05, y0 + .11, y1 - .05, z0, z0 + .05), (x0 + .05, x1 - .05, y0 + .44, y0 + .465, z0 + .05, z1 - .03)):
        B(a, b, c, d, e, f, "safeblack", bevel=.01, seg=2)
    for sx in (x0 + .07, x1 - .07):
        for sz in (z0 + .07, z1 - .07):
            S.cyl(.045, .06, (sx, y0 + .045, sz), "", "iron", "X", 14, .006)
    pass
with S.part(name="safe papers", longest=2.4):
    for k, (a, b) in enumerate(((x0 + .1, x0 + .26), (x0 + .3, x0 + .5))):
        B(a, b, y0 + .115, y0 + .17 + .03 * k, z0 + .15, z0 + .36, "paper" if k == 0 else "leather", bevel=.004)
with S.part(name="safe coins", longest=2.4):
    for i in range(3):
        S.cyl(.026, .04 + .02 * i, (x0 + .14 + .09 * i, y0 + .485 + .01 * i, z0 + .25), "", "brass", "Y", 14, .002)
    sd = "safe door"
S.NODES["safe door"] = (x1 - .03, y0 + .11, z1 + .022)
with S.part(name="safe door", longest=2.4):
    B(x0 + .042, x1 - .042, y0 + .102, y1 - .042, z1 + .001, z1 + .042, "safeblack", sd, .012, 2)
    for a, b, c, d in ((x0 + .09, x1 - .09, y0 + .15, y0 + .158), (x0 + .09, x1 - .09, y1 - .098, y1 - .09), (x0 + .09, x0 + .098, y0 + .158, y1 - .098), (x1 - .098, x1 - .09, y0 + .158, y1 - .098)):
        B(a, b, c, d, z1 + .038, z1 + .043, "gold", sd, .001)
    S.lathe([(0, 0), (.055, 0), (.058, .008), (.038, .014), (.036, .026), (.018, .03), (0, .034)], ((x0 + x1) / 2, y0 + .56, z1 + .04), sd, "silver", "Z", 28)
    S.cyl(.02, .03, ((x0 + x1) / 2, y0 + .37, z1 + .052), sd, "brass", "Z", 14, .004)
    P.sweep([((x0 + x1) / 2, y0 + .37, z1 + .068), ((x0 + x1) / 2 - .11, y0 + .37, z1 + .07)], .011, sd, "brass", 9)
    for y in (y0 + .2, y1 - .14):
        S.cyl(.018, .09, (x1 - .03, y, z1 + .022), sd, "iron", "Y", 12, .004)

with S.part(name="vault lamp", longest=2.4):
    S.cyl(.05, .03, (2.1, VH - .015, -7.45), "", "brass", "Y", 14, .004)
    S.lathe([(0, -.07), (.035, -.055), (.05, -.02), (.038, .015), (.018, .03), (0, .03)], (2.1, VH - .06, -7.45), "", "globe", "Y", 16)

# ---- the partition and the back room
with S.part(name="partition", longest=1.2):
    S.plate(notched(-IX + .016, VX + .02, FL, CE, (-2.05, -1.05, FL + 2.15)), [], .11, (0, 0, ZP - .11), "", "plaster", .006, seg=1)
    S.plate(rect(VX + .02, IX - .016, FL, CE), [], .11, (0, 0, ZP - .11), "", "plaster", .006, seg=1)
    for a, b in ((-2.05, -2.028), (-1.072, -1.05)):
        B(a, b, FL, FL + 2.15, ZP - .032, ZP - .016, "oak", bevel=.002)
    B(-2.028, -1.072, FL + 2.125, FL + 2.15, ZP - .032, ZP - .016, "oak", bevel=.002)
    B(-2.05, -1.05, FL, FL + .014, ZP - .032, ZP - .016, "brass", bevel=.002)
    for a, b in ((-2.13, -2.05), (-1.05, -.97)):
        B(a, b, FL, FL + 2.15, ZP - .125, ZP + .015, "oak", bevel=.006)
    B(-2.13, -.97, FL + 2.15, FL + 2.24, ZP - .125, ZP + .015, "oak", bevel=.006)
S.node("office door", (-2.04, FL, ZP - .075))
with S.part(name="office door", longest=1.9):
    n = "office door"
    for a, b in ((-2.043, -1.93), (-1.17, -1.057)):
        B(a, b, FL + .008, FL + 2.14, ZP - .075, ZP - .035, "oak", n, .004)
    for a, b in ((.008, .22), (.86, 1.0), (2.02, 2.14)):
        B(-1.93, -1.17, FL + a, FL + b, ZP - .073, ZP - .037, "oak", n, .004)
    B(-1.94, -1.16, FL + .21, FL + .87, ZP - .064, ZP - .046, "oak", n, .002)
    B(-1.94, -1.16, FL + .99, FL + 2.03, ZP - .0565, ZP - .0535, "frosted", n, 0)
    for side in (1, -1):
        z = ZP - .055 + side * .02
        S.cyl(.009, .045, (-1.12, FL + .93, z + side * .022), n, "brass", "Z", 10, .002)
        S.lathe([(0, -.024), (.02, -.016), (.028, 0), (.02, .016), (0, .024)], (-1.12, FL + .93, z + side * .055), n, "brass", "Z", 16)

table(.3, -11.3, 1.5, .8, .77, "banker desk", "walnut")
chair(.3, -10.62, 1, "banker chair")
chair(.3, -12.15, -1, "visitor chair")
with S.part(name="banker things", longest=2.4):
    B(.0, .7, FL + .77, FL + .776, -11.45, -11.02, "leather", bevel=.002)
    S.lathe([(0, 0), (.07, 0), (.075, .012), (.015, .03), (.012, .26), (.03, .28), (0, .29)], (-.28, FL + .77, -11.5), "", "brass", "Y", 20)
    S.lathe([(.11, .25), (.1, .3), (.055, .36), (.02, .375), (.012, .366), (.048, .352), (.092, .296), (.102, .25), (.11, .25)], (-.28, FL + .77, -11.5), "", "shade", "Y", 24)
    for k in range(3):
        S.box(.21, .002, .29, (.35, FL + .779 + .002 * k, -11.23), "", "paper", 0, [("Y", g.uniform(-12, 12))])
with S.part(name="filing cabinet", longest=1.9):
    x, z = -IX + .28, -12.3
    B(x - .24, x + .24, FL, FL + 1.35, z - .33, z + .33, "oak", bevel=.01)
    for j in range(4):
        y = FL + .06 + .32 * j
        B(x + .236, x + .252, y, y + .28, z - .29, z + .29, "oak", bevel=.008)
        B(x + .25, x + .256, y + .17, y + .22, z - .06, z + .06, "brass", bevel=.002)
        P.sweep([(x + .25, y + .11, z - .06), (x + .28, y + .11, z - .045), (x + .28, y + .11, z + .045), (x + .25, y + .11, z + .06)], .007, "", "brass", 7)
with S.part(name="fireplace", longest=1.2):
    z0, z1 = -11.85, -10.75
    B(IX - .34, IX - .016, FL, CE, z0, z0 + .2, "brick", bevel=0)          # no bevel: it drew dark joint lines
    B(IX - .34, IX - .016, FL, CE, z1 - .2, z1, "brick", bevel=0)
    B(IX - .34, IX - .016, FL + .82, CE, z0 + .2, z1 - .2, "brick", bevel=0)
    B(IX - .08, IX - .016, FL, FL + .82, z0 + .2, z1 - .2, "soot", bevel=0)
    B(IX - .62, IX - .34, FL, FL + .035, z0, z1, "brickside", bevel=.006)
    B(IX - .46, IX - .016, FL + 1.15, FL + 1.21, z0 - .1, z1 + .1, "walnut", bevel=.014, seg=2)
    for k in range(4):
        P.sweep([(IX - .3, FL + .1, z0 + .3 + .16 * k), (IX - .12, FL + .1, z0 + .3 + .16 * k)], .012, "", "iron", 7)
    for dz in (.32, .72):
        P.sweep([(IX - .28, FL, z0 + dz), (IX - .28, FL + .1, z0 + dz)], .012, "", "iron", 7)
    for k, (dx, dz, a) in enumerate(((-.2, .42, 8), (-.22, .62, -10), (-.19, .52, 3))):
        S.cyl(.045, .44, (IX + dx, FL + .155 + (.075 if k == 2 else 0), z0 + dz), "", "bark", "Z", 10, .008, rot=[("Y", a)])
with S.part(name="mantel things", longest=2.4):
    z = -11.3
    B(IX - .34, IX - .24, FL + 1.21, FL + 1.5, z - .12, z + .12, "walnut", bevel=.02)
    S.cyl(.075, .01, (IX - .345, FL + 1.38, z), "", "paper", "X", 20, .002)
    S.lathe([(0, 0), (.05, 0), (.055, .02), (.035, .09), (.04, .11), (0, .11)], (IX - .3, FL + 1.21, z - .35), "", "brass", "Y", 16)
    S.lathe([(0, 0), (.04, 0), (.06, .05), (.045, .14), (.025, .17), (.032, .2), (0, .2)], (IX - .3, FL + 1.21, z + .38), "", "terracotta", "Y", 16)
with S.part(name="rug", longest=1.0):
    B(-.9, 1.5, FL, FL + .012, -12.5, -10.1, "rug", bevel=.004)
with S.part(name="wall E coat hooks", longest=2.4):
    B(-IX + .016, -IX + .04, 1.75, 1.85, -10.6, -9.9, "oak", bevel=.006)
    for k in range(3):
        z = -10.48 + .23 * k
        P.sweep([(-IX + .04, 1.8, z), (-IX + .11, 1.79, z), (-IX + .13, 1.84, z)], .009, "", "brass", 8)


# ---- hanging lamps
def lamp(x, z, y):
    with S.part(name="lamp", longest=2.4):
        S.lathe([(0, 0), (.075, 0), (.06, -.025), (0, -.03)], (x, CE, z), "", "brass", "Y", 20)
        P.sweep([(x, CE - .02, z), (x, y + .2, z)], .011, "", "brass", 9)
        S.lathe([(0, .21), (.03, .2), (.085, .16), (.09, .14), (0, .14)], (x, y, z), "", "brass", "Y", 24)
        S.lathe([(0, -.145)] + [(.145 * math.cos(math.radians(a)), .145 * math.sin(math.radians(a))) for a in range(-75, 76, 15)] + [(0, .145)], (x, y, z), "", "globe", "Y", 32)


for x, z in ((-1.7, -2.6), (-1.7, -5.9), (1.4, -3.4), (.3, -11.3)):
    lamp(x, z, 3.15)

S.write(OUT / "bank_mesh.js", longest=1.4, reach=.2, rays=8)
