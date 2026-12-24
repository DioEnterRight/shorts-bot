"""corner_grocery_front.py: the joinery, stone and ironwork of the corner grocery's shop front, metres, the street to +Z (frame of corner_grocery_dims.js).
Output corner_grocery_front_mesh.js; the module is lib/en/props/corner_grocery_front.js, which adds the bricks, the cloth, the lettering, the goods and the plants.
Everything that stands still is one body (so that it shades itself); 'A-board', its rear leaf and 'plant crate' are drawn round 0 and put in their places by the module."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S

OUT = Path(sys.argv[-1])
S.reset()
X, WALL, D, F, C, TOP, DZ, DW, DH = 3.6, .2, 12.2, .15, 3.5, 4.8, -.35, .95, 2.3
OX = X + WALL
XO, HEAD, SILL, BAY = 3.1, 2.78, .72, .62   # half the opening in the brick, its head, the window sill, half the door bay
rnd = random.Random(7)


def poly(rings, node_="", mat="stone", bevel=0.0, seg=2, caps=True, at=None, rot=None):
    """closed sections joined one after the other, ends closed"""
    bm = bmesh.new()
    rs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rs[0])
    for a, b in zip(rs, rs[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    if caps:
        bm.faces.new(rs[0])
        bm.faces.new(rs[-1][::-1])
    return S._add(S._from_bm(bm), node_, mat, bevel, seg, at=at, rot=rot)


def sweep(path, sec, node_="", mat="stone", bevel=0.0, seg=2):
    """section [(out, y)] (closed) along the plan path [(x, z)], mitred; out is to the right hand when walking along it (seen from above, z towards you)"""
    rings = []
    for i, p in enumerate(path):
        ns = []
        for a, b in ((path[i - 1], p) if i else (None, None), (p, path[i + 1]) if i < len(path) - 1 else (None, None)):
            if a is not None:
                dx, dz = b[0] - a[0], b[1] - a[1]
                q = math.hypot(dx, dz)
                ns.append((-dz / q, dx / q))
        if len(ns) == 2:
            k = 1 + ns[0][0] * ns[1][0] + ns[0][1] * ns[1][1]
            n = ((ns[0][0] + ns[1][0]) / k, (ns[0][1] + ns[1][1]) / k)
        else:
            n = ns[0]
        rings.append([(p[0] + n[0] * o, y, p[1] + n[1] * o) for o, y in sec])
    return poly(rings, node_, mat, bevel, seg)


def frame(x0, x1, y0, y1, z, sec, node_="", mat="green", face=1):
    """a mitred moulding inside the rectangle; section [(how far in, how far out of z)] (closed); face -1 looks to -Z"""
    c = [(x0, y0, 1, 1), (x1, y0, -1, 1), (x1, y1, -1, -1), (x0, y1, 1, -1)]
    rings = [[(x + a * u, y + b * u, z + face * o) for u, o in sec] for x, y, a, b in c]
    bm = bmesh.new()
    rs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(sec)
    for i in range(4):
        a, b = rs[i], rs[(i + 1) % 4]
        for j in range(n):
            bm.faces.new([a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]])
    return S._add(S._from_bm(bm), node_, mat)


def field(x0, x1, y0, y1, z, t, cham, node_="", mat="green", face=1):
    """a raised panel: a flat field with a wide sloping margin"""
    r = lambda k, o: [(x0 + k, y0 + k, z + face * o), (x1 - k, y0 + k, z + face * o), (x1 - k, y1 - k, z + face * o), (x0 + k, y1 - k, z + face * o)]
    return poly([r(0, 0), r(0, t * .35), r(cham, t * .72), r(cham + .006, t)], node_, mat)


OGEE = [(0, 0), (0, .016), (.006, .021), (.016, .021), (.026, .01), (.036, 0)]
BEAD = [(0, 0), (.002, .0085), (.0065, .0085), (.0085, 0)]
B = lambda x0, x1, y0, y1, z0, z1, node_="", mat="green", bevel=.004, seg=None, **k: S.box(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), node_, mat, bevel, seg=seg or (1 if mat in ('iron', 'oak', 'concrete', 'green', 'pine', 'gilt') else 2), **k)


def panel(x0, x1, y0, y1, z, node_="", mat="green", gilt=True, face=1):
    frame(x0, x1, y0, y1, z, OGEE, node_, mat, face)
    field(x0 + .036, x1 - .036, y0 + .036, y1 - .036, z, .012, .03, node_, mat, face)
    if gilt:
        frame(x0 + .078, x1 - .078, y0 + .078, y1 - .078, z + face * .0118, [(0, 0), (.001, .0035), (.005, .0035), (.006, 0)], node_, "gilt", face)


# ── the stone coping round the whole top, stone by stone; the corner stones turn the corner ──
COP = [(-.27, 4.52), (-.2, 4.47), (.035, 4.47), (.045, 4.48), (.05, 4.525), (.11, 4.556), (.135, 4.56), (.137, 4.762), (.124, 4.79), (-.25, 4.815), (-.27, 4.79)]
P = [(-OX, -D), (-OX, 0), (OX, 0), (OX, -D)]   # walking so, the outside is on the left: the section is mirrored below
SEC = [(-o, y) for o, y in COP]
gap, lead = .004, .62


def along(a, b, d):
    q = math.dist(a, b)
    return (a[0] + (b[0] - a[0]) * d / q, a[1] + (b[1] - a[1]) * d / q)


ring = P
for i in range(4):   # corners
    a, b, c = ring[i - 1], ring[i], ring[(i + 1) % 4]
    sweep([along(b, a, lead - gap), b, along(b, c, lead - gap)], SEC, bevel=.006, seg=1)
for i in range(4):
    a, b = ring[i], ring[(i + 1) % 4]
    q = math.dist(a, b) - 2 * lead
    n = round(q / 1.25)
    for j in range(n):
        dy, dz = rnd.uniform(-.0015, .0015), rnd.uniform(-.0015, .0015)
        sweep([along(a, b, lead + q * j / n + gap), along(a, b, lead + q * (j + 1) / n - gap)], [(o + dz, y + dy) for o, y in SEC], bevel=.006, seg=1)
# mortar behind the joints
for a, b in zip(ring, ring[1:] + ring[:1]):
    m = [(-o * .97 + .004, y * .999) for o, y in [(-.24, 4.53), (0, 4.485), (.03, 4.485), (.12, 4.57), (.12, 4.76), (-.24, 4.8)]]
    sweep([along(a, b, .3), along(b, a, .3)], m, mat="concrete")

# ── the opening's head: a riveted iron lintel under the bricks, a painted fascia with a moulding ──
B(-XO, XO, HEAD, HEAD + .15, -.17, .012, bevel=.004)
B(-XO - .02, XO + .02, HEAD + .15, HEAD + .19, -.18, .034, bevel=.008, seg=3)
frame(-XO + .06, XO - .06, HEAD + .025, HEAD + .125, .012, BEAD, mat="gilt")
B(-XO, XO, HEAD - .02, HEAD + .004, -.17, .02, bevel=.006)
B(-XO, XO, HEAD, C + .01, -.2, -.17, mat="green", bevel=.002, seg=1)   # its inner side

for s in (-1, 1):
    a, b = s * (BAY + .045), s * XO
    lo, hi = min(a, b), max(a, b)
    # the riser: plinth, frame, three panels with a gilt line, the sill with its drip
    B(lo, hi, -.02, .13, -.19, .03, mat="concrete", bevel=.012)
    B(lo, hi, .13, SILL - .045, -.19, -.02, bevel=.003)
    B(lo, hi, .13, .165, -.021, .008, bevel=.008, seg=3)
    n = 3
    w = (hi - lo) / n
    for i in range(n):
        panel(lo + i * w + .045, lo + (i + 1) * w - .045, .205, SILL - .085, -.02)
    for i in range(n + 1):
        B(lo + i * w - (.022 if 0 < i < n else 0 if i == 0 else .044), lo + i * w + (.022 if 0 < i < n else .044 if i == 0 else 0), .165, SILL - .045, -.021, -.004, bevel=.003)
    B(lo, hi, SILL - .045, SILL, -.19, .055, mat="frame", bevel=.012, seg=3)
    B(lo, hi, SILL - .058, SILL - .044, -.15, .03, mat="frame", bevel=.004)
    # the window: posts, slender bars, a transom bar; a bead round every light
    for x in (lo + .03, hi - .03):
        B(x - .03, x + .03, SILL, HEAD, -.14, -.03, mat="frame", bevel=.007)
    B(lo, hi, SILL, SILL + .035, -.13, -.04, mat="frame", bevel=.006)
    B(lo, hi, HEAD - .055, HEAD - .02, -.13, -.04, mat="frame", bevel=.006)
    TR = 2.3
    B(lo + .05, hi - .05, TR - .016, TR + .016, -.115, -.05, mat="frame", bevel=.006)
    xs = [lo + .06 + (hi - lo - .12) * k / 3 for k in range(4)]
    for x in xs[1:-1]:
        B(x - .015, x + .015, SILL + .03, HEAD - .05, -.115, -.048, mat="frame", bevel=.006)
    for k in range(3):
        l, r = xs[k] + (.015 if k else 0), xs[k + 1] - (.015 if k < 2 else 0)
        for y0, y1 in ((SILL + .035, TR - .016), (TR + .016, HEAD - .055)):
            for f in (1, -1):
                frame(l, r, y0, y1, -.08 + f * .004, [(0, 0), (0, .014), (.004, .014), (.012, 0)], mat="frame", face=f)
            B(l + .002, r - .002, y0 + .002, y1 - .002, -.083, -.077, mat="glass", bevel=0)
    # the bay's side: a panelled jamb back to the door
    x0, x1 = s * BAY, s * (BAY + .045)
    B(x0, x1, .02, HEAD, -.4, .0, mat="frame", bevel=.006, seg=3)
    # the bench behind the glass, its front to the shop boarded
    l, h = min(s * .7, s * 3.56), max(s * .7, s * 3.56)
    for i in range(4):
        B(l, h, .705, .738, -.2 - .13 * i, -.2 - .13 * (i + 1) + .003, mat="oak", bevel=.003)
    B(l, h, F, .705, -.7, -.68, bevel=.003)
    for i in range(4):
        q = (h - l) / 3
        B(max(l, l + i * q - .04), min(h, l + i * q + .04), F, .705, -.712, -.699, bevel=.004, seg=1)
    B(l, h, .62, .705, -.713, -.699, bevel=.004, seg=1)
    B(l, h, F, F + .1, -.716, -.7, bevel=.006)
    e = s * .7
    B(min(e, e + s * .02), max(e, e + s * .02), F, .705, -.68, -.2, bevel=.002)
    # the pier's stone foot
    p0, p1 = sorted((s * XO, s * (OX + .03)))
    B(p0, p1, -.02, .4, -.2, .035, mat="stone", bevel=.014, seg=3)

# the pavement line of the side and rear walls: a stone base course, block by block
for s in (-1, 1):
    z = -.2
    while z > -D + .1:
        q = min(rnd.uniform(.8, 1.15), z + D)
        if z - q + D < .4:
            q = z + D
        B(s * (X + .1), s * (OX + .03), -.02, .4, z - q + .004, z - .004, mat="stone", bevel=.014, seg=1)
        z -= q
for a, b in ((-OX - .03, 1.33), (2.42, OX + .03)):
    B(a, b, -.02, .4, -D - .03, -D + .1, mat="stone", bevel=.014, seg=1)

# ── the door bay: a worn stone step and sill, the frame with a light over the door ──
B(-BAY - .16, BAY + .16, -.02, .085, -.02, .36, mat="stone", bevel=.018, seg=3)
B(-BAY, BAY, -.02, F + .006, -.41, .035, mat="stone", bevel=.012, seg=3)
B(-BAY, BAY, HEAD - .02, HEAD + .02, -.4, -.1, mat="frame", bevel=.003)
fx = DW / 2
for s in (-1, 1):
    B(s * fx, s * BAY, F, HEAD - .02, -.405, -.32, mat="frame", bevel=.004)
    B(s * (fx - .014), s * (fx + .02), F, F + DH + .02, -.347, -.31, mat="frame", bevel=.005)   # the stop
    frame(min(s * (fx + .025), s * (BAY - .02)), max(s * (fx + .025), s * (BAY - .02)), F + .2, HEAD - .1, -.32, BEAD, mat="gilt")
B(-fx, fx, F + DH, F + DH + .07, -.405, -.31, mat="frame", bevel=.005)
B(-fx, fx, F + DH - .014, F + DH + .01, -.347, -.31, mat="frame", bevel=.004)
y0, y1 = F + DH + .07, HEAD - .02
for f in (1, -1):
    frame(-fx, fx, y0, y1, -.36 + f * .004, [(0, 0), (0, .02), (.006, .02), (.018, .004), (.018, 0)], mat="frame", face=f)
B(-fx + .002, fx - .002, y0 + .002, y1 - .002, -.363, -.357, mat="glass", bevel=0)

# ── the front door: stiles and rails, a tall light, a raised panel under it, brass furniture ──
T, ZF, ZB = .045, DZ, DZ - .045
N = S.node("front door", (-fx, F, ZB - .01))
l, r, b, t = -fx + .003, fx - .003, F + .009, F + DH - .003
ST, RL = .105, .8   # the stile, the lock rail's top (over the floor)
for x0, x1 in ((l, l + ST), (r - ST, r)):
    B(x0, x1, b, t, ZB, ZF, N, "frame", .004, 3)
for y0, y1 in ((b, F + .25), (F + RL - .13, F + RL), (t - .12, t)):
    B(l + ST - .001, r - ST + .001, y0, y1, ZB + .0005, ZF - .0005, N, "frame", .003)
for f, z in ((1, DZ - .012), (-1, ZB + .012)):
    frame(l + ST, r - ST, F + .25, F + RL - .13, z, [(0, 0), (0, .011), (.006, .009), (.018, .001), (.018, 0)], N, "frame", f)
    field(l + ST + .012, r - ST - .012, F + .262, F + RL - .142, z - f * .008, .012, .035, N, "frame", f)
    frame(l + ST, r - ST, F + RL, t - .12, DZ - .0225 + f * .004, [(0, 0), (0, .016), (.005, .016), (.014, .002), (.014, 0)], N, "frame", f)
B(l + ST + .002, r - ST - .002, F + RL + .002, t - .122, DZ - .0255, DZ - .0195, N, "glass", 0)
hx = r - .052
for f, z in ((1, ZF), (-1, ZB)):   # a long pull outside, a shorter one inside: a turned bar on two roses
    a, c, o = (F + .86, F + 1.32, .05) if f > 0 else (F + .92, F + 1.2, .042)
    for y in (a, c):
        S.lathe([(0, 0), (.021, 0), (.018, .005), (.0065, .01), (.0065, o)], (hx, y, z), N, "brass", "Z", 12, rot=[] if f > 0 else [("X", 180)])
        S.lathe([(0, -.012), (.009, -.01), (.0125, 0), (.009, .01), (0, .012)], (hx, y, z + f * o), N, "brass", "Y", 12)
    m = (a + c) / 2
    S.lathe([(0, a - m - .035), (.0095, a - m - .026), (.0075, a - m - .014), (.0078, (a - m) / 2), (.0095, 0), (.0078, (c - m) / 2), (.0075, c - m + .014), (.0095, c - m + .026), (0, c - m + .035)], (hx, m, z + f * o), N, "brass", "Y", 12)
    B(l + .03, r - .03, F + .035, F + .21, z, z + f * .0018, N, "brass", .0008, 1)   # the kick plate
    for x in (l + .045, -.2, 0, .2, r - .045):
        for y in (F + .048, F + .197):
            S.lathe([(0, 0), (.005, 0), (.004, .0016), (0, .0022)], (x, y, z + f * .0016), N, "brass", "Z", 8, rot=[] if f > 0 else [("X", 180)])
S.lathe([(0, 0), (.017, 0), (.017, .003), (.013, .006), (0, .007)], (hx, F + .74, ZF), N, "brass", "Z", 14)   # the lock's rose
B(hx - .0016, hx + .0016, F + .733, F + .744, ZF + .006, ZF + .0078, N, "slot", 0)
for y in (F + .28, F + 1.15, F + DH - .28):   # hinges: knuckles on the pin
    for k in range(3):
        S.cyl(.0075, .03, (-fx, y + (k - 1) * .031, ZB - .01), N, "brass", seg=12, bevel=.0015)
    for q in (-.052, .052):
        S.lathe([(0, -.006), (.005, -.005), (.007, 0), (.004, .005), (0, .009)], (-fx, y + q, ZB - .01), N, "brass", seg=12)

# ── the rear door: ledged boards, iron straps; its frame in the brick ──
bx0, bx1 = 1.4, 2.35
bt = F + 2.1
R = S.node("rear door", (bx1, F, -D + .225))
for x0, x1 in ((bx0 - .06, bx0), (bx1, bx1 + .06)):
    B(x0, x1, .02, bt + .06, -D + .015, -D + .212, mat="frame", bevel=.005)
B(bx0, bx1, bt, bt + .06, -D + .015, -D + .212, mat="frame", bevel=.005)
B(bx0 - .06, bx1 + .06, -.02, F + .004, -D - .06, -D + .2, mat="stone", bevel=.014)
for x0, x1, y0, y1 in ((bx0, bx0 + .015, F, bt), (bx1 - .015, bx1, F, bt), (bx0, bx1, bt - .015, bt)):
    B(x0, x1, y0, y1, -D + .11, -D + .148, mat="frame", bevel=.003)
n = 6
w = (bx1 - bx0 - .008) / n
for i in range(n):
    B(bx0 + .004 + i * w + .0012, bx0 + .004 + (i + 1) * w - .0012, F + .009, bt - .004, -D + .15, -D + .183, R, "green", .004, 1)
B(bx0 + .02, bx1 - .02, F + .02, bt - .02, -D + .158, -D + .178, R, "slot", 0)
for y in (F + .22, F + 1.0, F + 1.75):
    B(bx0 + .05, bx1 - .05, y, y + .13, -D + .183, -D + .207, R, "green", .006, 1)
for y in (F + .285, F + 1.815):
    B(bx0 + .3, bx1 - .012, y - .02, y + .02, -D + .207, -D + .213, R, "iron", .002, 1)
    S.cyl(.009, .055, (bx1, y, -D + .225), R, "iron", seg=12)
    B(bx1 - .03, bx1, y - .02, y + .02, -D + .213, -D + .219, R, "iron", .002, 1)
    for x in (bx0 + .33, bx0 + .5, bx0 + .7):
        S.lathe([(0, 0), (.009, 0), (.007, .004), (0, .006)], (x, y, -D + .213), R, "iron", "Z", 10)
for f, z in ((-1, -D + .15), (1, -D + .183)):   # a thumb latch's bow on both sides
    S.tube([(bx0 + .075, F + 1.18, z), (bx0 + .075, F + 1.18, z + f * .03), (bx0 + .075, F + 1.1, z + f * .045), (bx0 + .075, F + 1.02, z + f * .03), (bx0 + .075, F + 1.02, z)], .007, R, "iron", 8, res=4)
    B(bx0 + .055, bx0 + .095, F + .98, F + 1.22, z, z + f * .003, R, "iron", .001, 1)

# ── the roof: tar, a felt roll along the parapet, a tin stack ──
B(-X - .08, X + .08, C + .2, C + .34, -D + .12, -.2, mat="tar", bevel=.01, seg=1)
S.lathe([(.14, 0), (.12, .04), (.085, .06), (.085, .8), (.1, .8), (.1, .84), (.085, .84), (.085, .95), (.17, .96), (.02, 1.06), (0, 1.06)], (1.9, C + .34, -5), mat="galvanized", seg=20)

# ── the awning's iron: roller in its brackets, the wall hinges; arms and front bar move ──
AY, AZ, PY, L, WA = 3.3, .09, 1.98, 1.3, 6.7
S.cyl(.032, WA - .02, (0, AY, AZ), mat="timber", axis="X", seg=12, bevel=0)
B(-WA / 2 - .05, WA / 2 + .05, AY + .045, AY + .062, -.005, AZ + .06, mat="frame", bevel=.004)   # the weather board over the roll
for s in (-1, 1):
    x = s * (WA / 2 + .02)
    B(x - .008, x + .008, AY - .055, AY + .046, 0, AZ + .045, mat="iron", bevel=.004)
    B(x - .035, x + .035, AY - .1, AY + .07, 0, .008, mat="iron", bevel=.003)
    x = s * (WA / 2 + .045)
    B(x - .034, x + .034, PY - .09, PY + .09, 0, .01, mat="iron", bevel=.003)
    for q in (-.022, .022):
        B(x + q - .004, x + q + .004, PY - .03, PY + .03, .008, AZ + .02, mat="iron", bevel=.002)
    for y in (PY - .065, PY + .065):
        S.lathe([(0, 0), (.011, 0), (.0095, .006), (0, .008)], (x, y, .01), mat="iron", axis="Z", seg=6)
    S.cyl(.007, .064, (x, PY, AZ), mat="iron", axis="X", seg=12)
A = S.node("awning arms", (0, PY, AZ))
for s in (-1, 1):
    x = s * (WA / 2 + .045)
    poly([[(x - .007, y, z), (x + .007, y, z), (x + .007, y, z2), (x - .007, y, z2)] for y, z, z2 in ((PY - .02, AZ - .012, AZ + .012), (PY + .05, AZ - .017, AZ + .017), (PY + L * .5, AZ - .021, AZ + .021), (PY + L - .05, AZ - .015, AZ + .015), (PY + L + .015, AZ - .012, AZ + .012))], A, "iron", .003, 1)
    S.lathe([(0, -.013), (.02, -.013), (.022, -.009), (.022, .009), (.02, .013), (0, .013)], (x, PY + L, AZ), A, "iron", "X", 16)
S.cyl(.015, WA + .12, (0, PY + L, AZ), A, "iron", "X", 14, bevel=.004)

# ── the sign: a board in a double gilt moulding on battens ──
SW, SH, SY = 5.5, .86, 3.88
for x in (-2.2, 0, 2.2):
    B(x - .06, x + .06, SY - SH / 2 + .05, SY + SH / 2 - .05, 0, .03, mat="oak_dark", bevel=.003, seg=1)
x0, x1, y0, y1 = -SW / 2, SW / 2, SY - SH / 2, SY + SH / 2
B(x0, x1, y0, y1, .03, .062, bevel=.006)
frame(x0, x1, y0, y1, .06, [(0, 0), (0, .018), (.006, .028), (.02, .034), (.038, .034), (.048, .026), (.058, .012), (.064, .01), (.064, 0)], mat="green")
frame(x0 + .06, x1 - .06, y0 + .06, y1 - .06, .061, [(0, 0), (0, .012), (.005, .018), (.013, .018), (.018, .012), (.02, 0)], mat="gilt")
frame(x0 + .115, x1 - .115, y0 + .115, y1 - .115, .061, [(0, 0), (0, .004), (.003, .0065), (.007, .0065), (.01, .004), (.01, 0)], mat="gilt")
for x in (x0 + .03, x1 - .03):
    for y in (y0 + .03, y1 - .03):
        S.lathe([(0, 0), (.011, 0), (.009, .005), (0, .007)], (x, y, .094), mat="gilt", axis="Z", seg=12)


# ── stone troughs for the bushes: blocks with a lip, soil in them ──
def trough(x0, x1, z0, z1, h, n):
    t = .1
    for i in range(n):
        for x in (x0, x1 - t):
            a, c = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
            B(x, x + t, -.02, h - .1, a + .003, c - .003, mat="stone", bevel=.014, seg=2)
        for x in (x0 - .025, x1 - t - .01):
            B(x, x + t + .035, h - .1, h, a + .003 - (.025 if i == 0 else 0), c - .003 + (.025 if i == n - 1 else 0), mat="stone", bevel=.02, seg=2)
    for z in (z0, z1 - t):
        B(x0 + t, x1 - t, -.02, h - .1, z + .002, z + t - .002, mat="stone", bevel=.012)
        B(x0 + t + .012, x1 - t - .012, h - .1, h, z - (.025 if z == z0 else .01), z + t + (.01 if z == z0 else .025), mat="stone", bevel=.02, seg=2)
    B(x0 + t - .01, x1 - t + .01, h - .16, h - .07, z0 + t - .01, z1 - t + .01, mat="soil", bevel=0)


trough(-4.66, -3.86, -3.5, .16, .62, 4)
trough(3.36, 3.84, .06, .5, .5, 1)

# ── the A-board: two framed leaves on a brass-pinned hinge, round 0 (the module puts it on the pavement) ──
BW, BH, tilt = .62, 1.12, 12
bh = S.node("A-board", (0, 0, 0))
br = S.node("A-board rear leaf", (0, BH, 0))
for nd, sg in ((bh, 1), (br, -1)):
    def leaf(w, h, d, x, y, mat="oak_dark", bevel=.005, dz=0, seg=2):
        # y measured down from the hinge along the leaf
        an = math.radians(tilt) * sg
        z = sg * (.014 + dz)
        S.box(w, h, d, (x, BH - y * math.cos(an) - z * math.sin(an), y * math.sin(an) + z * math.cos(an)), nd, mat, bevel, rot=[("X", -tilt * sg)], seg=seg)
    H = (BH - .01) / math.cos(math.radians(tilt))
    for s in (-1, 1):
        leaf(.05, H, .026, s * (BW / 2 - .025), H / 2)
    leaf(BW - .098, .055, .024, 0, .04)
    leaf(BW - .098, .055, .024, 0, H - .2)
    leaf(BW - .098, H - .26, .008, 0, .055 + (H - .26) / 2, "slate", .001, seg=1)
    for s in (-1, 1):   # a bead along the slate
        leaf(.008, H - .29, .02, s * (BW / 2 - .054), .068 + (H - .29) / 2, "gilt", .003, seg=1)
for s in (-1, 1):
    S.cyl(.008, .07, (s * .2, BH + .002, 0), bh, "brass", "X", 12)

# ── a plant crate: slats on corner posts, nails, soil; round 0 ──
cr = S.node("plant crate", (0, 0, 0))
cw, cd, ch = .46, .32, .29
for sx in (-1, 1):
    for sz in (-1, 1):
        B(sx * (cw / 2 - .03), sx * (cw / 2 - .008), .0, ch - .006, sz * (cd / 2 - .03), sz * (cd / 2 - .008), cr, "pine", .003, 1)
for k in range(3):
    y = .012 + k * .094
    for s in (-1, 1):
        j = rnd.uniform(-.003, .003)
        S.box(cw, .08, .009, (j, y + .04, s * (cd / 2 - .0035)), cr, "pine", .003, rot=[("Z", rnd.uniform(-.5, .5))], seg=1)
        S.box(.009, .08, cd - .018, (s * (cw / 2 - .0035), y + .04, j), cr, "pine", .003, rot=[("X", rnd.uniform(-.5, .5))], seg=1)
        for x in (-cw / 2 + .018, cw / 2 - .018):
            for q in (.02, .06):
                S.cyl(.003, .002, (x, y + q, s * (cd / 2 + .0015)), cr, "iron", "Z", 5, 0)
B(-cw / 2 + .012, cw / 2 - .012, .01, ch - .05, -cd / 2 + .012, cd / 2 - .012, cr, "soil", 0)

S.write(OUT / "corner_grocery_front_mesh.js", longest=1.3, reach=.16)
