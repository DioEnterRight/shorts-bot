"""hangar, part 2: what stands and hangs in the hall. Runs inside hangar.py. The workshop at the back on the left, drums, propeller, ladders, buckets, the hoist on its beam, the lamps."""

# ══ the bench ══
BT, BX0, BX1, BZ0, BZ1 = FL + .86, -5.55, -2.35, -10.72, -10.04
for i, (a, b) in enumerate(((-10.72, -10.495), (-10.493, -10.268), (-10.266, -10.04))):
    span(BX0, BX1, BT - .052, BT, a, b, "benchtop", "bench top", longest=.8)
for x in (-5.46, -4.36, -2.44):
    for z in (-10.64, -10.13):
        span(x - .045, x + .045, FL, BT - .052, z - .045, z + .045, "timber", "bench legs")
    span(x - .02, x + .02, BT - .20, BT - .052, -10.595, -10.175, "timber", "bench legs", bevel=0)
    span(x - .02, x + .02, FL + .13, FL + .20, -10.595, -10.175, "timber", "bench legs", bevel=0)
span(BX0 + .04, BX1 - .04, BT - .20, BT - .052, -10.70, -10.685, "timber", "bench frame", bevel=0)
span(BX0 + .04, -4.36, BT - .20, BT - .052, -10.085, -10.060, "timber", "bench frame")
span(BX0 + .06, BX1 - .06, FL + .20, FL + .222, -10.66, -10.16, "pine", "bench shelf", longest=.9)
# three drawers between the middle and the right legs
DW, DY0, DY1 = (4.315 - 2.485) / 3, BT - .222, BT - .056
for i in range(4):
    x = -4.315 + i * DW
    span(x - .011, x + .011, DY0 - .02, BT - .052, -10.66, -10.09, "pine", "bench case", bevel=0)
span(-4.33, -2.47, DY0 - .034, DY0 - .016, -10.66, -10.09, "pine", "bench case", bevel=0)
span(-4.33, -2.47, DY0 - .034, BT - .052, -10.672, -10.66, "pine", "bench case", bevel=0)


def drawer(nd, w, h, d, face="benchtop"):
    """front at z = 0 looking to +z, zero = middle of the front's lower edge"""
    box(w, h, .022, (0, h / 2, -.011), nd, face, .003, ax=0)
    for q in (-1, 1):
        box(.012, h - .03, d - .02, (q * (w / 2 - .018), h / 2 - .008, -.02 - (d - .02) / 2), nd, "pine", 0, ax=2)
    box(w - .036, h - .03, .012, (0, h / 2 - .008, -d + .005), nd, "pine", 0, ax=0)
    box(w - .036, .008, d - .03, (0, .012, -.02 - (d - .03) / 2), nd, "pine", 0, ax=2)
    P.sweep(P.path([(-.055, h / 2, .0), (-.055, h / 2, .028), (.055, h / 2, .028), (.055, h / 2, .0)], .012, 3), .005, nd, "ironwork", 6)


def tin(nd, r=.042, h=.105, mat="tinred", lid="tinplate"):
    S.lathe([(0, 0), (r, 0), (r + .001, .003), (r, .005), (r, h - .008), (r + .001, h - .006), (r, h), (0, h)], (0, 0, 0), nd, mat, "Y", 12)
    S.lathe([(0, 0), (r - .006, 0), (r - .006, .004), (0, .004)], (0, h, 0), nd, lid, "Y", 12)


def jar(nd, r=.034, h=.095):
    S.lathe([(0, 0), (r, 0), (r, h - .02), (r - .005, h - .012), (0, h - .012)], (0, 0, 0), nd, "glassware", "Y", 14)
    S.lathe([(0, 0), (r - .001, 0), (r - .001, .016), (0, .016)], (0, h - .012, 0), nd, "tinplate", "Y", 14)
    S.lathe([(0, .003), (r - .006, .003), (r - .008, h * .42), (0, h * .50)], (0, 0, 0), nd, "steel", "Y", 9)


def spanner(nd, L=.22, w=.040):
    """an open-ended spanner, both ends open; zero = the middle, its length along y"""
    o = [(-.24 * w, -L / 2 + w * .9), (-.62 * w, -L / 2 + w * .45), (-.52 * w, -L / 2 - w * .12), (-.22 * w, -L / 2 - w * .10), (-.22 * w, -L / 2 + w * .30), (.22 * w, -L / 2 + w * .30), (.22 * w, -L / 2 - w * .10), (.52 * w, -L / 2 - w * .12), (.62 * w, -L / 2 + w * .45), (.24 * w, -L / 2 + w * .9)]
    S.plate([*o, *[(-x * .8, -y) for x, y in o]], [], .006, (0, 0, -.003), nd, "steel", 0, None, "box", 1)


def hammer(nd):
    """ball-peen hammer, head up; zero = under the head"""
    S.lathe([(0, 0), (.0125, .0), (.0135, .002), (.0135, .014), (.0100, .022), (.0125, .034), (.0125, .064), (.0085, .070), (.0115, .080), (.0095, .092), (0, .097)], (-.046, .017, 0), nd, "steel", "X", 12)
    S.lathe([(0, -.300), (.013, -.298), (.0160, -.280), (.0155, -.200), (.0100, -.060), (.0100, .034), (0, .036)], (0, 0, 0), nd, "ash", "Y", 10)


def driver(nd, w=.008, L=.15, mat="ash"):
    S.cyl(.0034, L, (0, -L / 2 + .012, 0), nd, "steel", "Y", 6, 0)
    S.box(w, .018, .0026, (0, -L + .010, 0), nd, "steel", 0, None, 1)
    S.lathe([(0, 0), (.0090, 0), (.0085, .016), (.0140, .045), (.0140, .088), (.0060, .104), (0, .105)], (0, .010, 0), nd, mat, "Y", 10)


def pliers(nd):
    for q in (-1, 1):
        P.sweep([(q * .012, -.150, -q * .003), (q * .024, -.090, -q * .003), (q * .010, -.010, -q * .003), (-q * .008, .014, -q * .003), (-q * .006, .054, 0)], [.0048, .0058, .0062, .0085, .0045], nd, "blacksteel", 6)
    S.cyl(.0085, .020, (0, .002, 0), nd, "steel", "Z", 10, 0)


