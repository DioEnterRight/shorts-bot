# town_hall_things.py: part of town_hall.py: platform, benches, tables, the office, the stove, lamps. Every loose thing has a name of its own.
PF = FL + .36                            # the platform's top
PZ1 = -10.75                             # its front edge
PX = 2.60                                # its right end (the back door is beside it)
CX = -.80                                # the middle of the table


def turn(x, z, a):
    """local (x, z) -> world, turned by a degrees round y at (x, z)"""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return lambda p, q: (x + p * c + q * s, z - p * s + q * c)


def tb(f, a, p0, p1, y0, y1, q0, q1, mat, node="", bevel=.004, seg=1):
    x, z = f((p0 + p1) / 2, (q0 + q1) / 2)
    S.box(p1 - p0, y1 - y0, q1 - q0, (x, (y0 + y1) / 2, z), node, mat, bevel, [("Y", a)] if a else None, seg)


with S.part(name="platform", longest=1.5):
    B(-IX + .02, PX, PF - .03, PF, BZ + PT, PZ1 + .03, "boards", bevel=.006)
    B(-IX + .04, PX - .02, FL, PF - .03, PZ1 - .02, PZ1, "wainscot", bevel=0)
    B(PX - .04, PX - .02, FL, PF - .03, BZ + PT, PZ1 - .02, "wainscot", bevel=0)
    B(-.1 + CX - .75, -.1 + CX + .75, FL, FL + .18, PZ1, PZ1 + .32, "oak", bevel=.010, seg=2)


# ---- benches: slatted seat and back between shaped ends; the sitter looks to -z when a = 0
def bench(name, x, z, y, L, a=0):
    side = [(.24, 0), (.18, 0), (.15, .36), (-.12, .36), (-.16, 0), (-.22, 0), (-.20, .40), (-.255, .88), (-.215, .885), (-.165, .46), (.22, .44), (.235, .40)]
    f = turn(x, z, a)
    with S.part(name=name, longest=3):
        for k in (-L / 2 + .02, -.02, L / 2 - .06):
            px, pz = f(k, 0)
            S.plate(side, [], .04, (px, y, pz), "", "oakdark", 0, [("Y", 90 + a)], seg=1)
        for q0, q1 in ((-.215, -.075), (-.065, .06), (.07, .165)):
            tb(f, a, -L / 2, L / 2, y + .452, y + .478, q0, q1, "oak", bevel=.006)
        for v, q in ((.60, .176), (.74, .192), (.85, .206)):
            tb(f, a, -L / 2, L / 2, y + v - .05, y + v + .05, q - .006, q + .014, "oak", bevel=.006)


k = 0
for z in (-6.55, -7.45, -8.35, -9.25):
    for x in (-2.15, 2.15):
        k += 1
        bench(f"bench {k}", x, z, FL, 2.7)
bench("gallery bench 1", -.05, -4.75, GF, 2.7)
bench("gallery bench 2", 2.95, -4.75, GF, 2.1)
bench("gallery bench 3", 2.95, -3.75, GF, 2.1)
bench("entrance bench", TI - .30, -.62, FL, 1.5, 90)


def chair(name, x, z, a, y=FL, arms=False):
    """a turned, the sitter looks to -z at a = 0"""
    f = turn(x, z, a)

    def q(p, h, r):
        X, Z = f(p, r)
        return (X, y + h, Z)
    with S.part(name=name, longest=1.9):
        px, pz = f(0, 0)
        S.plate(P.rounded(.22, .21, .05, 0, 4), [], .035, (px, y + .435, pz), "", "oak", .010, [("Y", a), ("X", -90)], seg=2)
        for s in (-1, 1):
            P.sweep([q(s * .19, 0, .21), q(s * .18, .45, .18), q(s * .195, .95, .27)], [.018, .021, .016], "", "oak", 8)
            P.sweep([q(s * .20, 0, -.19), q(s * .18, .44, -.17)], [.016, .021], "", "oak", 8)
            P.sweep([q(s * .19, .16, .19), q(s * .19, .16, -.18)], .011, "", "oak", 6)
            if arms:
                P.sweep([q(s * .185, .69, .225), q(s * .23, .68, .02), q(s * .225, .665, -.17)], .021, "", "oak", 8)
                P.sweep([q(s * .20, .45, -.12), q(s * .225, .665, -.14)], .014, "", "oak", 8)
        for h, r, e in ((.90, .262, .045), (.60, .208, .025)):
            X, Z = f(0, r)
            S.box(.40, 2 * e, .018, (X, y + h, Z), "", "oak", .006, [("Y", a), ("X", 9)], 1)
        for i in range(5):
            P.sweep([q(-.12 + .06 * i, .61, .208), q(-.12 + .06 * i, .87, .255)], .008, "", "oak", 6)
        P.sweep([q(-.19, .22, -.18), q(.19, .22, -.18)], .011, "", "oak", 6)


