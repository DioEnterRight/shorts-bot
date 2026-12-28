"""bombay_taxi.py: the black and yellow taxi of Bombay in the 1970s and 1980s: a small four-door saloon of the 1960s, 3.93 m long. Nose at +X, the driver sits on the +Z side (right-hand drive).
The body is one skin: skin(x, s) runs from the sill (s = 0) up the side, over the shoulder to the middle line (s = 1). Every panel (wing, door, bonnet, boot lid) is cut out of it as a patch with a real gap and thickness.
Output bombay_taxi_mesh.js; module lib/hi/props/bombay_taxi.js."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S
import ward_parts as P
import ward2_parts as Q
from mathutils import Vector

OUT = Path(sys.argv[-1])
S.reset()
RAD = math.pi / 180
NOSE, TAIL, W2 = 1.905, -1.905, .725            # the skin's ends (bumpers stand outside), half the width
AX, WR, TRACK = (1.170, -1.170), .290, .612     # axles (wheelbase 2.34), wheel radius, half the track
SILL, BELT = .235, .880


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def table(rows, x):
    """smooth values between the rows [(x, a, b ...)], x rising"""
    if x <= rows[0][0]:
        return rows[0][1:]
    for p, q in zip(rows, rows[1:]):
        if x <= q[0]:
            t = ease((x - p[0]) / (q[0] - p[0])) * .5 + (x - p[0]) / (q[0] - p[0]) * .5
            return tuple(lerp(a, b, t) for a, b in zip(p[1:], q[1:]))
    return rows[-1][1:]


# along the car: half width, height of the middle line of bonnet or boot, height of the shoulder
LONG = [(-1.905, .640, .800, .770), (-1.840, .690, .860, .835), (-1.70, .712, .900, .872), (-1.10, .725, .930, .890), (-.40, .728, .930, .885), (.60, .726, .940, .880), (1.10, .718, .915, .868), (1.60, .706, .872, .842), (1.80, .690, .835, .812), (1.905, .640, .770, .750)]
SIDE = [(0, 0), (.10, .055), (.24, .100), (.48, .125), (.72, .120), (.90, .085), (1, .035)]      # from the sill up to the shoulder: how far the side stands out over its foot (the car's body is a little barrelled)


def skin(x, s):
    w, top, sh = table(LONG, x)
    if s <= .56:                      # the side
        k = s / .56
        y = lerp(SILL, sh - .070, k)
        z = w - .125 + table([(a, b) for a, b in SIDE], k)[0]
        return Vector((x, y, z))
    z0, y0 = w - .125 + .035, sh - .070
    if s <= .70:                      # the shoulder, a round edge
        a = (s - .56) / .14 * 90 * RAD
        return Vector((x, y0 + .060 * math.sin(a), z0 - .075 * (1 - math.cos(a))))
    k = min(1.0, max(0.0, (s - .70) / .30))               # bonnet, scuttle or boot: a flat crown
    z = (z0 - .075) * (1 - k)
    return Vector((x, lerp(y0 + .060, top, 1 - (1 - k) ** 2.2), z))


def patch(outline, name, node="", mat="black", thick=.012, side=1, holes=(), step=.045, f=skin, bevel=.0022, longest=.09, out_=None):
    """a piece of the skin: its outline [(x, s)] is filled, cut into a grid, laid on the skin, thickened inwards; side -1 = the other side of the car"""
    cu = bpy.data.curves.new("p", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    for pts in [outline, *holes]:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new("p", cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_limit(bm, angle_limit=.5 * RAD, verts=bm.verts, edges=bm.edges)
    xs, ys = [p[0] for p in outline], [p[1] for p in outline]
    for lo, hi, no, st in ((min(xs), max(xs), (1, 0, 0), step), (min(ys), max(ys), (0, 1, 0), step * .55)):
        n = max(2, math.ceil((hi - lo) / st))
        for i in range(1, n):
            c = lo + (hi - lo) * i / n
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7, plane_co=(c * no[0], c * no[1], 0), plane_no=no)
    e = 1e-3
    front = {}
    for v in bm.verts:
        a, b = v.co.x, v.co.y
        p = f(a, b)
        n = (f(a + e, b) - f(a - e, b)).cross(f(a, b + e) - f(a, b - e))
        front[v] = (p, n.normalized() if n.length > 1e-12 else Vector((0, 1, 0)))
    out = bmesh.new()
    mid = f(sum(xs) / len(xs), sum(ys) / len(ys))
    want = Vector(out_) if out_ else Vector((0, mid.y - .55, mid.z)) if f is skin else None
    A, C = {}, {}
    for v, (p, n) in front.items():
        if want is not None and n.dot(want) < 0:
            n = -n
        q = p - n * thick
        A[v], C[v] = out.verts.new((p.x, p.y, p.z * side)), out.verts.new((q.x, q.y, q.z * side))
    for fc in bm.faces:
        out.faces.new([A[v] for v in fc.verts])
        out.faces.new([C[v] for v in fc.verts][::-1])
    for ed in bm.edges:
        if len(ed.link_faces) == 1:
            a, b = ed.verts
            out.faces.new([A[a], A[b], C[b], C[a]])
    bm.free()
    with S.part(name=name, longest=longest):
        return S._add(S._from_bm(out), node, mat, bevel, 2, angle=55)


def bar(pts, rs, node, mat, seg=12, step=.08):
    """a round bar whose thickness changes along it, cut into short steps"""
    q, r = [], []
    for (a, b), (ra, rb) in zip(zip(pts, pts[1:]), zip(rs, rs[1:])):
        n = max(1, math.ceil((Vector(b) - Vector(a)).length / step))
        for i in range(n):
            q.append(tuple(Vector(a).lerp(Vector(b), i / n)))
            r.append(lerp(ra, rb, i / n))
    P.sweep([*q, tuple(pts[-1])], [*r, rs[-1]], node, mat, seg)


def rect(x0, x1, s0, s1, r=.0):
    if not r:
        return [(x0, s0), (x1, s0), (x1, s1), (x0, s1)]
    rs = r * .75
    out = []
    for cx, cs, a0 in ((x1 - r, s0 + rs, -90), (x1 - r, s1 - rs, 0), (x0 + r, s1 - rs, 90), (x0 + r, s0 + rs, 180)):
        out += [(cx + r * math.cos((a0 + 90 * i / 5) * RAD), cs + rs * math.sin((a0 + 90 * i / 5) * RAD)) for i in range(6)]
    return out


def arch(cx, r):
    """the wheel arch as (x, s) points on the side, from its rear foot over the top to its front foot"""
    pts = []
    for i in range(19):
        a = math.pi * (1 - i / 18)
        y = WR + r * math.sin(a) * 1.02
        x = cx + r * math.cos(a)
        w, top, sh = table(LONG, x)
        pts.append((x, max(0, (y - SILL) / (sh - .070 - SILL) * .56)))
    return pts


GAP = .0035
HZ = W2 + .003                   # the doors' hinge line stands just outside the widest place of the side: every point of a door then swings back from the wing ahead of it, none into it
SB = .665                       # how high on the skin the doors reach (into the shoulder)
D1, D2, D3 = .560, -.215, -.960     # the doors' cuts: front of the front door, between the doors, behind the rear door
for sd, tag in ((1, "right"), (-1, "left")):
    # front wing: from the door to the nose, with its arch and the round lamp's hole in the nose (the lamp sits on the front panel)
    patch([(D1 + GAP, 0), *arch(AX[0], .335), (NOSE, .060), (NOSE, .725), (D1 + GAP, .725)], f"front wing {tag}", side=sd)
    patch([(TAIL, .060), *arch(AX[1], .325), (D3 - GAP + .152, 0), (D3 - GAP + .152, .10), (D3 - GAP - .006, .30), (D3 - GAP - .002, .725), (TAIL, .725)], f"rear wing {tag}", side=sd)
    with S.part(name=f"jamb {tag}"):      # behind the gap ahead of the front door
        P.sweep([(q.x, q.y, sd * (q.z - .036)) for q in (skin(D1 + .018, k) for k in (0, .12, .25, .40, .53, .62))], .015, "", "black", 8)
    # the sill under the doors
    with S.part(name=f"sill {tag}"):
        P.sweep([(x, SILL - .032, sd * (W2 - .130)) for x in (D3 + .20, D3 + .5, 0, .4, D1 + .02)], .026, "", "black", 12)
    # the doors
    for nm, x0, x1 in (("front", D2 + GAP, D1 - GAP), ("rear", D3 + GAP, D2 - GAP)):
        hinge = x1
        nd = S.node(f"{nm} door {tag}", (hinge, .60, sd * HZ))
        ol = rect(x0, x1, .012, SB) if nm == "front" else [(x0 + .164, .012), (x1, .012), (x1, SB), (x0, SB), (x0, .335), (x0 + .164, .115)]
        patch(ol, f"{nm} door {tag}", nd, side=sd)
        # its inner card, 5 cm in, with an arm rest, a handle and a winder
        inn = [(a + (.030 if a < (x0 + x1) / 2 else -.045), max(.05, min(.60, b))) for a, b in ol]
        patch(inn, f"{nm} door card {tag}", nd, "vinyl_red", .010, sd, f=lambda x, s: skin(x, s) - Vector((0, 0, .052)), bevel=0)
        for a, b in zip(ol, ol[1:] + ol[:1]):      # the rim that closes the two skins
            n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / .12))
            for i in range(n):
                p0, p1 = (skin(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)) for k in (i, i + 1))
                cx, cs = (x0 + x1) / 2, .33
                step_ = .020 if nm == "rear" and a[1] <= .34 and b[1] <= .34 and max(a[0], b[0]) <= x0 + .165 else 0      # the rear door's cut-out over the wheel
                p0, p1 = (Vector((max(x0 + .020, min(x1 - .028, p.x + step_)), p.y + (.6 - p.y) * .012, p.z - .030)) for p in (p0, p1))
                P.sweep([(p0.x, p0.y, sd * p0.z), (p1.x, p1.y, sd * p1.z)], .0135, nd, "black", 6)
        xm, zi = (x0 + x1) / 2, W2 - .100
        S.box(.26, .035, .045, (xm - .05, .665, sd * (zi - .012)), nd, "vinyl_red", .012)
        S.lathe([(0, 0), (.016, 0), (.018, .008), (.010, .016), (0, .018)], (xm + .16, .60, sd * (zi + .002)), nd, "chrome", "Z", 18, rot=[("Y", 180)] if sd > 0 else [])
        P.sweep([(xm + .16, .60, sd * (zi - .012)), (xm + .115, .575, sd * (zi - .016)), (xm + .085, .560, sd * (zi - .018))], .0055, nd, "chrome", 8)
        S.lathe([(0, 0), (.011, 0), (.012, .016), (.008, .022), (0, .022)], (xm + .085, .560, sd * (zi - .018)), nd, "bakelite", "Z", 14, rot=[("Y", 180)] if sd > 0 else [])
        # outside: the handle with its push button
        h = skin(x0 + .085, .53)
        P.sweep([(x0 + .045, h.y, sd * (h.z + .002)), (x0 + .052, h.y, sd * (h.z + .026)), (x0 + .100, h.y, sd * (h.z + .030)), (x0 + .150, h.y, sd * (h.z + .026)), (x0 + .157, h.y, sd * (h.z + .002))], .0075, nd, "chrome", 10)
        # the window: a frame round the glass, its top follows the roof, and the pane
        yb = skin(xm, SB).y

        def pane(x, k, d=0.0):
            """a point of the side window: k 0 = the belt, 1 = the roof's gutter; it leans inwards"""
            return (x, lerp(yb, 1.350 - .028 * ((x + .24) / .6) ** 2, k), sd * (lerp(W2 - .053, .586, k) - d))
        if nm == "front":
            xt0, xt1 = x0 + .012, x1 - .235
        else:
            xt0, xt1 = x0 + .185, x1 - .012
        xb1 = x1 - .012
        fr = [(x0 + .012, 0), (xt0, 1), (xt1, 1), (xb1, 0)]      # its top follows the gutter
        loop = [Vector(pane(lerp(a[0], b[0], i / 8), lerp(a[1], b[1], i / 8))) for a, b in zip(fr, fr[1:] + fr[:1]) for i in range(8)]
        P.sweep([tuple(p) for p in loop], .0125, nd, "black", 8, closed=True)
        gl = S.node(f"{nm} window {tag}", (xm, 1.05, sd * .62), parent=nd)
        g = [pane(x0 + .016, 0, .002), *[pane(lerp(xt0 + .004, xt1 - .004, i / 6), .985, .002) for i in range(7)], pane(xb1 - .004, 0, .002)]
        g2 = [(a, b, c - sd * .004) for a, b, c in g]
        P.shell([[*g], [*g2]], gl, "glass")
        if nm == "front":      # the quarter light's bar
            P.sweep([pane(x1 - .215, 0), pane(xt1 - .035, 1)], .0075, nd, "chrome", 8)
        ys = yb - .004      # the ledge from the door's skin out to the foot of the window
        led = [(x0 + .026, ys, skin(x0, SB).z - .004), (x1 - .026, ys, skin(x1, SB).z - .004), (x1 - .026, ys, W2 - .053), (x0 + .026, ys, W2 - .053)]
        P.shell([[(a, b, sd * c) for a, b, c in led], [(a, b - .006, sd * c) for a, b, c in led]], nd, "black")
        # the keeper strip in body colour under the glass
        P.sweep([pane(x0 + .006, -.01, -.006), pane(x1 - .006, -.01, -.006)], .0070, nd, "chrome", 8)

    # the corners between the slanting window frames and the pillars: a sheet behind the frame, which shuts against it
    for fx0, fx1, pil in ((D1 - GAP - .012, D1 - GAP - .235, [(1.366, .350, .578), (1.20, .460, .605), (.995, .575, .632), (.855, .650, .642)]), (D3 + GAP + .012, D3 + GAP + .185, [(1.350, -.835, .578), (1.20, -.930, .600), (1.03, -1.030, .628), (.855, -1.140, .642)])):
        yb, inw, a, b = skin(fx0, SB).y, (-.028 if fx0 > 0 else .028), [], []
        for i in range(9):
            k = i / 8
            y = lerp(yb + .016, 1.350 - .028 * ((lerp(fx0, fx1, k) + .24) / .6) ** 2 + .008, k)
            a.append((lerp(fx0, fx1, k) + inw, y, lerp(W2 - .053, .586, k) - .032))
            for (y1, xa, za), (y0, xb, zb) in zip(pil, pil[1:]):
                if y >= y0 - 1e-6:
                    q = min(1, (y - y0) / (y1 - y0))
                    b.append((lerp(xb, xa, q), y, min(a[-1][2], lerp(zb, za, q))))
                    break
        ring_ = [*a, *b[::-1]]
        with S.part(name=f"corner sheet {tag}"):
            P.shell([[(x, y, sd * z) for x, y, z in ring_], [(x, y, sd * (z - .006)) for x, y, z in ring_]], "", "black")

