"""fishing_boat_rooms.py: under the deck of fishing_boat: bulkheads, engine room, fish hold, forecastle, after store."""
import math
import random
from itertools import product

import shapes as S
import ward_parts as P
import fishing_boat_lines as L
from fishing_boat_deck import lamp_fitting, mug
from fishing_boat_gear import catch, fish_box
from fishing_boat_hull import BULK, HOLES
from fishing_boat_kit import PI, V, bar, boards, chain, coil, flange, heads, hollow, loft, pipe, pole, rect, sheet, side, skin, slab, span

D, hw = L.deck, L.hw
under = lambda x, z=0: D(x, z) - .15            # under side of the deck beams
IN = .155                                       # inner face of the frames


def bulkhead(x, name, mat="bulk", t=.05):
    a = [(max(.03, z), y) for z, y in L.sec(x + t / 2, .030)]
    b = a[-1][0]
    top = [(b * (1 - i / 6), D(x, b * (1 - i / 6)) - .052) for i in range(1, 12)]
    with S.part(name=name, longest=.35):
        slab([(z, y) for z, y in a] + top + [(-z, y) for z, y in a[::-1]], [], x, t, "", mat)


def floor(y, x0, x1, lanes, name, mat="floor", off=IN, t=.03, step=.05):
    """boards fore and aft, each as long as the hull is wide enough for it"""
    B = []
    for p, q in lanes:
        far = max(abs(p), abs(q))
        xs = [x0 + step * i for i in range(int((x1 - x0) / step) + 1)] + [x1]
        ok = [x for x in xs if hw(x, y - t, off) >= far]
        if len(ok) > 3:
            B.append(span(ok[0], ok[-1], y - t, y, p + .002, q - .002))
    with S.part(name=name, longest=.6):
        boards(B, "", mat, .002)


def lowest(x, z, off=IN):
    """the height at which the frames are z away from the middle: what stands further out rests on them"""
    return next((y for y in [.60 + .01 * i for i in range(190)] if hw(x, y, off) >= z), 2.4)


def ladder(xb, yb, xt, yt, z, w, n, name):
    d = V((xt - xb, yt - yb, 0))
    with S.part(name=name, longest=.6):
        for s in (1, -1):
            bar([(xb, yb, z + s * w / 2), (xt, yt, z + s * w / 2)], .028, .085, "", "teak", up=(1, 0, 0), bevel=.004)
        boards([(.10, .026, w - .02, (xb + d.x * (i + 1) / (n + 1), yb + d.y * (i + 1) / (n + 1), z)) for i in range(n)], "", "teak", .004)


def bottle(at, node, mat, h=.24, r=.036, cork=True):
    x, y, z = at
    S.lathe([(0, 0), (r - .003, 0), (r, .004), (r, h * .62), (r * .75, h * .74), (r * .36, h * .82), (r * .36, h * .97), (r * .44, h * .975), (r * .44, h), (0, h)], at, node, mat, "Y", 18)


def oil_can(at, node, mat="tin"):
    x, y, z = at
    S.lathe([(0, 0), (.055, 0), (.058, .004), (.054, .050), (.020, .095), (.010, .105), (.010, .115), (0, .115)], at, node, mat, "Y", 22)
    P.sweep([(x, y + .11, z), (x + .035, y + .17, z), (x + .10, y + .215, z)], [.007, .005, .003], node, mat, 8)
    P.sweep(P.path([(x - .052, y + .03, z), (x - .095, y + .05, z), (x - .085, y + .10, z), (x - .022, y + .092, z)], .02, 3), .004, node, mat, 6)


def build():
    bulkhead(BULK["store"], "store bulkhead")
    bulkhead(BULK["engine"], "hold bulkhead")
    bulkhead(BULK["hold"], "forecastle bulkhead", "bulk_white")
    bulkhead(BULK["chain"], "chain locker bulkhead", "bulk_white")
    engine_room()
    hold()
    forecastle()
    store()


def wheel_valve(name, at, axis, r=.045, mat="red_paint"):
    N = S.node(name, at)
    n = {"X": V((1, 0, 0)), "Y": V((0, 1, 0)), "Z": V((0, 0, 1))}[axis]
    u = n.orthogonal().normalized()
    w = n.cross(u)
    c = V(at)
    with S.part(name=name):
        P.sweep([c + (u * math.cos(t) + w * math.sin(t)) * r for t in [2 * PI * i / 24 for i in range(24)]], .006, N, mat, 8, closed=True)
        for k in range(3):
            a = 2 * PI * k / 3 + .3
            P.sweep([c, c + (u * math.cos(a) + w * math.sin(a)) * r], .0045, N, mat, 6)
        P.sweep([c - n * .008, c + n * .012], .010, N, "brass", 10)


