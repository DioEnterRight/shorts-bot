"""hangar: a small American wooden hangar of about 1930, clad in grey painted corrugated iron, whole. This file: the shell (slab, apron, iron skin, posts and girts, plank trusses, roof, windows,
four sliding leaves with their rails and hood, the wicket door, windsock, letters). hangar_inside.py: the workshop, the hoist, the store of the hall. hangar_office.py: the office and the loft on it.
Module: lib/en/props/hangar.js. Facts and what is assumed: models/proof/hangar/rounds.md. Metres, y = 0 the ground, front to +Z, the front wall's iron at z = 0."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import hb_parts as B
import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
R = random.Random(30)
HERE = Path(__file__).parent

FL = .10                                       # top of the hall's floor
XW, DP = 6.10, 10.97                           # half width and depth over the iron: 40 x 36 ft
PT = 3.80                                      # top of the wall plate
SL = 5 / 12                                    # the roof's slope
CO, SI = 1 / math.hypot(1, SL), SL / math.hypot(1, SL)
OX, OH = 4.877, 3.35                           # the door opening: 32 ft wide, 10 ft 8 in clear over the floor
ZT = [-2.74, -5.49, -8.23]                     # the three trusses
EV, VG = .38, .42                              # the roof's overhang at the eaves and at the gables


def under(x):
    """underside of the purlins (= top of the trusses)"""
    return 4.00 + (XW - abs(x)) * SL


def deck(x):
    """underside of the roof boards"""
    return under(x) + .19 / CO


def grain(ax=None):
    return ("grain", R.random() * 3, R.random() * 3, ax)


def box(w, h, d, at, node="", mat="pine", bevel=.003, seg=1, rot=None, ax=None):
    return S.box(w, h, d, at, node, mat, bevel, rot, seg, grain(ax))


def cut(L):
    """how long a piece of a long timber may be before it is cut: the baked grime needs some corners, the budget few"""
    return L / 4 * 1.04 if L > 2.4 else L / 2 * 1.04 if L > 1 else L * 1.1


def flat(w, h, d, at, mat, node="", name=None, longest=None, bevel=.004, rot=None, ax=None, uv=None):
    with S.part(**({"name": name} if name else {}), longest=longest or cut(max(w, h, d))):
        return S.box(w, h, d, at, node, mat, bevel, rot, 1, uv or grain(ax))


def span(x0, x1, y0, y1, z0, z1, mat, name=None, node="", longest=None, bevel=.004, uv=None):
    """a board or a timber given by its six faces"""
    return flat(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, node, name, longest, bevel, None, None, uv)


def beam(p, q, h, t, mat="pine", name=None, node="", up=(0, 1, 0), bevel=.004, longest=None):
    """a timber from p to q, h high (towards `up`), t thick; the grain runs along it whatever its slope"""
    p, q = Vector(p), Vector(q)
    x = (q - p).normalized()
    z = x.cross(Vector(up)).normalized()
    y = z.cross(x)
    L, du, dv = (q - p).length, R.random() * 3, R.random() * 3
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    c = {(i, j, k): bm.verts.new(p + x * (L * i) + y * (h * (j - .5)) + z * (t * (k - .5))) for i in (0, 1) for j in (0, 1) for k in (0, 1)}
    for f in ([(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)], [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)], [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)], [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)], [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]):
        fc = bm.faces.new([c[v] for v in f])
        for lp, v in zip(fc.loops, f):
            lp[lay].uv = (du + v[1] * h + v[2] * t, dv + v[0] * L)
    bm.normal_update()
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    with S.part(**({"name": name} if name else {}), longest=longest or cut(L)):
        return S._add(me, node, mat, bevel, 1, uv="strip")


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def smooth(pts, n=5):
    """a closed soft outline through the points"""
    out, m = [], len(pts)
    for i in range(m):
        a, b, c, d = (pts[(i + k) % m] for k in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    return out


def move(n, m):
    for q in S.PARTS[n:]:
        q[0].data.transform(m)


def turned(at, rot=()):
    m = Matrix.Translation(Vector(at))
    for ax, deg in rot:
        m = m @ Matrix.Rotation(math.radians(deg), 4, ax)
    return m


def put(name, make, at, rot=(), parent="", **o):
    """a thing made round its own zero, then turned and set down as a node of its own"""
    nd, n = S.node(name, at, parent=parent, alone=True), len(S.PARTS)
    make(nd, **o)
    move(n, turned(at, rot))
    return nd


# ══ corrugated iron: 3 in waves, 1/2 in deep, the waves run up and down ══
PI, AM, IT = .0762, .0065, .0020
SHEETS = [0]


def iron(pos, s0, s1, lo, hi, out="ironout", inn="ironin", name="wall iron", rim=False, lap=0.0, node=""):
    """one sheet: pos(s, v, n) -> point (s along the wall, v up it, n outwards); lo, hi: numbers or functions of s. Its outside and its inside are two skins, so that one is painted and one is bare"""
    ss = [s0] + [k * PI / 4 for k in range(math.ceil(s0 / PI * 4 + .05), math.floor(s1 / PI * 4 - .05) + 1)] + [s1]
    lo_, hi_ = lo if callable(lo) else (lambda s: lo), hi if callable(hi) else (lambda s: hi)
    w = lambda s: AM * math.cos(2 * math.pi * s / PI) + lap
    SHEETS[0] += 1
    want = Vector(pos((s0 + s1) / 2, 1, 1)) - Vector(pos((s0 + s1) / 2, 1, 0))
    for side, mat in ((0, out), (1, inn)):
        if not mat:
            continue
        if name == "wall iron":                # crests and valleys are enough where the light comes flat; the roof keeps the rounder wave
            ss = [s0] + [q for q in ss[1:-1] if round(q / PI * 4) % 2 == 0] + [s1]
        bm = bmesh.new()
        lay = bm.loops.layers.uv.new("UVMap")
        a = [bm.verts.new(pos(s, lo_(s), w(s) - side * IT)) for s in ss]
        b = [bm.verts.new(pos(s, hi_(s), w(s) - side * IT)) for s in ss]
        c = [bm.verts.new(pos(s, lo_(s), w(s) - IT)) for s in ss] if rim and not side else None
        du = R.random() * 3

        def face(vs, uv, dirn):
            va, vb, vc = vs[0].co, vs[1].co, vs[2].co
            if (vb - va).cross(vc - va).dot(dirn) < 0:
                vs, uv = vs[::-1], uv[::-1]
            f = bm.faces.new(vs)
            for lp, q in zip(f.loops, uv):
                lp[lay].uv = (q[0] + du, q[1])
        dn = Vector(pos(s0, 0, 0)) - Vector(pos(s0, 1, 0))
        for i in range(len(ss) - 1):
            j, u0, u1 = i + 1, ss[i], ss[i + 1]
            face([a[i], a[j], b[j], b[i]], [(u0, lo_(u0)), (u1, lo_(u1)), (u1, hi_(u1)), (u0, hi_(u0))], want if not side else -want)
            if c:
                face([a[i], a[j], c[j], c[i]], [(u0, 0), (u1, 0), (u1, .002), (u0, .002)], dn)
        me = bpy.data.meshes.new("m")
        bm.to_mesh(me)
        bm.free()
        with S.part(name=name if not side else name + " inside", longest=3.4):
            S._add(me, node, mat, uv="strip")


def wall(side):
    return {"R": lambda s, v, n: (XW + n, v, s), "L": lambda s, v, n: (-XW - n, v, s), "F": lambda s, v, n: (s, v, n), "B": lambda s, v, n: (s, v, -DP - n)}[side]


# ══ windows: double-hung, six over six; local: x along the wall, y up from the hole's foot, z out of the wall, 0 = the iron ══
WW, WH, WY = .90, 1.26, 1.15
HOLES = {"R": [-1.40, -4.12, -6.86, -9.50], "L": [-1.40, -4.12, -6.86, -9.50], "B": [-4.95, -.45, 4.55]}


def sash(x0, x1, y0, y1, z, node, name, low):
    st, ft = .045, (.070 if low else .036)
    with S.part(name=name, longest=2):
        for w, h, x, y in ((st, y1 - y0, x0 + st / 2, (y0 + y1) / 2), (st, y1 - y0, x1 - st / 2, (y0 + y1) / 2), (x1 - x0 - 2 * st, ft, (x0 + x1) / 2, y0 + ft / 2), (x1 - x0 - 2 * st, .036 if low else .045, (x0 + x1) / 2, y1 - (.018 if low else .0225))):
            box(w, h, .034, (x, y, z), node, "sash", .002)
        a0, a1, b0, b1 = x0 + st, x1 - st, y0 + ft, y1 - (.036 if low else .045)
        for i in (1, 2):
            box(.018, b1 - b0, .026, (a0 + (a1 - a0) * i / 3, (b0 + b1) / 2, z), node, "sash", 0)
        box(a1 - a0, .018, .025, ((a0 + a1) / 2, (b0 + b1) / 2, z), node, "sash", 0)
        S.box(a1 - a0 + .01, b1 - b0 + .01, .003, ((a0 + a1) / 2, (b0 + b1) / 2, z - .004), node, "glass", 0, None, 1)


def window(side, c, name="window", moving=None, deep=.19):
    n0 = len(S.PARTS)
    h, w = WH, WW / 2
    with S.part(name=name + " frame", longest=2):
        for x0, x1, y0, y1 in ((-w - .075, -w + .012, -.02, h + .085), (w - .012, w + .075, -.02, h + .085), (-w + .012, w - .012, h - .012, h + .085)):
            span(x0, x1, y0, y1, .004, .028, "trim", name + " frame", bevel=0)
        span(-w - .10, w + .10, -.055, -.014, -.03, .062, "trim", name + " frame")
        for x0, x1, y0, y1 in ((-w - .004, -w + .026, -.02, h + .004), (w - .026, w + .004, -.02, h + .004), (-w, w, h - .026, h + .004), (-w, w, -.02, .012)):
            span(x0, x1, y0, y1, -deep, .006, "sash", name + " frame", bevel=0)
        for x0, x1, y0, y1 in ((-w - .06, -w + .012, -.02, h + .07), (w - .012, w + .06, -.02, h + .07), (-w + .012, w - .012, h - .012, h + .07)):
            span(x0, x1, y0, y1, -deep - .020, -deep, "sash", name + " frame", bevel=0)
        span(-w - .09, w + .09, -.045, -.018, -deep - .055, -deep + .02, "sash", name + " frame")
        for x in (-w + .032, w - .032):
            span(x - .007, x + .007, .012, h - .026, -.112, -.098, "sash", name + " frame", bevel=0)
    m = {"R": turned((XW, WY, c), [("Y", 90)]), "L": turned((-XW, WY, c), [("Y", -90)]), "B": turned((c, WY, -DP), [("Y", 180)])}[side]
    sash(-w + .028, w - .028, h / 2 - .018, h - .028, -.040, "", name, False)
    nd = S.node(moving, m @ Vector((0, .30, -.077)), alone=True) if moving else ""
    sash(-w + .028, w - .028, .014, h / 2 + .018, -.077, nd, moving or name, True)
    with S.part(name=moving or name):      # two finger lifts on the lower rail
        for x in (-.20, .20):
            S.box(.055, .012, .016, (x, .050, -.100), nd, "brass", .003, None, 1)
    move(n0, m)


# ══ the ground works ══
with S.part(name="floor slab"):
    nx, nz = 4, 4
    for i in range(nx):
        for j in range(nz):
            x0, x1, z0, z1 = -6.06 + 12.12 * i / nx, -6.06 + 12.12 * (i + 1) / nx, -10.93 + 10.95 * j / nz, -10.93 + 10.95 * (j + 1) / nz
            flat(x1 - x0 - .007, .095, z1 - z0 - .007, ((x0 + x1) / 2, FL - .0475, (z0 + z1) / 2), "concrete", name="floor slab", longest=1.6, bevel=.004, uv=("box", i * .37, j * .61))
    span(-6.05, 6.05, .004, FL - .010, -10.92, .012, "tar", "floor joints", bevel=0)
span(-7.62, 7.62, 0, .070, .024, .440, "concrete", "guide slab", longest=2.0, bevel=.004, uv=("box", .2, .4))
with S.part(name="apron", longest=1.8):
    for i in range(3):
        B.prism([(.444, 0), (.444, .070), (1.72, .030), (1.72, 0)], -5.20 + 10.40 * i / 3 + .004, -5.20 + 10.40 * (i + 1) / 3 - .004, "", "concrete", .004)
for z in (.065, .205):
    for q in (-1, 1):
        span(-7.55, 7.55, .066, .0725, z + q * .021 - .010, z + q * .021 + .010, "rail", "floor guide", bevel=.001)
    span(-7.54, 7.54, .068, .0706, z - .012, z + .012, "slot", "floor guide", bevel=0)

# ══ the frame ══
SIDE = {"R": 1, "L": -1}
OFF = (2.70, 5.92, -10.82, -8.02)              # the office's room: its lining hides the frame there
for q in (-1, 1):
    for z in [-.145, *ZT, -DP + .145]:         # the posts, 8 x 8 in
        span(q * 5.862, q * 6.050, FL + .04, PT - .08, z - .094, z + .094, "timber", "posts", bevel=.008)
    span(q * 4.900, q * 5.088, FL, OH, -.239, -.051, "timber", "posts", bevel=.008)
    span(q * 5.862, q * 6.050, FL, FL + .04, -DP + .05, -.05, "timber", "wall sill", bevel=0)
    for k in range(2):
        span(q * 5.862, q * 6.050, PT - .08 + k * .04, PT - .042 + k * .04, -DP + .05, -.05, "timber", "wall plate", bevel=0)
    for y in (.17, 1.03, 2.55, 3.20, 3.68):    # nailers the iron hangs on
        span(q * 6.052, q * 6.090, y - .07, y + .07, -DP + .02, -.012, "pine", "girts", bevel=0)
    for c in HOLES["R" if q > 0 else "L"]:
        for z in (c - .49, c + .49):
            span(q * 5.910, q * 6.050, FL + .04, PT - .08, z - .019, z + .019, "pine", "studs", bevel=0)
    for a, b in zip([-.145, *ZT], [*ZT, -DP + .145]):   # one stud between post and window, and a short brace under the window's side
        c = (a + b) / 2
        beam((q * 5.98, FL + .08, a - .10), (q * 5.98, .96, a - .82), .14, .038, "pine", "braces", bevel=0)
        beam((q * 5.98, 2.62, b + .82), (q * 5.98, 3.68, b + .10), .14, .038, "pine", "braces", bevel=0)
# back wall and the pieces beside the opening
for x0, x1, z0, z1, ys in ((-5.86, 5.86, -DP + .012, -DP + .050, (.17, 1.03, 2.55, 3.20, 3.86, 4.7, 5.5)), (-6.05, 6.05, -.050, -.012, (3.42, 3.95, 4.7, 5.5))):
    for y in ys:
        e = min(max(abs(x0), abs(x1)), XW - max(0, (y + .07 - 4.0)) / SL - .02)
        span(-e, e, y - .07, y + .07, z0, z1, "pine", "girts", bevel=0)
for q in (-1, 1):
    for y in (.17, 1.03, 2.05, 2.90):
        span(q * 4.90, q * 6.05, y - .07, y + .07, -.050, -.012, "pine", "girts", bevel=0)
span(-5.86, 5.86, FL, FL + .04, -DP + .05, -DP + .238, "timber", "wall sill", bevel=0)
for k in range(2):
    span(-5.86, 5.86, PT - .08 + k * .04, PT - .042 + k * .04, -DP + .05, -DP + .238, "timber", "wall plate", bevel=0)
for x in (-2.75, 1.75, 2.62):
    span(x - .094, x + .094, FL + .04, PT - .08, -DP + .05, -DP + .238, "timber", "posts", bevel=.008)
for c in HOLES["B"]:
    for x in (c - .49, c + .49):
        span(x - .019, x + .019, FL + .04, PT - .08, -DP + .05, -DP + .19, "pine", "studs", bevel=0)
beam((-2.60, .25, -DP + .12), (-1.05, 3.60, -DP + .12), .14, .038, "pine", "braces", up=(0, 0, 1), bevel=0)
beam((.20, .25, -DP + .12), (1.62, 3.60, -DP + .12), .14, .038, "pine", "braces", up=(0, 0, 1), bevel=0)
for z0, z1 in ((-.239, -.150), (-.140, -.051)):  # the header over the doors: two timbers 4 x 18 in
    span(-6.05, 6.05, OH, PT, z0, z1, "timber", "opening header", bevel=.008)
# gable studs and their sloping chords
for z0, z1 in ((-.19, -.05), (-DP + .05, -DP + .19)):
    for i in range(-5, 6):
        x = i * 1.0
        span(x - .019, x + .019, PT, under(x) - .14 / CO, z0, z1, "pine", "gable studs", bevel=0)
    for q in (-1, 1):
        beam((q * (XW - .02), under(XW - .02) - .095 / CO, (z0 + z1) / 2), (0, under(0) - .095 / CO, (z0 + z1) / 2), .19, .14, "pine", "gable chords")

# ══ the three trusses: bolted planks, iron rods ══


def bolt(x, y, z0, z1, r=.011):
    """a square washer and a nut on each face"""
    with S.part(name="truss bolts", longest=1):
        for z, s in ((z0, -1), (z1, 1)):
            S.box(r * 4.6, r * 4.6, .004, (x, y, z + s * .002), "", "boltiron", 0, None, 1)
            S.cyl(r * 1.35, .012, (x, y, z + s * .010), "", "boltiron", "Z", 6, 0)


for zt in ZT:
    for s in (-1, 1):
        z = zt + s * .057
        span(-6.05, 6.05, PT, PT + .19, z - .019, z + .019, "truss", "truss chords")
        for q in (-1, 1):
            beam((q * 6.12, under(6.12) - .095 / CO, z), (q * .004, under(0) - .095 / CO, z), .19, .038, "truss", "truss chords")
    cy, ty = PT + .095, lambda x: under(x) - .095 / CO
    for q in (-1, 1):
        for x0, x1 in ((3.95, 2.02), (2.02, .06)):     # the webs lean in towards the middle
            beam((q * x0, cy + .02, zt), (q * x1, ty(x1) - .02, zt), .14, .036, "truss", "truss webs", bevel=0)
        beam((q * 5.86, 2.95, zt), (q * 5.02, PT + .02, zt), .14, .070, "truss", "knee braces")
        bolt(q * 5.84, 3.02, zt - .036, zt + .036)
        for x in (3.95, 2.02, 5.10):
            bolt(q * x, cy, zt - .076, zt + .076)
            if x < 5:
                with S.part(name="truss rods", longest=4):
                    S.cyl(.0095, ty(x) + .11 - PT, (q * x, (PT + ty(x) + .11) / 2, zt + .001), "", "boltiron", "Y", 8, 0)
                    S.cyl(.030, .008, (q * x, PT - .004, zt), "", "boltiron", "Y", 6, 0)
        bolt(q * 5.72, cy + .02, zt - .076, zt + .076)
    with S.part(name="truss rods", longest=4):
        S.cyl(.011, under(0) - PT, (0, (PT + under(0)) / 2, zt), "", "boltiron", "Y", 10, 0)
        S.box(.12, .010, .12, (0, PT - .005, zt), "", "boltiron", .002, None, 1)
    bolt(0, ty(0) - .02, zt - .076, zt + .076)
    bolt(0, cy, zt - .076, zt + .076)
# braces between the trusses, in the middle, crossed
for a, b in zip(ZT, ZT[1:]):
    beam((.03, PT + .30, a - .08), (.03, under(0) - .34, b + .08), .14, .036, "truss", "sway braces", bevel=0)
    beam((-.03, PT + .30, b + .08), (-.03, under(0) - .34, a - .08), .14, .036, "truss", "sway braces", bevel=0)

# ══ the roof: purlins, boards, iron ══
for q in (-1, 1):
    for k in range(8):
        x = q * (.10 + k * .845)
        flat(.045, .19, DP + 2 * VG - .02, (x + q * .095 * SI, under(x) + .095 * CO, -DP / 2), "truss", name="purlins", rot=[("Z", -q * math.degrees(math.atan(SL)))], ax=2, bevel=0)
    L = (XW + EV) / CO
    cx = q * (XW + EV) / 2
    n = 10
    flat(L, .022, DP + 2 * VG, (cx + q * .011 * SI, (deck(0) + deck(XW + EV)) / 2 + .011 * CO, -DP / 2), "deck", name="roof boards", rot=[("Z", -q * math.degrees(math.atan(SL)))], bevel=.002, uv="box")

    def slope(s, v, n, q=q):               # v = distance up from the eave along the slope
        x = XW + EV + .045 - v * CO
        return (q * (x + (n + .030) * SI), deck(0) - x * SL + (n + .030) * CO, s)
    LL = L + .045 / CO
    iron(slope, -DP - VG - .03, VG + .03, 0, 2.6, "roofiron", None, "roof iron")
    iron(slope, -DP - VG - .03, VG + .03, 2.46, 5.0, "roofiron", None, "roof iron", lap=.0045)
    iron(slope, -DP - VG - .03, VG + .03, 4.86, LL - .02, "roofiron", None, "roof iron", lap=.009)
    flat(.075, .010, DP + 2 * VG + .05, (*slope(-DP / 2, .036, -.0145)[:2], -DP / 2), "roofiron", name="roof edge", rot=[("Z", -q * math.degrees(math.atan(SL)))], bevel=0)   # the iron's lip, seen from below
    # barge boards and eave boards
    for z in (VG + .012, -DP - VG - .012):
        beam((q * (XW + EV + .02), deck(XW + EV + .02) - .045, z), (0, deck(0) - .045, z), .19, .024, "trim", "barge boards")
    span(q * (XW + EV + .002), q * (XW + EV + .024), deck(XW + EV) - .13, deck(XW + EV) + .012, -DP - VG, VG, "trim", "eave boards")
    span(q * 6.050, q * 6.125, PT + .02, deck(XW) + .015, -DP + .01, -.01, "trim", "eave boards")
    span(q * 6.030, q * 6.050, PT, deck(XW) + .02, -DP + .05, -.05, "pine", "eave blocking", bevel=0)
    B_ = Matrix.Translation(Vector((0, deck(0) + .068, -DP / 2)))
    flat(.20, .003, DP + 2 * VG + .07, (q * .095 * CO + q * .008, deck(0) + .066 - .095 * SI, -DP / 2), "roofiron", name="ridge iron", rot=[("Z", -q * math.degrees(math.atan(SL)))], bevel=0)
with S.part(name="ridge iron", longest=1.5):
    S.cyl(.026, DP + 2 * VG + .08, (0, deck(0) + .072, -DP / 2), "", "roofiron", "Z", 14, .002)

# ══ the walls' iron ══
top = lambda s: deck(s) + .012
for side in "RL":
    p, hs, cur = wall(side), sorted(HOLES[side]), -DP
    for c in [*hs, None]:
        e = c - WW / 2 if c else 0
        iron(p, cur, e, .035, 2.05)
        iron(p, cur, e, 1.98, PT + .06, lap=.0045)
        if c:
            iron(p, e, c + WW / 2, .035, WY)
            iron(p, e, c + WW / 2, WY + WH, PT + .06, lap=.0045)
            cur = c + WW / 2
p, cur = wall("B"), -XW
for c in [*HOLES["B"], None]:
    e = c - WW / 2 if c else XW
    iron(p, cur, e, .035, 2.05)
    iron(p, cur, e, 1.98, 4.02, lap=.0045)
    if c:
        iron(p, e, c + WW / 2, .035, WY)
        iron(p, e, c + WW / 2, WY + WH, 4.02, lap=.0045)
        cur = c + WW / 2
iron(p, -XW, XW, lambda s: 3.95, top, lap=.009)
p = wall("F")
for a, b in ((-XW, -OX), (OX, XW)):
    iron(p, a, b, .035, 2.05)
    iron(p, a, b, 1.98, 3.60, lap=.0045)
iron(p, -XW, XW, lambda s: 3.40, top, lap=.009)
for q in (-1, 1):                              # corner boards
    for z, s in ((0, 1), (-DP, -1)):
        span(q * (XW - .10), q * (XW + .034), .03, PT + .20, z + s * .010, z + s * .034, "trim", "corner boards")
        span(q * (XW + .010), q * (XW + .034), .03, PT + .20, z - s * .100, z + s * .012, "trim", "corner boards")

MOVE = {("R", 1): "hall window sash", ("R", 3): "office window sash"}
for side, cs in HOLES.items():
    for i, c in enumerate(cs):
        inside = (side == "R" and i == 3) or (side == "B" and i == 2)
        window(side, c, "office window" if inside else f"window {side}{i + 1}", MOVE.get((side, i)), .245 if inside else .19)

# ══ the door opening's trim, the track, the hood ══
for q in (-1, 1):
    span(q * (OX - .016), q * (OX + .115), FL - .02, OH + .15, .0085, .030, "trim", "opening trim")
    span(q * (OX - .016), q * (OX + .025), FL, OH, -.24, .0085, "trim", "opening trim")
span(-OX - .115, OX + .115, OH - .016, OH + .15, .0085, .030, "trim", "opening trim")
span(-OX + .016, OX - .016, OH - .020, OH, -.24, .0085, "trim", "opening trim")
RY = 3.62                                      # top of the rails
TX = 7.58                                      # half length of the track
span(-TX, TX, 3.50, 3.74, .012, .046, "timber", "track timber")
span(-TX, TX, 3.50, 3.74, .152, .186, "timber", "track timber")
for z, zb in ((.066, .046), (.206, .186)):
    span(-TX, TX, RY - .062, RY, z - .005, z + .005, "rail", "track rail", bevel=.0015)
    for i in range(12):
        x = -7.40 + i * 14.80 / 11
        with S.part(name="track bolts"):
            S.cyl(.009, z - .005 - zb, (x, RY - .036, (zb + z - .005) / 2), "", "boltiron", "Z", 6, 0)
            S.cyl(.014, .008, (x, RY - .036, z + .009), "", "boltiron", "Z", 6, 0)
    for q in (-1, 1):
        S_ = S.box(.030, .10, .034, (q * (TX - .018), RY + .010, z), "", "boltiron", .004, None, 1)
for i in range(13):                            # lookouts that carry the outer track and the hood
    x = -7.50 + i * 1.25
    span(x - .022, x + .022, 3.76, 3.88, .012, .400, "timber", "hood lookouts")
    with S.part(name="track hangers"):
        S.box(.045, .150, .006, (x, 3.77, .149), "", "boltiron", .001, None, 1)
        S.box(.045, .150, .004, (x, 3.77, .188), "", "boltiron", .001, None, 1)
span(-7.62, 7.62, 3.66, 3.86, .402, .424, "trim", "hood board")
n0 = len(S.PARTS)
flat(15.30, .003, .50, (0, 0, .235), "roofiron", name="hood iron", bevel=0)
flat(15.30, .040, .003, (0, -.0185, .4865), "roofiron", name="hood iron", bevel=0)
flat(15.24, .020, .44, (0, -.0125, .215), "timber", name="hood boards", bevel=.002, ax=0)
move(n0, turned((0, 3.985, .010), [("X", 13)]))
for q in (-1, 1):                              # outriggers: the track goes on past the corner, on a post with a brace back to the wall
    span(q * 7.38, q * 7.52, 0, 3.74, -.135, .010, "timber", "outrigger posts", bevel=.008)
    span(q * 6.13, q * 7.52, 3.56, 3.74, -.10, .008, "timber", "outrigger beams", bevel=.006)
    beam((q * 6.13, 2.55, -.055), (q * 7.38, 3.52, -.055), .09, .09, "timber", "outrigger beams")
    beam((q * 6.12, 3.62, -1.30), (q * 7.42, 3.62, -.14), .09, .09, "timber", "outrigger beams")
    span(q * 7.32, q * 7.58, 0, .10, -.20, .022, "concrete", "outrigger feet", longest=.5, uv="box")

# ══ the four leaves ══
LW, N = 2.54, 17
LB, LT = .088, 3.450
PW = LW / N
BL, BH = 1.52, 2.36                            # the leaf's window, foot and head


def hexs(at, r, node, mat, axis="Z", turn=0):
    S.cyl(r * 1.3, .004, (at[0], at[1], at[2] - .001), node, mat, axis, 6, 0)


def pulls(x, y, z, node, d=.045, s=1):
    with S.part(name="iron pull"):
        S.box(.050, .26, .004, (x, y, z + s * .002), node, "ironwork", .0015, None, 1)
        P.sweep(P.path([(x, y + .085, z), (x, y + .085, z + s * d), (x, y - .085, z + s * d), (x, y - .085, z)], .018, 3), .0075, node, "ironwork", 6)


def leaf(name, x0, zb, wicket=False, right=False):
    """planks on the back (zb .. zb + .020), a frame of 2 x 6 in timbers on the front (.. zb + .060)"""
    nd = S.node(name, (x0 + LW / 2, (LB + LT) / 2, zb + .030), alone=True)
    f0, f1 = zb + .020, zb + .060
    ho = [(1, 6, .300, 2.240), (9, 14, BL, BH)] if wicket else [(5, 11, BL, BH)]
    for i in range(N):
        cuts, xa = [(LB, LT)], x0 + i * PW
        for a, b, y0, y1 in ho:
            if a <= i <= b:
                cuts = [(LB, y0), (y1, LT)]
        for y0, y1 in cuts:
            span(xa + .0012, xa + PW - .0012, y0, y1, zb, zb + .020, "leaf", name, nd, longest=1.75, bevel=.0025)
    fr = lambda a, b, y0, y1, m="leafframe": span(a, b, y0, y1, f0, f1, m, name, nd, bevel=.004)
    x1, st = x0 + LW, .135
    fr(x0, x0 + st, LB, LT), fr(x1 - st, x1, LB, LT), fr(x0 + st, x1 - st, LB, LB + .150), fr(x0 + st, x1 - st, LT - .140, LT)
    a, b = x0 + ho[-1][0] * PW, x0 + (ho[-1][1] + 1) * PW            # the window's hole
    L0 = x0 + st
    if wicket:
        wa, wb = x0 + PW, x0 + 7 * PW
        fr(wb, wb + .130, LB + .150, LT - .140)
        fr(x0 + st, wa, LB + .15, 2.24)
        fr(x0 + st, wb, 2.240, 2.340)
        fr(wa, wb, LB + .150, .300)
        L0 = wb + .130
    fr(L0, x1 - st, BL - .100, BL), fr(L0, x1 - st, BH, BH + .100)
    fr(a - .060, a, BL, BH), fr(b, b + .060, BL, BH)
    # crossed braces below the window, one pair above it
    zc = (f0 + f1) / 2
    ya, yb = LB + .150, BL - .100
    for k, (p, q) in enumerate((((L0, ya), (x1 - st, yb)), ((L0, yb), (x1 - st, ya)))):
        d = Vector((q[0] - p[0], q[1] - p[1])).normalized() * .055
        beam((p[0] + d.x, p[1] + d.y, zc + k * .001), (q[0] - d.x, q[1] - d.y, zc + k * .001), .115, .036 - k * .002, "leafframe", name, nd)
    xm = (L0 + x1 - st) / 2
    for p, q in (((L0, BH + .13), (xm, LT - .17)), ((x1 - st, BH + .13), (xm, LT - .17))):
        beam((*p, zc), (*q, zc), .115, .034, "leafframe", name, nd)
    with S.part(name=name, longest=2):
        for i in (1, 2):
            box(.020, BH - BL, .030, (a + (b - a) * i / 3, (BL + BH) / 2, zb + .034), nd, "sash", .002)
        box(b - a, .020, .029, ((a + b) / 2, (BL + BH) / 2, zb + .034), nd, "sash", .002)
        S.box(b - a, BH - BL, .003, ((a + b) / 2, (BL + BH) / 2, zb + .030), nd, "glass", 0, None, 1)
    # hangers: a strap down the front, a grooved wheel on the rail
    for k, x in enumerate((x0 + .42, x1 - .42)):
        with S.part(name="hanger strap", longest=.3):
            S.plate(rect(x - .032, x + .032, 2.93, RY + .105), [], .008, (0, 0, f1), nd, "ironwork", .002, None, "box", 1)
            for y in (2.99, 3.12, 3.25, 3.38):
                S.cyl(.013, .009, (x, y, f1 + .0125), nd, "ironwork", "Z", 6, 0)
            S.cyl(.010, .052, (x, RY + .062, f1 - .010), nd, "boltiron", "Z", 8, 0)
        w = S.node(f"{name} wheel {k + 1}", (x, RY + .062, zb + .031), parent=nd)
        with S.part(name="hanger roller"):
            P.ring([(.010, -.014), (.072, -.014), (.072, -.008), (.062, -.0055), (.062, .0055), (.072, .008), (.072, .014), (.010, .014)], (x, RY + .062, zb + .031), w, "boltiron", "Z", 16)
            for j in range(3):
                t = j * 2 * math.pi / 3
                S.cyl(.0085, .0290, (x + .040 * math.cos(t), RY + .062 + .040 * math.sin(t), zb + .031), w, "slot", "Z", 6, 0)
    # pins that run in the floor's guides
    for x in (x0 + .30, x1 - .30):
        with S.part(name="guide pin"):
            S.cyl(.008, .060, (x, LB + .012, zb + .030), nd, "ironwork", "Y", 6, 0)
    return nd


ZR, ZF = .035, .175                            # backs of the rear and of the front leaves
L1 = leaf("hangar door L1", -.005 - LW, ZF)
L2 = leaf("hangar door L2", -2.44 - LW, ZR)
R1 = leaf("hangar door R1", .005, ZF, wicket=True)
R2 = leaf("hangar door R2", 2.44, ZR)
for nd, x, name in ((L2, -2.44 - .022, "hangar door L2"), (R2, 2.44 + .022, "hangar door R2")):   # the strip that shuts the slot between two leaves and takes the rear leaf along
    span(x - .020, x + .020, LB, LT, ZR + .060, ZF - .027, "leafframe", name, nd)
span(-.040, .034, LB + .01, LT - .01, ZF + .061, ZF + .081, "leafframe", "hangar door L1", L1)
pulls(-.17, 1.18, ZF + .060, L1), pulls(1.32, 1.18, ZF + .060, R1), pulls(-2.62, 1.18, ZR + .060, L2, .032), pulls(2.62, 1.18, ZR + .060, R2, .032)
with S.part(name="iron pull"):                 # inside: a flush cup, for this leaf slides close by the rear one
    S.box(.070, .20, .005, (-.13, 1.18, ZF - .0025), L1, "ironwork", .0015, None, 1)
    S.box(.044, .15, .002, (-.13, 1.18, ZF - .006), L1, "slot", 0, None, 1)
# the wicket: swings outward on two strap hinges at its left edge
wa, wb, wy0, wy1 = .005 + PW + .005, .005 + 7 * PW - .005, .306, 2.234
WZ = ZF + .062
W = S.node("wicket door", (wa, (wy0 + wy1) / 2, WZ), parent=R1, alone=True)
for i in range(6):
    a, b = wa + (wb - wa) * i / 6, wa + (wb - wa) * (i + 1) / 6
    for y0, y1 in ([(wy0, 1.42), (1.98, wy1)] if 1 <= i <= 4 else [(wy0, wy1)]):
        span(a + .001, b - .001, y0, y1, ZF, ZF + .020, "leaf", "wicket door", W, bevel=.0025)
for a, b, y0, y1 in ((wa, wa + .10, wy0, wy1), (wb - .10, wb, wy0, wy1), (wa + .10, wb - .10, wy0, wy0 + .14), (wa + .10, wb - .10, wy1 - .12, wy1), (wa + .10, wb - .10, 1.30, 1.42), (wa + .10, wb - .10, 1.98, 2.06)):
    span(a, b, y0, y1, ZF + .020, ZF + .058, "leafframe", "wicket door", W)
wa4, wb4 = wa + (wb - wa) / 6, wa + (wb - wa) * 5 / 6
span(wa + .10, wa4, 1.42, 1.98, ZF + .020, ZF + .058, "leafframe", "wicket door", W), span(wb4, wb - .10, 1.42, 1.98, ZF + .020, ZF + .058, "leafframe", "wicket door", W)
beam((wa + .12, wy0 + .17, ZF + .039), (wb - .12, 1.27, ZF + .039), .105, .034, "leafframe", "wicket door", W)
with S.part(name="wicket door", longest=2):
    box(.020, .56, .030, ((wa + wb) / 2, 1.70, ZF + .034), W, "sash", .002)
    box(wb4 - wa4, .020, .029, ((wa + wb) / 2, 1.70, ZF + .034), W, "sash", .002)
    S.box(wb4 - wa4, .56, .003, ((wa + wb) / 2, 1.70, ZF + .030), W, "glass", 0, None, 1)
for y in (.52, 2.02):
    with S.part(name="strap hinge", longest=.2):
        S.plate([(wa + .006, y - .022), (wa + .46, y - .010), (wa + .48, y), (wa + .46, y + .010), (wa + .006, y + .022)], [], .005, (0, 0, ZF + .058), W, "ironwork", .0012, None, "box", 1)
        S.cyl(.0085, .070, (wa, y, WZ + .003), W, "ironwork", "Y", 12, .001)
        S.plate(rect(wa - .110, wa - .010, y - .030, y + .030), [], .004, (0, 0, ZF + .060), R1, "ironwork", .0012, None, "box", 1)
    for k in range(3):
        hexs((wa + .08 + k * .15, y, ZF + .0635), .0055, W, "ironwork", "Z", R.random() * 90)
        hexs((wa - .030 - k * .032, y + .012 * (-1) ** k, ZF + .0645), .0050, R1, "ironwork", "Z", R.random() * 90)
pulls(wb - .055, 1.16, ZF + .058, W)
with S.part(name="thumb latch"):
    S.box(.130, .022, .010, (wb - .060, 1.36, ZF - .006), W, "ironwork", .002, None, 1)
    S.box(.030, .060, .022, (wb - .085, 1.36, ZF - .010), W, "ironwork", .003, None, 1)

# ══ letters on the gable, a lamp over them ══
with S.part(name="gable sign", longest=.8):
    B.text("HANGAR 2", .62, (0, 4.86, .026), "", "letters", .030, None, .016, 1.12)
for y in (4.70, 5.02):
    span(-1.95, 1.95, y - .022, y + .022, .010, .026, "trim", "sign battens", bevel=0)
with S.part(name="gable lamp"):
    S.lathe([(0, 0), (.050, 0), (.050, .008), (.022, .020), (0, .020)], (0, 5.62, .012), "", "ironwork", "Z", 14)
    P.sweep(P.path([(0, 5.62, .02), (0, 5.86, .10), (0, 5.86, .62), (0, 5.72, .64)], .10, 4), .010, "", "ironwork", 8)
    P.ring([(.020, .0), (.024, -.05), (.060, -.085), (.170, -.120), (.172, -.126), (.168, -.126), (.056, -.092), (.018, -.056), (.012, 0)], (0, 5.72, .64), "", "enamel", "Y", 18)
    S.lathe([(0, -.075), (.016, -.070), (.030, -.045), (.026, -.020), (.013, 0), (0, 0)], (0, 5.68, .64), "", "globe", "Y", 12)

# ══ the windsock on its mast ══
MZ, MT = -.55, 8.62
with S.part(name="mast"):
    S.cyl(.024, MT - deck(0) + .50, (0, (MT + deck(0) - .50) / 2, MZ), "", "mast", "Y", 12, 0)
    S.lathe([(.024, 0), (.075, 0), (.075, .010), (.040, .040), (.030, .070), (.024, .070)], (0, deck(0) + .085, MZ), "", "roofiron", "Y", 14)
    P.collar((0, MT - .52, MZ), .034, .022, "", "ironwork", "Y", 18)
    S.lathe([(0, 0), (.024, 0), (.026, .010), (.014, .030), (0, .034)], (0, MT, MZ), "", "ironwork", "Y", 16)
for q in (-1, 1):
    with S.part(name="mast stays"):
        P.sweep([(0, 7.70, MZ), (q * 1.55, deck(1.55) + .075, MZ)], .004, "", "ironwork", 4)
        S.box(.05, .012, .05, (q * 1.55, deck(1.55) + .072, MZ), "", "ironwork", .002, None, 1)
SK = S.node("windsock", (0, MT - .26, MZ), alone=True)
yk = MT - .26
with S.part(name="windsock ring"):
    P.ring([(.0255, -.10), (.034, -.10), (.034, .10), (.0255, .10)], (0, yk, MZ), SK, "ironwork", "Y", 18)
    for s in (-1, 1):
        P.sweep([(.030, yk + s * .085, MZ), (.250, yk + s * .225, MZ)], .006, SK, "ironwork", 8)
        P.sweep([(.030, yk, MZ + s * .015), (.250, yk, MZ + s * .225)], .006, SK, "ironwork", 8)
    P.sweep([(.250, yk + .228 * math.cos(t), MZ + .228 * math.sin(t)) for t in (i * math.pi / 12 for i in range(24))], .0065, SK, "ironwork", 6, closed=True)


def cloth(u, v):
    a, rr = 2 * math.pi * u, .232 - .118 * v
    rr *= 1 + (.030 * math.sin(5 * a + 7 * v) + .045 * math.sin(3 * a - 4 * v)) * min(1, v * 4)
    sag = -.34 * v ** 1.7
    return (.248 + 1.86 * v, yk + sag + rr * math.cos(a) * (1 - .10 * v), MZ + rr * math.sin(a) + .05 * math.sin(3.2 * v))


with S.part(name="windsock"):
    P.surface(cloth, 22, 13, .0022, SK, "sock", lambda u, v: (u, v))

INSIDE = "--shell" not in sys.argv
if (HERE / "hangar_inside.py").exists():
    for f in ("hangar_inside.py", "hangar_office.py"):
        exec(compile((HERE / f).read_text(encoding="utf-8"), f, "exec"))

# nothing may be inside out
for ob, nd, mat, *_ in S.PARTS:
    if mat in ("ironout", "ironin", "roofiron"):
        continue
    me = ob.data
    me.calc_loop_triangles()
    c = sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
    vol = sum((me.vertices[t.vertices[0]].co - c).dot((me.vertices[t.vertices[1]].co - c).cross(me.vertices[t.vertices[2]].co - c)) for t in me.loop_triangles)
    if vol < 0:
        print("PACK inside out", nd, mat, _[1].get("name"), round(vol, 7))
P.bounds()
print("PACK sheets", SHEETS[0])
tally = {}
for ob, nd, mat, *_ in S.PARTS:
    k = (_[1].get("name") or nd)
    ob.data.calc_loop_triangles()
    tally[k] = tally.get(k, 0) + 1
print("PACK parts", {k: v for k, v in sorted(tally.items(), key=lambda q: -q[1])[:30]})
# a sheet of iron has corners only at its ends, and those lie in the frame's corners: the baked grime would turn whole sheets dark. It gets one even value instead.
_bake = S.bake


def bake(parts, *a, **k):
    _bake(parts, *a, **k)
    for p in parts:
        if (p["name"] or "").startswith("wall iron"):
            p["ao"] = np.full(len(p["ao"]), .86)
        elif p["mat"] == "leaf":               # the boards of the big doors: rain washes them, only a breath of grime stays
            p["ao"] = .82 + .18 * p["ao"]


S.bake = bake
S.write(OUT / "hangar_mesh.js", longest=.34, reach=.14)
