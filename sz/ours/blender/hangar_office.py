"""hangar, part 3: the office in the back corner on the right, partitioned off with boards, with its own ceiling and lamp, and the loft on it. Runs inside hangar.py."""
FO = FL + .032                                 # top of its floor boards
OX0, OX1, OZ0, OZ1, CE = 2.760, 5.855, -10.725, -8.160, 2.560      # the room's faces
SX, SF, LO = 2.640, -8.040, 2.735              # outside faces of the left and of the front partition, top of the loft's boards
DR = (3.10, 3.86, 2.08)                        # the door's hole: left, right, head
WI = (4.30, 5.42, 1.14, 2.02)                  # the inner window's hole


def sheet(outer, holes, at, mat, name, rot=None, t=.015, longest=1.5):
    with S.part(name=name, longest=longest):
        S.plate(outer, holes, t, at, "", mat, 0, rot, "box", 1)


SIDE = [("Y", 90)]                             # a plate's own x then runs along -z
front = lambda a, b, y1: [(a, FO), (DR[0], FO), (DR[0], DR[2]), (DR[1], DR[2]), (DR[1], FO), (b, FO), (b, y1), (a, y1)]
sheet(front(SX, OX1, LO - .025), [rect(*WI)], (0, 0, SF - .015), "boardgreen", "office wall outside")
sheet(front(OX0 - .015, OX1, CE), [rect(*WI)], (0, 0, OZ1), "boardcream", "office wall inside")
sheet(rect(-SF + .015, 10.732, FL, LO - .025), [], (SX, 0, 0), "boardgreen", "office wall outside", SIDE)
sheet(rect(-OZ1, -OZ0, FO, CE), [], (OX0 - .015, 0, 0), "boardcream", "office wall inside", SIDE)
sheet(rect(OX0 - .015, OX1, FO, CE), [rect(4.55 - WW / 2, 4.55 + WW / 2, WY - .02, WY + WH + .002)], (0, 0, OZ0 - .015), "boardcream", "office wall inside")
sheet(rect(-OZ1, -OZ0, FO, CE), [rect(9.50 - WW / 2, 9.50 + WW / 2, WY - .02, WY + WH + .002)], (OX1, 0, 0), "boardcream", "office wall inside", SIDE)
n = 9
for i in range(n):
    w = (OX1 - OX0 + .03) / n
    span(OX0 - .015 + i * w + .001, OX0 - .015 + (i + 1) * w - .001, FL + .004, FO, OZ0 - .015, OZ1 + .015, "officefloor", "office floor", longest=1.4, bevel=.0015)
span(OX0 - .015, OX1 + .015, CE, CE + .015, OZ0 - .015, OZ1 + .015, "boardcream", "office ceiling", longest=1.0, bevel=0, uv="box")
# the loft
for i in range(6):
    x = 2.70 + i * .62
    span(x - .022, x + .022, CE + .017, LO - .025, OZ0, OZ1 + .09, "pine", "loft joists", bevel=0)
for i in range(8):
    w = (5.855 - 2.62) / 8
    span(2.62 + i * w + .001, 2.62 + (i + 1) * w - .001, LO - .025, LO, -10.72, -8.015, "pine", "loft boards", bevel=0)
# casings, skirting, corner strips
for a, b, y0, y1 in ((SX - .018, SX + .06, FL, LO - .025), (DR[0] - .085, DR[0] + .012, FO, DR[2] + .08), (DR[1] - .012, DR[1] + .085, FO, DR[2] + .08), (DR[0] + .012, DR[1] - .012, DR[2] - .012, DR[2] + .08), (WI[0] - .075, WI[0] + .012, WI[2] - .07, WI[3] + .075), (WI[1] - .012, WI[1] + .075, WI[2] - .07, WI[3] + .075), (WI[0] + .012, WI[1] - .012, WI[3] - .012, WI[3] + .075), (WI[0] + .012, WI[1] - .012, WI[2] - .07, WI[2] + .012)):
    span(a, b, y0, y1, SF, SF + .018, "officetrim", "office casing", bevel=.002)
    if a > OX0:
        span(a, b, y0, y1, OZ1 - .018, OZ1, "officetrim", "office casing", bevel=0)
