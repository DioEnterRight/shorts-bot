"""fishing_boat_gear.py: loose and working gear on the deck of fishing_boat: steering wires, deck pump, bitts, samson post, anchor with its chain, net with floats, rope coils, dan buoys, fish boxes, fenders, bucket, the painted letters' sheet."""
import math
import random

import shapes as S
import ward_parts as P
import fishing_boat_lines as L
from fishing_boat_hull import RAIL
from fishing_boat_kit import PI, V, _mesh, bar, boards, chain, coil, flange, heads, loft, pipe, sheet, side, skin, slab, span, pole

D = L.deck
BLOCK = (-4.95, 3.10, .93)          # the block on each quarter the steering wire runs round


def fish_box(N, x, y, z, turn, fish=False, seed=1, w=.62, d=.40, h=.19):
    """a fish box: thin boards nailed to corner battens, two grips; with ice and fish in it, each a mesh of its own"""
    from mathutils import Matrix
    S.node(N, (x, y, z))
    t, k = .013, len(S.PARTS)
    with S.part(name=N, longest=.5):
        boards([(w, t, d / 4 - .006, (0, t / 2, -d / 2 + d / 4 * (i + .5))) for i in range(4)]
               + [(w, h / 2 - .006, t, (0, h / 4 + h / 2 * j, s * (d / 2 + t / 2))) for s in (1, -1) for j in (0, 1)]
               + [(t, h / 2 - .006, d, (s * (w / 2 - t / 2), h / 4 + h / 2 * j, 0)) for s in (1, -1) for j in (0, 1)]
               + [(.03, h - .012, .03, (s * (w / 2 - t - .015), h / 2, e * (d / 2 - .015))) for s in (1, -1) for e in (1, -1)]
               + [(.022, .030, .20, (s * (w / 2 + .011), h * .72, 0)) for s in (1, -1)], N, "box_wood", 0)
    if fish:
        g = random.Random(seed)
        with S.part(name=f"{N} ice", longest=.12):
            nx, nz = 10, 7
            skin([[((i / nx - .5) * (w - .03), h * .46 + .018 * g.random(), (j / nz - .5) * (d - .004)) for j in range(nz + 1)] for i in range(nx + 1)], [[(i * .05, j * .05) for j in range(nz + 1)] for i in range(nx + 1)], lambda c: (0, 1, 0), N, "ice", smooth=False)
        catch([(g.uniform(-w / 2 + .16, w / 2 - .16), h * .50 + .012 * i, g.uniform(-d / 2 + .10, d / 2 - .10), g.uniform(-30, 30) + (180 if i % 2 else 0), .29 * g.uniform(.85, 1.0), g.random() < .72) for i in range(8)], N, f"{N} fish", seed)
    m = Matrix.Translation(V((x, y, z))) @ Matrix.Rotation(turn * PI / 180, 4, "Y")
    for q in S.PARTS[k:]:
        q[0].data.transform(m)


