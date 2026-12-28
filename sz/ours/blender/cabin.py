"""cabin.py: a small log cabin with its room, as the boundary patrol cabins of Mount McKinley National Park were built about 1930: round peeled logs with saddle notches and battered ends, 12 x 14 ft inside, a medium gable
roof on a ridge log and purlins that runs on over a porch, the porch gable of poles. Inside a sheet-iron stove with its pipe, a pole bunk, a table with a drawer under the window, shelves, a chest, a wood box; loose things are nodes
of their own. The snow, the glass's look and the light are made in the module.
Axes: +Z = the porch and the door, x = 0 the ridge, y = 0 the ground; the room runs from z = 0 back to z = -4.27, x from -1.83 to 1.83, floor y = .28. Output cabin_mesh.js; module lib/en/props/cabin.js."""
import math
import random
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
import ward2_parts as Q

OUT = Path(sys.argv[-1])
S.reset()
_box = S.box
S.box = lambda *a, **k: _box(*a, **{"seg": 1, **k})
_cyl = S.cyl


def cyl(r, h, at, node="", mat="brass", axis="Y", seg=32, bevel=.001, **k):
    """small pins, nails and rivets: few sides, no bevel"""
    return _cyl(r, h, at, node, mat, axis, seg=min(seg, 8), bevel=0, **k) if r < .010 and h < .2 else _cyl(r, h, at, node, mat, axis, seg=seg, bevel=bevel, **k)


S.cyl = cyl
TAU, RAD = 2 * math.pi, math.pi / 180
F = .28                                   # floor
R, STEP = .130, .235                      # wall logs: 26 cm thick (10 in), each course sunk 2.5 cm into the one below
XI, DI = 1.83, 4.27                       # half the room, its depth: 12 x 14 ft
XW, ZF, ZB = XI + R, R, -DI - R           # middle lines of the walls
SL, YR = .667, 3.70                       # slope of the roof (one third pitch), underside of the boards at the ridge
RUN = math.hypot(1, SL)
ZP0, ZP1 = -4.87, 1.75                    # the roof from back to porch
XE = 2.46                                 # eaves
rnd = random.Random(12)


_sweep = P.sweep


def _bar(pts, rad, node="", mat="brass", *a, **k):
    """poles take the logs' picture, whose grain runs along v; ward_parts.sweep has u along the bar"""
    ob = _sweep(pts, rad, node, mat, *a, **k)
    if k.get("uv") == "strip" and mat in ("log", "log_in", "pole", "bark"):
        for q in ob.data.uv_layers.active.data:
            q.uv = (q.uv[1], q.uv[0])
    return ob


P.sweep = _bar


def under(x):
    return YR - SL * abs(x)


def grain():
    return ("grain", rnd.uniform(0, 3), rnd.uniform(0, 3))


def bd(w, h, d, at, mat="board", node="", name=None, longest=.8, bevel=.003, rot=None, seg=1, axis=None):
    """a board: its own grain along its longest side"""
    uv = grain() + ((axis,) if axis is not None else ())
    with S.part(name=name, longest=longest) if name else S.part(longest=longest):
        return S.box(w, h, d, at, node, mat, bevel, seg=seg, uv=uv, rot=rot)


def log(axis, a, b, c, r, name, seed, seg=12, ends=("bat", "bat"), clip=None, node="", mat="log", step=.62, taper=0.0, wob=1.0):
    """a peeled pole from a to b along axis 'x' (c = y, z), 'z' (c = x, y) or 'y' (c = x, z), not quite round nor straight; ends battered (rounded with the axe) or cut flat; clip(y) = how far |x| may reach (the roof)"""
    q = random.Random(seed)
    o = [q.uniform(0, 50) for _ in range(6)]
    L = b - a
    n = max(2, int(L / step))
    st = [(a + L * i / n, 1.0) for i in range(1, n)]
    fit = lambda e, s: [(e, .55), (e + s * .018, .80), (e + s * .05, .95), (e + s * .10, 1.0)] if s > 0 else [(e - .10, 1.0), (e - .05, .95), (e - .018, .80), (e, .55)]
    A = fit(a, 1) if ends[0] == "bat" else [(a, 1.0)]
    B = fit(b, -1) if ends[1] == "bat" else [(b, 1.0)]
    st = A + [(t, k) for t, k in st if A[-1][0] + .06 < t < B[0][0] - .06] + B
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings = []
    for t, k in st:
        rr = r * (1 - taper * (t - a) / L) * k
        dx, dy = .006 * wob * math.sin(t * 1.1 + o[0]), .005 * wob * math.sin(t * 1.4 + o[1])
        ring = []
        for j in range(seg):
            g = TAU * j / seg
            rad = rr * (1 + wob * (.014 * math.sin(2 * g + o[2] + t * .5) + .010 * math.sin(3 * g + o[3] - t * 1.3) + .012 * math.sin(t * 2.7 + o[4])))
            u, v = dx + rad * math.cos(g), dy + rad * math.sin(g)
            if axis == "x":
                y, x = c[0] + v, t
                if clip:
                    m = clip(y)
                    x = max(-m, min(m, x))
                p = (x, y, c[1] + u)
            elif axis == "z":
                p = (c[0] + u, c[1] + v, t)
            else:
                p = (c[0] + u, t, c[1] + v)
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for j in range(seg):
            j1 = (j + 1) % seg
            f = bm.faces.new([rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]])
            t0, t1, a0, a1 = st[i][0], st[i + 1][0], TAU * r * j / seg, TAU * r * (j + 1) / seg
            for lp, w in zip(f.loops, ((a0, t0), (a1, t0), (a1, t1), (a0, t1))):
                lp[lay].uv = (w[0] + o[4], w[1] + o[5])
    for ring, t in ((rings[0], a), (rings[-1], b)):
        f = bm.faces.new(ring)
        for j, lp in enumerate(f.loops):
            lp[lay].uv = (o[4] + r * math.cos(TAU * j / seg), o[5] + r * math.sin(TAU * j / seg))
    with S.part(name=name, longest=.75, wear_from=.8):
        return S._add(S._from_bm(bm), node, mat, angle=65, uv="strip")


# ── the walls: round logs, courses of neighbouring walls half a log apart (saddle notches), cut for the door and the two windows ──
DOOR = (.27, 1.23)                        # hole in the front wall
WF = (-1.19, -.41, 1.305, 2.010)          # front window: x0, x1, y0, y1
WL = (-1.94, -1.16, 1.1875, 1.8925)       # left window: z0, z1, y0, y1
NS, NE = 10, 15
sd = 100
for s in (1, -1):
    for i in range(NS):
        y, sd = R + STEP * i, sd + 1
        last = i == NS - 1
        a, b = (ZB - .43, 1.70) if last else (ZB - .30 - .05 * (i % 3), ZF + .30 + .04 * ((i + 1) % 3))
        holes = [WL[:2]] if s < 0 and WL[2] < y < WL[3] else []
        cuts = [(a, holes[0][0], ("bat", "cut")), (holes[0][1], b, ("cut", "bat"))] if holes else [(a, b, ("bat", "bat"))]
        for p, q, e in cuts:
            log("z", p, q, (s * XW, y), R, "side wall", sd + 40 * (p > -2), ends=e)
clip = lambda y: min(XW + .32, max(.04, (YR - y) / SL - .01))
for z, nm in ((ZF, "front wall"), (ZB, "back wall")):
    for i in range(NE):
        y, sd = R + STEP / 2 + STEP * i, sd + 1
        e = XW + .27 + .04 * (i % 3)
        holes = []
        if z == ZF:
            holes = ([WF[:2]] if WF[2] < y < WF[3] else []) + ([DOOR] if y < 2.24 else [])
        xs = [-e] + [v for h in holes for v in h] + [e]
        for k in range(0, len(xs), 2):
            log("x", xs[k], xs[k + 1], (y, z), R, nm, sd + 60 * k, ends=("bat" if k == 0 else "cut", "bat" if k == len(xs) - 2 else "cut"), clip=clip)
# chinking: a rope of moss and clay in every seam, inside and outside
def chink(axis, a, b, y, mid):
    for q in (1, -1):
        o = mid + q * .080
        n = max(1, int((b - a) / 1.3))
        pts = [((a + (b - a) * i / n, y + .002 * math.sin(i * 2.1 + y * 9), o) if axis == "x" else (o, y + .002 * math.sin(i * 2.1 + y * 9), a + (b - a) * i / n)) for i in range(n + 1)]
        with S.part(name="chinking", longest=1.6, wear_from=.8):
            P.sweep(pts, .023, "", "chink", 5, uv="strip")


for s in (1, -1):
    for i in range(NS - 1):
        y = R + STEP * (i + .5)
        cut = s < 0 and WL[2] - .02 < y < WL[3] + .02 and not (abs(y - WL[2]) < .02 or abs(y - WL[3]) < .02)
        for a, b in ([(ZB + .1, WL[0]), (WL[1], ZF - .1)] if cut else [(ZB + .1, ZF - .1)]):
            chink("z", a, b, y, s * XW)
for z in (ZF, ZB):
    for i in range(NE - 1):
        y = R + STEP * (i + 1)
        e = min(XW - .1, clip(y) - .12)
        if e < .15:
            continue
        xs = [-e, e]
        if z == ZF:
            hs = ([WF[:2]] if WF[2] + .02 < y < WF[3] - .02 else []) + ([DOOR] if y < 2.22 else [])
            xs = [-e] + [v for h in hs for v in h] + [e]
        for k in range(0, len(xs), 2):
            chink("x", xs[k], xs[k + 1], y, z)
# field stones under the end walls, a dark bed under the floor
for z in (ZF, ZB):
    x = -XW + .1
    while x < XW - .12:
        w = rnd.uniform(.22, .40)
        with S.part(name="footing stone", longest=.3):
            S.box(w - .015, .16, .27, (x + w / 2, .08, z), "", "stone", .03, seg=1, uv=("box", rnd.random(), rnd.random()), rot=[("Y", rnd.uniform(-3, 3))])
        x += w