def snips(nd):
    for q in (-1, 1):
        P.sweep([(q * .030, -.170, -q * .003), (q * .042, -.120, -q * .003), (q * .012, -.020, -q * .003), (0, .010, -q * .003)], [.0050, .0060, .0065, .0085], nd, "blacksteel", 6)
        S.plate([(-q * .016, .0), (q * .010, .0), (-q * .001, .100)] if q > 0 else [(-.010, .0), (.016, .0), (.001, .100)], [], .004, (0, 0, -.004 if q > 0 else 0), nd, "steel", 0, None, "box", 1)
    S.cyl(.0085, .016, (0, .006, 0), nd, "steel", "Z", 10, 0)


def hacksaw(nd):
    """hangs by its bow, blade to the right: zero = the bow's upper corner"""
    P.sweep(P.path([(.085, .150, 0), (0, .150, 0), (0, -.200, 0), (.085, -.200, 0)], .012, 3), .0055, nd, "blacksteel", 6)
    S.box(.013, .330, .0022, (.082, -.025, 0), nd, "steel", 0, None, 1)
    S.lathe([(0, 0), (.011, 0), (.015, .03), (.013, .08), (.015, .105), (0, .110)], (.085, -.315, 0), nd, "ash", "Y", 10)


def file_(nd, L=.25, w=.024):
    S.box(w, L, .006, (0, -L / 2, 0), nd, "blacksteel", 0, None, 1)
    S.lathe([(0, 0), (.0095, 0), (.0085, .012), (.0150, .050), (.0125, .100), (0, .108)], (0, -.004, 0), nd, "ash", "Y", 10)


def brace(nd):
    P.sweep(P.path([(0, .150, 0), (0, .080, 0), (.062, .070, 0), (.062, -.040, 0), (0, -.050, 0), (0, -.130, 0)], .012, 3), .0062, nd, "steel", 6)
    S.lathe([(0, 0), (.030, .006), (.034, .016), (.024, .028), (0, .032)], (0, .148, 0), nd, "ash", "Y", 12)
    S.lathe([(.0065, 0), (.0140, .016), (.0160, .045), (.0140, .074), (.0065, .090)], (.062, -.030, 0), nd, "ash", "Y", 10)
    S.lathe([(0, 0), (.010, 0), (.0135, .012), (.0135, .048), (0, .055)], (0, -.170, 0), nd, "blacksteel", "Y", 10)


def oiler(nd):
    S.lathe([(0, 0), (.044, 0), (.047, .003), (.047, .014), (.030, .044), (.0110, .060), (.0110, .074), (0, .076)], (0, 0, 0), nd, "tinplate", "Y", 18)
    P.sweep([(0, .074, 0), (.010, .115, 0), (.030, .160, 0), (.058, .200, 0)], [.0062, .0050, .0036, .0020], nd, "tinplate", 6)


def rags(nd):
    P.surface(lambda u, v: ((u - .5) * .22 + .012 * math.sin(9 * v), .004 + .034 * (math.sin(math.pi * u) * math.sin(math.pi * v)) ** .5 * (1 + .35 * math.sin(11 * u + 5 * v) * math.cos(8 * v)), (.5 - v) * .17 + .014 * math.sin(8 * u)), 10, 8, .0030, nd, "rag", lambda u, v: (u * .2, v * .2))


for i, (a, name) in enumerate((("bench drawer 1", "left"), ("bench drawer 2", "middle"), ("bench drawer 3", "right"))):
    x = -4.315 + (i + .5) * DW
    nd = put(a, drawer, (x, DY0, -10.066), w=DW - .030, h=DY1 - DY0, d=.52)
    y = DY0 + .017
    if i == 0:
        for k in range(5):
            put(f"loose spanner {k + 1}", spanner, (x - .20 + k * .085, y + .003, -10.24), [("X", -90), ("Z", 4 * k - 8)], a, L=.17 + k * .022, w=.030 + k * .004)
        put("die box", lambda n: (box(.24, .045, .10, (0, .0225, 0), n, "pine", .003, ax=0), box(.10, .001, .05, (0, .0455, 0), n, "paper", 0)), (x + .02, y, -10.46), [], a)
    elif i == 1:
        for k, (r_, h_) in enumerate(((.040, .060), (.034, .075), (.040, .055), (.030, .070))):
            put(f"bolt tin {k + 1}", tin, (x - .19 + k * .125, y, -10.20 - .05 * (k % 2)), [], a, r=r_, h=h_, mat=["tinred", "tingreen", "tinplate", "tinred"][k])
        put("cotton waste", rags, (x - .06, y, -10.40), [], a)
        put("emery sheets", lambda n: [S.box(.20, .002, .15, (.003 * j, .001 + .0021 * j, .002 * (-1) ** j), n, "emery", 0, [("Y", 3 * j)], 1) for j in range(4)], (x + .15, y, -10.40), [], a)
    else:
        for k in range(4):
            put(f"loose file {k + 1}", file_, (x - .17 + k * .075, y + .015, -10.17), [("X", 90), ("Z", 0)], a, L=.20 + .02 * k)
        put("twist drills", lambda n: (box(.13, .030, .20, (0, .015, 0), n, "ash", .003, ax=2), [S.cyl(.002 + .0007 * j, .045, (-.045 + j * .018, .050, 0), n, "steel", "Y", 6, 0) for j in range(6)]), (x + .18, y, -10.30), [], a)

# ── the vice at the bench's left end: the front jaw runs out on its slide ──
VX, VZ = -5.06, -10.13
with S.part(name="vice body", longest=.3):
    S.box(.16, .022, .18, (VX, BT + .011, VZ - .03), "", "viceiron", .004, None, 1)
    S.lathe([(0, 0), (.062, 0), (.056, .030), (.048, .050), (0, .050)], (VX, BT + .020, VZ - .03), "", "viceiron", "Y", 18)
    S.box(.094, .070, .170, (VX, BT + .100, VZ - .03), "", "viceiron", .008, None, 1)
    S.box(.140, .072, .044, (VX, BT + .166, VZ + .012), "", "viceiron", .006, None, 1)
    S.box(.140, .026, .006, (VX, BT + .188, VZ + .036), "", "steel", .001, None, 1)