# ── the top panels: bonnet, scuttle, boot lid ──


def both(name, x0, x1, s0, node, mat="black"):
    """a lid over the whole width: two halves of the skin, joined at the middle line"""
    f = lambda x, t: (lambda p: Vector((p.x, p.y, p.z if t >= 0 else -p.z)))(skin(x, 1 - abs(t) * (1 - s0)))
    ol = rect(x0, x1, -1, 1)
    patch(ol, name, node, mat, .010, 1, f=f, step=.075, longest=.10, out_=(0, 1, 0))


BN = S.node("bonnet", (.698, .945, 0))      # behind it the scuttle with the wipers and the foot of the screen
both("bonnet", .700, NOSE - .035, .728, BN)
both("scuttle", D1 + .004, .694, .728, "")
BT = S.node("boot lid", (-1.148, .938, 0))
both("boot lid", TAIL + .035, -1.150, .728, BT)
both("rear deck", -1.144, D3 - .004, .728, "")
for s in (1, -1):      # stiffening ribs under the bonnet and the lid
    P.sweep([(x, skin(x, .90).y - .024, s * skin(x, .90).z) for x in (.75, 1.0, 1.3, 1.6, 1.8)], .010, BN, "black", 8)
    P.sweep([(x, skin(x, .88).y - .024, s * skin(x, .88).z) for x in (-1.25, -1.5, -1.75)], .010, BT, "black", 8)