def table(name, x, z, w, d, h, y=FL, mat="oak", a=0):
    f = turn(x, z, a)
    with S.part(name=name, longest=.7):
        tb(f, a, -w / 2, w / 2, y + h - .035, y + h, -d / 2, d / 2, mat, bevel=.010, seg=2)
        for s in (-1, 1):
            for r in (-1, 1):
                X, Z = f(s * (w / 2 - .07), r * (d / 2 - .07))
                S.lathe([(0, 0), (.020, 0), (.032, .05), (.024, .10), (.036, h * .45), (.026, h * .62), (.037, h - .20), (.037, h - .035), (0, h - .035)], (X, y, Z), "", mat, "Y", 10)
            tb(f, a, -w / 2 + .10, w / 2 - .10, y + h - .145, y + h - .035, s * (d / 2 - .07) - .012, s * (d / 2 - .07) + .012, mat)
            tb(f, a, s * (w / 2 - .07) - .012, s * (w / 2 - .07) + .012, y + h - .145, y + h - .035, -d / 2 + .10, d / 2 - .10, mat)


def book(name, x, y, z, w, h, d, a, mat):
    """a closed book lying flat, h thick"""
    with S.part(name=name, longest=1.0):
        S.box(w, h, d, (x, y + h / 2, z), "", mat, min(.006, h * .3), [("Y", a)], 2)
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        S.box(w - .008, h - .012, d + .001 - .012, (x + .010 * c, y + h / 2, z - .010 * s), "", "paper", .002, [("Y", a)], 1)


def paper(name, x, y, z, a, w=.21, d=.29, n=1):
    with S.part(name=name, longest=1.0):
        for i in range(n):
            S.box(w, .0012, d, (x + g.uniform(-.004, .004) * i, y + .0008 + .0014 * i, z + g.uniform(-.004, .004) * i), "", "paper", 0, [("Y", a + g.uniform(-5, 5) * (i > 0))], 1)


def inkwell(name, x, y, z):
    with S.part(name=name, longest=1.0):
        S.lathe([(0, 0), (.036, 0), (.040, .008), (.036, .034), (.018, .044), (.018, .052), (.022, .055), (.022, .060), (.012, .060), (.012, .046), (0, .046)], (x, y, z), "", "ink", "Y", 18)


# ---- the platform: the long table, three armchairs, the speaker's desk, the things on them
TY = PF + .76
table("long table", CX, -11.85, 2.6, .90, .76, PF)
for i, x in enumerate((-1.75, -.80, .15)):
    chair(f"armchair {i + 1}", x, -12.52 + (0 if i == 1 else .03), 180 + (0 if i == 1 else (8 if i else -8)), PF, True)
with S.part(name="gavel", longest=1.0):
    f = turn(CX + .30, -11.66, 28)
    a, b = f(-.02, 0), f(.21, 0)
    P.sweep([(a[0], TY + .032, a[1]), ((a[0] + b[0]) / 2, TY + .030, (a[1] + b[1]) / 2), (b[0], TY + .013, b[1])], [.009, .011, .012], "", "walnut", 10)
    S.lathe([(0, -.045), (.026, -.045), (.030, -.038), (.030, -.026), (.022, -.018), (.024, 0), (.022, .018), (.030, .026), (.030, .038), (.026, .045), (0, .045)], (a[0], TY + .031, a[1]), "", "walnut", "Z", 18, rot=[("Y", 28)])
with S.part(name="sounding block", longest=1.0):
    S.lathe([(0, 0), (.055, 0), (.058, .006), (.052, .022), (0, .022)], (CX + .05, TY, -11.62), "", "walnut", "Y", 24)
book("town ledger", CX - .02, TY, -11.98, .30, .055, .40, 6, "bookred")
book("record book", CX - .82, TY, -11.90, .22, .035, .30, -14, "bookgreen")
paper("table papers", CX + .72, TY, -11.92, 8, n=3)
paper("warrant sheet", CX - .42, TY, -11.75, -9)
inkwell("inkwell", CX - .24, TY, -11.68)
with S.part(name="water jug", longest=1.0):
    S.lathe([(0, 0), (.055, 0), (.070, .02), (.075, .08), (.060, .15), (.045, .185), (.052, .21), (.048, .21), (.040, .186), (.055, .148), (.069, .08), (.064, .024), (0, .010)], (CX + 1.08, TY, -11.75), "", "china", "Y", 22)
    P.sweep(P.path([(CX + 1.125, TY + .185, -11.75), (CX + 1.20, TY + .19, -11.75), (CX + 1.20, TY + .08, -11.75), (CX + 1.145, TY + .06, -11.75)], .03, 5), .008, "", "china", 8)
for i, (x, z) in enumerate(((CX + .90, -11.62), (CX - 1.05, -11.65))):
    with S.part(name=f"drinking glass {i + 1}", longest=1.0):
        S.lathe([(0, 0), (.028, 0), (.034, .10), (.0315, .10), (.026, .008), (0, .008)], (x, TY, z), "", "glassware", "Y", 18)