def catch(L_, node, name, seed=1):
    """fish: (x, y, z, turn, length, flat): plaice lie flat, cod on their sides"""
    import bmesh
    g = random.Random(seed * 7)
    for flat in (True, False):
        A = [q for q in L_ if q[5] == flat]
        if not A:
            continue
        bm = bmesh.new()
        lay = bm.loops.layers.uv.new("UVMap")
        m = 8
        prof = [(0, .02), (.06, .10), (.16, .20 if flat else .115), (.30, .30 if flat else .135), (.46, .33 if flat else .125), (.62, .27 if flat else .095), (.76, .14 if flat else .055), (.85, .055 if flat else .030), (.92, .09 if flat else .07), (1.0, .13 if flat else .105)]
        for x, y, z, turn, ln, _ in A:
            ca, sa = math.cos(turn * PI / 180), math.sin(turn * PI / 180)
            tilt, roll = g.uniform(-.06, .06), g.uniform(-.08, .08)
            R = []
            for u, w in prof:
                th = (.045 if flat else .055) * math.sin(PI * min(1, u * 1.12)) ** .6 if .001 < u < .86 else .006
                ring = []
                for k in range(m):
                    a = 2 * PI * k / m
                    px, pz, py = (u - .5) * ln, w * ln * math.cos(a), max(.0025, th * ln) * math.sin(a)
                    py += px * tilt + pz * roll
                    ring.append(bm.verts.new((x + px * ca + pz * sa, y + py + .010, z - px * sa + pz * ca)))
                R.append((ring, u))
            vv = lambda kk: .5 + .49 * math.cos(2 * PI * kk / m)
            for (r0, u0), (r1, u1) in zip(R, R[1:]):
                for k in range(m):
                    f = bm.faces.new([r0[k], r0[(k + 1) % m], r1[(k + 1) % m], r1[k]])
                    for lp, (uu, kk) in zip(f.loops, ((u0, k), (u0, k + 1), (u1, k + 1), (u1, k))):
                        lp[lay].uv = (uu, (.5 if k < m / 2 else 0) + .5 * vv(kk))      # upper half of the picture = the side that lies up
            bm.faces.new(R[0][0])
            bm.faces.new(R[-1][0][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        with S.part(name=name + (" flat" if flat else " round"), longest=.3):
            S._add(_mesh(bm), node, "plaice" if flat else "cod", uv="strip", angle=70)


def floats(L_, node, mat, name):
    with S.part(name=name):
        for x, y, z, r in L_:
            S.lathe([(0, -r), (r * .5, -r * .87), (r * .87, -r * .5), (r, 0), (r * .87, r * .5), (r * .5, r * .87), (0, r)], (x, y, z), node, mat, "Y", 14)


def build():
    # ── steering wires: each from the block on the quarter to the tiller's end, drawn 1 m long and set by the module ──
    for s, nm in ((1, "right"), (-1, "left")):
        bx, by, bz = BLOCK[0], BLOCK[1], s * BLOCK[2]
        N = S.node(f"steering wire {nm}", (bx, by, bz), alone=True)
        with S.part(name=f"steering wire {nm}"):
            P.sweep([(bx, by, bz), (bx - 1, by, bz)], .006, N, "wire", 6)
        with S.part(name="steering block"):
            zi = s * (BLOCK[2] + .035)
            for e in (1, -1):
                S.lathe([(0, 0), (.042, 0), (.050, .006 * e), (.050, .012 * e), (0, .016 * e)], (bx, by + e * .013, bz), "", "galv", "Y", 18)
            S.cyl(.038, .022, (bx, by, bz), "", "bronze", "Y", 18, .002)
            zb = L.beam(bx) - .05
            boards([span(bx - .035, bx + .035, by - .028, by + .028, s * (BLOCK[2] + .030), s * zb)], "", "galv", .004)
        with S.part(name="steering lead", longest=.8):
            pts = [(bx, by, s * (BLOCK[2] + .036))] + [(x, by - .10 * (x - bx) / 1.9, s * min(L.beam(x) - .16, .966 + (x - bx) * .10)) for x in (-4.4, -3.9)] + [(-3.55, 2.94, s * 1.0), (-3.12, 2.92, s * .62), (-3.0, 2.92, s * .60)]
            P.sweep(pts, .006, "", "wire", 6)
            S.lathe([(.008, 0), (.024, 0), (.026, .004), (.020, .010), (.008, .012)], (-3.041, 2.92, s * .605), "", "brass", "X", 16, rot=[("Y", 180)])
    # ── deck pump: a barrel, a spout, a lever ──
    x, z = -3.42, -1.24
    y = D(x, z)
    with S.part(name="deck pump"):
        S.lathe([(0, 0), (.115, 0), (.118, .004), (.115, .018), (.072, .022), (.066, .030), (.066, .46), (.080, .468), (.080, .492), (.066, .498), (.030, .505), (.020, .53), (0, .53)], (x, y - .003, z), "", "winch_paint", "Y", 28)
        P.sweep(P.path([(x + .05, y + .38, z), (x + .19, y + .38, z), (x + .21, y + .30, z)], .04, 4), .028, "", "winch_paint", 12)
        heads([((x + .095 * math.cos(a), y + .015, z + .095 * math.sin(a)), (0, 1, 0)) for a in (.8, 2.4, 3.9, 5.5)], .012, "", "galv")
        boards([span(x - .10, x - .07, y + .49, y + .60, z - .022, z - .010), span(x - .10, x - .07, y + .49, y + .60, z + .010, z + .022)], "", "winch_paint", .003)
    N = S.node("deck pump handle", (x - .085, y + .575, z))
    with S.part(name="deck pump handle"):
        P.sweep([(x + .01, y + .575, z), (x - .085, y + .575, z), (x - .45, y + .66, z), (x - .62, y + .67, z)], [.010, .013, .011, .010], N, "galv", 10)
        pole([(x - .53, y + .667, z), (x - .66, y + .672, z)], .016, N, "ash", 12)
        S.cyl(.008, .060, (x - .085, y + .575, z), N, "galv", "Z", 10, .001)
    # ── bitts aft, samson post and mooring bitts forward ──
    with S.part(name="bollard"):
        for bx in (-4.75, 4.05):
            for s in (1, -1):
                zz = s * (L.beam(bx) - .36)
                yy = D(bx, zz)
                boards([span(bx - .20, bx + .20, yy - .012, yy + .022, zz - .075, zz + .075)], "", "winch_paint", .006)
                for q in (-.105, .105):
                    S.lathe([(.056, 0), (.050, .02), (.046, .06), (.046, .19), (.060, .215), (.062, .235), (.050, .246), (0, .250)], (bx + q, yy + .015, zz), "", "winch_paint", "Y", 22)
                heads([((bx + a, yy + .022, zz + b), (0, 1, 0)) for a in (-.18, .18) for b in (-.055, .055)], .011, "", "galv")
    with S.part(name="samson post"):
        x = 4.72
        y = D(x)
        boards([span(x - .075, x + .075, 2.55, y + .52, -.075, .075)], "", "rail_wood", .014, 2)
        P.sweep([(x, y + .33, -.23), (x, y + .33, .23)], .020, "", "galv", 12)
        boards([span(x - .080, x + .080, y + .43, y + .455, -.080, .080)], "", "galv", .003)
    # ── the anchor lies on two chocks, its chain goes over the post into the pipe of the locker ──
    ax, az = 4.02, 0.0
    y = D(4.1)
    N = S.node("anchor", (ax, y, az))
    with S.part(name="anchor"):
        a0, a1 = V((3.88, y + .085, .34)), V((4.50, y + .085, .20))      # crown, ring end
        d = (a1 - a0).normalized()
        n = d.cross(V((0, 1, 0))).normalized()
        P.sweep([a0, a0.lerp(a1, .5), a1], [.026, .022, .019], N, "galv", 12)
        for s in (1, -1):       # the arms lie nearly flat on the deck
            u = (n * s + V((0, .10 * s + .02, 0))).normalized()
            q = [a0 + u * (.27 * math.sin(t)) + d * (.27 * (1 - math.cos(t))) for t in (0, .35, .7, 1.05)]
            P.sweep(q, [.026, .024, .020, .014], N, "galv", 10)
            c, f = q[-1], (q[-1] - q[-2]).normalized()
            h = f.cross(V((0, 1, 0))).normalized()
            m = V((0, 1, 0))
            loft([[c - f * .10 + m * b + f.cross(m) * a for a, b in ((-.008, -.012), (.008, -.012), (.008, .012), (-.008, .012))], [c - f * .06 + m * b * 1 + f.cross(m) * a for a, b in ((-.008, -.055), (.008, -.055), (.008, .055), (-.008, .055))], [c + f * .05 + m * b + f.cross(m) * a for a, b in ((-.004, -.008), (.004, -.008), (.004, .008), (-.004, .008))]], N, "galv", bevel=.002)
        st = a0.lerp(a1, .86)
        P.sweep([st + V((0, -.055, 0)) + n * -.24, st + n * -.12, st + n * .12, st + V((0, -.055, 0)) * 0 + n * .24], .015, N, "galv", 10)
        P.sweep([a1 + d * .040 + d * .042 * math.cos(t) + V((0, 1, 0)) * .042 * math.sin(t) for t in [2 * PI * i / 18 for i in range(18)]], .009, N, "galv", 8, closed=True)
    with S.part(name="anchor chock"):
        for q in (.16, .70):
            c = a0.lerp(a1, q)
            boards([(.09, .075, .13, (c.x, D(c.x, c.z) + .024, c.z), (0, 13, 0))], "", "rail_wood", .008)
    with S.part(name="anchor chain"):
        e = a1 + d * .09
        yy = lambda x, z: D(x, z) + .020
        chain([e, (4.62, yy(4.62, .22), .22), (4.86, yy(4.86, .20), .20), (4.98, yy(4.98, .08), .08), (4.94, yy(4.94, -.10), -.10), (4.80, yy(4.8, -.22), -.22), (4.60, yy(4.6, -.25), -.25), (4.47, yy(4.47, -.22) + .06, -.22), (4.42, yy(4.42, -.22) + .02, -.22), (4.42, yy(4.42, -.22) - .10, -.22)], .0085)
    with S.part(name="chain pipe"):
        P.ring([(.040, -.05), (.072, -.004), (.072, .006), (.056, .030), (.046, .030), (.040, .010)], (4.42, D(4.42, .22), -.22), "", "galv", "Y", 20)
    # ── the net: a heap of tarred twine on the port quarter, head rope with cork floats and glass balls on it ──
    N = S.node("net heap", (-4.35, D(-4.35, -.75), -.78))
    g = random.Random(11)
    wob = [(g.uniform(2, 9), g.uniform(2, 9), g.uniform(0, 6.3), g.uniform(.010, .030)) for _ in range(9)]

    def heap(u, v):
        a, r = 2 * PI * u, v
        x, z = -4.32 + .62 * r * math.cos(a) * (1 + .10 * math.sin(3 * a)), -.80 + .40 * r * math.sin(a) * (1 + .08 * math.sin(2 * a + 1))
        h = .40 * (1 - r ** 2.6) ** .9 if r < 1 else 0
        h += sum(c * math.sin(p * 3 * (x + 4) + f) * math.sin(q * 3 * z + f * 2) for p, q, f, c in wob) * min(1, 3 * (1 - r)) * (1 if r > .02 else 1)
        return (x, D(x, z) + .006 + max(0, h), z)
    with S.part(name="net heap", longest=.3):
        nu, nv = 56, 14
        skin([[heap(i / nu, .02 + .98 * j / nv) for j in range(nv + 1)] for i in range(nu + 1)], [[(heap(i / nu, .02 + .98 * j / nv)[0] * 1.0, heap(i / nu, .02 + .98 * j / nv)[2] + .6 * heap(i / nu, .02 + .98 * j / nv)[1]) for j in range(nv + 1)] for i in range(nu + 1)], lambda c: (c.x + 4.32, .5, c.z + .8), N, "net")
        skin([[heap(i / nu, .02 * q) for q in (0.05, 1)] for i in range(nu + 1)], [[(i * .01, q * .02) for q in (0, 1)] for i in range(nu + 1)], lambda c: (0, 1, 0), N, "net")
    ways = []
    for k, (r0, ph, tu) in enumerate(((.78, .4, 1.15), (.48, 2.2, 1.3))):
        ways.append([heap(((ph + 2 * PI * tu * i / 40) / (2 * PI)) % 1, r0 + .10 * math.sin(i * .7 + k)) for i in range(41)])
    with S.part(name="net head rope", longest=.6):
        for w in ways:
            P.sweep([(x, y + .016, z) for x, y, z in w], .010, N, "rope", 6, uv="strip")
    with S.part(name="cork float"):
        for w in ways:
            for i in range(2, 39, 4):
                a, b = V(w[i]), V(w[i + 1])
                d = (b - a).normalized()
                P.sweep([a + V((0, .022, 0)) - d * .040, a + V((0, .022, 0)) - d * .034, a + V((0, .022, 0)) + d * .034, a + V((0, .022, 0)) + d * .040], [.024, .033, .033, .024], N, "cork", 9)
    bl = [heap(q, r) for q, r in ((.08, .62), (.24, .70), (.42, .66), (.60, .55), (.78, .74))]
    floats([(x, y + .050, z, .063) for x, y, z in bl], N, "float_glass", "glass float")
    with S.part(name="float net"):
        for x, y, z in bl:
            for t in (0, PI / 3, 2 * PI / 3):
                P.sweep([(x + .0655 * math.cos(q) * math.cos(t), y + .050 + .0655 * math.sin(q), z + .0655 * math.cos(q) * math.sin(t)) for q in [2 * PI * i / 12 for i in range(12)]], .003, N, "rope", 4, closed=True, uv="strip")
    # ── ropes laid down, dan buoys, bucket, boxes, fenders ──
    for i, (x, z, r, tn, ly) in enumerate(((-3.70, 1.06, .36, 6, 3), (-4.55, .72, .27, 4, 3), (.42, -1.38, .22, 5, 2))):
        N = S.node(f"rope coil {i + 1}", (x, D(x, z), z))
        with S.part(name=f"rope coil {i + 1}", longest=.8):
            coil((x, D(x, z) - .004, z), r, .013, tn, ly, N, "rope" if i else "rope_dark", 5, 20, i + 3)
    for i in (1, 2):
        N = S.node(f"dan buoy {i}", (-1.0, 3.0, 1.62))
        z, y = 1.655 - .085 * (i - 1), RAIL(-1.5) + .055
        with S.part(name=f"dan buoy {i} pole", longest=.8):
            pole([(-3.0 + .25 * i + q, y, z) for q in (0, .9, 1.8, 2.7)], [.014, .016, .016, .012], N, "ash", 10)
        with S.part(name=f"dan buoy {i} float"):
            c = -2.20 + .42 * i
            P.sweep([(c + q, y, z) for q in (-.14, -.135, -.06, .06, .135, .14)], [.030, .055, .064, .064, .055, .030], N, "cork", 14)
        with S.part(name=f"dan buoy {i} flag", longest=.15):
            c = -.62 + .25 * i
            P.surface(lambda u, v, c=c: (c + .30 * u, y - .018 - .24 * v * (1 - .1 * math.sin(3 * u)), z + .020 * math.sin(6 * u + 2 * v + i) * v * (-1 if i > 1 else 1)), 10, 8, .002, N, "red_cloth" if i == 1 else "black_cloth", uv=lambda u, v: (u * .3, v * .24))
    with S.part(name="dan buoy crutch"):
        for x in (-2.45, -.75):
            yb = RAIL(x)
            P.sweep([(x, yb + .033, 1.76), (x, yb + .033, 1.51)], .008, "", "galv", 8)
            for q in (1.515, 1.612, 1.70):
                P.sweep([(x, yb + .033, q), (x, yb + .095, q)], .006, "", "galv", 6)
    x, z = -3.20, -1.24
    N = S.node("bucket", (x, D(x, z), z))
    with S.part(name="bucket"):
        y = D(x, z) - .004
        S.lathe([(0, .012), (.098, .012), (.100, 0), (.104, 0), (.142, .255), (.147, .262), (.142, .266), (.137, .258), (.100, .016), (0, .016)], (x, y, z), N, "galv", "Y", 32)
        P.sweep([(x + .145 * math.cos(t), y + .245 - .105 * math.sin(t) * .25, z + .155 * math.sin(t)) for t in [PI * i / 16 for i in range(17)]], .004, N, "galv", 6)
        for s in (1, -1):
            boards([span(x + s * .135, x + s * .150, y + .222, y + .262, z - .018, z + .018)], N, "galv", .002)
    b = [("fish box 1", -.16, -1.42, 4, 0), ("fish box 2", -.14, -1.42, -3, 0), ("fish box 3", -.17, -1.41, 2, 1), ("fish box 4", 2.62, 1.14, 88, 0)]
    for i, (nm, x, z, t, f) in enumerate(b):
        y = D(x, abs(z) - .2) - .002 + (.192 * i if i < 3 else 0)
        fish_box(nm, x, y, z, t, bool(f), 5)
    for i, (x, s) in enumerate(((-2.6, 1), (.9, 1), (-2.6, -1), (.9, -1))):
        N = S.node(f"fender {i + 1}", (x, RAIL(x), s * L.beam(x)))
        z = s * (L.beam(x) + .155)
        y = L.sheer(x) - .16
        with S.part(name=f"fender {i + 1}"):
            R = [(-.225, .030), (-.20, .062), (-.12, .078), (0, .082), (.12, .078), (.20, .062), (.225, .030)]
            P.sweep([(x, y + q, z) for q, _ in R], [r for _, r in R], N, "rope_dark", 16, uv="strip")
            zi = s * (L.beam(x) + .047 + .035)
            P.sweep(P.path([(x, y + .22, z), (x, RAIL(x) + .02, s * (L.beam(x) + .095)), (x, RAIL(x) + .034, s * (L.beam(x) + .03)), (x, RAIL(x) + .034, s * (L.beam(x) - .09)), (x, RAIL(x) - .10, s * (L.beam(x) - .105))], .02, 3), .009, N, "rope", 6, uv="strip")
    # ── the sheet the letters are painted on: it follows the planks of both bows ──
    with S.part(name="registration", longest=.4):
        for s in (1, -1):
            g_, uv = [], []
            for i in range(17):
                x = 3.12 + 1.42 * i / 16
                row, u = [], []
                for j in range(7):
                    y = L.sheer(x) - .60 + .40 * j / 6
                    row.append((x, y, s * (L.hw(x, y, -.0025))))
                    u.append((i / 16 if s > 0 else 1 - i / 16, j / 6))
                g_.append(row)
                uv.append(u)
            skin(g_, uv, lambda c, s=s: (0, 0, s), "", "letters")