bd(2 * XI + .1, .20, DI + .1, (0, .145, -DI / 2), "dark", name="floor bed", longest=1.2)
# floor boards, run along z
n = 24
w = 2 * (XI + .03) / n
for i in range(n):
    x = -XI - .03 + (i + .5) * w
    c = -DI * (.32 + .36 * ((i * 7) % 5) / 4)
    for a, b in ((-DI - .03, c), (c, .03)):
        bd(w - .003, .03, b - a - .002, (x, F - .015 - rnd.random() * .0012, (a + b) / 2), "floor", name="cabin floor", longest=1.5, bevel=.0025)

# a peeled pole in each corner of the room, over the seam of the two walls
for sx in (1, -1):
    for z in (-.012, -DI + .012):
        with S.part(name="corner pole", longest=.6, wear_from=.7):
            P.sweep([(sx * (XI - .004), F + (under(XI) - .10 - F) * t, z) for t in (0, .25, .5, .75, 1)], [.040, .041, .039, .040, .038], "", "pole", 12, uv="strip")

# ── the roof: ridge log, purlins, boards down the slope, tar paper ──
log("z", -4.93, 1.80, (0, YR - .11 * RUN), .110, "ridge log", 501, step=.5, mat="log_in")
for s in (1, -1):
    log("z", -4.92, 1.79, (s * 1.0, under(1.0) - .095 * RUN), .095, "purlin", 502 + s, step=.5, mat="log_in")
n = 38
w = (ZP1 - ZP0) / n
ang = math.degrees(math.atan(SL))
for s in (1, -1):
    for i in range(n):
        ln = XE * RUN + rnd.uniform(-.012, .012)
        x = ln / RUN / 2
        o = .0125 * RUN
        bd(ln, .025, w - .0015, (s * x, under(x) + o, ZP0 + (i + .5) * w), "board", name="roof board", longest=1.6, bevel=.0025, rot=[("Z", -s * ang)])
    x = (XE - .015) / 2
    bd((XE - .015) * RUN, .010, ZP1 - ZP0 - .03, (s * x, under(x) + (.025 + .005) * RUN, (ZP0 + ZP1) / 2), "tarpaper", name="tar paper", longest=1.7, bevel=.002, rot=[("Z", -s * ang)])

# ── the porch: posts, tie beam, king post and struts, end rafters, floor, step ──
PZ = 1.50
for s in (1, -1):
    log("y", 0, 2.16, (s * XW, PZ), .095, "porch post", 520 + s, seg=14, ends=("cut", "cut"))
    log("y", 2.32, under(1.0) - .19 * RUN + .03, (s * 1.0, PZ), .055, "gable strut", 524 + s, seg=12, ends=("cut", "cut"))
    m = 9
    pts = [(s * XE * .985 * i / m, under(XE * .985 * i / m) - .055 * RUN, PZ + .12) for i in range(m + 1)]
    with S.part(name="end rafter", longest=.8, wear_from=.8):
        P.sweep(pts, [.055 + .002 * math.sin(i * 2) for i in range(m + 1)], "", "log", 12, uv="strip")
log("x", -XW - .28, XW + .28, (2.245, PZ), .105, "tie beam", 530, clip=lambda y: clip(y) + .05)
log("y", 2.32, YR - .21 * RUN + .04, (0, PZ), .065, "king post", 531, seg=12, ends=("cut", "cut"))
for x in (-1.62, -.55, .55, 1.62):
    log("z", .24, 1.58, (x, .115), .075, "porch joist", 540 + int(x * 10), seg=10, ends=("cut", "cut"), step=.6)
n = 9
w = (1.62 - .265) / n
for i in range(n):
    bd(3.96 - rnd.uniform(0, .05), .034, w - .006, (rnd.uniform(-.012, .012), .205 - .017 + .0, .265 + (i + .5) * w), "porch", name="porch floor", longest=1.4, bevel=.004)
log("x", -.05, 1.55, (.075, 1.84), .085, "step log", 545, seg=14)
with S.part(name="step log", longest=.8):
    bd(1.54, .03, .19, (.75, .145, 1.84), "porch", name="step board", bevel=.006)
PF = .205                                 # porch floor

# ── frames ──


def place(wall, u, y, w):
    """a point of a wall: u along it, w outwards from its middle line"""
    return (u, y, ZF + w) if wall == "f" else (-XW - w, y, u)


def wb(wall, du, dy, dw, u, y, w, mat, node="", name=None, bevel=.003, longest=.8, seg=1):
    return bd(*((du, dy, dw) if wall == "f" else (dw, dy, du)), place(wall, u, y, w), mat, node, name, longest, bevel, seg=seg)


def quad(wall, u0, u1, y0, y1, w, node, mat, name):
    bm = bmesh.new()
    vs = [bm.verts.new(place(wall, u, y, w)) for u, y in ((u0, y0), (u1, y0), (u1, y1), (u0, y1))]
    f = bm.faces.new(vs)
    lay = bm.loops.layers.uv.new("UVMap")
    for lp, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[lay].uv = q
    me = S.bpy.data.meshes.new("pane")
    bm.to_mesh(me)
    bm.free()
    with S.part(name=name, longest=2):
        S._add(me, node, mat, uv="strip")


def strap(axis, at, ln, node, sgn, name="strap hinge"):
    """a strap hinge: a tapering strap from its barrel; at = the barrel's middle, sgn = the way the strap runs along the wall, axis 'f' / 'l' = the wall, 'd' = the door's inside"""
    x, y, z = at
    out = (0, 0, 1) if axis == "f" else (-1, 0, 0) if axis == "l" else (0, 0, -1)
    with S.part(name=name, longest=.3):
        S.cyl(.007, .056, at, node, "iron", "Y", seg=12)
        for k, (l0, l1, h) in enumerate(((0, .4, .034), (.4, .8, .027), (.8, 1.0, .020))):
            m, d = (l0 + l1) / 2 * ln * sgn, (l1 - l0) * ln + .001
            if axis == "l":
                S.box(.0035, h, d, (x, y, z + m), node, "iron", .0012)
            else:
                S.box(d, h, .0035, (x + m, y, z), node, "iron", .0012)
        for k in (.18, .52, .9):
            c = (x, y, z + sgn * k * ln) if axis == "l" else (x + sgn * k * ln, y, z)
            S.cyl(.0055, .005, tuple(c[i] + out[i] * .003 for i in range(3)), node, "iron", "X" if axis == "l" else "Z", seg=10, bevel=.0015)


def window(wall, u0, u1, y0, y1, tag):
    uc, h, yc = (u0 + u1) / 2, y1 - y0, (y0 + y1) / 2
    T = .038
    for u in (u0 + T / 2 - .004, u1 - T / 2 + .004):
        wb(wall, T, h + .03, .315, u, yc, 0, "frame", name="window frame")
    wb(wall, u1 - u0 + .012, T, .315, uc, y1 - T / 2 + .012, 0, "frame", name="window frame")
    wb(wall, u1 - u0 + .06, T, .400, uc, y0 + T / 2 - .012, .010, "frame", name="window sill", bevel=.006)
    a, b, c, d = u0 + T - .004, u1 - T + .004, y0 + T - .012, y1 - T + .012            # the light opening
    B, sw = .042, .02
    for u in (a + B / 2, b - B / 2):
        wb(wall, B, d - c, .034, u, (c + d) / 2, sw, "sash", name="window sash", seg=2)
    for y in (c + B / 2, d - B / 2):
        wb(wall, b - a - 2 * B + .002, B, .034, uc, y, sw, "sash", name="window sash", seg=2)
    wb(wall, .020, d - c - 2 * B + .002, .026, uc, (c + d) / 2, sw, "sash", name="window sash")
    wb(wall, b - a - 2 * B + .002, .020, .0255, uc, (c + d) / 2, sw, "sash", name="window sash")
    for i in (0, 1):
        for j in (0, 1):
            p0, p1 = (a + B, uc - .010) if i == 0 else (uc + .010, b - B)
            q0, q1 = (c + B, (c + d) / 2 - .010) if j == 0 else ((c + d) / 2 + .010, d - B)
            quad(wall, p0 - .003, p1 + .003, q0 - .003, q1 + .003, sw + .001 * (i + 2 * j - 1), "", "glass", "window pane")
    # two shutters: three boards each on two ledges, straps, a pull; they hinge on the outside edge of the frame and fold back on the wall
    sy0, sy1 = y0 + .034, y1 + .014
    for s, u in ((1, u0), (-1, u1)):
        nm = f"{tag} shutter {'a' if s > 0 else 'b'}"
        S.node(nm, place(wall, u, sy0, .200))
        lw = (u1 - u0) / 2 - .0015
        for k in range(3):
            wb(wall, lw / 3 - .0012, sy1 - sy0, .024, u + s * (k + .5) * lw / 3, (sy0 + sy1) / 2, .180 - .0006 * (k == 1), "shutter", nm, bevel=.003)
        for y in (sy0 + .13, sy1 - .13):
            wb(wall, lw - .10, .070, .018, u + s * (lw / 2 + .012), y, .160, "shutter", nm, bevel=.004)
            strap(wall, place(wall, u, y, .1955), lw * .82, nm, s)
            for k in (0, 1, 2):
                c0 = place(wall, u + s * (k + .5) * lw / 3, y + .012 * (-1) ** k, .1505)
                with S.part(name="clench nail"):
                    S.cyl(.004, .003, c0, nm, "iron", "Z" if wall == "f" else "X", seg=8, bevel=.001)
        c0 = place(wall, u + s * (lw - .045), (sy0 + sy1) / 2, .194)
        with S.part(name="shutter pull"):
            S.cyl(.016, .004, c0, nm, "iron", "Z" if wall == "f" else "X", seg=16)
            P.ring([(.020 + .0032 * math.cos(t), .0032 * math.sin(t)) for t in [TAU * q / 6 for q in range(6)]], place(wall, u + s * (lw - .045), (sy0 + sy1) / 2 - .018, .199), nm, "iron", "Z" if wall == "f" else "X", 16)
    for u in (u0, u1):                    # pintles on the frame
        for y in (sy0 + .13, sy1 - .13):
            with S.part(name="shutter pintle"):
                wb(wall, .020, .024, .030, u + (.0 if u == u0 else 0), y - .043, .172, "iron", bevel=.002)
                S.cyl(.0045, .036, place(wall, u, y - .030, .200), "", "iron", "Y", seg=10)