def desklamp(name, x, y, z, a=0):
    """a brass desk lamp under a green glass shade"""
    f = turn(x, z, a)
    with S.part(name=name, longest=1.0):
        S.lathe([(0, 0), (.085, 0), (.088, .008), (.07, .020), (.025, .030), (.012, .045), (.010, .33), (0, .33)], (x, y, z), "", "brass", "Y", 22)
        p0, p1 = f(-.10, 0), f(.10, 0)
        P.sweep([(p0[0], y + .325, p0[1]), (p1[0], y + .325, p1[1])], .006, "", "brass", 8)
        # the shade: a half round trough, thin, open below
        n = 12
        pts = [(.075 * math.cos(math.pi * i / n), .052 * math.sin(math.pi * i / n)) for i in range(n + 1)]
        pts += [(.071 * math.cos(math.pi * i / n), .048 * math.sin(math.pi * i / n)) for i in range(n, -1, -1)]
        p = f(-.13, 0)
        S.plate(pts, [], .26, (p[0], y + .335, p[1]), "", "shade", .001, [("Y", 90 + a)], seg=1)
        S.cyl(.014, .16, (x, y + .345, z), "", "globe", "X", 12, .003, rot=[("Y", a)] if a else None)


desklamp("table lamp", CX + .52, TY, -12.02)
with S.part(name="speaker desk", longest=.7):
    x, z = 1.75, -11.35
    B(x - .30, x + .30, PF, PF + .08, z - .24, z + .24, "oakdark", bevel=.012, seg=2)
    B(x - .26, x + .26, PF + .08, PF + 1.02, z - .20, z + .20, "oak", bevel=.008)
    for a, b in ((x - .22, x - .02), (x + .02, x + .22)):
        B(a, b, PF + .18, PF + .92, z + .195, z + .212, "oak", bevel=.010)
    S.box(.68, .035, .52, (x, PF + 1.09, z - .01), "", "oakdark", .008, [("X", -13)], 2)      # its slope falls to the speaker, who looks at the hall
    S.box(.64, .030, .022, (x, PF + 1.062, z - .247), "", "oakdark", .005, [("X", -13)], 1)
    B(x - .29, x + .29, PF + .98, PF + 1.05, z - .22, z + .22, "oakdark", bevel=.010, seg=2)
with S.part(name="speech sheets", longest=1.0):
    S.box(.21, .003, .29, (1.72, PF + 1.111, -11.36), "", "paper", 0, [("X", -13), ("Y", 4)], 1)

# ---- under the gallery: the ballot table, a coat rail with hats
table("ballot table", 2.95, -4.72, 1.20, .60, .76)
BX, BY, BZ2 = 2.80, FL + .76, -4.70
with S.part(name="ballot box", longest=.10):
    B(BX - .17, BX + .17, BY, BY + .014, BZ2 - .125, BZ2 + .125, "walnut", bevel=.003)
    for s in (-1, 1):
        B(BX + s * .163 - .007, BX + s * .163 + .007, BY + .014, BY + .20, BZ2 - .125, BZ2 + .125, "walnut", bevel=.002)
        B(BX - .156, BX + .156, BY + .014, BY + .20, BZ2 + s * .118 - .007, BZ2 + s * .118 + .007, "walnut", bevel=.002)
    for i in range(7):                   # folded ballots inside
        S.box(.09, .004, .06, (BX - .10 + .033 * i, BY + .020 + .005 * (i % 3), BZ2 + g.uniform(-.06, .06)), "", "paper", 0, [("Y", g.uniform(-60, 60)), ("X", g.uniform(-6, 6))], 1)
S.node("ballot box lid", (BX, BY + .202, BZ2 + .1292))
with S.part(name="ballot box lid", longest=.12):
    F = ("z", BZ2, -1)
    S.plate(rect(-.178, .178, -.004, .262), [rect(-.075, .075, .118, .134)], .016, (BX, BY + .202, BZ2 + .129), "ballot box lid", "walnut", .003, [("X", -90)], seg=1)
    for s in (-1, 1):
        S.cyl(.005, .05, (BX + s * .11, BY + .209, BZ2 + .134), "ballot box lid", "brass", "X", 8, .001)
    bxc = BZ2 - .137
    B(BX - .02, BX + .02, BY + .150, BY + .216, bxc - .004, bxc, "brass", "ballot box lid", .001)
paper("blank ballots", 3.28, BY, -4.66, 12, .11, .16, 9)
with S.part(name="ballot pencil", longest=1.0):
    P.sweep([(3.12, BY + .005, -4.60), (3.13, BY + .005, -4.77)], .004, "", "bookred", 6)
with S.part(name="coat rail", longest=1.4):
    bx(FP, -3.75, -1.55, 2.28, 2.40, 0, .025, "oakdark", bevel=.006)
    for i in range(8):
        x = -3.6 + .27 * i
        P.sweep([at(FP, x, 2.32, .02), at(FP, x, 2.30, .08), at(FP, x, 2.34, .105), at(FP, x, 2.39, .11)], .007, "", "iron", 7)