def engine_room():
    """a single-cylinder two-stroke semi-diesel with a hot bulb, right on the shaft; crank at x = -.95"""
    y0, cx = L.SHAFT, -.95
    x0, x1 = BULK["store"] + .05, BULK["engine"]
    lanes = [(s * a, s * (a + .125)) if s > 0 else (-(a + .125), -a) for s in (1, -1) for a in (.46, .585, .71, .835, .96)]
    floor(.80, x0, x1, lanes, "engine room floor", "plates")
    floor(.80, x0, -1.86, [(s * a, s * (a + .15)) if s > 0 else (-(a + .15), -a) for s in (1, -1) for a in (.07, .22)], "engine room floor", "plates")
    with S.part(name="engine bed", longest=.5):
        for s in (1, -1):
            boards([span(-1.84, .24, .70, .855, s * .315, s * .45)], "", "frame_oak", .010)
        for x in (-1.80, .18):
            boards([span(x - .05, x + .05, .69, .83, -.315, .315)], "", "frame_oak", .006)
    # crankcase, its doors, the cylinder with its jacket, the head with the bulb
    with S.part(name="engine crankcase", longest=.3):
        ring = lambda hx, hz, y, r=.05: [(cx + a, y, b) for a, b in P.rounded(hx, hz, r, 0, 4)]
        loft([ring(.36, .44, .855, .02), ring(.36, .44, .885, .02), ring(.345, .425, .890, .02), ring(.285, .235, .93), ring(.285, .235, 1.18), ring(.24, .215, 1.34), ring(.225, .21, 1.40), ring(.235, .225, 1.405, .06), ring(.235, .225, 1.430, .06)], "", "engine_green", angle=35)
        loft([ring(.24, .20, .68), ring(.27, .222, .74), ring(.27, .222, .86)], "", "engine_green", angle=35)
        for x, e in ((cx - .285, -1), (cx + .285, 1)):       # main bearings
            S.lathe([(.040, 0), (.135, 0), (.135, .020), (.095, .030), (.085, .085), (.040, .090)], (x, y0, 0), "", "engine_green", "X", 32, rot=[("Y", 180)] if e < 0 else None)
            heads([((x + e * .020, y0 + .115 * math.sin(a), .115 * math.cos(a)), (e, 0, 0)) for a in [2 * PI * k / 8 for k in range(8)]], .011, "", "iron", .9)
        heads([((cx + a, .885, b), (0, 1, 0)) for a in (-.31, 0, .31) for b in (-.385, .385)], .017, "", "iron", .9)
    for s, nm in ((1, "right"), (-1, "left")):
        with S.part(name="crankcase door"):
            S.lathe([(0, 0), (.150, 0), (.152, .004), (.152, .016), (.140, .022), (.050, .026), (0, .026)], (cx, 1.07, s * .233), "", "engine_green", "Z", 36, rot=[("Y", 180)] if s < 0 else None)
            heads([((cx + .130 * math.cos(a), 1.07 + .130 * math.sin(a), s * .254), (0, 0, s)) for a in [2 * PI * k / 8 + .2 for k in range(8)]], .010, "", "iron", .9)
            bar([(cx - .05, 1.07, s * .270), (cx + .05, 1.07, s * .270)], .014, .020, "", "iron", up=(0, 0, 1), bevel=.003)
    with S.part(name="engine cylinder", longest=.4):
        S.lathe([(0, 0), (.215, 0), (.218, .004), (.218, .028), (.185, .036), (.178, .050), (.178, .43), (.190, .445), (.215, .452), (.215, .480), (0, .480)], (cx, 1.43, 0), "", "engine_green", "Y", 44)
        heads([((cx + .198 * math.cos(a), 1.458, .198 * math.sin(a)), (0, 1, 0)) for a in [2 * PI * k / 8 for k in range(8)]], .013, "", "iron", 1.1)
        S.lathe([(0, 0), (.212, 0), (.215, .004), (.215, .040), (.200, .055), (.150, .095), (.110, .110), (0, .110)], (cx, 1.912, 0), "", "engine_green", "Y", 44)
        heads([((cx + .190 * math.cos(a), 1.976, .190 * math.sin(a)), (0, 1, 0)) for a in [2 * PI * k / 8 + .39 for k in range(8)]], .015, "", "iron", 1.1)
        for z in (.165, -.165):      # flanges of the ports
            S.lathe([(0, 0), (.062, 0), (.062, .050), (.080, .052), (.080, .068), (0, .068)], (cx, 1.60, z), "", "engine_green", "Z", 24, rot=[("Y", 180)] if z < 0 else None)
    with S.part(name="hot bulb"):
        S.lathe([(0, 0), (.085, 0), (.085, .014), (.062, .022), (.070, .060), (.082, .100), (.080, .140), (.055, .172), (.020, .184), (0, .185)], (cx, 2.02, 0), "", "bulb_iron", "Y", 32)
    with S.part(name="bulb hood"):
        n = 26
        for e in (0, 1):
            g = [[(cx + (.106 + .003 * e) * math.cos(a), y, (.106 + .003 * e) * math.sin(a)) for y in (2.028, 2.10, 2.17)] for a in [PI * (.62 + 1.76 * i / n) for i in range(n + 1)]]
            skin(g, [[(i * .02, j * .07) for j in range(3)] for i in range(n + 1)], lambda c, e=e: ((c.x - cx) * (1 if e else -1), 0, c.z * (1 if e else -1)), "", "stove")
    # flywheel, dog clutch and the front shaft to the winch's bevel box; aft: thrust block, coupling, pitch gear
    N = S.node("flywheel", (-.44, y0, 0))
    with S.part(name="flywheel", longest=.4):
        P.ring([(.262, -.075), (.330, -.075), (.335, -.070), (.335, .070), (.330, .075), (.262, .075), (.255, .060), (.255, -.060)], (-.44, y0, 0), N, "engine_green", "X", 56)
        for k in range(5):
            a = 2 * PI * k / 5
            d, w = V((0, math.cos(a), math.sin(a))), V((0, -math.sin(a), math.cos(a)))
            c = V((-.44, y0, 0))
            loft([[c + d * r + w * b * math.cos(t) + V((q * math.sin(t), 0, 0)) for t in [2 * PI * i / 12 for i in range(12)]] for r, b, q in ((.07, .040, .026), (.16, .032, .021), (.262, .036, .024))], N, "engine_green", caps=False)
        S.lathe([(0, -.095), (.070, -.095), (.080, -.088), (.080, .088), (.070, .095), (0, .095)], (-.44, y0, 0), N, "engine_green", "X", 32)
    with S.part(name="flywheel rim"):
        P.ring([(.3345, -.060), (.3365, -.058), (.3365, .058), (.3345, .060)], (-.44, y0, 0), N, "steel", "X", 56)
    with S.part(name="front shaft"):
        P.sweep([(-.62, y0, 0), (.09, y0, 0)], .034, N, "steel", 16)
        S.lathe([(.034, -.05), (.075, -.05), (.075, -.02), (.055, -.012), (.055, .012), (.075, .02), (.075, .05), (.034, .05)], (-.20, y0, 0), N, "steel", "X", 28)
        heads([((-.20 + e * .035, y0 + .075 * math.sin(a), .075 * math.cos(a)), (0, math.sin(a), math.cos(a))) for e in (1, -1) for a in (0, PI / 2, PI, 3 * PI / 2)], .010, N, "iron", .8)
    with S.part(name="bevel box"):
        S.lathe([(0, -.11), (.080, -.11), (.095, -.10), (.120, -.04), (.120, .06), (.095, .11), (.060, .125), (.050, .16), (0, .16)], (.14, y0, 0), "", "winch_paint", "Y", 28)
        boards([span(.05, .23, .80, .90, -.12, .12), span(.03, .25, .845, .865, -.40, .40)], "", "winch_paint", .008)
        S.lathe([(.036, 0), (.062, 0), (.062, .03), (.036, .035)], (.030, y0, 0), "", "winch_paint", "X", 22)
    with S.part(name="winch drive shaft"):
        P.sweep([(.14, y0 + .15, 0), (.14, D(.14) + .03, 0)], .021, "", "steel", 12)
        flange((.14, under(.14) - .012, 0), .070, .024, "", "iron", "Y", 4)
        S.lathe([(.021, 0), (.050, 0), (.050, .05), (.021, .055)], (.14, 1.75, 0), "", "iron", "Y", 20)
        bar([(.14, 1.775, -.04), (.27, 1.775, -.04)], .02, .05, "", "iron")
    SH = "propeller shaft"
    with S.part(name="shaft coupling"):
        S.lathe([(0, -.06), (.060, -.06), (.100, -.045), (.100, .045), (.060, .06), (0, .06)], (-1.385, y0, 0), SH, "engine_green", "X", 32)
        heads([((-1.385 - .045, y0 + .080 * math.sin(a), .080 * math.cos(a)), (-1, 0, 0)) for a in [2 * PI * k / 6 for k in range(6)]], .011, SH, "iron", .9)
    with S.part(name="thrust block"):
        S.lathe([(.034, -.09), (.085, -.09), (.095, -.080), (.095, .080), (.085, .09), (.034, .09)], (-1.60, y0, 0), "", "engine_green", "X", 28)
        boards([span(-1.69, -1.51, .855, .96, -.10, .10), span(-1.70, -1.50, .845, .872, -.41, .41)], "", "engine_green", .006)
        S.lathe([(0, 0), (.016, 0), (.018, .020), (.026, .024), (.026, .044), (0, .048)], (-1.60, y0 + .092, 0), "", "brass", "Y", 16)
    N = S.node("pitch sleeve", (-1.87, y0, 0))
    with S.part(name="pitch sleeve"):
        S.lathe([(.034, -.05), (.062, -.05), (.066, -.046), (.066, -.018), (.050, -.014), (.050, .014), (.066, .018), (.066, .046), (.062, .05), (.034, .05)], (-1.87, y0, 0), N, "bronze", "X", 28)
    N = S.node("pitch crank", (-1.87, 1.19, .24))
    with S.part(name="pitch crank"):
        P.sweep([(-1.87, 1.19, -.10), (-1.87, 1.19, .44)], .012, N, "steel", 10)
        for z in (-.058, .058):
            bar([(-1.87, 1.19, z), (-1.87, 1.0, z)], .010, .026, N, "iron", up=(1, 0, 0), bevel=.002)
        bar([(-1.87, 1.19, .415), (-1.765, 1.19, .415)], .010, .026, N, "iron", bevel=.002)
    with S.part(name="pitch crank stand"):
        boards([span(-1.90, -1.82, .855, 1.165, .325, .350), span(-1.895, -1.845, 1.165, 1.355, .325, .350), span(-1.90, -1.82, .855, 1.165, -.350, -.325), span(-1.895, -1.845, 1.165, 1.355, -.350, -.325)], "", "iron", .004)
        P.sweep([(-1.87, 1.19, -.10), (-1.87, 1.19, -.34)], .010, "", "iron", 8)
    N = S.node("pitch rod", (-1.77, 1.9, .415))
    with S.part(name="pitch rod"):
        P.sweep([(-1.77, 1.19, .415), (-1.77, WFLOOR + .40, .415)], .008, N, "steel", 8)
        S.lathe([(0, -.016), (.016, -.012), (.018, 0), (.016, .012), (0, .016)], (-1.77, 1.19, .427), N, "brass", "Y", 14)
    with S.part(name="fuel lever cable"):
        P.sweep(P.path([(-1.80, WFLOOR + .02, .455), (-1.80, 2.30, .455), (-1.40, 2.22, .40), (-1.28, 1.86, .36), (-1.24, 1.40, .315)], .12, 5), .005, "", "copper", 6)
    # fuel pump with its governor and hand lever; lubricator; cooling water pump
    with S.part(name="fuel pump"):
        boards([span(-1.31, -1.17, 1.20, 1.23, .20, .36)], "", "engine_green", .005)
        S.lathe([(0, 0), (.040, 0), (.042, .004), (.042, .070), (.026, .080), (.026, .130), (.034, .132), (.034, .150), (.012, .156), (.012, .175), (0, .175)], (-1.24, 1.23, .31), "", "brass", "Y", 22)
        P.sweep(P.path([(-1.24, 1.40, .31), (-1.24, 1.55, .31), (-1.12, 1.90, .26), (-1.02, 2.08, .10), (cx + .055, 2.12, .05)], .06, 5), .005, "", "copper", 6)
    N = S.node("fuel pump lever", (-1.24, 1.335, .352))
    with S.part(name="fuel pump lever"):
        P.sweep([(-1.24, 1.335, .335), (-1.24, 1.335, .365)], .011, N, "steel", 10)
        P.sweep([(-1.24, 1.335, .362), (-1.33, 1.375, .366), (-1.42, 1.38, .368)], [.007, .006, .006], N, "steel", 8)
        S.lathe([(0, -.014), (.010, -.010), (.014, 0), (.010, .010), (0, .014)], (-1.425, 1.38, .368), N, "bakelite", "Y", 14)
    with S.part(name="lubricator"):
        S.box(.13, .11, .09, (-.80, 1.56, -.24), "", "brass", .006, seg=2)
        S.box(.14, .012, .10, (-.80, 1.621, -.24), "", "brass", .003, seg=1)
        for q in (-.04, 0, .04):
            S.lathe([(0, 0), (.010, 0), (.010, .030), (.006, .036), (0, .036)], (-.80 + q, 1.627, -.24), "", "glass", "Y", 14)
            P.sweep(P.path([(-.80 + q, 1.505, -.25), (-.80 + q, 1.44, -.245), (-.83 + q, 1.38, -.225)], .02, 3), .0035, "", "copper", 5)
    # exhaust: silencer on the port side, a pipe to the deck
    ex, ez = -1.30, -.905
    with S.part(name="silencer", longest=.4):
        P.sweep(P.path([(cx, 1.60, -.23), (cx, 1.60, -.62), (cx - .14, 1.60, -.74)], .08, 5), .045, "", "stove", 16)
        S.lathe([(0, -.30), (.120, -.30), (.135, -.285), (.135, .285), (.120, .30), (0, .30)], (cx - .28, 1.60, -.84), "", "stove", "X", 32)
        P.sweep(P.path([(ex, 1.70, -.86), (ex, 1.86, -.87), (ex, 2.0, ez), (ex, D(ex, ez) - .03, ez)], .05, 4), .050, "", "stove", 16)
        flange((ex, under(ex, ez) - .02, ez), .10, .016, "", "iron", "Y", 6)
        for x in (-1.42, -1.04):
            bar([(x, 1.735, -.84), (x, under(x, -.84), -.84)], .030, .008, "", "iron", up=(1, 0, 0))
    # cooling water: sea cock with its valve, pump at the crankcase's end, pipe up to the jacket, out over the side
    zz = hw(-1.35, 1.20, .055)
    with S.part(name="cooling pipe"):
        flange((-1.35, 1.20, zz - .10), .060, .022, "", "bronze", "Z", 6)
        P.sweep([(-1.35, 1.20, zz + .02), (-1.35, 1.20, zz - .30)], .026, "", "bronze", 14)
        S.lathe([(0, -.05), (.036, -.05), (.046, -.03), (.046, .03), (.036, .05), (.020, .056), (.020, .10), (.010, .104), (.010, .135), (0, .135)], (-1.35, 1.20, zz - .20), "", "bronze", "Y", 22)
        P.sweep(P.path([(-1.35, 1.20, zz - .30), (-1.35, 1.20, .62), (-1.35, .98, .56), (-1.30, .98, .40), (-1.18, .98, .29)], .07, 5), .018, "", "copper", 12)
        S.lathe([(0, -.045), (.05, -.045), (.055, -.04), (.055, .04), (.05, .045), (0, .045)], (-1.17, .98, .285), "", "bronze", "Z", 22)
        P.sweep(P.path([(-1.17, 1.03, .29), (-1.17, 1.12, .30), (-1.06, 1.48, .30), (cx, 1.60, .28), (cx, 1.60, .235)], .06, 5), .016, "", "copper", 12)
        P.sweep(P.path([(cx + .12, 1.99, .07), (cx + .20, 2.10, .16), (cx + .20, 2.10, .60), (cx + .20, 1.98, hw(cx + .2, 1.98, .04))], .08, 5), .018, "", "copper", 12)
    wheel_valve("cooling water valve", (-1.35, 1.35, zz - .20), "Y")
    # fuel tank on the starboard side, on two bearers, with gauge glass, cock and filler pipe
    ty, tz, tr = 1.80, 1.17, .25
    with S.part(name="fuel tank", longest=.4):
        S.lathe([(0, -.50), (.20, -.50), (.24, -.485), (tr, -.46), (tr, .46), (.24, .485), (.20, .50), (0, .50)], (-2.42, ty, tz), "", "tank_paint", "X", 40)
        for x in (-2.72, -2.12):
            P.ring([(tr, -.02), (tr + .006, -.02), (tr + .006, .02), (tr, .02)], (x, ty, tz), "", "iron", "X", 40)
        P.sweep([(-2.42, ty + tr - .01, tz), (-2.42, D(-2.42, tz) - .04, tz)], .024, "", "galv", 12)
        flange((-2.42, under(-2.42, tz) - .01, tz), .055, .014, "", "galv", "Y", 4)
    with S.part(name="tank bearer", longest=.5):
        for x in (-2.72, -2.12):
            w = hw(x, 1.42, IN)
            boards([span(x - .045, x + .045, 1.40, 1.57, .92, w)], "", "frame_oak", .006)
            boards([span(x - .045, x + .045, max(.80, lowest(x - .045, .99)), 1.40, .92, .99)], "", "frame_oak", .006)
    with S.part(name="tank gauge"):
        gx, gz = -1.905, tz - .02
        for y in (1.62, 1.98):
            P.sweep([(-1.935, y, gz), (gx, y, gz)], .010, "", "brass", 8)
            S.lathe([(0, -.022), (.014, -.022), (.014, .022), (0, .022)], (gx, y, gz), "", "brass", "Y", 14)
        P.sweep([(gx, 1.64, gz), (gx, 1.96, gz)], .007, "", "glass", 10)
        P.sweep([(gx, 1.64, gz), (gx, 1.86, gz)], .0045, "", "fuel", 8)
    with S.part(name="fuel pipe"):
        P.sweep([(-2.0, ty - tr + .005, tz), (-2.0, 1.47, tz)], .014, "", "brass", 10)
        S.lathe([(0, -.03), (.022, -.03), (.026, 0), (.022, .03), (0, .03)], (-2.0, 1.47, tz), "", "brass", "Y", 16)
        P.sweep([(-2.0, 1.47, tz), (-2.0, 1.47, tz - .06)], .009, "", "brass", 8)
        P.sweep(P.path([(-2.0, 1.44, tz), (-2.0, 1.33, tz), (-1.75, 1.30, .98), (-1.60, 1.26, .50), (-1.30, 1.255, .345)], .06, 4), .006, "", "copper", 6)
    wheel_valve("fuel valve", (-2.0, 1.47, tz - .075), "Z", .036)
    with S.part(name="fuel filler cap"):
        S.lathe([(0, 0), (.055, 0), (.058, .003), (.058, .010), (.030, .014), (0, .014)], (-2.42, D(-2.42, tz) - .002, tz), "", "brass", "Y", 24)
        boards([span(-2.45, -2.39, D(-2.42, tz) + .010, D(-2.42, tz) + .020, tz - .006, tz + .006)], "", "brass", .002)
    # dynamo with its belt round the flywheel, on a bracket at the port side
    dy, dz = 1.16, -.86
    with S.part(name="dynamo"):
        S.lathe([(0, -.15), (.070, -.15), (.085, -.135), (.090, -.10), (.090, .08), (.080, .095), (.030, .10), (0, .10)], (-.50 - .16, dy, dz), "", "tank_paint", "X", 28)
        boards([span(-.76, -.58, dy - .115, dy - .085, dz - .09, dz + .09)], "", "tank_paint", .004)
        boards([span(-.80, -.54, dy - .175, dy - .115, dz - .26, dz + .10), span(-.80, -.72, .80, dy - .175, dz + .02, dz + .09), span(-.62, -.54, .80, dy - .175, dz + .02, dz + .09)], "", "frame_oak", .005)
        S.box(.05, .05, .07, (-.70, dy + .105, dz), "", "bakelite", .006, seg=1)
    N = S.node("dynamo pulley", (-.50, dy, dz))
    with S.part(name="dynamo pulley"):
        P.sweep([(-.58, dy, dz), (-.46, dy, dz)], .012, N, "steel", 10)
        S.lathe([(0, -.030), (.052, -.030), (.052, -.024), (.046, -.022), (.046, .022), (.052, .024), (.052, .030), (0, .030)], (-.47, dy, dz), N, "steel", "X", 26)
        heads([((-.439, dy + .030 * math.sin(a), dz + .030 * math.cos(a)), (1, 0, 0)) for a in (0, 2.09, 4.19)], .007, N, "iron")
    with S.part(name="dynamo belt"):
        R1, R2, c1, c2 = .3385, .049, V((0, y0, 0)), V((0, dy, dz))
        d = c2 - c1
        l, e = d.length, d.normalized()
        n = V((0, -e.z, e.y))
        ga = math.acos((R1 - R2) / l)
        pts = [c1 + (e * math.cos(a) + n * math.sin(a)) * R1 for a in [ga + (2 * PI - 2 * ga) * i / 30 for i in range(31)]] + [c2 + (e * math.cos(a) + n * math.sin(a)) * R2 for a in [-ga + 2 * ga * i / 8 for i in range(9)]]
        loft([[V((-.47 + q * .019, 0, 0)) + p + ((p - (c1 if i <= 30 else c2)).normalized()) * t for q, t in ((-1, 0), (1, 0), (1, .004), (-1, .004))] for i, p in enumerate(pts)], "", "belt", closed=True, angle=30)
    # battery box, switchboard, starting air bottle
    with S.part(name="battery box", longest=.4):
        bz = 1.02
        boards([span(-.62, -.08, 1.12, 1.15, bz - .13, bz + .13), span(-.62, -.08, 1.15, 1.42, bz - .13, bz - .11), span(-.62, -.08, 1.15, 1.42, bz + .11, bz + .13), span(-.62, -.60, 1.15, 1.42, bz - .11, bz + .11), span(-.10, -.08, 1.15, 1.42, bz - .11, bz + .11)], "", "tank_paint", .003)
        boards([span(x - .03, x + .03, 1.06, 1.12, .84, hw(x, 1.07, IN)) for x in (-.54, -.16)] + [span(x - .03, x + .03, max(.80, lowest(x, .90)), 1.06, .84, .90) for x in (-.54, -.16)], "", "frame_oak", .004)
    with S.part(name="battery"):
        for i in range(3):
            x = -.51 + .16 * i
            S.box(.145, .235, .19, (x, 1.27, bz), "", "bakelite", .005, seg=1)
            for q in (-.05, .05):
                S.lathe([(0, 0), (.012, 0), (.010, .022), (0, .022)], (x + q, 1.387, bz - .04), "", "lead", "Y", 12)
        P.sweep(P.path([(-.56, 1.40, bz - .04), (-.56, 1.48, bz - .04), (-.56, 1.52, bz - .20), (-.56, 1.95, bz - .02), (-.2, 2.10, .9), (.20, 2.10, .60)], .05, 3), .006, "", "belt", 6)
    with S.part(name="switchboard", longest=.4):
        bx = BULK["engine"] - .02
        boards([span(bx, BULK["engine"] + .002, 1.52, 1.98, .38, .78)], "", "slate", .004)
        for z, y in ((.48, 1.86), (.68, 1.86)):
            S.lathe([(0, 0), (.062, 0), (.066, .004), (.066, .024), (.056, .030), (.056, .022), (0, .022)], (bx, y, z), "", "brass", "X", 30, rot=[("Y", 180)])
        for i in range(3):
            z = .47 + .11 * i
            S.lathe([(0, 0), (.022, 0), (.022, .034), (.018, .040), (0, .040)], (bx, 1.60, z), "", "porcelain", "X", 18, rot=[("Y", 180)])
    with S.part(name="switchboard dial"):
        for z in (.48, .68):
            S.lathe([(0, 0), (.0565, 0), (.0565, .001), (0, .001)], (bx - .0235, 1.86, z), "", "dial_volt", "X", 28, uv=("plane", 2, z - .0565, z + .0565, 1, 1.86 - .0565, 1.86 + .0565))
    N = S.node("knife switch", (bx - .022, 1.705, .58))
    with S.part(name="knife switch"):
        boards([(.014, .090, .003, (bx - .022, 1.745, z)) for z in (.555, .605)], N, "copper", 0)      # two blades on edge, a bar across, a grip
        P.sweep([(bx - .022, 1.794, .545), (bx - .022, 1.794, .615)], .009, N, "bakelite", 10)
        P.sweep([(bx - .026, 1.794, .58), (bx - .040, 1.794, .58), (bx - .062, 1.794, .58)], [.006, .008, .011], N, "bakelite", 10)
        P.sweep([(bx - .022, 1.705, .545), (bx - .022, 1.705, .615)], .004, N, "copper", 8)
    with S.part(name="switch jaws"):                       # what stays on the slate: the hinge below, the jaws above, two leaves to each blade
        for z in (.555, .605):
            for y, h in ((1.705, .020), (1.768, .022)):
                S.box(.005, .030, .022, (bx - .0025, y, z), "", "copper", 0, seg=1)
                for e in (-1, 1):
                    S.box(.030, h, .0025, (bx - .015, y, z + e * .0042), "", "copper", 0, seg=1)
    # bench on the port side with a vice, spanners on the hull's battens, cans, blowlamp, box of tools, rags
    ex0, ex1 = -2.24, -1.56
    with S.part(name="work bench", longest=.4):
        w = min(hw(x, 1.50, IN) for x in (ex0, ex1))
        boards([span(ex0, ex1, 1.50, 1.545, -.86 - (w - .86) * i / 4 + -.002, -.86 - (w - .86) * (i + 1) / 4 + .002) for i in range(4)], "", "bench_wood", .004)
        boards([span(x - .03, x + .03, max(.80, lowest(x - .03, .93)), 1.50, -.93, -.87) for x in (ex0 + .05, ex1 - .05)] + [span(ex0 + .02, ex1 - .02, 1.42, 1.50, -.90, -.87)], "", "bench_wood", .005)
    N = S.node("vice handle", (-1.72, 1.60, -.775))
    with S.part(name="vice"):
        boards([span(-1.80, -1.64, 1.545, 1.57, -1.06, -.88), span(-1.76, -1.68, 1.57, 1.70, -.94, -.89), span(-1.75, -1.69, 1.57, 1.63, -.91, -.82), span(-1.76, -1.68, 1.585, 1.70, -.865, -.825)], "", "iron", .006, 2)
    with S.part(name="vice handle"):
        P.sweep([(-1.72, 1.60, -.83), (-1.72, 1.60, -.775)], .012, N, "steel", 12)
        P.sweep([(-1.79, 1.60, -.785), (-1.65, 1.60, -.785)], .006, N, "steel", 8)
        for q in (-1.79, -1.65):
            S.lathe([(0, -.009), (.007, -.007), (.010, 0), (.007, .007), (0, .009)], (q, 1.60, -.785), N, "steel", "X", 10)
    N = S.node("blowlamp", (-2.10, 1.545, -1.02))
    with S.part(name="blowlamp"):
        x, y, z = -2.10, 1.545, -1.02
        S.lathe([(0, 0), (.062, 0), (.066, .005), (.066, .080), (.050, .100), (.016, .110), (.016, .125), (0, .125)], (x, y, z), N, "brass", "Y", 28)
        P.sweep(P.path([(x, y + .12, z), (x, y + .165, z), (x + .05, y + .175, z)], .015, 3), .008, N, "brass", 8)
        S.lathe([(.014, 0), (.022, 0), (.026, .10), (.022, .10), (.016, .01)], (x + .045, y + .178, z), N, "brass", "X", 20)
        P.sweep(P.path([(x - .06, y + .02, z), (x - .115, y + .03, z), (x - .115, y + .13, z), (x - .03, y + .108, z)], .02, 3), .006, N, "teak", 8)
    for i, (x, z, q) in enumerate(((-1.92, -1.20, 1.0), (-2.02, -1.24, .8))):
        N = S.node(f"oil can {i + 1}", (x, 1.545, z))
        with S.part(name=f"oil can {i + 1}"):
            oil_can((x, 1.545, z), N, "tin" if i else "red_paint")
    with S.part(name="spanner rack"):
        z = -min(hw(x, 1.92, IN) for x in (ex0, ex1)) + .02
        boards([span(ex0 + .02, ex1 - .02, 1.95, 2.01, z - .012, z + .012)], "", "bench_wood", .003)
        heads([((ex0 + .10 + .12 * i, 1.98, z + .012), (0, 0, 1)) for i in range(5)], .006, "", "iron", 3)
    for i in range(5):
        l = .24 - .025 * i
        x, y = ex0 + .10 + .12 * i, 1.98
        N = S.node(f"spanner {i + 1}", (x, y, z + .022))
        with S.part(name=f"spanner {i + 1}"):
            P.ring([(.009, -.004), (.021, -.004), (.021, .004), (.009, .004)], (x, y - .009, z + .022), N, "steel", "Z", 14)
            bar([(x, y - .028, z + .022), (x, y - l + .02, z + .022)], .013, .006, N, "steel", up=(0, 0, 1), bevel=.001)
            side([(x + a, y - l + b) for a, b in ((-.007, .022), (-.022, .008), (-.024, -.016), (-.012, -.026), (-.010, -.006), (.010, -.006), (.012, -.026), (.024, -.016), (.022, .008), (.007, .022))], [], z + .018, z + .026, N, "steel", .001)
    N = S.node("tool box", (-1.02, .80, .60))
    with S.part(name="tool box"):
        x, z = -1.02, .60
        boards([span(x - .20, x + .20, .802, .82, z - .10, z + .10), span(x - .20, x + .20, .82, .93, z - .10, z - .085), span(x - .20, x + .20, .82, .93, z + .085, z + .10), span(x - .20, x - .185, .82, 1.02, z - .085, z + .085), span(x + .185, x + .20, .82, 1.02, z - .085, z + .085)], N, "bench_wood", .002)
        P.sweep([(x - .19, 1.0, z), (x + .19, 1.0, z)], .012, N, "bench_wood", 10)
        pole([(x - .15, .84, z - .03), (x + .05, .86, z - .02)], .011, N, "ash", 8)
        S.box(.030, .035, .10, (x + .075, .862, z - .02), N, "iron", .003, seg=1)
        P.sweep([(x - .10, .836, z + .04), (x + .13, .85, z + .03)], [.012, .005], N, "steel", 8)
    ladder(-2.80, .80, -2.90, 2.50, -.40, .36, 6, "engine room ladder")
    with S.part(name="bilge suction pipe"):
        y = D(-3.42, -1.24) - .05
        P.sweep(P.path([(-3.42, y, -1.24), (-3.42, 1.9, -1.20), (-3.36, 1.1, -.40), (-3.30, .74, -.10)], .10, 4), .022, "", "galv", 10)
    lamp_fitting((-1.69, under(-1.69), .20), (0, -1, 0), name="engine room lamp")
    lamp_fitting((-.01, under(-.01), -.45), (0, -1, 0), name="engine room lamp")