window("f", *WF, "front")
window("l", *WL, "side")

# the door: frame, stops, threshold, five boards on three ledges with a brace, straps on the inside, a thumb latch through the leaf
T = .045
x0, x1 = DOOR
yt = 2.245
for x in (x0 + T / 2, x1 - T / 2):
    bd(T, yt - .02, .315, (x, (yt + .02) / 2, ZF), "frame", name="door frame", bevel=.004)
bd(x1 - x0, T, .315, ((x0 + x1) / 2, yt - T / 2 + .008, ZF), "frame", name="door frame", bevel=.004)
bd(x1 - x0 - .01, F + .012, .312, ((x0 + x1) / 2, (F + .012) / 2, ZF), "frame", name="door sill", bevel=.008, axis=0)
for x in (x0 - .018, x1 + .018):         # casing boards over the joint of frame and logs
    bd(.095, yt - .20 + .065, .024, (x, (.20 + yt + .065) / 2, ZF + .1575 + .011), "frame", name="door casing", bevel=.004)
bd(x1 - x0 + .19, .095, .026, ((x0 + x1) / 2, yt + .020, ZF + .1575 + .012), "frame", name="door casing", bevel=.004)
a, b, c, d = x0 + T, x1 - T, F + .016, yt - T + .008
for x in (a + .009, b - .009):
    bd(.018, d - c, .022, (x, (c + d) / 2, .0425), "frame", name="door stop")
bd(b - a, .018, .022, ((a + b) / 2, d - .009, .0425), "frame", name="door stop")
DN = S.node("front door", (b, c, -.0365))
lw = b - a - .006
for k in range(5):
    bd(lw / 5 - .0012, d - c - .006, .036, (b - .003 - (k + .5) * lw / 5, (c + d) / 2, .010 - .0007 * (k % 2)), "door", DN, "front door", bevel=.004, longest=1.0)
for y in (c + .20, (c + d) / 2 - .02, d - .20):
    bd(lw - .10, .110, .026, ((a + b) / 2, y, -.021), "door", DN, "door ledge", bevel=.005)
    strap("d", (b - .001, y, -.0365), .60, DN, -1, "door hinge")
    for k in range(5):
        with S.part(name="clench nail"):
            S.cyl(.0045, .003, (b - .003 - (k + .5) * lw / 5, y + .028, .0290), DN, "iron", "Z", seg=8, bevel=.001)
y0, y1 = c + .255, (c + d) / 2 - .075
ln = math.hypot(lw - .26, y1 - y0)
bd(.095, ln + .02, .024, ((a + b) / 2, (y0 + y1) / 2, -.020), "door", DN, "door brace", bevel=.004, rot=[("Z", math.degrees(math.atan2(lw - .26, y1 - y0)))])
y0, y1 = (c + d) / 2 + .035, d - .255
ln = math.hypot(lw - .26, y1 - y0)
bd(.095, ln + .02, .024, ((a + b) / 2, (y0 + y1) / 2, -.020), "door", DN, "door brace", bevel=.004, rot=[("Z", math.degrees(math.atan2(lw - .26, y1 - y0)))])
LX, LY = a + .150, F + 1.115
with S.part(name="door pull"):
    S.box(.045, .20, .004, (LX, LY - .05, .030), DN, "iron", .0015)
    P.sweep(P.path([(LX, LY + .01, .032), (LX, LY - .005, .066), (LX, LY - .125, .066), (LX, LY - .14, .032)], .02), .0065, DN, "iron", 10)
    S.box(.030, .085, .004, (a + .03, LY, -.0100), DN, "iron", .0012)
LN = S.node("door latch", (LX, LY + .045, -.012), DN)
with S.part(name="door latch"):
    S.cyl(.0055, .075, (LX, LY + .045, .002), LN, "iron", "Z", seg=12)
    S.box(.205, .022, .006, (LX - .0775, LY + .045, -.0400), LN, "iron", .002)
    S.cyl(.013, .010, (LX, LY + .045, -.0400), LN, "iron", "Z", seg=16)
    S.box(.052, .020, .005, (LX + .022, LY + .045, .0370), LN, "iron", .002)
with S.part(name="latch keeper"):
    S.box(.026, .075, .004, (x0 + T / 2, LY + .035, -.0295), "", "iron", .0015)
    S.box(.012, .010, .030, (x0 + T / 2 + .006, LY + .026, -.0420), "", "iron", .002)
    S.box(.012, .052, .005, (x0 + T / 2 + .006, LY + .046, -.0560), "", "iron", .002)

# ── the stove ──
SX, SZ, HB = -1.20, -3.42, F + .10        # its middle; the top of the hearth
for k in range(7):
    bd(.92 / 7 - .002, .035, 1.12, (SX - .46 + (k + .5) * .92 / 7, F + .0175, SZ + .02), "board", name="hearth box")
for s in (1, -1):
    bd(.030, .10, 1.16, (SX + s * .475, F + .05, SZ + .02), "board", name="hearth box")
    bd(.92, .10, .030, (SX, F + .05, SZ + .02 + s * .565), "board", name="hearth box")
with S.part(name="hearth stones", longest=.4):
    for i in range(6):
        for j in range(7):
            S.box(.146 + rnd.uniform(-.012, .004), .055 + rnd.uniform(-.006, .008), .148 + rnd.uniform(-.012, .004), (SX - .46 + (i + .5) * .153, F + .058, SZ - .53 + (j + .5) * .157), "", "stone", .014, seg=1, uv=("box", rnd.random(), rnd.random()), rot=[("Y", rnd.uniform(-7, 7))])
BY0, BY1, BW, BD = HB + .20, HB + .56, .40, .68
t = .006
ZS = SZ + BD / 2                          # front of the body
with S.part(name="stove body", longest=.3):
    for s in (1, -1):
        S.box(t, BY1 - BY0, BD, (SX + s * (BW / 2 - t / 2), (BY0 + BY1) / 2, SZ), "", "stove", .002)
    S.box(BW - 2 * t, BY1 - BY0, t, (SX, (BY0 + BY1) / 2, SZ - BD / 2 + t / 2), "", "stove", .001)
    S.box(BW, t, BD, (SX, BY0 - t / 2, SZ), "", "stove", .002)
    hx, h0, h1 = .115, .085, .285          # the firing hole
    o = [(-BW / 2, 0), (BW / 2, 0), (BW / 2, BY1 - BY0), (-BW / 2, BY1 - BY0)]
    S.plate(o, [[(-hx, h0), (hx, h0), (hx, h1), (-hx, h1)]], t, (SX, BY0, ZS - t), "", "stove", .0015)
    S.box(BW + .05, .012, BD + .05, (SX, BY1 + .006, SZ), "", "stove", .004, seg=2)
    for s in (1, -1):                      # a rolled rim round the foot and seams with rivets
        P.sweep([(SX + s * (BW / 2 + .002), BY0 + .004, SZ - BD / 2), (SX + s * (BW / 2 + .002), BY0 + .004, SZ + BD / 2)], .006, "", "stove", 10)
        for k in range(6):
            S.cyl(.0045, .004, (SX + s * (BW / 2 + .001), BY1 - .025, SZ - BD / 2 + .06 + k * .112), "", "stove", "X", seg=8, bevel=.0012)
with S.part(name="stove lid"):
    for z in (SZ + .16, SZ - .06):
        S.lathe([(0, .0), (.092, 0), (.092, .004), (.088, .006), (.075, .0045), (.020, .0045), (.016, .003), (0, .003)], (SX, BY1 + .012, z), "", "stove", "Y", 36)
        S.box(.030, .003, .009, (SX + .055, BY1 + .0175, z), "", "slot", .001)
with S.part(name="stove leg"):
    for sx in (1, -1):
        for sz in (1, -1):
            pts = [(SX + sx * (BW / 2 - .035), BY0 + .01, SZ + sz * (BD / 2 - .06)), (SX + sx * (BW / 2 + .005), BY0 - .05, SZ + sz * (BD / 2 - .045)), (SX + sx * (BW / 2 - .015), HB + .05, SZ + sz * (BD / 2 - .05)), (SX + sx * (BW / 2 + .022), HB - .012, SZ + sz * (BD / 2 - .035))]
            S.tube(pts, [.017, .017, .012, .016], "", "stove", seg=12)
            S.cyl(.026, .010, (SX + sx * (BW / 2 + .022), HB - .006, SZ + sz * (BD / 2 - .035)), "", "stove", "Y", seg=16, bevel=.003)
with S.part(name="stove ash shelf", longest=.3):
    S.box(BW * .82, .008, .10, (SX, BY0 + .05, ZS + .05), "", "stove", .003, seg=2)
SD = S.node("stove door", (SX - hx - .018, BY0 + h0 - .012, ZS + .010))
with S.part(name="stove door", longest=.2):
    S.box(2 * hx + .034, h1 - h0 + .026, .008, (SX, BY0 + (h0 + h1) / 2, ZS + .006), SD, "stove", .003, seg=2)
    S.box(2 * hx - .05, h1 - h0 - .06, .005, (SX, BY0 + (h0 + h1) / 2 + .01, ZS + .0115), SD, "stove", .002, seg=2)
    for y in (BY0 + h0 + .03, BY0 + h1 - .03):
        S.cyl(.0075, .040, (SX - hx - .018, y, ZS + .012), SD, "stove", "Y", seg=12)
    P.sweep(P.path([(SX + hx - .012, BY0 + .185, ZS + .010), (SX + hx - .012, BY0 + .185, ZS + .050), (SX + hx - .012, BY0 + .135, ZS + .060)], .012), .005, SD, "nickel", 10)
    P.ring([(.0085 + .0028 * math.cos(q), .010 * math.sin(q)) for q in [TAU * k / 10 for k in range(10)]], (SX + hx - .012, BY0 + .128, ZS + .061), SD, "nickel", "Y", 14)
    for k in range(3):
        S.cyl(.010, .0016, (SX - .045 + k * .045, BY0 + h0 + .022, ZS + .0108), SD, "slot", "Z", seg=16, bevel=0)
