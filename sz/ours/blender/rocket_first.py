"""rocket_first.py: the low launch stand with its eight hold-down arms, and the first stage: tail with fins and eight engines, nine tanks (one with a skin panel that opens), top frame with its seal plate."""
import math

import shapes as S
import ward_parts as P
from rocket_kit import *

F, LS = "first stage", "launch stand"
TAIL, TR = 3.265, .89           # radius of the tail and of an outer tank
TC = 2.375                      # radius of the circle the outer tanks stand on
DIAG = [45, 135, 225, 315]


def build():
    S.node(LS, (0, 0, 0))
    S.node(F, (0, Y0, 0))
    stand()
    tail()
    engines()
    tanks()
    top()


# ── the stand ──
def stand():
    n, H, h = 64, 6.4, 1.6
    az = [360 * i / n for i in range(n + 1)]
    ring = lambda k, y: [pol(3.95 + (H / max(abs(math.cos(a * RAD)), abs(math.sin(a * RAD))) - 3.95) * k, y, a) for a in az]
    up, dn = (lambda p: V((0, 1, 0))), (lambda p: V((0, -1, 0)))
    with S.part(name="stand deck", longest=.9):
        ks = [0, .25, .5, .75, 1]
        sheets([([ring(k, DECK) for k in ks], up), ([ring(k, DECK - h) for k in ks], dn),
                ([ring(1, y) for y in (DECK - h, DECK - h / 2, DECK)], lambda p: V((p.x if abs(p.x) > abs(p.z) else 0, 0, p.z if abs(p.z) >= abs(p.x) else 0)))], LS, "concrete")
    with S.part(name="deck lining", longest=.9):
        P.ring([(3.95, DECK - h - .02), (3.99, DECK - h - .02), (3.99, DECK + .03), (4.25, DECK + .03), (4.25, DECK + .05), (3.93, DECK + .05), (3.93, DECK - h - .02)][:-1], (0, 0, 0), LS, "stand_steel", "Y", 96)
    with S.part(name="stand leg", longest=2.6):
        for x in (-1, 1):
            for z in (-1, 1):
                box(2.3, DECK - h + .25, 2.3, (x * 5.2, (DECK - h - .25) / 2 + .0, z * 5.2), LS, "concrete", .06)
                box(2.9, .35, 2.9, (x * 5.2, .155, z * 5.2), LS, "concrete", .05)
    with S.part(name="flame deflector", longest=.9):
        pr = [(-3.3, .06), (-3.3, .12), (-2.2, .55), (-1.2, 1.55), (-.45, 2.95), (0, 3.6), (.45, 2.95), (1.2, 1.55), (2.2, .55), (3.3, .12), (3.3, .06)]
        sheets([([[(x, y, z) for z in (-2.9, -1.45, 0, 1.45, 2.9)] for x, y in pr[1:6]], lambda p: V((-1, 1, 0))), ([[(x, y, z) for z in (-2.9, -1.45, 0, 1.45, 2.9)] for x, y in pr[5:10]], lambda p: V((1, 1, 0)))], LS, "burnt_steel")
    with S.part(name="deflector frame", longest=3):
        for z in (-2.86, 2.86):
            for a, b in zip(pr[1:9], pr[2:10]):
                sweep([(a[0], a[1] - .09, z), (b[0], b[1] - .09, z)], .07, LS, "stand_steel", 8)
            for x in (-1.2, 0, 1.2):
                y = {0: 3.5}.get(x, 1.46)
                box(.16, y, .16, (x, y / 2 - .02, z), LS, "stand_steel", .008)
        for x in (-3.3, 3.3):
            box(.2, .16, 5.9, (x, .06, 0), LS, "stand_steel", .01)
    # supports and hold-down arms, one of each at every 45 degrees
    pads = []
    for i in range(8):
        a = 45 * i
        u = lambda r, y, t=0.0, a=a: tuple(V(pol(r, y, a)) + V(pol(1, 0, a + 90)) * t)
        with S.part(name="support post", longest=3):
            for t in (-.34, .34):
                sweep([u(4.62, DECK + .02, t), u(4.62, DECK + 1.15, t)], .085, LS, "stand_yellow", 10)
                sweep([u(5.35, DECK + .02, t), u(4.62, DECK + 1.1, t)], .06, LS, "stand_yellow", 10)
                sweep([u(4.66, DECK + 1.12, t), u(3.16, st(1.35) - .12, t * .35)], .095, LS, "stand_yellow", 10)
                cyl(.17, .05, u(4.62, DECK + .02, t), LS, "stand_steel", seg=10)
                cyl(.14, .05, u(5.35, DECK + .02, t), LS, "stand_steel", seg=10)
            sweep([u(4.62, DECK + 1.15, -.42), u(4.62, DECK + 1.15, .42)], .1, LS, "stand_yellow", 12)
        pads.append(u(3.1, st(1.35) - .065))
        n_ = S.node(f"hold-down arm {i + 1}", u(4.55, st(1.62)), LS)
        with S.part(name="hold-down arm", longest=1.0):
            sweep([u(4.55, st(1.62), -.215), u(4.55, st(1.62), .215)], .085, n_, "steel", 14)
            for t in (-.13, .13):
                sweep([u(4.55, st(1.62), t), u(3.95, st(1.98), t), u(3.52, st(1.86), t), u(3.40, st(1.665), t)], [.07, .085, .075, .06], n_, "arm_red", 10)
            sweep([u(3.385, st(1.655), -.19), u(3.385, st(1.655), .19)], .055, n_, "steel", 12)
            sweep([u(3.95, st(1.98), -.13), u(3.95, st(1.98), .13)], .05, n_, "steel", 10)
        with S.part(name="arm stand", longest=1.0):
            for t in (-.30, .30):
                sweep([u(4.55, st(1.62), t * .75), u(4.55, st(1.62), t * 1.15)], .045, LS, "stand_steel", 12)   # the pin the arm turns on
                sweep([u(4.55, DECK + 1.2, t), u(4.55, st(1.62), t)], .07, LS, "stand_yellow", 10)
                cyl(.12, .07, u(4.55, st(1.62), t), LS, "stand_steel", "X", 16, rot=[("Y", 90 - a)])
    with S.part(name="support pad"):
        for q in pads:
            cyl(.17, .125, q, LS, "steel", seg=20, bevel=.01)
    with S.part(name="stand rail", longest=3):
        for y in (.55, 1.05):
            for s in (-1, 1):
                sweep([(-6.25, DECK + y, s * 6.25), (6.25, DECK + y, s * 6.25)], .024, LS, "stand_yellow", 5)
                sweep([(s * 6.25, DECK + y, -6.25), (s * 6.25, DECK + y, 6.25 if s > 0 else 6.25)], .024, LS, "stand_yellow", 5)
        for k in range(-3, 4):
            for s in (-1, 1):
                sweep([(k * 2.0833, DECK, s * 6.25), (k * 2.0833, DECK + 1.05, s * 6.25)], .022, LS, "stand_yellow", 6)
                if abs(k) < 3:
                    sweep([(s * 6.25, DECK, k * 2.0833), (s * 6.25, DECK + 1.05, k * 2.0833)], .022, LS, "stand_yellow", 6)
    with S.part(name="stand ladder", longest=3):
        for z in (-.24, .24):
            sweep([(-6.62, .0, z + 2.2), (-6.62, DECK + 1.1, z + 2.2)], .026, LS, "stand_yellow", 6)
            for y in (1.2, 3.4, 5.4, 7.6):
                sweep([(-6.62, y, z + 2.2), (-6.38 if y > 6.6 else -6.33, y, z + 2.2)], .018, LS, "stand_yellow", 6)
        for i in range(31):
            sweep([(-6.62, .3 + i * .28, 1.96), (-6.62, .3 + i * .28, 2.44)], .013, LS, "stand_yellow", 6)
    with S.part(name="water ring", longest=1.4):
        sweep([pol(4.12, DECK + .19, i * 7.5) for i in range(48)], .075, LS, "stand_grey", 10, closed=True)
        for i in range(16):
            sweep([pol(4.12, DECK + .19, i * 22.5 + 11.25), pol(3.90, DECK + .26, i * 22.5 + 11.25)], .03, LS, "brass", 8)
        sweep(P.path([(4.12, DECK + .19, .8), (5.9, DECK + .19, .8), (5.9, DECK + .19, 2.9), (6.55, DECK + .19, 2.9), (6.55, .5, 2.9), (6.55, .5, 5.0)], .2, 5), .075, LS, "stand_grey", 12)