# ── the nose and the tail ──


def face(xf, y0, y1, w0, w1, t, name, mat="black", holes=(), bow=.035, sgn=1):
    """a front or back panel in the plane (z, y), bowed a little"""
    ol = [(-w0, y0), (w0, y0), (w1, y1), (-w1, y1)]
    f = lambda z, y: Vector((xf + sgn * bow * (1 - (z / .66) ** 2), y, z))
    patch(ol, name, "", mat, t, 1, holes=holes, f=f, step=.06, bevel=.0015, out_=(sgn, 0, 0))


def circle(cx, cy, r, n=28):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


GR = [(-.330, .480), (.330, .480), (.345, .640), (-.345, .640)]
face(NOSE - .006, .285, .772, .628, .638, .010, "front panel", holes=(GR, circle(.500, .620, .092), circle(-.500, .620, .092)))
face(TAIL + .006, .285, .800, .628, .638, .010, "tail panel", sgn=-1)
nx = NOSE + .012
for s in (1, -1):      # the wings are rolled round into the nose and the tail; a bright strip runs along the side
    for xe, sg in ((NOSE - .010, 1), (TAIL + .010, -1)):
        P.sweep([(xe, q.y - .004, s * (q.z - .016)) for q in (skin(xe, k) for k in (.075, .16, .25, .34, .43, .52, .60, .66, .72))], .021, "", "black", 12)
    for x0, x1, nd in ((D1 + .03, 1.74, ""), (D2 + .03, D1 - .03, f"front door {'right' if s > 0 else 'left'}"), (D3 + .03, D2 - .03, f"rear door {'right' if s > 0 else 'left'}"), (-1.74, D3 - .03, "")):
        n = max(3, round((x1 - x0) / .12))
        P.sweep([(x, q.y, s * (q.z + .0015)) for x, q in ((lerp(x0, x1, i / n), skin(lerp(x0, x1, i / n), .435)) for i in range(n + 1))], .0055, nd, "chrome", 8)