VJ = S.node("vice jaw", (VX, BT + .14, VZ + .075), alone=True)
S.box(.140, .072, .044, (VX, BT + .166, VZ + .064), VJ, "viceiron", .006, None, 1)
S.box(.140, .026, .006, (VX, BT + .188, VZ + .040), VJ, "steel", .001, None, 1)
S.box(.070, .070, .050, (VX, BT + .100, VZ + .088), VJ, "viceiron", .006, None, 1)
S.box(.052, .044, .190, (VX, BT + .100, VZ - .010), VJ, "steel", 0, None, 1)
VH = S.node("vice handle", (VX, BT + .100, VZ + .150), parent=VJ, alone=True)
S.cyl(.0125, .060, (VX, BT + .100, VZ + .140), VH, "steel", "Z", 12, 0)
S.cyl(.0185, .026, (VX, BT + .100, VZ + .160), VH, "steel", "Z", 14, .002)
S.cyl(.0062, .200, (VX, BT + .100, VZ + .160), VH, "steel", "X", 8, 0)
for q in (-1, 1):
    S.lathe([(0, 0), (.0100, .004), (.0110, .012), (.0060, .020), (0, .021)], (VX + q * .098 - (.0105), BT + .100, VZ + .160), VH, "steel", "X", 10)

# ── the hand grinder at its right end ──
GX, GZ = -2.60, -10.22
with S.part(name="grinder frame", longest=.3):
    S.box(.090, .014, .150, (GX, BT + .007, GZ), "", "viceiron", .003, None, 1)
    S.box(.030, .130, .060, (GX, BT + .075, GZ), "", "viceiron", .004, None, 1)
    S.cyl(.052, .044, (GX, BT + .150, GZ), "", "viceiron", "X", 20, .005)
    S.box(.060, .008, .050, (GX - .062, BT + .110, GZ + .100), "", "steel", .001, None, 1)
    S.box(.014, .060, .016, (GX - .026, BT + .086, GZ + .055), "", "viceiron", 0, None, 1)
GC = S.node("grinder crank", (GX + .052, BT + .150, GZ), alone=True)
S.cyl(.010, .040, (GX + .038, BT + .150, GZ), GC, "steel", "X", 10, 0)
S.box(.010, .150, .020, (GX + .056, BT + .150 + .062, GZ), GC, "viceiron", .003, None, 1)
S.lathe([(0, 0), (.009, .002), (.0130, .030), (.0110, .070), (0, .076)], (GX + .060, BT + .150 + .125, GZ), GC, "ash", "X", 10)
GW = S.node("grinder wheel", (GX - .062, BT + .150, GZ), alone=True)
P.ring([(.008, -.012), (.072, -.012), (.075, -.009), (.075, .009), (.072, .012), (.008, .012)], (GX - .062, BT + .150, GZ), GW, "stone", "X", 28)
S.cyl(.008, .070, (GX - .050, BT + .150, GZ), GW, "steel", "X", 8, 0)
S.cyl(.018, .008, (GX - .080, BT + .150, GZ), GW, "steel", "X", 6, 0)
S.box(.004, .016, .010, (GX - .0745, BT + .150 + .050, GZ), GW, "paper", 0, None, 1)

# ── on the bench ──
put("oil can", oiler, (-3.05, BT, -10.44), [("Y", 210)])
put("bench rag", rags, (-3.70, BT, -10.22), [("Y", 24)])
put("bench hammer", hammer, (-4.25, BT + .0135, -10.30), [("Y", 70), ("X", -90)])
put("bench spanner", spanner, (-4.55, BT + .003, -10.36), [("Y", 32), ("X", -90)], L=.26, w=.046)
for i, (x, z) in enumerate(((-5.36, -10.58), (-5.25, -10.62), (-3.32, -10.60))):
    put(f"jar of screws {i + 1}", jar, (x, BT, z))


def cylinder(nd):
    """an air-cooled engine cylinder off its engine, on the bench for new rings: standing on its foot"""
    S.lathe([(0, 0), (.070, 0), (.070, .010), (.052, .012), (.052, .030), (0, .030)], (0, 0, 0), nd, "steel", "Y", 18)
    prof = [(0, .030)]
    for k in range(9):
        y = .034 + k * .015
        prof += [(.056, y), (.078, y + .001), (.078, y + .004), (.056, y + .005)]
    S.lathe([*prof, (.056, .172), (0, .172)], (0, 0, 0), nd, "blacksteel", "Y", 14)
    S.lathe([(0, 0), (.050, 0), (.060, .020), (.055, .055), (.020, .068), (0, .068)], (0, .172, 0), nd, "alu", "Y", 18)
    for q in (-1, 1):
        S.cyl(.012, .050, (q * .035, .245, 0), nd, "steel", "Y", 8, 0)


put("engine cylinder", cylinder, (-4.02, BT, -10.50))
put("piston", lambda n: (S.lathe([(0, 0), (.043, 0), (.045, .004), (.045, .066), (.043, .070), (.043, .074), (.045, .076), (.045, .090), (0, .092)], (0, 0, 0), n, "alu", "Y", 18), P.sweep([(0, .015, -.02), (0, .015, -.16)], .009, n, "steel", 8), P.ring([(.012, -.010), (.022, -.010), (.022, .010), (.012, .010)], (0, .015, -.175), n, "steel", "Y", 14)), (-3.52, BT + .009, -10.34), [("Y", 60)])

# ── the tool board, a shelf of tins over it ──
TZ, TX0, TX1, TY0, TY1 = -10.700, -4.36, -2.66, 1.14, 2.14
for x in (-4.33, -3.50, -2.75):
    span(x - .02, x + .02, TY0 + .02, TY1 + .24, -10.930, TZ - .020, "pine", "board battens", bevel=0)
for i in range(6):
    h = (TY1 - TY0) / 6
    span(TX0, TX1, TY0 + i * h + .001, TY0 + (i + 1) * h - .001, TZ - .020, TZ, "board", "tool board", longest=.9)


def nail(x, y, L=.036, r=.0032):
    with S.part(name="board nails"):
        S.cyl(r, L + .006, (x, y, TZ + L / 2 - .003), "", "ironwork", "Z", 6, 0)


for i, L in enumerate((.30, .27, .24, .21, .18, .16)):
    x = -4.26 + i * .072
    put(f"board spanner {i + 1}", spanner, (x, 2.03 - L / 2, TZ + .010), [], L=L, w=.052 - i * .005)
    nail(x, 2.03 - .30 * (.052 - i * .005) - .0032)                     # it hangs in the open jaw
for i, L in enumerate((.20, .17, .15, .12)):
    x = -3.74 + i * .060
    put(f"screwdriver {i + 1}", driver, (x, 1.86, TZ + .030), [], w=.010 - i * .0015, L=L)