with S.part(name="stove hinge"):
    for y in (BY0 + h0 + .03 - .028, BY0 + h1 - .03 + .028):
        S.box(.020, .014, .016, (SX - hx - .022, y, ZS + .006), "", "stove", .002)
        S.cyl(.0075, .014, (SX - hx - .018, y, ZS + .012), "", "stove", "Y", seg=12)
# the fire: ash, embers, three burning splits
with S.part(name="stove ash", longest=.06):
    P.surface(lambda u, v: (SX + (u - .5) * (BW - .02), BY0 + .055 + .020 * math.sin(u * 9 + v * 3) * math.sin(v * 7), SZ + BD / 2 - .02 - v * (BD - .04)), 9, 12, .012, "", "ash")
q = random.Random(5)
with S.part(name="stove ember"):
    for i in range(26):
        r = q.uniform(.013, .028)
        Q.lump((SX + q.uniform(-.13, .13), BY0 + .070 + q.uniform(0, .012), SZ + BD / 2 - q.uniform(.07, .42)), r, "", "ember", amp=.35, seed=i, squash=.8, subdiv=2)
with S.part(name="burning log", longest=.2, wear_from=.9):
    for i, (dx, y, z, a) in enumerate(((-.06, .110, .22, 12), (.055, .112, .24, -9), (0, .165, .23, 4))):
        c, s = math.cos(a * RAD), math.sin(a * RAD)
        P.sweep([(SX + dx + s * k * .05, BY0 + y, ZS - z - c * k * .05) for k in range(-3, 4)], [.030, .034, .036, .035, .036, .034, .028], "", "char", 9, uv="strip")
# the pipe, its damper, the tin plates where it goes through the roof, the hat
PX, PZZ, PR = SX, SZ - .235, .062
top = 4.20
with S.part(name="stove pipe", longest=.4):
    S.lathe([(PR + .016, 0), (PR + .016, .006), (PR + .004, .012), (PR + .004, .045), (PR, .046), (PR, .70), (PR + .003, .702), (PR + .003, .735), (PR, .737), (PR, 1.45), (PR + .003, 1.452), (PR + .003, 1.485), (PR, 1.487), (PR, 2.2), (PR + .003, 2.202), (PR + .003, 2.235), (PR, 2.237), (PR, top - BY1 - .012), (PR - .003, top - BY1 - .012), (PR - .003, top - BY1 - .5)], (PX, BY1 + .012, PZZ), "", "pipe", "Y", 32)
    P.sweep([(PX, BY1 + .06, PZZ + PR + .001), (PX, BY1 + .66, PZZ + PR + .001)], .0035, "", "pipe", 8)
with S.part(name="pipe plate", longest=.2):
    for o in (-.006, .038 + .006):
        yy = under(PX) + o * RUN
        S.box(.36 * RUN if o > 0 else .34, .003, .36 if o > 0 else .34, (PX, yy, PZZ), "", "pipe", .001, rot=[("Z", ang)])
    S.lathe([(PR + .13, .0), (PR + .10, .09), (PR + .035, .28), (PR + .001, .42), (PR + .001, .44)], (PX, under(PX) + .02, PZZ), "", "pipe", "Y", 32)
with S.part(name="pipe hat", longest=.2):
    S.lathe([(0, .075), (.02, .073), (.125, .012), (.128, .008), (.126, .005), (.02, .066), (0, .068)], (PX, top + .06, PZZ), "", "pipe", "Y", 36)
    for k in range(3):
        g = TAU * k / 3 + .4
        S.box(.004, .15, .016, (PX + math.cos(g) * (PR + .002), top + .025, PZZ + math.sin(g) * (PR + .002)), "", "pipe", .001, rot=[("Y", -math.degrees(g))])
DM = S.node("stove damper", (PX, BY1 + .50, PZZ))
with S.part(name="stove damper"):
    S.cyl(.0042, 2 * PR + .055, (PX, BY1 + .50, PZZ + .020), DM, "nickel", "Z", seg=10)
    S.cyl(PR - .006, .003, (PX, BY1 + .50, PZZ), DM, "stove", "Y", seg=28)
    P.sweep([(PX + .036 * math.cos(g) * (1 if g < TAU else 1), BY1 + .50 + .011 * math.sin(g), PZZ + PR + .050) for g in [TAU * k / 20 for k in range(16)]], .0030, DM, "nickel", 8, closed=True)
KP = S.node("coffee pot", (SX + .02, BY1 + .0165, SZ + .16), alone=True)
kx, ky, kz = SX + .02, BY1 + .0165, SZ + .16
with S.part(name="coffee pot", longest=.3):
    S.lathe([(0, 0), (.066, 0), (.070, .004), (.066, .05), (.053, .12), (.044, .155), (.046, .160), (.043, .161), (.040, .156), (.048, .12), (.060, .05), (.062, .010), (0, .008)], (kx, ky, kz), KP, "enamel_blue", "Y", 36)
    S.lathe([(.0445, .160), (.0445, .164), (.030, .176), (.012, .180), (.007, .184), (.011, .192), (.008, .199), (0, .200)], (kx, ky, kz), KP, "enamel_blue", "Y", 28)
    P.sweep(P.path([(kx - .055, ky + .080, kz), (kx - .092, ky + .118, kz), (kx - .104, ky + .152, kz)], .02), [.015, .014, .012, .011, .010, .010, .010, .009, .009, .009, .009][:len(P.path([(kx - .055, ky + .080, kz), (kx - .092, ky + .118, kz), (kx - .104, ky + .152, kz)], .02))], KP, "enamel_blue", 14)
    P.sweep(P.path([(kx + .046, ky + .142, kz), (kx + .092, ky + .146, kz), (kx + .096, ky + .070, kz), (kx + .064, ky + .045, kz)], .025), .0055, KP, "enamel_blue", 10)

# ── the wood box and its splits ──


def split(at, ln, axis, r, seed, node="", name="firewood", tilt=0.0):
    """a split piece of firewood lying along an axis: a wedge with a round bark side"""
    q = random.Random(seed)
    k0, spin = q.choice((90, 120, 120, 180)), q.uniform(0, 360)
    arc = [spin + k0 * (i / 5 - .5) for i in range(6)]
    prof = [(r * math.cos(g * RAD), r * math.sin(g * RAD)) for g in arc] + [(-.12 * r * math.cos(spin * RAD) + q.uniform(-.1, .1) * r, -.12 * r * math.sin(spin * RAD))]
    mx, my = sum(p[0] for p in prof) / 7, sum(p[1] for p in prof) / 7
    prof = [((p[0] - mx) * 1.05, (p[1] - my) * 1.05) for p in prof]
    for mat, idx in (("bark", range(0, 5)), ("splitwood", range(5, 7))):
        bm = bmesh.new()
        lay = bm.loops.layers.uv.new("UVMap")
        n = 3
        o = (q.uniform(0, 9), q.uniform(0, 9))

        def pt(j, i):
            t = ln * (i / n - .5) + .006 * math.sin(j * 2.2 + seed) * (1 if i in (0, n) else 0)
            a, b = prof[j % 7][0] * (1 + .05 * math.sin(i * 2 + j)), prof[j % 7][1] * (1 + .05 * math.cos(i * 1.7 + j)) + t * tilt
            return (at[0] + t, at[1] + b, at[2] + a) if axis == "x" else (at[0] + a, at[1] + b, at[2] + t)
        vs = {(j, i): bm.verts.new(pt(j, i)) for j in list(idx) + [idx[-1] + 1] for i in range(n + 1)}
        for j in idx:
            for i in range(n):
                f = bm.faces.new([vs[j, i], vs[j + 1, i], vs[j + 1, i + 1], vs[j, i + 1]])
                for lp, w in zip(f.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))):
                    lp[lay].uv = (o[0] + w[0] * r * .5, o[1] + ln * w[1] / n)
        if mat == "splitwood":
            for i in (0, n):
                f = bm.faces.new([bm.verts.new(pt(j, i)) for j in range(7)])
                for j, lp in enumerate(f.loops):
                    lp[lay].uv = (o[0] + prof[j][0], o[1] + prof[j][1])
        me = S.bpy.data.meshes.new("m")
        cen = S.Vector(at)
        bm.normal_update()
        for f in bm.faces:                 # outwards from the piece's own middle line
            m = f.calc_center_median() - cen
            if abs(m[0 if axis == "x" else 2]) < ln * .49:
                m[0 if axis == "x" else 2] = 0
                m[1] -= (f.calc_center_median() - cen)[0 if axis == "x" else 2] * tilt
            if f.normal.dot(m) < 0:
                f.normal_flip()
        bm.to_mesh(me)
        bm.free()
        with S.part(name=name, longest=.5, wear_from=.95):
            S._add(me, node, mat, uv="strip")


WX, WZ = -1.555, -2.47                    # the wood box
for s in (1, -1):
    for k in range(3):
        bd(.50, .128, .022, (WX, F + .03 + (k + .5) * .131, WZ + s * .24), "crate", name="wood box")
        bd(.022, .128, .46, (WX + s * .24, F + .03 + (k + .5) * .131, WZ), "crate", name="wood box")
bd(.47, .020, .47, (WX, F + .022, WZ), "crate", name="wood box")
for sx in (1, -1):
    for sz in (1, -1):
        bd(.040, .425, .040, (WX + sx * .205, F + .2125, WZ + sz * .205), "crate", name="wood box")
for i in range(15):
    lv, k = divmod(i, 5)
    split((WX, F + .115 + lv * .098, WZ - .155 + k * .078 + .02 * (lv % 2)), .40, "x", .052, 700 + i, name="stove wood")