span(SX - .018, SX, FL, LO - .025, SF - .06, SF, "officetrim", "office casing", bevel=.002)
for a, b, y0, y1 in ((DR[0], DR[0] + .020, FO, DR[2]), (DR[1] - .020, DR[1], FO, DR[2]), (DR[0] + .02, DR[1] - .02, DR[2] - .020, DR[2]), (WI[0], WI[0] + .02, WI[2], WI[3]), (WI[1] - .02, WI[1], WI[2], WI[3]), (WI[0] + .02, WI[1] - .02, WI[3] - .02, WI[3]), (WI[0] + .02, WI[1] - .02, WI[2], WI[2] + .02)):
    span(a, b, y0, y1, OZ1 - .010, SF + .010, "officetrim", "office casing", bevel=0)
for a, b in ((DR[0] + .020, DR[0] + .032), (DR[1] - .032, DR[1] - .020)):
    span(a, b, FO, DR[2] - .020, OZ1 + .040, OZ1 + .058, "officetrim", "office casing", bevel=0)
span(DR[0], DR[1], FL, FO + .004, OZ1 - .012, SF + .020, "officefloor", "office sill")
for a, b in ((OX0, DR[0] - .085), (DR[1] + .085, OX1)):
    span(a, b, FO, FO + .13, OZ1 - .014, OZ1, "officetrim", "office skirting", bevel=0)
span(OX0, OX1, FO, FO + .13, OZ0, OZ0 + .014, "officetrim", "office skirting", bevel=0)
for a, b in ((OX0, OX0 + .014), (OX1 - .014, OX1)):
    span(a, b, FO, FO + .13, OZ0 + .014, OZ1 - .014, "officetrim", "office skirting", bevel=0)
# the inner window: two panes, fixed
WZ0 = (OZ1 + SF) / 2
with S.part(name="office lookout", longest=2):
    a, b, y0, y1 = WI[0] + .020, WI[1] - .020, WI[2] + .020, WI[3] - .020
    for x0, x1, c0, c1 in ((a, a + .045, y0, y1), (b - .045, b, y0, y1), (a + .045, b - .045, y0, y0 + .05), (a + .045, b - .045, y1 - .045, y1), ((a + b) / 2 - .011, (a + b) / 2 + .011, y0 + .05, y1 - .045)):
        box(x1 - x0, c1 - c0, .034, ((x0 + x1) / 2, (c0 + c1) / 2, WZ0), "", "officetrim", .002)
    S.box(b - a - .08, y1 - y0 - .085, .003, ((a + b) / 2, (y0 + y1) / 2 + .002, WZ0 - .004), "", "glass", 0, None, 1)

# ══ the door: four panels, opens into the room ══
da, db, dy0, dy1, dz0, dz1 = DR[0] + .023, DR[1] - .023, FO + .008, DR[2] - .023, OZ1 + .002, OZ1 + .038
OD = S.node("office door", (da, (dy0 + dy1) / 2, OZ1 - .003), alone=True)
with S.part(name="office door", longest=1.5):
    rows = [(dy0, dy0 + .20), (dy0 + .88, dy0 + 1.02), (dy1 - .115, dy1)]
    for x0, x1, y0, y1 in ((da, da + .105, dy0, dy1), (db - .105, db, dy0, dy1), *[(da + .105, db - .105, *q) for q in rows], *[((da + db) / 2 - .045, (da + db) / 2 + .045, rows[i][1], rows[i + 1][0]) for i in (0, 1)]):
        box(x1 - x0, y1 - y0, dz1 - dz0, ((x0 + x1) / 2, (y0 + y1) / 2, (dz0 + dz1) / 2), OD, "officetrim", .003)
    S.box(db - da - .18, dy1 - dy0 - .20, .012, ((da + db) / 2, (dy0 + dy1) / 2, (dz0 + dz1) / 2), OD, "officetrim", 0, None, 1)
with S.part(name="door furniture"):
    for s, z in ((1, dz1), (-1, dz0)):
        S.box(.045, .16, .004, (db - .052, 1.10, z + s * .002), OD, "brass", .001, None, 1)
        S.lathe([(0, 0), (.009, 0), (.009, .022), (.024, .032), (.028, .046), (.020, .058), (0, .061)], (db - .052, 1.13, z + s * .003), OD, "brass", "Z", 14, rot=[("Y", 180)] if s < 0 else None)
    for y in (dy0 + .22, dy1 - .22):
        S.cyl(.0065, .085, (da - .001, y, OZ1 - .003), OD, "brass", "Y", 10, 0)
span((da + db) / 2 - .15, (da + db) / 2 + .15, 1.50, 1.60, dz1, dz1 + .006, "signoffice", "office door", OD, uv=("plane", 0, (da + db) / 2 - .15, (da + db) / 2 + .15, 1, 1.50, 1.60))