with S.part(name="driver rack"):
    for dz in (.014, .046):
        span(-3.79, -3.51, 1.846, 1.868, TZ + dz - .008, TZ + dz + .008, "pine", "driver rack", bevel=0)
    for i in range(5):
        span(-3.775 + i * .060, -3.765 + i * .060, 1.846, 1.868, TZ + .02, TZ + .042, "pine", "driver rack", bevel=0)
put("ball hammer", hammer, (-3.38, 2.03, TZ + .024))
for q in (-1, 1):
    nail(-3.38 + q * .017, 2.027, .044)
put("pliers", pliers, (-3.21, 2.01, TZ + .014))
nail(-3.21, 1.990)
put("tin snips", snips, (-3.06, 1.99, TZ + .014))
nail(-3.06, 1.965)
put("hacksaw", hacksaw, (-2.93, 1.93, TZ + .016))
nail(-2.90, 2.071, .034, .003)
put("carpenter's brace", brace, (-3.32, 1.47, TZ + .040))
nail(-3.303, 1.533, .050), nail(-3.279, 1.533 - .012, .050)
for i, L in enumerate((.28, .24, .20)):
    put(f"board file {i + 1}", file_, (-3.10 + i * .070, 1.60, TZ + .022), [], L=L, w=.026 - .003 * i)
with S.part(name="file rack"):
    span(-3.16, -2.90, 1.572, 1.592, TZ, TZ + .010, "pine", "file rack", bevel=0), span(-3.16, -2.90, 1.572, 1.592, TZ + .034, TZ + .044, "pine", "file rack", bevel=0)
    for i in range(4):
        span(-3.150 + i * .070 - .006, -3.150 + i * .070 + .006, 1.572, 1.592, TZ + .01, TZ + .034, "pine", "file rack", bevel=0)


def cord_coil(nd, r=.09, n=3, t=.005, mat="rope", seg=5):
    for k in range(n):
        P.sweep([((r + .006 * k) * math.sin(a), -r - .004 * k + (r + .006 * k) * math.cos(a) * 1.15, .006 + k * .009) for a in (j * math.pi / 8 for j in range(16))], t, nd, mat, seg, closed=True)


put("coil of wire", cord_coil, (-4.10, 1.60, TZ), [], r=.080, n=3, t=.0042, mat="steel")
nail(-4.10, 1.598, .05)
put("rubber hose", cord_coil, (-3.80, 1.62, TZ), [], r=.095, n=3, t=.0065, mat="rubber")
nail(-3.80, 1.618, .055)
span(TX0, TX1, 2.300, 2.322, -10.90, -10.66, "pine", "tin shelf", longest=.9)
for x in (-4.30, -2.75):
    span(x - .012, x + .012, 2.20, 2.300, TZ - .02, -10.68 + .01, "pine", "tin shelf", bevel=0)
for i, (x, r_, h_, m_) in enumerate(((-4.22, .055, .13, "tinred"), (-4.05, .042, .10, "tingreen"), (-3.91, .050, .16, "tinplate"), (-3.72, .062, .15, "tingreen"), (-3.55, .040, .09, "tinred"), (-3.12, .060, .14, "tinred"), (-2.95, .045, .11, "tinplate"), (-2.79, .052, .12, "tingreen"))):
    put(f"tin {i + 1}", tin, (x, 2.322, -10.77), [("Y", 40 * i)], r=r_, h=h_, mat=m_)
put("parts box", lambda n: (box(.24, .13, .16, (0, .065, 0), n, "pine", .003, ax=0), box(.12, .06, .001, (0, .07, .0805), n, "paper", 0)), (-3.33, 2.322, -10.77))
# under the bench
put("parts crate", lambda n: [box(.50, .070, .012, (0, y, z), n, "pine", .002, ax=0) for y in (.05, .13, .21) for z in (-.16, .16)] + [box(.012, .070, .308, (x, y, 0), n, "pine", .002, ax=2) for y in (.05, .13, .21) for x in (-.244, .244)] + [box(.49, .012, .32, (0, .008, 0), n, "pine", 0, ax=0)] + [S.lathe([(.02, 0), (.05, 0), (.05, .05), (.02, .05)], (-.15 + .1 * k, .015 + .05 * (k % 2), .03 * (-1) ** k), n, "blacksteel", "Y", 10) for k in range(4)], (-3.80, FL + .222, -10.42))
def battery_box(n):   # the case of the starter battery: painted wood, two iron bands, a hasp, a printed label, a rope to carry it by (black paint read as a hole under the bench)
    box(.30, .20, .18, (0, .10, 0), n, "tingreen", .006, ax=0)
    box(.314, .022, .194, (0, .211, 0), n, "tingreen", .005, ax=0)
    for x in (-.115, .115):
        S.box(.020, .196, .188, (x, .100, 0), n, "steel", .0015, None, 1)
        S.box(.020, .026, .202, (x, .212, 0), n, "steel", .0015, None, 1)
    S.box(.034, .050, .008, (0, .186, .097), n, "steel", .002, None, 1)
    S.box(.110, .060, .002, (0, .092, .0915), n, "paper", 0, None, 1)
    P.sweep(P.path([(-.10, .218, 0), (-.10, .25, 0), (.10, .25, 0), (.10, .218, 0)], .015, 3), .008, n, "rope", 6)


put("battery box", battery_box, (-3.10, FL + .222, -10.42), [("Y", 6)])


# ══ the drums ══
def drum(nd, mat="drumgrey"):
    r = .285
    S.lathe([(0, .018), (r - .012, .018), (r - .012, 0), (r, 0), (r - .004, .016), (r - .004, .275), (r + .008, .290), (r - .004, .305), (r - .004, .575), (r + .008, .590), (r - .004, .605), (r - .004, .864), (r, .880), (r - .012, .880), (r - .012, .862), (0, .862)], (0, 0, 0), nd, mat, "Y", 20)
    for x, rr in ((.20, .034), (-.20, .020)):
        S.cyl(rr, .014, (x, .868, 0), nd, "ironwork", "Y", 8, .002)


put("oil drum 1", drum, (-1.98, FL, -10.36), [("Y", 30)])
put("oil drum 2", drum, (-1.36, FL, -10.34), [("Y", 140)], mat="drumgreen")
CX, CZ, CY = -.40, -10.62, FL + .40 + .285
with S.part(name="drum cradle", longest=1):
    for z in (CZ + .18, CZ + .70):
        S.plate([(-.30, FL + .36), (.30, FL + .36), *[(.292 * math.sin(math.radians(a)), CY - .292 * math.cos(math.radians(a))) for a in (50, 25, 0, -25, -50)], (-.30, FL + .49)][:-1] + [(-.30, FL + .50)], [], .05, (CX, 0, z - .025), "", "timber", 0, None, grain(0), 1)
        for q in (-1, 1):
            beam((CX + q * .36, FL, z), (CX + q * .24, FL + .37, z), .07, .05, "timber", "drum cradle", up=(1, 0, 0))
    for q in (-1, 1):
        span(CX + q * .315 - .02, CX + q * .315 + .02, FL + .12, FL + .18, CZ + .10, CZ + .78, "timber", "drum cradle", bevel=0)
