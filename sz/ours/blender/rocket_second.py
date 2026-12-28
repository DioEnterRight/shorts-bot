"""rocket_second.py: the ring between the stages, the second stage (skin with a big door cut in it, oxygen tank below, hydrogen tank above, one swinging engine) and the instrument ring."""
import math

import shapes as S
import ward_parts as P
from rocket_first import lamp
from rocket_kit import *

R_, T, N = "interstage ring", "second stage", "second engine"
RR, W = 3.302, 1.65          # outer radius; half width of the cutaway door
DOOR = (30.5, 38.9)


def build():
    S.node(R_, (0, st(24.45), 0))
    S.node(T, (0, st(30.24), 0), R_)
    ring()
    skin()
    lower()
    upper()
    engine()
    instruments()


def ring():
    A = [(RR, y) for y in ys(st(24.45), st(30.225), 1.2)]
    with S.part(name="ring skin"):
        painted_wall(A, [(r - .03, y) for r, y in A], R_, ("white_o", "red_o"), "primer", 16)
    with S.part(name="ring rib", longest=9):
        ribs(RR, [i * 3.75 for i in range(96) if i % 6], st(24.72), st(29.95), .03, .06, R_, "white_o")
        ribs(RR - .03, [i * 11.25 for i in range(32)], st(24.6), st(30.1), .05, .04, R_, "primer", out=-1)
    with S.part(name="ring flange"):
        for s in (24.55, 30.13):
            hoop(RR, st(s), .19, .036, R_, "white_o")
            round_heads(RR + .036, st(s), 48, R_)
        for s in (24.53, 26.2, 28.0, 30.10):
            hoop(RR - .03, st(s), .08, .11, R_, "primer", out=-1)
    for a in (45, 135, 225, 315):       # four solid rockets that hold the first stage back
        with S.part(name="brake rocket", longest=1.4):
            x, _, z = pol(RR + .27, 0, a)
            lathe([(0, 0), (.13, 0), (.15, .02), (.15, .12), (.19, .24), (.21, .30), (.21, 1.75), (.17, 2.0), (.09, 2.22), (.02, 2.31), (0, 2.31)], (x, st(24.85), z), R_, "white_o", seg=28)
            lathe([(.125, .03), (.06, .16), (0, .17)][::-1], (x, st(24.80), z), R_, "burnt_steel", seg=24)
            hoop(.21, st(25.5), .07, .012, R_, "red_o", (x, z), 28)
            for s in (25.35, 26.35):
                box(.34, .10, .20, pol(RR + .10, st(s), a), R_, "steel", .012, rot=[("Y", -a)])
    with S.part(name="ring lamp"):
        box(.30, .12, .16, pol(RR - .17, st(29.3), 60), R_, "box_grey", .02, rot=[("Y", 30)])
    with S.part(name="ring cable", longest=1.5):
        sweep([pol(RR - .16, st(27.3), i * 7.5) for i in range(48)], .028, R_, "loom", 8, closed=True)
        for a in (20, 200):
            sweep([pol(RR - .19, st(24.8), a), pol(RR - .19, st(29.9), a)], .025, R_, "loom", 8)