for xe, y, sg in ((NOSE - .010, .764, 1), (TAIL + .010, .792, -1)):
    P.sweep([(xe + sg * .035 * (1 - (z / .66) ** 2), y, z) for z in (-.60, -.45, -.30, -.15, 0, .15, .30, .45, .60)], .017, "", "black", 12)
for i in range(9):          # the grille: flat bars between a chrome frame
    y = .496 + i * .0165
    P.sweep([(nx + .010 - .035 * (z / .66) ** 2 + .010, y, z) for z in (-.328, -.2, -.1, 0, .1, .2, .328)], .0036, "", "chrome", 8)
P.sweep([(nx + .024 - .035 * (z / .66) ** 2, y, z) for z, y in ((-.335, .482), (-.17, .480), (0, .480), (.17, .480), (.335, .482), (.348, .560), (.343, .640), (.17, .643), (0, .643), (-.17, .643), (-.343, .640), (-.348, .560))], .0085, "", "chrome", 10, closed=True)
for s in (1, -1):
    # headlamp: bowl, reflector, lens, chrome rim
    S.lathe([(0, -.075), (.040, -.066), (.072, -.035), (.086, -.004), (.083, -.004), (.069, -.032), (.038, -.061), (0, -.069)], (NOSE + .006, .620, s * .500), "", "chrome", "X", 40)
    S.lathe([(0, .026), (.040, .022), (.070, .010), (.084, -.004), (.080, -.006), (.066, .006), (.038, .017), (0, .021)], (NOSE + .008, .620, s * .500), "", "lens", "X", 40)
    S.lathe([(.082, -.006), (.098, -.004), (.102, .004), (.096, .014), (.086, .012), (.082, -.006)], (NOSE + .008, .620, s * .500), "", "chrome", "X", 44)
    S.lathe([(0, 0), (.030, 0), (.034, .006), (.028, .020), (0, .026)], (NOSE - .006, .455, s * .500), "", "amber", "X", 24)      # side lamp
    # tail lamp: an upright cluster
    S.box(.030, .190, .062, (TAIL + .004, .690, s * .575), "", "lamp_red", .012)
    S.box(.032, .055, .064, (TAIL + .003, .565, s * .575), "", "amber", .012)
    P.sweep([(TAIL - .012, y, s * z) for y, z in ((.532, .542), (.532, .608), (.790, .608), (.790, .542))], .0050, "", "chrome", 8, closed=True)