put("oil drum 3", drum, (CX, CY, CZ), [("X", 90), ("Y", 90)], mat="drumred")
with S.part(name="drum cock"):
    TPX, TPY, TPZ = CX, CY - .20, CZ + .880
    S.cyl(.016, .070, (TPX, TPY, TPZ + .020), "", "brass", "Z", 12, .001)
    S.cyl(.021, .046, (TPX, TPY, TPZ + .050), "", "brass", "Y", 12, .002)
    P.sweep([(TPX, TPY, TPZ + .06), (TPX, TPY - .004, TPZ + .095), (TPX, TPY - .030, TPZ + .112), (TPX, TPY - .055, TPZ + .112)], .011, "", "brass", 10)
TP = S.node("drum tap", (TPX, TPY + .030, TPZ + .050), alone=True)
S.cyl(.010, .024, (TPX, TPY + .030, TPZ + .050), TP, "brass", "Y", 8, 0)
S.box(.095, .008, .016, (TPX, TPY + .044, TPZ + .050), TP, "brass", .003, None, 1)


def bucket(nd, mat="firered", handle=1):
    """a bucket hanging by its bail: zero = the point the bail hangs from; or standing (handle = 0): zero = its foot"""
    y0 = -.44 if handle else 0
    P.ring([(0, 0), (.095, 0), (.140, .255), (.145, .258), (.145, .264), (.137, .264), (.092, .006), (0, .006)], (0, y0, 0), nd, mat, "Y", 20)
    k = 1 if handle else -.18
    P.sweep([(.146, y0 + .240, 0), (.130, y0 + .24 + .10 * k, .10 * (1 - handle)), (.055, y0 + .24 + .185 * k, .13 * (1 - handle)), (0, y0 + .24 + .200 * k, .14 * (1 - handle)), (-.055, y0 + .24 + .185 * k, .13 * (1 - handle)), (-.130, y0 + .24 + .10 * k, .10 * (1 - handle)), (-.146, y0 + .240, 0)], .0035, nd, "ironwork", 5)


put("drip bucket", bucket, (TPX, FL, TPZ + .125), [("Y", 20)], mat="tinplate", handle=0)

# ── the board that forbids smoking ──
span(-2.16, -1.12, 1.86, 2.20, -10.776, -10.758, "signwhite", "warning board", uv=("plane", 0, -2.16, -1.12, 1, 1.86, 2.20))


# ══ the back wall between the drums and the office ══
def propeller(nd):
    """a two-bladed wooden propeller, 2.05 m; lies along x, the boss in the middle, its axis along z"""
    n = 13
    for q in (-1, 1):
        def f(u, v, q=q):
            a, s = 2 * math.pi * u, v
            r = .045 + .980 * s
            ch = (.052 + .026 * math.sin(math.pi * min(1, s * 1.25)) ** 1.2) * (1 if s < .9 else math.sqrt(max(.02, 1 - ((s - .9) / .1) ** 2)))
            th = .040 * (1 - s) ** 1.3 + .008
            tw = math.radians(66 * (1 - s) ** 1.4 + 14)
            y, z = ch * math.cos(a), th * math.sin(a)
            return (q * r, q * (y * math.cos(tw) - z * math.sin(tw)), y * math.sin(tw) + z * math.cos(tw))
        P.surface(f, 10, 10, .004, nd, "propwood", lambda u, v: (u * .16, v))
        S.box(.012, .028, .024, (q * 1.018, 0, .0), nd, "brass", .004, [("X", 14)], 1)
    P.ring([(.028, -.062), (.078, -.062), (.082, -.054), (.082, .054), (.078, .062), (.028, .062)], (0, 0, 0), nd, "propwood", "Z", 24)
    P.ring([(.030, 0), (.066, 0), (.066, .006), (.030, .006)], (0, 0, .062), nd, "steel", "Z", 20)
    for k in range(6):
        a = k * math.pi / 3
        S.cyl(.006, .008, (.050 * math.cos(a), .050 * math.sin(a), .071), nd, "steel", "Z", 6, 0)


put("spare propeller", propeller, (1.42, 2.12, -10.655), [("Z", 2)])
with S.part(name="propeller pegs"):
    span(.40, 2.50, 1.93, 2.00, -10.758, -10.732, "pine", "propeller pegs")
    for x in (.62, 1.70, 2.22):
        S.cyl(.014, .17, (x, 2.0 - .004 if x != 1.70 else 1.98, -10.66), "", "ash", "Z", 8, 0)


def tyre(nd):
    """a wheel off its axle, 0.60 m, lying against the wall: its axis along z, zero = the hub"""
    P.sweep([(.245 * math.cos(a), .245 * math.sin(a), 0) for a in (i * math.pi / 14 for i in range(28))], .055, nd, "rubber", 8, closed=True)
    P.ring([(.030, -.030), (.188, -.012), (.198, -.024), (.206, -.024), (.206, .024), (.198, .024), (.188, .012), (.030, .030)], (0, 0, 0), nd, "alu", "Z", 20)
    P.ring([(.014, -.048), (.032, -.048), (.032, .048), (.014, .048)], (0, 0, 0), nd, "steel", "Z", 14)


put("spare landing tyre", tyre, (.86, FL + .298, -10.56), [("X", -15)])


def chest(nd):
    """a mechanic's wooden tool box, its tray in sight"""
    for z in (-.12, .12):
        box(.56, .20, .014, (0, .10, z), nd, "firewood", .002, ax=0)
    for q in (-1, 1):
        S.plate([(-.127, 0), (.127, 0), (.127, .20), (.035, .33), (-.035, .33), (-.127, .20)], [], .016, (q * .280 - .008, 0, 0), nd, "firewood", .002, [("Y", 90)], grain(1), 1)
    box(.55, .012, .23, (0, .010, 0), nd, "firewood", 0, ax=0)
    S.cyl(.014, .57, (0, .300, 0), nd, "ash", "X", 10, 0)
    for k in range(4):
        S.cyl(.008 + .002 * (k % 2), .42, (.02 * k - .04, .172 - .01 * (k % 2), -.075 + .045 * k), nd, "steel" if k % 2 else "blacksteel", "X", 7, 0)
        S.cyl(.015, .11, (.16 - .10 * k, .185, -.07 + .045 * k), nd, "ash", "X", 8, 0)
    box(.53, .010, .22, (0, .150, 0), nd, "firewood", 0, ax=0)