# ══ the desk under the back window ══
KX0, KX1, KZ0, KZ1, KT = 3.72, 5.18, -10.700, -10.030, FO + .755
span(KX0, KX1, KT - .030, KT, KZ0, KZ1, "deskwood", "desk", bevel=.006)
for z in (KZ0 + .06, KZ1 - .06):
    span(KX0 + .03, KX0 + .09, FO, KT - .030, z - .03, z + .03, "deskwood", "desk")
span(KX0 + .09, 4.68, KT - .125, KT - .030, KZ1 - .060, KZ1 - .035, "deskwood", "desk", bevel=0)
for x in (4.690, 5.135):                       # the pedestal
    span(x - .010, x + .010, FO, KT - .030, KZ0 + .03, KZ1 - .030, "deskwood", "desk")
for x0, x1, y0, y1, z0, z1 in ((4.70, 5.125, FO + .05, FO + .07, KZ0 + .03, KZ1 - .057), (4.70, 5.125, FO + .05, KT - .03, KZ0 + .02, KZ0 + .032), (4.70, 5.125, KT - .222, KT - .206, KZ0 + .032, KZ1 - .035)):
    span(x0, x1, y0, y1, z0, z1, "deskwood", "desk", bevel=0)
for y0, y1 in ((FO + .075, FO + .290), (FO + .296, KT - .228)):          # the file box: one deep front that looks like two
    span(4.703, 5.122, y0, y1, KZ1 - .055, KZ1 - .030, "deskwood", "desk", bevel=.004)
    S.box(.10, .016, .018, (4.912, (y0 + y1) / 2 + .03, KZ1 - .022), "", "brass", .003, None, 1)
put("desk drawer", drawer, (4.9125, KT - .202, KZ1 - .030), w=.412, h=.166, d=.52, face="deskwood")
dy = KT - .202 + .017
put("letters in the drawer", lambda nd: [S.box(.16, .003, .11, (.004 * j, .0015 + .0032 * j, .003 * (-1) ** j), nd, "paper", 0, [("Y", 4 * j - 6)], 1) for j in range(4)], (4.82, dy, KZ1 - .17), [], "desk drawer")
put("stamp pad", lambda nd: (box(.11, .018, .07, (0, .009, 0), nd, "blackpaint", .002), S.lathe([(0, .018), (.018, .018), (.018, .030), (.007, .040), (.012, .066), (0, .078)], (0, 0, 0), nd, "deskwood", "Y", 12)), (4.99, dy, KZ1 - .13), [], "desk drawer")
put("ball of string", lambda nd: S.lathe([(0, 0), (.022, .004), (.036, .026), (.034, .050), (.016, .068), (0, .070)], (0, 0, 0), nd, "rope", "Y", 16), (4.86, dy, KZ1 - .34), [], "desk drawer")
put("pencils", lambda nd: [S.cyl(.0038, .17, (0, .004, -.02 + .011 * j), nd, "pencil", "X", 6, 0, None, [("Y", 3 * j - 4)]) for j in range(4)], (5.00, dy, KZ1 - .28), [], "desk drawer")


def book(nd, w=.15, h=.22, t=.030, mat="bookred"):
    """lying, its back to -x"""
    for y in (.0015, t - .0015):
        S.box(w, .003, h, (0, y, 0), nd, mat, 0, None, 1)
    S.box(.004, t, h, (-w / 2, t / 2, 0), nd, mat, .001, None, 1)
    S.box(w - .008, t - .006, h - .010, (-.002, t / 2, 0), nd, "paper", 0, None, 1)


def logbook(nd):
    """the flight log, lying open"""
    S.box(.46, .004, .30, (0, .002, 0), nd, "bookgreen", .001, None, 1)
    for q in (-1, 1):
        P.surface(lambda u, v, q=q: (q * .222 * u, .006 + .013 * math.sin(math.pi * min(1, u * 1.05 + .05)) ** .7 * (1 - .5 * u), q * (.142 - .284 * v)), 9, 1, .002, nd, "logpage", lambda u, v, q=q: (.5 + q * u * .5, v if q > 0 else 1 - v))


