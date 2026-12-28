"""rocket_top.py: the cone with its four doors, the service module, the crew capsule on its clean ring (a node of its own: it can be taken off and another one put there) and the escape tower with the cover."""
import math

import shapes as S
import ward_parts as P
from rocket_kit import *

T, M, C, E = "second stage", "service module", "capsule", "escape tower"
RM = 1.955                                    # service module and capsule ring: 3.91 m across
con = lambda y: 3.302 - (y - st(43.16)) * (3.302 - 1.956) / 8.53
cap = lambda y: 1.956 - (y - st(56.55)) * .637
HATCH = (st(57.25), st(57.87), .43, 90)
WIN = (st(57.93), st(58.16))
WINS = [(.13, 8), (.115, 52), (.115, 128), (.13, 172)]


def build():
    S.node(M, (0, st(51.70), 0), T)
    S.node(C, (0, st(56.21), 0), M)
    S.node(E, (0, st(59.45), 0), M)
    adapter()
    service()
    capsule()
    cabin()
    tower()


def adapter():
    t = .035
    with S.part(name="adapter skin"):
        L = ys(st(43.16), st(45.3), 1.1)
        wall([(con(y), y) for y in L], [(con(y) - t, y) for y in L], T, "white_o", "honeycomb", "alu")
    with S.part(name="adapter band"):
        hoop(con(st(43.30)), st(43.30), .16, .02, T, "white_o")
        hoop(con(st(45.2)) - .0, st(45.2), .10, .02, T, "red_o")
        hoop(con(st(45.18)) - t, st(45.18), .12, .08, T, "alu", out=-1)
    with S.part(name="adapter lamp"):          # two work lamps on the cone's wall, for the men at the boxes
        for g in (135, 315):
            box(.10, .12, .26, pol(con(st(44.6)) - t - .05, st(44.6), g), T, "box_grey", .015, rot=[("Y", -g)])
            box(.03, .08, .20, pol(con(st(44.6)) - t - .108, st(44.6), g), T, "lamp", .01, rot=[("Y", -g)])
    for k in range(4):
        a = 90 * k
        HP, HT = con(st(45.3)) + .030, math.degrees(math.atan2(con(st(45.3)) - con(st(46.3)), 1))   # the hinge line stands 3 cm off the skin
        n = S.node(f"adapter panel {k + 1}", pol(HP, st(45.3), a), T)
        L = ys(st(45.306), st(51.68), 1.1)
        with S.part(name=f"adapter panel skin"):
            wall([(con(y), y) for y in L], [(con(y) - t, y) for y in L], n, "white_o", "honeycomb", "alu", ("arc", a - 44.96, a + 44.96), 96)
        with S.part(name="adapter panel edge"):
            for y in (st(45.42), st(48.4), st(51.55)):
                wall([(con(y - .04) - t, y - .04), (con(y + .04) - t, y + .04)], [(con(y - .04) - t - .05, y - .04), (con(y + .04) - t - .05, y + .04)], n, "alu", cut=("arc", a - 43, a + 43), n=80)
            for s in (-1, 1):
                L2 = ys(st(45.5), st(51.5), 1.5)
                sweep([pol(con(y) - t - .02, y, a + s * 43.2) for y in L2], .022, n, "alu", 8)
        with S.part(name="adapter panel hinge"):
            for d in (-8, 8):
                q = tuple(V(pol(HP, st(45.3), a)) + V(pol(1, 0, a + 90)) * (.03 * d))
                cyl(.022, .3, q, n, "steel", "X", 12, .004, rot=[("Y", 90 - a)])
                box(.014, .24, .12, tuple(V(pol(con(st(45.42)) + .013, st(45.42), a)) + V(pol(1, 0, a + 90)) * (.03 * d)), n, "steel", .003, rot=[("Z", HT), ("Y", -a)])
        with S.part(name="adapter panel band"):
            for y, m, h in ((st(51.45), "red_o", .30),):
                wall([(con(y - h / 2) + .008, y - h / 2), (con(y + h / 2) + .008, y + h / 2)], [(con(y - h / 2) - .004, y - h / 2), (con(y + h / 2) - .004, y + h / 2)], n, m, cut=("arc", a - 44.9, a + 44.9), n=96)


