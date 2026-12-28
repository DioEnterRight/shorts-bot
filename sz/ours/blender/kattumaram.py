"""kattumaram.py: the three-log raft kattumaram (chinnamaram) of the Tamil Nadu coast (FAO BOBP/WP/2, 1980): a centre log of 5.3 m and two side logs of 4.35 m, squared by adze and curved fore and aft, an upturned stem piece,
two lashings of coir rope round the whole hull, a paddling oar. Bow towards +Z. Output kattumaram_mesh.js; module lib/en/props/kattumaram.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
ZS, ZK, ZF = -3.05, -2.10, 2.25       # stern of the centre log, of the side logs, the logs' forward ends
AFT, FWD = -1.75, 1.95                # the lashings
RR = .0125                            # the rope's radius


def yk(z):
    """the keel line: lowest a little aft of the middle, rising to both ends"""
    return .037 * (z + .35) ** 2


def sm(a, b, t):
    return a + (b - a) * max(0, min(1, t)) ** 1.7


def width(z, side):
    t = (z - AFT) / (FWD - AFT)
    if side:
        w = sm(.290, .114, t) if z > AFT else .290 - .040 * min(1, (AFT - z) / .35)
    else:
        w = sm(.270, .122, t) if z > AFT else .270 - .020 * min(1, (AFT - z) / 1.3)
    return w


def section(z, s):
    """(x of the middle, bottom, width, thickness, tilt) of log s (-1 port, 0 centre, 1 starboard) at z"""
    h = .140 - .040 * max(0, (z - .8) / 1.45)
    if s == 0:
        return 0.0, yk(z), width(z, False), h, 0.0
    x = s * (width(z, False) / 2 + width(z, True) / 2 + .002)
    return x, yk(z) + .050 * min(1, width(z, True) / .26), width(z, True), h * .97, s * 11.0


def ring(z, sec, n=28, grow=0.0):
    cx, yb, w, h, tilt = sec
    a0 = math.radians(tilt)
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s_ = math.cos(a), math.sin(a)
        x = (w / 2 + grow) * math.copysign(abs(c) ** .55, c)
        y = (h / 2 + grow) * math.copysign(abs(s_) ** .55, s_)
        out.append((cx + x * math.cos(a0) - y * math.sin(a0), yb + h / 2 + x * math.sin(a0) + y * math.cos(a0), z))
    return out


def log(s, z0, z1, name, node="", seed=1):
    zs = [z0 + (z1 - z0) * i / 110 for i in range(111)]
    bm = bmesh.new()
    rings = []
    for k, z in enumerate(zs):
        r = ring(z, section(z, s))
        end = max(0, 1 - min(z - z0, z1 - z) / .05)
        pts = []
        for i, p in enumerate(r):
            q = Vector((i * .55, z * 3.1, seed * 7.3))
            h = .0055 * noise.noise(q) + .0028 * noise.noise(Vector((i * 1.4, z * 11, seed))) - .011 * max(0, .22 - abs(noise.noise(Vector((i * .9, z * .7, seed * 3))))) * (1 if noise.noise(Vector((i, z * 2.3, seed * 5))) > .2 else 0)
            cx, yb, w, th, tl = section(z, s)
            d = Vector((p[0] - cx, p[1] - yb - th / 2, 0))
            d = d.normalized() * (h - .016 * end * end)
            pts.append(bm.verts.new((p[0] + d.x, p[1] + d.y, p[2])))
        rings.append(pts)
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    with S.part(name=name, longest=.12):
        S._add(S._from_bm(bm), node, "timber", angle=55, uv=("grain", seed * .37, seed * .21, 2))
    for r, z, flip in ((rings_co(z0, s), z0, True), (rings_co(z1, s), z1, False)):      # the sawn ends: their rings of growth show
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in r]
        f = bm.faces.new(vs[::-1] if flip else vs)
        xs, ys = [p[0] for p in r], [p[1] for p in r]
        with S.part(name=f"{name} end"):
            S._add(to_mesh(bm), node, "endgrain", uv=("plane", 0, min(xs), max(xs), 1, min(ys), max(ys)), smooth=False)


def to_mesh(bm):
    import bpy
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def rings_co(z, s):
    cx, yb, w, h, tilt = section(z, s)
    out = []
    for p in ring(z, section(z, s)):
        d = Vector((p[0] - cx, p[1] - yb - h / 2, 0))
        d = d.normalized() * .016
        out.append((p[0] - d.x, p[1] - d.y, z))
    return out


log(0, ZS, ZF, "centre log", "", 1)
PK = S.node("port log", (-.29, .10, 0))
log(-1, ZK, ZF, "port log", PK, 2)
log(1, ZK, ZF, "starboard log", "", 3)


def stem_section(z):
    t = (z - 1.80) / 1.25
    w = .30 + .05 * math.sin(math.pi * min(1, t / .35)) if t < .35 else .30 * max(.16, 1 - ((t - .35) / .65) ** 1.5)
    y = .272 + .268 * max(0, t) ** 1.8
    h = .075 - .025 * t
    return 0.0, y, w, h, 0.0


# the stem piece: one hewn board that sits on the three logs' ends and turns up
bm = bmesh.new()
rings = []
for i in range(46):
    z = 1.80 + 1.25 * i / 45
    r = ring(z, stem_section(z), 24)
    rings.append([bm.verts.new((p[0] + .003 * noise.noise(Vector((j, z * 6, 9))), p[1] + .003 * noise.noise(Vector((j * 2, z * 5, 4))), p[2])) for j, p in enumerate(r)])
for a, b in zip(rings, rings[1:]):
    for i in range(24):
        bm.faces.new([a[i], a[(i + 1) % 24], b[(i + 1) % 24], b[i]])
bm.faces.new(rings[0][::-1])
bm.faces.new(rings[-1])
with S.part(name="stem piece", longest=.10):
    S._add(S._from_bm(bm), "", "stem", bevel=.004, angle=55, uv=("grain", .9, .4, 2))
with S.part(name="stem chock"):     # the tongue under it that drops between the side logs
    S.box(.085, .11, .26, (0, .235, 1.93), "", "stem", .012, uv=("grain", .2, .7, 2))


def hull(points):
    pts = sorted(set((round(x, 5), round(y, 5)) for x, y in points))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for seq, out in ((pts, lo), (pts[::-1], up)):
        for p in seq:
            while len(out) >= 2 and cross(out[-2], out[-1], p) <= 0:
                out.pop()
            out.append(p)
    return lo[:-1] + up[:-1]


def around(z, grow, stem):
    pts = []
    for s in (-1, 0, 1):
        pts += [(p[0], p[1]) for p in ring(z, section(z, s), 36, .004)]
    if stem:
        pts += [(p[0], p[1]) for p in ring(z, stem_section(z), 24, .004)]
    h = hull(pts)
    cx, cy = sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h)
    out = []
    for i, (x, y) in enumerate(h):
        a, c = h[i - 1], h[(i + 1) % len(h)]
        t = Vector((c[0] - a[0], c[1] - a[1], 0)).normalized()
        n = Vector((t.y, -t.x, 0))
        if n.dot(Vector((x - cx, y - cy, 0))) < 0:
            n = -n
        out.append((x + n.x * grow, y + n.y * grow))
    return out


for name, z0, stem in (("aft lashing", AFT, False), ("forward lashing", FWD, True)):
    node = S.node(name, (0, yk(z0) + .1, z0))
    with S.part(name=name, longest=.09):
        for k in range(4):
            z = z0 + (k - 1.5) * .030
            loop = around(z, RR * .9, stem)
            pts = []
            for i, (x, y) in enumerate(loop):
                nx, ny = loop[(i + 1) % len(loop)]
                m = max(1, int(math.hypot(nx - x, ny - y) / .035))
                pts += [(x + (nx - x) * j / m, y + (ny - y) * j / m, z + .006 * math.sin(i * 1.7 + k)) for j in range(m)]
            P.sweep(pts, RR, node, "coir", 8, closed=True, uv="strip")
        # the frapping: the rope's end wound round the turns on top, as in the lashing drawing
        loop = around(z0, RR * .9, stem)
        xm = max(x for x, y in loop) * .72

        def top(x):
            ys = [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(loop, loop[1:] + loop[:1]) if min(a[0], b[0]) <= x <= max(a[0], b[0]) and abs(b[0] - a[0]) > 1e-6]
            return max(ys)
        turns = 6
        pts = []
        for i in range(turns * 14 + 1):
            u = i / (turns * 14)
            a = 2 * math.pi * turns * u
            x = -xm + 2 * xm * u + .020 * math.sin(a)
            x = max(-xm, min(xm, x))
            pts.append((x, top(x) - .004 + .022 * (1 - math.cos(a)), z0 + .078 * math.sin(a)))
        P.sweep(pts, RR * .92, node, "coir", 8, uv="strip")

# the cast-off rope, coiled on the centre log (shown only when the lashings are off)
CO = S.node("cast off rope", (0, yk(-.9) + .14, -.9))
with S.part(name="cast off rope", longest=.09):
    for z0, n in ((-.95, 5), (-.45, 4)):
        pts = []
        for i in range(n * 24 + 1):
            u = i / (n * 24)
            a = 2 * math.pi * n * u
            r = .105 - .03 * u + .012 * math.sin(a * 2.3)
            pts.append((r * math.cos(a) * .9, yk(z0) + .140 + RR + .016 * u + .0 * a, z0 + r * math.sin(a)))
        P.sweep(pts, RR, CO, "coir", 8, uv="strip")

# the paddling oar (2.0 m: shaft 50 mm, blade 600 x 240 x 15), laid in the hollow of the centre log
PA = S.node("paddle", (0, .22, -.5))
za, zb = -1.45, .55
ya, yb_ = yk(za) + .140 + .026, yk(zb) + .140 + .012


def on(z):
    return ya + (yb_ - ya) * (z - za) / (zb - za)


with S.part(name="paddle shaft", longest=.12):
    P.sweep([(0, on(z), z) for z in [za + 1.45 * i / 20 for i in range(21)]], .025, PA, "paddlewood", 16)
with S.part(name="paddle shaft ends"):      # both ends rounded off by the hand's use, pale end grain: a flat end in the shade read as an open tube
    for z, s in ((za, -1), (za + 1.45, 1)):
        S.lathe([(0, .0150), (.0080, .0142), (.0150, .0118), (.0205, .0078), (.0240, .0030), (.0252, -.0030), (0, -.0030)], (0, on(z), z), PA, "endgrain", "Z", 32, rot=[] if s > 0 else [("Y", 180)])
with S.part(name="paddle blade", longest=.07):
    z0, z1 = za + 1.40, za + 2.00
    out = [(-.028, z0), (.028, z0), (.120, z0 + .16), (.120, z1 - .04), (.085, z1), (-.085, z1), (-.120, z1 - .04), (-.120, z0 + .16)]
    bm = bmesh.new()
    a = [bm.verts.new((x, on(z) - .012, z)) for x, z in out]
    b = [bm.verts.new((x, on(z) + .003, z)) for x, z in out]
    for i in range(len(out)):
        bm.faces.new([a[i], a[(i + 1) % len(out)], b[(i + 1) % len(out)], b[i]])
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    S._add(S._from_bm(bm), PA, "paddlewood", bevel=.004, angle=40, uv=("grain", .5, .1, 2))
    for i in range(4):      # the lacing that holds the blade on its shaft
        z = z0 + .03 + i * .045
        P.sweep([(.029 * math.cos(t), on(z) + .029 * math.sin(t), z) for t in (2 * math.pi * k / 16 for k in range(16))], .0045, PA, "coir", 6, closed=True)
S.write(OUT / "kattumaram_mesh.js", longest=.14, reach=.10)