split((WX - .01, F + .435, WZ - .02), .41, "x", .055, 731, S.node("split log", (WX - .01, F + .435, WZ - .02), alone=True), "split log")

# ── the bunk ──
BX0, BX1, BZ0, BZ1 = .98, 1.79, -4.20, -2.22
for i, (x, z, h) in enumerate(((BX0, BZ0, .98), (BX1, BZ0, .98), (BX0, BZ1, .74), (BX1, BZ1, .74))):
    log("y", F, F + h, (x, z), .042, "bunk post", 800 + i, seg=12, mat="pole", ends=("cut", "bat"))
for i, x in enumerate((BX0, BX1)):
    log("z", BZ0 - .06, BZ1 + .06, (x, F + .37), .040, "bunk rail", 810 + i, seg=12, mat="pole")
for i, (z, hs) in enumerate(((BZ0, (.37, .66, .88)), (BZ1, (.37, .64)))):
    for j, h in enumerate(hs):
        log("x", BX0 - .06, BX1 + .035, (F + h, z), .034, "bunk rail", 820 + 5 * i + j, seg=12, mat="pole")
for k in range(13):
    bd(BX1 - BX0 + .02, .022, .125, ((BX0 + BX1) / 2, F + .418, BZ0 + .10 + k * .149), "board", name="bunk slat")
MX, MY = (BX0 + BX1) / 2, F + .43
hx = (BX1 - BX0) / 2 - .045
with S.part(name="straw mattress", longest=.4):
    P.loft_z([(MX + x, y) for x, y in P.rounded(hx, .065, .055, MY + .067, 4, 3)], BZ0 + .06, BZ1 - .055, .045, "", "ticking", step=.15)
MT = MY + .133
W2 = 2 * hx


def cover(u, v):
    """a wool blanket over the lower two thirds: s runs from the wall side over the mattress and down the room side"""
    ln = W2 + .235
    s = u * ln
    z = BZ1 - .045 - v * 1.30
    wr = .006 * math.sin(z * 13 + s * 5) + .005 * math.sin(z * 5.3 - s * 11)
    foot = max(0, 1 - v / .04)
    if s < W2 - .03:
        x, y = MX + hx - s, MT + .010 + wr * min(1, s / .1) - .015 * foot
    else:
        g = (s - W2 + .03)
        if g < .06:
            a = g / .06 * math.pi / 2
            x, y = MX - hx + .03 - .038 * math.sin(a), MT + .010 - .038 * (1 - math.cos(a)) + wr * .5
        else:
            x, y = MX - hx - .008 - .010 * abs(math.sin(z * 9.0)) * min(1, (g - .06) / .1), MT - .028 - (g - .06) + .010 * math.sin(z * 3.1)
    return (x, y, z)


with S.part(name="wool blanket", longest=.4):
    P.surface(lambda u, v: cover(1 - u, v), 28, 26, .009, "", "blanket", uv=lambda u, v: (u * (W2 + .235), v * 1.30))
PL = S.node("pillow", (MX, MT + .004, BZ0 + .28), alone=True)


def pillow(top):
    def f(u, v):
        a, b = u * 2 - 1, v * 2 - 1
        h = (max(0, 1 - abs(a) ** 2.6) ** .55) * (max(0, 1 - abs(b) ** 2.6) ** .55)
        px, pz = a * .29 * (1 - .05 * b * b), b * .19 * (1 - .06 * a * a)
        y = .055 + (.052 if top else -.051) * h * (1 + (.06 * math.sin(a * 7 + b * 4) if top else 0)) - (.012 * math.exp(-6 * (a * a + b * b)) if top else 0)
        return (MX + px, MT + .004 + y, BZ0 + .28 + pz)
    return f


for tp in (True, False):
    g = pillow(tp)
    with S.part(name="pillow", longest=.2):
        P.surface((lambda u, v, g=g: g(u, 1 - v)) if tp else (lambda u, v, g=g: g(u, v)), 18, 14, .002, PL, "linen", uv=lambda u, v: (u * .58, v * .38))
FB = S.node("folded blanket", (MX + .02, MT + .024, BZ1 - .26), alone=True)
with S.part(name="folded blanket", longest=.4):
    for k in range(4):
        P.loft_z([(MX + .02 + x, y) for x, y in P.rounded(.235 - .004 * (k % 2), .0165, .0155, MT + .024 + .0165 + k * .0325, 4, 3)], BZ1 - .41 + .004 * (k % 2), BZ1 - .12 - .003 * (k % 3), .012, FB, "blanket_red", step=.12)
# boots under the bunk's edge
for i, s in enumerate((1, -1)):
    bx, bz = .80 + .005 * s, BZ1 - .55 + s * .075
    nm = S.node(f"boot {i + 1}", (bx, F, bz), alone=True)
    with S.part(name="boot sole", longest=.1):
        o = [(-.150 + .30 * k / 14, 0) for k in range(15)]
        sole = [(.145 * math.cos(g), .046 * math.sin(g) * (1 + .18 * math.cos(g)) + .006 * s * math.cos(g)) for g in [TAU * k / 28 for k in range(28)]]
        S.plate([(-x, z) for x, z in sole][::1], [], .016, (bx, F + .016, bz), nm, "rubber", .003, rot=[("X", 90)])
        S.box(.080, .014, .070, (bx + .098, F + .007, bz), nm, "rubber", .004)
    rings = []
    for k in range(15):
        v = k / 14
        h = F + .016 + v * .275
        a = max(0, 1 - v / .42)
        toe = a ** .55
        lx0, lx1 = bx - .058 - .088 * toe, bx + .140 - .012 * min(1, v * 3) + .004 * math.sin(v * 9)
        wd = .043 - .004 * v + .006 * max(0, v - .6)
        rings.append([((lx0 + lx1) / 2 + (lx1 - lx0) / 2 * math.cos(g), h, bz + wd * math.sin(g) * (1 + .10 * math.cos(g))) for g in [TAU * j / 22 for j in range(22)]])
    inn = [[(((p[0] - (bx + .036)) * .90 + bx + .036), p[1], (p[2] - bz) * .88 + bz) for p in rr] for rr in rings[:7:-1]]
    with S.part(name="boot", longest=.1, wear_from=.7):
        P.shell(rings + inn, nm, "boot")
    with S.part(name="boot lace"):
        for k in range(5):
            h = F + .13 + k * .032
            x = bx - .062 - .088 * max(0, 1 - (h - F - .016) / .275 / .42) ** .55
            P.sweep([(x + .012, h, bz - .024), (x - .002, h + .004, bz - .010), (x - .003, h + .008, bz + .010), (x + .012, h + .012, bz + .024)], .0022, nm, "lace", 6)

# ── the table under the side window, its drawer, what lies on it ──
TX, TZ, TW, TL, TH = -1.485, -1.55, .60, 1.05, F + .75
for k in range(4):
    bd(TW / 4 - .0015, .028, TL, (TX - TW / 2 + (k + .5) * TW / 4, TH - .014, TZ), "table", name="table top", bevel=.004, seg=2)
for sx in (1, -1):
    for sz in (1, -1):
        bd(.055, TH - F - .028, .055, (TX + sx * (TW / 2 - .055), (TH + F - .028) / 2, TZ + sz * (TL / 2 - .06)), "table", name="table leg", bevel=.005)
    bd(.022, .11, TL - .16, (TX - (TW / 2 - .055), TH - .085, TZ), "table", name="table apron") if sx > 0 else None
for sz in (1, -1):
    bd(TW - .15, .11, .022, (TX, TH - .085, TZ + sz * (TL / 2 - .06)), "table", name="table apron")
    bd(.022, .11, .235, (TX + (TW / 2 - .055), TH - .085, TZ + sz * (.225 + .1175)), "table", name="table apron")
    bd(TW - .14, .020, .030, (TX, TH - .145, TZ + sz * .235), "table", name="drawer runner")
bd(.022, .014, .45, (TX + (TW / 2 - .055), TH - .035, TZ), "table", name="table apron")
DR = S.node("table drawer", (TX + TW / 2 - .044, TH - .135, TZ))
fx = TX + TW / 2 - .044
bd(.022, .086, .444, (fx, TH - .087, TZ), "table", DR, "table drawer", bevel=.004)
for sz in (1, -1):
    bd(.40, .070, .012, (fx - .21, TH - .092, TZ + sz * .205), "board", DR, "table drawer")
bd(.012, .070, .40, (fx - .405, TH - .092, TZ), "board", DR, "table drawer")
bd(.40, .008, .41, (fx - .21, TH - .126, TZ), "board", DR, "table drawer")
with S.part(name="drawer knob"):
    S.lathe([(0, 0), (.008, 0), (.007, .010), (.015, .018), (.016, .025), (.010, .031), (0, .033)], (fx + .010, TH - .087, TZ), DR, "pole", "X", 20)
with S.part(name="drawer spoon", longest=.1):
    for k in range(3):
        z = TZ - .10 + k * .045
        S.box(.105, .0022, .008, (fx - .20, TH - .1200, z), DR, "steel", .0008)
        Q.lump((fx - .125, TH - .1165, z), .019, DR, "steel", amp=.0, seed=1, squash=.28, subdiv=2)
with S.part(name="match box"):
    S.box(.055, .018, .036, (fx - .15, TH - .113, TZ + .10), DR, "matchbox", .001, rot=[("Y", 12)])
with S.part(name="drawer candle"):
    for k in range(2):
        S.cyl(.011, .16, (fx - .28, TH - .111, TZ + .05 + k * .028), DR, "wax", "X", seg=16, bevel=.002)
