# town_hall_inside.py: part of town_hall.py (run by it, with its names): floors, plaster, stair, gallery, platform, furniture and the loose things.
WL, WR = ("x", -IX, 1), ("x", IX, -1)    # the inside faces of the long walls; out = into the room
WF, WB = ("z", -T, -1), ("z", BZ, 1)
PT = .016                                # plaster


def hole_in(names, grow=0):
    return [arch(c, w, s, sp, r) for n, f, c, w, s, sp, r in WINS if n in names]


# ---- plaster
with S.part(name="wall L plaster", longest=2.0):
    pl(WL, rect(T, D - T, FL, CE), holes(LEFT), 0, PT, "plaster", bevel=0)
with S.part(name="wall R plaster", longest=2.0):
    pl(WR, rect(T, D - T, FL, CE), holes(RIGHT), 0, PT, "plaster", bevel=0)
with S.part(name="front plaster", longest=2.0):
    for a, b in ((-IX, -TX), (TX, IX)):
        pl(WF, rect(a, b, FL, CE), holes(FRONT, (a, b)), 0, PT, "plaster", bevel=0)
    tower_in = ("z", TZ - TT, -1)
    pl(tower_in, rect(-TI, TI, FL, CE), [arch(0, 1.6, FL + 1e-3, 2.66), arch(0, 1.3, 4.60, 5.55)], 0, PT, "plaster", bevel=0)
with S.part(name="back plaster", longest=2.0):
    pl(WB, [(-IX, FL), (DOORB[0], FL), (DOORB[0], DOORB[3]), (DOORB[1], DOORB[3]), (DOORB[1], FL), (IX, FL), (IX, CE), (-IX, CE)], holes(BACK), 0, PT, "plaster", bevel=0)

# the walls between entrance hall, stair and office: from the tower's side walls back to the hall
OPEN = (3.20, 4.00, FL, 2.72)            # the open way to the stair
z1 = -(TB + TT)                          # 2.10: the end of the tower's side walls
with S.part(name="inner walls", longest=1.6):
    for s, o in ((-1, OPEN), (1, OD)):
        F = ("x", s * TX, s)
        pl(F, [(z1, FL), (o[0], FL), (o[0], o[3]), (o[1], o[3]), (o[1], FL), (-PZ, FL), (-PZ, UF), (z1, UF)], [], -TT, 0, "plaster", bevel=.003)
        # plaster on the tower's brick: the room side up to the ceiling, the entrance and alcove side
        pl(F, rect(T, z1, FL, CE), [], 0, PT, "plaster", bevel=0)
        pl(F, rect(-TZ + TT, z1, FL, CE), [], -TT - PT, -TT, "plaster", bevel=0)
        B(min(s * (TI - PT), s * (TX + PT)), max(s * (TI - PT), s * (TX + PT)), GF, CE, -z1 - PT, -z1, "plaster", bevel=.003)
    pl(HP, [(-IX, FL), (HD[0], FL), (HD[0], HD[3]), (HD[1], HD[3]), (HD[1], FL), (IX, FL), (IX, UF + .02), (-IX, UF + .02)], [], -.15, 0, "plaster", bevel=.003)
with S.part(name="stair opening", longest=2.4):
    F = ("x", -TX, -1)
    u0, u1, y0, y1 = OPEN
    for a, b in ((u0, u0 + .02), (u1 - .02, u1)):
        bx(F, a, b, y0, y1, -TT - .016, .016, "oak", bevel=.002)
    bx(F, u0 + .02, u1 - .02, y1 - .02, y1, -TT - .016, .016, "oak", bevel=.002)
    for d0, d1 in ((-TT - .038, -TT - .015), (-.001, .022)):
        for a, b in ((u0 - .11, u0 + .012), (u1 - .012, min(u1 + .11, -PZ))):
            bx(F, a, b, y0, y1 + .11, d0, d1, "oak", bevel=.005)
        bx(F, u0 + .012, u1 - .012, y1 - .012, y1 + .11, d0, d1, "oak", bevel=.005)

# ---- floors, the gallery's floor with the stairwell, ceilings
WELL = -(T + .95 + 8 * .25)              # -3.30: the back edge of the stairwell
with S.part(name="entrance floor", longest=1.5):
    B(-IX, TX - .02, FL - .2, FL, PZ - .07, -T + .1, "tile", bevel=0)
    B(-TI - .05, TI + .05, FL - .2, FL, -T + .1, TZ - TT + .02, "tile", bevel=0)
with S.part(name="office floor", longest=1.5):
    B(TX - .02, IX, FL - .2, FL, PZ - .07, -T + .1, "boards", bevel=0)
