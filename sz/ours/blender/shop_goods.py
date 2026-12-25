"""shop_goods.py: tins, packets, jars, sacks, crates, cans, plants … of the corner grocery, one node per thing, every node standing on its own origin (metres, front to +Z).
Output shop_goods_mesh.js; the module is lib/en/props/shop_goods.js. `<name>_shelf` is the light twin for shelf rows. The flour sacks are real cloth: blown up by pressure, pressed flat, then frozen."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
import shapes as S
from mathutils import Matrix, Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
R = random.Random(1931)
PI = math.pi
FINE = 99   # longest: do not cut the faces (the shape brings its own mesh)


def node(n):
    return S.node(n, (0, 0, 0), alone=True)


def put(bm, n, mat, bevel=0, seg=2, uv="uv", smooth=True, angle=35, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return S._add(me, n, mat, bevel, seg, angle, uv=uv, smooth=smooth)


def turned(prof, n, mat, seg=32, at=(0, 0, 0), wobble=0, uvr=None, rot=None, bend=None):
    """a lathe with its own uv: u once round (.5 = the front, +Z), v along the profile by height; uvr = [v at the first point, v at the last]. bend(p) moves every point"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    y0, y1 = (prof[0][1], prof[-1][1])
    L = [0]
    for a, b in zip(prof, prof[1:]):
        L.append(L[-1] + math.dist(a, b))
    rings = []
    for r, y in prof:
        ring = []
        for i in range(1 if r < 1e-6 else seg):
            a = 2 * PI * i / seg + PI   # i = 0 at the back
            p = Vector((r * math.sin(a), y, r * math.cos(a)))
            if wobble:
                p += Vector((p.x, 0, p.z)) * wobble * noise.noise(p * 14 + Vector((3, 1, 7)))
            ring.append(bm.verts.new(bend(p) if bend else p))
        rings.append(ring)
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        va, vb = L[k] / L[-1], L[k + 1] / L[-1]
        if uvr:
            va, vb = uvr[0] + (uvr[1] - uvr[0]) * va, uvr[0] + (uvr[1] - uvr[0]) * vb
        for i in range(seg):
            j = (i + 1) % seg
            q = [(a, i, i, va), (a, j, i + 1, va), (b, j, i + 1, vb), (b, i, i, vb)]
            if len(a) == 1:
                q = [(a, 0, i + .5, va), q[2], q[3]]
            elif len(b) == 1:
                q = [q[0], q[1], (b, 0, i + .5, vb)]
            if len(a) == 1 and len(b) == 1:
                continue
            f = bm.faces.new([w[0][w[1]] for w in q])
            for lp, w in zip(f.loops, q):
                lp[lay].uv = (w[2] / seg, w[3])
    m = Matrix.Translation(Vector(at))
    for ax, d in rot or []:
        m = m @ Matrix.Rotation(math.radians(d), 4, ax)
    bm.transform(m)
    return put(bm, n, mat)


def solid(w, h, d, nx, ny, nz):
    """the skin of a box round 0 as a grid: (bmesh, uv layer, face -> axis 0..5: +x -x +y -y +z -z)"""
    bm = bmesh.new()
    vs = {}

    def v(i, j, k):
        if (i, j, k) not in vs:
            vs[i, j, k] = bm.verts.new((w * (i / nx - .5), h * (j / ny - .5), d * (k / nz - .5)))
        return vs[i, j, k]
    ax = {}
    for a, (p, q) in enumerate(((ny, nz), (nx, nz), (nx, ny))):
        for s in (1, 0):
            for i in range(p):
                for j in range(q):
                    c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    if a == 0:
                        f = bm.faces.new([v(nx * s, y, z) for y, z in c])
                    elif a == 1:
                        f = bm.faces.new([v(x, ny * s, z) for x, z in c])
                    else:
                        f = bm.faces.new([v(x, y, nz * s) for x, y in c])
                    ax[f] = a * 2 + (1 - s)
    return bm, bm.loops.layers.uv.new("UVMap"), ax, vs