put("tool box", chest, (1.62, FL, -10.45), [("Y", -8)])


def jack(nd):
    """a bottle screw jack"""
    S.lathe([(0, 0), (.080, 0), (.084, .008), (.080, .020), (.050, .070), (.040, .200), (.046, .206), (.046, .225), (0, .225)], (0, 0, 0), nd, "viceiron", "Y", 18)
    S.cyl(.021, .085, (0, .265, 0), nd, "steel", "Y", 12, 0)
    S.lathe([(0, 0), (.036, 0), (.040, .012), (.036, .026), (0, .026)], (0, .300, 0), nd, "viceiron", "Y", 14)
    S.cyl(.008, .34, (.05, .252, 0), nd, "steel", "X", 8, 0)


put("screw jack", jack, (2.20, FL, -10.42), [("Y", 40)])

# ══ along the left wall ══
LXF = -5.862                                   # the posts' face
span(LXF, LXF + .022, 1.50, 1.62, -3.42, -2.06, "pine", "bucket board", longest=.9)
for i, z in enumerate((-2.30, -2.74, -3.18)):
    put(f"fire bucket {i + 1}", bucket, (LXF + .185, 1.560, z), [("Y", 90)])
    with S.part(name="bucket hooks"):
        P.sweep([(LXF + .015, 1.575, z), (LXF + .13, 1.570, z), (LXF + .172, 1.553, z), (LXF + .200, 1.560, z), (LXF + .206, 1.585, z)], .006, "", "ironwork", 6)
span(LXF, LXF + .016, 1.72, 1.96, -3.10, -2.38, "signred", "fire board", uv=("plane", 2, -2.38, -3.10, 1, 1.72, 1.96))


def ladder(nd, L=4.6, w=.36, n=15):
    """rails along x, rungs along y; zero = the middle"""
    for q in (-1, 1):
        box(L, .070, .032, (0, q * w / 2, 0), nd, "ash", .004, ax=0)
    for k in range(n):
        S.cyl(.014, w - .030, (-L / 2 + .16 + k * (L - .32) / (n - 1), 0, 0), nd, "ash", "Y", 6, 0)


put("long ladder", ladder, (LXF + .125, .80, -4.25), [("Y", 90)])
with S.part(name="ladder hooks"):
    for z in (-2.74, -5.49):
        for y in (.80 + .18 - .035,):
            P.sweep([(LXF - .01, y - .020, z), (LXF + .06, y - .008, z), (LXF + .15, y - .008, z), (LXF + .165, y + .035, z)], .008, "", "ironwork", 6)


def steps(nd):
    """a pair of steps, standing open; its back to -z"""
    H, a = 1.62, math.radians(17)
    for q in (-1, 1):
        beam((q * .24, 0, .30), (q * .17, H, -.02), .075, .024, "ash", None, nd, up=(0, 0, 1))
        beam((q * .22, 0, -.52), (q * .165, H - .06, -.06), .045, .022, "ash", None, nd, up=(0, 0, 1))
    for k in range(6):
        t = (k + 1) / 6.6
        box(2 * (.24 - .07 * t) - .01, .022, .115, (0, H * t, .30 - .32 * t), nd, "ash", .002, ax=0)
    box(.40, .024, .17, (0, H + .010, -.03), nd, "ash", .003, ax=0)
    box(.42, .040, .018, (0, .40, -.40), nd, "ash", 0, ax=0)
    P.sweep([(.21, .58, .19), (.20, .50, -.10), (.20, .56, -.36)], .004, nd, "rope", 5)


put("step ladder", steps, (-5.22, FL, -7.62), [("Y", 96)])


def chock(nd):
    """a pair of wheel chocks joined by a rope"""
    for q in (-1, 1):
        S.plate([(-.13, 0), (.13, 0), (.13, .040), (-.05, .150), (-.13, .150)], [], .20, (q * .30 - .10, 0, 0), nd, "chockyellow", .006, [("Y", 90)], grain(0), 1)
    P.sweep([(-.20, .09, .05), (-.10, .035, .11), (.02, .012, .10), (.12, .030, .13), (.20, .09, .05)], .009, nd, "rope", 6)


put("wheel chocks 1", chock, (-5.18, FL, -1.02), [("Y", 82)])
put("wheel chocks 2", chock, (5.22, FL, -.95), [("Y", 98)])


def fuelcan(nd, mat="tinred"):
    box(.23, .32, .16, (0, .16, 0), nd, mat, .010)
    for q in (-1, 1):
        box(.16, .22, .004, (0, .16, q * .081), nd, mat, .0015)
    S.cyl(.026, .040, (.070, .335, 0), nd, "brass", "Y", 14, .003)
    P.sweep(P.path([(-.08, .318, 0), (-.08, .365, 0), (.02, .365, 0), (.02, .318, 0)], .016, 3), .007, nd, mat, 6)


put("fuel can 1", fuelcan, (-5.45, FL, -8.62), [("Y", 80)])
put("fuel can 2", fuelcan, (-5.43, FL, -8.92), [("Y", 98)], mat="tingreen")


def funnel(nd):
    P.ring([(.010, 0), (.013, .0), (.016, .10), (.120, .200), (.124, .235), (.121, .235), (.116, .202), (.012, .104)], (0, 0, 0), nd, "tinplate", "Y", 18)


# ══ along the right wall ══
RXF = 5.862


def broom(nd):
    """a yard broom hung head up: zero = the nail between the head and the staff"""
    S.cyl(.0125, 1.34, (0, -.66, 0), nd, "ash", "Y", 8, 0)
    box(.36, .045, .060, (0, .022, 0), nd, "ash", .004, ax=0)
    for i in range(12):
        S.box(.024, .085, .046, (-.165 + i * .030, .084, 0), nd, "bristle", 0, [("Z", -(i - 5.5) * 1.4)], 1)