with S.part(name="hall floor", longest=1.5):
    B(-IX - .1, IX + .1, FL - .2, FL, BZ - .1, PZ - .07, "boards", bevel=0)
PIECES = [(-TI - .1, TI + .1, -z1, TZ - TT + .1), (-TX - .001, TX + .1, PZ, -z1), (TX - .1, IX + .1, PZ, -T + .1), (-IX - .1, -TX + .001, PZ, WELL), (-IX - .1, IX + .1, GZ, PZ)]
with S.part(name="gallery floor", longest=1.6):
    for a, b, c, d in PIECES:
        B(a, b, GF - .03, GF, c, d, "boards", bevel=0)
        B(a, b, UF + .012, GF - .03, c, d, "joist", bevel=0)
with S.part(name="lower ceiling", longest=1.6):
    for a, b, c, d in PIECES:
        B(a, b, UF, UF + .012, c, d, "ceiling", bevel=0)
TRAP = (-1.28, -.58, -1.62, -.92)        # the hatch to the clock room, over the ladder
with S.part(name="ceiling", longest=1.8):
    B(-IX - .15, IX + .15, CE, CE + .03, BZ - .15, TB + .05, "ceiling", bevel=0)
    for s in (-1, 1):
        a, b = sorted((s * (TI - .0), s * (IX + .15)))
        B(a, b, CE, CE + .03, TB + .05, -T + .15, "ceiling", bevel=0)
with S.part(name="clock room floor", longest=.8):
    x0, x1, za, zb = TRAP
    for a, b, c, d in ((-TI - .05, x0, TB + .05, TZ - TT + .05), (x1, TI + .05, TB + .05, TZ - TT + .05), (x0, x1, TB + .05, za), (x0, x1, zb, TZ - TT + .05)):
        B(a, b, CE, CE + .02, c, d, "ceiling", bevel=0)
        B(a, b, CE + .02, CF - .03, c, d, "joist", bevel=0)
        B(a, b, CF - .03, CF, c, d, "boards", bevel=0)
with S.part(name="gallery beam", longest=1.0):
    B(-TX - .02, TX + .02, CE - .30, CE + .01, TB - .02, -z1 + .02, "trim", bevel=.012, seg=2)   # carries the tower's back wall
    for s in (-1, 1):
        S.plate([(s * (TI - PT - a), CE - .30 + b) for a, b in ((0, 0), (0, -.42), (.06, -.42), (.12, -.2), (.3, -.06), (.5, 0))], [], .16, (0, 0, TB + .07), "", "trim", .006, seg=1)

# cornice boards along the hall, the boxed half-round trusses
with S.part(name="ceiling cornice", longest=5):
    for s in (-1, 1):
        a, b = sorted((s * (IX - PT), s * (IX - .11)))
        B(a, b, CE - .11, CE, BZ, -T, "trim", bevel=.03)
    B(-IX + .1, IX - .1, CE - .11, CE, BZ + PT, BZ + .11, "trim", bevel=.03, seg=2)
with S.part(name="trusses", longest=2.0):
    for u in (7.85, 10.05, 12.35):
        n = 26
        w = IX - PT
        arc = [(w * math.cos(math.pi * i / n), 4.75 + 1.50 * max(0, math.sin(math.pi * i / n)) ** .9) for i in range(n + 1)]
        S.plate([(w, CE), (-w, CE), *reversed(arc)], [], .20, (0, 0, -u - .10), "", "trim", .008, seg=1)
        for z in (-u - .125, -u + .10):
            low = [(x * (1 - .000), y) for x, y in arc]
            P.sweep([(x * .995, y + .05, z + .0125) for x, y in low], .022, "", "oak", 6)
        for s in (-1, 1):
            B(s * (w - .10) - .10, s * (w - .10) + .10, 4.55, 4.78, -u - .14, -u + .14, "trim", bevel=.02, seg=2)

# ---- wainscot, skirting, rails
def dado(F, u0, u1, name, h=1.0, y=FL, d=PT):
    with S.part(name=name, longest=1.4):
        bx(F, u0, u1, y, y + h - .05, d, d + .018, "wainscot", bevel=0)
    with S.part(name=name + " rail", longest=4.0):
        bx(F, u0, u1, y + h - .05, y + h, d, d + .045, "oak", bevel=.010)
        bx(F, u0, u1, y, y + .15, d, d + .034, "oak", bevel=.006)


dado(WL, -PZ + .15, D - T - PT, "wall L dado hall", 1.02)
dado(WR, -PZ + .15, D - T - PT, "wall R dado hall", 1.02)
dado(WB, -IX + .06, DOORB[0] - .11, "dado back", 1.02)
FP = ("z", PZ - .15, -1)                 # the hall side of the front wall of the hall
for a, b, n in ((-IX + .06, HD[0] - .11, "dado hall front 1"), (HD[1] + .11, IX - .06, "dado hall front 2")):
    dado(FP, a, b, n, 1.02, d=0)