def plank(w, h, d, at, n, mat="pine_raw", bevel=.0028, rot=None, rough=.0008, cuts=3, seg=2):
    """a sawn board, grain (v) along its longest side, every one with its own piece of the grain, edges a little uneven"""
    dim = (w, h, d)
    g = max(range(3), key=lambda i: dim[i])
    c = [1, 1, 1]
    c[g] = cuts
    bm, lay, ax, _ = solid(w, h, d, *c)
    du, dv = R.random() * 3, R.random() * 3
    for f, a in ax.items():
        o = [i for i in range(3) if i != g and i != a // 2] or [(g + 1) % 3]
        for lp in f.loops:
            p = lp.vert.co
            lp[lay].uv = (p[o[0]] + dv + a * .13, p[g] + du) if a // 2 != g else (p[(g + 1) % 3] * .2 + du, p[(g + 2) % 3] + dv)
    for v in bm.verts:
        v.co += Vector([R.uniform(-1, 1) * rough * (1.6 if i != g else .8) for i in range(3)])
    m = Matrix.Translation(Vector(at))
    for q, deg in rot or []:
        m = m @ Matrix.Rotation(math.radians(deg), 4, q)
    bm.transform(m)
    return put(bm, n, mat, min(bevel, .3 * min(dim)), seg)


def nail(at, n, axis="Z", r=.0032):
    S.lathe([(0, .0012), (r, .0005), (r, -.001)], at, n, "iron", axis[-1], 7, rot=[("Y", 180)] if axis == "-Z" else None)


def blade(bm, lay, base, along, side, ln, wd, curl=.25, fold=.25, nv=4, tipk=.0, wave=0):
    """one leaf from `base` along a direction: two halves folded at the midrib, curling down to the tip; uv 0..1"""
    along, side = along.normalized(), side.normalized()
    up = side.cross(along).normalized()
    if up.y < 0:
        up, side = -up, -side
    rows = []
    for i in range(nv + 1):
        t = i / nv
        w = wd * .5 * (math.sin(PI * min(1, t ** .75)) ** .8 if 0 < t < 1 else .04 if t == 0 else 0)
        c = base + along * ln * (t - curl * .3 * t * t) - up * ln * curl * t * t
        lift = up * w * fold + up * wave * wd * math.sin(t * 9)
        rows.append([bm.verts.new(c - side * w + lift), bm.verts.new(c), bm.verts.new(c + side * w + lift)] if w > 0 else [bm.verts.new(c)])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        t0, t1 = i / nv, (i + 1) / nv
        for s in (0, 1):
            if len(b) == 1:
                f, uv = bm.faces.new([a[s], a[s + 1], b[0]]), [(s / 2, t0), (s / 2 + .5, t0), (.5, 1)]
            else:
                f, uv = bm.faces.new([a[s], a[s + 1], b[s + 1], b[s]]), [(s / 2, t0), (s / 2 + .5, t0), (s / 2 + .5, t1), (s / 2, t1)]
            for lp, q in zip(f.loops, uv):
                lp[lay].uv = q


def leaves(n, make, mat="leaf"):
    bm = bmesh.new()
    make(bm, bm.loops.layers.uv.new("UVMap"))
    return put(bm, n, mat, recalc=False)


# ── tins: soldered body, the paper label a hair outside it, rolled double-seam rims, a lid pressed in rings ──
def tin(n, seg, rich):
    r, h = .041, .115
    turned([(r, .0095), (r, h - .0095)], n, "tinprint", seg)
    if rich:
        turned([(0, .0035), (r - .0045, .0035), (r - .003, .0008), (r - .0012, 0), (r + .0006, .0006), (r + .0013, .0022), (r + .001, .0042), (r - .0004, .0056), (r - .0006, .0098)], n, "steel", seg)
        turned([(r - .0006, h - .0098), (r - .0004, h - .0056), (r + .001, h - .0042), (r + .0013, h - .0022), (r + .0006, h - .0006), (r - .0012, h), (r - .003, h - .001), (r - .0045, h - .0042), (r - .009, h - .0042), (r - .0105, h - .003), (r - .0125, h - .003), (r - .014, h - .0042),
                (r - .02, h - .0042), (r - .0212, h - .0034), (r - .0228, h - .0034), (r - .024, h - .0042), (0, h - .0042)], n, "steel", seg)
    else:
        turned([(r - .002, 0), (r + .0012, .0018), (r - .0004, .0056), (r - .0006, .0098)], n, "steel", seg)
        turned([(r - .0006, h - .0098), (r - .0002, h - .0056), (r + .0013, h - .0022), (r - .0012, h), (r - .0045, h - .0042), (0, h - .0036)], n, "steel", seg)


with S.part(longest=FINE):
    tin(node("tin"), 44, True)
    tin(node("tin_shelf"), 18, False)


# ── a printed carton: panels a little swollen, the top closed by a dust flap under a tucked flap ──
def packet(n, rich):
    w, h, d = .13, .2, .065
    nx, ny, nz = (4, 5, 2) if rich else (2, 2, 1)
    bm, lay, ax, _ = solid(w, h, d, nx, ny, nz)
    for f, a in ax.items():
        for lp in f.loops:
            x, y, z = lp.vert.co
            s = 1 if a % 2 == 0 else -1
            lp[lay].uv = ((x * s / w + .5) * .6667, y / h + .5) if a >= 4 else (.6667 + (.5 - z * s / d) * .3333, y / h + .5) if a < 2 else (.7 + (x / w + .5) * .05, .945 + (z / d + .5) * .03)
    for v in bm.verts:
        x, y, z = v.co.x / w * 2, v.co.y / h * 2, v.co.z / d * 2
        k = (1 - x * x) * (1 - y * y)
        if abs(z) > .99:
            v.co.z += math.copysign(.0022 * k, z)
        k = (1 - z * z) * (1 - y * y)
        if abs(x) > .99:
            v.co.x += math.copysign(.0012 * k, x)
        v.co.y += h / 2
    put(bm, n, "boxprint", .0016 if rich else .0013, 3 if rich else 1)
    if rich:
        for y, d2, z in ((h + .0004, .052, -.0055), ):
            bm, lay, ax, _ = solid(w - .004, .0011, d2, 4, 1, 2)
            for f in bm.faces:
                for lp in f.loops:
                    lp[lay].uv = (.7 + (lp.vert.co.x / w + .5) * .05, .945 + (lp.vert.co.z / d + .5) * .03)
            for v in bm.verts:
                v.co.y += y + .0014 * max(0, (v.co.z / d2 + .5)) * (1 - .5 * abs(v.co.x / w * 2)) + .0002
                v.co.z += z
            put(bm, n, "boxprint", .0004, 1)


with S.part(longest=FINE):
    packet(node("packet"), True)
    packet(node("packet_shelf"), False)

# ── the sweet jar: thick glass (an outer and an inner skin that meet in the rim), a heavy foot, a ground lid with a ball ──
with S.part(longest=FINE):
    n = node("jar")
    turned([(0, .006), (.045, .005), (.062, .001), (.072, 0), (.08, .004), (.0855, .014), (.087, .03), (.087, .148), (.0845, .162), (.078, .175), (.069, .184), (.0655, .19), (.0655, .197), (.069, .2005), (.0705, .2045), (.069, .208), (.0645, .2095), (.0605, .208), (.0595, .203)], n, "glass_jar", 40)
    turned([(0, .0165), (.05, .0155), (.07, .017), (.0775, .023), (.0805, .034), (.0805, .147), (.0785, .158), (.0725, .169), (.063, .1775), (.0595, .185), (.0595, .203)][::-1], n, "glass_in", 36)
    n = node("jar_lid")
    turned([(.0585, .197), (.0592, .2095)], n, "glass_ground", 48)
    turned([(0, .1985), (.03, .1985), (.0565, .1965), (.0585, .197), (.0592, .2095), (.0705, .211), (.0735, .2145), (.0725, .2185), (.066, .222), (.045, .2275), (.024, .2315), (.0135, .235), (.0115, .239), (.0145, .244), (.0205, .2505), (.0225, .258), (.0205, .2655), (.014, .2715), (.006, .2738), (0, .274)], n, "glass_jar", 36)
    # sweets: a wrapped one (a barrel between two twisted, pleated ends) and a boiled one
    n = node("candy")
    prof = [(.0088, -.0235), (.0022, -.0135), (.0088, -.0095), (.0112, -.0025), (.0112, .0025), (.0088, .0095), (.0022, .0135), (.0088, .0235)]
    turned(prof, n, "candy", 9, rot=[("Z", 90)], bend=lambda p: Vector((p.x * (1 + (.35 if abs(p.y) > .015 else 0) * math.sin(5 * math.atan2(p.x, p.z))), p.y, p.z * (.45 if abs(p.y) > .017 else 1))))
    n = node("sweet")
    turned([(0, -.012), (.008, -.0095), (.0118, -.003), (.0118, .003), (.008, .0095), (0, .012)], n, "candy", 9)

    # milk bottle: an embossed band, a bead under the lip; milk with its cream line; a waxed card cap with its pull tab
    n = node("bottle")
    turned([(0, .007), (.024, .006), (.031, 0), (.0375, .0015), (.0405, .007), (.0405, .05), (.0415, .052), (.0415, .056), (.0405, .058), (.0405, .128), (.039, .148), (.0335, .172), (.025, .192), (.0205, .207), (.0195, .218), (.0215, .222), (.0228, .227), (.0228, .234), (.021, .2385), (.0185, .2395), (.0172, .2365)], n, "glass_jar", 36)
    turned([(0, .0095), (.03, .0095), (.0365, .0115), (.0372, .02), (.0372, .128), (.0358, .146), (.033, .158)], n, "milk", 32)
    turned([(.033, .158), (.0305, .1705), (.0222, .1905), (.0177, .206), (.0165, .214), (0, .2135)], n, "cream", 32)
    turned([(.0172, .2318), (.0178, .2325), (.0178, .2348), (.0168, .2352), (0, .2352)], n, "cardcap", 28)
    S.box(.009, .0008, .012, (0, .2362, .006), n, "paper", .0003, rot=[("X", -14)])


# ── flour sacks: cloth ──
def sack(n, seed, height=.265, w=.5, h=.265, d=.33, stiff=30, press=20, vol=1.02, grav=.5, bend=.02, slack=-.04):
    nx, ny, nz = 30, 12, 20
    bm, lay, ax, vs = solid(w, h, d, nx, ny, nz)
    K = 1 / .96   # one unit of u = .96 m, of v = .48 m (print 2048 x 1024)
    for f, a in ax.items():
        s = 1 if a % 2 == 0 else -1
        for lp in f.loops:
            x, y, z = lp.vert.co
            lp[lay].uv = (((x * s + w / 2) * K, (y + h / 2) * 2 * K) if a >= 4 else (.59 + (d / 2 - z * s) * K, (y + h / 2) * 2 * K) if a < 2 else ((x + w / 2) * K, .575 + (z / d + .5) * .42))
    g = np.random.default_rng(seed)
    hem = []
    for (i, j, k), v in vs.items():
        x, y, z = v.co.x / w * 2, v.co.y / h * 2, v.co.z / d * 2
        # rounded corners to start from; the +x end is drawn into its sewn seam
        c = Vector((abs(x), abs(y), abs(z)))
        e = (c.x ** 7 + c.y ** 7 + c.z ** 7) ** (1 / 7)
        q = Vector((x / e, y / e, z / e))
        v.co = Vector((q.x * w / 2, q.y * h / 2 * 1.06, q.z * d / 2))
        if i == nx:
            v.co.x += .05 * (1 - abs(y)) ** .8 - .01
            v.co.y *= .92
            if j == ny // 2:
                hem.append(v)
        v.co += Vector(g.normal(0, .0012, 3))
    bm.verts.index_update()
    hem = [v.index for v in sorted(hem, key=lambda v: v.co.z)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("sack")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("sack", me)
    sc = bpy.context.scene
    sc.collection.objects.link(ob)
    sc.gravity = (0, -9.81 * grav, 0)
    sc.frame_set(1)
    vg = ob.vertex_groups.new(name="hem")
    vg.add(hem, 1, "REPLACE")
    cm = ob.modifiers.new("c", "CLOTH")
    c = cm.settings
    c.quality, c.mass, c.air_damping = 7, .12, 6
    c.tension_stiffness = c.compression_stiffness = stiff
    c.shear_stiffness, c.bending_stiffness = stiff / 3, bend
    c.tension_damping = c.compression_damping = c.shear_damping = 10
    c.vertex_group_shrink, c.shrink_min, c.shrink_max = "hem", slack, .02
    c.use_pressure, c.uniform_pressure_force = True, press
    c.use_pressure_volume, c.target_volume = True, w * h * d * vol   # as much flour as fits: it does not vanish under the load
    cm.collision_settings.use_collision, cm.collision_settings.distance_min = True, .004
    cm.point_cache.frame_start, cm.point_cache.frame_end = 1, 46
    plates = []
    for y0, y1 in ((-h / 2 - .02, -h / 2 - .02), (h / 2 + .06, height - h / 2 - .02 + .004)):   # the floor, and the load that settles on it
        bpy.ops.mesh.primitive_plane_add(size=2, rotation=(PI / 2 if y0 < 0 else -PI / 2, 0, 0))
        p = bpy.context.object
        p.rotation_euler = (-PI / 2 if y0 < 0 else PI / 2, 0, 0)
        p.location = (0, y0, 0)
        p.keyframe_insert("location", frame=8)
        p.location = (0, y1, 0)
        p.keyframe_insert("location", frame=34)
        m = p.modifiers.new("k", "COLLISION")
        p.collision.thickness_outer, p.collision.cloth_friction = .004, 20
        plates.append(p)
    for f in range(1, 42):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    for q in (ob, *plates):
        bpy.data.objects.remove(q)
    co = np.empty(len(out.vertices) * 3)
    out.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    # the folds of the simulation without its jags, then fine creases that run in from the edges and the seam
    ed = np.array([e.vertices[:] for e in out.edges])
    for _ in range(5):
        a, c = np.zeros_like(co), np.zeros(len(co))
        for i, j in ((0, 1), (1, 0)):
            np.add.at(a, ed[:, i], co[ed[:, j]])
            np.add.at(c, ed[:, i], 1)
        co = co * .45 + a / c[:, None] * .55
    out.vertices.foreach_set("co", co.ravel())
    out.update()
    hi, lo = co.max(0), co.min(0)
    for i, v in enumerate(out.vertices):
        q = (co[i] - lo) / (hi - lo) * 2 - 1
        ends, rim = max(0, abs(q[0]) - .55) / .45, max(0, abs(q[1]) - .3) / .7 * (abs(q[2]) > .6)
        f1 = 1 - abs(noise.noise(Vector((co[i][0] * 7, co[i][1] * 26, co[i][2] * 26 + seed * 9)))) * 2.4
        f2 = 1 - abs(noise.noise(Vector((co[i][0] * 24 + seed * 5, co[i][1] * 9, co[i][2] * 5)))) * 2.4
        co[i] += np.array(v.normal) * (.0075 * ends * f1 + .005 * rim * f2 + .0025 * noise.noise(Vector(co[i] * 11)))
    mid = (co.min(0) + co.max(0)) / 2
    co -= [mid[0], co[:, 1].min(), mid[2]]
    out.vertices.foreach_set("co", co.ravel())
    out.update()
    print("PACK sack", seed, "size", np.round(co.max(0) - co.min(0), 3))
    o = S._add(out, n, "sackprint", uv="uv")
    m = o.modifiers.new("d", "DECIMATE")
    m.ratio = .7
    # the hem: a doubled strip that stands off the seam, sewn through with string
    L = [Vector(co[i]) for i in hem][1:-1]
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    N = len(L)
    rows = []
    for i, p in enumerate(L):
        t = .0035
        s = 1 - .5 * (abs(i / (N - 1) - .5) * 2) ** 6
        dy = .004 * math.sin(i * 1.3 + seed)
        rows.append([bm.verts.new(p + Vector(q)) for q in ((-.004, t, 0), (.013 * s, t * .8 + dy, 0), (.019 * s, dy, 0), (.013 * s, -t * .8 + dy, 0), (-.004, -t, 0))])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(4):
            f = bm.faces.new([a[j], b[j], b[j + 1], a[j + 1]])
            for lp, q in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[lay].uv = (.6 + q[0] / N * .39, .96 + q[1] * .008)
    put(bm, n, "sackprint")
    for i in range(1, N - 1):
        p, q = L[i] + Vector((.0075, .0042 + .004 * math.sin(i * 1.3 + seed), -.0055)), L[i] + Vector((.0075, .0042 + .004 * math.sin(i * 1.3 + seed), .0055))
        S.tube([p, (p + q) / 2 + Vector((0, .0016, 0)), q], .0012, n, "string", 4, res=1)


with S.part(longest=FINE):
    sack(node("sack1"), 1)
    sack(node("sack2"), 5, height=.25, vol=1.06, slack=-.08, grav=1)

# ── pallet, crates, carton ──
with S.part(longest=.2):
    n = node("pallet")
    for i, z in enumerate((-.334, -.167, 0, .167, .334)):
        plank(1.2 + R.uniform(-.008, .008), .021, .128 + R.uniform(-.006, .006), (R.uniform(-.004, .004), .1195, z), n, bevel=.0035, rough=.0014, cuts=3, rot=[("Y", R.uniform(-.4, .4))])
        for x in (-.55, 0, .55):
            for q in (-.022, .022):
                nail((x + q, .1305, z + R.uniform(-.02, .02)), n, "Y", .0042)
    for x in (-.55, 0, .55):
        plank(.098, .019, .79, (x, .0095, 0), n, bevel=.003, rough=.0012, cuts=2)
        plank(.098, .019, .79, (x, .1, 0), n, bevel=.003, rough=.0012, cuts=2)
        for z in (-.345, 0, .345):
            plank(.1, .071, .1, (x, .0545, z), n, bevel=.004, rough=.0015, cuts=1)
    for name, h, rows in (("crate3", .3, 3), ("crate4", .42, 4)):
        n = node(name)
        w, d = .5, .36
        for z in (-.12, 0, .12):
            plank(w - .028, .01, .112, (0, .009, z), n, bevel=.002, seg=1, cuts=1)
        for sx in (-1, 1):
            for sz in (-1, 1):
                plank(.03, h - .012, .03, (sx * (w / 2 - .0275), h / 2 + .001, sz * (d / 2 - .0275)), n, bevel=.0025, seg=1, cuts=1)
        sh = (h - .004 - .014 * (rows - 1)) / rows
        for i in range(rows):
            y = .003 + sh / 2 + i * (sh + .014)
            for s in (-1, 1):
                plank(w + R.uniform(-.003, .003), sh + R.uniform(-.005, .005), .0115, (0, y, s * (d / 2 - .0062)), n, bevel=.0026, rough=.0011, rot=[("Z", R.uniform(-.5, .5))])
                plank(.0115, sh + R.uniform(-.005, .005), d - .025, (s * (w / 2 - .0062), y, 0), n, bevel=.0026, rough=.0011, rot=[("X", R.uniform(-.6, .6))])
                for x in (-1, 1):
                    for q in (-.2, .22):
                        nail((x * (w / 2 - .026 + R.uniform(-.004, .004)), y + q * sh, s * d / 2), n, "Z" if s > 0 else "-Z")

n = node("carton")
w, h, d = .36, .258, .28


def card(sx, sy, sz, at, cuts, bulge, rot=None, bevel=.0014, seg=2):
    bm, lay, ax, _ = solid(sx, sy, sz, *cuts)
    for f, a in ax.items():
        for lp in f.loops:
            x, y, z = lp.vert.co
            lp[lay].uv = (z, y) if a < 2 else (x, z) if a < 4 else (x, y)
    for v in bm.verts:
        q = [v.co.x / sx * 2, v.co.y / sy * 2, v.co.z / sz * 2]
        for i in range(3):
            if abs(q[i]) > .99:
                v.co[i] += math.copysign(bulge[i] * (1 - q[(i + 1) % 3] ** 2) * (1 - q[(i + 2) % 3] ** 2), q[i])
    m = Matrix.Translation(Vector(at))
    for q, deg in rot or []:
        m = m @ Matrix.Rotation(math.radians(deg), 4, q)
    bm.transform(m)
    put(bm, n, "kraft", bevel, seg)


with S.part(longest=FINE):
    card(w, h, d, (0, h / 2, 0), (6, 5, 5), (.0025, 0, .0028), bevel=.003, seg=3)
    card(w - .003, .003, d / 2 - .0035, (0, h + .0016, -d / 4 - .0005), (6, 1, 3), (0, .001, 0), rot=[("X", -.5)])
    card(w - .003, .003, d / 2 - .0035, (0, h + .0021, d / 4 + .0005), (6, 1, 3), (0, .0014, 0), rot=[("X", .9)])
    for s in (-1, 1):   # the gummed paper strip over the joint, turned down over both ends
        S.box(.0009, .062, .052, (s * (w / 2 + .0008), h - .0285, 0), n, "paper", .0003)
    S.box(w + .002, .0009, .052, (0, h + .0046, 0), n, "paper", .0003)

# ── the sheet-metal can: swaged rings, a seamed foot, a soldered shoulder, a steel cone with a milled screw cap, a wire bail lying behind ──
with S.part(longest=FINE):
    n = node("can")
    r = .1
    turned([(0, .006), (.092, .006), (.094, .001), (.0985, 0), (.1025, .002), (.1032, .0055), (.1015, .009), (r, .0105), (r, .03), (.1022, .033), (.1034, .037), (.1022, .041), (r, .044), (r, .205), (.1022, .208), (.1034, .212), (.1022, .216), (r, .219), (r, .236), (.1015, .2385), (.1032, .242), (.1025, .2455), (.099, .2475), (.094, .249), (.076, .267), (.0585, .2835)], n, "canpaint", 48)
    turned([(.0585, .2835), (.0598, .286), (.0598, .2905), (.057, .2925), (.05, .299), (.0445, .305), (.0432, .309), (.0432, .3135), (.0405, .3155), (.0405, .318)], n, "steel", 40)
    turned([(r + .0006, .1), (r + .0006, .182)], n, "canprint", 48)
    for s in (-1, 1):
        S.lathe([(0, 0), (.011, 0), (.0115, .002), (.008, .0045), (.005, .009), (0, .0095)], (s * .0995, .226, 0), n, "steel", "X", 14, rot=[("Y", 180)] if s < 0 else None)
    S.tube([(-.106, .226, 0), (-.11, .222, -.03), (-.095, .2, -.075), (-.05, .182, -.107), (0, .176, -.116), (.05, .182, -.107), (.095, .2, -.075), (.11, .222, -.03), (.106, .226, 0)], .0024, n, "steel", 8, res=3)
    S.tube([(-.034, .1795, -.111), (0, .176, -.116), (.034, .1795, -.111)], .0068, n, "oak_dark", 10, res=3)
    n = node("can_cap")
    prof = [(.036, .317), (.0415, .3175), (.0425, .32), (.0425, .335), (.041, .3375), (.033, .3395), (.0215, .342), (.0145, .3445), (.0125, .348), (.0135, .354), (.0155, .3575), (.0145, .361), (.008, .3625), (0, .363)]
    turned(prof, n, "steel", 48, bend=lambda p: Vector((p.x, p.y, p.z)) * 1 if not (.3185 < p.y < .336) else Vector((p.x * (1 + .022 * math.cos(24 * math.atan2(p.x, p.z))), p.y, p.z * (1 + .022 * math.cos(24 * math.atan2(p.x, p.z))))))

# ── plants ──
with S.part(longest=FINE):
    n = node("pot")
    turned([(0, .012), (.09, .012), (.105, .02), (.112, .022), (.1145, .019), (.108, .008), (.092, 0), (0, 0)][::-1], n, "clay", 28)
    turned([(0, .013), (.072, .013), (.0755, .017), (.0975, .138), (.099, .141), (.1085, .1425), (.111, .146), (.114, .176), (.1125, .1805), (.108, .1825), (.1035, .1815), (.1015, .177), (.099, .158)], n, "clay", 40, wobble=.02)
    turned([(.1, .16), (.06, .1665), (0, .169)], n, "soil", 20, wobble=.05)

    def trail(bm, lay):
        g = random.Random(4)
        for i in range(80):   # the crown
            a, q = g.random() * 2 * PI, g.random() ** .6
            b = Vector((math.sin(a) * .1 * q, .175 + .11 * (1 - q) * g.random() + .03 * g.random(), math.cos(a) * .1 * q))
            el = .95 - 1.15 * q + g.uniform(-.25, .25)
            al = Vector((math.sin(a) * math.cos(el), math.sin(el), math.cos(a) * math.cos(el)))
            ln = g.uniform(.05, .085)
            blade(bm, lay, b, al, al.cross(Vector((0, 1, 0))) + Vector((0, g.uniform(-.4, .4), 0)), ln, ln * .82, g.uniform(.3, .75), .3)

    stems = []

    def vines(bm, lay):
        g = random.Random(9)
        for i in range(11):
            a = -1.75 + i * .35 + g.uniform(-.12, .12)
            o = Vector((math.sin(a), 0, math.cos(a)))
            ln = g.uniform(.2, .62) if i % 2 else g.uniform(.34, .7)
            ph = g.random() * 6
            pts = [o * .07 + Vector((0, .19, 0)), o * .112 + Vector((0, .202, 0)), o * .138 + Vector((0, .17, 0))]
            m = 7
            for k in range(1, m + 1):
                t = k / m
                pts.append(o * (.142 + .02 * math.sin(t * 5 + ph)) + Vector((.022 * math.sin(t * 6 + ph), .17 - ln * t, .018 * math.cos(t * 5 + ph))))
            stems.append(pts)
            cnt = int(ln / .026)
            for k in range(cnt):
                t = (k + .5) / cnt * (len(pts) - 1.01)
                p = pts[int(t)].lerp(pts[int(t) + 1], t % 1)
                s = 1 if k % 2 else -1
                sd = Vector((o.z, 0, -o.x)) * s
                sz = g.uniform(.05, .072) * (1.05 - .5 * k / cnt)
                al = sd * g.uniform(.5, 1) + o * g.uniform(.35, .9) + Vector((0, g.uniform(-.9, -.2), 0))
                blade(bm, lay, p, al, al.cross(Vector((0, 1, 0))) + Vector((0, g.uniform(-.3, .3), 0)), sz, sz * .84, g.uniform(.25, .7), .28)

    n = node("trail")
    leaves(n, trail)
    leaves(n, vines)
    for p in stems:
        S.tube(p, .0019, n, "stem", 4, res=1)

    def bush(bm, lay):
        g = random.Random(12)
        for i in range(350):
            a, e = g.random() * 2 * PI, math.asin(max(-.55, 1 - 1.62 * g.random()))
            o = Vector((math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)))
            lump = 1 + .17 * noise.noise(o * 2.3) + .1 * noise.noise(o * 5)
            r = .245 * lump * g.uniform(.82, 1.02)
            b = Vector((o.x * r, .245 + o.y * r * .95, o.z * r))
            al = o + Vector((g.uniform(-.8, .8), g.uniform(-.2, .9), g.uniform(-.8, .8)))
            ln = g.uniform(.042, .068)
            blade(bm, lay, b, al, al.cross(Vector((g.uniform(-.5, .5), 1, g.uniform(-.5, .5)))), ln, ln * .55, g.uniform(.1, .5), .3, nv=3)

    n = node("bush")   # half its leaves: the module sets the same ones once more, turned
    leaves(n, bush)
    turned([(0, .02), (.1, .03), (.17, .1), (.195, .22), (.18, .33), (.11, .42), (0, .45)], n, "leafdark", 18, wobble=.5)

    def herbs(bm, lay):
        g = random.Random(21)
        for c in range(8):
            cx, cz = (c % 4 - 1.5) * .1 + g.uniform(-.012, .012), (c // 4 - .5) * .13 + g.uniform(-.015, .015)
            top = g.uniform(.1, .15)
            for k in range(22):
                t = (k + 1) / 22
                a = k * 2.4 + c
                el = .15 + 1.0 * t + g.uniform(-.2, .2)
                al = Vector((math.sin(a) * math.cos(el), math.sin(el), math.cos(a) * math.cos(el)))
                q = .045 * (1 - .6 * t)
                ln = g.uniform(.055, .08) * (1 - .3 * t)
                blade(bm, lay, Vector((cx + math.sin(a) * q * .5, .195 + top * t, cz + math.cos(a) * q * .5)), al, al.cross(Vector((0, 1, 0))), ln, ln * .62, g.uniform(.4, .9), .35, wave=.05)

    n = node("herbs")
    leaves(n, herbs)
    bm, lay, ax, vs = solid(.444, .03, .304, 12, 1, 8)
    for f in bm.faces:
        for lp in f.loops:
            lp[lay].uv = (lp.vert.co.x, lp.vert.co.z)
    for (i, j, k), v in vs.items():
        v.co.y += .18 + (.014 * noise.noise(Vector((i * .9, k * .9, 2))) if j else 0)
    put(bm, n, "soil")

# ── the folding sidewalk board: one leaf, hung from its top rail (origin = the hinge line), the slate between bevelled stiles ──
with S.part(longest=.25):
    n = node("board")
    for s in (-1, 1):
        plank(.05, .945, .024, (s * .277, -.4725, 0), n, "oak_dark", .004, cuts=3, rough=.0006, seg=2)
        S.box(.05, .062, .0022, (s * .2, -.03, .0125), n, "brass", .0006)
        for x, y in ((-.014, -.018), (.014, -.018), (0, -.044)):
            S.screw((s * .2 + x, y, .0136), .0036, n, "brass", turn=30 * s)
    plank(.505, .062, .024, (0, -.031, 0), n, "oak_dark", .004, rough=.0006, seg=3)
    plank(.505, .062, .024, (0, -.785, 0), n, "oak_dark", .004, rough=.0006, seg=3)
    # a small ovolo inside the frame
    for x, y, a, b in ((0, -.0645, .5, .009), (0, -.7515, .5, .009), (-.2485, -.408, .009, .69), (.2485, -.408, .009, .69)):
        plank(a, b, .017, (x, y, 0), n, "oak_dark", .0035, rough=.0002, seg=3)
    S.box(.504, .7, .006, (0, -.408, -.004), n, "slate", .0005)
    n = node("board_face")
    bm, lay, ax, _ = solid(.488, .678, .001, 4, 5, 1)
    for f in bm.faces:
        for lp in f.loops:
            lp[lay].uv = (lp.vert.co.x / .488 + .5, lp.vert.co.y / .678 + .5)
    for v in bm.verts:
        v.co += Vector((0, -.408, .0006))
    put(bm, n, "chalk")

# ── shelf bracket: cast, a flange on the wall, an arm, a ribbed scroll between them ──
with S.part(longest=.06):
    n = node("bracket")
    S.plate([(-.019, 0), (.019, 0), (.019, -.225), (.011, -.243), (0, -.249), (-.011, -.243), (-.019, -.225)], [], .007, (0, 0, 0), n, "cast_iron", .0025)
    S.plate([(-.019, 0), (.019, 0), (.019, .25), (.011, .272), (0, .279), (-.011, .272), (-.019, .25)], [], .007, (0, 0, 0), n, "cast_iron", .0025, rot=[("X", 90)])
    arc = [(.014 + .232 * math.sin(t), -.226 + .213 * (1 - math.cos(t))) for t in np.linspace(0, PI / 2, 9)]
    S.tube([(0, y, z) for z, y in arc], [.0085, *[.0072] * 7, .0085], n, "cast_iron", 12, res=1)
    S.tube([(0, y, z) for y, z in ((-.012, .13), (-.05, .115), (-.078, .078), (-.066, .044), (-.036, .042), (-.026, .066), (-.042, .081), (-.056, .07))], [.0066, .0064, .006, .0058, .0056, .0052, .005, .0062], n, "cast_iron", 10, res=3)
    S.lathe([(0, -.006), (.009, -.0045), (.0115, 0), (.009, .0045), (0, .006)], (0, -.052, .067), n, "cast_iron", "X", 16)
    S.tube([(0, -.012, .012), (0, -.045, .03), (0, -.078, .06)], .0056, n, "cast_iron", 10, res=3)
    for y in (-.05, -.2):
        S.screw((0, y, .007), .0058, n, "steel", turn=40 - y * 200)

# ── broom: a turned handle, broom corn wired and sewn flat ──
with S.part(longest=FINE):
    n = node("broom")
    turned([(0, .3), (.0125, .301), (.0128, .4), (.0138, .8), (.0132, 1.2), (.0128, 1.37), (.0142, 1.39), (.0135, 1.412), (.009, 1.424), (0, 1.427)], n, "oak", 14)
    fan = lambda y: (.02 + .135 * max(0, 1 - (y / .3)) ** .62, .02 + .012 * max(0, 1 - y / .3))
    turned([(0, .02)] + [(1, y) for y in (.018, .05, .09, .13, .17, .21, .245, .27, .29, .31, .325)] + [(0, .33)], n, "straw", 72,
           bend=lambda p: Vector((p.x * fan(p.y)[0] * (1 + .035 * math.sin(math.atan2(p.x, p.z) * 36)), p.y + (.012 * math.sin(p.x * 57) if p.y < .03 else 0), p.z * fan(p.y)[1] * (1 + .1 * math.sin(math.atan2(p.x, p.z) * 36)))) if p.x or p.z else p)
    g = random.Random(3)
    for i in range(40):   # loose tips
        x, z = g.uniform(-1, 1), g.uniform(-1, 1)
        S.tube([(x * .125, .06, z * .024), (x * .15, .004 + abs(g.gauss(0, .012)), z * .03)], [.0016, .0009], n, "straw", 4, res=1)
    for y in (.13, .165, .2):
        a, b = fan(y)
        S.tube([(a * 1.03 * math.sin(t), y + .002 * math.sin(t * 9), b * 1.12 * math.cos(t)) for t in np.linspace(0, 2 * PI, 21)[:-1]], .0022, n, "twine", 6, closed=True, res=1)
    for k in range(7):
        S.tube([(.0225 * math.sin(t), .292 + k * .0052, .0225 * math.cos(t)) for t in np.linspace(0, 2 * PI, 13)[:-1]], .0025, n, "iron", 6, closed=True, res=1)

    # ── basket: willow rods round upright stakes, a plaited rim, a bound handle ──
    n = node("basket")
    ST = 20
    rad = lambda y: .142 + .05 * (y / .17) ** .8
    for k in range(11):
        y = .009 + k * .015
        S.tube([((rad(y) + .0042 * (1 if (i + k) % 2 else -1)) * math.sin(2 * PI * i / ST), y + R.uniform(-.0008, .0008), (rad(y) + .0042 * (1 if (i + k) % 2 else -1)) * math.cos(2 * PI * i / ST)) for i in range(ST)], .0078, n, "wicker", 6, closed=True, res=1)
    for i in range(ST):
        a = 2 * PI * i / ST
        S.tube([(rad(y) * math.sin(a), y, rad(y) * math.cos(a)) for y in (.004, .09, .178)], .0034, n, "wicker", 4, res=1)
    for ph in (0, PI):
        S.tube([((rad(.18) + .006 * math.cos(i * 1.6 + ph)) * math.sin(2 * PI * i / 36), .181 + .0065 * math.sin(i * 1.6 + ph), (rad(.18) + .006 * math.cos(i * 1.6 + ph)) * math.cos(2 * PI * i / 36)) for i in range(36)], .0062, n, "wicker", 6, closed=True, res=1)
    H = [(-.187, .1), (-.195, .19), (-.178, .28), (-.11, .352), (0, .378), (.11, .352), (.178, .28), (.195, .19), (.187, .1)]
    for ph in (0, 2.1, 4.2):
        pts = []
        for i in range(33):
            t = i / 32 * 8
            j = min(7, int(t))
            x, y = np.array(H[j]) * (1 - t + j) + np.array(H[j + 1]) * (t - j)
            pts.append((x + .0048 * math.cos(i * 1.1 + ph), y + .0048 * math.cos(i * 1.1 + ph) * .3, .0048 * math.sin(i * 1.1 + ph)))
        S.tube(pts, .0056, n, "wicker", 6, res=1)
    turned([(0, .008), (.142, .008), (.142, .013), (0, .013)], n, "wicker", 24)

    # ── fruit: stalk end up; u round, v from the bottom to the top ──
    def ball(prof, n, mat, seg=16, **k):
        turned(prof, node(n), mat, seg, **k)

    def lobes(cnt, a, y0=None):
        return lambda p: Vector((p.x * (1 + a * math.cos(cnt * math.atan2(p.x, p.z)) * (1 if y0 is None else min(1, abs(p.y - y0) * 28))), p.y, p.z * (1 + a * math.cos(cnt * math.atan2(p.x, p.z)) * (1 if y0 is None else min(1, abs(p.y - y0) * 28)))))

    def finer(prof):
        """the same profile with two more rings between each pair (Catmull-Rom): for a fruit seen on its own"""
        q = []
        for i in range(len(prof) - 1):
            p0, p1, p2, p3 = (np.array(prof[max(0, min(len(prof) - 1, j))], float) for j in (i - 1, i, i + 1, i + 2))
            for t in (0, 1 / 3, 2 / 3):
                x, y = .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
                q.append((max(x, .0004) if i + t > 0 else x, y))
        return [prof[0], *q[1:], prof[-1]]
    # fr_ = in heaps, one_ = the same fruit on its own, finer
    for pre, k, sm in (("fr_", 1, list), ("one_", 2, finer)):
        ball(sm([(0, .005), (.009, .001), (.018, .0015), (.029, .012), (.0365, .028), (.0385, .042), (.036, .055), (.029, .064), (.018, .0675), (.008, .063), (0, .056)]), pre + "apple", "fr_apple", 16 * k, bend=lobes(5, .035, .038))
        S.tube([(0, .055, 0), (.001, .068, .001), (.005, .079, .003)], [.0011, .0011, .0017], pre + "apple", "stem", 6, res=2)
        ball(sm([(0, .0015), (.012, 0), (.026, .009), (.0355, .024), (.038, .038), (.0355, .053), (.026, .0665), (.012, .0735), (0, .0735)]), pre + "orange", "fr_orange", 16 * k)
        S.lathe([(0, 0), (.003, .0002), (.0028, .0014), (0, .0018)], (0, .0732, 0), pre + "orange", "stem", "Y", 6)
        turned(sm([(0, -.046), (.0045, -.0445), (.0075, -.039), (.018, -.032), (.0275, -.018), (.0305, 0), (.0275, .018), (.018, .032), (.009, .038), (.006, .043), (0, .0445)]), node(pre + "lemon"), "fr_lemon", 16 * k, at=(0, .03, 0), rot=[("Z", 86)])
        ball(sm([(0, .012), (.012, .003), (.022, .002), (.032, .012), (.037, .032), (.0395, .056), (.038, .074), (.03, .084), (.016, .083), (.007, .075), (0, .074)]), pre + "pepper", "fr_pepper", 24 * k, bend=lobes(4, .07))
        S.tube([(0, .073, 0), (0, .088, 0), (.004, .102, .003), (.012, .108, .006)], [.0052, .0038, .0036, .0046], pre + "pepper", "stemgreen", 8, res=2)
        turned(sm([(0, -.05), (.014, -.047), (.026, -.036), (.034, -.016), (.0345, .008), (.029, .031), (.016, .046), (0, .05)]), node(pre + "potato"), "fr_potato", 16 * k, at=(0, .033, 0), wobble=.45, rot=[("Z", 88)])
        ball(sm([(0, .003), (.007, .0005), (.016, .003), (.031, .016), (.0375, .032), (.035, .046), (.022, .0565), (.009, .063), (.005, .072), (.0065, .083), (0, .086)]), pre + "onion", "fr_onion", 16 * k, bend=lobes(9, .012))
        ball(sm([(0, .003), (.012, .0005), (.026, .007), (.0355, .024), (.036, .038), (.029, .056), (.0205, .072), (.0165, .085), (.011, .0925), (0, .092)]), pre + "pear", "fr_pear", 16 * k, bend=lambda p: Vector((p.x + .004 * (p.y / .09) ** 2, p.y, p.z)))
        S.tube([(.004, .09, 0), (.005, .101, .001), (.011, .113, .002)], [.0012, .0012, .0019], pre + "pear", "stem", 6, res=2)
        n = node(pre + "cabbage")
        turned(sm([(0, .004), (.03, 0), (.058, .022), (.072, .055), (.072, .09), (.056, .122), (.03, .142), (0, .146)]), n, "fr_cabbage", 20 * k, wobble=.12)
        for i in range(9):   # its outer leaves, each lapped over the next
            a0, lo = i * 2.4, .2 if i < 5 else -.12
            bm = bmesh.new()
            lay = bm.loops.layers.uv.new("UVMap")
            grid = []
            for j in range(6):
                t = j / 5
                row = []
                for k in range(7):
                    s = k / 6 * 2 - 1
                    e, a = -1.2 + (1.75 + lo) * t + .06 * s * s, a0 + s * (.25 + .55 * math.sin(PI * min(1, t * .8 + .15)))
                    r = .0815 + .0022 * i / 9 + (.016 if i > 4 else .004) * t ** 3 + .003 * math.sin(k * 2.2 + j) * t
                    row.append(bm.verts.new((r * math.cos(e) * math.sin(a), .073 + r * .92 * math.sin(e), r * math.cos(e) * math.cos(a))))
                grid.append(row)
            for j in range(5):
                for k in range(6):
                    f = bm.faces.new([grid[j][k], grid[j][k + 1], grid[j + 1][k + 1], grid[j + 1][k]])
                    for lp, (p, q) in zip(f.loops, ((j, k), (j, k + 1), (j + 1, k + 1), (j + 1, k))):
                        lp[lay].uv = (q / 6, p / 5)
            put(bm, n, "leafcabbage", recalc=False)


S.write(OUT / "shop_goods_mesh.js", longest=.09, reach=.05, rays=12)