def skin():
    y0, y1 = st(30.24), st(42.25)
    with S.part(name="second stage skin"):
        holed(lambda y: RR, y0, y1, .04, (st(DOOR[0]), st(DOOR[1]), W, 90), T, "white_o", "foam_in", "cut_red", 96, step=1.45)
    with S.part(name="second stage band"):
        for s, h, m, k in ((30.30, .10, "white_o", 1), (39.35, .16, "red_o", 1), (41.95, .34, "red_o", 1)):
            hoop(RR, st(s), h, .02, T, m)
        round_heads(RR + .02, st(41.95), 60, T)
    with S.part(name="skirt rib", longest=9):
        ribs(RR, [i * 5 for i in range(72)], st(39.5), st(41.7), .028, .055, T, "white_o")
        ribs(RR, [i * 5 for i in range(72) if abs(i * 5 - 90) > 33 and all(abs(i * 5 - q) > 10 for q in (20, 200))], st(30.42), st(32.3), .028, .055, T, "white_o")
    with S.part(name="cutaway frame"):
        frame(lambda y: RR, .04, st(DOOR[0]), st(DOOR[1]), W, 90, T, "alu", .05, .02, step=1.45, give=.012)
    z = math.sqrt(RR ** 2 - W ** 2)
    ax, hn, ht = hinge_axis(RR, W, .026)
    n = S.node("tank cutaway", (ax[0], st(sum(DOOR) / 2), ax[1]), T)
    with S.part(name="tank cutaway skin"):
        leaf(lambda y: RR, st(DOOR[0]), st(DOOR[1]), .04, W, 90, n, "white_o", "foam_in", "cut_red", .005, 96, step=1.45)
    with S.part(name="tank cutaway rib"):
        for s in (31.6, 33.6, 35.6, 37.6):
            wall([(RR - .04, st(s) - .04), (RR - .04, st(s) + .04)], [(RR - .10, st(s) - .04), (RR - .10, st(s) + .04)], n, "alu", cut=("leaf", W - .12, 90), n=72)
    with S.part(name="tank cutaway hinge"):
        hinge(ax, hn, ht, [st(s) for s in (31.2, 33.4, 36.0, 38.2)], .2, .020, .026, n, long=.16)
    with S.part(name="tank cutaway catch"):
        for s in (31.2, 33.4, 36.0, 38.2):
            box(.16, .10, .03, (W - .11, st(s), z + .075), n, "steel", .006, rot=[("Y", 28)])
    with S.part(name="name letters"):
        patch(RR, st(31.4), st(38.2), .56, 90, n, "letters", m=8, k=5)
    with S.part(name="cable duct", longest=1.6):
        for a in (150, 330):
            box(.12, 11.4, .34, pol(RR + .05, st(36.2), a), T, "white_o", .03, rot=[("Y", -a)])
    for a in (20, 200):                 # two small thruster sets
        ax, u = [("Y", -a)], lambda r, s, t, a=a: tuple(V(pol(r, st(s), a)) + V(pol(1, 0, a + 90)) * t)
        with S.part(name="thruster fairing"):
            box(.52, 1.5, .95, pol(RR + .22, st(31.35), a), T, "white_o", .10, rot=ax, seg=2)
            box(.30, .36, .80, pol(RR + .13, st(32.15), a), T, "white_o", .12, rot=ax, seg=2)
        with S.part(name="thruster nozzle"):
            for t in (-.26, .26):
                lathe([(0, -.12), (.05, -.12), (.055, -.06), (.105, .10), (.095, .10), (.045, -.05), (0, -.05)], u(RR + .50, 31.45, t), T, "burnt_steel", "X", 20, rot=ax)
            lathe([(0, .12), (.05, .12), (.055, .06), (.105, -.10), (.095, -.10), (.045, .05), (0, .05)], u(RR + .24, 30.58, 0), T, "burnt_steel", "Y", 20)