def hat(name, x, y, z, mat, tilt):
    with S.part(name=name, longest=1.0):
        S.lathe([(0, .125), (.055, .122), (.082, .105), (.086, .08), (.092, .012), (.11, .004), (.155, .006), (.168, .014), (.168, .010), (.155, 0), (.10, -.002), (.086, .010), (.080, .08), (.07, .098), (0, .110)], (x, y, z), "", mat, "Y", 26, rot=[("X", tilt)])


hat("hat 1", -3.06, 2.33, -4.36, "felt", -72)
hat("hat 2", -2.52, 2.33, -4.36, "felt2", -72)

def hollow(ob, size, at):
    """cut a box out of a closed part"""
    import bpy
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    me = bpy.data.meshes.new("cut")
    bm.to_mesh(me)
    bm.free()
    cut = bpy.data.objects.new("cut", me)
    bpy.context.scene.collection.objects.link(cut)
    m = ob.modifiers.new("cut", "BOOLEAN")
    m.object, m.operation, m.solver = cut, "DIFFERENCE", "EXACT"
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.remove(m)
    ob.data = me
    bpy.data.objects.remove(cut)


# ---- the stove, its pipe into the chimney breast on the right wall
SX, SZ = 3.42, -10.05
with S.part(name="stove hearth", longest=.8):
    B(SX - .48, SX + .50, FL, FL + .025, SZ - .48, SZ + .48, "tin", bevel=.006)
with S.part(name="stove", longest=1.0):
    y = FL + .025
    for a in range(4):
        t = math.radians(45 + 90 * a)
        P.sweep([(SX + .24 * math.cos(t), y, SZ + .24 * math.sin(t)), (SX + .20 * math.cos(t), y + .10, SZ + .20 * math.sin(t)), (SX + .15 * math.cos(t), y + .19, SZ + .15 * math.sin(t))], [.022, .026, .030], "", "stoveiron", 8)
    barrel = S.lathe([(0, .16), (.21, .16), (.225, .18), (.225, .21), (.20, .23), (.215, .30), (.245, .40), (.265, .50), (.268, .58), (.25, .68), (.215, .78), (.19, .84), (.215, .86), (.24, .88), (.24, .905), (.20, .93), (.10, .955), (.03, .965), (.03, .985), (.02, 1.0), (0, 1.0)], (SX, y, SZ), "", "stoveiron", "Y", 30)
    hollow(barrel, (.30, .150, .184), (SX - .145, FL + .52, SZ))      # the fire door's mouth goes right into the belly
    S.cyl(.075, 3.55, (SX, y + .93 + 1.775, SZ), "", "pipe", "Y", 18, .002)
    for v in (1.6, 2.7, 3.8):
        S.cyl(.080, .03, (SX, y + v, SZ), "", "pipe", "Y", 18, .004)
    ye = y + .93 + 3.55
    P.sweep(P.path([(SX, ye - .04, SZ), (SX, ye + .12, SZ), (IX - .30, ye + .12, SZ)], .08, 6), .075, "", "pipe", 16)
    S.cyl(.12, .012, (IX - .305, ye + .12, SZ), "", "pipe", "X", 24, .003)
HZ = SZ + .122                           # the hinge, on the side of the coal hod
S.node("stove door", (SX - .306, FL + .52, HZ))
with S.part(name="stove door", longest=.08):
    S.box(.014, .190, .226, (SX - .297, FL + .52, SZ), "stove door", "stoveiron", .005, None, 2)
    S.plate(rect(-.100, .100, -.082, .082), [rect(-.080, .080, -.062, .062)], .008, (SX - .312, FL + .52, SZ), "stove door", "stoveiron", .003, [("Y", 90)], seg=1)
    for i in range(3):
        S.box(.006, .012, .11, (SX - .3035, FL + .485 + .035 * i, SZ), "stove door", "slot", .002)
    for v in (-.060, .060):
        S.cyl(.009, .040, (SX - .306, FL + .52 + v, HZ), "stove door", "nickel", "Y", 12, .001)
    P.sweep([(SX - .310, FL + .52, SZ - .090), (SX - .340, FL + .52, SZ - .098), (SX - .344, FL + .47, SZ - .098)], .008, "stove door", "nickel", 8)
