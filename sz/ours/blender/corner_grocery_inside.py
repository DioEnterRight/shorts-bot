"""corner_grocery_inside.py: the joinery and fittings inside the corner grocery, in the shop's own frame (corner_grocery_dims.js, corner_grocery_kit.js PLAN). Output corner_grocery_inside_mesh.js.
A part named 'proto ...' is made once round its own zero and set up many times by corner_grocery_inside.js (ceiling panel, wall board, lamp, barrel). Everything else stands where it belongs.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
import shapes as S

OUT = Path(sys.argv[-1])
X, F, C, PART, DEEP = 3.6, .15, 3.5, -9.0, -12.0   # half the width, floor, ceiling, partition's front, the stock room's rear wall
SD = (-1.32, -.38, .15, 2.25)                       # hole of the stock room door
S.reset()
R = np.random.default_rng(1932)
P = S.part


# ── makers that shapes.py does not have ──
def board(x0, x1, y0, y1, z0, z1, node="", mat="walnut", bevel=.004, grain="z", seg=2):
    """a plank from corner to corner; its grain runs along one axis on every face, every plank from another piece of the tree"""
    g = "xyz".index(grain)
    lo, hi = np.minimum((x0, y0, z0), (x1, y1, z1)), np.maximum((x0, y0, z0), (x1, y1, z1))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    lay = bm.loops.layers.uv.new("UVMap")
    du, dv = R.random() * 4, R.random() * 4
    for v in bm.verts:
        v.co = [lo[i] + (v.co[i] + .5) * (hi[i] - lo[i]) for i in range(3)]
    bm.normal_update()
    for f in bm.faces:
        n = int(np.abs(np.array(f.normal)).argmax())
        a = [i for i in range(3) if i != n]
        v = g if g in a else a[1]
        u = a[0] if v == a[1] else a[1]
        for q in f.loops:
            q[lay].uv = (q.vert.co[u] + du, q.vert.co[v] + dv)
    return S._add(S._from_bm(bm), node, mat, min(bevel, .45 * float(min(hi - lo))), seg, uv="keep")


def run(prof, axis, a0, a1, at=(0, 0), node="", mat="walnut", caps=True, sharp=False):
    """a moulding of one section drawn along an axis. prof: a closed outline; for axis 'z' (x, y), 'x' (z, y), 'y' (x, z); at is added to it"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    co = {"z": lambda u, w, a: (u, w, a), "x": lambda u, w, a: (a, w, u), "y": lambda u, w, a: (u, a, w)}[axis]
    n, s, du = len(prof), [0], R.random() * 4
    for i in range(n):
        s.append(s[-1] + math.dist(prof[i], prof[(i + 1) % n]))
    ends = [[bm.verts.new(co(u + at[0], w + at[1], a)) for u, w in prof] for a in (a0, a1)]
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new([ends[0][i], ends[0][j], ends[1][j], ends[1][i]])
        for q, uv in zip(f.loops, ((s[i], a0), (s[i + 1], a0), (s[i + 1], a1), (s[i], a1))):
            q[lay].uv = (uv[0] + du, uv[1])
    if caps:
        for e in ends:
            f = bm.faces.new(e)
            for q in f.loops:
                q[lay].uv = (q.vert.co[1 if axis != "y" else 0] + du, q.vert.co[0 if axis == "z" else 2])
    return S._add(S._from_bm(bm), node, mat, .0008 if sharp else 0, 1, uv="keep")