def lower():
    """oxygen tank: its floor hangs in the skirt; a wedge is cut out of floor and roof so that one looks in"""
    rim, h = 32.4, 2.9
    q = lambda s, t=0.0: (RR - .043 - t) * math.sqrt(max(0, 1 - ((rim - s) / (h - t)) ** 2))
    s0 = 30.65
    G = lambda a, b, m: [a + (b - a) * i / m for i in range(m + 1)]
    lo = [29.503, 29.52, 29.6, 29.75, 30.0, 30.3, s0]
    hi = G(s0, rim, 5)
    L = lambda ss, t=0.0: [(q(s, t) if t == 0 else max(0, q(s) - .05 * (1 if s > 29.55 else 0)), st(s) + (.05 if t and s < 30.4 else 0)) for s in ss]
    with S.part(name="oxygen tank floor"):
        wall(L(lo), L(lo, .05), T, "foam_out", "alu_in", "cut_red", n=80, ends=(1, 1))
        wall(L(hi), [(max(0, q(s) - .05), st(s) + .001 * (i == 0)) for i, s in enumerate(hi)], T, "foam_out", "alu_in", "cut_red", ("arc", 121.5, 418.5), 80, ends=(1, 1))
    c0 = 31.95
    o, i_ = dome(q(c0) - .053, 1.7, st(c0), 1, .06)
    with S.part(name="tank bulkhead"):
        wall(o, i_, T, "bulkhead", "alu_in", "cut_red", ("arc", 121.5, 418.5), 80, ends=(1, 0))
    with S.part(name="oxygen slosh ring"):
        for s in (31.0, 31.6):
            wall([(q(s) - .055, st(s)), (q(s) - .055, st(s) + .03)], [(q(s) - .42, st(s)), (q(s) - .42, st(s) + .03)], T, "alu", None, "cut_red", ("arc", 123, 417), 64)
    with S.part(name="oxygen probe"):
        sweep([(-.5, st(29.72), -.4), (-.5, st(33.25), -.4)], .035, T, "steel", 12)
        for k in range(6):
            cyl(.055, .03, (-.5, st(30.1 + .5 * k), -.4), T, "brass", seg=12)
    with S.part(name="oxygen outlet"):
        lathe([(.20, 0), (.26, 0), (.26, .16), (.20, .16)], (.55, st(29.62), .3), T, "steel", seg=28)
        for k in range(4):
            box(.50, .14, .012, (.55, st(29.80), .3), T, "alu", .002, rot=[("Y", 45 * k)])
    with S.part(name="oxygen fill pipe"):
        sweep(P.path([(1.2, st(33.0), -1.2), (1.2, st(30.3), -1.2), (.4, st(30.0), -.9)], .3, 5), .07, T, "copper", 14)
    with S.part(name="thrust cone"):
        a, b = [(.45, 28.92), (2.10, 30.19)], .03
        wall([(r, st(s)) for r, s in a], [(r - .045, st(s) + .0) for r, s in a], T, "primer", "primer", "alu", n=64)
        cyl(.47, .07, (0, st(28.90), 0), T, "alu", seg=40, bevel=.008)
        for k in range(16):
            az = 22.5 * k + 11.25
            sweep([pol(.50, st(28.93), az), pol(2.10, st(30.16), az)], .035, T, "alu", 8)
        hoop(2.10, st(30.17), .10, .05, T, "alu")
    with S.part(name="helium bottle"):
        for az in (30, 105, 165, 255, 285):
            r = 1.62
            ball(.24, pol(r, st(29.42), az), T, "titan", 24)
            sweep([pol(r - .10, st(29.62), az), pol(r - .06, st(29.80), az)], .03, T, "steel", 8)
    with S.part(name="hydrogen line"):
        sweep(P.path([pol(2.86, st(31.0), 215), pol(2.6, st(29.9), 215), pol(1.25, st(29.0), 212), pol(.70, st(28.62), 205)], .35, 5), .12, T, "frost_pipe", 18)
        for k in range(4):
            f = .32 + k * .05
            p, r = V(pol(2.6, st(29.9), 215)), V(pol(1.25, st(29.0), 212))
            ball(.145, tuple(p.lerp(r, f)), T, "steel", 18, .25)
    with S.part(name="oxygen line"):
        sweep(P.path([pol(2.35, st(30.33), 20), pol(1.9, st(29.55), 20), pol(1.05, st(28.95), 20), pol(.66, st(28.60), 22)], .30, 5), .105, T, "steel", 18)


def upper():
    """hydrogen tank: one space with the oxygen tank's roof as its floor"""
    o, i_ = dome(RR - .043, 2.93, st(39.2), 1, .05)
    with S.part(name="hydrogen tank roof"):
        wall(o, i_, T, "foam_out", "foam_in", n=80, ends=(1, 0))
    with S.part(name="tank ring frame"):
        for s in (33.9, 35.3, 38.1):
            hoop(RR - .04, st(s), .06, .12, T, "alu", out=-1) if False else wall([(RR - .042, st(s) - .03), (RR - .042, st(s) + .03)], [(RR - .17, st(s) - .03), (RR - .17, st(s) + .03)], T, "alu", None, "cut_red", ("gap", W + .06, 90), 80)
    with S.part(name="hydrogen slosh ring"):
        wall([(RR - .042, st(36.7)), (RR - .042, st(36.74))], [(RR - .75, st(36.7)), (RR - .75, st(36.74))], T, "alu", None, "cut_red", ("gap", W + .06, 90), 80)
        for k in range(20):
            az = 90 + 40 + k * 14.7
            sweep([pol(RR - .72, st(36.7), az), pol(RR - .06, st(36.05), az)], .02, T, "alu", 6)
    with S.part(name="cold helium bottle"):
        for k in range(8):
            az = 135 + k * 38.6
            ball(.31, pol(RR - .43, st(34.55), az), T, "titan", 28)
            box(.12, .09, .3, pol(RR - .10, st(34.55), az), T, "alu", .01, rot=[("Y", -az)])
    with S.part(name="hydrogen probe"):
        sweep([(.35, st(33.55), -.5), (.35, st(41.75), -.5)], .045, T, "steel", 14)
        for k in range(12):
            cyl(.075, .035, (.35, st(34.2 + k * .6), -.5), T, "brass", seg=14)
        for az in (0, 120, 240):
            sweep([(.35, st(40.6), -.5), tuple(V((.35, st(41.45), -.5)) + V(pol(.8, 0, az)))], .022, T, "alu", 8)
    with S.part(name="hydrogen fill pipe"):
        sweep(P.path([(-1.4, st(39.9), -1.6), (-1.4, st(34.2), -1.6), (-.6, st(33.95), -1.0)], .35, 6), .09, T, "copper", 16)
        for s in (35.3, 38.1):
            sweep([(-1.4, st(s), -1.6), pol(RR - .1, st(s), 229)], .03, T, "alu", 8)
    with S.part(name="gas spreader"):
        cyl(.34, .10, (-.6, st(41.35), .2), T, "alu", seg=32, bevel=.02)
        sweep([(-.6, st(41.4), .2), (-.6, st(42.0), .2)], .06, T, "alu", 12)
    with S.part(name="tank manhole"):
        lathe([(0, 0), (.40, 0), (.44, .02), (.44, .07), (.40, .09), (0, .09)], (0, st(42.07), 0), T, "alu", seg=40)
        round_ = [(tuple(V(pol(.40, st(42.16), k * 18))), (0, 1, 0)) for k in range(20)]
        heads(round_, .016, T)
    with S.part(name="tank lamp"):
        for s in (40.6,):
            cyl(.10, .06, (0, st(41.92), .9), T, "box_grey", seg=20)
            ball(.075, (0, st(41.86), .9), T, "lamp", 18)
    with S.part(name="oxygen tank lamp"):
        box(.16, .06, .16, (.7, st(33.13), -.95), T, "box_grey", .01)
        ball(.06, (.7, st(33.08), -.95), T, "lamp", 16)