put("flight log", logbook, (4.24, KT, -10.28), [("Y", 3)])
put("pen", lambda nd: (S.lathe([(0, 0), (.0035, .004), (.0048, .05), (.0035, .15), (0, .155)], (0, .005, 0), nd, "blackpaint", "X", 8), S.lathe([(0, 0), (.003, .004), (.0006, .025), (0, .026)], (-.026, .005, 0), nd, "brass", "X", 6)), (4.56, KT, -10.22), [("Y", 60)])
put("inkwell", lambda nd: (box(.12, .016, .08, (0, .008, 0), nd, "deskwood", .003), S.lathe([(0, .016), (.024, .016), (.026, .022), (.024, .050), (.014, .055), (.014, .062), (0, .060)], (.0, 0, 0), nd, "glassware", "Y", 14), S.lathe([(0, .018), (.018, .018), (.018, .040), (0, .040)], (0, 0, 0), nd, "blackpaint", "Y", 10)), (4.60, KT, -10.50))


def telephone(nd):
    """a candlestick telephone, its receiver on the hook"""
    S.lathe([(0, 0), (.062, 0), (.066, .008), (.060, .022), (.022, .034), (.013, .050), (.013, .220), (.018, .226), (.018, .240), (0, .242)], (0, 0, 0), nd, "blackpaint", "Y", 20)
    S.cyl(.022, .040, (0, .262, .004), nd, "blackpaint", "Z", 14, .003)
    P.ring([(.006, .0), (.012, .0), (.032, .036), (.034, .036), (.034, .040), (.028, .038), (.008, .006)], (0, .262, .024), nd, "blackpaint", "Z", 18)
    for q in (-1, 1):
        P.sweep([(-.010, .200, 0), (-.045, .200, 0), (-.060, .196, q * .014)], .004, nd, "brass", 6)
    S.lathe([(0, 0), (.026, 0), (.027, .010), (.014, .024), (.012, .110), (.015, .126), (0, .130)], (-.060, .076, 0), nd, "blackpaint", "Y", 14)
    P.sweep([(-.060, .206, 0), (-.085, .215, .03), (-.10, .10, .06), (-.075, .012, .05), (-.05, .010, .03)], .0035, nd, "cable", 5)


put("telephone", telephone, (5.02, KT, -10.44), [("Y", 14)])
put("letter tray", lambda nd: (box(.26, .010, .33, (0, .005, 0), nd, "deskwood", .002, ax=2), [box(.010, .055, .33, (q * .125, .0275, 0), nd, "deskwood", 0, ax=2) for q in (-1, 1)], box(.24, .055, .010, (0, .0275, -.160), nd, "deskwood", 0, ax=0), [S.box(.20, .003, .27, (.004 * j, .0115 + .0032 * j, .005 * j), nd, "paper", 0, [("Y", 3 * j - 3)], 1) for j in range(3)]), (3.89, KT, -10.46), [("Y", 5)])


def chair(nd):
    """a bent back office chair, its back to +z"""
    S.plate([(-.20, -.19), (.20, -.19), (.215, .19), (-.215, .19)], [], .030, (0, .465, 0), nd, "deskwood", .008, [("X", 90)], grain(1), 1)
    for x, z in ((-.17, -.16), (.17, -.16)):
        S.cyl(.016, .437, (x, .2185, z), nd, "deskwood", "Y", 8, 0, .020)
    for q in (-1, 1):
        P.sweep([(q * .185, 0, .215), (q * .180, .43, .175), (q * .185, .66, .200), (q * .175, .88, .250)], [.015, .018, .015, .013], nd, "deskwood", 7)
        S.cyl(.009, .33, (q * .175, .20, .02), nd, "deskwood", "Z", 6, 0)
    S.plate([(-.19, .78), (.19, .78), (.185, .90), (0, .925), (-.185, .90)], [], .018, (0, 0, .225), nd, "deskwood", .004, None, grain(0), 1)
    for k in range(4):
        beam((-.105 + k * .07, .455, .182), (-.105 + k * .07, .80, .228), .020, .010, "deskwood", None, nd, up=(1, 0, 0), bevel=0)
    S.cyl(.009, .35, (0, .23, .0), nd, "deskwood", "X", 6, 0)