with S.part(name="stove", longest=1.0):     # the mouth: a proud frame, then a fire box lined with fire brick, a bed of live coals in it
    S.plate(rect(-.122, .122, -.102, .102), [rect(-.092, .092, -.075, .075)], .064, (SX - .288, FL + .52, SZ), "", "stoveiron", .004, [("Y", 90)], seg=2)
    x0, x1, y0, y1 = SX - .235, SX + .004, FL + .446, FL + .594
    B(x0, x1, y0, y0 + .012, SZ - .091, SZ + .091, "firebrick", bevel=0)
    B(x0, x1, y1 - .010, y1, SZ - .091, SZ + .091, "firebrick", bevel=0)
    for e in (-1, 1):
        B(x0, x1, y0, y1, SZ + e * .086 - .005, SZ + e * .086 + .005, "firebrick", bevel=0)
    B(x1 - .010, x1, y0, y1, SZ - .091, SZ + .091, "firebrick", bevel=0)
    q = random.Random(7)
    for i in range(26):                    # hot in the middle, ash grey and black at the edge
        u, v = q.uniform(-1, 1), q.uniform(-1, 1)
        r = q.uniform(.034, .052)
        S.box(r, r * .75, r * .9, (SX - .125 + .098 * u, FL + .464 + .020 * (1 - v * v) + .030 * (u + 1) / 2 + q.uniform(0, .006), SZ + .064 * v), "", "embers2" if u * u + v * v < .35 else "embers" if q.random() < .55 else "coal", .010, [("Y", q.uniform(0, 90)), ("X", q.uniform(-45, 45)), ("Z", q.uniform(-30, 30))], 1)
with S.part(name="coal hod", longest=1.0):
    S.lathe([(0, 0), (.11, 0), (.115, .01), (.15, .26), (.146, .26), (.108, .012), (0, .012)], (SX - .30, FL + .025, SZ + .33), "", "tin", "Y", 22)
    for i in range(14):
        a, r = g.uniform(0, 6.28), g.uniform(0, .09)
        S.box(.05, .04, .045, (SX - .30 + r * math.cos(a), FL + .19 + g.uniform(0, .04), SZ + .33 + r * math.sin(a)), "", "coal", .010, [("Y", g.uniform(0, 90)), ("X", g.uniform(0, 60))], 1)
    P.sweep([(SX - .45, FL + .28, SZ + .33)] + [(SX - .30 - .15 * math.cos(math.pi * i / 8), FL + .28 + .13 * math.sin(math.pi * i / 8), SZ + .33) for i in range(1, 8)] + [(SX - .15, FL + .28, SZ + .33)], .005, "", "iron", 7)
with S.part(name="wall R chimney breast", longest=.9):
    B(IX - .30, IX, FL, CE, SZ - .36, SZ + .36, "plaster", bevel=.006)
    B(IX - .32, IX - .30, FL, FL + .15, SZ - .37, SZ + .37, "oak", bevel=.004)

# ---- the back wall: a framed map of the town, two lists in frames
with S.part(name="town map frame", longest=1.0):
    x0, x1, y0, y1 = CX - .95, CX + .95, 2.15, 3.55
    for a in ((x0, x1, y0, y0 + .06), (x0, x1, y1 - .06, y1), (x0, x0 + .06, y0 + .06, y1 - .06), (x1 - .06, x1, y0 + .06, y1 - .06)):
        bx(WB, *a, PT, PT + .035, "oakdark", bevel=.008)
with S.part(name="town map", longest=.6):
    S.box(x1 - x0 - .10, y1 - y0 - .10, .008, ((x0 + x1) / 2, (y0 + y1) / 2, BZ + PT + .012), "", "map", 0, uv=("plane", 0, x0 + .05, x1 - .05, 1, y0 + .05, y1 - .05))

# ---- the entrance hall: a notice board, an umbrella stand, a mat
with S.part(name="notice board", longest=.8):
    F = ("x", -TI, 1)
    bx(F, .15, 1.55, 1.95, 2.95, PT, PT + .014, "cork", bevel=0)
    for a in ((.10, 1.60, 1.90, 1.96), (.10, 1.60, 2.94, 3.00), (.10, .16, 1.96, 2.94), (1.54, 1.60, 1.96, 2.94)):
        bx(F, *a, PT, PT + .032, "oakdark", bevel=.006)
for i, (u, v, w, h, m) in enumerate(((.42, 2.55, .34, .50, "notice1"), (.86, 2.50, .30, .42, "notice2"), (1.24, 2.60, .28, .38, "notice3"), (.40, 2.12, .26, .20, "notice3"), (.92, 2.12, .32, .22, "notice2"))):
    with S.part(name=f"notice {i + 1}", longest=1.0):
        F = ("x", -TI, 1)
        p = at(F, u, v, PT + .0165)
        S.box(.0015, h, w, p, "", m, 0, uv=("plane", 2, p[2] + w / 2, p[2] - w / 2, 1, v - h / 2, v + h / 2))
        for k in (-1, 1):
            q = at(F, u + k * (w / 2 - .02), v + h / 2 - .02, PT + .020)
            S.cyl(.005, .006, q, "", "brass", "X", 8, 0)
with S.part(name="umbrella stand", longest=1.0):
    x, z = -TI + .28, -1.72
    S.lathe([(0, 0), (.13, 0), (.135, .015), (.115, .04), (.115, .50), (.125, .52), (.118, .53), (.108, .51), (.108, .03), (0, .03)], (x, FL, z), "", "tin", "Y", 22)