WFLOOR = 2.63


def hold():
    x0, x1 = BULK["engine"] + .05, BULK["hold"]
    yf = .76
    floor(yf, x0, x1, [(-.60 + .133 * i, -.60 + .133 * (i + 1)) for i in range(9)], "hold floor", "hold_wood")
    # battens over the frames, gaps between them, the frames seen behind
    with S.part(name="hold batten", longest=.6):
        for s in (1, -1):
            for v in (.20, .29, .42, .50, .58, .66, .78, .85):
                R = []
                for i in range(9):
                    x = x0 + .005 + (x1 - x0 - .01) * i / 8
                    a, b = L.sec(x, IN - .005, v - .028, v + .028, 1), L.sec(x, IN + .020, v - .028, v + .028, 1)
                    R.append([(x, a[0][1], s * a[0][0]), (x, a[1][1], s * a[1][0]), (x, b[1][1], s * b[1][0]), (x, b[0][1], s * b[0][0])])
                loft(R, "", "hold_wood")
    # pounds: posts, boards that drop into their grooves, cross walls
    xs, zp, top = (x0 + .03, 1.10, 1.86, x1 - .03), .52, 1.62
    with S.part(name="pound post", longest=.6):
        for x in xs:
            for s in (1, -1):
                y1 = under(x, zp) if xs[0] < x < xs[-1] else 1.70
                y0 = max(yf, lowest(x, zp + .027))
                boards([span(x - .03, x + .03, y0, y1, s * (zp - .045), s * (zp - .028)), span(x - .03, x + .03, y0, y1, s * (zp + .010), s * (zp + .027)), span(x - .010, x + .010, y0, y1, s * (zp - .028), s * (zp + .010))], "", "hold_wood", 0)
    with S.part(name="pound board", longest=.6):
        B = []
        for s in (1, -1):
            for i, n in enumerate((3, 4, 3) if s > 0 else (4, 3, 4)):
                a, b = xs[i] + .012, xs[i + 1] - .012
                for k in range(n):
                    if s > 0 and i == 1 and k == n - 1:
                        continue
                    B.append(span(a, b, yf + .003 + .185 * k, yf + .185 * (k + 1), s * (zp - .024), s * (zp + .006)))
            for x in xs[1:3]:
                for k in range(4):
                    y = yf + .185 * k
                    B.append(span(x - .012, x + .012, y + .003, y + .185, s * (zp + .03), s * (hw(x, y + .02, IN + .03))))
        boards(B, "", "hold_wood", 0)
    a, b, k = xs[1] + .012, xs[2] - .012, 3
    N = S.node("pound board", ((a + b) / 2, yf + .185 * 3.5, zp - .009))
    with S.part(name="loose pound board", longest=.5):
        boards([span(a, b, yf + .003 + .185 * k, yf + .185 * (k + 1), zp - .024, zp + .006)], N, "hold_wood", .003)
    # ice in the pounds with fish on it, boxes in the others
    g = random.Random(4)
    for j, (i, s, h) in enumerate(((0, 1, .40), (1, 1, .52), (1, -1, .40), (2, -1, .50))):
        a, b = xs[i] + .02, xs[i + 1] - .02
        wob = [(g.uniform(3, 11), g.uniform(3, 11), g.uniform(0, 6)) for _ in range(6)]

        def f(u, v, a=a, b=b, s=s, h=h, wob=wob):
            x = a + (b - a) * u
            y = yf + h + .10 * v * v + sum(.012 * math.sin(p * x * 2 + q) * math.sin(r * v * 2 + q) for p, r, q in wob) + g.uniform(-.006, .006)
            z = zp + .008 + (hw(x, y, IN + .012) - zp - .008) * v
            return (x, y, s * z)
        N = S.node(f"ice {j + 1}", ((a + b) / 2, yf + h, s * (zp + .3)))
        nx, nz = 14, 10
        G = [[f(p / nx, q / nz) for q in range(nz + 1)] for p in range(nx + 1)]
        with S.part(name=f"ice {j + 1}", longest=.2):
            skin(G, [[(p * .06, q * .06) for q in range(nz + 1)] for p in range(nx + 1)], lambda c: (0, 1, 0), N, "ice", smooth=False)
        if j != 2:
            fish = []
            for q in range(13):
                p, r = 2 + int(g.random() * (nx - 4)), 2 + int(g.random() * (nz - 4))
                x, y, z = G[p][r]
                fish.append((x, y + .004 + .012 * (q % 2), z, g.uniform(0, 360), g.uniform(.24, .32), g.random() < .65))
            NF = S.node(f"catch {j + 1}", ((a + b) / 2, yf + h, s * (zp + .3)))
            catch(fish, NF, f"catch {j + 1}", j + 3)
    for x0_, x1_, s_, y_ in ((xs[2] + .02, xs[3] - .02, 1, 1.24), (xs[0] + .02, xs[1] - .02, -1, 1.18)):
        floor(y_, x0_, x1_, [((zp + .03 + .115 * i) * s_, (zp + .03 + .115 * (i + 1)) * s_) if s_ > 0 else (-(zp + .03 + .115 * (i + 1)), -(zp + .03 + .115 * i)) for i in range(6)], "pound shelf", "hold_wood", IN + .02)
    m = (xs[2] + xs[3]) / 2
    fish_box("hold box 1", m, 1.243, .86, 90, False, 2, .60, .38)
    fish_box("hold box 2", m, 1.437, .87, 88, True, 8, .60, .38)
    m = (xs[0] + xs[1]) / 2
    fish_box("hold box 3", m, 1.183, -.87, 90, False, 3, .60, .38)
    fish_box("hold box 4", m, 1.377, -.88, 93, True, 9, .60, .38)
    N = S.node("ice shovel", (.62, yf, .30))
    with S.part(name="ice shovel"):
        p, q = V((.95, yf + .02, .30)), V((.395, 1.93, .36))
        d = (q - p).normalized()
        pole([p + d * .28, p + d * .8, q], [.018, .016, .015], N, "ash", 10)
        pole([q + V((0, 0, -.055)), q + V((0, 0, .055))], .015, N, "ash", 10)
        w = V((0, 0, 1))
        n = d.cross(w)
        loft([[p + d * t + w * a * k + n * (e + .018 * abs(a / .12) ** 2) for a, e in ((-.12, 0), (-.06, 0), (0, 0), (.06, 0), (.12, 0), (.12, .003), (.06, .003), (0, .003), (-.06, .003), (-.12, .003))] for t, k in ((.0, .92), (.10, 1.0), (.22, 1.0), (.27, .75), (.32, .15))], N, "steel", angle=40)
    ladder(1.94, yf, 1.86, 2.52, 0, .34, 6, "hold ladder")
    with S.part(name="mast step", longest=.5):
        boards([span(2.07, 2.45, .60, .775, -.17, .17)], "", "frame_oak", .010)
    lamp_fitting((.41, under(.41, .30), .30), (0, -1, 0), name="hold lamp")