# lamp
OX, OZ = TX - .10, TZ - .30
OL = S.node("oil lamp", (OX, TH, OZ), alone=True)
with S.part(name="oil lamp", longest=.3):
    S.lathe([(0, .0), (.062, 0), (.064, .004), (.058, .010), (.030, .020), (.016, .034), (.014, .055), (.020, .066), (.024, .070), (0, .070)], (OX, TH, OZ), OL, "brass", "Y", 40)
    S.lathe([(0, .068), (.030, .070), (.052, .085), (.058, .105), (.050, .124), (.026, .134), (.0215, .136), (0, .136)], (OX, TH, OZ), OL, "font", "Y", 40)
    S.lathe([(.022, .134), (.024, .136), (.024, .148), (.019, .152), (.019, .160), (.032, .168), (.033, .186), (.030, .188), (.029, .172), (.010, .170), (.010, .176), (0, .176)], (OX, TH, OZ), OL, "brass", "Y", 36)
    S.cyl(.0022, .034, (OX + .034, TH + .158, OZ), OL, "brass", "X", seg=8)
    S.cyl(.009, .003, (OX + .052, TH + .158, OZ), OL, "brass", "X", seg=20)
    S.box(.014, .008, .0025, (OX, TH + .180, OZ), OL, "wick", .0005)
with S.part(name="lamp chimney glass", longest=.1):
    S.lathe([(.027, .176), (.030, .19), (.038, .215), (.036, .245), (.025, .285), (.022, .36)], (OX, TH, OZ), OL, "glass_lamp", "Y", 40)
with S.part(name="lamp flame", longest=.03):
    S.lathe([(0, 0), (.0055, .003), (.0078, .010), (.0062, .022), (.0026, .036), (0, .043)], (OX, TH + .183, OZ), OL, "flame", "Y", 16)
# mug, plate with bread, book, pencil, playing cards
UX, UZ = TX + .12, TZ + .02
MG = S.node("tin mug", (UX, TH, UZ), alone=True)
with S.part(name="tin mug", longest=.3):
    S.lathe([(0, 0), (.036, 0), (.040, .003), (.041, .078), (.0432, .080), (.0425, .083), (.039, .081), (.0385, .006), (0, .005)], (UX, TH, UZ), MG, "enamel_white", "Y", 36)
    P.sweep(P.path([(UX + .040, TH + .066, UZ), (UX + .072, TH + .064, UZ), (UX + .068, TH + .026, UZ), (UX + .040, TH + .018, UZ)], .016), .0036, MG, "enamel_white", 8)
    S.cyl(.0383, .002, (UX, TH + .062, UZ), MG, "coffee", "Y", seg=32, bevel=0)
DX, DZ = TX + .10, TZ + .30
DS = S.node("tin plate", (DX, TH, DZ), alone=True)
with S.part(name="tin plate", longest=.3):
    S.lathe([(0, 0), (.080, 0), (.084, .002), (.112, .016), (.118, .018), (.119, .020), (.116, .021), (.110, .0185), (.082, .0045), (0, .0035)], (DX, TH, DZ), DS, "enamel_white", "Y", 44)
BR = S.node("bread", (DX - .01, TH + .0036, DZ), alone=True)
with S.part(name="bread", longest=.1, wear_from=.8):
    n = 15                                # a tin loaf: flat under it, a round top wider than its foot
    rings = []
    for k in range(n):
        u = k / (n - 1) * 2 - 1
        q = max(.30, (1 - abs(u) ** 5) ** .5)
        rings.append([(DX - .01 + .043 * q * math.copysign(abs(math.cos(g)) ** .75, math.cos(g)) * (1.10 if math.sin(g) > 0 else 1),
                       TH + .0036 + .030 + (.046 * q * math.sin(g) * (1 + .03 * math.sin(k * 1.9)) if math.sin(g) > 0 else .030 * math.copysign(min(1, abs(math.sin(g)) * 1.7), math.sin(g))),
                       DZ + u * .088) for g in [TAU * t / 24 for t in range(24)]])
    P.shell(rings, BR, "crust")
KX, KZ = TX - .10, TZ + .02
BK = S.node("log book", (KX, TH, KZ), alone=True)
with S.part(name="log book"):
    for y, h, w_, d_, m_ in ((.0015, .003, .150, .215, "bookcloth"), (.0205, .003, .150, .215, "bookcloth"), (.011, .0160, .141, .205, "pages")):
        S.box(w_, h, d_, (KX + (.002 if m_ == "pages" else 0), TH + y, KZ), BK, m_, .0008)
    P.sweep([(KX - .074, TH + .011, KZ - .1075), (KX - .074, TH + .011, KZ + .1075)], .0109, BK, "bookcloth", 12)
PN = S.node("pencil", (KX + .02, TH + .0255, KZ + .01), alone=True)
with S.part(name="pencil"):
    c, s = math.cos(.5), math.sin(.5)
    at = lambda q: (KX + .02 + s * q, TH + .0255, KZ + .01 + c * q)
    P.sweep([at(-.075), at(.058)], .0034, PN, "pencil", 6)
    P.sweep([at(.058), at(.070)], [.0034, .0012], PN, "pole", 6)
    P.sweep([at(.070), at(.074)], [.0012, .0003], PN, "slot", 6)
# chair of poles and boards
CX, CZ = TX + .62, TZ + .10
CH = S.node("chair", (CX, F, CZ), alone=True)
for sx in (1, -1):
    for sz in (1, -1):
        h = .92 if sx > 0 else .44
        with S.part(name="chair leg", longest=.4, wear_from=.7):
            P.sweep([(CX + sx * .185 + (.05 * max(0, t - .45) if sx > 0 else 0), F + h * t, CZ + sz * (.185 - .01 * t)) for t in (0, .25, .5, .75, 1)], [.019, .020, .019, .019, .017], CH, "pole", 12, uv="strip")
        for y in (.17, .30):
            with S.part(name="chair rung", longest=.4, wear_from=.7):
                P.sweep([(CX - .185, F + y, CZ + sz * .182), (CX + .185, F + y, CZ + sz * .182)], .011, CH, "pole", 10, uv="strip")
    with S.part(name="chair rung", longest=.4, wear_from=.7):
        P.sweep([(CX + sx * .185, F + .235, CZ - .182), (CX + sx * .185, F + .235, CZ + .182)], .011, CH, "pole", 10, uv="strip")
for k in range(3):
    bd(.42, .022, .134, (CX, F + .449, CZ - .1365 + k * .1365), "table", CH, "chair seat", bevel=.005, seg=2)
for y in (.66, .82):
    bd(.016, .075, .375, (CX + .185 + .05 * max(0, y / .92 - .45) - .010, F + y, CZ), "table", CH, "chair back", bevel=.004)

# ── shelves on the back wall ──
HX0, HX1, HZ = -.52, .78, -DI + .125
HY = (F + 1.12, F + 1.43, F + 1.74)
for x in (HX0, HX1):
    bd(.026, .80, .22, (x, F + 1.42, HZ + .005), "board", name="shelf side", bevel=.004)
for y in HY:
    bd(HX1 - HX0 - .026, .022, .22, ((HX0 + HX1) / 2, y, HZ + .005), "board", name="shelf board", bevel=.003)
for x in (HX0 + .02, HX1 - .02):
    bd(.045, .90, .03, (x, F + 1.42, -DI - .002), "board", name="shelf batten")


def tin(x, y, z, r, h, mat, i, label=None):
    nm = S.node(f"tin {i}", (x, y, z), alone=True)
    with S.part(name="tin", longest=.3):
        S.lathe([(0, .002), (r - .003, .002), (r - .002, 0), (r, .001), (r, .005), (r - .0015, .006), (r - .0015, h - .006), (r, h - .005), (r, h - .001), (r - .002, h), (r - .003, h - .003), (0, h - .003)], (x, y, z), nm, "tinplate", "Y", 28)
    with S.part(name="tin label", longest=.3):
        P.sweep([(x, y + .008, z), (x, y + h - .008, z)], r - .0006, nm, mat, 28, caps=False, uv="strip")


sy = [y + .011 for y in HY]
k = 1
for x, r, h, m in ((-.42, .038, .11, "label_red"), (-.335, .038, .11, "label_red"), (-.25, .038, .11, "label_green"), (-.150, .050, .125, "label_blue"), (.66, .050, .125, "label_blue")):
    tin(x, sy[1], HZ + .01, r, h, m, k)
    k += 1
tin(-.335 + .043, sy[1] + .11, HZ + .01, .038, .11, "label_green", k)


def jar(x, y, z, i, fill):
    nm = S.node(f"jar {i}", (x, y, z), alone=True)
    with S.part(name="jar glass", longest=.3):
        S.lathe([(0, .0), (.040, 0), (.045, .006), (.046, .105), (.040, .122), (.034, .128), (.034, .142)], (x, y, z), nm, "glass_jar", "Y", 36)
    with S.part(name="jar beans", longest=.1):
        S.lathe([(0, .004), (.040, .004), (.0432, .010), (.0432, .088), (.040, .094), (.02, .099), (0, .100)], (x, y, z), nm, fill, "Y", 32)
    with S.part(name="jar lid"):
        S.lathe([(0, .143), (.0345, .143), (.0345, .128), (.0372, .128), (.0372, .144), (.034, .147), (0, .147)], (x, y, z), nm, "tinplate", "Y", 36)


jar(-.02, sy[1], HZ + .01, 1, "beans")
jar(.085, sy[1], HZ + .01, 2, "peas")
jar(.19, sy[1], HZ + .01, 3, "beans")
# flour sack and enamel bowls, candle in its stick, basin on top
FS = S.node("flour sack", (.40, sy[1], HZ + .01), alone=True)
with S.part(name="flour sack", longest=.1):
    rings = []                            # full below, gathered to a tied neck, the mouth fanned out over it
    for v, w_, d_ in ((0, .080, .046), (.006, .094, .056), (.03, .104, .064), (.07, .107, .067), (.11, .103, .064), (.14, .092, .057), (.162, .068, .044), (.176, .040, .029), (.184, .023, .019), (.190, .021, .018), (.197, .028, .020), (.212, .043, .024), (.224, .050, .026)):
        fold = max(0, v - .12) * 1.6
        rings.append([(.40 + math.copysign(abs(math.cos(g)) ** .8, math.cos(g)) * w_ * (1 + .015 * math.sin(v * 60 + g * 3) + fold * math.cos(g * 9)),
                       sy[1] + v + (.004 * math.sin(g * 5) if v > .22 else 0), HZ + .01 + math.copysign(abs(math.sin(g)) ** .8, math.sin(g)) * d_ * (1 + fold * math.cos(g * 9))) for g in [TAU * t / 54 for t in range(54)]])
    P.shell(rings, FS, "sack")