with S.part(name="umbrella", longest=1.0):
    P.sweep([(x + .02, FL + .032, z + .01), (x + .055, FL + .60, z + .035), (x + .078, FL + .86, z + .052)], [.010, .034, .016], "", "felt", 10)
    P.sweep(P.path([(x + .078, FL + .85, z + .052), (x + .088, FL + .97, z + .058), (x + .02, FL + .985, z + .06), (x + .02, FL + .93, z + .06)], .03, 5), .009, "", "walnut", 8)
with S.part(name="entrance mat", longest=.5):
    B(-.50, .50, FL, FL + .015, -.95, -.20, "mat", bevel=.004)

# ---- the office: the records vault, the clerk's desk and chair, a bookcase, a small table
VX0, VX1, VZ = 2.72, IX, -3.42
VO = (3.02, 3.86, FL + .06, FL + 1.98)   # the vault's opening
VF = ("z", VZ, 1)
with S.part(name="records vault", longest=.8):
    pl(VF, rect(VX0, VX1, FL, UF), [rect(*VO)], -.14, 0, "plaster", bevel=.004)
    B(VX0, VX0 + .12, FL, UF, PZ, VZ - .14, "plaster", bevel=.004)
with S.part(name="vault inside", longest=.6):
    B(VX0 + .12, VX1, FL, VO[2], PZ, VZ - .14, "concrete", bevel=0)
    B(VX0 + .12, VX1, VO[3] + .02, VO[3] + .08, PZ, VZ - .14, "concrete", bevel=0)
    B(VX0 + .12, VX1, VO[2], VO[3] + .02, PZ, PZ + .02, "concrete", bevel=0)
    for a, b in ((VX0 + .12, VX0 + .14), (VX1 - .02, VX1)):
        B(a, b, VO[2], VO[3] + .02, PZ + .02, VZ - .14, "concrete", bevel=0)
    for v in (.52, .98, 1.44):
        B(VX0 + .14, VX1 - .02, VO[2] + v, VO[2] + v + .02, PZ + .02, VZ - .20, "ironpaint", bevel=.002)
with S.part(name="vault door frame", longest=.4):
    for a, b, c, d in ((VO[0] - .09, VO[0] + .025, VO[2] - .06, VO[3] + .09), (VO[1] - .025, VO[1] + .09, VO[2] - .06, VO[3] + .09), (VO[0] + .025, VO[1] - .025, VO[3] - .025, VO[3] + .09), (VO[0] + .025, VO[1] - .025, VO[2] - .06, VO[2] + .015)):
        bx(VF, a, b, c, d, -.02, .022, "ironpaint", bevel=.005)
    for a, b, c, d in ((VO[0], VO[0] + .05, VO[2], VO[3]), (VO[1] - .05, VO[1], VO[2], VO[3]), (VO[0] + .05, VO[1] - .05, VO[3] - .05, VO[3]), (VO[0] + .05, VO[1] - .05, VO[2], VO[2] + .04)):
        bx(VF, a, b, c, d, -.14, -.02, "ironpaint", bevel=.003)
u0, u1, v0, v1 = VO[0] + .029, VO[1] - .029, VO[2] + .019, VO[3] - .029
S.node("vault door", at(VF, u1, v0, .034))
with S.part(name="vault door", longest=.16):
    bx(VF, u0, u1, v0, v1, -.016, .032, "ironpaint", "vault door", .005)
with S.part(name="vault door", longest=.9):
    for a, b, c, d in ((u0 + .03, u1 - .03, v0 + .03, v0 + .11), (u0 + .03, u1 - .03, v1 - .11, v1 - .03), (u0 + .03, u0 + .11, v0 + .11, v1 - .11), (u1 - .11, u1 - .03, v0 + .11, v1 - .11), (u0 + .11, u1 - .11, (v0 + v1) / 2 + .10, (v0 + v1) / 2 + .18)):
        bx(VF, a, b, c, d, .031, .042, "ironpaint", "vault door", .003)
    for i in range(7):
        for a in (u0 + .07, u1 - .07):
            rod(VF, a, v0 + .07 + (v1 - v0 - .14) * i / 6, .041, .049, .010, "ironpaint", "vault door", 7)
    um, vm = u0 + .22, (v0 + v1) / 2 - .02
    rod(VF, um, vm, .031, .060, .045, "nickel", "vault door", 24)
    for i in range(3):
        a = math.radians(90 + 120 * i)
        P.sweep([at(VF, um, vm, .066), at(VF, um + .10 * math.cos(a), vm + .10 * math.sin(a), .072)], [.012, .009], "vault door", "nickel", 8)
        S.lathe([(0, -.016), (.011, -.011), (.016, 0), (.011, .011), (0, .016)], at(VF, um + .105 * math.cos(a), vm + .105 * math.sin(a), .072), "vault door", "nickel", "Y", 12)
    bx(VF, u0 + .20, u0 + .40, v0 + .34, v1 - .34, -.030, -.0155, "ironpaint", "vault door", .003)     # inside: the plate over the bolt work, four round bolts and the bar that draws them
    for i in range(4):
        v = v0 + .42 + (v1 - v0 - .84) * i / 3
        rod(VF, u0 + .30, v, -.036, -.030, .016, "nickel", "vault door", 12)
        P.sweep([at(VF, u0 + .065, v, -.034), at(VF, u0 + .22, v, -.034)], .015, "vault door", "nickel", 12)
        bx(VF, u0 + .10, u0 + .14, v - .026, v + .026, -.052, -.0155, "ironpaint", "vault door", .003)
    bx(VF, u0 + .165, u0 + .19, v0 + .38, v1 - .38, -.054, -.046, "nickel", "vault door", .002)
    for v in (v0 + .25, v1 - .25):
        S.cyl(.013, .14, at(VF, u1 - .004, v, .046), "vault door", "ironpaint", "Y", 12, .002)