def frame(w, h, sec, at, node="", mat="satin", rot=None):
    """four lengths of one moulding mitred round a rectangle w x h (outside), in its own x, y, standing out along z. sec: closed outline [(how far in, how far out)]"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    n = len(sec)
    cor = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    rings = [[bm.verts.new((sx * (w / 2 - u), sy * (h / 2 - u), z)) for u, z in sec] for sx, sy in cor]
    s = [0]
    for i in range(n):
        s.append(s[-1] + math.dist(sec[i], sec[(i + 1) % n]))
    for k in range(4):
        a, b, L = rings[k], rings[(k + 1) % 4], (w if k % 2 == 0 else h)
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new([a[i], b[i], b[j], a[j]])
            for q, uv in zip(f.loops, ((s[i], 0), (s[i], L), (s[i + 1], L), (s[i + 1], 0))):
                q[lay].uv = uv
    return S._add(S._from_bm(bm), node, mat, 0, uv="keep", at=at, rot=rot)


def arc(cx, cy, r, a0, a1, n=5):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def bead(r, inset=0.0):
    """a half round standing on the panel, for frame()"""
    return [(inset, 0), *[(inset + r - r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in range(20, 161, 28)], (inset + 2 * r, 0)]


OGEE = [(0, 0), (0, .02), (.004, .024), (.010, .024), (.016, .020), (.020, .013), (.024, .008), (.031, .006), (.036, .003), (.036, 0)]   # the moulding that holds a panel
Xp, Xm = [("Y", 90)], [("Y", -90)]

# ── the service counter: oiled plank top, green framed front with cream panels in gilt beads, moulded plinth, the clerk's open side with shelves ──
x0, x1, z0, z1, top = -2.55, -1.85, -6.9, -2.3, 1.05
FX = x1 - .075   # the front's face
with P(name="service counter", longest=1.3):
    w = (x1 - x0 - .012) / 4
    for i in range(4):   # four planks between two breadboard ends; the edges a hand meets are rounder
        a = x0 + i * (w + .004)
        board(a, a + w, top - .056, top - (.0008 * (i % 2)), z0 + .115, z1 - .115, mat="oak", bevel=.013 if i in (0, 3) else .0035, seg=3 if i in (0, 3) else 1)
    for a, b in ((z0 - .03, z0 + .112), (z1 - .112, z1 + .03)):
        board(x0 - .004, x1 + .004, top - .058, top + .0008, a, b, mat="oak", bevel=.013, grain="x", seg=3)
    for z in (z0 + .06, z1 - .06):   # pegs of the breadboard ends
        for x in (x0 + .12, x0 + .35, x1 - .12):
            S.cyl(.007, .003, (x, top + .0008, z), mat="oak_dark", seg=10, bevel=0)
    for y in (F + .1, .5, .78):   # the shelves on the clerk's side
        board(x0 + .05, FX - .05, y, y + .024, z0 + .06, z1 - .06, mat="oak_dark", bevel=.003, seg=1)
    for k in range(5):
        z = z0 + .035 + k * (z1 - z0 - .07) / 4
        board(x0 + .04, FX - .03, F, top - .06, z - .014, z + .014, mat="oak_dark", bevel=.003, grain="y", seg=1)
        board(x0 + .025, x0 + .05, F, top - .06, z - .026, z + .026, mat="oak_dark", bevel=.004, grain="y", seg=1)
    board(x0 + .03, x0 + .05, F, F + .1, z0 + .03, z1 - .03, mat="oak_dark", seg=1)
BAYS, H0, H1 = 8, F + .235, top - .135


def panelled(n, a0, a1, face, turn):
    """a panelled front between a0 and a1 along its own x; the face looks along its own z. turn(x, y, z) → the shop"""
    pitch = (a1 - a0 - .1) / n
    with P(name="service counter front", longest=.6):
        put = lambda u0, u1, v0, v1, d0, d1, b=.004, g="y": turn(u0, u1, v0, v1, d0, d1, b, g)
        put(a0, a1, F + .1, top - .058, -.05, -.028, .002)
        put(a0, a1, H1, top - .057, -.03, 0, .004, "x")
        put(a0, a1, F + .1, H0, -.03, 0, .004, "x")
        for i in range(n + 1):
            u = a0 + .05 + i * pitch
            put(u - .05, u + .05, H0 - .001, H1 + .001, -.03, -.0006, .004)
    return [(a0 + .05 + (i + .5) * pitch, pitch - .1) for i in range(n)]


def long_side(u0, u1, v0, v1, d0, d1, b, g):
    board(FX + d0, FX + d1, v0, v1, u0, u1, mat="green", bevel=b, grain="z" if g == "x" else "y")


def end_side(sign, zf):
    return lambda u0, u1, v0, v1, d0, d1, b, g: board(u0, u1, v0, v1, zf + sign * d0, zf + sign * d1, mat="green", bevel=b, grain=g)


def fill(at, w, rot):
    """what sits in one opening of the frame: the moulding, the cream field, two gilt beads"""
    h, y = H1 - H0, (H0 + H1) / 2
    d = {"Y90": (1, 0), "Y-90": (-1, 0), "Y0": (0, 1), "Y180": (0, -1)}["Y%d" % (rot[0][1] if rot else 0)]
    q = lambda out: (at[0] + d[0] * out, y, at[1] + d[1] * out)
    with P(name="service counter front", longest=.7):
        frame(w + .006, h + .006, OGEE, q(-.024), mat="green", rot=rot)
    with P(name="counter boards", longest=.24):
        S.box(w - .062, h - .062, .014, q(-.021), mat="cream", bevel=.004, rot=rot, seg=2)
    with P(name="counter mouldings", longest=.7):
        frame(w - .066, h - .066, bead(.0052), q(-.0145), mat="satin", rot=rot)
        frame(w - .108, h - .108, bead(.0019), q(-.0143), mat="satin", rot=rot)


for u, w in panelled(BAYS, z0, z1, FX, long_side):
    fill((FX, u), w, Xp)
for s, zf in ((1, z1), (-1, z0)):
    for u, w in panelled(1, x0 + .05, FX, zf, end_side(s, zf)):
        fill((u, zf), w, [] if s > 0 else [("Y", 180)])
# plinth with an ogee, the cove under the top
PL = [(0, 0), (.034, 0), (.034, .112), (.031, .120), (.024, .125), (.018, .133), (.015, .143), (.009, .150), (.004, .152), (0, .152)]
CV = [(0, 0), (.007, 0), (.010, .004), (.010, .009), *arc(.046, .009, .036, 180, 90, 5), (.050, .045), (.050, .053), (0, .053)]
with P(name="service counter front", longest=2.5):
    run(PL, "z", z0 - .034, z1 + .034, (FX - .001, F), mat="green")
    run(CV, "z", z0 - .02, z1 + .02, (FX - .001, top - .110), mat="green")
    for s, zf in ((1, z1), (-1, z0)):
        run([(s * a, b) for a, b in PL], "x", x0 + .05, FX + .033, (zf - s * .001, F), mat="green")
        run([(s * min(a, .024), b) for a, b in CV], "x", x0 + .05, FX + .02, (zf - s * .001, top - .110), mat="green")
print("counter", len(S.PARTS))

# ── shelves on the walls: framed bays, bull-nosed boards, a cornice over a frieze, a plinth ──
LEVELS = (.46, .80, 1.14, 1.48, 1.82, 2.16)
CROWN = [(0, 0), (.012, 0), (.014, .010), (.022, .016), (.024, .024), *arc(.066, .024, .042, 180, 95, 5), (.066, .070), (.072, .074), (.072, .092), (.066, .098), (0, .098)]


def wall_shelves(side, za, zb, bays, crown):
    wx, dep = side * X, .32
    q = lambda d: wx - side * d   # d = how far from the wall
    p = (zb - za) / bays
    with P(name="wall shelves", longest=3):
        for i in range(bays + 1):
            z = za + i * p
            board(q(.004), q(dep - .016), F, 2.5, z - .013, z + .013, bevel=.002, grain="y", seg=1)
            board(q(dep - .018), q(dep + .004), F + .1, 2.44, z - .024, z + .024, bevel=.006, grain="y", seg=1)   # face frame
        board(q(dep - .03), q(dep + .006), F, F + .13, za - .02, zb + .02, bevel=.006)
        board(q(.0), q(dep + .002), 2.44, 2.462, za - .024, zb + .024, bevel=.002)
        board(q(dep - .016), q(dep + .010), 2.42, 2.52, za - .024, zb + .024, bevel=.005)
        cr = [(-side * a * crown, b) for a, b in CROWN]
        with P(longest=4):
            run(cr, "z", za - .024 - .05 * crown, zb + .024 + .05 * crown, (q(dep + .008), 2.50))
        board(q(0), q(dep + .02), 2.585, 2.60, za - .024, zb + .024, bevel=.003)
        for e, zz in ((-1, za - .013), (1, zb + .013)):   # panelled cheeks at the run's ends
            for a, b in ((.0, .05), (dep - .05, dep)):
                board(q(a), q(b), F + .13, 2.44, zz, zz + e * .011, bevel=.003, grain="y")
            for a, b in ((F + .13, F + .23), (1.25, 1.33), (2.34, 2.44)):
                board(q(.05), q(dep - .05), a, b, zz, zz + e * .0105, bevel=.003, grain="x")
            with P(longest=4):
              run([(e * a, b) for a, b in CROWN], "x", min(q(0), q(dep + .008 + .06 * crown)), max(q(0), q(dep + .008 + .06 * crown)), (zz + e * .011, 2.50))
    with P(name="shelf backs", longest=1.3):
        n = round((zb - za) / .594)
        for i in range(n):
            a, b = za + i * (zb - za) / n, za + (i + 1) * (zb - za) / n
            board(q(0), q(.012), F, 2.5, a + .0012, b - .0012, mat="oak_dark", bevel=.0035, grain="y", seg=1)


wall_shelves(-1, -8.62, -1.5, 6, 1)
wall_shelves(1, -5.06, -1.5, 3, .45)
bl = 7.12 / 6 / 2 - .012   # half a bay
with P(name="proto shelf bay", longest=.65):   # the wall at x = 0, reaching to +x, middle of the bay at z = 0
    for y in LEVELS:
        board(20.004, 20.308, y - .024, y, -bl, bl, bevel=.002, seg=1)
        run([(0, 0), (.012, 0), (.018, -.005), (.019, -.012), (.016, -.019), (.010, -.024), (0, -.024)], "z", -bl, bl, (20.306, y), caps=False)
    board(20.002, 20.012, 0, 2.35, -bl, bl, bevel=.001, grain="y", seg=1, mat="oak_dark")   # not seen as a wall: only what darkens the back of the boards
print("shelves", len(S.PARTS))

# ── the gondola: a spine between two shaped ends, three steps a side ──
GX, ga, gb = .75, -7.1, -3.1
end = [(-.47, 0), (.47, 0), (.47, .18), (.465, .21), (.44, .235), (.405, .25), (.385, .28), (.38, .62), (.372, .66), (.345, .685), (.315, .70), (.297, .73), (.29, 1.06), (.28, 1.10), (.255, 1.125), (.21, 1.14), (.17, 1.17), (.14, 1.23), (.12, 1.32), (.09, 1.38), (.05, 1.41), (0, 1.42)]
end = end + [(-a, b) for a, b in end[-2:1:-1]]
with P(name="gondola", longest=4):
    for z in (ga - .028, gb):
        S.plate(end, [], .028, (GX, F, z), mat="oak", bevel=.006, seg=1)
    board(GX - .012, GX + .012, F + .1, F + 1.36, ga, gb, mat="oak", bevel=.003)
    for w, y in ((.43, .27), (.345, .72), (.26, 1.14)):
        for s in (-1, 1):
            board(GX + s * .012, GX + s * (w - .012), y - .024, y, ga, gb, mat="oak", bevel=.002, seg=1)
            board(GX + s * (w - .014), GX + s * (w + .006), y - .034, y + .012, ga, gb, mat="oak", bevel=.005, seg=1)
    for s in (-1, 1):
        board(GX + s * .40, GX + s * .42, F, .25, ga, gb, mat="oak", bevel=.003)
    for z in (-5.77, -4.43):
        for s in (-1, 1):
            board(GX + s * .012, GX + s * .245, .27, 1.116, z - .01, z + .01, mat="oak", bevel=.002, grain="y", seg=1)

# ── the refrigerator: enamelled steel over a coved base, three glass doors with strap hinges and lever latches ──
Z0, Z1, XF, Y0, Y1, t = -8.35, -5.25, X - .78, .52, 2.0, .06
xr = X - .01
with P(name="refrigerator", longest=.8):
    S.box(xr - XF, Y0 - .02 - F - .09, Z1 - Z0, ((xr + XF) / 2, (F + .09 + Y0 - .02) / 2, (Z0 + Z1) / 2), mat="white", bevel=.022, seg=2)
    S.box(xr - XF - .05, .1, Z1 - Z0 - .08, ((xr + XF) / 2 + .025, F + .05, (Z0 + Z1) / 2), mat="black", bevel=.006)
    run([(.0, 0), (-.03, 0), (-.034, .02), (-.034, .06), *arc(.03, .06, .064, 180, 90, 7), (xr - XF, .124), (xr - XF, 0)], "z", Z0, Z1, (XF, Y1 + .0), mat="white")
    S.box(xr - XF - .06, .09, Z1 - Z0 - .1, ((xr + XF) / 2 + .03, Y1 + .165, (Z0 + Z1) / 2), mat="white", bevel=.025, seg=2)
    S.box(.06, Y1 - Y0 + .04, Z1 - Z0, (xr - .03, (Y0 + Y1) / 2, (Z0 + Z1) / 2), mat="white", bevel=.004)
    for z in (Z0 + t / 2, Z1 - t / 2):
        S.box(xr - XF, Y1 - Y0 + .04, t, ((xr + XF) / 2, (Y0 + Y1) / 2, z), mat="white", bevel=.012, seg=2)
    w3 = (Z1 - Z0 - 2 * t) / 3
    for j in (1, 2):
        S.box(.07, Y1 - Y0 + .04, t, (XF + .035, (Y0 + Y1) / 2, Z0 + t + j * w3), mat="white", bevel=.006)
    S.box(.02, .012, Z1 - Z0 - .1, (XF - .036, Y1 + .088, (Z0 + Z1) / 2), mat="nickel", bevel=.004)
with P(name="refrigerator grille"):
    for i in range(9):
        S.box(.016, .012, 1.16, (XF - .004, .235 + i * .024, -6.8), mat="black", bevel=.003, rot=[("Z", 28)], seg=1)
    frame(1.24, .25, bead(.008), (XF, .331, -6.8), mat="nickel", rot=Xm)
with P(name="refrigerator shelves", longest=4):
    for y in (.95, 1.45):
        for i in range(10):
            S.tube([(XF + .1 + i * .062, y, Z0 + t), (XF + .1 + i * .062, y, Z1 - t)], .0032, mat="nickel", seg=4, res=1)
        for z in np.linspace(Z0 + t + .02, Z1 - t - .02, 10):
            S.box(.62, .006, .006, (XF + .385, y - .006, z), mat="nickel", bevel=.001, seg=1)


def rrect(a, b, c, d, r, n=5):
    return [*arc(b - r, c + r, r, -90, 0, n), *arc(b - r, d - r, r, 0, 90, n), *arc(a + r, d - r, r, 90, 180, n), *arc(a + r, c + r, r, 180, 270, n)]


for j in range(1):   # the module hangs the same door three times
    a = Z0 + t + j * w3
    dw, dh, oy = w3 - .012, Y1 - Y0 + .03, Y0 - .035
    D = S.node(f"refrigerator door {j + 1}", (XF - .054, oy, a + .006))
    base = (XF - .054, oy, a + .006)
    # the plate's own x runs along the shop's z, its thickness towards the shelf
    S.plate(rrect(0, dw, 0, dh, .03), [rrect(.075, dw - .075, .085, dh - .085, .03)], .05, (base[0] + .05, oy, base[2]), D, "white", .011, rot=Xm, seg=2)
    frame(dw - .13, dh - .15, bead(.0055), (base[0] + .001, oy + dh / 2, base[2] + dw / 2), D, "nickel", rot=Xm)
    S.box(.006, dh - .16, dw - .14, (base[0] + .024, oy + dh / 2, base[2] + dw / 2), D, "glass", 0)
    hz = base[2] + dw - .037
    S.box(.012, .2, .034, (base[0] - .005, oy + dh * .5, hz), D, "nickel", .005)
    S.tube([(base[0] - .008, oy + dh * .5 + .075, hz), (base[0] - .04, oy + dh * .5 + .06, hz), (base[0] - .045, oy + dh * .5, hz), (base[0] - .04, oy + dh * .5 - .06, hz), (base[0] - .008, oy + dh * .5 - .075, hz)], [.009, .0085, .010, .0085, .009], D, "nickel", 12)
    for f in (.16, .84):
        S.cyl(.009, .11, (base[0] - .003, oy + dh * f, base[2] + .004), D, "nickel", bevel=.003, seg=16)
        S.plate([(-.01, -.03), (.06, -.022), (.13, -.012), (.142, 0), (.13, .012), (.06, .022), (-.01, .03)], [], .006, (base[0] - .006, oy + dh * f, base[2] + .004), D, "nickel", .002, rot=[("Y", -90)], seg=1)
print("fridge", len(S.PARTS))

# ── the way to the stock room: moulded casing on both sides, jambs with a stop, a five-panel door with brass knobs ──
CAS = [(0, 0), (0, .020), (.006, .026), (.018, .026), (.024, .021), (.030, .018), (.074, .015), (.080, .019), (.088, .019), (.093, .013), (.096, .006), (.096, 0)]   # (from the outer edge inwards, out of the wall)
a, b, _, h = SD
with P(name="stock room frame", longest=2.4):
    for s, zf in ((1, PART), (-1, PART - .1)):
        for xo, sg in ((a - .096, 1), (b + .096, -1)):
            run([(sg * u, s * o) for u, o in CAS], "y", F + .16, h + .001, (xo, zf))
            S.box(.098, .17, .034, (xo + sg * .046, F + .085, zf + s * .017), mat="walnut", bevel=.004, seg=2)
        run([(s * o, .098 - u) for u, o in CAS], "x", a - .096, b + .096, (zf, h))
        run([(0, 0), (s * .03, 0), (s * .034, .006), (s * .036, .014), (s * .046, .024), (s * .05, .034), (s * .05, .040), (0, .040)], "x", a - .11, b + .11, (zf, h + .096))
    for x in (a, b):
        board(x - (.02 if x == a else -.02), x, F, h, PART - .112, PART + .012, bevel=.002, grain="y")
        board(x, x + (.012 if x == a else -.012), F, h, PART - .065, PART - .02, bevel=.003, grain="y")
    board(a, b, h, h + .02, PART - .112, PART + .012, bevel=.002, grain="x")
    board(a, b, h - .012, h, PART - .065, PART - .02, bevel=.003, grain="x")
    board(a, b, F - .01, F + .006, PART - .112, PART + .012, bevel=.004, grain="x")   # threshold
D = S.node("stock room door", (a, F, PART - .125))
dz0, dz1, w, H = PART - .115, PART - .075, b - a, h - F
with P(longest=.6):
    L = lambda u0, u1, v0, v1, d0=0, d1=0, g="y", bv=.004: board(a + u0, a + u1, F + v0, F + v1, dz0 + d0, dz1 - d1, D, "walnut", bv, g)
    L(.003, .115, .010, H - .003)
    L(w - .115, w - .003, .010, H - .003)
    rows = [(.010, .23), (.79, .92), (1.42, 1.53), (H - .135, H - .003)]
    for v0, v1 in rows:
        L(.114, w - .114, v0, v1, g="x")
    L(w / 2 - .05, w / 2 + .05, .23, .79)
    L(w / 2 - .05, w / 2 + .05, .92, 1.42)
    cells = [(.115, w / 2 - .05, .23, .79), (w / 2 + .05, w - .115, .23, .79), (.115, w / 2 - .05, .92, 1.42), (w / 2 + .05, w - .115, .92, 1.42), (.115, w - .115, 1.53, H - .135)]
    for u0, u1, v0, v1 in cells:
        L(u0 - .004, u1 + .004, v0 - .004, v1 + .004, .015, .015, "y" if v1 - v0 > .5 else "x", .001)
        for s, zz in ((1, dz1 - .0165), (-1, dz0 + .0165)):
            c = (a + (u0 + u1) / 2, F + (v0 + v1) / 2, zz)
            frame(u1 - u0 + .002, v1 - v0 + .002, [(0, 0), (0, .014), (.004, .015), (.009, .012), (.013, .006), (.019, .003), (.019, 0)], c, D, "walnut", rot=[] if s > 0 else [("Y", 180)])
            S.box(u1 - u0 - .07, v1 - v0 - .07, .009, (c[0], c[1], zz + s * .002), D, "walnut", .004, seg=2)
    for s, zz in ((1, dz1), (-1, dz0)):
        c = (a + w - .058, F + .98, zz)
        S.box(.048, .19, .004, (c[0], c[1] - .02, zz + s * .002), D, "satin", .0018, seg=2)
        S.lathe([(0, 0), (.022, 0), (.024, .003), (.013, .007), (.010, .014), (.0105, .024), (.020, .031), (.0275, .041), (.0285, .050), (.023, .058), (.010, .062), (0, .0625)], (c[0], c[1], zz + s * .003), D, "satin", "Z", 20, rot=[] if s > 0 else [("Y", 180)])
        S.box(.004, .014, .001, (c[0], c[1] - .075, zz + s * .0042), D, "slot", 0)
    for v in (.24, 1.05, H - .26):
        S.cyl(.0075, .1, (a + .002, F + v, PART - .125), D, "satin", seg=14, bevel=.002)
        S.cyl(.004, .112, (a + .002, F + v, PART - .125), D, "satin", seg=10, bevel=.001)
print("door", len(S.PARTS))

# ── the ladder on its rail along the right-hand shelves ──
lx, ly, lz = X - .40, 2.60, -2.05
with P(name="ladder rail", longest=2):
    S.tube([(lx, ly, -5.0), (lx, ly, -1.5)], .013, mat="nickel", seg=16, res=1)
    for z in (-4.95, -3.25, -1.55):
        S.tube([(lx, ly - .018, z), (lx + .016, ly - .042, z), (lx + .05, ly - .046, z), (lx + .088, ly - .044, z)], [.007, .008, .008, .008], mat="nickel", seg=10, res=4)
        S.lathe([(0, 0), (.02, 0), (.021, .004), (.012, .009), (0, .01)], (lx + .09, ly - .044, z), mat="nickel", axis="X", seg=20, rot=[("Y", 180)])
    for z, e in ((-5.0, -1), (-1.5, 1)):
        S.lathe([(0, 0), (.016, .002), (.021, .012), (.017, .024), (0, .029)], (lx, ly, z), mat="nickel", axis="Z", seg=20, rot=[] if e > 0 else [("Y", 180)])
LD = S.node("rolling ladder", (lx, ly, lz))
lean, HH = .5, ly - F
LL, an = math.hypot(HH, lean), math.degrees(math.atan2(lean, HH))
foot = (lx - lean - .025, F, lz)
rot = [("Z", -an)]
u = (math.sin(math.radians(an)), math.cos(math.radians(an)))
on = lambda s, z: (foot[0] + u[0] * s, foot[1] + u[1] * s, lz + z)
with P(longest=.8):
    for s in (-1, 1):
        S.box(.066, LL - .06, .026, on(LL / 2 + .04, s * .2), LD, "oak", .007, rot=rot, uv=("box", s * .7, .3), seg=2)
        S.tube([on(LL - .02, s * .2), (lx - .02, ly + .006, lz + s * .2), (lx - .012, ly + .022, lz + s * .2), (lx + .006, ly + .024, lz + s * .2), (lx + .022, ly + .010, lz + s * .2), (lx + .021, ly - .008, lz + s * .2)], .0065, LD, "iron", 10)
        S.box(.04, .12, .032, on(LL - .07, s * .2), LD, "iron", .004, rot=rot, seg=2)
        S.lathe([(0, -.011), (.03, -.011), (.038, -.008), (.04, 0), (.038, .008), (.03, .011), (0, .011)], (foot[0] + .005, F + .041, lz + s * .235), LD, "rubber", "Z", 24)
        S.lathe([(0, -.014), (.012, -.014), (.012, .014), (0, .014)], (foot[0] + .005, F + .041, lz + s * .235), LD, "iron", "Z", 14)
    for i in range(8):
        p = on(.3 + i * .29, 0)
        S.box(.088, .02, .376, p, LD, "oak", .006, uv=("box", i * .31, i * .7), seg=2)
        S.tube([on(.27 + i * .29, -.19), on(.27 + i * .29, .19)], .004, LD, "iron", 8, res=1)

# ── skirting and the cove of the ceiling, sales floor ──
SK = [(0, 0), (.020, 0), (.020, .118), (.017, .127), (.011, .133), (.009, .143), (.004, .150), (0, .150)]
CO = [(0, 0), (.008, 0), (.012, -.0), (.013, .010), (.018, .016), *arc(.098, .016, .078, 180, 90, 5), (.104, .094), (.110, .100), (.118, .101), (.118, .112), (0, .112)]
with P(name="skirting", longest=4):
    for s in (-1, 1):
        run([(-s * p, q) for p, q in SK], "z", PART, -.72, (s * X, F), mat="cream", caps=False)
    for p, q in ((-X, SD[0] - .085), (SD[1] + .085, X)):
        run(SK, "x", p, q, (PART, F), mat="cream")
with P(name="ceiling cove", longest=4):
    for s in (-1, 1):
        run([(-s * p, q) for p, q in CO], "z", PART, -.2, (s * X, C - .112), mat="tin", caps=False)
    run(CO, "x", -X, X, (PART, C - .112), mat="tin", caps=False)

# ── the pressed ceiling: one panel .72 x .72, heavy ribs, an egg-shaped step, a raised inner frame, a pillow field ──
RING = [(0, -.030), (.022, -.030), (.030, -.0275), (.036, -.021), (.040, -.014), (.047, -.0115), (.053, -.0135), (.059, -.0135), (.065, -.009), (.070, -.004), (.104, -.004), (.109, -.0075), (.114, -.012), (.121, -.0135), (.128, -.012), (.133, -.0075), (.138, -.004), (.20, -.0055), (.28, -.0075)]
bm = bmesh.new()
H2 = .36
rings = [[bm.verts.new((sx * (H2 - d), y, sz * (H2 - d))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for d, y in RING]
for p, q in zip(rings, rings[1:]):
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new([p[i], p[j], q[j], q[i]])
bm.faces.new(rings[-1])
bm.normal_update()
for f in bm.faces:
    if f.normal.y > 0:
        f.normal_flip()
me = bpy.data.meshes.new("tin")
bm.to_mesh(me)
bm.free()
with P(name="proto tin", longest=2):
    S._add(me, "", "tin", at=(0, 40, 0))

# ── the stock room: boarding, wall shelf on iron brackets, racks, barrels, hand truck ──
TG = [(-.0575, -.004), (-.0575, .010), (-.0535, .0165), (-.0495, .019), (.036, .019), (.0385, .0155), (.0415, .0185), (.0455, .0205), (.0495, .019), (.0535, .0145), (.0575, .010), (.0575, -.004)]
with P(name="proto wall board", longest=.45):
    run(TG, "y", 0, 1.0, (30, 40), mat="green", caps=False)
CAP = [(0, 0), (.018, 0), (.022, .006), (.022, .058), (.026, .066), (.034, .070), (.044, .078), (.050, .084), (.056, .092), (.056, .106), (.050, .113), (.0, .116)]
BB = [(0, 0), (.032, 0), (.032, .118), (.028, .128), (.022, .134), (.020, .142), (0, .142)]
RE = (1.4, 2.35)
with P(name="stock room boarding", longest=1.5):
    for p, q in ((-X, RE[0] - .12), (RE[1] + .12, X)):
        run(CAP, "x", p, q, (DEEP, 1.29), mat="green", caps=False)
        run(BB, "x", p, q, (DEEP, F), mat="green", caps=False)
    for s in (-1, 1):
        run([(-s * p, q) for p, q in CAP], "z", DEEP, PART - .1, (s * X, 1.29), mat="green", caps=False)
        run([(-s * p, q) for p, q in BB], "z", DEEP, PART - .1, (s * X, F), mat="green", caps=False)
RY = 1.80
with P(name="wall rack", longest=.45):
    board(-1.62, -.31, RY - .034, RY, DEEP + .002, DEEP + .285, bevel=.007, grain="x", seg=3)
    board(-.306, 1.02, RY - .034, RY - .0006, DEEP + .002, DEEP + .285, bevel=.007, grain="x", seg=3)
    board(-1.62, 1.02, RY - .074, RY - .034, DEEP, DEEP + .018, bevel=.003, grain="x")
with P(name="rack irons", longest=.5):
    for x in (-1.36,):   # the script stands the same bracket under each end of a board
        zz = DEEP + .0
        S.box(.036, .27, .008, (x, RY - .17, zz + .022), mat="iron", bevel=.0025, seg=2)
        S.box(.036, .008, .262, (x, RY - .038, zz + .149), mat="iron", bevel=.0025, seg=2)
        S.tube([(x, RY - .285, zz + .028), (x, RY - .25, zz + .042), (x, RY - .16, zz + .12), (x, RY - .075, zz + .205), (x, RY - .046, zz + .245)], [.010, .009, .0085, .009, .010], mat="iron", seg=10)
        for y in (.215, .115):
            S.screw((x, RY - y + .0, zz + .026), .0085, mat="iron", turn=30 + 900 * y)
        S.lathe([(0, 0), (.007, 0), (.009, .004), (.006, .010), (0, .011)], (x, RY - .038, zz + .283), mat="iron", axis="Z", seg=14)
with P(name="stock shelves", longest=3):
    for s, za, zb in ((-1, DEEP + .1, PART - .25), (1, DEEP + 1.0, PART - .25)):
        q = lambda d: s * (X - .062 - d)
        for z in (za + .03, (za + zb) / 2, zb - .03):
            for d in (.03, .44):
                board(q(d - .03), q(d + .03), F, 2.35, z - .03, z + .03, mat="pine_raw", bevel=.005, grain="y", seg=1)
        for y in (.45, 1.0, 1.55, 2.1):
            for i in range(3):
                board(q(.0 + i * .157), q(.153 + i * .157), y - .024, y, za - .02 + .012 * i, zb + .03 - .01 * ((i * 2) % 3), mat="pine_raw", bevel=.004, seg=1)
            for z in (za + .068, (za + zb) / 2 + .038, zb - .068):
                board(q(0), q(.47), y - .07, y - .025, z - .011, z + .011, mat="pine_raw", bevel=.003, grain="x", seg=1)


def barrel():
    """twenty staves: the ring dips a little where two of them meet"""
    prof = [(.235, 0), (.238, .012), (.262, .10), (.281, .22), (.289, .37), (.281, .52), (.262, .64), (.238, .728), (.235, .74), (.216, .74), (.214, .705)]
    n = 60
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    g = lambda i, k: (prof[k][0] - (.0035 if i % 3 == 0 and k < 9 else 0))
    v = [[bm.verts.new((g(i, k) * math.cos(2 * math.pi * i / n), y, g(i, k) * math.sin(2 * math.pi * i / n))) for i in range(n)] for k, (_, y) in enumerate(prof)]
    for k in range(len(prof) - 1):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new([v[k][i], v[k][j], v[k + 1][j], v[k + 1][i]])
            o = R.random(1)[0] * 0 + (i // 3) * .37
            for q, (a_, y_) in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))):
                q[lay].uv = (a_ * .03 + o, prof[y_][1] + o * 2)
    bm.normal_update()
    me = bpy.data.meshes.new("b")
    if v[4][0].link_faces[0].normal.x < 0:
        for f in bm.faces:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    return me


with P(name="proto barrel", longest=.9):
    S._add(barrel(), "", "oak", uv="keep", at=(0, 60, 0))
    for i in range(5):
        x = -.17 + i * .085
        L2 = math.sqrt(max(.0, .214 ** 2 - (abs(x) - (0 if i == 2 else .03)) ** 2)) - .01
        board(x - .041, x + .041, 60.688, 60.706, -L2, L2, mat="oak", bevel=.003, seg=1)
with P(name="proto barrel hoops", longest=.6):
    for y, r, hh in ((.035, .246, .036), (.17, .2755, .03), (.555, .2775, .03), (.70, .247, .036)):
        d = .004 if y < .3 else -.004
        S.lathe([(r - .001 - d, -hh / 2), (r + .0035 - d, -hh / 2), (r + .0045 - d, -hh / 2 + .002), (r + .0045 + d, hh / 2 - .002), (r + .0035 + d, hh / 2), (r - .001 + d, hh / 2)], (0, 60 + y, 0), mat="iron", seg=36)
        S.lathe([(0, 0), (.006, 0), (.005, .003), (0, .004)], (r + .003, 60 + y, .012), mat="iron", axis="X", seg=10)
tx, tz = 3.02, -11.62
with P(name="hand truck", longest=.6):
    for s in (-1, 1):
        S.tube([(tx + s * .17, F + .05, tz + .0), (tx + s * .17, F + .5, tz - .075), (tx + s * .17, F + 1.0, tz - .155), (tx + s * .165, F + 1.2, tz - .165), (tx + s * .16, F + 1.29, tz - .115), (tx + s * .16, F + 1.32, tz - .03)], [.017, .017, .017, .016, .015, .015], mat="oak", seg=14)
        S.tube([(tx + s * .16, F + 1.31, tz - .055), (tx + s * .16, F + 1.323, tz + .02)], .0185, mat="iron", seg=14, res=1)
        S.tube([(tx + s * .17, F + .3, tz - .04), (tx + s * .19, F + .2, tz - .08), (tx + s * .19, F + .11, tz - .09)], .009, mat="iron", seg=10)
    for y in (.3, .58, .86, 1.1):
        zc = tz - .16 * y
        S.box(.35, .045, .014, (tx, F + y, zc + .002), mat="iron", bevel=.004, rot=[("X", -9)], seg=2)
        for s in (-1, 1):
            S.lathe([(0, 0), (.0075, 0), (.006, .004), (0, .005)], (tx + s * .165, F + y, zc + .011), mat="iron", axis="Z", seg=12)
    S.plate([(-.2, -.01), (.2, -.01), (.2, .12), (.17, .17), (-.17, .17), (-.2, .12)], [], .006, (tx, F + .055, tz), mat="iron", bevel=.002, rot=[("X", 90)], seg=2)
HW = S.node("hand truck wheels", (tx, F + .11, tz - .09))
c = (tx, F + .11, tz - .09)
S.cyl(.010, .50, c, HW, "iron", "X", 14)
for s in (-1, 1):
    w_ = (c[0] + s * .229, c[1], c[2])
    S.lathe([(.078, -.017), (.098, -.018), (.106, -.012), (.109, 0), (.106, .012), (.098, .018), (.078, .017), (.078, -.017)], w_, HW, "rubber", "X", 26)
    S.lathe([(.066, -.014), (.080, -.014), (.080, .014), (.066, .014), (.066, -.014)], w_, HW, "iron", "X", 22)
    S.lathe([(.0, -.024), (.018, -.024), (.022, -.018), (.022, .018), (.018, .024), (0, .024)], w_, HW, "iron", "X", 20)
    for i in range(6):
        g = math.radians(60 * i)
        S.tube([(w_[0], w_[1] + .016 * math.cos(g), w_[2] + .016 * math.sin(g)), (w_[0], w_[1] + .07 * math.cos(g), w_[2] + .07 * math.sin(g))], .006, HW, "iron", 8, res=1)

# ── lamps: black rod and gallery, a white glass bell with its bulb; the stock room's enamel cone ──
with P(name="proto lamp", longest=.3):
    o = 50
    S.lathe([(0, 0), (.062, 0), (.066, -.006), (.062, -.014), (.045, -.022), (.022, -.032), (.014, -.046), (.0, -.046)], (0, o, 0), mat="black", seg=32)
    S.cyl(.0075, .40, (0, o - .24, 0), mat="black", seg=14, bevel=.001)
    S.lathe([(0, .030), (.012, .030), (.016, .022), (.012, .014), (.018, .006), (.030, -.004), (.034, -.022), (.034, -.050), (.030, -.058), (.052, -.068), (.066, -.082), (.068, -.100), (.060, -.104), (.0, -.104)], (0, o - .44, 0), mat="black", seg=26)
    for i in range(3):
        g = 2 * math.pi * i / 3
        S.lathe([(0, 0), (.004, 0), (.004, .010), (.007, .012), (.007, .018), (0, .019)], (.066 * math.cos(g), o - .534, .066 * math.sin(g)), mat="satin", axis="X", seg=12, rot=[("Y", -math.degrees(g))])
with P(name="proto lamp shade", longest=.3):
    S.lathe([(.056, -.002), (.060, -.012), (.078, -.026), (.112, -.050), (.142, -.084), (.158, -.124), (.164, -.160), (.170, -.172), (.167, -.177), (.160, -.172), (.154, -.124), (.138, -.087), (.109, -.054), (.075, -.030), (.054, -.014)], (0, o - .535, 0), mat="opal", seg=40)
with P(name="proto lamp bulb", longest=.3):
    S.lathe([(0, .02), (.013, .02), (.014, -.02), (.020, -.045), (.030, -.066), (.033, -.086), (.028, -.105), (.014, -.117), (0, -.120)], (0, o - .60, 0), mat="bulb", seg=24)
with P(name="proto cone", longest=.3):
    S.tube([(1, o, 0), (1, o - .3, 0)], .0035, mat="black", seg=8, res=1)
    S.lathe([(0, 0), (.036, 0), (.038, -.006), (.02, -.014), (0, -.015)], (1, o, 0), mat="black", seg=24)
    S.lathe([(0, .05), (.010, .05), (.018, .04), (.020, .0), (.026, -.006), (.05, -.026), (.12, -.080), (.165, -.112), (.170, -.120), (.166, -.121), (.118, -.086), (.03, -.014), (0, -.012)], (1, o - .34, 0), mat="coneenamel", seg=28)

# ── on and about the counter: the wrapping-paper roll in its cutter; a bracket shelf for the plant ──
rx, ry_, rz = -2.33, top, -5.12
with P(name="paper stand"):
    for s in (-1, 1):
        S.plate([(-.075, 0), (.075, 0), (.078, .012), (.045, .022), (.03, .05), (.022, .12), (.014, .135), (-.014, .135), (-.022, .12), (-.03, .05), (-.045, .022), (-.078, .012)], [], .010, (rx, ry_, rz + s * .245 - .005), mat="cast_iron", bevel=.003, seg=2)
        S.lathe([(0, 0), (.012, 0), (.012, .006), (.006, .010), (0, .011)], (rx, ry_ + .112, rz + s * .25), mat="satin", axis="Z", seg=18, rot=[] if s > 0 else [("Y", 180)])
    S.tube([(rx, ry_ + .112, rz - .245), (rx, ry_ + .112, rz + .245)], .007, mat="nickel", seg=12, res=1)
    S.box(.03, .004, .5, (rx + .07, ry_ + .05, rz), mat="nickel", bevel=.001, rot=[("Z", 24)], seg=1)
with P(name="wrapping paper", longest=1):
    S.lathe([(.016, -.215), (.083, -.215), (.0845, -.213), (.0845, .213), (.083, .215), (.016, .215), (.016, -.215)], (rx, ry_ + .112, rz), mat="kraft", axis="Z", seg=30)
    S.strip([(0, .0), (.0, .001)], 0, .001, mat="kraft", nx=1)
S.PARTS.pop()
px, py = -1.62, 2.46
with P(name="plant shelf", longest=.2):
    S.plate([(-.15, 0), (.15, 0), (.15, .10), *arc(0, .10, .15, 0, 180, 14)[1:-1], (-.15, .10)], [], .022, (px, py, PART), mat="walnut", bevel=.006, rot=[("X", 90)], seg=3)
    S.plate([(0, 0), (.13, 0), (.128, -.02), (.10, -.03), (.075, -.05), (.055, -.085), (.03, -.11), (.012, -.14), (0, -.15)], [], .022, (px + .011, py - .022, PART), mat="walnut", bevel=.004, rot=[("Y", -90)], seg=2)

S.write(OUT / "corner_grocery_inside_mesh.js", longest=.5, reach=.14, rays=12)