def engine():
    n = S.node(N, (0, st(28.76), 0), T)
    O = (0, st(25.5), 0)
    q = lambda r, s, az, t=0.0: tuple(V(pol(r, st(s), az)) + V(pol(1, 0, az + 90)) * t)
    with S.part(name="second engine bell", longest=1.6):
        bell(nozzle(1.0, .19, 2.05), .022, O, n, "tube_steel", "bell_in", 72, (.03, .45, .90, 1.6))
        lathe([(.19, 2.04), (.215, 2.04), (.24, 2.12), (.30, 2.32), (.30, 2.62), (.36, 2.62), (.36, 2.70), (.31, 2.73), (.27, 2.84), (.10, 2.92), (0, 2.92)], O, n, "tube_steel", seg=48)
        lathe([(0, 2.08), (.10, 2.08), (.19, 2.07)], O, n, "bell_in", seg=48)
        sweep([pol(.80, st(26.60), i * 10) for i in range(36)], [.10] * 36, n, "tube_steel", 14, closed=True)
    with S.part(name="second engine gimbal"):
        cyl(.11, .22, (0, st(28.52), 0), n, "steel", seg=20, bevel=.01)
        ball(.13, (0, st(28.72), 0), n, "steel", 20)
        box(.46, .05, .12, (0, st(28.50), 0), n, "steel", .008)
        box(.12, .05, .46, (0, st(28.44), 0), n, "steel", .008)
        heads([(q(.335, 28.20, k * 22.5), (0, 1, 0)) for k in range(16)], .018, n)
    with S.part(name="hydrogen pump"):
        lathe([(0, 0), (.15, 0), (.17, .03), (.17, .18), (.12, .22), (.12, .52), (.17, .58), (.20, .66), (.17, .76), (.10, .80), (.10, .86), (0, .86)], q(.60, 27.55, 205), n, "cast_alu", seg=32)
        sweep(P.path([q(.60, 28.12, 205, .17), q(.55, 28.16, 205, .42), q(.33, 27.72, 240)], .12, 5), .055, n, "steel", 14)
        sweep(P.path([q(.60, 27.62, 205, -.12), q(.62, 27.3, 200, -.30), q(.80, 26.62, 185)], .15, 5), .09, n, "burnt_steel", 16)
    with S.part(name="oxygen pump"):
        lathe([(0, 0), (.17, 0), (.19, .03), (.19, .15), (.10, .19), (.10, .34), (.18, .38), (.21, .46), (.17, .55), (.10, .58), (0, .58)], q(.58, 27.82, 22), n, "cast_alu", seg=32)
        sweep(P.path([q(.58, 28.26, 22, -.18), q(.50, 28.30, 0, -.1), q(.25, 28.28, 340)], .10, 5), .05, n, "steel", 14)
    with S.part(name="engine start bottle"):
        ball(.32, q(.72, 27.75, 285), n, "titan", 30)
        sweep([q(.42, 27.85, 285), q(.30, 27.95, 285)], .04, n, "steel", 10)
    with S.part(name="engine control box"):
        box(.24, .44, .46, q(.50, 27.95, 110), n, "box_grey", .02, rot=[("Y", -110)])
        for t in (-.14, 0, .14):
            cyl(.03, .05, q(.52, 28.19, 110, t), n, "brass", seg=12)
            sweep(P.path([q(.52, 28.2, 110, t), q(.50, 28.38, 110, t), q(.30, 28.42, 110, t * .5)], .06, 4), .012, n, "loom", 6)
    with S.part(name="engine wiring"):
        for az in (60, 150, 320):
            sweep(P.path([q(.34, 28.1, az), q(.36, 27.8, az), q(.28, 27.54, az), q(.41, 27.3, az), q(.585, 27.0, az), q(.75, 26.68, az)], .08, 3), .016, n, "copper", 8)
    with S.part(name="swing ram"):
        for az in (68, 338):
            sweep([pol(1.55, st(29.62), az), pol(1.12, st(28.62), az)], .055, T, "steel", 14)
            cyl(.08, .16, pol(1.62, st(29.76), az), T, "box_grey", seg=16)