def forecastle():
    x0, x1 = BULK["hold"] + .05, BULK["chain"]
    yf = .92
    floor(yf, x0, x1, [(-.44 + .11 * i, -.44 + .11 * (i + 1)) for i in range(8)], "forecastle floor", "floor")
    ladder(3.22, yf, 2.965, 2.74, 0, .34, 7, "forecastle ladder")
    # bunks along both sides: a front board, a bottom, mattress, blanket, pillow; drawer front below on the port side
    a, b = 3.10, 4.90
    zi = lambda x: .42 - .20 * (x - a) / (b - a)
    yb = 1.66
    low = lambda x: next(y for y in [yf + .01 * i for i in range(75)] if hw(x, y, IN) >= zi(x) + .026)      # where the bunk front meets the frames
    for s, nm in ((1, "right"), (-1, "left")):
        XS = [a + (b - a) * i / 8 for i in range(9)]
        with S.part(name="bunk", longest=.4):
            loft([[(x, yb - .03, s * zi(x)), (x, yb, s * zi(x)), (x, yb, s * max(zi(x) + .02, hw(x, yb, IN))), (x, yb - .03, s * max(zi(x) + .02, hw(x, yb - .03, IN)))] for x in XS], "", "bunk_wood")
            bar([(x, yb + .055, s * zi(x)) for x in XS], .026, .21, "", "bunk_wood", bevel=.005)
            top_, y_ = yb + .16, [low(a) + (yb + .16 - low(a)) * i / 8 for i in range(9)]
            slab([(s * (zi(a) - .013), low(a)), *[(s * hw(a, y, IN), y) for y in y_], (s * (zi(a) - .013), top_)], [], a - .025, .025, "", "bunk_wood", .004)
            boards([span(a - .035, a + .025, yf, yb + .175, s * (zi(a) - .035), s * (zi(a) + .025))], "", "teak", .006)
        with S.part(name="bunk front", longest=.4):
            hi = yb - .03

            def front(X, y0, y1):
                loft([[(x, y0 or low(x), s * zi(x)), (x, y1, s * zi(x)), (x, y1, s * (zi(x) + .022)), (x, y0 or low(x), s * (zi(x) + .022))] for x in X], "", "bunk_wood")
            if s > 0:
                front(XS, None, hi)
            else:
                cut = [XS[1], XS[3]]
                front([x for x in XS if x <= cut[0]], None, hi)
                front([x for x in XS if x >= cut[1]], None, hi)
                for y0, y1 in ((None, 1.24), (1.47, hi)):
                    front([x for x in XS if cut[0] <= x <= cut[1]], y0, y1)
        N = S.node(f"mattress {nm}", ((a + b) / 2, yb, s * .55))
        with S.part(name=f"mattress {nm}", longest=.3):
            R = []
            for i in range(13):
                x = a + .03 + (b - .06 - a) * i / 12
                z0, z1 = zi(x) + .022, max(zi(x) + .08, hw(x, yb + .05, IN) - .015)
                h = .075 + .006 * math.sin(i * 1.9)
                R.append([(x, yb + q * h + .004, s * (z0 + (z1 - z0) * p)) for p, q in ((0, .12), (0, .85), (.06, 1), (.35, 1.05), (.65, 1.05), (.94, 1), (1, .85), (1, .12), (.5, 0))])
            loft(R, N, "ticking", angle=60)
        N = S.node(f"blanket {nm}", ((a + b) / 2, yb + .09, s * .55))
        g = random.Random(20 + s)
        ph = [g.uniform(0, 6) for _ in range(4)]
        xa_, xb_ = (3.95, 4.80) if s > 0 else (3.72, 4.28)

        def bl(u, v):
            x = xa_ + (xb_ - xa_) * u
            z0, z1 = zi(x) + .030, max(zi(x) + .09, hw(x, yb + .10, IN) - .03)
            y = yb + .088 + .012 + .010 * math.sin(9 * x + ph[0]) * math.sin(14 * v + ph[1]) + .012 * math.sin(23 * x + 5 * v + ph[2]) * math.sin(PI * v) + (.040 * math.sin(PI * u) ** .5 * math.sin(PI * v) if s < 0 else 0)
            return (x, y, s * (z0 + (z1 - z0) * v))
        with S.part(name=f"blanket {nm}", longest=.3):
            P.surface((lambda u, v: bl(u, v)) if s < 0 else (lambda u, v: bl(1 - u, v)), 22, 12, .010, N, "blanket_red" if s > 0 else "blanket_grey", uv=lambda u, v: (u * .85, v * .6))
        N = S.node(f"pillow {nm}", (a + .20, yb + .09, s * .72))
        with S.part(name=f"pillow {nm}", longest=.2):
            R = []
            for i in range(9):
                q = i / 8
                hh = .045 * math.sin(PI * (.06 + .88 * q)) ** .45
                R.append([(a + .06 + .27 * q, yb + .086 + .046 + hh * math.sin(t) * (1 + .1 * math.sin(3 * t + q * 4)), s * (.70 + .20 * math.copysign(abs(math.cos(t)) ** .8, math.cos(t)))) for t in [2 * PI * k / 14 for k in range(14)]])
            loft(R, N, "ticking", angle=80)
    # the drawer under the port bunk
    q0, q1 = a + (b - a) / 8 + .008, a + (b - a) * 3 / 8 - .008
    c0, c1 = V((q0, 0, -zi(q0))), V((q1, 0, -zi(q1)))
    N = S.node("bunk drawer", ((q0 + q1) / 2, 1.355, -(zi(q0) + zi(q1)) / 2))
    with S.part(name="bunk drawer", longest=.4):
        bar([(q0, 1.355, -zi(q0) + .001), (q1, 1.355, -zi(q1) + .001)], .020, .222, N, "bunk_wood", bevel=.004)
        d = .115
        boards([span(q0 + .02, q1 - .02, 1.255, 1.263, -zi(q1) - .022, -zi(q0) - d + .02), span(q0 + .02, q0 + .032, 1.263, 1.41, -zi(q0) - .012, -zi(q0) - d + .02), span(q1 - .032, q1 - .02, 1.263, 1.41, -zi(q1) - .012, -zi(q0) - d + .02), span(q0 + .02, q1 - .02, 1.263, 1.41, -zi(q0) - d + .02, -zi(q0) - d + .032)], N, "bunk_wood", .002)
        n = V((-(c1.z - c0.z), 0, c1.x - c0.x)).normalized()
        m = (c0 + c1) / 2 + V((0, 1.36, 0))
        t = (c1 - c0).normalized()
        P.sweep(P.path([m - t * .05 + n * .008, m - t * .05 + n * .036, m + t * .05 + n * .036, m + t * .05 + n * .008], .012, 3), .005, N, "brass", 8)
    with S.part(name="drawer jersey", longest=.2):
        S.box(q1 - q0 - .16, .075, .065, ((q0 + q1) / 2, 1.305, -zi(q0) - .058), N, "blanket_grey", .025, seg=3)
    # stove by the bulkhead on the port side: door, plate, pipe through the deck
    sx, sz = 2.875, -.40
    with S.part(name="stove", longest=.3):
        drum = S.lathe([(0, .10), (.115, .10), (.135, .105), (.135, .125), (.122, .135), (.128, .30), (.122, .44), (.140, .450), (.146, .455), (.146, .472), (.140, .476), (0, .476)], (sx, yf, sz), "", "stove", "Y", 36)
        for k in range(3):
            t = 2 * PI * k / 3 + .5
            P.sweep([(sx + .10 * math.cos(t), yf + .11, sz + .10 * math.sin(t)), (sx + .14 * math.cos(t), yf + .003, sz + .14 * math.sin(t))], [.016, .011], "", "stove", 8)
        P.ring([(.144, -.010), (.158, -.006), (.158, .006), (.144, .010)], (sx, yf + .515, sz), "", "brass", "Y", 32)
        for k in range(4):
            t = 2 * PI * k / 4 + .4
            P.sweep([(sx + .14 * math.cos(t), yf + .465, sz + .14 * math.sin(t)), (sx + .15 * math.cos(t), yf + .515, sz + .15 * math.sin(t))], .005, "", "brass", 6)
        px, pz = sx - .03, sz - .055
        P.sweep(P.path([(px, yf + .47, pz), (px, 1.72, pz), (px, 1.96, -.64), (px, D(px, -.64) + .55, -.64)], .08, 5), .036, "", "stove", 14)
        flange((px, under(px, -.64) - .012, -.64), .085, .014, "", "iron", "Y", 6)
        flange((px, D(px, -.64) + .008, -.64), .085, .016, "", "iron", "Y", 6)
        S.lathe([(.036, 0), (.040, 0), (.075, .05), (.075, .060), (.030, .105), (0, .110)], (px, D(px, -.64) + .55, -.64), "", "stove", "Y", 20)
        boards([span(x0 + .002, 3.06, yf, yf + .012, sz - .17, sz + .17)], "", "tin", .001)
    t0 = .55                 # the door looks forward and to the middle
    dn, dt = V((math.cos(t0), 0, math.sin(t0))), V((-math.sin(t0), 0, math.cos(t0)))
    c = V((sx, yf + .27, sz)) + dn * .128
    N = S.node("stove door", c - dt * .062 + dn * .012)
    with S.part(name="stove door"):
        loft([[c + dt * p * .058 * k + V((0, q * .052 * k, 0)) + dn * h for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h, k in ((.004, 1), (.014, 1), (.018, .93))], N, "stove", bevel=.002, angle=30)
        P.sweep([c - dt * .062 + dn * .012 + V((0, e, 0)) for e in (-.045, .045)], .006, N, "stove", 8)
        P.sweep([c + dt * .040 + dn * .016, c + dt * .040 + dn * .040], .005, N, "brass", 8)
        S.lathe([(0, -.012), (.008, -.009), (.011, 0), (.008, .009), (0, .012)], c + dt * .040 + dn * .046, N, "brass", "Y", 14)
    # the fire box: a flat collar round the mouth, a sooty lining, grate bars, ash under them, live coals that rise to the back
    at = lambda p, q, h: c + dt * p + V((0, q, 0)) + dn * h        # p across, q up, h out of the mouth
    turn = math.degrees(math.atan2(-dt.x, dt.z))                   # a box turned by -turn about y has its x along dn, its z along dt
    lump = lambda w, h, d, p, q, o, mat: S.box(w, h, d, at(p, q, o), "", mat, 0, rot=[("Y", -turn)], seg=1)
    hollow(drum, [at(p, q, h) for h, q, p in product((-.030, .030), (-.042, .042), (-.046, .046))])
    hollow(drum, [at(p, q, h) for h, q, p in product((-.205, -.024), (-.088, .054), (-.052, .052))])
    with S.part(name="stove", longest=.3):
        S.plate(rect(-.066, .066, -.060, .060), [rect(-.046, .046, -.042, .042)], .024, at(0, 0, -.022), "", "stove", .0015, [("Y", 90 - turn)], seg=1)
        for w, h, d, p, q in ((.178, .005, .102, 0, .0515), (.178, .005, .102, 0, -.0855), (.178, .140, .005, -.0495, -.017), (.178, .140, .005, .0495, -.017)):
            lump(w, h, d, p, q, -.1145, "firebrick")
        lump(.005, .140, .102, 0, -.017, -.2025, "firebrick")
        for i in range(5):
            lump(.176, .010, .009, -.038 + .019 * i, -.049, -.114, "stove")
    q = random.Random(11)
    with S.part(name="stove embers"):
        g = [[at(-.047 + .094 * j / 4, -.074 + q.uniform(0, .010), -.027 - .173 * i / 5) for j in range(5)] for i in range(6)]
        skin(g, [[(.173 * i / 5, .094 * j / 4) for j in range(5)] for i in range(6)], lambda _: (0, 1, 0), "", "cinder")
        for i in range(27):                    # nine rows of three lumps, each row a little higher than the one before it
            row, r = i // 3, q.uniform(.017, .025)
            p, h, u = -.031 + .031 * (i % 3) + q.uniform(-.008, .008), .050 + .0155 * row + q.uniform(-.006, .006), row / 8
            mat = ("coal", "embers2", "embers", "embers", "coal", "embers2", "embers2", "embers", "coal", "embers")[i * 7 % 10]
            S.box(r, r * .8, r * .92, at(p, -.034 + .044 * u + q.uniform(0, .008), -h), "", mat, 0, rot=[("Y", q.uniform(0, 90)), ("X", q.uniform(-40, 40)), ("Z", q.uniform(-30, 30))], seg=1)
    N = S.node("kettle", (sx + .02, yf + .476, sz + .03))
    with S.part(name="kettle"):
        x, y, z = sx + .035, yf + .477, sz + .045
        S.lathe([(0, 0), (.070, 0), (.080, .010), (.078, .055), (.055, .090), (.034, .098), (.034, .104), (.012, .112), (.008, .118), (.012, .128), (0, .132)], (x, y, z), N, "enamel_blue", "Y", 32)
        P.sweep([(x + .065, y + .040, z), (x + .105, y + .065, z), (x + .125, y + .098, z)], [.014, .010, .008], N, "enamel_blue", 10)
        P.sweep([(x + .055 * math.cos(t), y + .085 + .070 * math.sin(t), z) for t in [PI * i / 14 for i in range(15)]], .004, N, "iron", 6)
        P.sweep([(x + .055 * math.cos(t), y + .085 + .070 * math.sin(t), z) for t in [PI * (.32 + .36 * i / 6) for i in range(7)]], .009, N, "teak", 8)
    # food cupboard on the starboard side of the bulkhead
    kx0, kx1, kz0, kz1, ky0, ky1 = x0 + .002, 3.04, .30, .74, 1.95, 2.50
    with S.part(name="cupboard", longest=.4):
        boards([span(kx0, kx1, ky0, ky0 + .018, kz0, kz1), span(kx0, kx1, ky1 - .018, ky1, kz0, kz1), span(kx0, kx1, ky0, ky1, kz0, kz0 + .018), span(kx0, kx1, ky0, ky1, kz1 - .018, kz1), span(kx0, kx0 + .010, ky0, ky1, kz0, kz1), span(kx0, kx1 - .02, 2.236, 2.25, kz0 + .018, kz1 - .018)], "", "bunk_wood", .002)
    N = S.node("cupboard door", (kx1 + .010, (ky0 + ky1) / 2, kz1 - .004))
    with S.part(name="cupboard door", longest=.4):
        boards([span(kx1 + .001, kx1 + .019, ky0 + .004, ky1 - .004, kz0 + .004, kz0 + .06), span(kx1 + .001, kx1 + .019, ky0 + .004, ky1 - .004, kz1 - .06, kz1 - .004), span(kx1 + .001, kx1 + .019, ky0 + .004, ky0 + .06, kz0 + .06, kz1 - .06), span(kx1 + .001, kx1 + .019, ky1 - .06, ky1 - .004, kz0 + .06, kz1 - .06), span(kx1 + .006, kx1 + .012, ky0 + .055, ky1 - .055, kz0 + .055, kz1 - .055)], N, "bunk_wood", .003)
        S.lathe([(0, 0), (.008, 0), (.007, .010), (.014, .018), (.014, .026), (0, .030)], (kx1 + .019, 2.20, kz0 + .032), N, "brass", "X", 16)
        P.sweep([(kx1 + .010, y, kz1 - .004) for y in (ky0 + .10, ky0 + .15)], .006, N, "brass", 8)
        P.sweep([(kx1 + .010, y, kz1 - .004) for y in (ky1 - .15, ky1 - .10)], .006, N, "brass", 8)
    for i, (x, y, z, mt) in enumerate(((2.90, 1.968, .40, "enamel"), (2.92, 1.968, .50, "enamel"), (2.88, 1.968, .61, "enamel_blue"))):
        N = S.node(f"mug {i + 1}", (x, y, z))
        mug((x, y, z), N, mt)
    with S.part(name="tin of tea"):
        N = S.node("tin of tea", (2.88, 2.250, .42))
        S.box(.11, .15, .10, (2.88, 2.326, .42), N, "red_paint", .006, seg=2)
        S.box(.112, .022, .102, (2.88, 2.406, .42), N, "red_paint", .005, seg=2)
    with S.part(name="cupboard bottle"):
        N = S.node("cupboard bottle", (2.90, 2.250, .56))
        bottle((2.90, 2.250, .56), N, "float_glass", .25)
    with S.part(name="loaf"):
        N = S.node("loaf", (2.88, 2.250, .655))
        loft([[(2.80 + .17 * i / 6, 2.253 + max(0, .040 + (.040 * math.sin(PI * (.1 + .8 * i / 6)) ** .5) * math.sin(t)), .655 + .040 * math.sin(PI * (.1 + .8 * i / 6)) ** .5 * math.cos(t)) for t in [2 * PI * k / 12 for k in range(12)]] for i in range(7)], N, "bread", angle=80)
    # a small table across the fore ends of both bunks, with a rim
    ty = yb + .16 + .030
    with S.part(name="table", longest=.4):
        w = zi(4.55) + .035
        boards([span(4.55, x1 + .002, ty - .030, ty - .004, -w + 2 * w * i / 4 + .001, -w + 2 * w * (i + 1) / 4 - .001) for i in range(4)], "", "teak", .003)
        boards([span(4.545, 4.56, ty - .032, ty + .022, -w, w), span(4.56, x1, ty - .032, ty + .022, -w - .012, -w), span(4.56, x1, ty - .032, ty + .022, w, w + .012)], "", "teak", .003)
        boards([span(x1 - .04, x1 + .002, ty - .075, ty - .032, -w, w)], "", "teak", .004)
    N = S.node("mug 4", (4.72, ty - .003, -.10))
    mug((4.72, ty - .003, -.10), N, "enamel_blue")
    N = S.node("song book", (4.74, ty - .003, .10))
    with S.part(name="song book"):
        boards([(.105, .003, .15, (4.74, ty - .0015 + q, .09), (0, 24, 0)) for q in (0, .022)], N, "book", 0)
        boards([(.099, .019, .144, (4.74, ty + .0095, .09), (0, 24, 0))], N, "paper", 0)
    N = S.node("alarm clock", (x1 - .055, ty - .004, -.02))
    with S.part(name="alarm clock"):
        x, y, z = x1 - .055, ty + .042, -.02
        S.lathe([(0, -.022), (.036, -.022), (.040, -.018), (.040, .018), (.037, .022), (.034, .022), (.034, .016), (0, .016)], (x, y, z), N, "brass", "X", 28, rot=[("Y", 180)])
        for q in (-.022, .022):
            P.sweep([(x, y - .032, z + q), (x, y - .0455, z + q * 1.3)], .004, N, "brass", 6)
        S.lathe([(0, .018), (.010, .016), (.016, .006), (.017, 0), (0, 0)], (x, y + .042, z), N, "brass", "Y", 16)
    with S.part(name="alarm clock face"):
        S.lathe([(0, 0), (.0345, 0), (.0345, .001), (0, .001)], (x - .0175, y, z), N, "dial_clock", "X", 26, uv=("plane", 2, z - .0345, z + .0345, 1, y - .0345, y + .0345))
    N = S.node("sea bag", (3.0, yf, .58))
    with S.part(name="sea bag", longest=.2):
        P.sweep([(2.86, yf + .015, .42), (2.862, yf + .03, .42), (2.865, yf + .16, .42), (2.86, yf + .27, .42), (2.862, yf + .33, .42), (2.862, yf + .345, .42), (2.866, yf + .40, .42)], [.10, .118, .125, .115, .060, .034, .058], N, "canvas", 22, uv="strip")
        P.sweep([(2.862 + .040 * math.cos(t), yf + .343, .42 + .040 * math.sin(t)) for t in [2 * PI * i / 18 for i in range(18)]], .006, N, "rope", 6, closed=True, uv="strip")
    for s in (1, -1):
        N = S.node(f"sea boot {'left' if s < 0 else 'right'}", (3.55, yf, s * .10 + .18))
        z = .25 + s * .065
        x = 3.40
        with S.part(name=f"sea boot {'left' if s < 0 else 'right'}", longest=.2):
            P.sweep([(x, yf + .035, z), (x, yf + .12, z), (x - .005, yf + .28, z), (x - .01, yf + .40, z)], [.045, .043, .050, .060], N, "boot_rubber", 16)
            P.sweep([(x - .045, yf + .040, z), (x - .02, yf + .046, z), (x + .06, yf + .044, z), (x + .13, yf + .038, z), (x + .165, yf + .034, z)], [.025, .040, .042, .037, .018], N, "boot_rubber", 14)
            boards([span(x - .055, x + .165, yf + .001, yf + .014, z - .036, z + .036)], N, "boot_rubber", .010)
    with S.part(name="jersey hook"):
        P.sweep(P.path([(x0 + .002, 2.18, .13 + .14), (x0 + .05, 2.17, .27), (x0 + .055, 2.20, .27)], .012, 3), .005, "", "brass", 8)
    lamp_fitting((4.19, under(4.19), 0), (0, -1, 0), name="forecastle lamp")


def store():
    x0, x1 = -5.0, BULK["store"]
    yf = 1.62
    floor(yf, x0, x1, [(-.60 + .12 * i, -.60 + .12 * (i + 1)) for i in range(10)], "store floor", "floor")
    N = S.node("store coil", (-4.0, yf, .10))
    with S.part(name="store coil", longest=.8):
        coil((-4.12, yf - .004, .22), .24, .013, 4, 3, N, "rope", 5, 18, 9)
    for i, (x, z, h) in enumerate(((-3.72, -.18, .34), (-3.72, .50, .34))):
        N = S.node(f"paint drum {i + 1}", (x, yf, z))
        with S.part(name=f"paint drum {i + 1}"):
            S.lathe([(0, .004), (.108, .004), (.112, 0), (.115, .004), (.115, .008), (.112, .012), (.112, .10), (.1145, .104), (.112, .108), (.112, .20), (.1145, .204), (.112, .208), (.112, h - .012), (.115, h - .008), (.115, h - .004), (.112, h), (.108, h - .004), (0, h - .004)], (x, yf, z), N, "tank_paint" if i else "tin", "Y", 28)
            S.lathe([(0, 0), (.020, 0), (.020, .014), (0, .016)], (x + .06, yf + h - .004, z), N, "brass", "Y", 14)
    N = S.node("spare float", (-4.25, yf, -.28))
    with S.part(name="spare float"):
        P.sweep([(-4.38, yf + .064, -.30), (-4.375, yf + .064, -.30), (-4.30, yf + .064, -.29), (-4.18, yf + .064, -.275), (-4.105, yf + .064, -.265), (-4.10, yf + .064, -.265)], [.030, .055, .064, .064, .055, .030], N, "cork", 14)
