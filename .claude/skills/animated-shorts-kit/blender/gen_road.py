"""ROAD family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_road.py -- [--only ids] [--preview DIR]

Reel quality pass (2026-12): toy-car bodies are lofted rounded sections (lower body + greenhouse) with flush glass, black
seals, door seams, real wheel arches, lathed tyres with tread grooves, alloy / cover / steel rims with discs and nuts, lamps
with chrome bezels, bumpers swept round the nose, mirrors, wipers, plates. Front +X, right side (doors of the bus and the
van) on -Y (the side the kit's 3/4 camera sees).
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import lib  # noqa: E402

M = lib.mat
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
TAU = 2 * math.pi


def text(s, loc, rot, size, m, ext=0.01):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = s, size, ext, "CENTER", "CENTER"
    t.data.resolution_u = 3   # small lettering: coarse curves keep plates / signs cheap
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(m)
    return t


def glassm(color, alpha, rough=0.06, metal=0.2):
    """see-through glass: Principled alpha < 1 exports as glTF alphaMode BLEND (doubleSided), which the kit keeps
    (transparent, no depth write), so the cabin shows through. Cached in lib.MATS under its own key."""
    key = ("glass", color, alpha, rough, metal)
    if key in lib.MATS:
        return lib.MATS[key]
    m = bpy.data.materials.new(f"glass_{color.lstrip('#')}_{int(alpha * 100)}")
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = lib.hexrgb(color)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Alpha"].default_value = alpha
    m.surface_render_method = "BLENDED"
    lib.MATS[key] = m
    return m


def mats(body):
    """shared palette; reel look = glossy paint vs matte rubber vs chrome vs tinted see-through glass vs emissive lamps"""
    return dict(
        body=M(body, 0.3, 0.12),
        glass=glassm("#22303b", 0.5),                 # tinted, see-through: the cabin shows behind it
        refl=glassm("#b4c6d4", 0.62, 0.05, 0.25),     # sky-reflection band along the top of each pane
        gop=M("#41586b", 0.06, 0.3),                  # opaque glass (panes stuck on a closed panel)
        cabin=M("#2d2f33", 0.84),                     # dash, floor, parcel shelf
        seat=M("#8d8983", 0.86),                      # seat fabric (light enough to read through the tint)
        seat2=M("#5d5a56", 0.88),                     # seat side bolsters / headrest posts
        chrome=M("#dcdfe4", 0.16, 1.0),
        trim=M("#2a2c30", 0.64),            # matte black plastic
        seal=M("#121315", 0.5),             # window rubber / black-out pillars (glossy black)
        seam=M("#0b0c0d", 0.8),
        rubber=M("#1c1d20", 0.88),
        under=M("#151618", 0.85),
        alloy=M("#c4c8cd", 0.26, 0.85),
        disc=M("#7d8187", 0.42, 0.9),
        lamp=M("#fff4d6", 0.12, emit="#ffe6a0", strength=2.5),
        tail=M("#8a0a10", 0.12, emit="#ff1a0c", strength=0.45),      # deep red lens, faint glow
        tail2=M("#3c0507", 0.16, emit="#ff1208", strength=0.12),     # darker inner ring / reflector
        amber=M("#e0780e", 0.16, emit="#ff8a10", strength=0.6),
        white=M("#ebebe8", 0.12, emit="#ffffff", strength=0.3),
        plate=M("#f2c41f", 0.42),
        ink=M("#15161a", 0.55),
    )


# ---------------------------------------------------------------- geometry helpers (this family only)
def pchip(pts):
    """smooth monotone curve through [(x, v), ...] (no overshoot): body profiles"""
    pts = sorted(pts)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    n = len(xs)
    if n == 1:
        return lambda x: ys[0]
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = max(k for k in range(n - 1) if xs[k] <= x)
        t = (x - xs[i]) / h[i]
        t2, t3 = t * t, t * t * t
        return ((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1]
                + (t3 - t2) * h[i] * m[i + 1])
    return f


def rsec(hwb, hwt, zb, zt, rb, rt, side_z=(), na=5, crown=0.0, cy=0.0):
    """closed rounded-trapezoid section in the YZ plane: half-width hwb at the bottom, hwt at the top, corner radii rb/rt,
    explicit z levels on the straight side (stripes, window bands get clean edges), crowned top.
    returns (points [(y, z)], edge kinds) - kinds: bot barc side tarc0 tarc tarcN top"""
    H = max(zt - zb, 0.014)
    zt = zb + H
    hwb, hwt = max(hwb, 0.012), max(hwt, 0.012)
    rb = max(0.003, min(rb, hwb * 0.95, H * 0.47))
    rt = max(0.003, min(rt, hwt * 0.95, H * 0.47))
    phi = math.atan2(hwb - hwt, H)
    half = [(t * (hwb - rb), zb, "bot") for t in (0.0, 0.5)]
    cxb, czb = hwb - rb, zb + rb
    for i in range(na):
        a = -math.pi / 2 + (phi + math.pi / 2) * i / na
        half.append((cxb + rb * math.cos(a), czb + rb * math.sin(a), "barc"))
    p0 = (cxb + rb * math.cos(phi), czb + rb * math.sin(phi))
    cxt, czt = hwt - rt, zt - rt
    p1 = (cxt + rt * math.cos(phi), czt + rt * math.sin(phi))
    half.append((p0[0], p0[1], "side"))
    lv = sorted(side_z)
    n = len(lv)
    lo, hi = p0[1], p1[1]
    dd = min(0.002, max(hi - lo, 1e-4) / (n + 1))
    for i, z in enumerate(lv):
        z = min(max(z, lo + dd * (i + 1)), hi - dd * (n - i))
        t = (z - lo) / (hi - lo) if hi - lo > 1e-6 else (i + 1) / (n + 1)
        half.append((p0[0] + (p1[0] - p0[0]) * t, z, "side"))
    for i in range(na):
        a = phi + (math.pi / 2 - phi) * i / na
        half.append((cxt + rt * math.cos(a), czt + rt * math.sin(a), "tarc0" if i == 0 else ("tarcN" if i == na - 1 else "tarc")))
    half += [(hwt - rt, zt, "top"), ((hwt - rt) * 0.5, zt, "top"), (0.0, zt, "top")]
    if crown:
        half = [(y, z + (crown * max(0.0, 1 - (y / hwt) ** 2) if k.startswith(("top", "tarc")) else 0.0), k) for y, z, k in half]
    h = len(half)
    pts = [(y + cy, z) for y, z, _ in half] + [(-y + cy, z) for y, z, _ in reversed(half[1:-1])]
    ek = [half[i][2] for i in range(h - 1)] + [half[i][2] for i in range(h - 2, -1, -1)]
    return pts, ek


def ends(x0, x1, base, sec, r0=0.0, r1=0.0, steps=5):
    """stations [(x, pts, ek)] from x0 (rear) to x1 (front); the ends are rounded with radii r0 / r1 (each end section is
    the profile offset inward by d, so the body closes like a bevelled box). sec(x, d) -> (pts, ek)"""
    out = []
    if r0 > 0:
        for j in range(steps, 0, -1):
            ph = math.pi / 2 * j / steps
            x = x0 + r0 - r0 * math.sin(ph)
            out.append((x, *sec(x, r0 * (1 - math.cos(ph)))))
    lo, hi = x0 + r0, x1 - r1
    xs = sorted({round(x, 5) for x in base if lo < x < hi} | {round(lo, 5), round(hi, 5)})
    out += [(x, *sec(x, 0.0)) for x in xs]
    if r1 > 0:
        for j in range(1, steps + 1):
            ph = math.pi / 2 * j / steps
            x = x1 - r1 + r1 * math.sin(ph)
            out.append((x, *sec(x, r1 * (1 - math.cos(ph)))))
    return out


def xs_merge(x0, x1, step, keys, tol=0.025):
    keys = sorted(k for k in keys if x0 <= k <= x1)
    n = max(1, int(round((x1 - x0) / step)))
    xs = list(keys) + [x0 + (x1 - x0) * i / n for i in range(n + 1) if all(abs(x0 + (x1 - x0) * i / n - k) > tol for k in keys)]
    return sorted(set(round(x, 5) for x in xs))


def loft(b, st, classify, cap=(True, True)):
    """bridge consecutive rings of stations st = [(x, pts, ek)] into Bm b; classify(kind, x0, x1, yc, zc) -> material"""
    rings = [[b.bm.verts.new((x, y, z)) for y, z in pts] for x, pts, _ in st]
    n = len(rings[0])
    for i in range(len(rings) - 1):
        x0, x1, ek = st[i][0], st[i + 1][0], st[i][2]
        for k in range(n):
            q = (rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k])
            yc, zc = sum(v.co.y for v in q) / 4, sum(v.co.z for v in q) / 4
            f = b.bm.faces.new(q)
            f.material_index = b._mi(classify(ek[k], x0, x1, yc, zc))
            f.smooth = True
    for which, ring, x in ((0, rings[0], st[0][0]), (1, rings[-1], st[-1][0])):
        if cap[which]:
            f = b.bm.faces.new(ring)
            f.material_index = b._mi(classify("cap%d" % which, x, x, 0.0, sum(v.co.z for v in ring) / n))
            f.smooth = True


def rr2(w, h, r, n=3):
    """rounded rectangle polygon (u, v) centred at 0, CCW"""
    r = min(r, w / 2 * 0.98, h / 2 * 0.98)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, -h / 2 + r, -math.pi / 2), (w / 2 - r, h / 2 - r, 0.0), (-w / 2 + r, h / 2 - r, math.pi / 2),
                       (-w / 2 + r, -h / 2 + r, math.pi)):
        for i in range(n + 1):
            a = a0 + math.pi / 2 * i / n
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def sweep(b, path, sec, m, up=(0, 0, 1), caps=True, smooth=True, taper=0.0):
    """profile sec [(u, v)] (u = right of travel, v = up) swept along the polyline path: bumpers, rub strips, rails.
    taper > 0: the profile shrinks to 45 % over that length at both ends (moulded bumper ends)"""
    up = Vector(up)
    rings = []
    n = len(path)
    cum = [0.0]
    for p, q in zip(path, path[1:]):
        cum.append(cum[-1] + (Vector(q) - Vector(p)).length)
    for i, p in enumerate(path):
        t = Vector(path[min(i + 1, n - 1)]) - Vector(path[max(i - 1, 0)])
        t.normalize()
        side = t.cross(up).normalized()
        upv = side.cross(t).normalized()
        k = 1.0 if taper <= 0 else min(1.0, 0.45 + 0.55 * min(cum[i], cum[-1] - cum[i]) / taper)
        rings.append([b.bm.verts.new(Vector(p) + side * u * k + upv * v * k) for u, v in sec])
    k = b._mi(m)
    fs = []
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(len(sec)):
            fs.append(b.bm.faces.new((r0[j], r0[(j + 1) % len(sec)], r1[(j + 1) % len(sec)], r1[j])))
    if caps:
        fs += [b.bm.faces.new(rings[0]), b.bm.faces.new(list(reversed(rings[-1])))]
    for f in fs:
        f.material_index = k
        f.smooth = smooth


def bm_obj(b, name, sharp=0.6):
    """Bm -> object, outward normals, edges sharper than `sharp` rad split (crisp seams, no smeared caps)"""
    bm = b.bm
    bmesh.ops.remove_doubles(bm, verts=[], dist=0.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > sharp:
            e.smooth = False
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in b.mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def rod_bm(b, p1, p2, r, m, seg=6, r2=None):
    """thin tube p1 -> p2 into Bm (spokes, wipers, aerials, rack bars)"""
    a, c = Vector(p1), Vector(p2)
    d = c - a
    q = d.to_track_quat("Z", "Y").to_euler()
    b.cone(tuple((a + c) / 2), r, r if r2 is None else r2, d.length, m, seg=seg, rot=tuple(q))


def box_bm(b, loc, size, m, rot=(0, 0, 0)):
    b.cube(loc, size, m, rot)


def end_path(xe, rad, hwl, y_in, side_len, e, n=7):
    """plan path [(x, y)] hugging the rounded end of a lofted body (ends() rounding radius rad), +Y side: from y_in on the
    flat end face, round the corner, side_len along the side. e = +1 nose, -1 tail"""
    xc = xe - e * rad
    pts = []
    yf = hwl(xe) - rad
    if y_in < yf - 0.01:
        pts += [(xe, y_in + (yf - y_in) * k / 3) for k in range(3)]
    for j in range(n + 1):
        ph = math.pi / 2 * (1 - j / n)
        x = xc + e * rad * math.sin(ph)
        pts.append((x, hwl(x) - rad * (1 - math.cos(ph))))
    k = max(1, int(side_len / 0.06))
    for j in range(1, k + 1):
        x = xc - e * side_len * j / k
        pts.append((x, hwl(x)))
    return pts


def hug(b, plan, z, sec, m, s=1, caps=True, taper=0.0):
    """sweep profile sec [(u = inward depth, v = up)] along a plan path at height z on side s (lamps that wrap a corner,
    rub strips): u > 0 always points into the body, whichever way the path runs"""
    pts = [(x, s * y, z) for x, y in plan]
    i = len(pts) // 2
    t = Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])
    side = t.normalized().cross(Vector((0, 0, 1)))
    if side.dot(Vector((-pts[i][0] * 0.05, -pts[i][1], 0))) < 0:
        pts.reverse()
    sweep(b, pts, sec, m, caps=caps, taper=taper)


def lamp_sec(h, proud=0.014, depth=0.05, r=None, n=2):
    """lamp / strip profile: rounded rectangle h tall, standing proud of the surface by `proud`"""
    return [(u + depth / 2 - proud, v) for u, v in rr2(depth, h, r if r is not None else min(h, depth) * 0.42, n=n)]


def hugv(b, plan, zs, secs, m, s=1, caps=True):
    """hug() with a profile and a height per path point (secs[i] all the same vertex count): teardrop / swept-back
    headlamps that grow, shrink or climb along the wing"""
    pts = [Vector((x, s * y, z)) for (x, y), z in zip(plan, zs)]
    i = len(pts) // 2
    t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
    side = t.normalized().cross(Vector((0, 0, 1)))
    if side.dot(Vector((-pts[i].x * 0.05, -pts[i].y, 0))) < 0:
        pts.reverse()
        secs = list(reversed(secs))
    up = Vector((0, 0, 1))
    rings = []
    for k, p in enumerate(pts):
        tg = pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]
        tg.z = 0.0
        tg.normalize()
        sd = tg.cross(up).normalized()
        rings.append([b.bm.verts.new(p + sd * u + up * w) for u, w in secs[k]])
    mi, n = b._mi(m), len(secs[0])
    fs = [b.bm.faces.new((r0[j], r0[(j + 1) % n], r1[(j + 1) % n], r1[j])) for r0, r1 in zip(rings, rings[1:]) for j in range(n)]
    if caps:
        fs += [b.bm.faces.new(rings[0]), b.bm.faces.new(list(reversed(rings[-1])))]
    for f in fs:
        f.material_index = mi
        f.smooth = True


def side_path(x0, x1, hwl, n=4):
    """plan path along the straight body side between x0 and x1"""
    return [(x0 + (x1 - x0) * k / n, hwl(x0 + (x1 - x0) * k / n)) for k in range(n + 1)]


def layered(b, plan, z, h, mats_, s, proud=(0.008, 0.014, 0.02), shrink=(0.0, 0.018, 0.04), depth=0.045, r=0.03, zs=None):
    """a lamp built in layers on the body: bezel (largest, lowest), body of the lamp, lens (smallest, proudest) -
    each layer hugs the same plan path; reads as a real lamp unit with a rim instead of a flat sticker"""
    for m, pr, sh in zip(mats_, proud, shrink):
        if m is None:
            continue
        hh = max(0.012, h - sh)
        pl = trim_path(plan, sh / 2, sh / 2)
        if zs:   # zs(x, y): the lamp climbs along its path
            hugv(b, pl, [zs(x, y) for x, y in pl], [lamp_sec(hh, proud=pr, depth=depth, r=min(r, hh * 0.45), n=1)] * len(pl), m, s=s)
        else:
            hug(b, pl, z, lamp_sec(hh, proud=pr, depth=depth, r=min(r, hh * 0.45), n=1), m, s=s)


def trim_path(plan, d0, d1):
    """cut d0 off the start and d1 off the end of a plan polyline [(x, y)] (inner lamp layers sit inside the bezel)"""
    if d0 <= 0 and d1 <= 0:
        return list(plan)
    cum = [0.0]
    for p, q in zip(plan, plan[1:]):
        cum.append(cum[-1] + math.dist(p, q))
    L = cum[-1]
    a, c = max(0.0, min(d0, L - 2e-3)), min(L, max(L - d1, 0.0))
    c = max(c, a + 2e-3)

    def at(t):
        j = max(k for k in range(len(plan) - 1) if cum[k] <= t) if t > 0 else 0
        j = min(j, len(plan) - 2)
        f = (t - cum[j]) / max(cum[j + 1] - cum[j], 1e-9)
        return (plan[j][0] + (plan[j + 1][0] - plan[j][0]) * f, plan[j][1] + (plan[j + 1][1] - plan[j][1]) * f)
    return [at(a)] + [p for p, t in zip(plan, cum) if a + 1e-4 < t < c - 1e-4] + [at(c)]


def arch_lip(b, xw, zc, R, yf, m, s, w=0.045, proud=0.022, n=18, zmin=0.0):
    """moulded wheel-arch lip: a rounded band swept round the arch (radius R about the axle), standing proud of the side
    (yf(x) = body half-width there); it stops at zmin, where the sill starts to curl under"""
    a0 = math.asin(max(0.0, min(0.9, (zmin - zc) / R)))
    angs = [a0 + (math.pi - 2 * a0) * k / n for k in range(n + 1)]
    pts = [(xw + R * math.cos(a), s * yf(xw + R * math.cos(a)), zc + R * math.sin(a)) for a in angs]
    sec = [(u - w / 2, s * (v + proud - 0.02)) for u, v in rr2(w, 0.04, 0.016, n=2)]
    sweep(b, pts, sec, m, up=(0, 1, 0), caps=True)


# ---------------------------------------------------------------- wheels
def road_wheel(P, b, mt, x, y, r, w, style="alloy", paint=None, white=False, nuts=5):
    """tyre (lathed, rounded shoulders, two tread grooves) + rim by style: alloy (spokes, brake disc, caliper),
    cover (plastic wheel trim with vents), steel (painted dish, holes, chrome cap), vintage (painted disc, chrome cap,
    trim ring). Axle along Y; outer face toward the side of y."""
    s = 1 if y >= 0 else -1
    rot = (-s * math.pi / 2, 0, 0)
    hw, ri, dg = w / 2, r * 0.64, r * 0.035
    prof = [(ri * 0.98, -hw * 0.72), (r * 0.8, -hw), (r * 0.94, -hw * 0.95), (r, -hw * 0.62), (r, -hw * 0.38), (r - dg, -hw * 0.35),
            (r - dg, -hw * 0.18), (r, -hw * 0.15), (r, hw * 0.15), (r - dg, hw * 0.18), (r - dg, hw * 0.35), (r, hw * 0.38),
            (r, hw * 0.62), (r * 0.94, hw * 0.95), (r * 0.8, hw), (ri * 0.98, hw * 0.72), (ri * 0.98, -hw * 0.72)]
    P.append(lib.lathe(prof, (x, y, r), mt["rubber"], seg=32, rot=rot, cap=False))
    if white:   # whitewall band on the outer sidewall
        P.append(lib.lathe([(r * 0.7, hw * 0.93), (r * 0.86, hw * 0.93), (r * 0.86, hw * 1.03), (r * 0.7, hw * 1.0), (r * 0.7, hw * 0.93)],
                           (x, y, r), M("#f1efe8", 0.6), seg=40, rot=rot, cap=False))
    face = lambda k: (x, y + s * hw * k, r)   # a point on the axle, k = fraction of the half width outward
    if style == "alloy":
        rim = mt["alloy"]
        P.append(lib.lathe([(ri, -hw * 0.7), (ri * 1.02, -hw * 0.62), (ri * 0.96, -hw * 0.5), (ri * 0.95, hw * 0.5), (ri * 1.03, hw * 0.6),
                            (ri * 1.05, hw * 0.72), (ri * 0.99, hw * 0.8), (ri * 0.9, hw * 0.74), (ri * 0.89, hw * 0.4)],
                           (x, y, r), rim, seg=40, rot=rot, cap=False))
        P.append(lib.lathe([(ri * 0.3, -0.012), (ri * 0.84, -0.012), (ri * 0.84, 0.012), (ri * 0.3, 0.012), (ri * 0.3, -0.012)],
                           face(-0.05), mt["disc"], seg=32, rot=rot, cap=False))                       # brake disc
        ca = math.radians(140)
        box_bm(b, (x + math.cos(ca) * ri * 0.72, y + s * hw * 0.12, r + math.sin(ca) * ri * 0.72), (0.08, 0.06, 0.13),
               M("#b3261e", 0.38), rot=(0, -ca, 0))                                                    # caliper
        for i in range(5):
            for da in (-0.13, 0.13):
                a = TAU * i / 5 + da + 0.3
                mid = (x + math.cos(a) * ri * 0.58, y + s * hw * 0.55, r + math.sin(a) * ri * 0.58)
                b.cone(mid, ri * 0.075, ri * 0.045, ri * 0.66, rim, seg=5, rot=(0, math.pi / 2 - a, 0))
        P.append(lib.lathe([(ri * 0.34, -0.03), (ri * 0.34, 0.0), (ri * 0.3, 0.025), (ri * 0.16, 0.04), (0, 0.045)], face(0.48), rim,
                           seg=24, rot=rot))
        P.append(lib.lathe([(ri * 0.12, 0.0), (ri * 0.1, 0.02), (0, 0.028)], face(0.48 + 0.045 / hw), mt["chrome"], seg=16, rot=rot))
        for i in range(nuts):
            a = TAU * i / nuts + 0.3 + TAU / 10
            b.cone((x + math.cos(a) * ri * 0.22, y + s * (hw * 0.48 + 0.035), r + math.sin(a) * ri * 0.22), 0.016, 0.013, 0.03,
                   mt["chrome"], seg=6, rot=rot)
    elif style in ("cover", "steel", "vintage"):
        dish = {"cover": M("#c9cdd2", 0.32, 0.55), "steel": M(paint or "#2b2d31", 0.4, 0.3), "vintage": M(paint or "#8e1f22", 0.3, 0.12)}[style]
        P.append(lib.lathe([(ri, -hw * 0.7), (ri * 1.02, -hw * 0.6), (ri * 0.97, -hw * 0.5), (ri * 0.97, hw * 0.55), (ri * 1.04, hw * 0.66),
                            (ri * 1.0, hw * 0.78), (ri * 0.88, hw * 0.8), (ri * 0.78, hw * 0.72), (ri * 0.62, hw * 0.62), (ri * 0.5, hw * 0.66),
                            (ri * 0.36, hw * 0.76), (ri * 0.28, hw * 0.78), (0, hw * 0.78)], (x, y, r), dish, seg=30, rot=rot, cap=False))
        if style == "cover":    # trim ring ridge + 8 dark vents
            P.append(lib.torus(ri * 0.8, 0.012, face(0.8), dish, rot=(math.pi / 2, 0, 0), seg=32, mseg=5))
            for i in range(8):
                a = TAU * i / 8
                box_bm(b, (x + math.cos(a) * ri * 0.6, y + s * hw * 0.66, r + math.sin(a) * ri * 0.6), (0.09, 0.03, 0.035), mt["trim"],
                       rot=(0, -a, 0))
        elif style == "steel":  # round holes in the dish
            for i in range(6):
                a = TAU * i / 6
                b.cone((x + math.cos(a) * ri * 0.55, y + s * hw * 0.63, r + math.sin(a) * ri * 0.55), 0.035, 0.035, 0.02, mt["under"],
                       seg=10, rot=rot)
        else:                   # vintage chrome trim ring
            P.append(lib.torus(ri * 0.93, 0.018, face(0.8), mt["chrome"], rot=(math.pi / 2, 0, 0), seg=40, mseg=6))
        cap_r = ri * (0.42 if style == "vintage" else 0.3)
        P.append(lib.lathe([(cap_r, 0.0), (cap_r * 0.96, 0.03), (cap_r * 0.7, 0.06), (cap_r * 0.3, 0.075), (0, 0.078)], face(0.76),
                           mt["chrome"], seg=24, rot=rot))
        if style != "cover":
            for i in range(nuts):
                a = TAU * i / nuts
                b.cone((x + math.cos(a) * ri * 0.4, y + s * (hw * 0.62 + 0.02), r + math.sin(a) * ri * 0.4), 0.016, 0.013, 0.03,
                       mt["chrome"], seg=6, rot=rot)


def arch_wall(b, x, y_in, zc, ra, m):
    """dark inner wall of a wheel arch (stops the see-through tunnel above the tyres)"""
    b.sector((x, y_in, zc), 0.002, ra + 0.03, -0.05, math.pi + 0.05, 0.02, m, seg=16)


# ---------------------------------------------------------------- car bodies
def spec(v):
    """body numbers for a shape; x = length (front +X), metres"""
    L = v.get("len", 3.6)
    xf = L / 2
    sh = v.get("shape", "hatch")
    if sh == "hatch":
        s = dict(L=L, r=0.33, tw=0.22, xw=(xf * 0.655, -xf * 0.645), hw=0.84, ra=0.39, zb0=0.31,
                 # short flat nose, steep screen, low belt / tall glass, near-upright tailgate (small-hatch proportions)
                 ztl=[(-xf, 0.92), (-xf + 0.45, 0.93), (0.75, 0.89), (xf - 0.4, 0.86), (xf, 0.81)],
                 hwl=[(-xf, 0.81), (-xf + 0.4, 0.84), (xf - 0.5, 0.84), (xf, 0.78)], rbl=0.08, rtl=0.075, r0=0.09, r1=0.12,
                 ztg=[(-xf + 0.08, 0.98), (-xf + 0.2, 1.2), (-xf + 0.45, 1.38), (-0.8, 1.47), (-0.2, 1.52), (0.2, 1.5), (0.5, 1.33), (0.92, 0.87)],
                 xg=(-xf + 0.08, 0.92), rg0=0.07, tumble=0.22, rtg=0.19, crown=0.05,
                 ws=(0.24, 0.9), rw=(-xf + 0.12, -xf + 0.43),
                 win=[(-0.38, 0.74), (-1.04, -0.48), (-xf + 0.36, -1.12)], bpil=(-0.48, -0.38),
                 seams=[0.66, -0.43, -1.08], hood=xf - 0.24, mir=0.68, belt=0.9, seats=(-0.3, -0.98))
    elif sh == "sedan":
        s = dict(L=L, r=0.31, tw=0.21, xw=(xf * 0.64, -xf * 0.62), hw=0.86, ra=0.37, zb0=0.3,
                 ztl=[(-xf, 0.87), (-xf + 0.5, 0.92), (-0.9, 0.945), (0.9, 0.925), (xf - 0.5, 0.855), (xf, 0.8)],
                 hwl=[(-xf, 0.82), (-xf + 0.5, 0.86), (xf - 0.6, 0.86), (xf, 0.81)], rbl=0.07, rtl=0.065, r0=0.08, r1=0.1,
                 ztg=[(-1.34, 0.9), (-1.05, 1.22), (-0.7, 1.44), (0.15, 1.47), (0.5, 1.3), (1.02, 0.88)],
                 xg=(-1.34, 1.02), rg0=0.0, tumble=0.22, rtg=0.17, crown=0.035,
                 ws=(0.2, 1.0), rw=(-1.3, -0.76),
                 win=[(-0.3, 0.62), (-0.98, -0.38)], bpil=(-0.38, -0.3),
                 seams=[0.72, -0.34, -1.0], hood=xf - 0.3, trunk=(-1.36, -xf + 0.22), mir=0.7, belt=0.93, seats=(-0.18, -0.78))
    else:   # van
        s = dict(L=L, r=0.34, tw=0.22, xw=(xf * 0.68, -xf * 0.64), hw=0.86, ra=0.4, zb0=0.33,
                 ztl=[(-xf, 1.08), (1.5, 1.09), (xf - 0.32, 1.02), (xf, 0.86)],
                 hwl=[(-xf, 0.84), (-xf + 0.3, 0.86), (xf - 0.5, 0.86), (xf, 0.81)], rbl=0.1, rtl=0.1, r0=0.1, r1=0.16,
                 ztg=[(-xf, 2.07), (0.7, 2.08), (0.95, 2.0), (1.6, 1.06)],
                 xg=(-xf, 1.6), rg0=0.11, tumble=0.07, rtg=0.17, crown=0.025,
                 ws=(0.98, 1.6), rw=None,
                 win=[(0.12, 1.08)], bpil=None,
                 seams=[1.16, 0.08], slide=(-1.3, -0.06), hood=xf - 0.08, mir=1.12, belt=1.08, seats=(0.45, None))
    s["shape"] = sh
    return s


def cabin(P, b, S, mt, ztl, hwl, ztg, van):
    """what the see-through glass shows: front seats with headrests, rear bench, dash with binnacle, steering wheel
    (driver on the left, +Y), rear-view mirror; vans: cab seats + a bulkhead behind them. Only what rises above the
    belt-line deck is built (the deck is the lower body's top, painted dark inside the greenhouse)."""
    seat, seat2, cab = mt["seat"], mt["seat2"], mt["cabin"]
    xa, xr = S["seats"]
    g1 = S["xg"][1]
    inner = lambda x: hwl(x) - 0.05 - S["tumble"] * 0.35 - 0.05

    def roof_at(x, y):
        """underside of the glass / roof at (x, |y|): the greenhouse top with its rounded edges (seats stay inside)"""
        hb = hwl(x) - S.get("gin", 0.05)
        ht, rt = hb - S["tumble"], S.get("rtg", 0.17)
        dy = abs(y) - (ht - rt)
        z = ztg(x)
        if dy > 0:
            z -= rt - math.sqrt(max(0.0, rt * rt - min(dy, rt) ** 2)) + (dy - rt) * 3.0 * (dy > rt)
        return z - 0.03

    def fit(xc, yc, zc, dx, dy, dz):
        """lower a seat part (centre zc, half sizes) until its top rear outer corner clears the glass"""
        return min(zc, roof_at(xc - dx, abs(yc) + dy) - dz)
    sy = 0.43 if van else min(0.37, inner(xa) * 0.5)
    for s in (-1, 1):
        z0 = ztl(xa)
        P.append(lib.box((0.13, 0.44, 0.42), (xa, s * sy, fit(xa - 0.04, sy, z0 + 0.1, 0.07, 0.22, 0.21)), seat, 0.045, rot=(0, -0.2, 0)))
        for e in (-1, 1):                                                                                      # side bolsters
            P.append(lib.box((0.15, 0.06, 0.3), (xa + 0.01, s * sy + e * 0.2, z0 + 0.08), seat2, 0.025, rot=(0, -0.2, 0)))
        zh = fit(xa - 0.07, sy, z0 + 0.4, 0.08, 0.125, 0.075)
        P.append(lib.box((0.1, 0.25, 0.15), (xa - 0.07, s * sy, zh), seat, 0.04, rot=(0, -0.2, 0)))           # headrest
        for e in (-1, 1):
            rod_bm(b, (xa - 0.04, s * sy + e * 0.07, zh - 0.12), (xa - 0.06, s * sy + e * 0.07, zh - 0.06), 0.008, mt["chrome"])
    if xr is not None:
        z0 = ztl(xr)
        # bench as wide as the glass allows at its shoulders
        w = min(2 * inner(xr) - 0.04, 2 * (hwl(xr) - S.get("gin", 0.05) - S["tumble"]) - 0.08)
        zb_ = fit(xr - 0.05, w / 2 - 0.05, z0 + 0.05, 0.1, 0.05, 0.16)
        P.append(lib.box((0.14, w, 0.32), (xr, 0, zb_), seat, 0.05, rot=(0, -0.26, 0)))                     # rear bench back
        for yy in ((-sy, sy) if S["shape"] != "sedan" else (-0.42, 0.0, 0.42)):
            zh = fit(xr - 0.07, abs(yy), z0 + 0.33, 0.08, 0.11, 0.06)
            if zh > zb_ + 0.08:   # no room under the glass: the headrest stays folded into the bench
                P.append(lib.box((0.09, 0.22, 0.12), (xr - 0.07, yy, zh), seat, 0.035, rot=(0, -0.26, 0)))
    else:   # van bulkhead behind the cab seats
        xb = S["seams"][1] + 0.02
        P.append(lib.box((0.05, 2 * (hwl(xb) - 0.12), ztg(xb) - ztl(xb) - 0.08), (xb, 0, (ztg(xb) + ztl(xb)) / 2 - 0.04), cab, 0.02))
    # dash: its front edge tucks under the windscreen
    xd = g1
    while xd > g1 - 0.8 and ztg(xd) < ztl(xd) + 0.17:
        xd -= 0.02
    zd = ztl(xd)
    P.append(lib.box((0.42, 2 * inner(xd), 0.14), (xd - 0.2, 0, zd + 0.03), cab, 0.04))
    P.append(lib.box((0.12, 0.34, 0.08), (xd - 0.34, sy, zd + 0.12), cab, 0.03))                                # binnacle
    wc = (xd - 0.5, sy, zd + 0.19)
    P.append(lib.torus(0.14, 0.017, wc, mt["trim"], rot=(0, -1.05, 0), seg=22, mseg=6))                       # steering wheel
    P.append(lib.cyl(0.04, 0.03, wc, mt["trim"], rot=(0, -1.05, 0), seg=12, bevel=0.0))
    for a in (0.0, 2.1, 4.2):
        rod_bm(b, wc, (wc[0] + 0.12 * math.sin(a) * 0.5, wc[1] + 0.12 * math.cos(a), wc[2] + 0.12 * math.sin(a) * 0.86), 0.012, mt["trim"])
    rod_bm(b, wc, (xd - 0.3, sy, zd + 0.1), 0.022, mt["trim"])                                               # column
    xm_ = S["ws"][0] - 0.06                                                                                     # rear-view mirror
    P.append(lib.box((0.03, 0.2, 0.06), (xm_, 0.0, ztg(xm_) - 0.1), mt["trim"], 0.015))


def car(v):
    S = spec(v)
    mt = mats(v["body"])
    body, glass, seal, seam, trim, chrome = mt["body"], mt["glass"], mt["seal"], mt["seam"], mt["trim"], mt["chrome"]
    L, xf, r, hw0, ra = S["L"], S["L"] / 2, S["r"], S["hw"], S["ra"]
    van = S["shape"] == "van"
    ztl, hwl, ztg = pchip(S["ztl"]), pchip(S["hwl"]), pchip(S["ztg"])
    stripe = M(v["stripe"], 0.4) if v.get("stripe") else None
    band = v.get("band", (0.56, 0.7) if not van else (0.7, 0.84))
    checker = v.get("checker")

    def zb_at(x):
        z = S["zb0"]
        for xw in S["xw"]:
            dx = x - xw
            if abs(dx) < ra:
                z = max(z, r + math.sqrt(ra * ra - dx * dx))
        return z

    # ---- lower body (sill to belt, hood, tail) ----
    keys = []
    for xw in S["xw"]:
        keys += [xw + ra * math.cos(math.radians(a)) for a in range(0, 181, 12)]
    seams = S["seams"] + ([S["slide"][0], S["slide"][1]] if S.get("slide") else [])
    for sx in seams:
        keys += [sx - 0.007, sx + 0.007]
    for sx in [S["hood"]] + list(S.get("trunk", ())):   # bonnet / boot shut lines a touch wider (seen at a grazing angle)
        keys += [sx - 0.011, sx + 0.011]
    if checker:
        keys += [-xf + 0.3 + 0.13 * i for i in range(int((L - 0.6) / 0.13) + 1)]
    side_z = [band[0], band[1]] + ([(band[0] + band[1]) / 2] if checker else [])
    base = xs_merge(-xf, xf, 0.11, keys, tol=0.02)

    def sec_l(x, d):
        h = hwl(x) - d
        return rsec(h, h, zb_at(x) + d, ztl(x) - d, S["rbl"] - d, S["rtl"] - d, side_z=side_z, crown=0.012)

    def is_seam(xm, yc):
        if any(abs(xm - sx) < 0.008 for sx in S["seams"]):
            return True
        return bool(S.get("slide")) and yc < 0 and any(abs(xm - sx) < 0.008 for sx in S["slide"])

    def cls_l(kind, x0, x1, yc, zc):
        xm = (x0 + x1) / 2
        if kind == "bot":
            return mt["under"]
        if kind.startswith("cap"):
            return body
        if kind == "top" and S["xg"][0] + 0.02 < xm < S["xg"][1] - 0.02:
            return mt["cabin"]
        if kind in ("side", "barc", "tarc0", "tarc") and is_seam(xm, yc):
            return seam
        if kind.startswith(("top", "tarc")) and (abs(xm - S["hood"]) < 0.012 or any(abs(xm - t) < 0.012 for t in S.get("trunk", ()))):
            return seam
        if kind == "side" and stripe and band[0] < zc < band[1]:
            if checker:
                k = int(math.floor((xm + xf - 0.3) / 0.13)) + (1 if zc > (band[0] + band[1]) / 2 else 0)
                return stripe if k % 2 == 0 else body
            return stripe
        return body

    b = lib.Bm()
    st_l = ends(-xf, xf, base, sec_l, S["r0"], S["r1"])
    loft(b, st_l, cls_l)

    # ---- greenhouse (belt to roof): flush glass, black seals, B pillar black-out ----
    g0, g1 = S["xg"]
    wins = S["win"]
    gkeys = []
    for a, c in wins:
        gkeys += [a - 0.03, a, c, c + 0.03]
    for span in (S["ws"], S["rw"]):
        if span:
            gkeys += [span[0] - 0.035, span[0], span[1], span[1] + 0.035]
    gbase = xs_merge(g0, g1, 0.09, gkeys, tol=0.015)

    def sec_g(x, d):
        hb = hwl(x) - 0.05 - d
        return rsec(hb, hb - S["tumble"], ztl(x) - 0.14, ztg(x) - d, 0.01, S["rtg"] - d, crown=S["crown"],
                    side_z=[ztg(x) - S["rtg"] - 0.085])

    def in_spans(xm, spans, pad=0.0):
        return any(a - pad < xm < c + pad for a, c in spans if a < c)

    def cls_g(kind, x0, x1, yc, zc):
        xm = (x0 + x1) / 2
        if kind == "side":
            if in_spans(xm, wins):
                return mt["refl"] if zc > ztg(xm) - S["rtg"] - 0.087 else glass
            if in_spans(xm, wins, 0.031) or (S["bpil"] and S["bpil"][0] < xm < S["bpil"][1]):
                return seal
            return body
        if kind == "tarc0" and in_spans(xm, wins, 0.031):
            return seal
        glassy = [sp for sp in (S["ws"], S["rw"]) if sp]
        if kind == "top":
            if in_spans(xm, glassy):   # upper edge of the windscreen / rear window catches the sky
                if S["ws"][0] < xm < S["ws"][0] + 0.13 or (S["rw"] and S["rw"][1] - 0.09 < xm < S["rw"][1]):
                    return mt["refl"]
                return glass
            if in_spans(xm, glassy, 0.036):
                return seal
        if kind == "tarcN" and in_spans(xm, glassy, 0.036):
            return seal
        return body

    st_g = ends(g0, g1, gbase, sec_g, S["rg0"], 0.0)
    loft(b, st_g, cls_g, cap=(True, True))

    def gz(x, y):
        """roof / glass surface height at (x, y) (top region)"""
        hb = hwl(x) - 0.05
        ht = hb - S["tumble"]
        return ztg(x) + S["crown"] * max(0.0, 1 - (y / ht) ** 2)

    def gw_at(x, z):
        """greenhouse half-width at (x, z) on its straight (tumbled) side"""
        hb = hwl(x) - 0.05
        z0, z1 = ztl(x) - 0.14, ztg(x)
        return hb - S["tumble"] * max(0.0, min(1.0, (z - z0) / max(z1 - z0, 1e-3)))

    P = []
    cabin(P, b, S, mt, ztl, hwl, ztg, van)
    # ---- wheels + arch walls + moulded arch lips ----
    yw = hw0 - S["tw"] / 2 - 0.02
    lipm = trim if van else body
    for xw in S["xw"]:
        for s in (-1, 1):
            road_wheel(P, b, mt, xw, s * yw, r, S["tw"], style=v.get("rim", "alloy"), paint=v.get("rim_paint"), nuts=4 if not van else 6)
            arch_wall(b, xw, s * (yw - S["tw"] / 2 - 0.05), r, ra, mt["under"])
            arch_lip(b, xw, r, ra + S["rbl"] * 0.55, hwl, lipm, s, w=0.06 if van else 0.045, proud=0.024 if van else 0.018,
                     zmin=S["zb0"] + S["rbl"] * 0.8)

    # ---- side rubbing strip between the arches (plain cars and vans; taxi checker / police livery keep a clean side) ----
    if v.get("rub", van or not v.get("stripe")):
        rz = 0.5 if van else 0.55
        xa, xb = S["xw"][1] + ra + 0.08, S["xw"][0] - ra - 0.08
        plan = [(xa + (xb - xa) * k / 12, hwl(xa + (xb - xa) * k / 12)) for k in range(13)]
        for s in (-1, 1):
            hug(b, plan, rz, lamp_sec(0.06 if van else 0.05, proud=0.02, depth=0.04, r=0.018), trim, s=s, taper=0.1)

    # ---- chrome window sill trim + door handles + side repeaters ----
    for s in (-1, 1):
        a = max(g0 + 0.1, min(c for c, _ in wins) - 0.03)
        c = max(cc for _, cc in wins) + 0.03
        pts = []
        for i in range(9):
            x = a + (c - a) * i / 8
            pts.append((x, s * (hwl(x) - 0.052), ztl(x) - 0.018))
        P.append(lib.pipe(pts, 0.011, chrome))
        handles = [sx - 0.16 for sx in S["seams"][1:]] if not van else [S["seams"][1] + 0.12]
        if van and s < 0:
            handles.append(S["slide"][1] - 0.14)
        for hx in handles:
            b.uvs((hx, s * (hwl(hx) + 0.002), S["belt"] - 0.11), 0.05, chrome, seg=10, rings=6, scale=(1.6, 0.32, 0.4))
            b.uvs((hx, s * (hwl(hx) - 0.004), S["belt"] - 0.11), 0.05, seam, seg=10, rings=6, scale=(1.9, 0.3, 0.55))
        fx = S["xw"][0] - ra - 0.12
        b.uvs((fx, s * (hwl(fx) + 0.001), 0.78 if not van else 0.92), 0.04, mt["amber"], seg=10, rings=6, scale=(1.4, 0.25, 0.6))

    # ---- mirrors (housing on a stalk, chrome glass facing back) ----
    mx = S["mir"]
    mz = S["belt"] + 0.12
    for s in (-1, 1):
        yb = hwl(mx) - 0.05
        if van:   # tall black van mirror with chrome glass
            b.cube((mx, s * (yb + 0.04), mz - 0.03), (0.07, 0.1, 0.04), trim)
            P.append(lib.box((0.07, 0.1, 0.26), (mx, s * (yb + 0.13), mz + 0.04), trim, 0.025))
            b.cube((mx - 0.038, s * (yb + 0.13), mz + 0.04), (0.01, 0.08, 0.22), chrome)
        else:   # door mirror on the belt at the A-pillar foot: black sail + arm, body-colour housing, glass, amber repeater
            zt_ = ztl(mx)
            hw_ = hwl(mx)
            P.append(lib.box((0.1, 0.1, 0.1), (mx - 0.01, s * (hw_ - 0.03), zt_ - 0.06), trim, 0.03))
            b.cube((mx - 0.005, s * (hw_ + 0.03), zt_ - 0.005), (0.06, 0.08, 0.035), trim)
            P.append(lib.box((0.09, 0.14, 0.105), (mx, s * (hw_ + 0.07), zt_ + 0.03), body, 0.038))
            P.append(lib.box((0.02, 0.115, 0.08), (mx - 0.038, s * (hw_ + 0.072), zt_ + 0.03), chrome, 0.008))
            b.uvs((mx + 0.044, s * (hw_ + 0.1), zt_ + 0.005), 0.03, mt["amber"], seg=8, rings=4, scale=(0.3, 1.2, 0.35))

    # ---- wipers ----
    xb = S["ws"][1] - 0.06
    for py in (-0.5, 0.02):
        p1 = (xb, py, gz(xb, py) + 0.016)
        x2 = xb - 0.14
        p2 = (x2, py + 0.52, gz(x2, py + 0.52) + 0.016)
        rod_bm(b, p1, p2, 0.008, mt["seam"])
        b.cone(p1, 0.018, 0.014, 0.02, trim, seg=8)

    # ---- nose: every model its own face (lamps, grille, badge, indicators) ----
    r1 = S["r1"]
    yfn = hwl(xf) - r1              # half-width of the flat nose panel
    ztop = ztl(xf) - r1             # the bonnet curls back above this
    face = v.get("face", "van" if van else "rect")
    ly = hwl(xf) - 0.27
    amber, lampm, under = mt["amber"], mt["lamp"], mt["under"]

    def eye(x, y, z, rr, rim=chrome, lens=None):
        """round lamp facing +X: rim cup + domed lens"""
        P.append(lib.lathe([(rr * 1.18, -0.05), (rr * 1.18, 0.0), (rr * 1.1, 0.014), (rr * 0.98, 0.008), (rr * 0.98, -0.02)], (x, y, z),
                           rim, seg=20, rot=R90Y, cap=True))
        P.append(lib.lathe([(rr * 0.98, -0.02), (rr * 0.9, 0.016), (rr * 0.6, 0.03), (0, 0.034)], (x, y, z), lens or lampm, seg=20, rot=R90Y))

    def badge(z, w=0.07, h=0.045):
        P.append(lib.box((0.03, w + 0.016, h + 0.016), (xf + 0.012, 0, z), chrome, min(w, h) * 0.45))
        P.append(lib.box((0.03, w, h), (xf + 0.018, 0, z), M("#1d2a4a", 0.3, 0.2), min(w, h) * 0.42))

    def corner_amber(z, h=0.075, side_len=0.07):
        """indicator wrapped round the nose corner (amber lens in a black rim)"""
        for s in (-1, 1):
            layered(b, end_path(xf, r1, hwl, yfn + 0.01, side_len, 1), z, h, (trim, None, amber), s, shrink=(0.0, 0.0, 0.022))

    if van:
        zn = 0.86
        for s in (-1, 1):
            P.append(lib.box((0.1, 0.36, 0.2), (xf - 0.02, s * ly, zn + 0.02), chrome, 0.03))
            P.append(lib.box((0.1, 0.32, 0.16), (xf - 0.012, s * ly, zn + 0.02), under, 0.025))
            cy = s * (ly + 0.05)
            P.append(lib.lathe([(0.07, -0.02), (0.07, 0.0), (0.066, 0.015), (0.058, 0.008), (0.058, -0.02)], (xf + 0.035, cy, zn + 0.02),
                               chrome, seg=20, rot=R90Y))
            P.append(lib.lathe([(0.058, -0.02), (0.05, 0.02), (0.03, 0.032), (0, 0.036)], (xf + 0.035, cy, zn + 0.02), lampm, seg=20,
                               rot=R90Y))
            b.cube((xf + 0.04, s * (ly - 0.1), zn + 0.02), (0.02, 0.09, 0.12), amber)
            b.uvs((xf - 0.01, s * (hwl(xf) - 0.1), zn - 0.15), 0.035, amber, seg=10, rings=6, scale=(0.6, 1.4, 0.8))
        gw, gh, gzc = 2 * ly - 0.42, 0.3, zn
        P.append(lib.box((0.06, gw + 0.06, gh + 0.06), (xf - 0.03, 0, gzc), chrome, 0.025))
        P.append(lib.box((0.07, gw, gh), (xf - 0.015, 0, gzc), under, 0.02))
        for i in range(4):
            b.cube((xf + 0.022, 0, gzc - gh / 2 + gh * (i + 1) / 5), (0.012, gw - 0.02, 0.016), chrome)
        P.append(lib.lathe([(0.05, 0), (0.048, 0.01), (0.03, 0.02), (0, 0.022)], (xf + 0.02, 0, gzc), chrome, seg=20, rot=R90Y))
    elif face in ("oval", "swept"):
        # small-hatch face: lamps swept round the nose corners and back along the wings (teardrop), no big grille
        if face == "oval":   # Micra-type: big rounded teardrop lamps, projector eye, slim chrome slot grille + badge
            H, yin, sl, climb, t0 = 0.158, yfn - 0.25, 0.12, 0.04, 0.22
            layers = ((chrome, 0.006, 0.0), (under, 0.012, 0.012), (lampm, 0.019, 0.026))
        else:                # Punto-type: glossy black housings climbing back along the wing, twin projector eyes, amber tail
            H, yin, sl, climb, t0 = 0.13, yfn - 0.24, 0.15, 0.06, 0.12
            layers = ((trim, 0.006, 0.0), (mt["seal"], 0.012, 0.014))
        zl = ztop - H / 2 - 0.006
        plan = end_path(xf, r1, hwl, yin, sl, 1)

        def hf(t):
            if t < t0:
                return H * math.sqrt(max(0.06, 1 - (1 - t / t0) ** 2))
            return H * (1 - (0.5 if face == "oval" else 0.3) * ((t - t0) / (1 - t0)) ** 1.6)

        def zat(x):
            return zl + climb * min(1.0, max(0.0, (xf - x) / (r1 + sl)))
        for s in (-1, 1):
            for m, pr, sh in layers:
                pl = trim_path(plan, sh * 0.6, sh * 0.6)
                cum = [0.0]
                for p, q in zip(pl, pl[1:]):
                    cum.append(cum[-1] + math.dist(p, q))
                secs = [lamp_sec(max(0.012, hf(c / cum[-1]) - sh), proud=pr, depth=0.045, r=0.012, n=1) for c in cum]
                hugv(b, pl, [zat(x) for x, _ in pl], secs, m, s=s)
            if face == "oval":   # projector eye in the round inner end
                eye(xf + 0.016, s * (yin + 0.07), zl, 0.04)
            else:                # two projector eyes on the flat part, amber lens in the swept tail
                for dy in (0.06, 0.165):
                    eye(xf + 0.02, s * (yin + dy), zl - 0.004, 0.042)
                Lp = sum(math.dist(p, q) for p, q in zip(plan, plan[1:]))
                tail_ = trim_path(plan, Lp * 0.74, 0.02)
                hugv(b, tail_, [zat(x) for x, _ in tail_], [lamp_sec(0.07, proud=0.02, depth=0.04, r=0.015, n=1)] * len(tail_), amber, s=s)
        if face == "oval":
            w = 2 * (yin - 0.03)
            P.append(lib.box((0.05, w, 0.07), (xf - 0.004, 0, zl - 0.02), chrome, 0.03))          # slot grille: chrome rim, dark mouth, bar
            P.append(lib.box((0.05, w - 0.04, 0.042), (xf + 0.002, 0, zl - 0.02), under, 0.018))
            b.cube((xf + 0.022, 0, zl - 0.02), (0.012, w - 0.06, 0.012), chrome)
            badge(zl - 0.02, 0.085, 0.055)
        else:
            P.append(lib.box((0.04, 2 * yin - 0.06, 0.03), (xf - 0.002, 0, zl - 0.03), trim, 0.012))   # slit between the lamps
            badge(zl + 0.025, 0.06, 0.06)
    else:
        # saloon faces: rectangular lamp units on the flat nose panel, a wide grille between them
        H = 0.14
        zl = ztop - H / 2 - 0.015
        yc = yfn - 0.2
        wl = 0.37
        bez = chrome if face == "rect" else trim
        for s in (-1, 1):
            P.append(lib.box((0.05, wl, H), (xf - 0.0, s * yc, zl), bez, 0.022))                                  # bezel
            P.append(lib.box((0.05, wl - 0.03, H - 0.026), (xf + 0.004, s * yc, zl), under, 0.016))              # dark housing
            if face == "quad":   # twin round lamps
                for dy in (-0.085, 0.085):
                    eye(xf + 0.02, s * (yc + dy), zl, 0.05)
            else:                # main lens + round high beam + chrome divider
                P.append(lib.box((0.05, 0.2, H - 0.05), (xf + 0.009, s * (yc + 0.065), zl), lampm, 0.018))
                eye(xf + 0.02, s * (yc - 0.11), zl, 0.043)
                b.cube((xf + 0.03, s * (yc - 0.05), zl), (0.012, 0.012, H - 0.04), chrome if face == "rect" else mt["disc"])
        corner_amber(zl, H - 0.065, 0.035)
        gw = 2 * (yc - wl / 2 - 0.025)
        gh = H - 0.01
        gm = chrome if face == "rect" else trim
        P.append(lib.box((0.05, gw, gh), (xf - 0.002, 0, zl), gm, 0.02))                                         # grille surround
        P.append(lib.box((0.05, gw - 0.04, gh - 0.035), (xf + 0.003, 0, zl), under, 0.014))
        if face == "police":     # egg-crate grille with two blue strobes
            for k in range(1, 12):
                b.cube((xf + 0.02, -gw / 2 + 0.02 + (gw - 0.04) * k / 12, zl), (0.016, 0.01, gh - 0.04), trim)
            b.cube((xf + 0.02, 0, zl), (0.016, gw - 0.04, 0.01), trim)
            for s in (-1, 1):
                P.append(lib.box((0.03, 0.07, 0.035), (xf + 0.022, s * (gw / 2 - 0.08), zl), M("#2f5cff", 0.15, emit="#3a6dff", strength=2.2), 0.01))
        else:                    # horizontal slats (chrome on the saloon, black on the taxi) + badge
            for i in range(3):
                b.cube((xf + 0.02, 0, zl - gh / 2 + gh * (i + 1) / 4), (0.014, gw - 0.05, 0.014 if face == "rect" else 0.018),
                       chrome if face == "rect" else mt["seam"])
            if face == "quad":
                b.cube((xf + 0.024, 0, zl + gh / 2 - 0.004), (0.01, gw + 0.02, 0.012), chrome)
            badge(zl, 0.075, 0.045)

    # ---- bumpers: separate tight mouldings swept round the nose and tail, a dark shut gap above each ----
    def outline(front):
        sts = st_l if front else list(reversed(st_l))
        pts = []
        for x, _, _ in sts:
            if (front and x > max(xf - 0.55, S["xw"][0] + ra + 0.04)) or (not front and x < min(-xf + 0.5, S["xw"][1] - ra - 0.04)):
                pts.append(x)
        return pts

    bz = S["zb0"] + (0.11 if not van else 0.14)
    bh = 0.17 if not van else 0.2
    bump = mt["trim"] if v.get("bumper") == "trim" or van else body
    for front in (True, False):
        xe = xf if front else -xf
        rad = S["r1"] if front else S["r0"]
        sgn = 1 if front else -1
        xs = outline(front)
        # -y side going toward the end, across, back along +y (CCW from above for the front; mirrored for the tail)
        side_pts = []
        for x in xs:
            dist = abs(x - xe)
            d = 0.0 if dist >= rad else rad - math.sqrt(max(0.0, rad * rad - (rad - dist) ** 2))
            side_pts.append((x, hwl(x) - d))

        def run_at(off):
            run = [(x, -(h + off)) for x, h in side_pts]
            hl = side_pts[-1][1] + off
            run += [(xe + sgn * off, -hl + (2 * hl) * i / 6) for i in range(7)]
            run += [(x, h + off) for x, h in reversed(side_pts)]
            return run if front else [(x, -y) for x, y in run]
        off = 0.012
        path = [(x, y, bz) for x, y in run_at(off)]
        sweep(b, path, rr2(0.085, bh, 0.03), bump, taper=0.16)
        sweep(b, path, [(u + 0.038, v - 0.01) for u, v in rr2(0.03, 0.04, 0.012, n=1)], trim if bump is body else mt["seam"], taper=0.16)
        sweep(b, [(x, y, bz + bh / 2 + 0.007) for x, y in run_at(0.0)], [(0.008, -0.0065), (0.008, 0.0065), (-0.008, 0.0065), (-0.008, -0.0065)], seam, taper=0.12)   # shut gap
        bf = xe + sgn * (off + 0.0425)          # bumper front face
        # plate (front: on the bumper face; rear: on the tail panel, in a dark recess)
        px = bf + sgn * 0.01 if front else xe - 0.012
        pz = bz + (0.0 if front else 0.2)
        if not front:
            b.cube((xe + 0.004, 0, pz), (0.03, 0.54, 0.17), mt["under"])
        b.cube((px, 0, pz), (0.02, 0.46, 0.12), mt["ink"])
        b.cube((px + sgn * 0.006, 0, pz), (0.02, 0.43, 0.1), mt["plate"])
        P.append(text(v.get("plate", "XG-15-BK"), (px + sgn * 0.018, 0, pz),
                      (math.pi / 2, 0, math.pi / 2 if front else -math.pi / 2), 0.07, mt["ink"], 0.004))
        if front and not van:
            if face in ("oval", "rect"):   # fog lamps in chrome cups beside the plate + a dark lower intake
                for s in (-1, 1):
                    eye(bf - 0.012, s * (yfn - 0.17), bz - 0.005, 0.034)
                b.cube((bf - 0.01, 0, bz - 0.075), (0.03, 0.62, 0.03), under)
            if face == "oval":             # indicators set into the bumper corners
                for s in (-1, 1):
                    b.uvs((bf - 0.004, s * (yfn - 0.02), bz + 0.03), 0.03, amber, seg=10, rings=6, scale=(0.5, 2.0, 0.75))
            elif face == "swept":          # Punto-type mesh mouth under the plate, lamps in its corners
                P.append(lib.box((0.05, 1.0, 0.1), (bf - 0.02, 0, bz - 0.055), trim, 0.03))
                for i in range(9):
                    for j in range(2):
                        b.cube((bf + 0.006, -0.42 + 0.105 * i + 0.052 * j, bz - 0.075 + 0.04 * j), (0.012, 0.06, 0.022), mt["seam"])
                for s in (-1, 1):
                    eye(bf - 0.01, s * 0.43, bz - 0.055, 0.03, rim=trim)
                    b.cube((bf + 0.004, s * (yfn - 0.04), bz + 0.035), (0.012, 0.1, 0.035), amber)
            elif face == "quad":           # taxi: amber blocks in the bumper ends, black under-tray
                for s in (-1, 1):
                    b.cube((bf + 0.002, s * (yfn - 0.06), bz + 0.02), (0.012, 0.12, 0.05), amber)
                b.cube((bf - 0.01, 0, bz - 0.075), (0.03, 0.9, 0.03), under)

    # ---- tail lamps: real units - black bezel, dark red housing, red lens with a darker ring, white reverse, amber ----
    r0 = S["r0"]
    yr = hwl(-xf) - r0                   # half-width of the flat tail panel
    full = None
    for s in (-1, 1):
        if van:
            full = end_path(-xf, r0, hwl, 0.56, 0.07, -1)
            layered(b, full, 0.775, 0.39, (trim, None, None), s)
            for zc, h, m in ((0.885, 0.13, mt["tail"]), (0.775, 0.06, mt["white"]), (0.67, 0.1, amber)):
                layered(b, full, zc, h, (None, mt["tail2"] if m is mt["tail"] else None, m), s, shrink=(0, 0.02, 0.04))
        elif S["shape"] == "sedan":
            tz = ztl(-xf) - r0 - 0.11
            full = end_path(-xf, r0, hwl, yr - 0.36, 0.18, -1)
            L_ = sum(math.dist(p, q) for p, q in zip(full, full[1:]))
            layered(b, full, tz, 0.16, (chrome if bump is body else trim, mt["tail2"], None), s, shrink=(0.0, 0.016, 0))
            for d0, d1, m in ((0.02, 0.11, mt["white"]), (0.12, 0.19, amber), (0.2, L_ - 0.02, mt["tail"])):
                hug(b, trim_path(full, d0, L_ - d1), tz, lamp_sec(0.12, proud=0.02, depth=0.045, r=0.02, n=1), m, s=s)
            hug(b, trim_path(full, 0.2, 0.02), tz, lamp_sec(0.012, proud=0.026, depth=0.045, r=0.005, n=1), mt["tail2"], s=s)  # lens rib
        else:   # hatch: tall vertical clusters up the rear corners, either side of a flat tailgate
            full = end_path(-xf, r0, hwl, yr - 0.1, 0.05, -1)
            zt_ = ztl(-xf) - r0 - 0.012
            z0_ = bz + bh / 2 + 0.03
            layered(b, full, (zt_ + z0_) / 2, zt_ - z0_, (trim, mt["tail2"], None), s, shrink=(0.0, 0.016, 0))
            hh = zt_ - z0_ - 0.03
            for f0, f1, m in ((0.0, 0.2, amber), (0.22, 0.36, mt["white"]), (0.38, 1.0, mt["tail"])):
                zc = z0_ + 0.015 + hh * (f0 + f1) / 2
                hug(b, trim_path(full, 0.02, 0.02), zc, lamp_sec(hh * (f1 - f0) - 0.01, proud=0.021, depth=0.045, r=0.015, n=1), m, s=s)
    if S["shape"] == "hatch":
        zt_ = ztl(-xf) - r0
        for s in (-1, 1):                                                                  # tailgate shut lines inboard of the lamps
            b.cube((-xf - 0.001, s * (yr - 0.115), (bz + bh / 2 + zt_) / 2), (0.012, 0.012, zt_ - bz - bh / 2), seam)
        b.cube((-xf - 0.001, 0, bz + bh / 2 + 0.025), (0.012, 2 * (yr - 0.115), 0.012), seam)
        b.uvs((-xf - 0.005, 0, zt_ - 0.06), 0.06, chrome, seg=10, rings=6, scale=(0.4, 1.6, 0.45))   # tailgate handle
        # roof spoiler over the rear window with the high-level brake light
        rx = S["rw"][1] + 0.03
        P.append(lib.box((0.16, 0.86, 0.045), (rx, 0, gz(rx, 0) - 0.004), body, 0.02))
        P.append(lib.box((0.03, 0.4, 0.026), (rx - 0.075, 0, gz(rx, 0) - 0.002), mt["tail"], 0.008))
        rod_bm(b, (rx - 0.2, 0.0, gz(rx - 0.2, 0) + 0.01), (rx - 0.12, 0.38, gz(rx - 0.12, 0.38) + 0.015), 0.008, seam)   # rear wiper
    b.cone((-xf - 0.02, -0.45, S["zb0"] + 0.02), 0.035, 0.035, 0.22, chrome, seg=12, rot=R90Y)       # exhaust
    b.cone((-xf - 0.13, -0.45, S["zb0"] + 0.02), 0.024, 0.024, 0.01, mt["under"], seg=12, rot=R90Y)
    # aerial
    ax = -0.85 if S["shape"] != "van" else 0.5
    rod_bm(b, (ax, 0.3, gz(ax, 0.3) - 0.01), (ax - 0.06, 0.3, gz(ax, 0.3) + 0.13), 0.005, trim, r2=0.003)
    b.cone((ax, 0.3, gz(ax, 0.3) + 0.005), 0.02, 0.015, 0.02, trim, seg=8)
    # fuel flap (right rear quarter)
    fx = S["xw"][1] + ra + 0.15
    b.cone((fx, -(hwl(fx) + 0.001), S["belt"] - 0.15), 0.065, 0.065, 0.006, seam, seg=16, rot=R90X)
    b.cone((fx, -(hwl(fx) + 0.004), S["belt"] - 0.15), 0.058, 0.058, 0.006, body, seg=16, rot=R90X)

    # ---- roof gear: taxi sign, police light bar, van rack / beacon / vent ----
    rx = (S["ws"][0] - 0.35) if not van else 0.4
    rz = gz(rx, 0)
    if v.get("sign"):
        for s in (-1, 1):
            b.cube((rx, s * 0.22, rz + 0.025), (0.12, 0.05, 0.06), chrome)
        sg = M("#fff1b0", 0.25, emit="#ffd34a", strength=1.3)
        P.append(lib.box((0.24, 0.78, 0.24), (rx, 0, rz + 0.17), sg, 0.06))
        P.append(lib.box((0.25, 0.8, 0.045), (rx, 0, rz + 0.06), mt["ink"], 0.015))
        for s in (-1, 1):
            P.append(text("TAXI", (rx + s * 0.122, 0, rz + 0.175), (math.pi / 2, 0, s * math.pi / 2), 0.16, M("#0c0c0e", 0.75), 0.01))
    if v.get("siren"):
        for s in (-1, 1):
            b.cube((rx, s * 0.45, rz + 0.02), (0.1, 0.06, 0.05), chrome)
        P.append(lib.box((0.3, 1.16, 0.06), (rx, 0, rz + 0.07), mt["trim"], 0.02))
        blue = M("#2f5cff", 0.15, emit="#3a6dff", strength=2.5)
        red = M("#ff2a2a", 0.15, emit="#ff3030", strength=2.5)
        P.append(lib.box((0.26, 0.42, 0.12), (rx, 0.32, rz + 0.15), blue, 0.05))
        P.append(lib.box((0.26, 0.42, 0.12), (rx, -0.32, rz + 0.15), red, 0.05))
        P.append(lib.box((0.24, 0.18, 0.1), (rx, 0, rz + 0.145), mt["white"], 0.04))
        for s in (-1, 1):
            P.append(text("POLICE", (S["seams"][1] + 0.5, s * (hw0 + 0.003), band[0] + (band[1] - band[0]) / 2),
                          (math.pi / 2, 0, 0 if s < 0 else math.pi), 0.12, M("#f4f5f7", 0.35), 0.004))
        # push bar
        pxb = xf + 0.16
        for s in (-1, 1):
            rod_bm(b, (xf - 0.05, s * 0.32, bz), (pxb, s * 0.32, bz), 0.025, trim)
            rod_bm(b, (pxb, s * 0.32, bz - 0.05), (pxb, s * 0.32, bz + 0.32), 0.03, trim)
        rod_bm(b, (pxb, -0.36, bz + 0.12), (pxb, 0.36, bz + 0.12), 0.025, trim)
        rod_bm(b, (pxb, -0.36, bz + 0.28), (pxb, 0.36, bz + 0.28), 0.025, trim)
    if v.get("rails"):   # roof rails: aluminium bars on black feet along the roof edges
        alu = M("#c3c7cd", 0.26, 0.85)
        xa, xb = S["rw"][1] + 0.06, S["ws"][0] - 0.12
        for s in (-1, 1):
            yr = s * 0.36
            P.append(lib.pipe([(xa + (xb - xa) * k / 6, yr, gz(xa + (xb - xa) * k / 6, 0.36) + 0.06) for k in range(7)], 0.017, alu))
            for x in (xa + 0.04, (xa + xb) / 2, xb - 0.04):
                b.cube((x, yr, gz(x, 0.36) + 0.025), (0.09, 0.04, 0.05), trim)
    if van:
        # roof vent, rear doors (split seam, windows, hinges, handle), side sliding-door rail, step
        b.cube((-0.6, 0, gz(-0.6, 0) + 0.02), (0.45, 0.45, 0.05), trim)
        xr = -xf - 0.004
        b.cube((xr, 0, 1.25), (0.012, 0.014, 1.5), seam)
        for s in (-1, 1):
            P.append(lib.box((0.03, 0.5, 0.48), (xr + 0.004, s * 0.36, 1.62), seal, 0.03))
            P.append(lib.box((0.03, 0.42, 0.4), (xr - 0.004, s * 0.36, 1.62), glass, 0.025))
            for hz, hy in ((1.15, 0.62), (1.8, 0.58)):
                b.cube((xr - 0.008, s * hy, hz), (0.03, 0.09, 0.11), trim)
                b.cone((xr - 0.026, s * (hy + 0.035), hz), 0.012, 0.012, 0.12, chrome, seg=8)
        b.uvs((xr - 0.02, 0.12, 1.2), 0.05, chrome, seg=10, rings=6, scale=(0.4, 1.6, 0.45))
        xs0, xs1 = S["slide"][0] - 0.02, -2.08                                                     # sliding-door track at the belt
        rail = M("#8e9297", 0.38, 0.45)
        tz = ztl(-1.7) - 0.075
        plan = [(xs1 + (xs0 - xs1) * k / 6, hwl(xs1 + (xs0 - xs1) * k / 6)) for k in range(7)]
        hug(b, plan, tz, lamp_sec(0.03, proud=0.012, depth=0.03, r=0.01), rail, s=-1, taper=0.04)
        b.cube((-xf - 0.12, 0, bz - 0.04), (0.22, 1.0, 0.04), trim)
        for rzz in (1.42, 1.86):   # pressed swage ribs down the cargo sides (catch the light like the real panel)
            plan = [(-2.12 + 2.1 * k / 10, gw_at(-2.12 + 2.1 * k / 10, rzz)) for k in range(11)]
            for s in (-1, 1):
                hug(b, plan, rzz, lamp_sec(0.035, proud=0.008, depth=0.024, r=0.012), body, s=s, taper=0.12)
        if v.get("logo"):   # parcel-service livery on the cargo sides: red tile, white parcel with tape and a tick of speed lines
            lx, lz = -0.7, 1.64
            tilt = math.atan2(S["tumble"], ztg(lx) - (ztl(lx) - 0.14))
            red, wht = M(v["stripe"], 0.4), M("#f6f6f2", 0.35)
            for s in (-1, 1):
                yy = gw_at(lx, lz)
                P.append(lib.box((0.5, 0.012, 0.36), (lx, s * (yy + 0.002), lz), red, 0.004, rot=(s * tilt, 0, 0)))
                P.append(lib.box((0.2, 0.012, 0.17), (lx + 0.04, s * (yy + 0.007), lz - 0.01), wht, 0.003, rot=(s * tilt, 0, 0)))
                P.append(lib.box((0.035, 0.012, 0.17), (lx + 0.04, s * (yy + 0.011), lz - 0.01), red, 0.0, rot=(s * tilt, 0, 0)))
                for k, w in enumerate((0.1, 0.07, 0.05)):
                    P.append(lib.box((w, 0.012, 0.018), (lx - 0.12 - w / 2 + 0.03, s * (yy + 0.007), lz + 0.05 - k * 0.05), wht, 0.0,
                                     rot=(s * tilt, 0, 0)))
        if v.get("rack"):
            for s in (-1, 1):
                rod_bm(b, (-1.9, s * 0.6, gz(-1.9, 0.6) + 0.07), (0.6, s * 0.6, gz(0.6, 0.6) + 0.07), 0.018, trim)
                for x in (-1.8, -0.6, 0.5):
                    rod_bm(b, (x, s * 0.6, gz(x, 0.6)), (x, s * 0.6, gz(x, 0.6) + 0.07), 0.016, trim)
            for x in (-1.8, -1.2, -0.6, 0.0, 0.5):
                rod_bm(b, (x, -0.62, gz(x, 0) + 0.07), (x, 0.62, gz(x, 0) + 0.07), 0.015, trim)
            lad = M("#c9ccd1", 0.3, 0.8)
            for s in (-1, 1):
                rod_bm(b, (-1.95, s * 0.2, gz(0, 0) + 0.11), (0.55, s * 0.2, gz(0, 0) + 0.11), 0.02, lad)
            for i in range(9):
                x = -1.85 + i * 0.29
                rod_bm(b, (x, -0.2, gz(0, 0) + 0.11), (x, 0.2, gz(0, 0) + 0.11), 0.013, lad)
            bx = 0.82
            P.append(lib.lathe([(0.07, 0), (0.07, 0.02), (0.065, 0.03), (0.06, 0.1), (0.04, 0.13), (0, 0.14)], (bx, 0, gz(bx, 0) - 0.01),
                               M("#ff9a1a", 0.15, emit="#ff8000", strength=2.5), seg=20))
            P.append(lib.cyl(0.085, 0.03, (bx, 0, gz(bx, 0) + 0.005), trim, seg=20, bevel=0.008))
    P.append(bm_obj(b, "carbody"))
    return lib.join(P, "car")


# ---------------- bus ----------------
def bus(v):
    """city bus (reel v07): one rounded loft - dark skirt, body, light stripe, black-framed window band, white roof;
    double doors on the right (-Y), lit destination sign, twin headlamps, mirrors on arms, AC pod, engine grille"""
    mt = mats(v["body"])
    body, seal, trim, chrome = mt["body"], mt["seal"], mt["trim"], mt["chrome"]
    glass, refl = mt["glass"], mt["refl"]
    dframe = M("#34373c", 0.45, 0.3)          # door leaf frames, kick panels, mid rails
    roofm = M(v.get("roof", "#f1f0ea"), 0.3, 0.08)
    stripe = M(v.get("stripe", "#f1f0ea"), 0.32, 0.08)
    xf, hw, r, tw, ra, zb0, zt = 4.5, 1.24, 0.48, 0.3, 0.56, 0.42, 2.96
    xw = (2.55, -2.25)
    lv = [0.6, 0.8, 1.3, 1.36, 1.42, 1.455, 2.23, 2.325, 2.36, 2.44]
    doors = [(3.38, 4.22), (0.0, 1.22)]
    win_n = [(2.27, 3.26), (1.34, 2.15), (-1.05, -0.12), (-2.1, -1.17), (-3.15, -2.22), (-4.12, -3.27)]
    win_p = [(3.3, 4.22), (2.27, 3.18), (1.25, 2.15), (0.2, 1.13), (-0.85, 0.08), (-1.9, -0.97), (-2.95, -2.02), (-4.12, -3.07)]

    def zb_at(x):
        z = zb0
        for w in xw:
            if abs(x - w) < ra:
                z = max(z, r + math.sqrt(ra * ra - (x - w) ** 2))
        return z

    keys = []
    for w in xw:
        keys += [w + ra * math.cos(math.radians(a)) for a in range(0, 181, 12)]
    for a, c in win_n + win_p:
        keys += [a, a + 0.035, c - 0.035, c]
    for a, c in doors:
        keys += [a, a + 0.035, a + 0.085, c - 0.085, c - 0.035, c, (a + c) / 2 - 0.05, (a + c) / 2 - 0.012, (a + c) / 2 + 0.012,
                 (a + c) / 2 + 0.05]
    base = xs_merge(-xf, xf, 0.2, keys, tol=0.02)

    def sec(x, d):
        return rsec(hw - d, hw - 0.06 - d, zb_at(x) + d, zt - d, 0.12 - d, 0.32 - d, side_z=lv, crown=0.035)

    def cls(kind, x0, x1, yc, zc):
        xm = (x0 + x1) / 2
        if kind == "bot":
            return mt["under"]
        if kind.startswith("cap"):
            return body
        if kind.startswith(("top", "tarc")):
            return roofm
        if kind == "barc":
            return trim
        if yc < 0:   # two glazed door leaves: black rubber surround, grey frames, centre seal, kick panel, mid rail
            for a, c in doors:
                if a < xm < c and 0.45 < zc < 2.36:
                    mid = (a + c) / 2
                    if xm < a + 0.035 or xm > c - 0.035 or abs(xm - mid) < 0.012 or zc > 2.325:
                        return seal
                    if xm < a + 0.085 or xm > c - 0.085 or abs(xm - mid) < 0.05 or zc < 0.8 or 1.3 < zc < 1.36:
                        return dframe
                    return refl if zc > 2.23 else glass
        if zc < 0.6:
            return trim
        if zc < 1.3:
            return body
        if zc < 1.36:
            return stripe
        if zc < 1.42:
            return seal
        if zc < 2.36:   # window band: glass in black rubber frames, pillars in the light livery colour
            spans = win_n if yc < 0 else win_p
            if any(a + 0.035 < xm < c - 0.035 for a, c in spans) and 1.455 < zc < 2.325:
                return refl if zc > 2.23 else glass
            return seal if any(a < xm < c for a, c in spans) else stripe
        if zc < 2.44:
            return seal
        return roofm

    b = lib.Bm()
    loft(b, ends(-xf, xf, base, sec, 0.22, 0.2, steps=5), cls)
    P = []
    yw = hw - tw / 2 - 0.03
    for w in xw:
        for s in (-1, 1):
            road_wheel(P, b, mt, w, s * yw, r, tw, style="steel", paint="#c9ccd1", nuts=10)
            arch_wall(b, w, s * (yw - tw / 2 - 0.06), r, ra, mt["under"])
            b.cube((w - ra - 0.05, s * (yw - 0.02), 0.34), (0.03, 0.3, 0.3), trim)            # mud flap
    # ---- front: windshield in a black frame, sign, wipers, lamps, grille, bumper, plate, mirrors ----
    fx = xf
    P.append(lib.box((0.04, 2.3, 1.18), (fx + 0.005, 0, 1.9), seal, 0.06))
    P.append(lib.box((0.04, 2.16, 1.06), (fx + 0.02, 0, 1.9), mt["gop"], 0.05))
    P.append(lib.box((0.02, 2.1, 0.2), (fx + 0.04, 0, 2.33), M("#a9bccb", 0.06, 0.25), 0.02))
    b.cube((fx + 0.045, 0, 1.9), (0.02, 0.06, 1.06), seal)
    P.append(lib.box((0.05, 1.86, 0.3), (fx + 0.005, 0, 2.62), seal, 0.03))
    P.append(text(v.get("label", "12 CENTRUM"), (fx + 0.035, 0, 2.62), (math.pi / 2, 0, math.pi / 2), 0.19,
                  M("#ffcf4a", 0.3, emit="#ffb820", strength=2.5), 0.005))
    for s in (-1, 1):
        rod_bm(b, (fx + 0.06, s * 0.55, 1.4), (fx + 0.06, s * 0.2, 2.15), 0.012, mt["seam"])
        b.cone((fx + 0.05, s * 0.55, 1.4), 0.03, 0.025, 0.04, trim, seg=8, rot=R90Y)
        for dy, rr in ((0.0, 0.1), (0.25, 0.08)):
            cy = s * (0.95 - dy)
            P.append(lib.lathe([(rr * 1.2, -0.06), (rr * 1.2, 0.0), (rr * 1.1, 0.02), (rr * 0.98, 0.012), (rr * 0.98, -0.02)],
                               (fx - 0.03, cy, 0.92), chrome, seg=24, rot=R90Y))
            P.append(lib.lathe([(rr * 0.98, -0.02), (rr * 0.9, 0.02), (rr * 0.6, 0.04), (0, 0.045)], (fx - 0.025, cy, 0.92), mt["lamp"],
                               seg=24, rot=R90Y))
        b.uvs((fx + 0.0, s * 1.05, 0.72), 0.05, mt["amber"], seg=10, rings=6, scale=(0.5, 1.4, 0.8))
        b.uvs((xw[0] + ra + 0.25, s * (hw + 0.002), 0.85), 0.05, mt["amber"], seg=10, rings=6, scale=(1.4, 0.25, 0.6))
        # mirror on a curved arm
        P.append(lib.pipe([(fx - 0.2, s * (hw - 0.06), 2.6), (fx + 0.05, s * (hw + 0.08), 2.62), (fx + 0.3, s * 1.32, 2.48)], 0.022, trim))
        P.append(lib.box((0.1, 0.17, 0.36), (fx + 0.3, s * 1.32, 2.25), trim, 0.04))
        b.cube((fx + 0.245, s * 1.32, 2.25), (0.02, 0.14, 0.31), chrome)
    P.append(lib.box((0.05, 1.2, 0.3), (fx + 0.0, 0, 0.92), trim, 0.03))
    for i in range(4):
        b.cube((fx + 0.03, 0, 0.82 + i * 0.065), (0.012, 1.12, 0.022), chrome)
    P.append(lib.lathe([(0.08, 0), (0.078, 0.012), (0.045, 0.025), (0, 0.028)], (fx + 0.005, 0, 1.18), chrome, seg=20, rot=R90Y))
    # bumpers wrapped round both ends + plates
    for front in (True, False):
        xe = xf if front else -xf
        sg = 1 if front else -1
        run = [(xe - sg * 0.55, -(hw + 0.0)), (xe - sg * 0.3, -(hw + 0.0))]
        rc = 0.22
        for i in range(7):
            a = -math.pi / 2 + math.pi / 2 * i / 6
            run.append((xe - sg * rc + sg * (rc + 0.0) * math.cos(a) + sg * 0.0, -(hw - rc) + rc * math.sin(a)))
        run = [(x, y) for x, y in run]
        full = run + [(x, -y) for x, y in reversed(run)]
        if not front:
            full = [(x, -y) for x, y in full]
        sweep(b, [(x, y, 0.53) for x, y in full], rr2(0.14, 0.22, 0.06), trim, taper=0.25)
        px = xe + sg * 0.08
        b.cube((px, 0, 0.53), (0.02, 0.56, 0.14), mt["ink"])
        b.cube((px + sg * 0.006, 0, 0.53), (0.02, 0.52, 0.12), mt["plate"])
        P.append(text("BX-12-NL", (px + sg * 0.018, 0, 0.53), (math.pi / 2, 0, math.pi / 2 * sg), 0.08, mt["ink"], 0.004))
    # ---- rear: window, engine grille, tall lamps, route number ----
    rxp = -xf
    P.append(lib.box((0.04, 2.0, 0.72), (rxp - 0.005, 0, 2.0), seal, 0.05))
    P.append(lib.box((0.04, 1.86, 0.6), (rxp - 0.02, 0, 2.0), mt["gop"], 0.04))
    P.append(lib.box((0.02, 1.8, 0.14), (rxp - 0.04, 0, 2.2), M("#a9bccb", 0.06, 0.25), 0.02))
    for i in range(7):
        b.cube((rxp - 0.015, 0, 0.82 + i * 0.075), (0.03, 1.5, 0.035), trim)
    RB = (0, -math.pi / 2, 0)
    for s in (-1, 1):   # black lamp columns: two red lamps (dark inner ring, bright lens), white reverse, amber, chrome rims
        P.append(lib.box((0.05, 0.21, 0.86), (rxp - 0.005, s * 0.88, 1.0), trim, 0.04))
        for zc, m in ((1.31, mt["tail"]), (1.12, mt["tail"]), (0.92, mt["white"]), (0.73, mt["amber"])):
            c = (rxp - 0.03, s * 0.88, zc)
            P.append(lib.lathe([(0.08, -0.02), (0.08, 0.0), (0.074, 0.012), (0.066, 0.006), (0.066, -0.02)], c, chrome, seg=16, rot=RB))
            if m is mt["tail"]:
                P.append(lib.lathe([(0.066, -0.02), (0.064, 0.008), (0, 0.01)], c, mt["tail2"], seg=16, rot=RB))
                P.append(lib.lathe([(0.046, 0.004), (0.042, 0.02), (0.024, 0.03), (0, 0.033)], c, m, seg=16, rot=RB))
            else:
                P.append(lib.lathe([(0.066, -0.02), (0.06, 0.014), (0.036, 0.026), (0, 0.03)], c, m, seg=16, rot=RB))
    word = v.get("label", "12 CENTRUM").split()[0]
    P.append(lib.box((0.04, max(0.5, 0.115 * len(word) + 0.16), 0.24), (rxp - 0.005, 0, 2.62), seal, 0.02))
    P.append(text(v.get("label", "12 CENTRUM").split()[0], (rxp - 0.03, 0, 2.62), (math.pi / 2, 0, -math.pi / 2), 0.16,
                  M("#ffcf4a", 0.3, emit="#ffb820", strength=2.5), 0.005))
    # ---- roof: AC pod with grilles, hatches ----
    alu = M("#c3c7cd", 0.26, 0.85)
    pod = M("#dcdde0", 0.35, 0.1)
    P.append(lib.box((2.2, 1.5, 0.2), (0.4, 0, zt + 0.12), pod, 0.08))
    for fx_ in (-0.2, 1.0):   # two condenser fans: dark well, chrome ring, guard bars, hub
        b.cone((fx_, 0, zt + 0.222), 0.3, 0.3, 0.012, mt["under"], seg=28)
        P.append(lib.torus(0.31, 0.022, (fx_, 0, zt + 0.226), alu, seg=32, mseg=6))
        for k in range(4):
            a = math.pi / 4 * k
            b.cube((fx_, 0, zt + 0.235), (0.6, 0.016, 0.012), alu, rot=(0, 0, a))
        b.cone((fx_, 0, zt + 0.238), 0.06, 0.045, 0.02, alu, seg=14)
    for s in (-1, 1):         # louvres down the pod sides
        for k in range(7):
            b.cube((-0.4 + 0.26 * k + 0.1, s * 0.752, zt + 0.12), (0.16, 0.012, 0.022), trim)
    for x in (-2.3, 2.6):     # roof hatches on hinges
        P.append(lib.box((0.62, 0.62, 0.07), (x, 0, zt + 0.06), M("#c9cbcf", 0.35, 0.2), 0.025))
        P.append(lib.box((0.5, 0.5, 0.03), (x, 0, zt + 0.1), mt["under"], 0.012))
        for s in (-1, 1):
            b.cube((x - 0.33, s * 0.18, zt + 0.06), (0.05, 0.07, 0.03), alu)
    # ---- side: hopper rails in every window, door rails, side markers, engine louvres, fuel flap ----
    ys = lambda z: hw - 0.06 * (z - 0.54) / (2.64 - 0.54)
    for s, spans in ((-1, win_n), (1, win_p)):
        for a, c in spans:
            b.cube(((a + c) / 2, s * (ys(2.08) + 0.003), 2.08), (c - a - 0.07, 0.014, 0.03), alu)
            b.cube(((a + c) / 2 + 0.05, s * (ys(2.18) + 0.003), 2.18), (0.012, 0.012, 0.18), alu)
        for x in (3.25, 2.05, -0.15, -1.6, -2.95, -3.95):
            if s < 0 and any(da - 0.05 < x < dc + 0.05 for da, dc in doors):
                continue
            b.uvs((x, s * (ys(0.66) + 0.004), 0.66), 0.04, mt["amber"], seg=8, rings=4, scale=(1.3, 0.3, 0.6))
        for k in range(6):
            b.cube((-3.65, s * (ys(0.8 + k * 0.07) + 0.004), 0.8 + k * 0.07), (0.75, 0.016, 0.03), trim)
        b.cube((-3.65, s * (ys(0.97) - 0.002), 0.97), (0.82, 0.012, 0.48), mt["under"])
    for a, c in doors:
        for lo, hi in ((a, (a + c) / 2), ((a + c) / 2, c)):
            b.cube(((lo + hi) / 2, -(ys(1.32) + 0.004), 1.32), (hi - lo - 0.1, 0.016, 0.03), alu)
            b.cube(((lo + hi) / 2, -(ys(0.95) + 0.004), 0.95), (hi - lo - 0.1, 0.016, 0.022), alu)
        b.cube(((a + c) / 2, -(ys(0.43) + 0.03), 0.43), (c - a, 0.1, 0.03), alu)                       # entry step edge
    b.cone((-1.8, ys(0.9) + 0.002, 0.9), 0.09, 0.09, 0.008, mt["seam"], seg=16, rot=R90X)           # fuel flap
    b.cone((-1.8, ys(0.9) + 0.005, 0.9), 0.08, 0.08, 0.008, body, seg=16, rot=R90X)
    # ---- side: route sign by the front door, door rubbers ----
    P.append(lib.box((max(0.5, 0.08 * len(word) + 0.12), 0.03, 0.16), (2.7, -(hw - 0.05), 2.27), seal, 0.01))
    P.append(text(v.get("label", "12 CENTRUM").split()[0], (2.7, -(hw - 0.035), 2.27), (math.pi / 2, 0, 0), 0.11,
                  M("#ffcf4a", 0.3, emit="#ffb820", strength=2.5), 0.003))
    # ---- interior seen through the glass: floor, wall liners, double seats with grab rails, yellow poles, ceiling rails ----
    seat = M(v.get("seat", "#4a6488"), 0.84)
    liner = M("#c9c6bd", 0.7)
    pole = M("#f0bf1c", 0.32, 0.15)
    P.append(lib.box((8.5, 2.2, 0.05), (-0.05, 0, 0.74), mt["cabin"], 0.02))
    for s_ in (-1, 1):
        P.append(lib.box((8.4, 0.03, 0.7), (-0.1, s_ * (hw - 0.1), 1.1), liner, 0.01))
    rows = []
    for s_ in (-1, 1):
        x = -3.85
        while x < 3.1:
            if not (s_ < 0 and any(da - 0.35 < x < dc + 0.2 for da, dc in doors)):
                rows.append((x, s_))
            x += 0.78
    for x, s_ in rows:
        yy = s_ * 0.66
        P.append(lib.box((0.12, 0.84, 0.66), (x, yy, 1.3), seat, 0.045, rot=(0, -0.14, 0)))
        rod_bm(b, (x - 0.1, yy - 0.36, 1.66), (x - 0.1, yy + 0.36, 1.66), 0.018, alu, seg=6)
        for e in (-1, 1):
            rod_bm(b, (x - 0.08, yy + e * 0.36, 1.6), (x - 0.1, yy + e * 0.36, 1.66), 0.014, alu, seg=6)
    for x in (-3.1, -1.55, 0.05, 1.25, 2.3, 3.3):
        for s_ in (-1, 1):
            rod_bm(b, (x, s_ * 0.25, 0.76), (x, s_ * 0.25, 2.78), 0.022, pole, seg=8)
    for s_ in (-1, 1):
        rod_bm(b, (-4.0, s_ * 0.25, 2.62), (3.4, s_ * 0.25, 2.62), 0.02, pole, seg=8)
    P.append(bm_obj(b, "busbody"))
    return lib.join(P, "bus")


# ---------------- bicycle ----------------
def bicycle(v):
    """Dutch city bicycle (reel r5): tube frame with lugs, laced spoked wheels, mudguards with stays, chainring with teeth,
    chain, cranks + pedals, sprung leather saddle, swept-back bars with grips and bell, lamps, rack or front basket"""
    paint = M(v["body"], 0.3, 0.15)
    mt = mats(v["body"])
    chrome, rubber = M("#b9bcc0", 0.42, 0.45), mt["rubber"]   # satin steel: neutral grey, not a sky mirror
    steel = M("#3b3d42", 0.4, 0.8)
    leather = M(v.get("saddle", "#5b3a22"), 0.5)
    grip = M("#3a2518", 0.8)
    b = lib.Bm()
    P = []
    R = 0.355
    RA, FA, BB = (-0.55, 0.0, R), (0.55, 0.0, R), (-0.02, 0.0, 0.3)
    step = v.get("step", False)
    # ---- wheels: tyre, rim channel, 32 laced spokes, hub, nuts ----
    for wx in (RA[0], FA[0]):
        P.append(lib.torus(0.33, 0.024, (wx, 0, R), rubber, rot=R90X, seg=44, mseg=8))
        P.append(lib.lathe([(0.296, -0.012), (0.31, -0.015), (0.31, 0.015), (0.296, 0.012), (0.296, -0.012)], (wx, 0, R), chrome, seg=44,
                           rot=R90X, cap=False))
        P.append(lib.lathe([(0.018, -0.045), (0.032, -0.04), (0.032, -0.032), (0.016, -0.025), (0.016, 0.025), (0.032, 0.032), (0.032, 0.04),
                            (0.018, 0.045)], (wx, 0, R), chrome, seg=16, rot=R90X))
        for k in range(32):
            s = 1 if k % 2 else -1
            ah = TAU * k / 32
            ar = ah + (0.32 if (k // 2) % 2 else -0.32)
            rod_bm(b, (wx + 0.028 * math.cos(ah), s * 0.034, R + 0.028 * math.sin(ah)), (wx + 0.297 * math.cos(ar), s * 0.006, R + 0.297 * math.sin(ar)),
                   0.0026, chrome, seg=4)
        for s in (-1, 1):
            b.cone((wx, s * 0.056, R), 0.012, 0.012, 0.014, chrome, seg=6, rot=R90X)
    # ---- frame ----
    tubes = [(BB, (-0.165, 0, 0.84), 0.02), ((0.47, 0, 0.72), (0.435, 0, 0.86), 0.027)]
    if step:
        P.append(lib.pipe([(0.45, 0, 0.8), (0.32, 0, 0.62), (0.13, 0, 0.38), (-0.02, 0, 0.31)], 0.022, paint))
        P.append(lib.pipe([(0.465, 0, 0.73), (0.33, 0, 0.56), (0.08, 0, 0.42), (-0.1, 0, 0.56)], 0.017, paint))
    else:
        tubes += [((-0.158, 0, 0.815), (0.44, 0, 0.825), 0.018), (BB, (0.462, 0, 0.74), 0.022)]
    for p, q, rr in tubes:
        rod_bm(b, p, q, rr, paint, seg=12)
    for s in (-1, 1):
        rod_bm(b, (BB[0], s * 0.03, BB[2]), (RA[0] + 0.02, s * 0.055, RA[2]), 0.012, paint, seg=8)
        rod_bm(b, (-0.17, s * 0.022, 0.8), (RA[0] + 0.02, s * 0.055, RA[2] + 0.01), 0.011, paint, seg=8)
        b.cube((RA[0], s * 0.05, RA[2]), (0.05, 0.012, 0.03), paint)                                       # dropout
        P.append(lib.pipe([(0.468, s * 0.035, 0.71), (0.49, s * 0.048, 0.6), (0.512, s * 0.05, 0.47), (0.55, s * 0.05, 0.358)], 0.013, paint))
    b.cone(BB, 0.03, 0.03, 0.08, paint, seg=14, rot=R90X)                                                   # bottom bracket shell
    for p in ((-0.165, 0, 0.84), (0.435, 0, 0.86), (0.47, 0, 0.72)):
        b.uvs(p, 0.03, paint, seg=10, rings=6)                                                               # lugs
    for z in (0.71, 0.87):
        b.cone((0.47 - (z - 0.72) * 0.25, 0, z), 0.031, 0.031, 0.015, chrome, seg=14, rot=(0, -0.25, 0))    # headset cups
    b.cube((0.468, 0, 0.705), (0.05, 0.12, 0.03), paint)                                                     # fork crown
    # ---- mudguards + stays ----
    gw_, bow, th = 0.031, 0.011, 0.005
    vs = [gw_ * (2 * k / 6 - 1) for k in range(7)]
    guard_sec = [(-bow * (1 - (q / gw_) ** 2), q) for q in vs] + [(-bow * (1 - (q / gw_) ** 2) + th, q) for q in reversed(vs)]
    for wx, a0, a1 in ((FA[0], -0.3, 2.55), (RA[0], 0.3, 3.55)):
        n = 34
        arc = [(wx + 0.371 * math.cos(a0 + (a1 - a0) * k / n), 0.0, R + 0.371 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
        sweep(b, arc, guard_sec, paint if v.get("guards") != "black" else steel, up=(0, 1, 0))
        for a in (a0 + 0.25, a1 - 0.25):
            for s in (-1, 1):
                rod_bm(b, (wx, s * 0.045, R), (wx + 0.369 * math.cos(a), s * 0.03, R + 0.369 * math.sin(a)), 0.0035, chrome, seg=4)
    # ---- drivetrain on the right (-Y): chainring + teeth + spider, cranks, pedals, cog, chain ----
    yc = -0.07
    P.append(lib.lathe([(0.084, -0.004), (0.1, -0.004), (0.1, 0.004), (0.084, 0.004), (0.084, -0.004)], (BB[0], yc, BB[2]), chrome, seg=36,
                       rot=R90X, cap=False))
    for k in range(36):
        a = TAU * k / 36
        b.cube((BB[0] + 0.104 * math.cos(a), yc, BB[2] + 0.104 * math.sin(a)), (0.009, 0.006, 0.01), chrome, rot=(0, -a, 0))
    for k in range(5):
        a = TAU * k / 5 + 0.4
        b.cube((BB[0] + 0.045 * math.cos(a), yc, BB[2] + 0.045 * math.sin(a)), (0.085, 0.008, 0.018), chrome, rot=(0, -a, 0))
    for s, ang in ((-1, -0.9), (1, -0.9 + math.pi)):
        ex, ez = BB[0] + 0.17 * math.cos(ang), BB[2] + 0.17 * math.sin(ang)
        rod_bm(b, (BB[0], s * 0.08, BB[2]), (ex, s * 0.08, ez), 0.012, chrome, seg=8)
        b.cube((ex, s * 0.14, ez), (0.09, 0.1, 0.025), rubber)
        b.cube((ex, s * 0.14, ez), (0.1, 0.11, 0.012), chrome)
    P.append(lib.lathe([(0.03, -0.004), (0.045, -0.004), (0.045, 0.004), (0.03, 0.004), (0.03, -0.004)], (RA[0], yc, RA[2]), chrome, seg=20,
                       rot=R90X, cap=False))
    for (p, q) in (((BB[0], yc, BB[2] + 0.1), (RA[0], yc, RA[2] + 0.044)), ((BB[0], yc, BB[2] - 0.1), (RA[0], yc, RA[2] - 0.044))):
        rod_bm(b, p, q, 0.0055, steel, seg=6)
        n = 16
        for i in range(n):
            t = (i + 0.5) / n
            c = Vector(p).lerp(Vector(q), t)
            d = Vector(q) - Vector(p)
            ang = math.atan2(d.z, d.x)
            b.cube(tuple(c), (0.016, 0.012, 0.011), steel, rot=(0, -ang, 0))
    if v.get("guard"):   # hockey-stick chain guard: outer plate round the chainring and along the top run, flange over the chain
        gy, gr = -0.092, 0.128
        path = [(BB[0] + gr * math.cos(a), gy, BB[2] + gr * math.sin(a)) for a in (-0.55 + 2.25 * k / 10 for k in range(11))]
        x0, z0 = path[-1][0], path[-1][2]
        x1, z1 = RA[0] + 0.07, RA[2] + 0.075
        path += [(x0 + (x1 - x0) * k / 5, gy, z0 + (z1 - z0) * k / 5) for k in range(1, 6)]
        sweep(b, path, [(u, q) for u, q in rr2(0.052, 0.006, 0.0025, n=1)], paint, up=(0, 1, 0), taper=0.12)
        sweep(b, path[3:], [(u - 0.03, q + 0.016) for u, q in rr2(0.007, 0.036, 0.003, n=1)], paint, up=(0, 1, 0), taper=0.1)
    # ---- saddle on springs, seat post ----
    rod_bm(b, (-0.165, 0, 0.84), (-0.19, 0, 0.93), 0.013, chrome, seg=10)
    b.cube((-0.2, 0, 0.932), (0.05, 0.03, 0.02), chrome)
    sw = pchip([(-0.33, 0.07), (-0.3, 0.092), (-0.25, 0.095), (-0.19, 0.072), (-0.14, 0.036), (-0.08, 0.026), (-0.06, 0.02)])
    stz = pchip([(-0.33, 0.978), (-0.27, 0.982), (-0.2, 0.973), (-0.12, 0.972), (-0.06, 0.976)])

    def ssec(x, d):
        h = sw(x) - d
        return rsec(h, h - 0.01, stz(x) - 0.05 + d, stz(x) - d, 0.01, 0.028, crown=0.007)
    loft(b, ends(-0.33, -0.06, xs_merge(-0.33, -0.06, 0.018, []), ssec, 0.022, 0.016, steps=3),
         lambda k, *a: mt["under"] if k == "bot" else leather)
    for s in (-1, 1):   # rivets on the cantle + rails under the nose
        b.uvs((-0.333, s * 0.05, 0.955), 0.008, chrome, seg=8, rings=4)
        rod_bm(b, (-0.08, 0.0, 0.93), (-0.2, s * 0.03, 0.93), 0.004, chrome, seg=4)
    for s in (-1, 1):
        for i in range(3):
            P.append(lib.torus(0.016, 0.004, (-0.28, s * 0.05, 0.9 + i * 0.013), chrome, seg=12, mseg=4))
        rod_bm(b, (-0.2, s * 0.02, 0.93), (-0.28, s * 0.05, 0.935), 0.004, chrome, seg=4)
    # ---- bars: stem, swept-back bar, grips, levers, bell ----
    rod_bm(b, (0.435, 0, 0.86), (0.428, 0, 0.925), 0.014, chrome, seg=10)
    bar = [(0.28, -0.232, 0.948), (0.36, -0.198, 0.944), (0.422, -0.09, 0.926), (0.43, 0.0, 0.922), (0.422, 0.09, 0.926), (0.36, 0.198, 0.944),
           (0.28, 0.232, 0.948)]
    P.append(lib.pipe(bar, 0.011, chrome))
    for s in (-1, 1):
        rod_bm(b, (0.345, s * 0.205, 0.946), (0.272, s * 0.234, 0.949), 0.017, grip, seg=10)
        rod_bm(b, (0.36, s * 0.19, 0.935), (0.31, s * 0.22, 0.925), 0.004, chrome, seg=4)
    P.append(lib.lathe([(0.026, 0), (0.025, 0.012), (0.018, 0.022), (0, 0.026)], (0.41, 0.1, 0.932), chrome, seg=16))
    # ---- lamps, reflector, dynamo, kickstand ----
    P.append(lib.lathe([(0.0, -0.06), (0.03, -0.05), (0.04, -0.01), (0.042, 0.0)], (0.535, 0, 0.74), chrome, seg=16, rot=R90Y))
    P.append(lib.lathe([(0.038, 0.0), (0.03, 0.012), (0, 0.016)], (0.535, 0, 0.74), mt["lamp"], seg=16, rot=R90Y))
    rod_bm(b, (0.48, 0, 0.74), (0.5, 0, 0.74), 0.008, chrome)
    b.cone((0.53, 0.06, 0.5), 0.018, 0.012, 0.07, chrome, seg=10, rot=(0, -0.25, 0))
    rod_bm(b, (-0.07, -0.04, 0.28), (-0.22, -0.15, 0.012), 0.009, steel, seg=6)
    b.cube((-0.225, -0.155, 0.008), (0.04, 0.03, 0.012), steel)
    if not v.get("basket"):
        # rear rack: rails, slats, stays + rear lamp
        for s in (-1, 1):
            rod_bm(b, (-0.17, s * 0.075, 0.79), (-0.8, s * 0.075, 0.79), 0.008, chrome, seg=6)
            rod_bm(b, (-0.78, s * 0.075, 0.79), (RA[0] + 0.01, s * 0.06, RA[2] + 0.01), 0.007, chrome, seg=6)
            rod_bm(b, (-0.5, s * 0.075, 0.79), (RA[0] + 0.01, s * 0.06, RA[2] + 0.01), 0.006, chrome, seg=6)
        for x in (-0.3, -0.45, -0.6, -0.75):
            rod_bm(b, (x, -0.08, 0.792), (x, 0.08, 0.792), 0.006, chrome, seg=6)
        P.append(lib.box((0.04, 0.09, 0.05), (-0.82, 0, 0.775), mt["tail"], 0.015))
    else:
        b.cube((-0.75, 0, 0.62), (0.025, 0.05, 0.04), mt["tail"])
        # front carrier + woven basket
        bx, by, bz0, bh = 0.67, 0.0, 0.74, 0.21
        for s in (-1, 1):
            rod_bm(b, (0.47, s * 0.03, 0.72), (bx - 0.08, s * 0.08, bz0), 0.007, chrome, seg=6)
            rod_bm(b, (FA[0], s * 0.055, R), (bx + 0.08, s * 0.08, bz0), 0.007, chrome, seg=6)
        wick, wick2 = M("#c99a58", 0.82), M("#93652f", 0.86)
        b.cube((bx, by, bz0 + 0.008), (0.27, 0.31, 0.016), wick2)
        per = rr2(0.3, 0.34, 0.06, n=3)
        cum = [0.0]
        for p, q in zip(per, per[1:] + per[:1]):
            cum.append(cum[-1] + math.dist(p, q))
        N = 30
        ring = []
        for i in range(N):
            t = cum[-1] * i / N
            j = max(k for k in range(len(per)) if cum[k] <= t)
            p, q = per[j], per[(j + 1) % len(per)]
            f = (t - cum[j]) / max(cum[j + 1] - cum[j], 1e-6)
            ring.append((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f))
        for (u, w) in ring:
            b.cube((bx + u, by + w, bz0 + bh / 2), (0.011, 0.011, bh), wick2)
        rows = 6
        for rI in range(rows):
            z = bz0 + 0.03 + (bh - 0.05) * rI / (rows - 1)
            path = []
            for i, (u, w) in enumerate(ring + ring[:1]):
                n2 = math.hypot(u, w) or 1.0
                k = 0.006 * (1 if (i + rI) % 2 else -1)
                path.append((bx + u + u / n2 * k, by + w + w / n2 * k, z))
            sweep(b, path, [(-0.004, -0.013), (0.004, -0.013), (0.004, 0.013), (-0.004, 0.013)], wick if rI % 2 else wick2, caps=False)
        top = [(bx + u * 1.02, by + w * 1.02, bz0 + bh) for u, w in ring + ring[:2]]
        sweep(b, top, rr2(0.024, 0.024, 0.011, n=2), wick, caps=False)
    P.append(bm_obj(b, "bike"))
    return lib.join(P, "bike")


# ---------------- vintage car ----------------
def vintage(v):
    """1930s-40s rounded car (reel v05/v15 era): narrow body with long hood, rounded cabin with split windscreen,
    separate pontoon fenders over whitewall wheels, running boards, tall chrome grille, bullet lamps on stalks,
    blade bumpers with overriders, horns, spare wheel on the tail"""
    mt = mats(v["body"])
    body, glass, seal, seam, trim, chrome = mt["body"], mt["glass"], mt["seal"], mt["seam"], mt["trim"], mt["chrome"]
    xf, xr = 1.95, -1.98
    xw = (1.22, -1.28)
    r, tw = 0.36, 0.18
    ztl = pchip([(xr, 0.64), (-1.6, 0.94), (-1.0, 1.05), (0.55, 1.06), (1.4, 1.02), (xf, 0.96)])
    hwl = pchip([(xr, 0.5), (-1.3, 0.66), (0.55, 0.64), (1.3, 0.47), (xf, 0.37)])
    ztg = pchip([(-1.78, 0.98), (-1.5, 1.28), (-1.05, 1.56), (-0.55, 1.67), (0.12, 1.66), (0.3, 1.54), (0.62, 1.0)])
    wins = [(-0.34, 0.26), (-1.12, -0.44)]
    ws, rw = (0.31, 0.6), (-1.6, -1.34)
    seams = [0.4, -0.38]
    keys = []
    for sx in seams:
        keys += [sx - 0.007, sx + 0.007]
    base = xs_merge(xr, xf, 0.1, keys)

    def sec_l(x, d):
        h = hwl(x) - d
        return rsec(h, h - 0.02, 0.42 + d, ztl(x) - d, 0.08 - d, 0.17 - d, side_z=(0.62, 0.66), crown=0.03)

    def cls_l(kind, x0, x1, yc, zc):
        xm = (x0 + x1) / 2
        if kind == "bot":
            return mt["under"]
        if kind == "top" and -1.76 < xm < 0.6:
            return mt["cabin"]
        if kind in ("side", "barc", "tarc0", "tarc") and any(abs(xm - s) < 0.008 for s in seams):
            return seam
        return body

    b = lib.Bm()
    loft(b, ends(xr, xf, base, sec_l, 0.24, 0.12), cls_l)
    gkeys = []
    for a, c in wins:
        gkeys += [a - 0.016, a, c, c + 0.016]
    for a, c in (ws, rw):
        gkeys += [a - 0.016, a, c, c + 0.016]
    g0, g1 = -1.78, 0.62
    refl = mt["refl"]

    def sec_g(x, d):
        hb = hwl(x) - 0.06
        return rsec(hb, hb - 0.17, ztl(x) - 0.07, ztg(x) - d, 0.01, 0.22, crown=0.045, side_z=[ztg(x) - 0.3])

    def cls_g(kind, x0, x1, yc, zc):
        """body-colour window frames with a thin black rubber seal (chrome frames mirrored the sky as cyan outlines)"""
        xm = (x0 + x1) / 2
        if kind == "side":
            if any(a < xm < c for a, c in wins):
                return refl if zc > ztg(xm) - 0.302 else glass
            if any(a - 0.017 < xm < c + 0.017 for a, c in wins):
                return seal
            return body
        if kind == "tarc0" and any(a - 0.017 < xm < c + 0.017 for a, c in wins):
            return seal
        if kind == "top":
            if ws[0] < xm < ws[1]:
                return refl if xm < ws[0] + 0.07 else glass
            if rw[0] < xm < rw[1]:
                return refl if xm > rw[1] - 0.06 else glass
            if ws[0] - 0.017 < xm < ws[1] + 0.017 or rw[0] - 0.017 < xm < rw[1] + 0.017:
                return seal
        if kind == "tarcN" and (ws[0] - 0.017 < xm < ws[1] + 0.017 or rw[0] - 0.017 < xm < rw[1] + 0.017):
            return seal
        return body

    loft(b, ends(g0, g1, xs_merge(g0, g1, 0.09, gkeys, tol=0.015), sec_g, 0.0, 0.0), cls_g)

    def gz(x, y):
        hb = hwl(x) - 0.06
        return ztg(x) + 0.045 * max(0.0, 1 - (y / (hb - 0.17)) ** 2)

    # split screen divider (body colour, like the frames)
    P = [lib.pipe([(x, 0, gz(x, 0) + 0.006) for x in (ws[0] - 0.02 + (ws[1] - ws[0] + 0.04) * k / 6 for k in range(7))], 0.015, body)]
    # cabin: leather bench seats, dash, big thin wheel
    mt2 = dict(mt, seat=M("#7a3f26", 0.55), seat2=M("#5a2c1a", 0.6))
    cabin(P, b, dict(seats=(-0.28, -1.22), xg=(g0, g1), tumble=0.17, rtg=0.22, gin=0.06, seams=[0.4, -0.38], ws=ws, shape="vintage"), mt2, ztl, hwl, ztg, False)
    # ---- fenders (constant-thickness pontoon bands over the wheels) + running boards ----
    fy = 0.78

    def fender(xa, xb, prof):
        zt = pchip(prof)
        xs = xs_merge(xa, xb, 0.05, [])

        def sec(x, d):
            top = zt(x) - d
            return rsec(0.17 - d, 0.13 - d, top - 0.12 + d * 0.3, top, 0.03, 0.1 - d, crown=0.02, cy=0.0)
        out = []
        for s in (-1, 1):
            st = [(x, [(y + s * fy, z) for y, z in pts], ek) for x, pts, ek in ends(xa, xb, xs, sec, 0.06, 0.08, steps=4)]
            loft(b, st, lambda *a: body)
        return out

    fender(xw[0] - 0.78, xw[0] + 0.62, [(xw[0] - 0.78, 0.55), (xw[0] - 0.4, 0.86), (xw[0], 0.95), (xw[0] + 0.36, 0.86), (xw[0] + 0.62, 0.6)])
    fender(xw[1] - 0.62, xw[1] + 0.58, [(xw[1] - 0.62, 0.56), (xw[1] - 0.34, 0.86), (xw[1], 0.93), (xw[1] + 0.34, 0.84), (xw[1] + 0.58, 0.55)])
    for s in (-1, 1):
        P0 = (xw[1] + 0.5, xw[0] - 0.7)
        P_ = (P0[1] - P0[0])
        b.cube(((P0[0] + P0[1]) / 2, s * fy, 0.47), (P_, 0.26, 0.05), body)
        b.cube(((P0[0] + P0[1]) / 2, s * fy, 0.5), (P_ - 0.04, 0.22, 0.012), mt["rubber"])
        for k in range(4):
            b.cube(((P0[0] + P0[1]) / 2, s * (fy - 0.075 + k * 0.05), 0.508), (P_ - 0.08, 0.012, 0.008), chrome)
    for xx in xw:
        for s in (-1, 1):
            road_wheel(P, b, mt, xx, s * 0.76, r, tw, style="vintage", paint=v["body"], white=True, nuts=5)
            b.sector((xx, s * 0.6, r), 0.002, 0.45, -0.1, math.pi + 0.1, 0.02, mt["under"], seg=16)
    # ---- grille, hood strip, louvres, ornament ----
    P.append(lib.box((0.07, 0.46, 0.5), (xf - 0.03, 0, 0.7), chrome, 0.06))
    P.append(lib.box((0.07, 0.38, 0.42), (xf - 0.01, 0, 0.7), mt["under"], 0.04))
    for i in range(9):
        b.cube((xf + 0.03, -0.16 + i * 0.04, 0.7), (0.014, 0.012, 0.4), chrome)
    P.append(lib.pipe([(x, 0, ztl(x) + 0.03 + 0.004) for x in (0.65, 1.0, 1.4, 1.75, xf - 0.06)], 0.012, chrome))
    P.append(lib.lathe([(0.025, 0), (0.02, 0.04), (0.008, 0.08), (0, 0.1)], (xf - 0.06, 0, ztl(xf) - 0.02), chrome, seg=12, rot=(0, math.radians(70), 0)))
    for s in (-1, 1):
        for k in range(5):
            x = 0.95 + k * 0.1
            b.cube((x, s * (hwl(x) + 0.003), 0.9), (0.06, 0.012, 0.012), chrome)
            b.cube((x, s * (hwl(x) + 0.001), 0.86), (0.06, 0.012, 0.012), seam)
        # bullet headlamps on stalks
        lx, ly, lz = xw[0] + 0.2, s * 0.6, 1.0
        P.append(lib.lathe([(0.0, -0.24), (0.05, -0.2), (0.095, -0.1), (0.11, -0.02), (0.112, 0.0)], (lx, ly, lz), body, seg=24, rot=R90Y))
        P.append(lib.torus(0.11, 0.014, (lx, ly, lz), chrome, rot=R90Y, seg=24, mseg=6))
        P.append(lib.lathe([(0.1, 0.0), (0.09, 0.02), (0.05, 0.035), (0, 0.04)], (lx, ly, lz), mt["lamp"], seg=24, rot=R90Y))
        rod_bm(b, (lx - 0.1, ly, lz - 0.08), (lx - 0.12, ly * 1.05, 0.86), 0.016, chrome)
        # horns
        P.append(lib.lathe([(0.012, -0.18), (0.015, -0.05), (0.04, 0.0), (0.042, 0.005)], (xf + 0.05, s * 0.3, 0.6), chrome, seg=16, rot=R90Y, cap=False))
        # door handle + hinges, side lamps
        b.uvs((-0.25, s * (hwl(-0.25) + 0.002), 0.95), 0.045, chrome, seg=10, rings=6, scale=(1.5, 0.35, 0.4))
        for hz in (0.65, 0.92):
            b.cone((0.42, s * (hwl(0.42) + 0.005), hz), 0.014, 0.014, 0.07, chrome, seg=8)
        P.append(lib.lathe([(0.0, -0.06), (0.04, -0.04), (0.045, 0.0), (0, 0.01)], (xw[1] - 0.48, s * fy, 0.7), mt["tail"], seg=16,
                           rot=(0, -math.pi / 2, 0)))
    # ---- bumpers (chrome blades with overriders on brackets) ----
    for xe, sg in ((xf + 0.14, 1), (xr - 0.12, -1)):
        P.append(lib.box((0.07, 1.62, 0.11), (xe, 0, 0.5), chrome, 0.035))
        for s in (-1, 1):
            P.append(lib.box((0.09, 0.07, 0.24), (xe + sg * 0.02, s * 0.42, 0.53), chrome, 0.03))
            rod_bm(b, (xe - sg * 0.04, s * 0.38, 0.5), (xe - sg * 0.3, s * 0.38, 0.5), 0.018, trim)
    # plates, standing on the bumper blades (front and rear)
    for xp, sg in ((xf + 0.19, 1), (xr - 0.175, -1)):
        b.cube((xp, 0, 0.605), (0.02, 0.4, 0.11), mt["ink"])
        b.cube((xp + sg * 0.006, 0, 0.605), (0.02, 0.37, 0.09), M("#f4f1e8", 0.4))
        P.append(text("AB-34", (xp + sg * 0.017, 0, 0.605), (math.pi / 2, 0, sg * math.pi / 2), 0.065, mt["ink"], 0.004))
    # ---- tail: spare wheel, boot handle, wipers ----
    sx = xr - 0.06
    P.append(lib.lathe([(0.22, -0.07), (0.27, -0.09), (0.32, -0.07), (0.33, 0.0), (0.32, 0.07), (0.27, 0.09), (0.22, 0.07), (0.22, -0.07)],
                       (sx, 0, 0.82), mt["rubber"], seg=32, rot=(0, -math.pi / 2, 0), cap=False))
    P.append(lib.lathe([(0.24, -0.06), (0.25, 0.05), (0.18, 0.09), (0.1, 0.11), (0, 0.12)], (sx, 0, 0.82), body, seg=32, rot=(0, -math.pi / 2, 0)))
    P.append(lib.lathe([(0.09, 0.0), (0.08, 0.03), (0.04, 0.05), (0, 0.055)], (sx - 0.11, 0, 0.82), chrome, seg=20, rot=(0, -math.pi / 2, 0)))
    for py in (-0.3, 0.05):
        x0 = ws[1] - 0.04
        rod_bm(b, (x0, py, gz(x0, py) + 0.015), (x0 - 0.12, py + 0.25, gz(x0 - 0.12, py + 0.25) + 0.015), 0.007, seam)
    P.append(bm_obj(b, "vintage"))
    return lib.join(P, "car")


ROAD = {
    "car_hatch_red": (car, dict(body="#d0302b", len=3.4, shape="hatch", rim="cover", face="oval", tags=["day", "town", "street"], what="small red hatchback car")),
    "car_hatch_teal": (car, dict(body="#2aa3b0", len=3.4, shape="hatch", rim="alloy", face="swept", rails=True, tags=["day", "town", "golden"], what="teal hatchback car")),
    "car_sedan_blue": (car, dict(body="#3c63b8", len=4.3, cab=0.5, shape="sedan", rim="alloy", face="rect", tags=["day", "city", "night"], what="blue sedan car")),
    "car_taxi_yellow": (car, dict(body="#f1c232", len=4.2, cab=0.5, shape="sedan", rim="cover", face="quad", sign=True, stripe="#1b1b1b", checker=True, band=(0.6, 0.74),
                                  bumper="trim", tags=["city", "night", "day"], what="yellow taxi with roof sign")),
    "car_police": (car, dict(body="#f3f4f6", len=4.3, cab=0.5, shape="sedan", rim="steel", face="police", siren=True, stripe="#1d3f8c", band=(0.5, 0.78), bumper="trim",
                             tags=["city", "night", "chase"], what="white police car, blue stripe, siren lights")),
    "car_vintage_red": (vintage, dict(body="#8e1f22", len=4.0, cab=0.42, cab_x=-0.4, h=1.6, tags=["snow", "town", "1940s"], what="1930s-40s rounded red car")),
    "van_white": (car, dict(body="#f1f1ee", len=4.6, cab=0.85, cab_x=-0.2, h=2.1, shape="van", rim="steel", rim_paint="#c9ccd1", stripe="#d23a2f", logo=True, tags=["day", "town", "delivery"], what="white delivery van")),
    "van_yellow": (car, dict(body="#f2b632", len=4.6, cab=0.85, cab_x=-0.2, h=2.1, shape="van", rim="steel", stripe="#2a2a2a", rack=True,
                             tags=["day", "construction"], what="yellow work van")),
    "bus_red": (bus, dict(body="#c9302c", tags=["day", "town", "city"], what="red city bus with lit destination sign")),
    "bus_blue": (bus, dict(body="#2c5ea8", label="21 STATION", seat="#b8452f", tags=["day", "town"], what="blue bus")),
    "bike_black": (bicycle, dict(body="#1f1f22", tags=["day", "town"], what="black city bicycle")),
    "bike_basket": (bicycle, dict(body="#3a7d5a", basket=True, step=True, guard=True, tags=["day", "town", "golden"], what="green bicycle with a front basket")),
}


FAMILIES = {"road": ROAD}
WORDS = {"tank": ["tank", "tanks", "panzer", "armour", "armored"], "plane": ["plane", "aeroplane", "airplane", "biplane", "triplane", "aircraft", "fighter", "jahaz"],
         "car": ["car", "cars", "gaadi", "automobile", "taxi", "police"], "van": ["van", "truck", "delivery"], "bus": ["bus", "coach"],
         "bike": ["bicycle", "bike", "cycle", "saikil"], "boat": ["boat", "boats", "naav", "fishing"], "warship": ["ship", "warship", "navy", "destroyer", "fleet"],
         "buoy": ["buoy", "marker"], "capsule": ["capsule", "spaceship", "space"], "rocket": ["rocket", "launch"], "heli": ["helicopter", "chopper"],
         "bomber": ["bomber", "plane", "aircraft"], "czech": ["hedgehog", "barrier", "obstacle"], "field": ["cannon", "gun", "artillery"]}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    fams = list(FAMILIES)
    for fam in fams:
        recs = []
        for vid, (build, v) in FAMILIES[fam].items():
            if only and vid not in only:
                continue
            lib.reset()
            o = build(v)
            words = v.get("words") or WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