dado(("x", -TI, 1), -TZ + TT + .05, z1, "dado entrance L")
dado(("x", TI, -1), -TZ + TT + .05, z1, "dado entrance R")
dado(("x", -TI, 1), z1, OPEN[0] - .11, "dado entrance L2", d=0)
dado(("x", TI, -1), z1, OD[0] - .11, "dado entrance R2", d=0)
dado(WL, WELL * -1 + .02, -PZ, "wall L dado stair")
dado(("x", TX, 1), T + .06, z1, "dado office 1", d=PT)
dado(("x", TX, 1), z1, OD[0] - .11, "dado office 2", d=0)
dado(WF, TX + .06, IX - .06, "dado office front", .82)
dado(WR, T + .06, 3.43, "wall R dado office", .82)
with S.part(name="gallery skirting", longest=1.8):
    for F, a, b in ((WL, WELL * -1, 5.6), (WR, T, 5.6), (WF, TX + PT, IX - .03), (("x", TX, 1), T, z1), (("x", -TI, 1), -TZ + TT, z1), (("x", TI, -1), -TZ + TT, z1), (tower_in, -TI + .03, TI - .03)):
        bx(F, a, b, GF, GF + .16, PT, PT + .018, "oak", bevel=.005)

# ---- the stair: nine risers up along the entrance wall, a landing at the front, nine back along the outer wall
def baluster(x, y0, y1, z, name=""):
    h = y1 - y0
    S.lathe([(.013, 0), (.017, .03), (.011, .12), (.019, h * .35), (.021, h * .42), (.012, h * .8), (.015, h * .86), (.012, h)], (x, y0, z), "", "oak", "Y", 7)


def newel(x, y0, y1, z):
    B(x - .052, x + .052, y0, y1 - .06, z - .052, z + .052, "oakdark", bevel=.010, seg=2)
    B(x - .068, x + .068, y1 - .06, y1 - .025, z - .068, z + .068, "oakdark", bevel=.010)
    S.lathe([(0, 0), (.03, 0), (.028, .02), (.05, .05), (.055, .08), (.045, .115), (.02, .135), (0, .138)], (x, y1 - .025, z), "", "oakdark", "Y", 10)


F1, F2, ZL = (-2.86, -TX - PT), (-IX + PT, -3.03), -(T + .95)       # the two flights, the back edge of the landing
YL = FL + 9 * RS
with S.part(name="stair steps", longest=1.4):
    for i in range(9):
        z = WELL + .25 * i               # the face of the riser, going up to the front
        y = FL + RS * (i + 1)
        B(F1[0], F1[1], y - RS, y - .032, z, z + .02, "trim", bevel=0)
        if i < 8:
            B(F1[0] - .02, F1[1], y - .032, y, z - .028, z + .252, "oak", bevel=.010)
        z = ZL - .25 * i
        y = YL + RS * (i + 1)
        B(F2[0], F2[1], y - RS, y - .032, z - .02, z, "trim", bevel=0)
        if i < 8:
            B(F2[0], F2[1] + .02, y - .032, y, z - .252, z + .028, "oak", bevel=.010)
    B(-IX + PT, -TX - PT, YL - .032, YL, ZL - .028, -T - PT, "oak", bevel=.008)
    B(-IX, -TX, GF - .032, GF, WELL - .06, WELL + .028, "oak", bevel=.008)
with S.part(name="stair sides", longest=.9):
    B(-IX + PT, -TX - PT, YL - .19, YL - .032, ZL, -T - PT, "ceiling", bevel=.004)
    for (a, b), z0, zz, y0, sg in ((F1, WELL, ZL, FL, 1), (F2, ZL, WELL, YL, -1)):     # the strings and the soffit: sloped plates
        def sl(z):
            return y0 + (z - z0) * sg * RS / .25
        ed = b if sg < 0 else a          # the open edge
        F = ("x", ed - .018, 1)
        pts = [(-z0, sl(z0) + .24 if sg < 0 else y0), (-z0, sl(z0) + .24), (-zz, sl(zz) + .20), (-zz, sl(zz) - .16), (-(z0 + sg * .30), y0 - (0 if sg > 0 else .16)), (-z0, y0 - (0 if sg > 0 else .16))]
        pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
        pl(F, pts, [], 0, .036, "oakdark", bevel=.004)
        L = math.hypot(zz - z0, sl(zz) - y0)
        S.box(b - a, .02, L, ((a + b) / 2, (y0 + sl(zz)) / 2 - .13, (z0 + zz) / 2), "", "ceiling", .002, [("X", -sg * math.degrees(math.atan2(sl(zz) - y0, abs(zz - z0))))], 1)