put("office chair", chair, (4.22, FO, -9.62), [("Y", -14)])
put("waste basket", lambda nd: (P.ring([(0, 0), (.105, 0), (.140, .300), (.146, .304), (.140, .310), (.132, .302), (.098, .008), (0, .008)], (0, 0, 0), nd, "tingreen", "Y", 20), [S.lathe([(0, 0), (.035, .012), (.045, .035), (.025, .060), (0, .064)], (.045 * math.cos(2.2 * k), .008 + .05 * k, .045 * math.sin(2.2 * k)), nd, "paper", "Y", 6) for k in range(3)]), (5.42, FO, -10.42))
# the cupboard with the parts books, shelf over it
span(OX0, OX0 + .34, FO, FO + .86, -10.68, -9.86, "deskwood", "book cupboard", bevel=.005)
for i, z in enumerate((-10.475, -10.065)):
    span(OX0 + .34, OX0 + .356, FO + .08, FO + .83, z - .197, z + .197, "deskwood", "book cupboard", bevel=.004)
    S.lathe([(0, 0), (.006, 0), (.012, .014), (0, .020)], (OX0 + .356, FO + .50, z + (.16 if i == 0 else -.16)), "", "brass", "X", 10)
span(OX0, OX0 + .24, 1.62, 1.642, -10.66, -9.60, "deskwood", "book shelf")
for z in (-10.50, -9.76):
    with S.part(name="book shelf"):
        S.plate([(0, 0), (.20, 0), (.20, -.02), (.02, -.17), (0, -.17)], [], .016, (OX0, 1.62, z), "", "deskwood", 0, None, grain(0), 1)
q = random.Random(8)
z = -10.62
for i in range(9):
    t, h, m = .030 + .022 * q.random(), .21 + .07 * q.random(), ["bookred", "bookgreen", "bookblue", "bookbrown"][q.randrange(4)]
    put(f"parts book {i + 1}", book, (OX0 + .024 + .075, 1.642 + h / 2, z), [("X", -90), ("Z", 180)], w=.15, h=h, t=t, mat=m)
    z += t + .003
put("first aid tin", lambda nd: (box(.13, .09, .24, (0, .045, 0), nd, "signwhite2", .008), box(.131, .012, .241, (0, .070, 0), nd, "signwhite2", .002), box(.003, .045, .015, (.0655, .036, 0), nd, "boardgreen", 0), box(.003, .015, .045, (.0655, .036, 0), nd, "boardgreen", 0)), (OX0 + .11, 1.642, -9.78))
put("model of a biplane", lambda nd: (           # whittled from pine and painted
    S.lathe([(0, 0), (.018, .004), (.024, .03), (.020, .12), (.008, .22), (0, .222)], (0, .075, -.10), nd, "firered", "Z", 12),
    [S.box(.30, .005, .046, (0, y, zz), nd, "signwhite2", .0015, None, 1) for y, zz in ((.058, -.045), (.120, -.055))],
    [S.cyl(.0018, .062, (x, .089, -.05 + s * .014), nd, "steel", "Y", 5, 0) for x in (-.11, -.03, .03, .11) for s in (-1, 1)],
    S.box(.10, .004, .030, (0, .080, .105), nd, "signwhite2", .001, None, 1), S.box(.004, .042, .032, (0, .098, .106), nd, "signwhite2", .001, None, 1),
    [S.cyl(.013, .008, (s * .030, .013, -.055), nd, "blackpaint", "X", 12, 0) for s in (-1, 1)], [P.sweep([(s * .030, .013, -.055), (s * .012, .060, -.05)], .002, nd, "steel", 5) for s in (-1, 1)],
    S.box(.085, .008, .003, (0, .075, -.103), nd, "ash", 0, [("Z", 25)], 1), P.sweep([(0, .070, .100), (0, .002, .118)], .003, nd, "steel", 5)), (OX0 + .17, FO + .86, -10.08), [("Y", 65)])
# on the walls
with S.part(name="wall chart", longest=3):
    S.box(.74, .92, .003, (3.22, 1.72, OZ0 + .010), "", "chart", 0, None, 1, ("plane", 0, 2.85, 3.59, 1, 1.26, 2.18))
    for y in (1.26, 2.18):
        S.cyl(.011, .78, (3.22, y, OZ0 + .012), "", "deskwood", "X", 8, 0)
with S.part(name="wall calendar", longest=3):
    S.box(.003, .42, .29, (OX1 - .002, 1.70, -8.66), "", "calendar", 0, None, 1, ("plane", 2, -8.805, -8.515, 1, 1.49, 1.91))
with S.part(name="wall clock"):
    S.lathe([(0, 0), (.148, 0), (.152, .010), (.150, .036), (.136, .044), (.128, .034), (.128, .026), (0, .026)], (4.03, 2.31, OZ1), "", "deskwood", "Z", 28, rot=[("Y", 180)])
    S.box(.24, .24, .002, (4.03, 2.31, OZ1 - .027), "", "clockface", 0, None, 1, ("plane", 0, 4.15, 3.91, 1, 2.19, 2.43))