def instruments():
    """the instrument ring: boxes on cold plates all round, right above the tank's roof"""
    y0, y1 = st(42.25), st(43.16)
    H = (st(42.36), st(43.05), .40, 0)
    with S.part(name="instrument ring skin"):
        holed(lambda y: RR, y0, y1, .025, H, T, "white_o", "primer", "alu", 96)
    with S.part(name="instrument hatch frame"):
        frame(lambda y: RR, .025, H[0], H[1], .40, 0, T, "alu", .03, .015)
    with S.part(name="instrument ring flange"):
        for s in (42.27, 43.13):
            hoop(RR, st(s), .06, .022, T, "red_o" if s > 43 else "white_o")
    z = math.sqrt(RR ** 2 - .16)
    n = S.node("instrument hatch", (z, st(42.705), -.40), T)
    with S.part(name="instrument hatch skin"):
        leaf(lambda y: RR, H[0], H[1], .025, .40, 0, n, "white_o", "primer", "alu", .004)
        ribs(RR - .025, [-4, 0, 4], H[0] + .05, H[1] - .05, .02, .03, n, "primer", out=-1)
        heads([(pol(RR, st(42.40 + .15 * i), k * 6.4), pol(1, 0, k * 6.4)) for i in range(5) for k in (-1, 1)], .012, n)
    with S.part(name="cold plate"):
        for k in range(1, 16):
            box(.03, .72, .78, pol(RR - .075, st(42.70), k * 22.5), T, "alu", .004, rot=[("Y", -k * 22.5)])
    with S.part(name="instrument box"):
        for k in range(1, 16):
            a = k * 22.5
            d, h, w = (.26, .34, .56) if k % 3 else (.30, .52, .40)
            box(d, h, w, pol(RR - .09 - d / 2, st(42.70 + (.06 if k % 2 else -.05)), a), T, ("box_grey", "box_black", "box_gold")[k % 3], .015, rot=[("Y", -a)])
            for j in (-1, 0, 1):
                cyl(.022, .05, tuple(V(pol(RR - .09 - d / 2, st(42.72 + (.06 if k % 2 else -.05) + h / 2), a)) + V(pol(1, 0, a + 90)) * j * .12), T, "brass", seg=6, bevel=0)
    with S.part(name="coolant pipe", longest=1.5):
        for s in (42.33, 43.06):
            sweep([pol(RR - .12, st(s), 9 + i * 7.6) for i in range(46)], .022, T, "copper", 8)
    with S.part(name="instrument cable", longest=1.5):
        sweep([pol(RR - .24, st(43.02), 9 + i * 7.6) for i in range(46)], .034, T, "loom", 8)
        for k in range(1, 16):
            sweep(P.path([pol(RR - .24, st(43.0), k * 22.5 + 1), pol(RR - .26, st(42.98), k * 22.5 + 2), pol(RR - .24, st(42.98), k * 22.5 + 3)], .01, 2), .012, T, "loom", 6)
    with S.part(name="gyro platform"):
        box(.36, .10, .50, pol(RR - .30, st(42.42), 180), T, "alu", .01)
        ball(.20, pol(RR - .44, st(42.72), 191), T, "box_gold", 28)