# ledgers and deed boxes on the shelves of the vault
n = 0
for r, v in enumerate((0, .54, 1.0, 1.46)):
    x, y = VX0 + .20, VO[2] + v
    while x < VX1 - .16:
        n += 1
        if r in (0, 2) and x > 3.35:
            w = .30
            with S.part(name=f"deed box {n}", longest=.4):
                B(x, x + w, y, y + .19, PZ + .06, PZ + .42, "japan", bevel=.004)
                B(x - .004, x + w + .004, y + .19, y + .225, PZ + .056, PZ + .424, "japan", bevel=.004)
                B(x + .09, x + .21, y + .07, y + .13, PZ + .42, PZ + .423, "paper", bevel=0)
        else:
            w = g.uniform(.045, .07)
            h = g.uniform(.30, .38)
            with S.part(name=f"ledger {n}", longest=1.0):
                m = g.choice(["bookred", "bookgreen", "leather", "leather"])
                B(x, x + w, y, y + h, PZ + .06, PZ + .36, m, bevel=.004)
                B(x + .005, x + w - .005, y + .008, y + h + .001, PZ + .058, PZ + .352, "paper", bevel=0)
        x += w + .008
DX, DZ = IX - .50, -1.55
with S.part(name="clerk desk", longest=.7):   # kneehole desk against the right wall, its front to the room (-x)
    y = FL
    B(DX - .36, DX + .40, y + .73, y + .765, DZ - .72, DZ + .72, "oakdark", bevel=.010, seg=2)
    for s in (-1, 1):
        a, b = sorted((DZ + s * .24, DZ + s * .68))
        if s < 0:                         # the left pedestal is open in front for the drawer
            B(DX - .30, DX + .36, y, y + .06, a, b, "oakdark", bevel=.004)
            B(DX - .30, DX + .36, y + .50, y + .515, a + .018, b - .018, "oak", bevel=.001)
            B(DX - .30, DX + .36, y + .06, y + .73, a, a + .018, "oakdark", bevel=.003)
            B(DX - .30, DX + .36, y + .06, y + .73, b - .018, b, "oakdark", bevel=.003)
            B(DX + .342, DX + .36, y + .06, y + .73, a + .018, b - .018, "oakdark", bevel=.003)
            for k, (p, q) in enumerate(((.06, .27), (.28, .495))):
                B(DX - .312, DX - .296, y + p + .004, y + q, a + .021, b - .021, "oak", bevel=.004)
                S.cyl(.014, .022, (DX - .322, y + (p + q) / 2, (a + b) / 2), "", "brass", "X", 12, .003)
        else:
            B(DX - .30, DX + .36, y, y + .73, a, b, "oakdark", bevel=.005)
            for k, (p, q) in enumerate(((.06, .27), (.28, .495), (.52, .715))):
                B(DX - .312, DX - .296, y + p + .004, y + q, a + .021, b - .021, "oak", bevel=.004)
                S.cyl(.014, .022, (DX - .322, y + (p + q) / 2, (a + b) / 2), "", "brass", "X", 12, .003)
    B(DX + .30, DX + .32, y + .30, y + .73, DZ - .24, DZ + .24, "oakdark", bevel=.003)
a, b = DZ - .68 + .021, DZ - .24 - .021
S.node("desk drawer", (DX - .30, FL + .52, (a + b) / 2))
with S.part(name="desk drawer", longest=.4):
    y = FL + .519
    B(DX - .314, DX - .296, y, y + .20, a, b, "oak", "desk drawer", .004)
    S.cyl(.014, .022, (DX - .324, y + .10, (a + b) / 2), "desk drawer", "brass", "X", 12, .003)
    B(DX - .296, DX + .30, y + .004, y + .014, a + .004, b - .004, "oak", "desk drawer", .001)
    for p, q in ((a + .004, a + .014), (b - .014, b - .004)):
        B(DX - .296, DX + .30, y + .014, y + .15, p, q, "oak", "desk drawer", .001)
    B(DX + .29, DX + .30, y + .014, y + .15, a + .014, b - .014, "oak", "desk drawer", .001)
    for i in range(5):
        S.box(.21, .002, .29, (DX - .16 + .004 * i, y + .016 + .002 * i, (a + b) / 2), "desk drawer", "paper", 0, [("Y", g.uniform(-4, 4))], 1)
    S.box(.10, .035, .20, (DX + .08, y + .032, (a + b) / 2 + .04), "desk drawer", "bookgreen", .005, [("Y", 12)], 1)