def service():
    y0, y1 = st(51.72), st(56.21)
    with S.part(name="service module skin"):
        wall([(RM, y) for y in ys(y0, y1, 1.2)], [(RM - .03, y) for y in ys(y0, y1, 1.2)], M, "silver_o", "primer", "alu", n=72)
    with S.part(name="service module floor", longest=.6):
        lathe([(0, 0), (RM - .02, 0), (RM - .02, .05), (0, .05)], (0, y0 + .01, 0), M, "foil", seg=72)
        for k in range(6):
            box(1.5, .03, .06, pol(1.08, y0 - .0, 60 * k + 30), M, "alu", .003, rot=[("Y", -60 * k - 30)])
    with S.part(name="service module band"):
        for s, h, m in ((51.85, .22, "white_o"), (55.95, .42, "red_o")):
            hoop(RM, st(s), h, .012, M, m, n=72)
        for k in range(6):
            ribs(RM, [60 * k + 15], st(51.98), st(55.72), .012, .05, M, "white_o")
    with S.part(name="radiator"):
        for a in (0, 60, 120, 180, 240, 300):
            y = (st(52.15), st(53.6))
            wall([(RM + .012, y[0]), (RM + .012, y[1])], [(RM - .004, y[0]), (RM - .004, y[1])], M, "white_o", cut=("arc", a - 10 + 45, a + 28 + 45), n=72)
    for a in (22, 112, 202, 292):              # four sets of four small thrusters
        ax, u = [("Y", -a)], lambda r, s, t, a=a: tuple(V(pol(r, st(s), a)) + V(pol(1, 0, a + 90)) * t)
        with S.part(name="steering thruster"):
            box(.05, .95, .62, pol(RM + .02, st(54.7), a), M, "white_o", .012, rot=ax)
            box(.16, .22, .22, pol(RM + .11, st(54.7), a), M, "alu", .03, rot=ax)
            for d, ax_, c in ((-1, "Y", (0, -.26)), (1, "Y", (0, .26)), (-1, "Z", (-.26, 0)), (1, "Z", (.26, 0))):
                pr = [(0, 0), (.02, 0), (.03, .04), (.07, .17), (.062, .17), (.022, .05), (0, .05)]
                lathe([(r, h * d) for r, h in pr][::d], u(RM + .13, 54.7 + c[1] * .45, c[0] * .45), M, "burnt_steel", ax_, 18, rot=ax if ax_ == "Z" else None)
    # what is in it, seen in the X-ray view and from below
    with S.part(name="service tank", longest=2):
        for k in range(4):
            x, _, z = pol(1.18, 0, 45 + 90 * k)
            lathe([(0, 0), (.3, .06), (.52, .24), (.60, .5), (.60, 3.0), (.52, 3.26), (.3, 3.44), (0, 3.5)], (x, st(52.2), z), M, "titan", seg=28)
    with S.part(name="service helium bottle", longest=2):
        for s in (53.0, 54.6):
            ball(.45, (0, st(s), 0), M, "titan", 28)
    with S.part(name="fuel cell", longest=2):
        for k in range(3):
            x, _, z = pol(1.25, 0, 120 * k)
            cyl(.27, .9, (x, st(54.9), z), M, "box_grey", seg=24, bevel=.03)
    # the big engine under it, hanging into the cone
    O = (0, st(47.86), 0)
    with S.part(name="space engine bell", longest=1.6):
        bell(nozzle(1.25, .17, 2.95), .014, O, M, "bell_dark", "bell_in", 64, (.03, .8, 1.9))
        lathe([(.17, 2.94), (.19, 2.94), (.22, 3.02), (.27, 3.2), (.27, 3.6), (.34, 3.6), (.34, 3.68), (.20, 3.72), (.12, 3.80), (.12, 3.88), (0, 3.88)], O, M, "titan", seg=40)
        lathe([(0, 2.97), (.10, 2.97), (.17, 2.96)], O, M, "bell_in", seg=40)
    with S.part(name="space engine pipe"):
        for a in (30, 210):
            sweep(P.path([pol(.75, st(51.72), a), pol(.72, st(51.45), a), pol(.33, st(51.40), a), pol(.25, st(51.30), a)], .08, 4), .045, M, "steel", 12)
            sweep([pol(.85, st(51.7), a + 60), pol(.28, st(51.1), a + 60)], .035, M, "steel", 12)
    with S.part(name="capsule ring"):          # the clean ring the capsule sits in
        wall([(RM, st(56.215)), (RM, st(56.50))], [(RM - .03, st(56.215)), (RM - .03, st(56.50))], M, "white_o", "alu", "alu", n=72)
        lathe([(0, 0), (RM - .032, 0), (RM - .032, .012), (0, .012)], (0, st(56.196), 0), M, "alu", seg=72)
        for k in range(6):
            x, _, z = pol(1.55, 0, 60 * k)
            cyl(.09, .13, (x, st(56.275), z), M, "steel", seg=16, bevel=.01)