with S.part(name="flour sack", longest=.1):
    for q in (0, .0045):
        P.sweep([(.40 + .0245 * math.cos(g), sy[1] + .1845 + q, HZ + .01 + .0215 * math.sin(g)) for g in [TAU * t / 20 for t in range(20)]], .0024, FS, "lace", 6, closed=True)
for i in range(3):
    nm = S.node(f"bowl {i + 1}", (-.36, sy[0] + i * .020, HZ + .01), alone=True)
    y = sy[0] + i * .020
    with S.part(name="enamel bowl", longest=.3):
        S.lathe([(0, .002), (.036, .002), (.036, 0), (.040, 0), (.041, .004), (.066, .022), (.082, .050), (.0835, .056), (.081, .057), (.079, .051), (.063, .025), (.038, .007), (0, .006)], (-.36, y, HZ + .01), nm, "enamel_white", "Y", 28)
for i in range(4):
    nm = S.node(f"plate {i + 1}", (-.13, sy[0] + i * .0065, HZ + .008), alone=True)
    with S.part(name="stacked plate", longest=.3):
        S.lathe([(0, 0), (.066, 0), (.070, .002), (.094, .014), (.099, .016), (.098, .018), (.092, .0165), (.068, .0045), (0, .0035)], (-.13, sy[0] + i * .0065, HZ + .008), nm, "enamel_white", "Y", 28)
CS = S.node("candlestick", (.10, sy[0], HZ + .02), alone=True)
with S.part(name="candlestick", longest=.3):
    S.lathe([(0, 0), (.055, 0), (.060, .010), (.0615, .012), (.059, .013), (.053, .004), (.016, .004), (.014, .008), (.014, .032), (.018, .034), (.018, .036), (.0118, .036), (.0118, .010), (0, .010)], (.10, sy[0], HZ + .02), CS, "enamel_blue", "Y", 36)
    P.sweep([(.10 + .066 + .013 * math.cos(g), sy[0] + .014 + .013 * math.sin(g), HZ + .02) for g in [TAU * j / 16 for j in range(16)]], .0025, CS, "enamel_blue", 8, closed=True)
    S.cyl(.0112, .095, (.10, sy[0] + .0575, HZ + .02), CS, "wax", "Y", seg=20, bevel=.003)
    S.cyl(.0009, .010, (.10, sy[0] + .109, HZ + .02), CS, "slot", "Y", seg=6, bevel=0)
for i, (x, w_, h, m_) in enumerate(((.30, .026, .185, "bookcloth"), (.332, .034, .20, "book_green"), (.371, .040, .175, "book_brown"), (.408, .030, .19, "bookcloth"))):
    nm = S.node(f"book {i + 1}", (x, sy[0], HZ + .01), alone=True)
    with S.part(name="book"):
        for s in (1, -1):
            S.box(.0025, h, .135, (x + s * (w_ / 2 - .00125), sy[0] + h / 2, HZ + .01), nm, m_, .0008)
        S.box(w_ - .0045, h - .008, .126, (x, sy[0] + h / 2, HZ + .006), nm, "pages", .0005)
        S.box(w_, h, .003, (x, sy[0] + h / 2, HZ + .079), nm, m_, .0012)
nm = S.node("stone jug", (.60, sy[0], HZ + .01), alone=True)
with S.part(name="stone jug", longest=.3):
    S.lathe([(0, .002), (.060, 0), (.066, .006), (.068, .10), (.062, .14), (.034, .172), (.018, .184), (.018, .205), (.022, .209), (.021, .214), (.013, .214), (.013, .19), (0, .19)], (.60, sy[0], HZ + .01), nm, "stoneware", "Y", 40)
    P.sweep(P.path([(.60 + .020, sy[0] + .196, HZ + .01), (.60 + .058, sy[0] + .196, HZ + .01), (.60 + .062, sy[0] + .146, HZ + .01)], .016), .0065, nm, "stoneware", 10)
nm = S.node("wash basin", (-.22, sy[2], HZ + .025), alone=True)
with S.part(name="wash basin", longest=.3):
    S.lathe([(0, .002), (.085, 0), (.090, .003), (.110, .070), (.127, .074), (.128, .077), (.125, .0785), (.106, .075), (.086, .007), (0, .006)], (-.22, sy[2], HZ + .025), nm, "enamel_white", "Y", 48)
nm = S.node("tin box", (.32, sy[2], HZ + .01), alone=True)
with S.part(name="tin box", longest=.15):
    S.box(.24, .115, .16, (.32, sy[2] + .0575, HZ + .01), nm, "tin_green", .008, seg=2)
    S.box(.246, .040, .166, (.32, sy[2] + .125, HZ + .01), nm, "tin_green", .009, seg=2)
    S.box(.030, .034, .004, (.32, sy[2] + .108, HZ + .094), nm, "nickel", .0012)

# ── the chest under the shelves ──
QX, QZ, QW, QD, QH = .02, -DI + .30, .86, .46, .44
QF = F + .035
for z, nm in ((QZ + QD / 2 - .011, "chest"), (QZ - QD / 2 + .011, "chest")):
    for k in range(2):
        bd(QW, QH / 2 - .0012, .022, (QX, QF + (k + .5) * QH / 2, z), "chest", name=nm, bevel=.003)
for s in (1, -1):
    for k in range(2):
        bd(.022, QH / 2 - .0012, QD - .046, (QX + s * (QW / 2 - .011), QF + (k + .5) * QH / 2, QZ), "chest", name="chest", bevel=.003)
    bd(.060, .035, QD, (QX + s * (QW / 2 - .10), F + .0175, QZ), "chest", name="chest foot", bevel=.004)
    with S.part(name="chest handle"):
        P.sweep(P.path([(QX + s * (QW / 2 + .002), QF + .30, QZ - .055), (QX + s * (QW / 2 + .026), QF + .275, QZ - .050), (QX + s * (QW / 2 + .026), QF + .275, QZ + .050), (QX + s * (QW / 2 + .002), QF + .30, QZ + .055)], .015), .005, "", "iron", 8)
    for z in (QZ + QD / 2 + .0015,):
        with S.part(name="chest corner"):
            S.box(.034, QH - .02, .003, (QX + s * (QW / 2 - .017), QF + QH / 2, z), "", "iron", .001)
bd(QW - .044, .014, QD - .044, (QX, QF + .008, QZ), "chest", name="chest floor")
CL = S.node("chest lid", (QX, QF + QH + .001, QZ - QD / 2 - .004))
for k in range(3):
    bd(QW + .03, .014, (QD + .016) / 3 + .0004, (QX, QF + QH + .0185, QZ - QD / 2 + (k + .5) * (QD + .016) / 3), "chest", CL, "chest lid", bevel=.003)
bd(QW + .024, .0112, QD + .012, (QX, QF + QH + .0068, QZ + .006), "chest", CL, "chest lid", bevel=.002)   # one whole board under the three: no joint goes through the lid
for s in (1, -1):
    bd(.055, .020, QD - .075, (QX + s * .28, QF + QH - .0085, QZ), "chest", CL, "chest lid ledge", bevel=.003)
    with S.part(name="chest hinge"):
        S.cyl(.006, .070, (QX + s * .28, QF + QH + .002, QZ - QD / 2 - .005), CL, "iron", "X", seg=12)
        S.box(.030, .003, .13, (QX + s * .28, QF + QH + .0270, QZ - QD / 2 + .062), CL, "iron", .001)
with S.part(name="chest hasp"):
    S.box(.034, .085, .003, (QX, QF + QH - .022, QZ + QD / 2 + .0185), CL, "iron", .001)
    S.box(.034, .003, .05, (QX, QF + QH + .0270, QZ + QD / 2 - .012), CL, "iron", .001)