span(RXF - .022, RXF, 1.54, 1.62, -3.44, -2.06, "pine", "hook board", longest=.9)
put("yard broom", broom, (RXF - .058, 1.56, -2.24), [("Y", 90)])
with S.part(name="hook nails"):
    for z in (-2.205, -2.275):
        S.cyl(.004, .085, (RXF - .055, 1.5555, z), "", "ironwork", "X", 6, 0)
    S.cyl(.010, .14, (RXF - .085, 1.575, -3.20), "", "ash", "X", 8, 0)
put("hauling rope", cord_coil, (RXF - .036, 1.582, -3.20), [("Y", -90)], r=.17, n=3, t=.012, seg=6)


def extinguisher(nd):
    """a brass soda-acid extinguisher on its bracket: zero = the middle of its foot"""
    S.lathe([(0, 0), (.080, 0), (.086, .006), (.086, .400), (.074, .440), (.034, .470), (.034, .500), (.044, .504), (.044, .528), (0, .532)], (0, 0, 0), nd, "brass", "Y", 24)
    P.sweep([(.030, .455, .0), (.115, .440, .02), (.118, .28, .02), (.108, .12, .02), (.100, .07, .02)], .009, nd, "rubber", 7)
    S.box(.085, .12, .002, (0, .24, .087), nd, "paper", 0, None, 1)


span(RXF - .024, RXF, .98, 1.50, -2.80, -2.68, "firered", "extinguisher board")
put("fire extinguisher", extinguisher, (RXF - .114, 1.01, -2.74), [("Y", -90)])
with S.part(name="extinguisher board"):
    S.box(.18, .010, .12, (RXF - .112, 1.005, -2.74), "", "ironwork", .002, None, 1)
    P.ring([(.087, -.012), (.091, -.012), (.091, .012), (.087, .012)], (RXF - .114, 1.32, -2.74), "", "ironwork", "Y", 20)


def trestle(nd, L=.80):
    box(L, .090, .070, (0, .62, 0), nd, "timber", .004, ax=0)
    for q in (-1, 1):
        for s in (-1, 1):
            beam((q * (L / 2 - .02), 0, s * .24), (q * (L / 2 - .12), .60, s * .040), .070, .030, "pine", None, nd, up=(1, 0, 0))
        box(.022, .07, .30, (q * (L / 2 - .075), .28, 0), nd, "pine", 0, ax=2)


for i, z in enumerate((-4.72, -6.30)):
    put(f"sawhorse {i + 1}", trestle, (5.30, FL, z), [("Y", 2)], L=.62)


def wing(nd):
    """a small tail plane under repair: bare ribs on two spars, half of it covered with cloth again; lies flat, length along x"""
    for z, h in ((-.20, .046), (.16, .036)):
        box(1.94, h, .020, (0, .030, z), nd, "pine", .002, ax=0)
    for k in range(9):
        x = -.95 + k * .2375
        S.plate([(-.34, .024), (-.30, .010), (0, .004), (.36, .024), (.36, .034), (0, .062), (-.24, .062), (-.33, .042)], [], .010, (x, 0, 0), nd, "pine", 0, [("Y", -90)], grain(0), 1)
    box(1.93, .016, .016, (0, .029, .362), nd, "pine", 0, ax=0)
    P.sweep([(-.96, .031, -.335), (.96, .031, -.335)], .014, nd, "pine", 6)
    P.surface(lambda u, v: (-.965 + .92 * v, .0325 + .0335 * math.sin(2 * math.pi * u) * (1 - .35 * math.cos(2 * math.pi * u)), -.005 + .365 * -math.cos(2 * math.pi * u)), 16, 3, .0024, nd, "cloth", lambda u, v: (u * .8, v * .9))


put("tail plane on the trestles", wing, (5.30, FL + .665, -5.51), [("Y", 90)])
put("dope tin", tin, (5.36, FL, -5.30), [], r=.085, h=.19, mat="tingreen")
put("tin funnel", funnel, (5.36, FL + .194, -5.30))
put("work stool", lambda nd: (S.lathe([(0, .600), (.150, .600), (.160, .608), (.160, .625), (.150, .634), (0, .632)], (0, 0, 0), nd, "ash", "Y", 20), [P.sweep([(.090 * c, .605, .090 * d), (.170 * c, .002, .170 * d)], [.016, .013], nd, "ash", 7) for a in range(4) for c, d in [(math.cos(math.radians(45 + 90 * a)), math.sin(math.radians(45 + 90 * a)))]], [box(.24, .018, .018, (0, .25, 0), nd, "ash", 0, [("Y", 45 + 90 * a)]) for a in range(2)]), (-3.30, FL, -9.42), [("Y", 12)])

# ══ the hoist: a chain block on a trolley, under the middle truss ══
HZ, HB = ZT[1], 3.625                          # the beam's line, its lower face
HX = 3.60
for y, h, w in ((HB + .005, .010, .100), (HB + .075, .130, .008), (HB + .145, .010, .100)):
    span(-HX, HX, y - h / 2, y + h / 2, HZ - w / 2, HZ + w / 2, "hoistbeam", "hoist beam", bevel=0 if w < .05 else .002, longest=1.9)
for x in (-3.0, -1.0, 1.0, 3.0):
    with S.part(name="hoist beam hangers", longest=1):
        S.box(.11, .028, .15, (x, 3.788, HZ), "", "timber", .003, None, 1)
        for q in (-1, 1):
            S.box(.050, .262, .008, (x, 3.894, HZ + q * .081), "", "ironwork", 0, None, 1)
            S.box(.050, .010, .040, (x, 3.768, HZ + q * .064), "", "ironwork", 0, None, 1)
            for y in (3.86, 3.95):
                S.cyl(.014, .010, (x, y, HZ + q * .090), "", "boltiron", "Z", 6, 0)
for q in (-1, 1):
    with S.part(name="hoist stops"):
        S.box(.050, .060, .100, (q * (HX - .05), HB + .040, HZ), "", "ironwork", .002, None, 1)
T0 = -2.20                                     # where the trolley stands
TR = S.node("hoist trolley", (T0, HB - .02, HZ), alone=True)
with S.part(name="trolley", longest=1):
    for q in (-1, 1):
        S.plate([(-.115, .100), (-.115, .020), (-.040, -.110), (.040, -.110), (.115, .020), (.115, .100), (.085, .118), (-.085, .118)], [], .010, (T0, HB, HZ + q * .066 - .005), TR, "blackpaint", .001, None, "box", 1)
        for x in (-.070, .070):
            S.lathe([(0, 0), (.040, 0), (.040, .006), (.034, .010), (.032, .032), (0, .032)] if q > 0 else [(0, 0), (.032, 0), (.034, .022), (.040, .026), (.040, .032), (0, .032)], (T0 + x, HB + .010 + .035, HZ + q * .045 - .016), TR, "steel", "Z", 14)
            S.cyl(.012, .012, (T0 + x, HB + .045, HZ + q * .077), TR, "boltiron", "Z", 6, 0)
    S.cyl(.013, .180, (T0, HB - .080, HZ), TR, "steel", "Z", 8, 0)