for x, sg in ((NOSE + .024, 1), (TAIL - .024, -1)):      # bumpers: a bowed blade with two over-riders
    P.sweep([(x - sg * .115, .400, -.725), (x - sg * .045, .400, -.690), (x - sg * .008, .400, -.52), (x + sg * .004, .400, -.25), (x + sg * .008, .400, 0), (x + sg * .004, .400, .25), (x - sg * .008, .400, .52), (x - sg * .045, .400, .690), (x - sg * .115, .400, .725)], .030, "", "chrome", 16)
    for s in (1, -1):
        S.box(.034, .125, .036, (x + sg * .014, .405, s * .270), "", "chrome", .012, seg=3)
        P.sweep([(x - sg * .012, .390, s * .30), (x - sg * .16, .380, s * .30)], .014, "", "iron", 8)
S.box(.006, .110, .400, (NOSE + .034, .300, 0), "", "plate_front", .0015)      # number plates (painted in the module)
S.box(.006, .110, .400, (TAIL - .030, .505, 0), "", "plate_back", .0015)

# ── roof, pillars, screens ──


def roof(x, t):
    a = abs(t)
    z = .575 * math.sin(min(1, a / 1.0) * 90 * RAD) if a > .0 else 0
    k = min(1, z / .575)
    lx = (x - (-.225)) / .60
    y = 1.468 - .030 * lx * lx - .085 * k ** 4 - .012 * k * k
    return Vector((x, y, z if t >= 0 else -z))


patch(rect(-.830, .345, -1, 1), "roof", "", "yellow", .016, 1, f=roof, step=.075, longest=.10, out_=(0, 1, 0))
patch(rect(-.800, .320, -.92, .92), "head lining", "", "lining", .004, 1, f=lambda x, t: roof(x, t) - Vector((0, .026, 0)), step=.15, bevel=0, longest=.2)
for s in (1, -1):
    zg = .578
    with S.part(name="roof gutter" + (" right" if s > 0 else " left")):
        P.sweep([(.350, 1.349, s * (zg + .006)), (0, 1.374, s * (zg + .006)), (-.45, 1.374, s * (zg + .006)), (-.835, 1.348, s * (zg + .006))], .0115, "", "yellow", 10, step=.10)      # gutter
    with S.part(name="screen pillar" + (" right" if s > 0 else " left")):
        bar([(.372, 1.332, s * .574), (.46, 1.20, s * .605), (.575, .995, s * .632), (.632, .900, s * .640)], [.015, .019, .020, .024], "", "black", 12)      # screen pillar
    with S.part(name="rear pillar" + (" right" if s > 0 else " left")):
        bar([(-.852, 1.312, s * .572), (-.93, 1.20, s * .600), (-1.03, 1.03, s * .628), (-1.115, .905, s * .640)], [.026, .044, .052, .058], "", "black", 14)      # rear pillar
    with S.part(name="roof rail" + (" right" if s > 0 else " left")):
        P.sweep([(x, 1.350 - .012 * ((x + .24) / .6) ** 2, s * .548) for x in (.335, .1, -.24, -.55, -.82)], .017, "", "lining", 10, step=.12)      # the inner rail over the doors
    with S.part(name="side post" + (" right" if s > 0 else " left")):
        bar([*[(D2, skin(D2, k).y, s * (skin(D2, k).z - .078 - .10 * max(0, k - .40))) for k in (0, .12, .25, .40, .53)], (D2, .885, s * (W2 - .206)), (D2 - .002, .99, s * .550), (D2 - .004, 1.12, s * .575), (D2 - .008, 1.345, s * .545)], [.022, .022, .022, .022, .021, .019, .018, .018, .017], "", "black", 10)      # the post between the doors


def crown(x, z):
    """the roof's height over the point (x, z)"""
    k, lx = min(1, abs(z) / .575), (x + .225) / .60
    return 1.468 - .030 * lx * lx - .085 * k ** 4 - .012 * k * k


def screen(x0, y0, z0, x1, y1, z1, bow, name, seal):
    """a curved screen between the sills below and the roof above, with its rubber"""
    f = lambda z, k: Vector((lerp(x0, x1, k) + bow * (1 - (z) ** 2) * (1 - .75 * k), lerp(y0, crown(x1, z * z1) - .026, k), z * lerp(z0, z1, k)))
    patch([(-1, 0), (1, 0), (1, 1), (-1, 1)], name, "", "glass", .005, 1, f=f, step=.12, bevel=0, longest=.3)
    edge = [f(-1 + 2 * i / 10, 0) for i in range(11)] + [f(1, i / 5) for i in range(1, 6)] + [f(1 - 2 * i / 10, 1) for i in range(1, 11)] + [f(-1, 1 - i / 5) for i in range(1, 5)]
    P.sweep([tuple(p) for p in edge], .0125, "", seal, 8, closed=True)