def capsule():
    t = .11
    with S.part(name="heat shield bottom", longest=.6):
        pr = [(0, 56.285), (.6, 56.297), (1.1, 56.335), (1.5, 56.385), (1.75, 56.43), (1.88, 56.475), (1.918, 56.55), (1.80, 56.56), (0, 56.56)]
        lathe([(r, st(s)) for r, s in pr], (0, 0, 0), C, "ablator", seg=72)
    I = lambda y: cap(y) - t
    L = lambda a, b, f=0.0: [(cap(y) - f - (.03 if abs(y - st(56.55)) < .001 else 0), y) for y in ys(a, b, .5)]
    with S.part(name="capsule skin", longest=.7):
        kw = dict(mat_in="cabin_in", mat_rim="alu", n=72)
        wall(L(st(56.55), HATCH[0]), L(st(56.55), HATCH[0], t), C, "capsule_o", ends=(1, 1), **kw)
        band(cap, HATCH[0], HATCH[1], t, [(HATCH[2], 90)], C, "capsule_o", step=.4, ends=(1, 1), **kw)
        wall(L(HATCH[1], WIN[0]), L(HATCH[1], WIN[0], t), C, "capsule_o", ends=(1, 1), **kw)
        band(cap, WIN[0], WIN[1], t, WINS, C, "capsule_o", step=.4, ends=(1, 1), **kw)
        wall(L(WIN[1], st(58.85)), L(WIN[1], st(58.85), t), C, "capsule_o", ends=(1, 1), **kw)
        r1 = cap(st(58.85))
        wall([(r1, st(58.85)), (r1, st(59.33))], [(r1 - t, st(58.85)), (r1 - t, st(59.33))], C, "capsule_o", ends=(1, 1), **kw)
    with S.part(name="capsule seam"):
        for s in (56.68, 57.16, 57.9, 58.22, 58.82):
            hoop(cap(st(s)), st(s), .03, .006, C, "silver_o", n=72)
    with S.part(name="crew hatch frame"):
        frame(cap, t, HATCH[0], HATCH[1], HATCH[2], 90, C, "alu", .03, .012, step=.4, give=.014)
    z0, z1 = (math.sqrt(cap(y) ** 2 - .43 ** 2) for y in HATCH[:2])
    n = S.node("crew hatch", (-.4365, (HATCH[0] + HATCH[1]) / 2, (z0 + z1) / 2 + .019), C)
    y0, y1 = HATCH[0] + .004, HATCH[1] - .004
    a, b = st(57.45), st(57.67)                # the pane: 23 cm square
    with S.part(name="crew hatch skin", longest=.5):
        for lo, hi in ((y0, a), (b, y1)):
            hj = hi - (.076 if hi == y1 else 0)      # the upper edge is cut slanting: the hatch swings out and up
            wall([(cap(lo), lo), (cap(hi), hi)], [(cap(lo) - t, lo), (cap(hj) - t, hj)], n, "capsule_o", "cabin_in", "alu", ("leaf", .418, 90), 72)
        for s in (-1, 1):
            out = [(cap(a), a), (cap(b), b)]
            f = lambda r, w: 90 + s * math.degrees(math.asin(w / r))
            rows = lambda d: [[pol(r - d, y, f(r - d, w)) for w in (.115, .22, .32, .418)] for r, y in out]
            A, B = rows(0), rows(t)
            sheets([(A, lambda p: V((p.x, .5, p.z)))], n, "capsule_o")
            sheets([(B, lambda p: V((-p.x, -.5, -p.z)))], n, "cabin_in")
            sheets([([[A[i][3] for i in (0, 1)], [B[i][3] for i in (0, 1)]], lambda p, s=s: V((-s, 0, 0))), ([[A[i][0] for i in (0, 1)], [B[i][0] for i in (0, 1)]], lambda p, s=s: V((s, 0, 0)))], n, "alu")
        for y, u in ((a, 1), (b, -1)):
            sheets([([[pol(cap(y) - d, y, 90 + math.degrees(math.asin(w / (cap(y) - d)))) for w in (-.115, 0, .115)] for d in (0, t)], lambda p, u=u: V((0, u, 0)))], n, "alu")
    with S.part(name="crew hatch window"):
        pane(a, b, .115, 90, n)
    with S.part(name="crew hatch lever"):
        r = cap(st(57.36)) - t
        cyl(.05, .03, (.22, st(57.36), r - .04), n, "steel", "Z", 20, .004)
        sweep([(.22, st(57.36), r - .055), (.02, st(57.355), r - .065), (-.02, st(57.355), r - .065)], .012, n, "red", 10)
        for x, s in ((-.30, 57.32), (.33, 57.32), (-.30, 57.78), (.33, 57.78)):
            q = math.sqrt((cap(st(s)) - t) ** 2 - x * x)
            box(.08, .05, .03, (x, st(s), q - .012), n, "steel", .005)
    HS = (z0 - z1) / (HATCH[1] - HATCH[0])
    with S.part(name="crew hatch hinge"):
        for f_ in (.2, .8):
            y = HATCH[0] + f_ * .62
            q = math.sqrt(cap(y) ** 2 - .43 ** 2)
            sweep([(-.4365, y - .05, q + .05 * HS + .019), (-.4365, y + .05, q - .05 * HS + .019)], .011, n, "steel", 10)
            box(.07, .06, .008, (-.402, y, math.sqrt(cap(y) ** 2 - .402 ** 2) + .010), n, "steel", .002, rot=[("X", -32.5), ("Y", -18)])
    with S.part(name="capsule window"):
        for w, a_ in WINS:
            pane(*WIN, w, a_, C)
    with S.part(name="capsule window rim"):
        for w, a_ in WINS:
            y0_, y1_ = WIN
            for y in (y0_, y1_):
                sweep([pol(cap(y) + .004, y, a_ + math.degrees(math.asin(k * w / cap(y)))) for k in (-1, 0, 1)], .009, C, "silver_o", 8)
            for s in (-1, 1):
                sweep([pol(cap(y) + .004, y, a_ + s * math.degrees(math.asin(w / cap(y)))) for y in (y0_, y1_)], .009, C, "silver_o", 8)
    with S.part(name="attitude nozzle"):
        for a_ in (60, 120, 240, 300):
            for d in (-3, 3):
                cyl(.045, .02, pol(cap(st(56.92)) + .002, st(56.92), a_ + d), C, "burnt_steel", "X", 16, .003, rot=[("Z", 32.5), ("Y", -a_ - d)])