with S.part(name="chain block", longest=1):
    P.sweep([(T0 + .030 * math.sin(a), HB - .110 + .036 * math.cos(a), HZ) for a in (i * math.pi / 6 for i in range(12))], .009, TR, "ironwork", 7, closed=True)
    S.box(.060, .050, .050, (T0, HB - .160, HZ), TR, "hoistred", .006, None, 1)
    S.cyl(.105, .080, (T0, HB - .270, HZ), TR, "hoistred", "Z", 16, .010)
    S.cyl(.050, .020, (T0, HB - .270, HZ + .048), TR, "hoistred", "Z", 14, .003)
    S.box(.120, .060, .062, (T0, HB - .365, HZ), TR, "hoistred", .008, None, 1)
HBY = HB - .395                                # where the load chain comes out
HW = S.node("hoist chain wheel", (T0, HB - .270, HZ - .066), parent=TR, alone=True)
P.ring([(.012, -.012), (.110, -.012), (.118, -.012), (.104, -.004), (.104, .004), (.118, .012), (.110, .012), (.012, .012)], (T0, HB - .270, HZ - .066), HW, "blacksteel", "Z", 16)
S.cyl(.022, .020, (T0, HB - .270, HZ - .080), HW, "steel", "Z", 8, 0)
for k in range(3):
    a = k * 2 * math.pi / 3 + .5
    S.cyl(.016, .0265, (T0 + .062 * math.cos(a), HB - .270 + .062 * math.sin(a), HZ - .066), HW, "slot", "Z", 8, 0)
HK0 = 2.84                                     # the hook's eye, drawn up
HK = S.node("hoist hook", (T0 + .040, HK0, HZ), parent=TR, alone=True)
with S.part(name="hook block"):
    hx = T0 + .040
    S.lathe([(0, 0), (.024, 0), (.030, .010), (.030, .050), (.018, .064), (0, .066)], (hx, HK0 - .060, HZ), HK, "hoistred", "Y", 14)
    P.sweep([(hx, HK0 - .055, HZ), (hx, HK0 - .095, HZ), (hx + .036, HK0 - .125, HZ), (hx + .046, HK0 - .165, HZ), (hx + .024, HK0 - .205, HZ), (hx - .016, HK0 - .210, HZ), (hx - .046, HK0 - .180, HZ), (hx - .052, HK0 - .150, HZ)], [.010, .011, .013, .016, .017, .015, .010, .004], HK, "ironwork", 8)


def link(nd, p=.050, r=.0045, w=.0105):
    """one link standing in the x-y plane, its middle at zero; `p` = the chain's pitch"""
    h = p / 2 - w + r
    P.sweep([*[(w * math.cos(a), h + w * math.sin(a), 0) for a in (0, math.pi / 2, math.pi)], *[(w * math.cos(a), -h + w * math.sin(a), 0) for a in (math.pi, 1.5 * math.pi, 2 * math.pi)]], r, nd, "steel", 4, closed=True)


# one link of each chain; the module sets out as many as hang there (load: from the block to the hook, and the loose end; hand: the endless one)
put("copy load link", link, (T0 + .040, HBY, HZ), [], TR)
put("copy hand link", link, (T0 + .111, HB - .270, HZ - .066), [], TR, p=.080, r=.0035, w=.0105)


# ══ the lamps ══
def shade(nd, L):
    """a white enamelled shade on its cord: zero = where the cord leaves the timber, L down to the shade's neck"""
    S.lathe([(0, 0), (.030, 0), (.034, -.006), (.034, -.018), (0, -.022)], (0, 0, 0), nd, "globe", "Y", 10)
    S.cyl(.0035, L, (0, -L / 2, 0), nd, "cable", "Y", 5, 0)
    S.lathe([(0, .055), (.018, .055), (.022, 0), (0, 0)], (0, -L - .045, 0), nd, "ironwork", "Y", 12)
    P.ring([(.020, 0), (.026, 0), (.060, -.030), (.150, -.085), (.190, -.125), (.194, -.133), (.186, -.130), (.146, -.092), (.056, -.038), (.020, -.008)], (0, -L - .035, 0), nd, "enamel", "Y", 16)
    S.lathe([(0, -.085), (.018, -.080), (.032, -.052), (.026, -.022), (.013, 0), (0, 0)], (0, -L - .045, 0), nd, "globe", "Y", 10)


LAMPS = [("hall lamp 1", (-2.90, PT, ZT[0] + .057), .36), ("hall lamp 2", (2.90, PT, ZT[0] + .057), .36), ("hall lamp 3", (-2.90, PT, ZT[2] + .057), .36), ("hall lamp 4", (1.30, PT, ZT[2] + .057), .36), ("bench lamp", (-3.48, under(3.48) - .002, -9.85), 2.20)]
for n, at, L in LAMPS:
    put(n, shade, at, L=L)
with S.part(name="cable pipe", longest=4):     # the lighting's iron pipe: along the header, down the post, over the chords
    P.sweep([(-2.90, 4.004, -.20), (-2.90, 4.004, -8.40)], .011, "", "ironwork", 6)
    P.sweep([(2.90, 4.004, -.20), (2.90, 4.004, -8.40)], .011, "", "ironwork", 6)
    P.sweep(P.path([(-3.0, 3.70, -.252), (4.994, 3.70, -.252), (4.994, 1.60, -.252)], .06, 3), .011, "", "ironwork", 6)
    for q in (-1, 1):
        P.sweep(P.path([(q * 2.90, 3.70, -.252), (q * 2.90, 4.004, -.252), (q * 2.90, 4.004, -.18)], .03, 3), .011, "", "ironwork", 6)
with S.part(name="fuse box"):
    S.box(.20, .28, .09, (4.994, 1.46, -.284), "", "blackpaint", .008, None, 1)
    S.box(.17, .25, .006, (4.994, 1.46, -.331), "", "blackpaint", .002, None, 1)
    S.cyl(.010, .012, (5.060, 1.46, -.338), "", "brass", "Z", 8, 0)