span(OX1 - .020, OX1, 1.66, 1.75, -8.48, -8.20, "officetrim", "coat rail")
with S.part(name="coat hooks"):
    for z in (-8.28, -8.41):
        P.sweep([(OX1 - .018, 1.715, z), (OX1 - .060, 1.700, z), (OX1 - .080, 1.720, z)], .0055, "", "brass", 6)


def helmet(nd):
    """a leather flying helmet with goggles, hung by its strap: zero = the hook"""
    P.surface(lambda u, v: (.092 * math.cos(2 * math.pi * u) * math.sin(math.pi * (.02 + .60 * v)) - .010, -.045 - .150 * v + .045 * math.cos(math.pi * .62 * v), .105 * math.sin(2 * math.pi * u) * math.sin(math.pi * (.02 + .60 * v))), 14, 6, .003, nd, "leather", lambda u, v: (u * .5, v * .3))
    P.sweep([(-.006, .0, 0), (-.004, -.012, .020), (-.004, -.030, .012), (-.006, -.020, -.012), (-.006, -.004, -.010)], .004, nd, "leather", 5)
    for s in (-1, 1):
        P.ring([(.020, 0), (.032, 0), (.032, .014), (.020, .014)], (-.098, -.090, s * .036), nd, "brass", "X", 14)
        S.cyl(.021, .003, (-.092, -.090, s * .036), nd, "glassware", "X", 12, 0)
        P.surface(lambda u, v, s=s: (-.030 + .055 * u, -.165 - .115 * v, s * (.092 - .02 * v + .006 * math.sin(5 * u))), 4, 4, .003, nd, "leather", lambda u, v: (u * .1, v * .2))


put("flying helmet", helmet, (OX1 - .076, 1.722, -8.41))
span(OX0, OX0 + .012, 1.24, 1.60, -9.36, -9.04, "cork", "notice board", bevel=.002)
with S.part(name="notice board"):
    for i, (z, y, w, h) in enumerate(((-9.27, 1.48, .13, .17), (-9.12, 1.45, .11, .15), (-9.20, 1.31, .16, .09))):
        S.box(.0024, h, w, (OX0 + .0135, y, z), "", "paper", 0, [("X", 4 - 4 * i)], 1)
put("office lamp", shade, (4.30, CE, -9.36), L=.16)


# ══ up on the loft, and the ladder to it ══
def crate2(nd, w=.62, h=.42, d=.46):
    S.box(w - .03, h - .02, d - .03, (0, h / 2, 0), nd, "pine", 0, None, 1, grain(0))
    for s in (-1, 1):
        for k in range(3):
            box(w, h / 3 - .012, .014, (0, h / 6 + k * h / 3, s * (d / 2 - .007)), nd, "pine", 0, ax=0)
        for q in (-1, 1):
            box(.055, h, .014, (q * (w / 2 - .035), h / 2, s * (d / 2 + .007)), nd, "pine", 0, ax=1)


put("loft crate 1", crate2, (3.22, LO, -8.55), [("Y", 5)])
put("loft crate 2", crate2, (4.10, LO, -8.72), [("Y", -9)], w=.50, h=.34, d=.40)
put("loft crate 3", crate2, (3.26, LO + .42, -8.57), [("Y", -7)], w=.44, h=.28, d=.34)
put("rolled canvas", lambda nd: (S.lathe([(0, -.95), (.06, -.95), (.115, -.935), (.120, -.40), (.112, 0), (.121, .45), (.115, .935), (.055, .95), (0, .95)], (0, .118, 0), nd, "cloth", "X", 16), [P.ring([(.112, -.010), (.124, -.010), (.124, .010), (.112, .010)], (x, .118, 0), nd, "rope", "X", 16) for x in (-.5, .5)]), (4.62, LO, -9.45), [("Y", 3)])
put("loft paint tin", tin, (4.86, LO, -8.42), [], r=.09, h=.20, mat="drumgrey")


def leaning(nd):
    for q in (-1, 1):
        beam((-.72, 0, q * .19), (.0, 3.20, q * .19), .070, .030, "ash", None, nd, up=(1, 0, 0))
    for k in range(10):
        t = (k + .8) / 10.6
        S.cyl(.014, .36, (-.72 + .72 * t, 3.20 * t, 0), nd, "ash", "Z", 8, 0)


put("loft ladder", leaning, (2.685, FL, -9.45))