q = random.Random(9)
with S.part(name="potato", longest=.1, wear_from=.9):
    for i in range(26):
        lv = i // 13
        Q.lump((QX - .33 + (i % 13 % 5) * .070 + .03 * lv + q.uniform(-.008, .008), QF + .040 + lv * .045, QZ - .145 + (i % 13 // 5) * .105 + q.uniform(-.01, .01)), q.uniform(.034, .042), "", "potato", amp=.16, seed=60 + i, squash=.78, subdiv=2)
with S.part(name="chest sack", longest=.1):
    rings = []
    for k in range(12):
        v = k / 11
        w_, d_ = .135 * (1 - .15 * abs(2 * v - 1) ** 3) * (1 if v < .75 else 1 - (v - .75) * 2.6), .125 * (1 if v < .75 else 1 - (v - .75) * 2.6)
        rings.append([(QX + .26 + math.copysign(abs(math.cos(g)) ** .7, math.cos(g)) * w_ * (1 + .03 * math.sin(v * 11 + g * 3)), QF + .016 + v * .31, QZ - .02 + math.copysign(abs(math.sin(g)) ** .7, math.sin(g)) * d_) for g in [TAU * j / 26 for j in range(26)]])
    P.shell(rings, "", "sack")

# ── water pail with its dipper, by the chest; snowshoes on pegs; lantern on a hook; rug ──
WPX, WPZ = .74, -3.62
PA = S.node("water pail", (WPX, F, WPZ), alone=True)
with S.part(name="water pail", longest=.15):
    S.lathe([(0, .010), (.098, .010), (.100, 0), (.104, 0), (.105, .012), (.138, .245), (.142, .247), (.143, .251), (.139, .254), (.135, .250), (.102, .016), (0, .016)], (WPX, F, WPZ), PA, "galvanized", "Y", 44)
    S.cyl(.128, .003, (WPX, F + .195, WPZ), PA, "water", "Y", seg=40, bevel=0)
    for s in (1, -1):
        S.box(.004, .040, .034, (WPX + s * .1375, F + .222, WPZ), PA, "galvanized", .001)
    P.sweep([(WPX + .142 * math.cos(g), F + .228 + .020 * math.sin(g), WPZ + .142 * math.sin(g) * .985 + .008) for g in [math.pi * j / 20 for j in range(21)]], .0032, PA, "galvanized", 8)
for i, (z, y) in enumerate(((-.86, F + 1.66), (-1.30, F + 1.66))):
    with S.part(name="wall peg", wear_from=.7):
        P.sweep([(XI + .03, y - .012, z), (XI - .085, y + .012, z)], [.014, .011], "", "pole", 12, uv="strip")
    nm = S.node(f"snowshoe {i + 1}", (XI - .045, y + .012, z), alone=True)
    pts = []
    for k in range(48):
        g = TAU * k / 48
        v = math.cos(g)
        w_ = .135 * math.sin(g) * (1 if v > -.15 else max(.06, 1 - ((-.15 - v) / .85) ** 1.15))
        yy = y - .245 + .265 * v if v > -.15 else y - .245 - .04 - (abs(v) - .15) / .85 * .52
        pts.append((XI - .050 + (.030 * max(0, v) ** 3), yy + .0, z + w_))
    with S.part(name="snowshoe", longest=.2, wear_from=.8):
        P.sweep(pts, .0095, nm, "pole", 10, closed=True, uv="strip")
        for yy, w_ in ((y - .115, .118), (y - .345, .117)):
            P.sweep([(XI - .048, yy, z - w_), (XI - .048, yy, z + w_)], .0085, nm, "pole", 8, uv="strip")
    with S.part(name="snowshoe lacing"):
        def half(yy):
            best = [abs(p[2] - z) for p in pts if abs(p[1] - yy) < .025]
            return max(best) - .006 if best else 0
        for sgn in (1, -1):
            for k in range(-9, 10):
                run = []
                for m_ in range(22):
                    yy = y + .005 - m_ * .0245
                    zz = k * .034 + sgn * (yy - y + .25) * .55
                    if abs(zz) <= half(yy):
                        run.append((XI - .0495 + .0012 * sgn, yy, z + zz))
                if len(run) > 1:
                    P.sweep([run[0], run[-1]], .0017, nm, "rawhide", 5, caps=False)
        for k in range(12):
            yy = y + .000 - k * .044
            w_ = half(yy)
            if w_ > .03:
                P.sweep([(XI - .0495, yy, z - w_), (XI - .0495, yy, z + w_)], .0017, nm, "rawhide", 5, caps=False)
# the lantern hangs on an S hook from an iron staple in the left purlin's inner side
GX, GZ, GY = .20, -2.02, F + 2.02
with S.part(name="lantern chain"):
    P.sweep(P.path([(.085, YR - .155 * RUN - .02, GZ), (.165, YR - .30 * RUN, GZ), (GX, GY + .66, GZ), (GX, GY + .395, GZ)], .06), .0030, "", "iron", 8)
    P.sweep([(GX + .012 * math.sin(g), GY + .383 + .012 * math.cos(g), GZ) for g in [math.pi * 1.6 * k / 14 for k in range(15)]], .0030, "", "iron", 8)
LT = S.node("lantern", (GX, GY + .372, GZ), alone=True)
with S.part(name="lantern", longest=.3):
    S.lathe([(0, 0), (.072, 0), (.078, .004), (.080, .012), (.080, .044), (.074, .054), (.040, .062), (.036, .064), (.036, .078), (.046, .084), (.047, .092), (.040, .094), (0, .094)], (GX, GY, GZ), LT, "lantern", "Y", 40)
    S.lathe([(0, .214), (.036, .214), (.044, .216), (.046, .226), (.036, .232), (.030, .236), (.030, .262), (.046, .268), (.047, .274), (.026, .290), (.010, .294), (0, .294)], (GX, GY, GZ), LT, "lantern", "Y", 36)
    for s in (1, -1):
        P.sweep(P.path([(GX + s * .062, GY + .050, GZ), (GX + s * .088, GY + .085, GZ), (GX + s * .088, GY + .215, GZ), (GX + s * .040, GY + .262, GZ)], .03), .0070, LT, "lantern", 10)
    P.sweep([(GX + .088 * math.cos(g), GY + .215 + .157 * math.sin(g) ** .8 if 0 < g < math.pi else GY + .215, GZ) for g in [math.pi * k / 24 for k in range(25)]], .0020, LT, "iron", 8)
    S.box(.012, .006, .0025, (GX, GY + .098, GZ), LT, "wick", .0005)
with S.part(name="lantern glass", longest=.1):
    S.lathe([(.038, .092), (.050, .115), (.054, .145), (.050, .180), (.038, .215)], (GX, GY, GZ), LT, "glass_lamp", "Y", 40)
with S.part(name="lamp flame", longest=.03):
    S.lathe([(0, 0), (.0065, .003), (.0088, .012), (.0070, .026), (.0030, .043), (0, .052)], (GX, GY + .100, GZ), LT, "flame", "Y", 16)
RG = S.node("rag rug", (.18, F, -2.55), alone=True)
with S.part(name="rag rug", longest=.2):
    P.surface(lambda u, v: (.18 + (u - .5) * .80, F + .011 + .0012 * math.sin(v * 90) + .0010 * math.sin(u * 7 + v * 9), -2.55 - (v - .5) * 1.30), 8, 44, .010, RG, "rug", uv=lambda u, v: (u, v))
with S.part(name="rug fringe"):
    for s in (1, -1):
        for k in range(30):
            x = .18 - .385 + k * .0266
            P.sweep([(x, F + .006, -2.55 + s * .645), (x + .003 * math.sin(k), F + .004, -2.55 + s * .672), (x + .006 * math.sin(k * 2.1), F + .0025, -2.55 + s * .700)], .0024, RG, "lace", 5)

# ── on the porch: stacked firewood, the block with the axe, the shovel, a broom ──
q = random.Random(21)
i = 0
for lv in range(7):
    x = -1.76 + .03 * (lv % 2)
    while x < -.22 - .012 * lv:
        r = q.uniform(.056, .074)
        split((x + r, PF + .056 + lv * .099 + q.uniform(-.004, .004), .485 + q.uniform(-.018, .018)), .42, "z", r * 1.02, 900 + i, name="stacked firewood")
        x += 2 * r * .93
        i += 1
for x in (-1.80, -.17):
    log("y", PF, PF + .80, (x, .485), .030, "stack stake", 990 + int(x * 10), seg=10, mat="pole", ends=("cut", "bat"))
CBX, CBZ = -1.18, 1.10
log("y", PF, PF + .40, (CBX, CBZ), .165, "chopping block", 996, seg=26, mat="bark", ends=("cut", "cut"), step=.13)
with S.part(name="chopping block top", longest=.3):
    S.lathe([(0, .004), (.150, .004), (.158, .001), (.160, -.004)], (CBX, PF + .40, CBZ), "", "endgrain", "Y", 36, uv=("plane", 0, CBX - .165, CBX + .165, 2, CBZ - .165, CBZ + .165))
AX = S.node("axe", (CBX + .02, PF + .404, CBZ), alone=True)
with S.part(name="axe head", longest=.1):
    # blade down in the block, the handle rising to the right and forwards
    hd = [(-.022, .150), (.024, .150), (.026, .105), (.034, .040), (.040, -.018), (.0, -.026), (-.040, -.018), (-.030, .045), (-.024, .105)]
    for y0, y1, w0, w1 in ((.150, .100, .014, .014), (.100, .040, .014, .008), (.040, -.024, .008, .0012)):
        rr = []
        for y, w_ in ((y0, w0), (y1, w1)):
            hw = .024 + .018 * max(0, (.10 - y) / .12) ** 1.3
            rr.append([(CBX + .02 + a_ * hw, PF + .404 + y, CBZ + b_ * w_) for a_, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        P.shell(rr, AX, "axe", uv="box")
with S.part(name="axe handle", longest=.2, wear_from=.8):
    P.sweep([(CBX + .02 - .040 + t * .74, PF + .404 + .122 + .030 * math.sin(t * 3.0) + t * .16, CBZ) for t in [k / 12 for k in range(13)]], [.0125, .0135, .0135, .013, .0125, .012, .012, .012, .0125, .013, .014, .016, .015], AX, "pole", 12, uv="strip")
# the shovel leans on the wall between window and door
VX = 1.52
VN = S.node("snow shovel", (VX, PF, .60), alone=True)
lean = math.atan2(.60 - .285, 1.35)
up = lambda t, o=0.0: (VX, PF + t * math.cos(lean) + o * math.sin(lean), .60 - t * math.sin(lean) + o * math.cos(lean))
with S.part(name="snow shovel", longest=.12):
    def blade(u, v):
        x = (u - .5) * .34
        t = .001 + v * .36
        o = .030 * (2 * u - 1) ** 2 + .020 * v
        p = up(t, o)
        return (VX + x, p[1], p[2])
    P.surface(blade, 18, 12, .0025, VN, "galvanized", rim=(0, 0))
with S.part(name="shovel handle", longest=.3, wear_from=.8):
    P.sweep([up(.22 + k * .115, .014) for k in range(11)], .0145, VN, "pole", 12, uv="strip")
    a, b = up(1.37, .014), up(1.37, .014)
    P.sweep([(a[0] - .055, a[1], a[2]), (a[0] + .055, a[1], a[2])], .013, VN, "pole", 12, uv="strip")

# the light bar of the door's own: nails in the wall by the door, a horseshoe above it
with S.part(name="horseshoe", longest=.1):
    hs = [(.75 + (.050 + .004 * math.cos(2 * g)) * math.cos(g), 2.385 + .060 * math.sin(g) * (1 if math.sin(g) < 0 else 1.25), .270) for g in [math.pi * (.72 + 1.56 * k / 22) for k in range(23)]]
    P.sweep(hs, .0085, "", "iron", 8)

S.write(OUT / "cabin_mesh.js", longest=.5, reach=.14, rays=14)