def pane(y0, y1, w, az, node, mat="glass"):
    """one thick pane set half way into an opening of the capsule wall"""
    f = lambda r: math.degrees(math.asin(w / r))
    A = [[pol(cap(y) - .05, y, az + k * f(cap(y) - .05)) for k in (-1, 0, 1)] for y in (y0, y1)]
    sheets([(A, lambda p: V((p.x, .3, p.z)))], node, mat)


def cabin():
    F = st(56.80)
    ri = lambda s: cap(st(s)) - .11
    with S.part(name="cabin floor", longest=.45):
        lathe([(0, -.03), (ri(56.80) - .005, -.03), (ri(56.80) - .005, 0), (0, 0)], (0, F, 0), C, "floor_grey", seg=64)
    # three couches: backs to the heat shield, heads to the hatch, knees up
    for i, x in enumerate((-.62, 0, .62)):
        nm = ("left", "middle", "right")[i] + " couch"
        with S.part(name=nm + " frame"):
            for dx in (-.235, .235):
                sweep(P.path([(x + dx, F + .20, .98), (x + dx, F + .20, -.02), (x + dx, F + .52, -.36), (x + dx, F + .24, -.72), (x + dx, F + .24, -.90)], .06, 4), .017, C, "alu", 10)
                for z in (.80, .05, -.70):
                    sweep([(x + dx, F + .20 + (.04 if z < -.5 else 0), z), (x + dx, F - .005, z)], .015, C, "steel", 8)
            for z in (.95, .40, 0):
                sweep([(x - .235, F + .20, z), (x + .235, F + .20, z)], .013, C, "alu", 8)
        with S.part(name=nm + " cushion"):
            box(.43, .07, .28, (x, F + .245, .82), C, "couch", .028, seg=2)
            box(.45, .07, .62, (x, F + .245, .34), C, "couch", .028, seg=2)
            d = math.degrees(math.atan2(.32, .34))
            box(.43, .06, .42, (x, F + .245 + .155, -.185), C, "couch", .026, rot=[("X", d)], seg=2)
            box(.40, .05, .40, (x, F + .42, -.56), C, "couch", .022, rot=[("X", -38)], seg=2)
        with S.part(name=nm + " belt"):
            for dx in (-.10, .10):
                P.surface(lambda u, v, dx=dx: (x + dx + .02 * (2 * u - 1), F + .285 + .004 * math.sin(9 * v), .62 - .55 * v), 2, 8, .003, C, "belt")
            cyl(.03, .014, (x, F + .293, .10), C, "steel", "Y", 18, .003)
        with S.part(name="arm rest"):
            for dx in ((-.27, .27) if i != 1 else (.27,)):
                box(.06, .03, .30, (x + dx, F + .40, .16), C, "couch", .012, seg=3)
                sweep([(x + dx, F + .39, .10), (x + dx * .87, F + .20, .10)], .012, C, "alu", 8)
        if i != 1:
            with S.part(name="hand controller"):
                box(.06, .06, .07, (x + .27, F + .445, .00), C, "box_grey", .008)
                lathe([(0, 0), (.014, 0), (.018, .03), (.016, .07), (.021, .10), (.012, .12), (0, .12)], (x + .27, F + .475, .00), C, "box_black", seg=16)
    # the main board above the couches, tipped towards the heads
    a = 24
    c0 = V((0, st(58.02), -.12))
    ca, sa = math.cos(a * RAD), math.sin(a * RAD)
    on = lambda x, v, d=0.0: tuple(c0 + V((x, -d * ca + v * sa, v * ca + d * sa)))      # v along the board to the hatch side, d out of its face, down
    with S.part(name="main board", longest=.35):
        box(1.30, .05, .56, tuple(c0 + V((0, .025 * ca, -.025 * sa))), C, "board", .008, rot=[("X", -a)])
        for s in (-1, 1):
            box(.05, .10, .60, tuple(V(on(s * .665, 0, -.02))), C, "board", .008, rot=[("X", -a)])
            sweep([on(s * .64, -.26, -.03), (s * .64, st(58.02), -.62)], .018, C, "alu", 8)
            sweep([on(s * .60, .2, -.05), (s * .52, st(58.33), .28)], .016, C, "alu", 8)
    dials = [(-.56, .13), (-.42, .13), (-.56, -.02), (-.42, -.02), (-.23, .10), (.23, .10), (.42, .13), (.56, .13), (.42, -.02), (.56, -.02)]
    with S.part(name="board dial"):
        for x, v in dials:
            r = .072 if abs(x) < .3 else .052
            lathe([(r - .008, .001), (r + .006, .001), (r + .006, .012), (r, .016), (r - .008, .012), (r - .008, .001)], on(x, v, 0), C, "box_black", seg=28, rot=[("X", 180 - a)])
            face(on, x, v, r - .006, .004, C, "dial")
    with S.part(name="board switch"):
        L = []
        for k in range(22):
            for v in (-.12, -.19, .22) if abs(-.55 + k * .0524) > .12 else (-.06, -.14, -.2):
                L.append((-.55 + k * .0524, v))
        heads([(on(x, v, .001), (0, -ca, sa)) for x, v in L], .0085, C, "steel", 2.2, 6)
    with S.part(name="board screen"):
        box(.17, .012, .13, on(0, .14, .006), C, "box_black", .003, rot=[("X", -a)])
        box(.13, .006, .09, on(0, .14, .014), C, "screen", .001, rot=[("X", -a)])
        box(.14, .012, .06, on(0, .03, .006), C, "box_black", .003, rot=[("X", -a)])
        heads([(on(-.05 + .02 * k, .02 + .02 * j, .012), (0, -ca, sa)) for k in range(6) for j in range(2)], .007, C, "dial_white", .8, 4)
    # lockers and boxes round the wall
    with S.part(name="equipment bay", longest=.4):
        box(1.10, .62, .34, (0, F + .33, -1.13), C, "locker", .012)
        for x in (-.36, 0, .36):
            for k in (0, 1):
                box(.33, .27, .012, (x, F + .18 + .30 * k, -.955), C, "locker_front", .004)
                sweep(P.path([(x - .06, F + .18 + .3 * k, -.95), (x - .06, F + .18 + .3 * k, -.925), (x + .06, F + .18 + .3 * k, -.925), (x + .06, F + .18 + .3 * k, -.95)], .01, 3), .005, C, "steel", 6)
        box(.80, .20, .24, (0, F + .74, -.98), C, "box_grey", .015)
    with S.part(name="sextant"):
        cyl(.05, .14, (-.16, F + .77, -.83), C, "box_black", "Z", 24, .006)
        cyl(.032, .08, (-.16, F + .77, -.74), C, "steel", "Z", 20, .004)
        cyl(.045, .12, (.10, F + .77, -.84), C, "box_black", "Z", 24, .006)
    for s, nm, m in ((-1, "food locker", "locker"), (1, "water tank", "box_grey")):
        with S.part(name=nm):
            box(.26, .34, .62, (s * 1.24, F + .175, .12), C, m, .02)
            for k in (-1, 1):
                box(.012, .28, .28, (s * 1.105, F + .175, .12 + k * .15), C, "locker_front", .003)
                cyl(.014, .02, (s * 1.095, F + .175, .12 + k * .15), C, "steel", "X", 12, .002)
    with S.part(name="oxygen hose"):
        for i, x in enumerate((-.62, 0, .62)):
            sweep(P.path([(x + .05, F + .86, -.86), (x + .1, F + .84, -.60), (x + .16, F + .62, -.30), (x + .17, F + .33, .02), (x + .12, F + .31, .24)], .12, 5), .018, C, "hose", 10)
            cyl(.026, .03, (x + .12, F + .31, .25), C, "red", "Z", 14, .003)
    with S.part(name="fire bottle"):
        lathe([(0, 0), (.045, 0), (.05, .01), (.05, .24), (.035, .28), (.015, .30), (.015, .33), (0, .33)], (-1.0, F + .005, .72), C, "red", seg=20)
        box(.12, .03, .02, (-1.0, F + .17, .775), C, "steel", .003)
    with S.part(name="flight plan"):
        box(.16, .012, .22, (.62, F + .294, .42), C, "paper", .002, rot=[("Y", 12)])
    with S.part(name="cabin lamp"):
        for s in (-1, 1):
            box(.05, .05, .26, (s * .50, st(58.40), .0), C, "box_grey", .008, rot=[("Z", s * 40)])
            box(.034, .02, .22, (s * .485, st(58.378), .0), C, "lamp", .006, rot=[("Z", s * 40)])
    r1 = cap(st(58.85)) - .11
    with S.part(name="tunnel hatch"):
        lathe([(0, 0), (r1 - .012, 0), (r1 - .002, .012), (r1 - .002, .06), (0, .08)], (0, st(59.12), 0), C, "cabin_in", seg=48)
        sweep(P.path([(-.14, st(59.12), 0), (-.14, st(59.06), 0), (.14, st(59.06), 0), (.14, st(59.12), 0)], .03, 4), .012, C, "steel", 10)
        cyl(.05, .03, (0, st(59.11), .17), C, "steel", "Y", 20, .004)
        sweep([(0, st(59.09), .17), (.12, st(59.085), .24)], .010, C, "red", 8)
    with S.part(name="tunnel ring"):
        hoop(r1, st(58.90), .05, .02, C, "alu", n=48, out=-1)