DT = FL + .765
desklamp("clerk lamp", DX + .20, DT, DZ + .40, 90)
book("minute book", DX - .10, DT, DZ - .02, .25, .03, .36, 88, "bookgreen")
book("tax roll", DX + .20, DT, DZ - .45, .24, .06, .34, 95, "leather")
paper("clerk papers", DX - .12, DT, DZ + .42, 84, n=4)
inkwell("clerk inkwell", DX + .15, DT, DZ + .02)
with S.part(name="stamp press", longest=1.0):   # the town's seal press
    x, z = DX - .02, DZ - .52
    S.lathe([(0, 0), (.045, 0), (.045, .02), (.03, .026), (0, .026)], (x, DT, z), "", "iron", "Y", 18)
    P.sweep(P.path([(x + .035, DT + .015, z), (x + .075, DT + .06, z), (x + .06, DT + .15, z), (x, DT + .16, z)], .03, 5), .013, "", "iron", 10)
    S.cyl(.016, .10, (x, DT + .10, z), "", "iron", "Y", 14, .002)
    P.sweep([(x + .01, DT + .165, z), (x - .12, DT + .205, z)], [.009, .012], "", "iron", 8)
chair("clerk chair", DX - .82, DZ + .05, -82, FL, True)
with S.part(name="bookcase", longest=.8):
    F = ("x", TX, 1)
    a, b, y = .62, 1.92, FL
    d0, d1 = PT + .035, PT + .31
    bx(F, a, a + .025, y, y + 2.0, d0, d1, "oakdark", bevel=.004)
    bx(F, b - .025, b, y, y + 2.0, d0, d1, "oakdark", bevel=.004)
    bx(F, a + .025, b - .025, y, y + 2.0, d0, d0 + .012, "oakdark", bevel=.002)
    bx(F, a - .02, b + .02, y + 2.0, y + 2.05, d0 - .005, d1 + .03, "oakdark", bevel=.012, seg=2)
    for v in (.08, .50, .90, 1.28, 1.64):
        bx(F, a + .025, b - .025, y + v, y + v + .022, d0 + .012, d1 - .01, "oakdark", bevel=.002)
    bx(F, a + .025, b - .025, y, y + .08, d1 - .03, d1 - .012, "oakdark", bevel=.002)
for r, v in enumerate((.102, .522, .922, 1.302, 1.662)):
    u = .66
    lim = 1.86 - (.35 if r in (1, 3) else 0)
    q = 0
    while u < lim:
        w = g.uniform(.035, .065)
        h = g.uniform(.24, .32) if r != 1 else g.uniform(.28, .35)
        q += 1
        with S.part(name=f"shelf book {r + 1}-{q}", longest=1.0):
            bx(("x", TX, 1), u, u + w - .003, FL + v, FL + v + h, .075, .075 + .22, g.choice(["bookred", "bookgreen", "leather", "bookblue", "leather"]), bevel=.003)
        u += w
with S.part(name="office calendar", longest=1.0):
    F = ("z", -T, -1)
    S.box(.30, .42, .004, (2.22, 2.25, -T - PT - .004), "", "calendar", 0, uv=("plane", 0, 2.37, 2.07, 1, 2.04, 2.46))

# ---- lamps on rods: schoolhouse globes
LAMPS = [("hall lamp 1", -2.1, CE, -7.0, 1.5), ("hall lamp 2", 2.1, CE, -7.0, 1.5), ("hall lamp 3", -2.1, CE, -9.2, 1.5), ("hall lamp 4", 2.1, CE, -9.2, 1.5), ("platform lamp", CX, CE, -11.3, 1.5),
         ("entrance lamp", 0, UF, -2.3, .55), ("office lamp", 2.95, UF, -2.0, .55), ("gallery lamp", 1.6, CE, -3.9, .85), ("low lamp 1", -2.2, UF, -4.95, .22), ("low lamp 2", 2.0, UF, -4.95, .22), ("alcove lamp", .4, CE, -.7, .6)]
for nm, x, yc, z, drop in LAMPS:
    with S.part(name=nm, longest=1.4):
        S.lathe([(0, 0), (.065, 0), (.065, -.012), (.03, -.035), (0, -.035)], (x, yc, z), "", "brass", "Y", 18)
        S.cyl(.008, drop, (x, yc - drop / 2, z), "", "brass", "Y", 8, 0)
        S.lathe([(0, .03), (.045, .03), (.055, 0), (.055, -.03), (0, -.03)], (x, yc - drop, z), "", "brass", "Y", 18)
        S.lathe([(.05, -.02), (.075, -.04), (.13, -.09), (.145, -.14), (.13, -.19), (.08, -.225), (0, -.235)], (x, yc - drop, z), "", "globe", "Y", 20)