screen(.600, .945, .610, .335, 1.385, .545, .055, "windscreen", "rubber")
screen(-1.085, .945, .600, -.815, 1.370, .535, -.055, "rear screen", "rubber")
for i, z in enumerate((.32, -.16)):      # wipers, each on its spindle
    w = S.node(f"wiper {i + 1}", (.655, .948, z))
    P.sweep([(.655, .948, z), (.668, .970, z - .02), (.650, .995, z - .18), (.632, 1.012, z - .30)], .0042, w, "steel", 8)
    P.sweep([(.644, 1.012, z - .06), (.648, 1.006, z - .20), (.642, 1.004, z - .37)], .0052, w, "rubber", 6)

# ── floor, tunnel, firewall, inner arches, engine room and boot ──
S.box(3.40, .012, 1.16, (-.05, .232, 0), "", "iron", .002)
for s in (1, -1):
    with S.part(name="footwell side"):
        S.box(.160, .420, .010, (.585, .492, s * .572), "", "carpet", .002)
S.box(.300, .034, 1.24, (.725, .2430, 0), "", "iron", .002)      # wider ahead of the doors: the foot of the wings
with S.part(longest=.4):
    S.box(1.75, .100, .200, (-.18, .285, 0), "", "carpet", .040)
    S.box(1.60, .010, 1.09, (-.20, .244, 0), "", "carpet", .002)
S.box(.014, .640, 1.22, (.690, .560, 0), "", "black", .002)      # firewall
S.box(.014, .600, 1.18, (-1.120, .560, 0), "", "carpet", .002)      # behind the rear seat
S.box(.76, .012, 1.16, (-1.500, .420, 0), "", "carpet", .002)      # boot floor
for s in (1, -1):
    for ax, r in ((AX[0], .345), (AX[1], .335)):
        n = 14
        inner = [[(ax + (r - d) * math.cos(math.pi * i / n), WR + (r - d) * math.sin(math.pi * i / n), s * z) for i in range(n + 1)] for d, z in ((0, .685), (0, .440), (.008, .440), (.008, .685))]
        with S.part(name="wheel arch", longest=.12):
            bm = bmesh.new()
            R = [[bm.verts.new(p) for p in ring] for ring in inner]
            for a, b in zip(R, R[1:] + R[:1]):
                for i in range(n):
                    bm.faces.new([a[i], a[i + 1], b[i + 1], b[i]])
            for k in (0, n):
                bm.faces.new([ring[k] for ring in R] if k else [ring[k] for ring in R][::-1])
            S._add(S._from_bm(bm), "", "iron", angle=60)
# the engine: block, head cover, air cleaner, radiator, battery, fan
S.box(.460, .260, .260, (1.180, .470, 0), "", "iron", .015)
S.box(.420, .070, .150, (1.180, .640, .020), "", "engine_grey", .018)
for i in range(4):
    S.lathe([(0, 0), (.012, 0), (.012, .020), (.008, .024), (.008, .045), (0, .045)], (1.03 + i * .10, .605, -.075), "", "bakelite", "Y", 12)
    S.tube([(1.03 + i * .10, .650, -.075), (1.05 + i * .06, .700, -.110), (1.12, .690, -.170), (1.15, .610, -.190)], .0045, "", "rubber", 8, res=5)
S.lathe([(0, 0), (.105, 0), (.112, .010), (.112, .060), (.100, .072), (.020, .078), (0, .078)], (1.200, .690, .110), "", "engine_blue", "Y", 36)
S.lathe([(0, 0), (.040, 0), (.040, .070), (0, .070)], (1.150, .580, -.190), "", "bakelite", "Y", 20)
S.box(.050, .360, .480, (1.680, .540, 0), "", "radiator", .010)
S.box(.066, .040, .500, (1.680, .738, 0), "", "engine_grey", .012)
S.lathe([(0, 0), (.026, 0), (.028, .010), (.022, .018), (0, .020)], (1.680, .757, .12), "", "brass", "Y", 20)
S.tube([(1.660, .735, -.10), (1.58, .745, -.10), (1.46, .700, -.05), (1.40, .650, 0)], .020, "", "rubber", 12, res=6)
FN = S.node("engine fan", (1.520, .520, 0))
for i in range(4):
    a = i * 90 * RAD
    S.box(.004, .130, .055, (1.520, .520 + .085 * math.cos(a), .085 * math.sin(a)), FN, "iron", .001, rot=[("X", i * 90), ("Y", 24)])
S.lathe([(0, -.020), (.032, -.020), (.032, .020), (0, .020)], (1.520, .520, 0), FN, "iron", "X", 20)
S.box(.230, .180, .150, (.850, .520, -.420), "", "bakelite", .008)
for i in range(6):
    S.lathe([(0, 0), (.013, 0), (.013, .010), (0, .012)], (.765 + i * .034, .610, -.420), "", "enamel", "Y", 12)