def face(on, x, v, r, d, node, mat, n=28):
    """a dial: a disc with its picture upright for the man in the couch"""
    c = on(x, v, d)
    P_ = lambda k, q: on(x + q * math.cos(k * 2 * PI / n), v + q * math.sin(k * 2 * PI / n), d)
    rows = [[P_(k, q) for k in range(n + 1)] for q in (r * .02, r)]
    uv = [[(.5 + q * math.cos(k * 2 * PI / n), .5 - q * math.sin(k * 2 * PI / n)) for k in range(n + 1)] for q in (.01, .5)]
    nn = V(on(0, 0, 1)) - V(on(0, 0, 0))
    sheets([(rows, lambda p: nn, uv)], node, mat, uv="strip")


def tower():
    co = lambda y: cap(y) + .072
    hole = (HATCH[0] - .05, HATCH[1] + .05, .475, 90)
    with S.part(name="escape cover", longest=.9):
        holed(co, st(56.86), st(58.85), .02, hole, E, "white_o", "honeycomb", "alu", 72, ends=(1, 0))
        r = co(st(58.85))
        wall([(r, st(58.85)), (r, st(59.40))], [(r - .02, st(58.85)), (r - .02, st(59.40))], E, "red_o", "honeycomb", "alu", n=72, ends=(0, 0))
        lathe([(0, 0), (r - .001, 0), (r - .001, .03), (.30, .10), (0, .10)], (0, st(59.38), 0), E, "red_o", seg=72)
    with S.part(name="escape cover band"):
        for s, h in ((56.93, .10), (58.55, .24)):
            wall([(co(st(s - h / 2)) + .008, st(s - h / 2)), (co(st(s + h / 2)) + .008, st(s + h / 2))], [(co(st(s - h / 2)) - .002, st(s - h / 2)), (co(st(s + h / 2)) - .002, st(s + h / 2))], E, "red_o", n=72)
    leg = lambda k, f: V(pol(.70, st(58.70), 45 + 90 * k)).lerp(V(pol(.34, st(61.92), 45 + 90 * k)), f)
    with S.part(name="tower leg", longest=1.7):
        for k in range(4):
            sweep([tuple(leg(k, 0)), tuple(leg(k, 1))], .042, E, "tower_red", 12)
            cyl(.08, .10, tuple(leg(k, .015)), E, "steel", seg=16, bevel=.01)
    with S.part(name="tower strut", longest=1.7):
        F_ = (.22, .50, .76, .985)
        for k in range(4):
            for i, f in enumerate(F_):
                sweep([tuple(leg(k, f)), tuple(leg(k + 1, f))], .024, E, "tower_red", 8)
                if i < 3:
                    sweep([tuple(leg(k + i % 2, f)), tuple(leg(k + (i + 1) % 2, F_[i + 1]))], .020, E, "tower_red", 8)
    R = .33
    with S.part(name="escape rocket", longest=1.7):
        lathe([(0, 61.86), (.50, 61.86), (.52, 61.90), (.36, 62.25), (R, 62.32), (R, 66.45), (0, 66.45)][:-1] + [(0, 66.45)], (0, Y0, 0), E, "white_o", seg=64)
        lathe([(R + .008, 65.2), (R + .008, 65.8), (R - .004, 65.8), (R - .004, 65.2), (R + .008, 65.2)], (0, Y0, 0), E, "red_o", seg=64)
        lathe([(R + .008, 62.6), (R + .008, 63.0), (R - .004, 63.0), (R - .004, 62.6), (R + .008, 62.6)], (0, Y0, 0), E, "red_o", seg=64)
    with S.part(name="escape nozzle"):
        for k in range(4):
            a = 90 * k
            d = V(pol(math.sin(35 * RAD), -math.cos(35 * RAD), a))
            o = V(pol(.38, st(62.02), a))
            pr = [(.075, 0), (.085, .10), (.20, .46), (.185, .46), (.07, .12), (0, .10)]
            lathe([(r, -h) for r, h in [(0, 0)] + pr][::-1], tuple(o), E, "burnt_steel", seg=28, rot=[("Z", 35), ("Y", -a)])
    with S.part(name="escape nose", longest=1.7):
        lathe([(R, 66.44), (R, 67.15), (.30, 67.35), (.22, 67.62), (.15, 67.80), (.13, 67.95), (.085, 68.05), (0, 68.10)], (0, Y0, 0), E, "red_o", seg=64)
        cyl(.055, .10, (0, st(66.8), R), E, "burnt_steel", "Z", 20, .004)
        hoop(R, st(66.46), .06, .012, E, "steel", n=64)