# ── tail ──
def tail():
    hat = (st(2.05), st(3.35), .5, 90)
    with S.part(name="tail skin"):
        holed(lambda y: TAIL, st(1.35), st(4.6), .03, hat, F, "white_o", "primer", "alu")
    fins = [22.5 + 45 * i for i in range(8)]
    away = lambda a, L, d: all(abs((a - b + 180) % 360 - 180) > d for b in L)
    with S.part(name="tail rib", longest=9):
        A = [i * 3.75 for i in range(96)]
        ribs(TAIL, [a for a in A if away(a, fins, 3) and away(a, [90], 12)], st(1.72), st(4.45), .028, .06, F, "white_o")
        for a, b in ((1.72, 1.97), (3.43, 4.45)):
            ribs(TAIL, [a_ for a_ in A if not away(a_, [90], 12) and away(a_, fins, 3)], st(a), st(b), .028, .06, F, "white_o")
        ribs(TAIL - .03, [a for a in A[::2] if away(a, [90], 12)], st(1.6), st(3.75), .05, .035, F, "primer", out=-1)
    with S.part(name="tail ring"):
        hoop(TAIL, st(1.51), .32, .032, F, "red_o")
        hoop(TAIL, st(4.54), .16, .034, F, "red_o")
        for s in (2.0, 3.40):
            hoop(TAIL - .03, st(s), .07, .09, F, "primer", out=-1)
    with S.part(name="tail hatch frame"):
        frame(lambda y: TAIL, .03, st(2.05), st(3.35), .5, 90, F, "alu")
    n = S.node("tail hatch", (-.5, st(2.7), math.sqrt(TAIL ** 2 - .25)), F)
    with S.part(name="tail hatch skin"):
        leaf(lambda y: TAIL, st(2.05), st(3.35), .03, .5, 90, n, "white_o", "primer", "alu")
        ribs(TAIL - .03, [84, 90, 96], st(2.12), st(3.28), .03, .04, n, "primer", out=-1)
    with S.part(name="tail hatch latch"):
        for s in (2.3, 3.1):
            q = pol(TAIL + .012, st(s), 90 - 7.4)
            box(.09, .05, .02, q, n, "steel", .004, rot=[("Y", 7.4)])
        heads([(pol(TAIL, st(2.05 + .07 + i * .145), 90 + k * 8.1), pol(1, 0, 90 + k * 8.1)) for i in range(9) for k in (-1, 1)], .012, n, "steel")
    with S.part(name="hold-down lug"):
        for i in range(8):
            box(.18, .14, .30, pol(TAIL + .065, st(1.52), 45 * i), F, "steel", .012, rot=[("Y", -45 * i)])
    # base heat shield, fire wall, the deck the tanks stand in
    circ = lambda x, z, r, m=32: [(x + r * math.cos(2 * PI * i / m), -z + r * math.sin(2 * PI * i / m)) for i in range(m)]
    inner = [pol(.9, 0, a) for a in (0, 90, 180, 270)]
    outer = [pol(2.41, 0, a) for a in DIAG]
    with S.part(name="heat shield", longest=.9):
        S.plate(circ(0, 0, TAIL - .034, 96), [circ(q[0], q[2], .60) for q in inner] + [circ(q[0], q[2], .72) for q in outer], .06, (0, st(1.42), 0), F, "burnt_white", 0, rot=[("X", -90)])
    with S.part(name="fire wall", longest=.9):
        S.plate(circ(0, 0, TAIL - .034, 96), [], .05, (0, st(3.8), 0), F, "primer", 0, rot=[("X", -90)])
    with S.part(name="tank deck", longest=.9):
        S.plate(circ(0, 0, TAIL + .01, 96), [], .04, (0, st(4.6), 0), F, "white_o", 0, rot=[("X", -90)])
    with S.part(name="thrust barrel"):
        wall([(1.45, st(2.95)), (1.45, st(3.8))], [(1.40, st(2.95)), (1.40, st(3.8))], F, "primer", n=48)
        cyl(1.5, .12, (0, st(2.89), 0), F, "alu", seg=48, bevel=.01)
        ribs(1.45, [i * 15 for i in range(24)], st(2.95), st(3.79), .06, .05, F, "primer")
    with S.part(name="thrust beam"):
        for a in DIAG:
            for t, h in ((3.0, .06), (3.72, .08)):
                box(1.78, h, .34, pol(1.45 + .87, st(t), a), F, "alu", .006, rot=[("Y", -a)])
            box(1.76, .68, .05, pol(1.45 + .87, st(3.36), a), F, "primer", .003, rot=[("Y", -a)])
            for r in (1.75, 2.15, 2.55, 2.95):
                box(.03, .66, .26, pol(r, st(3.36), a), F, "alu", .003, rot=[("Y", -a)])
    with S.part(name="engine mount"):
        for q in inner:
            cyl(.17, .24, (q[0], st(2.73), q[2]), F, "steel", seg=20, bevel=.01)
        for q in outer:
            cyl(.19, .36, (q[0], st(2.80), q[2]), F, "steel", seg=20, bevel=.01)
    # fins: swept in front, blunt behind
    for a in fins:
        with S.part(name="fin", longest=1.2):
            u = lambda r, s, t, a=a: tuple(V(pol(r, st(s), a)) + V(pol(1, 0, a + 90)) * t)
            sec = lambda r, lo, hi, th: [u(r, lo, -th * .8), u(r, lo + (hi - lo) * .35, -th), u(r, hi - .25 * (hi - lo), -th * .8), u(r, hi, -.012), u(r, hi, .012), u(r, hi - .25 * (hi - lo), th * .8), u(r, lo + (hi - lo) * .35, th), u(r, lo, th * .8)]
            A = [sec(TAIL - .01, .55, 4.35, .15), sec(4.2, .55, 3.52, .115), sec(5.1, .55, 2.72, .08), sec(6.01, .55, 1.92, .045)]
            g = V(pol(1, 0, a + 90))
            m = V(u(4.5, 1.8, 0))
            sheets([([r[0:4] for r in A], lambda p, g=g: -g), ([r[4:8] for r in A], lambda p, g=g: g), ([[r[3], r[4]] for r in A], lambda p: V((0, 1, 0))), ([[r[7], r[0]] for r in A], lambda p: V((0, -1, 0))),
                    ([[A[3][0], A[3][7]], [A[3][1], A[3][6]], [A[3][2], A[3][5]], [A[3][3], A[3][4]]], lambda p, a=a: V(pol(1, 0, a)))], F, "red_o")
        with S.part(name="fin root"):
            for s in (-1, 1):
                sweep([u(TAIL + .02, .58, s * .125), u(TAIL + .02, 1.9, s * .155), u(TAIL + .02, 3.4, s * .125), u(TAIL + .02, 4.3, s * .03)], .028, F, "white_o", 8)
            heads([(tuple(V(u(r, s_, sd * (.152 - (r - TAIL) * .037)))), g * sd) for sd in (-1, 1) for r, m_ in ((3.42, 12), (5.05, 6)) for s_ in [.75 + i * (.54 if m_ == 12 else .6) for i in range(m_ // 2)]], .016, F, "steel")
    # what stands in the tail
    with S.part(name="work lamp"):
        lamp((0, st(3.8), 1.95), F)
    with S.part(name="control box"):
        for i, a in enumerate((8, 172, 188, 352)):
            box(.42, .55, .26, pol(3.0, st(2.65 + .0 * i), a), F, "box_grey", .02, rot=[("Y", 90 - a)])
            for k in (-.12, .0, .12):
                cyl(.03, .05, tuple(V(pol(3.0, st(2.95), a)) + V(pol(k, 0, a + 90))), F, "brass", seg=12)
    with S.part(name="nitrogen bottle"):
        for a in (75, 105, 255, 285):
            ball(.24, pol(2.88, st(1.78), a), F, "titan", 24)
            cyl(.03, .3, pol(2.88, st(2.13), a), F, "steel", seg=10)
            box(.05, .5, .3, pol(3.17, st(1.78), a), F, "primer", .006, rot=[("Y", -a)])
    with S.part(name="cable loom", longest=1.5):
        for r, s in ((3.12, 3.55), (3.12, 3.62)):
            sweep([pol(r, st(s), 100 + i * 7.5) for i in range(46)], .025, F, "loom", 8)


def lamp(top, node, drop=.12):
    """a caged work lamp under a ceiling: `top` = where it is screwed on; the light itself hangs 40 cm lower in the module"""
    x, y, z = top
    cyl(.055, .02, (x, y - .01, z), node, "box_grey", seg=20)
    cyl(.045, drop, (x, y - drop / 2, z), node, "box_grey", seg=20, bevel=.006)
    ball(.05, (x, y - drop - .035, z), node, "lamp", 18, 1.2)
    for k in range(4):
        c, s = math.cos(k * PI / 2) * .062, math.sin(k * PI / 2) * .062
        sweep(P.path([(x + c * .7, y - drop + .005, z + s * .7), (x + c, y - drop - .03, z + s), (x + c * .8, y - drop - .09, z + s * .8), (x, y - drop - .115, z)], .02, 3), .004, node, "steel", 6)
    sweep([(x + .066 * math.cos(i * PI / 8), y - drop - .035, z + .066 * math.sin(i * PI / 8)) for i in range(16)], .004, node, "steel", 6, closed=True)


# ── eight engines ──
def h1(x, z, a, node, name):
    """one kerosene engine: bell of tubes, chamber, gimbal, and the pump set beside it, turned to azimuth a"""
    Y = st
    c = (x, z)
    q = lambda r, s, t=0.0: tuple(V((x, Y(s), z)) + V(pol(r, 0, a)) + V(pol(t, 0, a + 90)))
    with S.part(name=f"{name} bell", longest=1.6):
        bell(nozzle(.585, .205, 1.45), .022, (x, st(0), z), node, "tube_steel", "bell_in", 44, (.03, .45, .95) if "out" in name else (.03, .60))
        lathe([(.205, 1.43), (.235, 1.43), (.25, 1.50), (.30, 1.72), (.30, 2.08), (.34, 2.08), (.34, 2.14), (.30, 2.16), (.27, 2.26), (.12, 2.32), (0, 2.32)], (x, Y0, z), node, "tube_steel", seg=40)
        lathe([(.205, 1.46), (.10, 1.47), (0, 1.47)][::-1], (x, Y0, z), node, "bell_in", seg=40)
    with S.part(name=f"{name} gimbal"):
        cyl(.10, .14, (x, Y(2.37), z), node, "steel", seg=16, bevel=.01)
        ball(.115, (x, Y(2.50), z), node, "steel", 18)
        box(.34, .05, .10, (x, Y(2.42), z), node, "steel", .008, rot=[("Y", -a)])
        heads([(tuple(V((x, Y(2.14), z)) + V(pol(.32, 0, i * 30))), (0, 1, 0)) for i in range(12)], .016, node)
    with S.part(name=f"{name} pump"):
        ax = [("Y", -(a + 90))]
        box(.16, .34, .30, q(.52, 1.92), node, "cast_alu", .03, rot=[("Y", -a)])
        for t, r in ((-.20, .17), (.20, .155)):
            cyl(r, .13, q(.52, 1.98, t), node, "cast_alu", "X", 28, .03, rot=ax)
            cyl(r * .55, .10, q(.52, 1.98, t * 1.5), node, "steel", "X", 20, .008, rot=ax)
        cyl(.18, .10, q(.52, 1.70), node, "steel", seg=28, bevel=.015)
        cyl(.12, .10, q(.52, 1.62), node, "burnt_steel", seg=24, bevel=.01)
        ball(.075, q(.46, 1.62, -.24), node, "burnt_steel", 16)
        sweep(P.path([q(.46, 1.62, -.20), q(.46, 1.62, -.05), q(.52, 1.66, 0)], .04, 3), .035, node, "burnt_steel", 10)
    with S.part(name=f"{name} pipe"):
        sweep(P.path([q(.52, 2.05, -.20), q(.52, 2.30, -.20), q(.10, 2.30, -.16)], .10, 4), .055, node, "steel", 12)
        sweep(P.path([q(.52, 1.90, .23), q(.50, 1.56, .27), q(.24, 1.56, .10)], .10, 4), .045, node, "steel", 12)
        sweep(P.path([q(.52, 1.60), q(.50, 1.30), q(.60, .85), q(.70, .42)], .12, 4), .07, node, "burnt_steel", 14)
        sweep(P.path([q(.30, 2.05, .1), q(.40, 2.12, .1), q(.45, 1.95, .12)], .05, 3), .014, node, "copper", 8)
    return q


def engines():
    for i, a in enumerate((0, 90, 180, 270)):
        x, _, z = pol(.9, 0, a)
        h1(x, z, a, F, "inner engine")
        curtain(x, z, .60)
        feed(x, z, a, F)
    for i, a in enumerate(DIAG):
        x, _, z = pol(2.41, 0, a)
        n = S.node(f"outboard engine {i + 1}", (x, st(2.50), z), F)
        b = a + 90
        h1(x, z, b, n, "outboard engine")
        curtain(x, z, .72)
        feed(x, z, b, F)
        with S.part(name="gimbal jack"):   # two rams per engine; their lower eyes ride with it
            for s in (-1, 1):
                p = V((x, 0, z)) + V(pol(.32, 0, a + 180 + s * 38))
                sweep([(p.x, st(3.0), p.z), (p.x, st(2.62), p.z)], .045, F, "steel", 12)
                cyl(.06, .05, (p.x, st(2.96), p.z), F, "box_grey", seg=14)


def curtain(x, z, r):
    """the glass-cloth curtain between the heat shield and the bell: it lets the engine swing"""
    with S.part(name="flame curtain", longest=1):
        pr = [(r + .02, 1.44), (r - .07, 1.37), (r - .13, 1.38), (.37, 1.16)]
        c = (x, z)
        wall([(q, st(s) - .016) for q, s in pr][::-1], [(q, st(s)) for q, s in pr][::-1], F, "curtain", n=20, c=c)


def feed(x, z, a, node):
    """suction lines from the fire wall down to the two pumps; a bellows takes up the swing"""
    q = lambda r, s, t=0.0: tuple(V((x, st(s), z)) + V(pol(r, 0, a)) + V(pol(t, 0, a + 90)))
    with S.part(name="suction line"):
        for t, r in ((-.36, .075), (.36, .065)):
            up = .62
            sweep(P.path([q(up, 3.8, t * 1.1), q(up, 2.55, t * 1.1), q(.52, 2.25, t * 1.36), q(.52, 1.98, t * 1.36), q(.52, 1.98, t * .92)], .10, 2), r, node, "frost_pipe" if t < 0 else "steel", 10)
            lathe([(r, 2.69), (r + .022, 2.715), (r + .004, 2.745), (r + .022, 2.775), (r, 2.80)], tuple(V(q(up, 0, t * 1.1))), node, "steel", seg=10)
            cyl(r + .05, .03, q(up, 3.78, t * 1.1), node, "steel", seg=18, bevel=.004)


# ── tanks ──
def tanks():
    lo, hi = st(4.62), st(22.75)
    with S.part(name="centre tank", longest=4):
        wall([(1.335, y) for y in ys(lo, hi, 3.7)], [(1.30, y) for y in ys(lo, hi, 3.7)], F, "white_o", n=48, ends=(0, 0))
    for i in range(8):
        a = 45 * i
        c = pol(TC, 0, a)[0::2]
        nm = "oxygen tank" if i % 2 else "fuel tank"
        with S.part(name=nm, longest=4):
            if a == 90:
                holed(lambda y: TR, lo, hi, .03, (st(5.2), st(11.2), .70, 90), F, "white_o", "alu_in", "cut_red", 56, c, 1.5, (0, 0))
            else:
                wall([(TR, y) for y in ys(lo, hi, 3.7)], [(TR - .03, y) for y in ys(lo, hi, 3.7)], F, "white_o", n=48, c=c, ends=(0, 0))
        with S.part(name="tank band", longest=3):
            for s, h, m in ((4.75, .22, "red_o"), (22.45, .5, "red_o")):
                hoop(TR, st(s), h, .012, F, m, c, 48)
    with S.part(name="tank strap", longest=2):   # the tanks are tied to each other half way up
        for i in range(8):
            for s in (9.0, 13.4, 17.8):
                a = 45 * i + 22.5
                box(.07, .16, .22, pol(TC * math.cos(22.5 * RAD), st(s), a), F, "alu", .008, rot=[("Y", -a)])
    with S.part(name="outer pipe", longest=2.5):   # pressure lines and a cable duct outside, in the grooves between the tanks
        for a, r in ((67.5, .05), (112.5, .05), (247.5, .06), (337.5, .04), (202.5, .05)):
            sweep([pol(2.86, st(4.62), a), pol(2.86, st(22.75), a)], r, F, "alu", 12)
            for k in range(9):
                box(.16, .05, .20, pol(2.82, st(5.5 + k * 2), a), F, "steel", .006, rot=[("Y", -a)])
        for a in (22.5, 157.5):
            box(.18, 18.1, .26, pol(2.86, st(13.68), a), F, "white_o", .02, rot=[("Y", -a)])
    # inside the opened tank: rounded ends, slosh rings, probe, gas line, outlet
    c = pol(TC, 0, 90)[0::2]
    dome = lambda y0, h, r, t, up: ([(r * math.cos(t_ * 9 * RAD) if t_ < 10 else 0, y0 + up * h * math.sin(t_ * 9 * RAD)) for t_ in range(11)], [((r - .02) * math.cos(t_ * 9 * RAD) if t_ < 10 else 0, y0 + up * (h - .02) * math.sin(t_ * 9 * RAD)) for t_ in range(11)])
    for nm, y0, up in (("tank floor dome", st(5.55), -1), ("tank top dome", st(21.9), 1)):
        o, n_ = dome(y0, .5, TR - .032, 0, up)
        with S.part(name=nm, longest=4):
            wall(o if up > 0 else o[::-1], n_ if up > 0 else n_[::-1], F, "alu_in", n=40, c=c)
    with S.part(name="slosh ring"):
        for k in range(14):
            y = st(5.95 + k * 1.15)
            wall([(TR - .034, y), (TR - .034, y + .035)], [(TR - .24, y), (TR - .24, y + .035)], F, "alu", cut=("gap", .72, 90) if 5.2 < 5.95 + k * 1.15 < 11.2 else None, n=32, c=c)
    with S.part(name="slosh ring brace"):
        for k in range(6):
            for a in (150, 200, 270, 340, 30):
                y = st(5.95 + k * 1.15)
                sweep([pol(TR - .22, y, a, c), pol(TR - .04, y - .26, a, c)], .009, F, "alu", 6)
    with S.part(name="level probe", longest=2):
        sweep([(.16, st(5.12), c[1] - .35), (.16, st(22.3), c[1] - .35)], .028, F, "steel", 10)
        for k in range(12):
            cyl(.045, .03, (.16, st(5.8 + k * 1.3), c[1] - .35), F, "brass", seg=12)
    with S.part(name="pressure line", longest=2):
        sweep([(-.34, st(6.2), c[1] - .30), (-.34, st(22.2), c[1] - .30)], .04, F, "copper", 12)
        cyl(.10, .12, (-.34, st(6.15), c[1] - .30), F, "copper", seg=20, bevel=.02)
    with S.part(name="tank outlet"):
        lathe([(.16, 0), (.20, 0), (.20, .05), (.16, .05)], (0, st(5.08), c[1]), F, "steel", seg=24)
        for k in range(4):
            box(.42, .24, .012, (0, st(5.24), c[1]), F, "alu", .002, rot=[("Y", 45 * k)])
    with S.part(name="level float"):
        ball(.075, (.16, st(9.6), c[1] - .35), F, "float_red", 18)
    with S.part(name="fuel tank lamp"):            # one sealed lamp on the back wall, for the look through the cutaway
        box(.16, .22, .05, (-.05, st(8.82), c[1] - TR + .065), F, "box_grey", .01)
        ball(.055, (-.05, st(8.82), c[1] - TR + .115), F, "lamp", 16)
    with S.part(name="cutaway frame"):
        frame(lambda y: TR, .03, st(5.2), st(11.2), .70, 90, F, "alu", .03, .012, c, 1.5, .036)
    ax, hn, ht = hinge_axis(TR, .70, .022, c)
    n = S.node("first stage cutaway", (ax[0], st(8.2), ax[1]), F)
    with S.part(name="cutaway skin"):
        leaf(lambda y: TR, st(5.2), st(11.2), .03, .70, 90, n, "white_o", "alu_in", "cut_red", .004, 72, c, 1.5)
        for s in (5.85, 8.2, 11.0):
            wall([(TR - .03, st(s) - .03), (TR - .03, st(s) + .03)], [(TR - .07, st(s) - .03), (TR - .07, st(s) + .03)], n, "alu", cut=("leaf", .60, 90), n=48, c=c)
    with S.part(name="cutaway hinge"):
        hinge(ax, hn, ht, [st(s) for s in (5.9, 8.2, 10.5)], .12, .016, .022, n)
    with S.part(name="cutaway catch"):
        for s in (5.8, 8.2, 10.6):
            box(.09, .06, .02, (.61, st(s), c[1] + .665), n, "steel", .004, rot=[("Y", 43)])


# ── top frame ──
def top():
    with S.part(name="top skirt"):
        wall([(TAIL + .015, y) for y in ys(st(22.75), st(24.44), .85)], [(TAIL - .02, y) for y in ys(st(22.75), st(24.44), .85)], F, "white_o", "primer", "alu")
        lathe([(0, 0), (TAIL - .01, 0), (TAIL - .01, .04), (0, .04)], (0, st(22.73), 0), F, "white_o", seg=96)
    with S.part(name="top skirt rib", longest=9):
        ribs(TAIL + .015, [i * 5 for i in range(72)], st(22.95), st(24.28), .028, .06, F, "white_o")
    with S.part(name="top ring"):
        hoop(TAIL + .015, st(24.36), .15, .035, F, "red_o")
        round_heads(TAIL + .05, st(24.36), 72, F)
    with S.part(name="seal plate", longest=1.4):   # closes the top of the first stage: the second engine burns against it for a moment
        sheets([([[pol(r, st(23.98) + (.10 if r < .5 else 0), i * 7.5) for i in range(49)] for r in (.001, .5, 1.2, 2.0, 2.7, TAIL - .02)], lambda p: V((0, 1, 0)))], F, "burnt_white")
        for a in range(8):
            box(2.6, .12, .16, pol(1.9, st(24.03), a * 45), F, "alu", .008, rot=[("Y", -a * 45)])
        hoop(TAIL - .02, st(24.1), .10, .12, F, "alu", out=-1)
        cyl(.55, .10, (0, st(24.08), 0), F, "alu", seg=40, bevel=.01)