# the spare wheel stands in the boot with a jack and a tool roll
# ── wheels: tyre, painted disc, chrome cap; the front pair turns on its king pin ──


def wheel(node, x, z, s):
    with S.part(longest=.05):
        P.ring([(.166, -.052), (.200, -.066), (.250, -.072), (.276, -.064), (.287, -.046), (.290, -.020), (.290, .020), (.287, .046), (.276, .064), (.250, .072), (.200, .066), (.166, .052), (.160, 0)], (x, WR, z), node, "rubber", "Z", 44)
        for k in (-.022, .022):      # tread grooves
            P.ring([(.2885, k - .0022), (.2912, k - .0022), (.2912, k + .0022), (.2885, k + .0022)], (x, WR, z), node, "slot", "Z", 44)
        r = [("Y", 180)] if s < 0 else []
        S.lathe([(.172, .058), (.176, .052), (.168, .040), (.166, -.040), (.160, -.040), (.158, .030), (.140, .040), (.118, .030), (.092, .034), (.070, .046), (0, .046)], (x, WR, z), node, "wheel_grey", "Z", 48, rot=r)
        S.lathe([(.086, .040), (.084, .054), (.070, .068), (.040, .078), (0, .081)], (x, WR, z), node, "chrome", "Z", 40, rot=r)
    for i in range(4):
        a = (45 + 90 * i) * RAD
        S.lathe([(0, 0), (.009, 0), (.009, .010), (0, .012)], (x + .112 * math.cos(a), WR + .112 * math.sin(a), z + s * .034), node, "steel", "Z", 8, rot=r)


for i, ax in enumerate(AX):
    for s, tag in ((1, "right"), (-1, "left")):
        up = S.node(f"steering knuckle {tag}", (ax, WR, s * (TRACK - .07))) if i == 0 else ""
        wheel(S.node(f"{'front' if i == 0 else 'rear'} wheel {tag}", (ax, WR, s * TRACK), parent=up), ax, s * TRACK, s)
P.sweep([(AX[1], WR, -.54), (AX[1], WR, .54)], .028, "", "iron", 12)
S.lathe([(0, -.085), (.070, -.070), (.100, 0), (.070, .070), (0, .085)], (AX[1], WR, 0), "", "iron", "Z", 24)
P.sweep([(AX[0], WR - .02, -.54), (AX[0], WR - .05, 0), (AX[0], WR - .02, .54)], .020, "", "iron", 10)
with S.part(longest=.05):      # the spare lies flat in the boot
    c = (-1.520, .500, .10)
    P.ring([(.166, -.052), (.200, -.066), (.250, -.070), (.278, -.055), (.288, 0), (.278, .055), (.250, .070), (.200, .066), (.166, .052), (.160, 0)], c, "", "rubber", "Y", 48)
    S.lathe([(.170, .040), (.160, .020), (.120, .010), (.070, .022), (.001, .022), (.001, .010), (.068, .010), (.118, -.002), (.158, .008), (.166, .030), (.170, .040)], c, "", "wheel_grey", "Y", 40)
S.box(.300, .050, .090, (-1.500, .452, -.420), "", "iron", .008)
S.lathe([(0, 0), (.030, 0), (.030, .200), (.018, .210), (.018, .250), (0, .250)], (-1.700, .440, -.330), "", "engine_blue", "Y", 18)

# ── inside: two benches in red vinyl with piping, dash, wheel, pedals, gear lever on the column, meter ──


def bench(x, y, w, back, name):
    with S.part(name=name, longest=.16):
        S.box(.480, .150, w, (x, y, 0), "", "vinyl_red", .050, seg=4)
        S.box(.120, .520, w, (x - .270, y + .270, 0), "", "vinyl_red", .050, rot=[("Z", back)], seg=4)
    n = 9
    for i in range(n):      # sewn flutes
        z = -w / 2 + .07 + (w - .14) * i / (n - 1)
        P.sweep([(x - .16, y + .0755, z), (x + .18, y + .0755, z)], .0038, "", "vinyl_cream", 6)
    P.sweep([(x + .232, y + .058, -w / 2 + .03), (x + .232, y + .058, w / 2 - .03)], .0060, "", "vinyl_cream", 8)
    S.box(.420, .110, w - .10, (x, y - .125, 0), "", "iron", .010)


bench(.020, .470, 1.100, 14, "front seat")
bench(-.665, .480, 1.060, 10, "rear seat")
with S.part(name="dashboard", longest=.15):
    S.box(.150, .150, 1.110, (.600, .845, 0), "", "black", .040, seg=4)
S.box(.300, .020, 1.100, (.580, .690, 0), "", "carpet", .008)      # parcel shelf
S.lathe([(.062, 0), (.070, .006), (.070, .016), (.060, .020), (.058, .010), (.001, .010), (.001, 0)], (.523, .860, .330), "", "chrome", "X", 40, rot=[("Y", 180)])      # speedometer (dial in the module)
for z in (.180, .110):
    S.lathe([(0, 0), (.011, 0), (.012, .010), (.008, .018), (0, .020)], (.525, .820, z), "", "bakelite", "X", 14, rot=[("Y", 180)])
