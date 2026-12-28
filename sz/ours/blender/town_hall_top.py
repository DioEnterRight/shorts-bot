# town_hall_top.py: part of town_hall.py: the slate roof, the chimney, the clock with its movement, the belfry with its bell, the tower's roof.
def wedge(pts, uv, mat):
    """a slab from eight corners (0-3 below, 4-7 above, both rounds the same way) with its own picture places"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    vs = [bm.verts.new(p) for p in pts]
    for q in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        f = bm.faces.new([vs[i] for i in q])
        for lp, i in zip(f.loops, q):
            lp[lay].uv = uv[i]
    mid = sum((v.co for v in bm.verts), Vector()) / 8
    if sum((f.calc_center_median() - mid).dot(f.normal) * f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy_mesh(bm)
    S._add(me, "", mat, 0, uv="strip", smooth=False)


def bpy_mesh(bm):
    import bpy
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def slope(bl, br, tl, tr, n, first=0, mat="slate"):
    """courses of slates on a sloping face, each course a strip that lies on the one below it; bl .. tr its corners"""
    bl, br, tl, tr = map(Vector, (bl, br, tl, tr))
    e = (br - bl).normalized()
    up = ((tl + tr) / 2 - (bl + br) / 2)
    nn = e.cross(up).normalized()
    if nn.y < 0:
        nn = -nn
    for i in range(n):
        f0, f1 = i / n, min(1, (i + 1.18) / n)
        a, b, c, d = bl.lerp(tl, f0), br.lerp(tr, f0), br.lerp(tr, f1), bl.lerp(tl, f1)
        if (c - d).length < .02:
            c, d = c + e * .012, d - e * .012
        k = (i + first) % 8
        o = ((i + first) * 5 % 8) * .3
        uv = [((p.dot(e) + o) / 2.4, (k + v) / 8) for p, v in ((a, .02), (b, .02), (c, .98), (d, .98))]
        wedge([a, b, c, d, a + nn * .030, b + nn * .030, c + nn * .010, d + nn * .010], uv * 2, mat)


OV, YE, PK = .5, 6.55, .62               # overhang, the eave's height, rise per metre
RX = HX + OV
yr = YE + RX * PK                        # the ridge
zf, zb = OV, -D - OV                     # the eaves front and back
ZA, ZC = zf - RX, zb + RX                # the ends of the ridge
TP = zf - TB                             # how far up the front slope the tower's back stands


def base(pts, up=.05):
    """the boards under the slates: a closed sloping slab"""
    pts = [Vector(p) for p in pts]
    n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized()
    n = n if n.y > 0 else -n
    low = [p - n * up for p in pts]
    if len(pts) == 3:
        low, pts = low + [low[2] + Vector((1e-3, 0, 1e-3))], pts + [pts[2] + Vector((1e-3, 0, 1e-3))]
    wedge([*low, *pts], [(p.x + p.z * .3, p.y) for p in low + pts], "sheath")


with S.part(name="roof slates", longest=3.6):
    n = 27
    for s in (-1, 1):
        slope((s * RX, YE, zf), (s * RX, YE, zb), (0, yr, ZA), (0, yr, ZC), n, 3 if s < 0 else 0)
    slope((-RX, YE, zb), (RX, YE, zb), (0, yr, zb + RX), (0, yr, zb + RX), n, 2)
    m = round(n * TP / RX)
    w = RX - TP
    y = YE + TP * PK
    for s in (-1, 1):
        slope((s * TX, YE, zf), (s * RX, YE, zf), (s * TX, y, TB), (s * w, y, TB), m, 1)
    slope((-w, y, TB), (w, y, TB), (0, yr, ZA), (0, yr, ZA), n - m, m + 1)
with S.part(name="roof boards", longest=1.6):
    for s in (-1, 1):
        base([(s * RX, YE, zf), (s * RX, YE, zb), (0, yr, ZC), (0, yr, ZA)])
        base([(s * TX, YE, zf), (s * RX, YE, zf), (s * w, y, TB), (s * TX, y, TB)])
    base([(-RX, YE, zb), (RX, YE, zb), (0, yr, ZC)])
    base([(-w, y, TB), (w, y, TB), (0, yr, ZA)])
with S.part(name="roof ridges", longest=2.4):
    for a, b in (((-RX, YE, zf), (0, yr, ZA)), ((RX, YE, zf), (0, yr, ZA)), ((-RX, YE, zb), (0, yr, ZC)), ((RX, YE, zb), (0, yr, ZC)), ((0, yr, ZA), (0, yr, ZC))):
        P.sweep([(a[0], a[1] + .045, a[2]), (b[0], b[1] + .055, b[2])], .055, "", "lead", 8)
    for z in (ZA, ZC):
        S.lathe([(0, 0), (.06, 0), (.045, .06), (.02, .10), (.03, .16), (.055, .21), (.045, .26), (.015, .30), (.008, .48), (0, .50)], (0, yr + .08, z), "", "lead", "Y", 12)
    for s in (-1, 1):                    # lead against the tower
        P.sweep([(s * (TX + .015), YE + .05, zf), (s * (TX + .015), y + .05, TB)], .035, "", "lead", 8)
    P.sweep([(-TX, y + .04, TB - .02), (TX, y + .04, TB - .02)], .04, "", "lead", 8)
with S.part(name="roof eaves", longest=5):
    # rafter tails and the board at their ends
    ang = math.degrees(math.atan(PK))
    L = OV / math.cos(math.radians(ang)) + .10
    for i in range(23):
        z = -.12 - (D - .24) * i / 22
        for s in (-1, 1):
            S.box(L, .11, .06, (s * (HX + OV / 2 - .04), YE + OV / 2 * PK - .10, z), "", "trim", 0, [("Z", -s * ang)], 1)
    for i in range(16):
        x = -HX + .15 + (2 * HX - .3) * i / 15
        S.box(.06, .11, L, (x, YE + OV / 2 * PK - .10, -D - OV / 2 + .04), "", "trim", 0, [("X", -ang)], 1)
        if abs(x) > TX + .1:
            S.box(.06, .11, L, (x, YE + OV / 2 * PK - .10, OV / 2 - .04), "", "trim", 0, [("X", ang)], 1)
    for s in (-1, 1):
        B(min(s * (RX - .03), s * RX), max(s * (RX - .03), s * RX), YE - .11, YE + .02, zb, zf, "trim", bevel=.004)
        a, b = sorted((s * TX, s * RX))
        B(a, b, YE - .11, YE + .02, zf - .03, zf, "trim", bevel=.004)
    B(-RX, RX, YE - .11, YE + .02, zb, zb + .03, "trim", bevel=.004)
with S.part(name="chimney", longest=1.0):
    x0, x1, z0, z1c = IX - .42, IX + .18, SZ - .32, SZ + .32
    B(x0, x1, 6.5, 9.95, z0, z1c, "brick", bevel=.006)
    for y0, y1, o in ((9.55, 9.64, .04), (9.64, 9.73, .075), (9.73, 9.95, .04)):
        B(x0 - o, x1 + o, y0, y1, z0 - o, z1c + o, "brick", bevel=.005)
    B(x0 - .07, x1 + .07, 9.95, 10.03, z0 - .07, z1c + .07, "granite", bevel=.015, seg=2)
    for z in (SZ - .13, SZ + .13):
        S.lathe([(.10, 0), (.085, .26), (.10, .29), (.07, .29), (.065, .03)], ((x0 + x1) / 2, 10.02, z), "", "terracotta", "Y", 14)

# ---- the clock: a round wooden dial set back in the brick arch, raised Roman figures, two hands
DZF = TZ - SK                            # the face of the inner skin; the dial stands on it
with S.part(name="clock dial", longest=.22):
    S.cyl(.80, .035, (0, DY, DZF + .0175), "", "dial", "Z", 64, .006)
with S.part(name="dial ring", longest=1.0):
    P.sweep([(.80 * math.cos(q * math.pi / 32), DY + .80 * math.sin(q * math.pi / 32), DZF + .030) for q in range(64)], .032, "", "trim", 10, closed=True)
with S.part(name="dial figures", longest=2.4):
    zc = DZF + .035

    def stroke(r, tx, w, h, lean, ang, z=0):
        """one bar of a figure: tx along the circle at radius r, h tall, leaning; ang = the hour's place from the top, clockwise"""
        a = math.radians(ang)
        x, y = tx, r
        S.box(w, h, .010, (x * math.cos(a) + y * math.sin(a), DY - x * math.sin(a) + y * math.cos(a), zc + .004 + z), "", "figures", 0, [("Z", -ang), ("Z", -lean)], 1)
    WD = {"I": .046, "V": .098, "X": .102}
    H = .150
    for hr, s in enumerate(["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]):
        tot = sum(WD[c] for c in s)
        x = -tot / 2
        for c in s:
            m = x + WD[c] / 2
            if c == "I":
                stroke(.590, m, .022, H, 0, hr * 30)
            else:
                lean = math.degrees(math.atan(.052 / H)) if c == "V" else math.degrees(math.atan(.060 / H))
                if c == "V":
                    stroke(.590, m - .021, .024, H, -lean, hr * 30)
                    stroke(.590, m + .023, .011, H, lean, hr * 30, .001)
                else:
                    stroke(.590, m, .024, H * 1.04, -lean, hr * 30)
                    stroke(.590, m, .011, H * 1.04, lean, hr * 30, .001)
            for r in (.590 + H / 2, .590 - H / 2):
                if c == "V" and r < .59:
                    continue
                stroke(r, m, WD[c] - .006, .010, 0, hr * 30, .0015)
            x += WD[c]
    for i in range(60):
        stroke(.715, 0, .022 if i % 5 == 0 else .009, .036, 0, i * 6)
ZH = DZF + .055
for nm, L, w, z, tail in (("hour hand", .44, .050, ZH, .13), ("minute hand", .665, .036, ZH + .018, .20)):
    S.node(nm, (0, DY, z), alone=True)
    with S.part(name=nm, longest=.3):
        b = .68 * L
        pts = [(-w * .45, 0), (-w * .32, b), (-w * 1.35, b + .055 * L / .44), (-w * .95, b + .10 * L / .44), (0, L), (w * .95, b + .10 * L / .44), (w * 1.35, b + .055 * L / .44), (w * .32, b), (w * .45, 0), (w * .42, -tail * .6), (w * .95, -tail), (-w * .95, -tail), (-w * .42, -tail * .6)]
        S.plate(pts, [], .010, (0, DY, z), nm, "hands", .002, seg=1)
        S.cyl(.040 if nm[0] == "h" else .030, .014, (0, DY, z + .007), nm, "hands", "Z", 24, .003)

# ---- the clock room: the movement on its stand behind the dial, the shaft to the hands, weights, a ladder below
MZ0, MZ1, MY = -.16, -.62, 7.78          # the movement's front and back frames, the top of its stand
with S.part(name="clock stand", longest=1.0):
    B(-.46, .46, MY - .06, MY, MZ1 - .06, MZ0 + .06, "stud", bevel=.008)
    for sx in (-1, 1):
        for z in (MZ0 + .0, MZ1 + .0):
            P.sweep([(sx * .46, CF, z + (.06 if z == MZ0 else -.02)), (sx * .38, MY - .06, z)], .042, "", "stud", 4)
        B(sx * .43 - .025, sx * .43 + .025, CF + .28, CF + .36, MZ1, MZ0, "stud", bevel=.005)
    B(-.44, .44, CF + .28, CF + .36, MZ0 - .0, MZ0 + .05, "stud", bevel=.005)


def gear(node, x, y, z, r, n, t, mat="clockbrass", spokes=5, hub=.16):
    """a spoked wheel with teeth round (x, y), its back on z"""
    out = []
    dp = .035 * r + .004
    for i in range(n):
        for q, rr in ((0, r - dp), (.22, r), (.5, r), (.72, r - dp)):
            a = 2 * math.pi * (i + q) / n
            out.append((rr * math.cos(a), rr * math.sin(a)))
    hs = []
    r0, r1 = r * hub + .012, r * .80
    for i in range(spokes if r > .05 else 0):
        a0, a1 = 2 * math.pi * i / spokes, 2 * math.pi * (i + 1) / spokes
        w0, w1 = .10 * r / r0 * .55, .10 * r / r1 * .55
        hs.append([(r1 * math.cos(a0 + w1 + (a1 - a0 - 2 * w1) * j / 7), r1 * math.sin(a0 + w1 + (a1 - a0 - 2 * w1) * j / 7)) for j in range(8)] + [(r0 * math.cos(a1 - w0 - (a1 - a0 - 2 * w0) * j / 3), r0 * math.sin(a1 - w0 - (a1 - a0 - 2 * w0) * j / 3)) for j in range(4)])
    S.plate(out, hs, t, (x, y, z), node, mat, 0)
    S.cyl(r * hub + .010, t + .016, (x, y, z + t / 2), node, mat, "Z", 16, .002)


with S.part(name="clock frame", longest=.5):
    for z in (MZ0 - .012, MZ1 - .012):    # two cast frames with feet, a cross bar, bearings
        S.plate([(-.40, 0), (-.30, 0), (-.27, .09), (.27, .09), (.30, 0), (.40, 0), (.36, .16), (.20, .74), (.09, .92), (-.09, .92), (-.20, .74), (-.36, .16)],
                [[(-.29, .15), (-.03, .15), (-.03, .42), (-.215, .42)], [(.03, .15), (.29, .15), (.215, .42), (.03, .42)], [(-.20, .48), (-.03, .48), (-.03, .66), (-.155, .66)], [(.03, .48), (.20, .48), (.155, .66), (.03, .66)]], .024, (0, MY, z), "", "clockgreen", .004, seg=1)
    for x, y in ((-.34, .12), (.34, .12), (-.15, .80), (.15, .80)):
        S.cyl(.014, MZ0 - MZ1, (x, MY + y, (MZ0 + MZ1) / 2), "", "clockgreen", "Z", 12, .001)
    zb = MZ1 - .012                        # the pendulum's cock: a foot screwed to the back frame, two cheeks, a pin that the rod hangs from
    B(-.055, .055, MY + .775, MY + .905, zb - .010, zb, "clockgreen", bevel=.002)
    for sx in (-1, 1):
        S.plate([(-zb + .008, MY + .79), (-zb + .008, MY + .90), (-zb + .070, MY + .918), (-zb + .104, MY + .918), (-zb + .110, MY + .885), (-zb + .080, MY + .872)], [], .007, (sx * .0255 - .0035, 0, 0), "", "clockgreen", .001, [("Y", 90)], seg=1)
        for v in (.795, .885):
            S.cyl(.007, .006, (sx * .042, MY + v, zb - .013), "", "steel", "Z", 8, 0)
    S.cyl(.006, .070, (0, MY + .90, MZ1 - .10), "", "steel", "X", 10, 0)
    for x in (-.17, .17):                  # the bearings of the two winding drums
        for z in (MZ0 - .012, MZ1 - .012):
            S.cyl(.030, .030, (x, MY + .30, z + .012), "", "clockbrass", "Z", 16, .003)
nodes = [("great wheel", -.17, MY + .30, -.24, .155, 54, .016), ("strike wheel", .17, MY + .30, -.24, .155, 54, .016), ("minute wheel", 0, DY, -.30, .105, 44, .012), ("escape wheel", 0, MY + .74, -.50, .062, 30, .008), ("strike pinion", .15, MY + .575, -.36, .080, 48, .010)]
for nm, x, y, z, r, k, t in nodes:
    S.node(nm, (x, y, z))
    with S.part(name=nm, longest=.4):
        gear(nm, x, y, z, r, k, t, spokes=6 if r > .1 else 4)
        S.cyl(.008, MZ0 - MZ1 - .02, (x, y, (MZ0 + MZ1) / 2), nm, "steel", "Z", 10, .001)
        if r > .15:                        # the drum with its steel rope
            S.cyl(.062, .22, (x, y, z - .125), nm, "clockbrass", "Z", 26, .003)
            for i in range(9):
                S.lathe([(.062, -.007), (.071, -.004), (.071, .004), (.062, .007)], (x, y, z - .045 - .020 * i), nm, "cable", "Z", 14)
S.node("strike fan", (.10, MY + .80, -.45))
with S.part(name="strike fan", longest=.4):
    for s in (-1, 1):
        S.box(.10, .055, .003, (.10 + s * .062, MY + .80, -.45), "strike fan", "steel", .001, [("X", s * 40)], 1)
    S.cyl(.007, .30, (.10, MY + .80, -.45), "strike fan", "steel", "Z", 10, .001)
S.node("pendulum", (0, MY + .90, MZ1 - .10), alone=True)
with S.part(name="pendulum", longest=.6):
    P.sweep([(0, MY + .90, MZ1 - .10), (0, CF + .24, MZ1 - .10)], .011, "pendulum", "stud", 8)
    S.lathe([(0, -.030), (.07, -.026), (.105, -.010), (.112, 0), (.105, .010), (.07, .026), (0, .030)], (0, CF + .32, MZ1 - .10), "pendulum", "clockbrass", "Z", 32)
    S.cyl(.010, .05, (0, CF + .19, MZ1 - .10), "pendulum", "steel", "Y", 10, .002)
with S.part(name="minute shaft", longest=.6):
    S.cyl(.012, DZF + .05 - MZ0, (0, DY, (DZF + .05 + MZ0) / 2), "", "steel", "Z", 12, .001)
    S.cyl(.055, .03, (0, DY, TZ - TT - .045), "", "clockbrass", "Z", 24, .004)
    S.cyl(.48, .020, (0, DY, TZ - TT + .02), "", "stud", "Z", 40, .003)           # the round boards behind the dial
    B(-.62, .62, DY - .06, DY + .06, TZ - TT - .030, TZ - TT - .001, "stud", bevel=.005)
with S.part(name="clock weights", longest=.6):
    for x, z in ((-1.02, -.35), (1.02, -.35)):
        S.lathe([(0, 0), (.095, 0), (.10, .008), (.10, .50), (.095, .508), (0, .508)], (x, CF + .62, z), "", "stoveiron", "Y", 24)
        S.lathe([(0, 0), (.012, 0), (.012, .07), (0, .07)], (x, CF + 1.128, z), "", "steel", "Y", 10)
        P.sweep([(x, CF + 1.19, z), (x, CC - .22, z)], .005, "", "cable", 6)
        s = 1 if x > 0 else -1
        P.sweep([(x - s * .13, CC - .22, z), (s * .235, MY + .30 + .02, z)], .005, "", "cable", 6)
        S.lathe([(0, -.014), (.060, -.014), (.066, -.010), (.054, 0), (.066, .010), (.060, .014), (0, .014)], (x - s * .065, CC - .21, z), "", "iron", "Z", 22)
        for d in (-.022, .022):
            B(x - s * .065 - .02, x - s * .065 + .02, CC - .24, CC - .06, z + d - .004, z + d + .004, "iron", bevel=.002)
with S.part(name="weight shaft", longest=4):     # a boarded box round each weight's whole fall, floor to pulley, with a tall sight slot to the winder's side
    Y1 = CC - .27                          # the rope leaves over the top of the inner side
    for s in (-1, 1):
        def V(p0, p1, y0, y1, z0, z1):
            B(*sorted((s * p0, s * p1)), y0, y1, z0, z1, "stud", bevel=0)
        for p in (.856, 1.180):            # the two sides, three boards each
            for i in range(3):
                V(p, p + .020, CF, Y1 if p < 1 else CC - .06, -.530 + .1215 * i, -.530 + .1215 * i + .1175)
        V(.856, 1.200, CF, CC - .06, -.168, -.148)     # the side to the dial
        V(.856, .912, CF, Y1, -.552, -.532)            # to the winder: two stiles, boards below and above the slot, a rail
        V(1.144, 1.200, CF, Y1, -.552, -.532)
        V(.914, 1.142, CF, CF + .40, -.552, -.532)
        V(.914, 1.142, CF + 1.75, Y1, -.552, -.532)
        for y in (CF + .37, CF + 1.72):
            V(.850, 1.206, y, y + .07, -.566, -.553)
        V(.850, 1.206, CF, CF + .09, -.566, -.553)
with S.part(name="clock room ceiling", longest=.8):
    B(-TI - .05, TI + .05, CC, CC + .04, TB + .05, TZ - .08, "stud", bevel=0)
    for z in (-1.7, -1.0, -.3, .35):
        B(-TI, TI, CC - .06, CC + .01, z - .05, z + .05, "joist", bevel=.006)
with S.part(name="clock room lamp", longest=1.4):
    S.cyl(.004, .5, (.55, CC - .25, -1.35), "", "ink", "Y", 6, 0)
    S.lathe([(0, .02), (.022, .02), (.024, -.05), (0, -.05)], (.55, CC - .52, -1.35), "", "brass", "Y", 14)
    S.lathe([(.013, -.05), (.018, -.07), (.032, -.10), (.034, -.125), (.022, -.152), (0, -.160)], (.55, CC - .52, -1.35), "", "globe", "Y", 14)
with S.part(name="oil can", longest=1.0):
    S.lathe([(0, 0), (.045, 0), (.046, .06), (.012, .10), (.005, .17), (0, .17)], (.34, MY, -.56), "", "tin", "Y", 16)
with S.part(name="winding crank", longest=1.0):   # it hangs on a nail in the stand
    P.sweep(P.path([(.47, CF + .62, -.40), (.49, CF + .62, -.40), (.49, CF + .42, -.40), (.58, CF + .42, -.40)], .03, 5), .011, "", "iron", 8)
with S.part(name="tool shelf", longest=1.0):
    B(-1.0, -.35 + .1, CF + .95, CF + .975, TB + TT, TB + TT + .22, "stud", bevel=.004)
    for x in (-.9, -.35):
        S.plate([(0, 0), (0, -.16), (.03, -.16), (.18, -.02), (.18, 0)], [], .02, (x, CF + .95, TB + TT), "", "stud", .002, [("Y", -90)], seg=1)
for i, (x, w, h, m) in enumerate(((-.86, .13, .10, "japan"), (-.68, .10, .14, "tin"), (-.50, .16, .07, "stud"))):
    with S.part(name=f"clock room tin {i + 1}", longest=1.0):
        B(x - w / 2, x + w / 2, CF + .975, CF + .975 + h, TB + TT + .04, TB + TT + .16, m, bevel=.004)

# the ladder from the gallery and the hatch over it
LX = -TI + PT + .10
with S.part(name="ladder", longest=1.4):
    for z in (TRAP[2] + .13, TRAP[3] - .13):
        B(LX - .02, LX + .02, GF, CF - .075, z - .035, z + .035, "stud", bevel=.005)
        for y in (GF + .5, GF + 2.3):
            B(-TI + PT, LX, y - .02, y + .02, z - .02, z + .02, "iron", bevel=.002)
    for i in range(10):
        P.sweep([(LX, GF + .28 + .28 * i, TRAP[2] + .13), (LX, GF + .28 + .28 * i, TRAP[3] - .13)], .016, "", "stud", 8)
with S.part(name="hatch frame", longest=1.0):
    x0, x1, za, zb = TRAP
    for a in ((x0, x0 + .025, za, zb), (x1 - .025, x1, za, zb), (x0 + .025, x1 - .025, za, za + .025), (x0 + .025, x1 - .025, zb - .025, zb)):
        B(a[0], a[1], CE - .01, CF - .045, a[2], a[3], "trim", bevel=.002)
    for a in ((x0 - .07, x0 + .005, za - .07, zb + .07), (x1 - .005, x1 + .07, za - .07, zb + .07), (x0 + .005, x1 - .005, za - .07, za + .005), (x0 + .005, x1 - .005, zb - .005, zb + .07)):
        if a[0] > -TI + PT or True:
            B(max(a[0], -TI + PT), a[1], CE - .020, CE + .001, a[2], a[3], "trim", bevel=.004)
S.node("hatch", ((TRAP[0] + TRAP[1]) / 2, CF + .001, TRAP[2] + .006))
with S.part(name="hatch", longest=.14):
    x0, x1, za, zb = TRAP
    B(x0 + .004, x1 - .004, CF - .043, CF - .002, za + .004, zb - .004, "door", "hatch", .003)
    B(x0 + .10, x1 - .10, CF - .062, CF - .043, za + .06, za + .14, "door", "hatch", .003)
    B(x0 + .10, x1 - .10, CF - .062, CF - .043, zb - .14, zb - .06, "door", "hatch", .003)
    P.sweep([((x0 + x1) / 2 - .06, CF - .043, zb - .20), ((x0 + x1) / 2 - .05, CF - .085, zb - .20), ((x0 + x1) / 2 + .05, CF - .085, zb - .20), ((x0 + x1) / 2 + .06, CF - .043, zb - .20)], .008, "hatch", "iron", 8)
    for x in (x0 + .12, x1 - .12):
        S.cyl(.005, .09, (x, CF + .001, za + .006), "hatch", "iron", "X", 8, .001)

# ---- the belfry: a deck, four arched sides, the bell in its iron stand, the roof with a weather arrow
MZ = (TZ + TB) / 2
EB = 12.05
with S.part(name="belfry deck", longest=1.0):
    B(-TX, TX, CC + .04, BT + .06, TB, TZ - .01, "lead", bevel=.004)
    B(-TX - .13, TX + .13, BT, BT + .07, TB - .13, TZ + .13, "granite", bevel=.015, seg=2)
with S.part(name="belfry sides", longest=1.6):
    hh = arch(0, 1.95, 10.72, 10.95, .90, 22)
    for F in (("z", TZ - .10, 1), ("z", TB + .10, -1)):
        pl(F, rect(-1.50, 1.50, BT + .07, EB), [hh], -.09, 0, "trim", bevel=.006)
    for F in (("x", -TX + .10, -1), ("x", TX - .10, 1)):
        pl(F, rect(-MZ - 1.42, -MZ + 1.42, BT + .07, EB), [[(p - MZ, q) for p, q in hh]], -.09, 0, "trim", bevel=.006)
with S.part(name="belfry trim", longest=1.2):
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 1.50, MZ + sz * 1.50
            B(x - .10, x + .10, BT + .07, EB, z - .10, z + .10, "trim", bevel=.012, seg=2)
            for y0, y1, o in ((BT + .07, BT + .20, .03), (10.62, 10.70, .025), (11.02, 11.08, .02)):
                B(x - .10 - o, x + .10 + o, y0, y1, z - .10 - o, z + .10 + o, "trim", bevel=.008)
    for F in (("z", TZ - .10, 1), ("z", TB + .10, -1), ("x", -TX + .10, -1), ("x", TX - .10, 1)):
        m = 0 if F[0] == "z" else -MZ
        bx(F, m - 1.40, m + 1.40, 10.62, 10.70, 0, .045, "trim", bevel=.010, seg=2)
        for i in range(4):
            c = m - 1.40 + 2.80 * (i + .5) / 4
            bx(F, c - .27, c + .27, 10.14, 10.52, -.005, .022, "cream2", bevel=.012)
        bx(F, m - .06, m + .06, 11.80, 12.0, 0, .05, "trim", bevel=.008)
    for y0, y1, o in ((EB, EB + .07, .06), (EB + .07, EB + .15, .13), (EB + .15, EB + .21, .22)):
        B(-1.60 - o, 1.60 + o, y0, y1, MZ - 1.60 - o, MZ + 1.60 + o, "trim", bevel=.014, seg=2)
BY2 = 11.52                               # the bell's axle
with S.part(name="bell stand", longest=1.0):
    for s in (-1, 1):
        for dz in (-1, 1):
            P.sweep([(s * .60, BT + .06, MZ + dz * .46), (s * .56, BY2 - .03, MZ + dz * .03)], .034, "", "iron", 8)
        B(s * .60 - .035, s * .60 + .035, BT + .30, BT + .36, MZ - .42, MZ + .42, "iron", bevel=.004)
        B(s * .56 - .05, s * .56 + .05, BY2 - .07, BY2 - .024, MZ - .07, MZ + .07, "iron", bevel=.005)
S.node("bell", (0, BY2, MZ))
with S.part(name="bell", longest=1.0):
    prof = [(.345, -.58), (.350, -.565), (.300, -.48), (.262, -.36), (.238, -.24), (.225, -.14), (.200, -.09), (.13, -.062), (.004, -.055), (.004, -.085), (.12, -.092), (.180, -.115), (.203, -.16), (.215, -.25), (.238, -.37), (.275, -.49), (.318, -.565), (.330, -.58)]
    S.lathe([*prof, prof[0]], (0, BY2, MZ), "bell", "bellmetal", "Y", 30)
    for y, r in ((-.50, .312), (-.47, .299), (-.17, .234)):
        P.sweep([(r * math.cos(q * math.pi / 16), BY2 + y, MZ + r * math.sin(q * math.pi / 16)) for q in range(32)], .006, "bell", "bellmetal", 6, closed=True)
    S.cyl(.020, 1.16, (0, BY2, MZ), "bell", "steel", "X", 14, .002)
    S.plate([(-.46, -.03), (.46, -.03), (.46, .03), (.24, .06), (.12, .13), (-.12, .13), (-.24, .06), (-.46, .03)], [], .10, (0, BY2, MZ - .05), "bell", "iron", .010, seg=1)
    B(-.05, .05, BY2 - .07, BY2 - .02, MZ - .045, MZ + .045, "iron", "bell", .006)
with S.part(name="bell clapper", longest=1.0):
    P.sweep([(0, BY2 - .08, MZ), (0, BY2 - .52, MZ)], .013, "bell", "iron", 8)
    S.lathe([(0, -.05), (.03, -.04), (.045, 0), (.03, .04), (0, .05)], (0, BY2 - .53, MZ), "bell", "iron", "Y", 16)
with S.part(name="bell rope pulley", longest=1.0):       # the big rope wheel beside the bell, it swings with it
    x = .43
    P.sweep([(x, BY2 + .22 * math.cos(q * math.pi / 20), MZ + .22 * math.sin(q * math.pi / 20)) for q in range(40)], .016, "bell", "iron", 8, closed=True)
    for i in range(3):
        a = math.pi * i / 3
        P.sweep([(x, BY2 - .22 * math.cos(a), MZ - .22 * math.sin(a)), (x, BY2 + .22 * math.cos(a), MZ + .22 * math.sin(a))], .010, "bell", "iron", 6)
AP = 14.15
with S.part(name="tower slates", longest=1.4):
    y0, r = EB + .21, 1.98
    c = [(-r, y0, MZ + r), (r, y0, MZ + r), (r, y0, MZ - r), (-r, y0, MZ - r)]
    for i in range(4):
        slope(c[i], c[(i + 1) % 4], (0, AP, MZ), (0, AP, MZ), 15, i * 2)
with S.part(name="tower ridges", longest=2.4):
    for q in c:
        P.sweep([(q[0], q[1] + .035, q[2]), (0, AP + .02, MZ)], .042, "", "lead", 8)
    S.lathe([(0, 0), (.09, -.05), (.10, .0), (.05, .08), (.035, .16), (.075, .23), (.10, .30), (.075, .37), (.03, .43), (.022, .50), (0, .50)], (0, AP - .02, MZ), "", "gilt", "Y", 18)
    S.cyl(.013, 1.0, (0, AP + .95, MZ), "", "iron", "Y", 10, .002)
    for ax, ch in ((0, "E"), (1, "N"), (2, "W"), (3, "S")):
        a = ax * math.pi / 2
        P.sweep([(0, AP + .66, MZ), (.30 * math.cos(a), AP + .66, MZ - .30 * math.sin(a))], .007, "", "iron", 6)
        text(ch, .15, (.36 * math.cos(a), AP + .66, MZ - .36 * math.sin(a) - .006), "", "gilt", .012)
S.node("weather arrow", (0, AP + 1.05, MZ))
with S.part(name="weather arrow", longest=1.0):
    P.sweep([(-.42, AP + 1.05, MZ), (.42, AP + 1.05, MZ)], .010, "weather arrow", "gilt", 8)
    S.plate([(.40, -.075), (.60, 0), (.40, .075), (.44, 0)], [], .010, (0, AP + 1.05, MZ - .005), "weather arrow", "gilt", .002, seg=1)
    S.plate([(-.60, -.13), (-.46, -.02), (-.20, -.02), (-.14, .0), (-.20, .02), (-.46, .02), (-.60, .13), (-.54, 0)], [], .010, (0, AP + 1.05, MZ - .005), "weather arrow", "gilt", .002, seg=1)
    S.plate([(-.36, 0), (-.05, 0), (-.05, .14), (-.18, .20), (-.36, .14)], [[(-.30, .03), (-.12, .03), (-.12, .11), (-.30, .11)]], .010, (0, AP + 1.05, MZ - .005), "weather arrow", "gilt", .002, seg=1)
    S.lathe([(0, -.05), (.022, -.04), (.03, 0), (.022, .04), (.012, .06), (.02, .10), (0, .13)], (0, AP + 1.05, MZ), "weather arrow", "gilt", "Y", 14)