with S.part(name="stair rail", longest=2.4):
    x1r, x2r = F1[0], F2[1]
    newel(x1r, FL, FL + 1.12, WELL - .06)
    newel(x1r, YL - .2, YL + 1.02, ZL + .06)
    newel(x2r, YL - .2, YL + 1.10, ZL + .06)
    newel(x2r, GF - .2, GF + 1.02, WELL - .06)
    P.sweep([(x1r, FL + .92, WELL - .06), (x1r, FL + .92 + .12, WELL + .02), (x1r, YL + .86, ZL + .02), (x1r, YL + .90, ZL + .06)], .028, "", "oakdark", 10)
    P.sweep([(x2r, YL + .92, ZL + .06), (x2r, YL + 1.02, ZL - .02), (x2r, GF + .86, WELL - .02), (x2r, GF + .90, WELL - .06)], .028, "", "oakdark", 10)
    P.sweep([(x1r, YL + .90, ZL + .06), (x2r, YL + .92, ZL + .06)], .028, "", "oakdark", 10)
    for i in range(16):
        z = WELL + .125 * (i + .5)
        y = FL + RS * (int((z - WELL) / .25) + 1)
        baluster(x1r, y, FL + .92 + RS * (z - WELL) / .25 + .06, z)
        z = ZL - .125 * (i + .5)
        y = YL + RS * (int((ZL - z) / .25) + 1)
        baluster(x2r, y, YL + .92 + RS * (ZL - z) / .25 + .06, z)


# ---- the gallery front and the rail round the stairwell
def rail(p, q, y, name, step=.15, h=.88):
    n = max(2, round((Vector(q) - Vector(p)).length / step))
    with S.part(name=name, longest=2.4):
        P.sweep([(p[0], y + h, p[1]), (q[0], y + h, q[1])], .032, "", "oakdark", 10)
        P.sweep([(p[0], y + .09, p[1]), (q[0], y + .09, q[1])], .022, "", "oakdark", 8)
        for i in range(n):
            t = (i + .5) / n
            baluster(p[0] + (q[0] - p[0]) * t, y + .09, y + h, p[1] + (q[1] - p[1]) * t)


rail((x2r + .05, WELL - .06), (-TX - .05, WELL - .06), GF, "stairwell rail 1", h=.90)
rail((-TX - .02, WELL - .06), (-TX - .02, -z1 - .05), GF, "stairwell rail 2", h=.90)
with S.part(name="stair rail", longest=2.4):
    newel(-TX - .02, GF, GF + 1.02, WELL - .06)
rail((-IX + .03, GZ + .10), (IX - .03, GZ + .10), GF, "gallery rail", .155)
with S.part(name="gallery front", longest=3.0):
    B(-IX, IX, UF - .10, GF + .02, GZ - .03, GZ + .02, "trim", bevel=.012, seg=2)
    B(-IX, IX, GF + .02, GF + .055, GZ - .06, GZ + .16, "trim", bevel=.012, seg=2)
    B(-IX, IX, UF - .14, UF + .01, GZ + .02, GZ + .20, "trim", bevel=.01)
    B(-IX, IX, UF - .15, UF - .10, GZ - .055, GZ + .03, "trim", bevel=.015, seg=2)
    n = 7
    for i in range(n):                   # raised fields on the gallery's front
        c = -IX + 2 * IX * (i + .5) / n
        B(c - .48, c + .48, UF + .0, GF - .06, GZ - .045, GZ - .02, "cream2", bevel=.012)
    for x in (-2.4, 0, 2.4):
        B(x - .06, x + .06, GF + .05, GF + .97, GZ + .04, GZ + .16, "oakdark", bevel=.012, seg=2)
with S.part(name="gallery posts", longest=1.4):
    for x in (-2.4, 2.4):
        S.lathe([(0, 0), (.14, 0), (.14, .05), (.10, .09), (.105, .12), (.075, .2), (.07, .9), (.085, .93), (.085, .97), (.068, 1.0), (.058, 2.35), (.08, 2.40), (.08, 2.44), (.062, 2.47), (.09, 2.6), (.15, UF - .14 - FL - .05), (.16, UF - .14 - FL), (0, UF - .14 - FL)], (x, FL, GZ + .11), "", "ironpaint", "Y", 16)

exec(compile((Path(__file__).parent / "town_hall_things.py").read_text(encoding="utf-8"), "town_hall_things.py", "exec"))