G2 = S.node("glove box", (.524, .800, -.310))
S.box(.012, .110, .340, (.5165, .853, -.310), G2, "black", .004)
S.lathe([(0, 0), (.010, 0), (.011, .008), (0, .012)], (.514, .890, -.310), G2, "chrome", "X", 14, rot=[("Y", 180)])
# steering column: it slopes from the firewall up to the driver
SW = (.300, .905, .330)
tilt = 62      # the wheel's axis: up and back
d = Vector((-math.sin((90 - tilt) * RAD) * 1.9, math.cos((90 - tilt) * RAD) * .95, 0)).normalized()
P.sweep([(SW[0] - d.x * .02, SW[1] - d.y * .02, SW[2]), (SW[0] - d.x * .42, SW[1] - d.y * .42, SW[2])], .020, "", "black", 12)
ST = S.node("steering wheel", SW)
u, v = Vector((0, 0, 1)), d.cross(Vector((0, 0, 1)))
RW = .195
P.sweep([tuple(Vector(SW) + (u * math.cos(2 * math.pi * i / 48) + v * math.sin(2 * math.pi * i / 48)) * RW) for i in range(48)], .0105, ST, "vinyl_cream", 12, closed=True)
for a in (0, 180):
    e = u * math.cos(a * RAD) + v * math.sin(a * RAD)
    P.sweep([tuple(Vector(SW) + e * .030 - d * .018), tuple(Vector(SW) + e * .110 - d * .016), tuple(Vector(SW) + e * RW)], [.010, .008, .007], ST, "vinyl_cream", 10)
P.sweep([tuple(Vector(SW) + v * .030 - d * .018), tuple(Vector(SW) + v * .110 - d * .016), tuple(Vector(SW) + v * RW)], [.010, .008, .007], ST, "vinyl_cream", 10)
bs = [("Z", math.degrees(math.atan2(d.y, d.x)) - 90)]
S.lathe([(0, -.045), (.030, -.045), (.036, -.020), (.034, .004), (.022, .012), (0, .014)], SW, ST, "vinyl_cream", "Y", 28, rot=bs)
GL = S.node("gear lever", tuple(Vector(SW) - d * .130))
g0 = Vector(SW) - d * .130
P.sweep([tuple(g0), (g0.x, g0.y + .010, g0.z - .10), (g0.x - .015, g0.y + .025, g0.z - .19)], .0062, GL, "chrome", 10)
S.lathe([(0, -.014), (.012, -.010), (.015, 0), (.012, .010), (0, .014)], (g0.x - .017, g0.y + .027, g0.z - .20), GL, "bakelite", "Z", 16)
for i, z in enumerate((.420, .330, .240)):
    pd = S.node(f"pedal {i + 1}", (.640, .560, z))
    P.sweep([(.640, .560, z), (.600, .430, z), (.575, .345, z)], .0080, pd, "iron", 8)
    S.box(.012, .062, .050, (.568, .335, z), pd, "rubber", .004, rot=[("Z", -24)])
P.sweep([(.470, 1.330, 0), (.440, 1.300, 0)], .0060, "", "chrome", 8)      # mirror
S.box(.018, .055, .190, (.432, 1.285, 0), "", "bakelite", .010)
S.box(.004, .045, .176, (.4215, 1.285, 0), "", "mirror", .001)
# the fare meter: an iron box outside on the left of the screen, its flag stands up when the cab is free
MB = (.700, 1.035, -.635)
P.sweep([(.700, .880, -.615), (.700, .970, -.630)], .014, "", "iron", 10)
with S.part(name="fare meter", longest=.03):
    S.box(.120, .150, .130, MB, "", "meter_grey", .014, seg=4)
S.lathe([(0, 0), (.026, 0), (.028, .010), (.018, .016), (0, .016)], (MB[0], MB[1], MB[2] + .064), "", "chrome", "Z", 24)
FL = S.node("meter flag", (MB[0], MB[1], MB[2] + .084))
P.sweep([(MB[0], MB[1], MB[2] + .070), (MB[0], MB[1], MB[2] + .084), (MB[0], MB[1] + .050, MB[2] + .088), (MB[0], MB[1] + .120, MB[2] + .088)], .0060, FL, "chrome", 10)
S.box(.100, .062, .006, (MB[0], MB[1] + .150, MB[2] + .088), FL, "flag_red", .002)
# door mirror on the driver's wing, aerial, garland and a small idol are the module's or a script's
P.sweep([(.700, .895, .600), (.715, .985, .655), (.712, 1.005, .665)], .0060, "", "chrome", 8)
S.lathe([(0, 0), (.048, 0), (.052, .006), (.040, .020), (0, .026)], (.700, 1.015, .670), "", "chrome", "X", 30)
S.lathe([(0, 0), (.045, 0), (.045, -.0015), (0, -.0015)], (.699, 1.015, .670), "", "mirror", "X", 30)
S.write(OUT / "bombay_taxi_mesh.js", longest=.16, reach=.12)
