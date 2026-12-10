"""MILITARY family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_military.py -- [--only ids] [--preview DIR]

Reel-quality pass (reel r3, v10, v12): tanks with segmented tracks (links, pads, grousers, guide horns), rubber-tyred road
wheels with bolted hubs, toothed sprockets, spoked idlers, return rollers, bogies + leaf springs, fenders with mudflaps,
stepped hulls with bolt rows, hatches with hinges and handles, visors, MG ball mounts, headlamps, tools, tow cables,
mufflers, turrets with mantlets, cupolas with vision blocks, stowage bins, antennas, markings. Hedgehogs are three
L-section beams with gusset plates, hex bolts and rivets; field guns have wooden artillery wheels, riveted shields,
recoil cylinders, breech, hand wheels, sight and split trails with spades.
X = length (front +X), Y = side (+Y = vehicle left), Z = up.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh
import bpy
import lib
from mathutils import Euler, Matrix, Vector

M = lib.mat
PI = math.pi
rad = math.radians
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
DARK, STEEL, GLASS = dict(color="#24262a", rough=0.6, metal=0.3), dict(color="#b9bcc0", rough=0.3, metal=0.9), dict(color="#1e2b38", rough=0.12, metal=0.2)


def text(s, loc, rot, size, m, ext=0.01):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = s, size, ext, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(m)
    return t


def shade(h, k):
    h = h.lstrip("#")
    return "#" + "".join(f"{max(0, min(255, int(int(h[i : i + 2], 16) * k))):02x}" for i in (0, 2, 4))


def mix(a, b, t):
    """colour a -> b by t (hex)"""
    a, b = a.lstrip("#"), b.lstrip("#")
    return "#" + "".join(f"{round(int(a[i : i + 2], 16) * (1 - t) + int(b[i : i + 2], 16) * t):02x}" for i in (0, 2, 4))


DUST = "#8d7d63"  # road dust on the running gear and lower hull (kit: rough >= 0.6 = no clear coat = matte)


# ---------------- fast part builder (no normal recalculation: every part is wound outward by construction) ----------------
_AX = {
    "z": Matrix.Identity(4),
    "-z": Matrix.Rotation(PI, 4, "X"),
    "x": Matrix.Rotation(PI / 2, 4, "Y"),
    "-x": Matrix.Rotation(-PI / 2, 4, "Y"),
    "y": Matrix.Rotation(-PI / 2, 4, "X"),
    "-y": Matrix.Rotation(PI / 2, 4, "X"),
}


def _rm(axis):
    """rotation taking local +Z to the axis ('x', '-y', ... or a vector)"""
    if isinstance(axis, str):
        return _AX[axis]
    d = Vector(axis).normalized()
    return Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()


class K(lib.Bm):
    def obj(self, name):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        return o

    def box(self, loc, size, m, rot=(0, 0, 0)):
        self.cube(loc, size, m, rot)

    def beam(self, p1, p2, w, h, m, up=(0, 0, 1)):
        """square bar from p1 to p2, cross-section w (side) x h (toward 'up')"""
        a, b = Vector(p1), Vector(p2)
        d = b - a
        x = d.normalized()
        u = Vector(up)
        if abs(u.normalized().dot(x)) > 0.98:
            u = Vector((1, 0, 0)) if abs(x.x) < 0.9 else Vector((0, 1, 0))
        y = u.cross(x).normalized()
        z = x.cross(y)
        R = Matrix((x, y, z)).transposed().to_4x4()
        mx = Matrix.Translation((a + b) / 2) @ R @ Matrix.Diagonal((d.length, w, h, 1))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mx)
        self._paint(res["verts"], m, smooth=False)

    def lathe(self, prof, loc, m, seg=16, axis="z", scale=(1, 1, 1), smooth=True):
        """surface of revolution; prof = [(r, a[, 'h'])] counter-clockwise in the (r right, a up) plane (up the outside, in
        across the top) so faces point out. 'h' = hard edge at that point. Flat annuli are flat-shaded."""
        mx = Matrix.Translation(loc) @ _rm(axis) @ Matrix.Diagonal((*scale, 1))
        bm = self.bm

        def ring(r, a):
            if r <= 1e-6:
                return [bm.verts.new(mx @ Vector((0, 0, a)))]
            return [bm.verts.new(mx @ Vector((r * math.cos(2 * PI * i / seg), r * math.sin(2 * PI * i / seg), a))) for i in range(seg)]

        rings = []
        for n_, p in enumerate(prof):
            rr = ring(p[0], p[1])
            hard = len(p) > 2 and len(rr) > 1 and 0 < n_ < len(prof) - 1
            rings.append((rr, ring(p[0], p[1]) if hard else rr))
        k = self._mi(m)
        for i0 in range(len(prof) - 1):
            A, B = rings[i0][1], rings[i0 + 1][0]
            sm = smooth and abs(prof[i0 + 1][1] - prof[i0][1]) > 1e-6
            if len(A) == 1 and len(B) == 1:
                continue
            for i in range(seg):
                j = (i + 1) % seg
                vs = (A[0], B[j], B[i]) if len(A) == 1 else (A[i], A[j], B[0]) if len(B) == 1 else (A[i], A[j], B[j], B[i])
                f = bm.faces.new(vs)
                f.material_index = k
                f.smooth = sm

    def cyl(self, loc, r, h, m, axis="z", seg=12, r2=None, smooth=True):
        r2 = r if r2 is None else r2
        self.lathe([(0, -h / 2), (r, -h / 2, "h"), (r2, h / 2, "h"), (0, h / 2)], loc, m, seg, axis, smooth=smooth)

    def ring(self, loc, R, rr, m, axis="z", seg=16, mseg=6):
        """torus (a lathed circle)"""
        self.lathe([(R + rr * math.cos(2 * PI * i / mseg - PI / 2), rr * math.sin(2 * PI * i / mseg - PI / 2)) for i in range(mseg + 1)], loc, m, seg, axis)

    def rivet(self, p, n, r, m, seg=6):
        self.lathe([(r, -r * 0.25), (r * 0.78, r * 0.38), (0, r * 0.58)], p, m, seg, tuple(n))

    def bolt(self, p, n, r, m):
        """hex bolt head with a washer"""
        self.lathe(
            [(r * 1.35, -r * 0.1), (r * 1.35, r * 0.12, "h"), (r * 0.95, r * 0.12, "h"), (r * 0.95, r * 0.6, "h"), (0, r * 0.6)],
            p,
            m,
            6,
            tuple(n),
            smooth=False,
        )

    def closed(self, fn, *a, **kw):
        """run a lib.Bm part builder whose winding is not guaranteed, then orient just its (closed) faces outward"""
        before = set(self.bm.faces)
        fn(*a, **kw)
        bmesh.ops.recalc_face_normals(self.bm, faces=[f for f in self.bm.faces if f not in before])

    def rivets(self, p1, p2, n, r, m, normal, hexb=False):
        a, b = Vector(p1), Vector(p2)
        for i in range(n):
            q = tuple(a.lerp(b, (i + 0.5) / n))
            (self.bolt if hexb else self.rivet)(q, normal, r, m)


class Fr:
    """local frame (centre + Euler rotation) for parts on sloped or turned plates"""

    def __init__(self, c, rot=(0, 0, 0)):
        self.c, self.rot, self.R = Vector(c), rot, Euler(rot).to_matrix()

    def p(self, x, y, z):
        return tuple(self.c + self.R @ Vector((x, y, z)))

    def d(self, x, y, z):
        return tuple(self.R @ Vector((x, y, z)))


def chull(points, m, bevel=0.03, name="hull"):
    """bevelled convex solid through the given points (sloped hulls, turrets, wedges)"""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    kill = [g for g in res["geom_interior"] + res["geom_unused"] if isinstance(g, bmesh.types.BMVert)]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="VERTS")
    bmesh.ops.dissolve_limit(bm, angle_limit=rad(1.0), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return lib._finish(o, m, bevel)


def prism_y(prof, y0, y1, m, bevel=0.03):
    """convex XZ profile extruded across Y"""
    return chull([(x, y, z) for x, z in prof for y in (y0, y1)], m, bevel)


# ---------------- tracks + running gear ----------------
def belt(circles, n=72):
    """track centre line = convex hull of the wheels it wraps (counter-clockwise in X-Z)"""
    pts = sorted({(round(cx + r * math.cos(2 * PI * i / n), 5), round(cz + r * math.sin(2 * PI * i / n), 5)) for cx, cz, r in circles for i in range(n)})

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def along(poly, pitch):
    """evenly spaced (point, unit tangent) along a closed polygon"""
    n = len(poly)
    seg = [(Vector(poly[i]), Vector(poly[(i + 1) % n])) for i in range(n)]
    lens = [(b - a).length for a, b in seg]
    per = sum(lens)

    def at(s):
        s %= per
        for (a, b), l in zip(seg, lens):
            if s <= l:
                return a.lerp(b, s / l if l else 0)
            s -= l
        return seg[-1][1]

    N = max(8, round(per / pitch))
    st = per / N
    out = []
    for i in range(N):
        s = i * st
        t = (at(s + st * 0.45) - at(s - st * 0.45)).normalized()
        out.append((at(s), t))
    return out, st


def track(k, circles, y, tw, th, pitch, m_link, m_horn, horn_every=1, pads=2, wide_grouser=True, chunk=1.7, gh=0.038, shift=0):
    """segmented track loop at side y: chunky link pads (thickened inward, so the ground line stays) with a centre gap,
    outer grouser bar, pin ends on the outer edge, tall inner guide horn. shift=-1 builds every link one link further
    along the drive direction (the 'roll' shape key: the bottom run moves back as the tank drives forward). Returns the
    link spacing."""
    pts, st = along(belt(circles), pitch)
    N = len(pts)
    pts = [pts[(i + shift) % N] for i in range(N)]
    s_out = 1 if y > 0 else -1
    ti = th * chunk
    for i, (p, t) in enumerate(pts):
        rot = (0, -math.atan2(t.y, t.x), 0)
        nx, nz = t.y, -t.x  # outward normal

        def at(o, dy=0.0):
            return (p.x + nx * o, y + dy, p.y + nz * o)

        c0 = th / 2 - ti / 2  # pad centre: outer face stays at +th/2
        if pads == 2:
            for dy in (-tw * 0.27, tw * 0.27):
                k.cube(at(c0, dy), (st * 0.84, tw * 0.44, ti), m_link, rot)
            k.cube(at(c0 - th * 0.15), (st * 0.55, tw * 0.16, ti * 0.6), m_link, rot)
        else:
            k.cube(at(c0), (st * 0.86, tw, ti), m_link, rot)
            for dy in (-tw * 0.36, tw * 0.36):  # hinge knuckles
                k.cube(at(c0 - ti * 0.35, dy), (st * 0.3, tw * 0.18, ti * 0.5), m_link, rot)
        k.cube(at(th / 2 + gh / 2 - 0.002), (st * 0.26, tw * (0.94 if wide_grouser else 0.5), gh), m_link, rot)
        k.cube(at(c0, s_out * (tw * 0.5 + 0.012)), (st * 0.3, 0.03, ti * 0.62), m_horn, rot)  # pin end + clip on the outer edge
        if horn_every and i % horn_every == 0:
            k.cube(at(th / 2 - ti - 0.055), (st * 0.46, 0.07, 0.12), m_link, rot)
    return st


def track_part(t, side, circ, y, sp):
    """one track loop as a 'track' part: base links + a 'roll' shape key shifted one pattern period (horns every n links
    repeat every n) along the drive direction; the kit morphs 0..1 over every period of drive"""
    per = max(1, sp.get("horn_every", 1))
    args = (circ, y, sp["tw"], sp["th"], sp["pitch"], t.link, t.link, sp.get("horn_every", 1), sp.get("pads", 2))
    kb, ks = K(route=False), K(route=False)
    with lib.part(f"track_{side}", kind="track", pivot=(0, y, 0), axis=(1, 0, 0), group="track") as pt:
        st = track(kb, *args, gh=sp.get("gh", 0.038))
        track(ks, *args, gh=sp.get("gh", 0.038), shift=-per)
        lib.shape_from(kb.obj(f"track_{side}"), ks.obj(f"track_{side}_roll"))
        pt.rec["pitch"] = round(st * per, 5)


def road_wheel(k, x, y, z, r, w, s, paint, rubber, metal, seg=20, bolts=6, holes=0, hole_m=None, groove=True):
    """rubber-tyred disc road wheel, axle along Y; s = +1 outer face toward +Y, -1 toward -Y"""
    ax = "y" if s > 0 else "-y"
    g = 0.03 if groove else 0.0
    halves = ((-w / 2, -g), (g, w / 2)) if groove else ((-w / 2, w / 2),)
    for a0, a1 in halves:
        k.lathe([(r * 0.74, a0), (r * 0.95, a0), (r, a0 + 0.02), (r, a1 - 0.02), (r * 0.95, a1), (r * 0.74, a1)], (x, y, z), rubber, seg, ax)
    o = w / 2
    k.lathe(
        [
            (0, -o + 0.01),
            (r * 0.76, -o + 0.01, "h"),
            (r * 0.76, o - 0.005, "h"),
            (r * 0.7, o - 0.005),
            (r * 0.62, o - 0.035, "h"),
            (r * 0.36, o - 0.035, "h"),
            (r * 0.3, o + 0.0),
            (r * 0.25, o + 0.028, "h"),
            (r * 0.17, o + 0.028, "h"),
            (r * 0.15, o + 0.045, "h"),
            (0, o + 0.045),
        ],
        (x, y, z),
        paint,
        seg,
        ax,
    )
    for i in range(bolts):
        a = 2 * PI * i / bolts + 0.3
        k.bolt((x + math.cos(a) * r * 0.49, y + s * (o - 0.035), z + math.sin(a) * r * 0.49), (0, s, 0), 0.018 + r * 0.02, metal)
    for i in range(holes):
        a = 2 * PI * i / holes
        k.cyl((x + math.cos(a) * r * 0.49, y + s * (o - 0.03), z + math.sin(a) * r * 0.49), r * 0.1, 0.012, hole_m or rubber, axis=ax, seg=12)


def sprocket(k, x, y, z, r, w, s, paint, metal, teeth=18):
    ax = "y" if s > 0 else "-y"
    o = w / 2
    k.lathe(
        [(0, -o), (r * 0.5, -o, "h"), (r * 0.5, o - 0.02, "h"), (r * 0.42, o, "h"), (r * 0.3, o + 0.03), (r * 0.16, o + 0.07), (0, o + 0.075)],
        (x, y, z),
        paint,
        24,
        ax,
    )
    for a0 in (-o + 0.01, o - 0.07):  # two toothed rings
        k.lathe([(r * 0.48, a0), (r * 0.8, a0, "h"), (r * 0.8, a0 + 0.06, "h"), (r * 0.48, a0 + 0.06)], (x, y, z), paint, 28, ax)
        for i in range(teeth):
            a = 2 * PI * (i + 0.5 * (a0 > 0)) / teeth
            k.cube((x + math.cos(a) * r * 0.86, y + s * (a0 + 0.03), z + math.sin(a) * r * 0.86), (r * 0.22, 0.06, r * 0.13), paint, (0, -a, 0))
    for i in range(8):
        a = 2 * PI * i / 8
        k.bolt((x + math.cos(a) * r * 0.36, y + s * (o - 0.01), z + math.sin(a) * r * 0.36), (0, s, 0), 0.02, metal)


def idler(k, x, y, z, r, w, s, paint, metal, spokes=6):
    ax = "y" if s > 0 else "-y"
    o = w / 2
    for a0, a1 in ((-o, -0.03), (0.03, o)):
        k.lathe([(r * 0.8, a0), (r, a0, "h"), (r, a1, "h"), (r * 0.8, a1, "h"), (r * 0.8, a0)], (x, y, z), paint, 28, ax)
        for i in range(spokes):
            a = 2 * PI * i / spokes + 0.25
            k.cube((x + math.cos(a) * r * 0.5, y + s * (a0 + a1) / 2, z + math.sin(a) * r * 0.5), (r * 0.62, a1 - a0 - 0.02, r * 0.13), paint, (0, -a, 0))
    k.lathe([(0, -o), (r * 0.26, -o, "h"), (r * 0.26, o, "h"), (r * 0.2, o + 0.04), (0, o + 0.05)], (x, y, z), paint, 18, ax)
    k.bolt((x, y + s * (o + 0.05), z), (0, s, 0), 0.03, metal)


def roller(k, x, y, z, r, w, s, paint, rubber, metal):
    ax = "y" if s > 0 else "-y"
    k.lathe([(r * 0.6, -w / 2), (r, -w / 2 + 0.015), (r, w / 2 - 0.015), (r * 0.6, w / 2)], (x, y, z), rubber, 16, ax)
    k.lathe([(0, -w / 2 + 0.01), (r * 0.62, -w / 2 + 0.01, "h"), (r * 0.62, w / 2, "h"), (r * 0.3, w / 2 + 0.02), (0, w / 2 + 0.03)], (x, y, z), paint, 16, ax)
    k.beam((x, y - s * w / 2, z), (x, y - s * (w / 2 + 0.22), z + 0.02), 0.07, 0.09, paint)
    k.bolt((x, y + s * (w / 2 + 0.03), z), (0, s, 0), 0.02, metal)


class T:
    """tank build context: one fast builder + bevelled lib parts + the material set"""

    def __init__(self, v):
        self.v, self.k, self.P = v, K(), []
        b = v["body"]
        r, mt, du = v.get("rough", 0.42), v.get("metal", 0.12), v.get("dust", 0.32)
        self.paint = M(b, r, mt)
        self.paint2 = M(shade(b, 0.8), min(0.9, r + 0.06), mt)
        self.pdust = M(mix(b, DUST, du * 0.45), max(0.66, r + 0.12), 0.08)  # lower hull: a faint dust film
        self.gear = M(mix(b, DUST, du), 0.74, 0.08)  # wheels, sprockets, idlers: matte dusty paint
        self.gear2 = M(shade(mix(b, DUST, du), 0.8), 0.78, 0.1)  # their bolts, bogies, springs
        self.rubber = M("#272523", 0.88)
        self.link = M(mix("#34322f", DUST, 0.17), 0.8, 0.4)  # dusty track steel
        self.link2 = M("#5e3d29", 0.76, 0.3)  # rusty spare links
        self.slink = M(mix("#625d55", DUST, 0.25), 0.74, 0.45)  # stowed spare links (lighter, so they never read as a hole)
        self.steel = M("#a7abaf", 0.28, 0.9)
        self.dsteel = M("#4a4c4f", 0.42, 0.8)
        self.rust = M("#7b4a2e", 0.8, 0.3)
        self.wood = M("#8f6038", 0.8)
        self.glass = M("#18242f", 0.06, 0.3)
        self.lamp = M("#fff4d8", 0.15, emit="#ffe2a6", strength=5.0)
        self.white = M("#eeece4", 0.5)
        self.black = M("#17181a", 0.5)
        self.dark = M("#1d1f22", 0.92, 0.05)  # crew space / engine bay lining (boolean cut faces take it)
        self.seat = M("#5c4733", 0.86)  # leather seat pads
        self.inner = M("#5f6367", 0.5, 0.55)  # breech, levers, engine: lighter than the lining so a well never reads as a void
        self.canvas = M("#6f6a52", 0.92)  # rolled tarpaulin stowed in the bins

    def box(self, size, loc, m=None, bevel=0.03, rot=(0, 0, 0)):
        self.P.append(lib.box(size, loc, m or self.paint, bevel, rot))

    def done(self, name):
        self.P.append(self.k.obj(name + "_parts"))
        return lib.join(self.P, name)


def hatch(t, f, sx, sy, m=None, hinge=True, handle=True, bolts=0, part=None, hi=100):
    """hatch plate on frame f (plate in local XY, normal local +Z): rounded plate, hinge knuckles on local -Y edge, handle.
    part = name: the hatch is a hinge part on its knuckle line, opening lifts the local +Y edge (axis local +X)"""
    if part:
        with lib.part(part, kind="hinge", pivot=f.p(0, -sy / 2 - 0.01, 0.03), axis=f.d(1, 0, 0), lo=0, hi=hi):
            hatch(t, f, sx, sy, m, hinge, handle, bolts)
        return
    k = t.k
    t.P.append(lib.box((sx, sy, 0.045), f.p(0, 0, 0.022), m or t.paint, 0.016, f.rot))
    if hinge:
        for xx in (-sx * 0.3, sx * 0.3):
            k.lathe([(0, -0.07), (0.028, -0.07, "h"), (0.028, 0.07, "h"), (0, 0.07)], f.p(xx, -sy / 2 - 0.01, 0.03), t.dsteel, 10, f.d(1, 0, 0))
    if handle:
        a, b = f.p(-0.09, sy * 0.28, 0.05), f.p(0.09, sy * 0.28, 0.05)
        k.beam(a, b, 0.022, 0.022, t.steel, up=f.d(0, 0, 1))
        for xx in (-0.09, 0.09):
            k.beam(f.p(xx, sy * 0.28, 0.045), f.p(xx, sy * 0.28, 0.0), 0.02, 0.02, t.steel, up=f.d(0, 1, 0))
    for i in range(bolts):
        a = 2 * PI * (i + 0.5) / bolts
        k.bolt(f.p(math.cos(a) * sx * 0.42, math.sin(a) * sy * 0.42, 0.045), f.d(0, 0, 1), 0.016, t.dsteel)


# ---------------- interiors (owner rule: an open hatch shows a dark crew space / engine bay, never a void) ----------------
def _cutter(o, t):
    o["kit_part"] = -1  # never joined into a part (deleted right after the cut)
    return o


def cutter_box(t, c, size, rot=(0, 0, 0)):
    kc = K(route=False)
    kc.box(c, size, t.dark, rot)
    return _cutter(kc.obj("cutter"), t)


def cutter_cyl(t, c, r, h, axis="z", seg=24):
    kc = K(route=False)
    kc.cyl(c, r, h, t.dark, axis, seg, smooth=False)
    return _cutter(kc.obj("cutter"), t)


def cutter_hull(t, pts):
    return _cutter(chull(pts, t.dark, 0, "cutter"), t)


def cut(objs, cutters, keep=False):
    """hollow solids with closed convex cutters NOW (exact boolean, cut faces take the cutter's dark lining): the bevel
    is applied first (the outside keeps its look), weighted normals stay last; then the cutters are deleted"""
    for o in objs:
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            for md in list(o.modifiers):
                if md.type == "BEVEL":
                    bpy.ops.object.modifier_apply(modifier=md.name)
            n0 = len(o.data.polygons)
            for c in cutters:
                md = o.modifiers.new("cut", "BOOLEAN")
                md.operation, md.solver, md.material_mode, md.object = "DIFFERENCE", "EXACT", "TRANSFER", c
                o.modifiers.move(len(o.modifiers) - 1, 0)
                bpy.ops.object.modifier_apply(modifier="cut")
            if len(o.data.polygons) == n0:
                print("OK-WARN cut changed nothing on", o.name)
    if not keep:
        for c in cutters:
            bpy.data.objects.remove(c)


def inside_any(cutters, margin=0.0):
    """point-in-convex test against the cutters (world): used to keep wrapped camo out of the wells"""
    planes = []
    for c in cutters:
        mw = c.matrix_world
        planes.append([(mw @ p.center, (mw.to_3x3() @ p.normal).normalized()) for p in c.data.polygons])

    def f(p):
        return any(all((p - q).dot(n) < margin for q, n in pl) for pl in planes)

    return f


def well(t, objs, f, sx, sy, depth, top=0.15):
    """box-shaped crew / engine well under a hatch (frame f, plate normal local +Z): the cutter reaches `top` above the
    surface and `depth` below it, sx x sy a little smaller than the lid"""
    cut(objs, [cutter_box(t, f.p(0, 0, (top - depth) / 2), (sx, sy, top + depth), f.rot)])


def seat(t, c, face=(1, 0), w=0.3, post=0.3):
    """crew seat: pad, backrest (behind, toward -face), post to the floor"""
    k = t.k
    x, y, z = c
    fx, fy = face
    k.box((x, y, z), (w, w, 0.06), t.seat)
    k.box((x - fx * w * 0.45, y - fy * w * 0.45, z + 0.17), (0.06 if fx else w, w if fx else 0.06, 0.3), t.seat)
    k.box((x, y, z - post / 2 - 0.03), (0.05, 0.05, post), t.inner)


def levers(t, x, y, z, h=0.36):
    """driver's steering levers + instrument box (facing +X)"""
    k = t.k
    for dy in (-0.12, 0.12):
        k.beam((x, y + dy, z), (x - 0.06, y + dy, z + h), 0.03, 0.03, t.inner)
        k.box((x - 0.06, y + dy, z + h), (0.05, 0.05, 0.06), t.black)
    k.box((x + 0.12, y, z + h * 0.8), (0.08, 0.34, 0.16), t.inner)


def engine(t, c, size):
    """engine block seen through a deck hatch: block, rocker covers, manifold pipe, filter drum"""
    k = t.k
    x, y, z = c
    sx, sy, sz = size
    k.box((x, y, z), (sx, sy, sz), t.inner)
    for dy in (-sy * 0.25, sy * 0.25):
        k.box((x, y + dy, z + sz / 2 + 0.03), (sx * 0.9, sy * 0.3, 0.06), t.dsteel)
    k.cyl((x, y, z + sz / 2 + 0.08), 0.035, sx * 0.9, t.rust, "x", 8)
    k.cyl((x + sx * 0.3, y + sy * 0.3, z + sz / 2 + 0.06), 0.08, 0.1, t.black, "z", 12)


def breech(t, x0, x1, gz, w=0.26, h=0.26, y=0.0):
    """gun breech + recoil guard behind the mantlet (inside the turret, in the barrel part)"""
    k = t.k
    k.box(((x0 + x1) / 2, y, gz), (x1 - x0, w, h), t.inner)
    k.box((x0 + 0.01, y, gz), (0.03, w * 0.8, h * 0.8), t.dsteel)
    k.beam((x0 + 0.04, y + w / 2 + 0.03, gz - h * 0.3), (x0 + 0.04, y + w / 2 + 0.03, gz + h * 0.3), 0.03, 0.03, t.dsteel)
    for s in (-1, 1):
        k.box(((x0 + x1) / 2 - 0.1, y + s * (w / 2 + 0.06), gz - h * 0.35), (x1 - x0 + 0.1, 0.03, 0.05), t.dsteel)


def crew_well(t, objs, c, sx, sy, depth, face=(1, 0), dx=-0.05, drive=False, w=0.26, lx=0.1):
    """crew station under a roof hatch: box well (dark lining) sx x sy, `depth` below the top c, a seat facing `face`
    whose backrest stays under the roof, the driver's levers + instrument box when drive"""
    x, y, z = c
    cut(objs, [cutter_box(t, (x, y, z + (0.12 - depth) / 2), (sx, sy, depth + 0.12))])
    floor, pz = z - depth, z - 0.36
    seat(t, (x + dx * face[0], y + dx * face[1], pz), face, w, pz - floor - 0.03)
    if drive:
        levers(t, x + lx * face[0], y, floor + 0.03, min(0.3, depth - 0.12))


def headlamp(t, x, y, z):
    """fender headlamp: stalk, deep housing, chrome bezel, glowing lens, little hood"""
    k = t.k
    k.cyl((x, y, z + 0.07), 0.022, 0.14, t.dsteel, seg=8)
    k.lathe([(0, -0.13), (0.05, -0.13), (0.09, -0.08), (0.105, -0.01, "h"), (0.105, 0.0)], (x, y, z + 0.22), t.paint, 18, "x")
    k.ring((x + 0.005, y, z + 0.22), 0.1, 0.014, t.steel, "x", 18, 6)
    k.lathe([(0.092, -0.01), (0.07, 0.02), (0, 0.03)], (x + 0.0, y, z + 0.22), t.lamp, 18, "x")
    k.box((x - 0.02, y, z + 0.33), (0.1, 0.18, 0.02), t.paint, (0, rad(-12), 0))


def tow_hook(t, x, y, z, s=1):
    """bracket plates + shackle ring (front/rear)"""
    k = t.k
    for dy in (-0.06, 0.06):
        k.box((x, y + dy, z), (0.22, 0.03, 0.18), t.paint)
    k.cyl((x + s * 0.05, y, z), 0.025, 0.2, t.dsteel, "y", 8)
    k.ring((x + s * 0.13, y, z - 0.02), 0.075, 0.022, t.dsteel, (0, 0, 1), 14, 6)


def shovel_f(t, f, L):
    """shovel lying on a plate (frame f: handle along local X, plate normal local +Z): wooden handle + grip, steel blade, clamps"""
    k, ax = t.k, f.d(1, 0, 0)
    k.cyl(f.p(-0.1, 0, 0.025), 0.022, L - 0.25, t.wood, ax, 8)
    k.lathe([(0, -0.02), (0.06, -0.01), (0.06, 0.02)], f.p(-L / 2 + 0.06, 0, 0.025), t.wood, 8, ax)
    t.P.append(lib.box((0.3, 0.2, 0.02), f.p(L / 2 - 0.15, 0, 0.025), t.steel, 0.008, f.rot))
    for xx in (-L / 2 + 0.25, L / 2 - 0.45):
        k.box(f.p(xx, 0, 0.025), (0.05, 0.08, 0.06), t.dsteel, f.rot)


def shovel(t, x0, x1, y, z):
    shovel_f(t, Fr(((x0 + x1) / 2, y, z - 0.025)), abs(x1 - x0))


def axe_f(t, f, L):
    k, ax = t.k, f.d(1, 0, 0)
    k.cyl(f.p(0, 0, 0.026), 0.024, L, t.wood, ax, 8)
    k.box(f.p(L / 2 - 0.05, 0, 0.026), (0.08, 0.2, 0.03), t.steel, f.rot)
    k.box(f.p(L / 2 - 0.05, 0.1, 0.026), (0.12, 0.04, 0.03), t.steel, f.rot)
    for xx in (-L / 2 + 0.15, L / 2 - 0.25):
        k.box(f.p(xx, 0, 0.026), (0.05, 0.07, 0.06), t.dsteel, f.rot)


def axe(t, x0, x1, y, z):
    axe_f(t, Fr(((x0 + x1) / 2, y, z - 0.026)), x1 - x0)


def jack_f(t, f):
    """screw jack along local X: steel body, foot plate, wooden block, bands"""
    k, ax = t.k, f.d(1, 0, 0)
    k.cyl(f.p(0, 0, 0), 0.07, 0.42, t.steel, ax, 12)
    k.lathe([(0, -0.02), (0.1, -0.02, "h"), (0.1, 0.03, "h"), (0, 0.03)], f.p(0.23, 0, 0), t.dsteel, 12, ax)
    k.box(f.p(-0.34, 0, -0.02), (0.2, 0.16, 0.14), t.wood, f.rot)
    for xx in (-0.12, 0.12):
        k.ring(f.p(xx, 0, 0), 0.075, 0.012, t.dsteel, ax, 12, 4)


def jack(t, x, y, z):
    jack_f(t, Fr((x, y, z)))


def cable(t, pts, r=0.026):
    """tow cable: steel rope with eye loops at both ends"""
    t.P.append(lib.pipe(pts, r, t.dsteel, seg=8, res=4))
    for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])):
        d = (Vector(p) - Vector(q)).normalized()
        t.k.ring(tuple(Vector(p) + d * 0.07), 0.07, r, t.dsteel, (0, 0, 1), 12, 5)


def bin_box(t, c, size, m=None, latches=2, face=(1, -1), lid=None, hi=90):
    """stowage bin: rounded box, lid seam, latches on face (axis 0=x/1=y, sign).
    lid = part name: the bin is hollow (dark lining, a rolled tarpaulin + a ration box inside) and the part above the seam is a
    hinge part on the top edge opposite the latches; opening lifts the latch edge"""
    x, y, z = c
    sx, sy, sz = size
    ax, sg = face
    zs = z + sz * 0.22
    if lid:
        bev, z0, ht = min(size) * 0.18, z - sz / 2, z + sz / 2 - zs
        body = lib.box((sx, sy, zs - z0), (x, y, (z0 + zs) / 2), m or t.paint, bev)
        t.P.append(body)
        cut([body], [cutter_box(t, (x, y, (z0 + 0.03 + zs + 0.05) / 2), (sx - 0.06, sy - 0.06, zs + 0.05 - z0 - 0.03))])
        L, rr = (sx if ax == 1 else sy) * 0.7, min(sx, sy, zs - z0) * 0.22
        t.k.cyl((x, y, z0 + 0.03 + rr), rr, L, t.canvas, "x" if ax == 1 else "y", 14)  # rolled tarpaulin
        t.k.box(
            (x + (0 if ax == 1 else -sx * 0.18), y + (sy * 0.18 if ax == 1 else 0), z0 + 0.03 + rr * 2 + 0.05),
            (sx * 0.3 if ax == 1 else sx * 0.4, sy * 0.4 if ax == 1 else sy * 0.3, 0.1),
            t.wood,
        )  # ration box
        piv, axis = ((x, y - sg * sy / 2, zs + ht), (sg, 0, 0)) if ax == 1 else ((x - sg * sx / 2, y, zs + ht), (0, -sg, 0))
        with lib.part(lid, kind="hinge", pivot=piv, axis=axis, lo=0, hi=hi):
            t.P.append(lib.box((sx, sy, ht), (x, y, zs + ht / 2), m or t.paint, min(bev, ht * 0.45)))
            t.k.box((x, y, zs), (sx + 0.012, sy + 0.012, 0.018), t.paint2)
        _latches(t, x, y, z, sx, sy, sz, latches, ax, sg)  # hasps stay on the body
        return
    t.P.append(lib.box(size, c, m or t.paint, min(size) * 0.18))
    t.k.box((x, y, z + sz * 0.22), (sx + 0.012, sy + 0.012, 0.018), t.paint2)
    _latches(t, x, y, z, sx, sy, sz, latches, ax, sg)


def _latches(t, x, y, z, sx, sy, sz, latches, ax, sg):
    for i in range(latches):
        if ax == 1:
            t.k.box((x - sx / 2 + sx * (i + 0.5) / latches, y + sg * (sy / 2 + 0.01), z + sz * 0.1), (0.06, 0.02, 0.1), t.dsteel)
        else:
            t.k.box((x + sg * (sx / 2 + 0.01), y - sy / 2 + sy * (i + 0.5) / latches, z + sz * 0.1), (0.02, 0.06, 0.1), t.dsteel)


def balkenkreuz(t, x, y, z, s):
    k = t.k
    for (a, b), m, o in (((0.44, 0.13), t.white, 0.004), ((0.36, 0.07), t.black, 0.009)):
        k.box((x, y + s * o, z), (a, 0.006, b), m)
        k.box((x, y + s * o, z), (b, 0.006, a), m)


def mark(t, s, loc, rot, size=0.36):
    t.P.append(text(s, loc, rot, size, t.white, 0.008))


# ---------------- Panzer IV-like (reel r3) ----------------
def running_gear(t, sp):
    """both sides: segmented track, road wheels (wheel = (x, r) or (x, r, dy, w) for interleaved rows), sprocket, idler,
    return rollers, inner bogies + leaf springs, or outer leaf springs (Pz 38(t))"""
    k = t.k
    th = sp["th"]
    for s in (-1, 1):
        y = s * sp["ty"]
        circ = [(w[0], th + w[1], w[1] + th / 2) for w in sp["wheels"]]
        circ += [(sp["spr"][0], sp["spr"][1], sp["spr"][2] + th / 2), (sp["idl"][0], sp["idl"][1], sp["idl"][2] + th / 2)]
        circ += [(x, sp["rr_z"], sp["rr"] + th / 2) for x in sp.get("rollers", [])]
        side = "l" if s > 0 else "r"
        track_part(t, side, circ, y, sp)
        # every wheel turns with the track centre line: angle = drive / (wheel radius + half the track) about +Y
        spin = dict(kind="spin", axis=(0, 1, 0), group="wheel")
        for j, w in enumerate(sp["wheels"]):
            x, r = w[0], w[1]
            dy, ww = (w[2], w[3]) if len(w) > 2 else (0.0, sp["tw"] * 0.86)
            with lib.part(f"wheel_{side}{j}", pivot=(x, y + s * dy, th + r), radius=round(r + th / 2, 4), **spin):
                road_wheel(
                    k,
                    x,
                    y + s * dy,
                    th + r,
                    r,
                    ww,
                    s,
                    t.gear,
                    t.rubber,
                    t.gear2,
                    seg=sp.get("wseg", 20),
                    bolts=sp.get("bolts", 6),
                    holes=sp.get("holes", 0),
                    hole_m=t.black,
                    groove=len(w) == 2,
                )
        sx, sz, sr = sp["spr"]
        with lib.part(f"sprocket_{side}", pivot=(sx, y, sz), radius=round(sr + th / 2, 4), **spin):
            sprocket(k, sx, y, sz, sr, sp["tw"] * 0.8, s, t.gear, t.gear2, teeth=sp.get("teeth", 18))
        ix, iz, ir = sp["idl"]
        with lib.part(f"idler_{side}", pivot=(ix, y, iz), radius=round(ir + th / 2, 4), **spin):
            idler(k, ix, y, iz, ir, sp["tw"] * 0.75, s, t.gear, t.gear2, spokes=sp.get("spokes", 6))
        for j, x in enumerate(sp.get("rollers", [])):  # return rollers ride the top run: same surface speed
            with lib.part(f"roller_{side}{j}", pivot=(x, y, sp["rr_z"]), radius=round(sp["rr"] + th / 2, 4), **spin):
                roller(k, x, y, sp["rr_z"], sp["rr"], sp["tw"] * 0.5, s, t.gear, t.rubber, t.gear2)
        z0 = th + sp["wheels"][0][1]
        yi = y - s * (sp["tw"] * 0.43 + 0.06)  # bogies (inner side): arm box + leaf spring stack + hanger
        for xc in sp.get("bogies", []):
            k.box((xc, yi, z0 + 0.06), (0.6, 0.1, 0.16), t.gear)
            for j, ln in enumerate((0.7, 0.56, 0.42)):
                k.box((xc, yi, z0 + 0.24 + j * 0.035), (ln, 0.12, 0.03), t.gear2)
            k.box((xc, yi - s * 0.06, z0 + 0.2), (0.16, 0.1, 0.36), t.gear)
            k.bolt((xc, yi + s * 0.05, z0 + 0.06), (0, s, 0), 0.022, t.gear2)
        for xc, ln in sp.get("springs", []):  # big outer leaf springs over each wheel pair + hangers
            zt = z0 + sp["wheels"][0][1] + 0.05
            for j in range(4):
                lj = ln * (1 - j * 0.17)
                k.box((xc, y, zt + 0.03 + j * 0.028), (lj, 0.11, 0.026), t.gear2)
            k.box((xc, y, zt + 0.09), (0.06, 0.13, 0.15), t.gear)
            for e in (-1, 1):
                k.beam((xc + e * ln / 2, y, zt + 0.02), (xc + e * ln * 0.62, y, z0 - 0.02), 0.05, 0.07, t.gear, up=(0, 1, 0))
            k.beam((xc, y - s * 0.06, z0 + 0.02), (xc, y - s * (sp["tw"] / 2 + 0.25), z0 + 0.12), 0.18, 0.12, t.gear)


def visor(t, x, y, z, w=0.46, h=0.22):
    """driver's visor on a +X facing plate: armoured block, glass slit, rain brow, two bolts"""
    k = t.k
    k.box((x + 0.035, y, z), (0.07, w, h), t.paint)
    k.box((x + 0.074, y, z + 0.01), (0.012, w * 0.64, 0.035), t.glass)
    k.box((x + 0.055, y, z + h / 2 + 0.02), (0.08, w + 0.04, 0.04), t.paint)
    for dy in (-w * 0.4, w * 0.4):
        k.bolt((x + 0.07, y + dy, z - h * 0.25), (1, 0, 0), 0.018, t.dsteel)


def mg_ball(t, x, y, z, r=0.115, n=(1, 0, 0)):
    """hull MG: armoured collar on a plate with normal n, ball, cooling jacket, barrel (pointing +X)"""
    k = t.k
    nv = Vector(n).normalized()
    k.lathe([(0, -0.02), (r * 1.5, -0.02, "h"), (r * 1.5, 0.03, "h"), (r * 1.15, 0.055), (0, 0.065)], (x, y, z), t.paint, 22, tuple(nv))
    c = Vector((x, y, z)) + nv * 0.05
    k.uvs(tuple(c), r, t.paint, 16, 8)
    k.cyl((c.x + r + 0.15, c.y, c.z), 0.034, 0.3, t.dsteel, "x", 12)
    k.cyl((c.x + r + 0.36, c.y, c.z), 0.016, 0.14, t.black, "x", 8)


def grab(t, p1, p2, n, h=0.07, posts=2):
    """grab handle / rail: bar parallel to a plate (normal n) on posts"""
    k = t.k
    a, b, nv = Vector(p1), Vector(p2), Vector(n).normalized()
    k.beam(tuple(a + nv * h), tuple(b + nv * h), 0.024, 0.024, t.paint2, up=tuple(nv))
    for i in range(posts):
        q = a.lerp(b, i / max(1, posts - 1))
        k.beam(tuple(q), tuple(q + nv * h), 0.022, 0.022, t.paint2, up=(0, 0, 1) if abs(nv.z) < 0.9 else (1, 0, 0))


def fuel_tank(t, x, y, z, r, L, n):
    """external drum tank along X, strapped to a plate with normal n: lathed drum, end rims, straps, filler cap"""
    k = t.k
    k.lathe([(0, -L / 2), (r * 0.85, -L / 2, "h"), (r, -L / 2 + 0.05), (r, L / 2 - 0.05), (r * 0.85, L / 2, "h"), (0, L / 2)], (x, y, z), t.paint, 22, "x")
    for e in (-1, 1):
        k.ring((x + e * (L / 2 - 0.05), y, z), r, 0.014, t.paint2, "x", 22, 5)
        k.ring((x + e * L * 0.22, y, z), r + 0.008, 0.012, t.dsteel, "x", 22, 4)
    k.cyl((x + L * 0.3, y, z + r + 0.02), 0.04, 0.05, t.dsteel, "z", 10)
    nv = Vector(n)
    for e in (-1, 1):
        k.beam((x + e * L * 0.22, y, z), tuple(Vector((x + e * L * 0.22, y, z)) - nv * (r + 0.06)), 0.05, 0.05, t.paint2)


def slab(c0, d, w0, waves, E=3.4, n=28, seed=0):
    """closed wavy paint-stripe volume: a thick sheet across direction d (width w0 along d), rippled by waves [(A, k, phase,
    axis 0|1)] and breathing in width, spanning +/-E in its own plane"""
    import random

    rnd = random.Random(seed)
    d = Vector(d).normalized()
    e1 = d.cross(Vector((0, 0, 1)))
    if e1.length < 1e-3:
        e1 = d.cross(Vector((0, 1, 0)))
    e1.normalize()
    e2 = d.cross(e1)
    p1, p2 = rnd.uniform(0, 6), rnd.uniform(0, 6)
    bm = bmesh.new()
    V = {}
    for i in range(n + 1):
        for j in range(n + 1):
            a, b = -E + 2 * E * i / n, -E + 2 * E * j / n
            o = sum(A * math.sin(kk * (a if ax == 0 else b) + ph) for A, kk, ph, ax in waves)
            w = w0 * (1 + 0.22 * math.sin(1.9 * a + p1) + 0.16 * math.sin(2.6 * b + p2))
            for sd in (0, 1):
                V[sd, i, j] = bm.verts.new(Vector(c0) + e1 * a + e2 * b + d * (o + (w / 2 if sd else -w / 2)))
    for sd in (0, 1):
        for i in range(n):
            for j in range(n):
                q = [V[sd, i, j], V[sd, i + 1, j], V[sd, i + 1, j + 1], V[sd, i, j + 1]]
                bm.faces.new(q if sd else q[::-1])
    ring = [(i, 0) for i in range(n)] + [(n, j) for j in range(n)] + [(i, n) for i in range(n, 0, -1)] + [(0, j) for j in range(n, 0, -1)]
    for q in range(len(ring)):
        (i0, j0), (i1, j1) = ring[q], ring[(q + 1) % len(ring)]
        bm.faces.new((V[0, i0, j0], V[0, i1, j1], V[1, i1, j1], V[1, i0, j0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("slab")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("slab", me)
    bpy.context.collection.objects.link(o)
    o["reach"] = w0 * 0.75 + sum(abs(wv[0]) for wv in waves) + 0.05
    o["c0"], o["d"] = tuple(c0), tuple(d)
    return o


def wrap_paint(targets, slabs, m, lift=0.007, name="camo", skip=None):
    """paint that HUGS the given solids: each target (modifiers applied, welded) is inflated by `lift`, intersected with
    every stripe volume it meets (exact boolean), and only the outward faces lying ~lift above the original surface are
    kept, so stripes wrap over plates, bevels, the turret, mantlet and barrel as one continuous pattern"""
    from mathutils.bvhtree import BVHTree

    dg = bpy.context.evaluated_depsgraph_get()
    out = bmesh.new()
    for o in targets:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        bm = bmesh.new()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bm.transform(o.matrix_world)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.normal_update()
        bvh = BVHTree.FromBMesh(bm)
        corners = [
            Vector(c)
            for c in (
                (min(v.co.x for v in bm.verts), min(v.co.y for v in bm.verts), min(v.co.z for v in bm.verts)),
                (max(v.co.x for v in bm.verts), max(v.co.y for v in bm.verts), max(v.co.z for v in bm.verts)),
            )
        ]
        box = [Vector((x, y, z)) for x in (corners[0].x, corners[1].x) for y in (corners[0].y, corners[1].y) for z in (corners[0].z, corners[1].z)]
        for v in bm.verts:
            v.co += v.normal * lift
        ime = bpy.data.meshes.new("inflated")
        bm.to_mesh(ime)
        bm.free()
        io = bpy.data.objects.new("inflated", ime)
        bpy.context.collection.objects.link(io)
        md = io.modifiers.new("b", "BOOLEAN")
        md.operation, md.solver = "INTERSECT", "EXACT"
        for sl in slabs:
            c0, dd, reach = Vector(sl["c0"]), Vector(sl["d"]), sl["reach"]
            sd = [(p - c0).dot(dd) for p in box]
            if min(sd) > reach or max(sd) < -reach:
                continue
            md.object = sl
            dg = bpy.context.evaluated_depsgraph_get()
            dg.update()
            rme = bpy.data.meshes.new_from_object(io.evaluated_get(dg))
            for f in rme.polygons:
                c, fn = Vector(f.center), Vector(f.normal)
                hit = bvh.find_nearest(c)
                if hit[0] is None:
                    continue
                loc, nrm, _, dist = hit
                if dist > lift * 0.5 and (c - loc).dot(nrm) > 0 and fn.dot(nrm) > 0.5 and not (skip and skip(c)):
                    out.faces.new([out.verts.new(rme.vertices[i].co) for i in f.vertices])
            bpy.data.meshes.remove(rme)
        bpy.data.objects.remove(io)
        bpy.data.meshes.remove(ime)
    bmesh.ops.remove_doubles(out, verts=out.verts[:], dist=1e-5)
    bmesh.ops.dissolve_limit(out, angle_limit=rad(2.0), verts=out.verts[:], edges=out.edges[:])
    pm = bpy.data.meshes.new(name)
    out.to_mesh(pm)
    out.free()
    po = bpy.data.objects.new(name, pm)
    bpy.context.collection.objects.link(po)
    print("OK-paint", name, sum(len(f.vertices) - 2 for f in pm.polygons), "tris")
    return lib._finish(po, m, 0)


def decal(k, mx, m, th, seg=18):
    """paint patch: flat elliptic slab (unit disc in local XY, mapped by mx), flat-shaded top facing local +Z, so it
    reads as paint and not as a puffy lump; overlapping lobes of one colour merge invisibly"""
    bm = k.bm
    ring = [(math.cos(2 * PI * i / seg), math.sin(2 * PI * i / seg)) for i in range(seg)]
    lo = [bm.verts.new(mx @ Vector((x, y, -th))) for x, y in ring]
    hi = [bm.verts.new(mx @ Vector((x, y, th))) for x, y in ring]
    fs = [bm.faces.new(hi), bm.faces.new(list(reversed(lo)))]
    for i in range(seg):
        j = (i + 1) % seg
        fs.append(bm.faces.new((lo[i], lo[j], hi[j], hi[i])))
    if mx.to_3x3().determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=fs)
    mi = k._mi(m)
    for f in fs:
        f.material_index = mi
        f.smooth = False


def flat_decal(k, pts, mx, m, th):
    """paint patch from a 2D outline (local XY, mapped by mx; local +Z = out of the surface): flat-shaded thin slab"""
    bm = k.bm
    lo = [bm.verts.new(mx @ Vector((x, y, -th))) for x, y in pts]
    hi = [bm.verts.new(mx @ Vector((x, y, th))) for x, y in pts]
    n = len(pts)
    fs = [bm.faces.new(hi), bm.faces.new(list(reversed(lo)))] + [bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])) for i in range(n)]
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    mi = k._mi(m)
    for f in fs:
        f.material_index, f.smooth = mi, False


def streak(k, origin, down, nrm, L, r, m, th=0.0012):
    """rust run-off: round head at origin, tapering tail running L along 'down' (gravity projected on the face)"""
    a, n = Vector(down).normalized(), Vector(nrm).normalized()
    b = n.cross(a)
    mx = Matrix((a, b, n)).transposed().to_4x4()
    mx.translation = Vector(origin)
    pts = [(r * math.cos(PI / 2 + PI * j / 6), r * math.sin(PI / 2 + PI * j / 6)) for j in range(7)]
    pts += [(L * 0.35, -r * 0.7), (L * 0.75, -r * 0.35), (L, 0.0), (L * 0.75, r * 0.3), (L * 0.35, r * 0.65)]
    flat_decal(k, pts, mx, m, th)


def spare_link(k, x, y, z, s, h, m_link, m_pin, w=0.17):
    """one spare track link hung on a vertical side wall (wall normal +/-Y = s): plate, four deep grouser bars, centre
    guide-horn boss, hinge knuckles interleaving with the neighbour's, pin"""
    k.box((x, y + s * 0.03, z), (w * 0.86, 0.045, h), m_link)
    for dz in (-0.36, -0.12, 0.12, 0.36):  # deep grouser bars
        k.box((x, y + s * 0.068, z + dz * h), (w * 0.8, 0.036, 0.048), m_link)
    k.box((x, y + s * 0.07, z), (w * 0.36, 0.05, h * 0.12), m_link)  # guide-horn boss
    for e, dzs in ((1, (-h * 0.4, 0.0, h * 0.4)), (-1, (-h * 0.2, h * 0.2))):
        for dz in dzs:
            k.cyl((x + e * w * 0.5, y + s * 0.03, z + dz), 0.034, h * 0.17, m_link, "z", 8)
    k.cyl((x + w * 0.54, y + s * 0.03, z), 0.013, h * 1.03, m_pin, "z", 6)


def spare_flat(k, f, w, p, m, mpin):
    """cast spare track link lying on a plate (frame f: link width along local Y, pitch along local X, outward = local +Z):
    plate, two grip bars, waffle ribs, interleaved hinge knuckles, pin"""
    k.box(f.p(0, 0, 0.024), (p * 0.78, w, 0.042), m, f.rot)
    for dx in (-p * 0.2, p * 0.2):
        k.box(f.p(dx, 0, 0.054), (0.032, w * 0.88, 0.024), m, f.rot)
    for dy in (-w * 0.27, 0.0, w * 0.27):
        k.box(f.p(0, dy, 0.05), (p * 0.6, 0.026, 0.018), m, f.rot)
    for e, dys in ((1, (-w * 0.38, -w * 0.06, w * 0.26)), (-1, (-w * 0.22, w * 0.1, w * 0.4))):
        for dy in dys:
            k.cyl(f.p(e * p * 0.44, dy, 0.028), 0.03, w * 0.15, m, f.d(0, 1, 0), 8)
    k.cyl(f.p(p * 0.44, 0, 0.028), 0.012, w * 1.04, mpin, f.d(0, 1, 0), 6)


def rope(k, pts, r, m, seg=8):
    """straight rope runs between points (no bezier overshoot), knotted joints"""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        d = b - a
        k.cyl(tuple((a + b) / 2), r, d.length, m, tuple(d.normalized()), seg)
    for p in pts[1:-1]:
        k.uvs(tuple(p), r * 1.08, m, seg, 5)


def rivet_box(t, x0, x1, y0, y1, z0, z1, step=0.16, r=0.024, faces=("+x", "-x", "+y", "-y", "top")):
    """bolt rows along the edges of an axis-aligned plate box (riveted armour look)"""
    k = t.k
    e = 0.05

    def n(a, b):
        return max(2, int(abs(b - a) / step))

    for f in faces:
        if f in ("+y", "-y"):
            yy, s = (y1, 1) if f == "+y" else (y0, -1)
            k.rivets((x0 + e, yy, z1 - e), (x1 - e, yy, z1 - e), n(x0, x1), r, t.paint, (0, s, 0))
            k.rivets((x0 + e, yy, z0 + e), (x1 - e, yy, z0 + e), n(x0, x1), r, t.paint, (0, s, 0))
            for xx in (x0 + e, x1 - e):
                k.rivets((xx, yy, z0 + 2 * e), (xx, yy, z1 - 2 * e), n(z0, z1), r, t.paint, (0, s, 0))
        elif f in ("+x", "-x"):
            xx, s = (x1, 1) if f == "+x" else (x0, -1)
            k.rivets((xx, y0 + e, z1 - e), (xx, y1 - e, z1 - e), n(y0, y1), r, t.paint, (s, 0, 0))
            for yy in (y0 + e, y1 - e):
                k.rivets((xx, yy, z0 + 2 * e), (xx, yy, z1 - 2 * e), n(z0, z1), r, t.paint, (s, 0, 0))
        else:
            for yy in (y0 + e, y1 - e):
                k.rivets((x0 + e, yy, z1), (x1 - e, yy, z1), n(x0, x1), r, t.paint, (0, 0, 1))
            for xx in (x0 + e, x1 - e):
                k.rivets((xx, y0 + 2 * e, z1), (xx, y1 - 2 * e, z1), n(y0, y1), r, t.paint, (0, 0, 1))


def fenders(t, x0, x1, yi, yo, z, front=0.3, rear=0.2, drop=0.2):
    """track guards both sides: plate, outer lip, angled mudflaps front and rear, support brackets"""
    k = t.k
    for y in (-1, 1):
        t.box((x1 - x0, yo - yi, 0.035), ((x0 + x1) / 2, y * (yi + yo) / 2, z), bevel=0.012)
        k.box(((x0 + x1) / 2, y * (yo - 0.012), z - 0.035), (x1 - x0 - 0.05, 0.025, 0.07), t.paint)
        for xa, d in ((x1, front), (x0, -rear)):
            if abs(d) < 1e-3:
                continue
            t.P.append(
                chull(
                    [
                        (xa, y * yi, z + 0.017),
                        (xa, y * yo, z + 0.017),
                        (xa, y * yi, z - 0.017),
                        (xa, y * yo, z - 0.017),
                        (xa + d, y * yi, z - drop),
                        (xa + d, y * yo, z - drop),
                        (xa + d * 0.97, y * yi, z - drop - 0.03),
                        (xa + d * 0.97, y * yo, z - drop - 0.03),
                    ],
                    t.paint,
                    0.01,
                )
            )
        nb = max(3, int((x1 - x0) / 1.1))
        for i in range(nb):
            k.box((x0 + 0.2 + i * (x1 - x0 - 0.4) / (nb - 1), y * (yi + 0.05), z - 0.06), (0.03, 0.1, 0.1), t.paint2)


def tank_pz4(v):
    t = T(v)
    k = t.k
    sp = dict(
        ty=1.2,
        tw=0.42,
        th=0.06,
        pitch=0.15,
        spr=(2.5, 0.62, 0.33),
        idl=(-2.58, 0.56, 0.29),
        wheels=[(x, 0.24) for x in (-1.96, -1.44, -0.88, -0.36, 0.2, 0.72, 1.28, 1.8)],
        bogies=[-1.7, -0.62, 0.46, 1.54],
        rollers=[-1.8, -0.62, 0.56, 1.72],
        rr_z=0.98,
        rr=0.085,
    )
    running_gear(t, sp)
    # ---- hull: lower hull + nose, glacis wedge, superstructure, roof plate, engine deck, rear plate ----
    t.P.append(prism_y([(-2.72, 0.42), (2.16, 0.42), (2.74, 0.86), (2.74, 1.2), (-2.72, 1.2)], -0.95, 0.95, t.pdust, 0.04))
    t.P.append(chull([(x, y, z) for y in (-0.95, 0.95) for x, z in ((2.74, 1.17), (2.74, 1.24), (1.76, 1.17), (1.76, 1.47))], t.paint, 0.045))
    nose = t.P[-2:]  # lower hull + glacis wedge: the brake wells are cut into them
    t.box((2.56, 2.4, 0.6), (0.48, 0, 1.48), bevel=0.07)
    t.box((2.5, 2.34, 0.04), (0.47, 0, 1.79), bevel=0.015)
    hull = t.P[-2:]  # superstructure + roof: the crew wells are cut into them
    t.box((1.94, 1.94, 0.46), (-1.75, 0, 1.43), bevel=0.06)
    deck = t.P[-1:]
    t.box((0.05, 1.92, 1.1), (-2.74, 0, 1.0), bevel=0.015)
    for y in (-1, 1):  # fenders: plate, outer lip, mudflaps, brackets
        t.box((5.55, 0.52, 0.035), (-0.06, y * 1.2, 1.2), bevel=0.012)
        k.box((-0.06, y * 1.455, 1.17), (5.5, 0.025, 0.07), t.paint)
        t.P.append(
            chull(
                [
                    (2.7, y * 0.95, 1.2),
                    (2.7, y * 1.46, 1.2),
                    (2.7, y * 0.95, 1.17),
                    (2.7, y * 1.46, 1.17),
                    (3.0, y * 0.95, 1.0),
                    (3.0, y * 1.46, 1.0),
                    (2.99, y * 0.95, 0.97),
                    (2.99, y * 1.46, 0.97),
                ],
                t.paint,
                0.01,
            )
        )
        t.P.append(
            chull(
                [
                    (-2.8, y * 0.95, 1.2),
                    (-2.8, y * 1.46, 1.2),
                    (-2.8, y * 0.95, 1.17),
                    (-2.8, y * 1.46, 1.17),
                    (-3.02, y * 0.95, 1.06),
                    (-3.02, y * 1.46, 1.06),
                    (-3.0, y * 0.95, 1.03),
                    (-3.0, y * 1.46, 1.03),
                ],
                t.paint,
                0.01,
            )
        )
        for x in (-2.2, -1.0, 0.2, 1.4, 2.4):
            k.box((x, y * 1.0, 1.12), (0.03, 0.1, 0.1), t.paint2)
        # bolt rows: superstructure side top edge + side plate front edge, fender edge
        k.rivets((-0.72, y * 1.205, 1.72), (1.72, y * 1.205, 1.72), 16, 0.026, t.paint, (0, y, 0))
        k.rivets((1.72, y * 1.205, 1.25), (1.72, y * 1.205, 1.7), 4, 0.026, t.paint, (0, y, 0))
        k.rivets((-2.7, y * 0.975, 1.62), (-0.82, y * 0.975, 1.62), 12, 0.022, t.paint, (0, y, 0))
        # side visor + pistol port on the superstructure side
        k.box((1.3, y * 1.215, 1.55), (0.32, 0.05, 0.13), t.paint)
        k.box((1.3, y * 1.243, 1.56), (0.24, 0.012, 0.025), t.glass)
        k.lathe([(0.07, 0), (0.07, 0.025, "h"), (0.05, 0.04), (0, 0.045)], (-0.3, y * 1.2, 1.45), t.paint, 14, (0, y, 0))
        balkenkreuz(t, 0.55, y * 1.205, 1.46, y)
    k.rivets((1.765, -1.15, 1.74), (1.765, 1.15, 1.74), 15, 0.026, t.paint, (1, 0, 0))
    # ---- front plate: driver visor (+Y), MG ball mount (-Y), glacis brake hatches, spare links, tow hooks ----
    k.box((1.81, 0.52, 1.52), (0.07, 0.46, 0.22), t.paint)
    k.box((1.85, 0.52, 1.53), (0.02, 0.3, 0.035), t.glass)
    k.box((1.83, 0.52, 1.66), (0.08, 0.5, 0.04), t.paint)
    for dy in (0.42, 0.62):
        k.cyl((1.78, dy, 1.71), 0.025, 0.02, t.black, "x", 10)
    k.lathe([(0, -0.02), (0.17, -0.02, "h"), (0.17, 0.03, "h"), (0.13, 0.05), (0, 0.06)], (1.78, -0.52, 1.5), t.paint, 22, "x")
    t.P.append(lib.sphere(0.115, (1.83, -0.52, 1.5), t.paint, 18, 10))
    k.cyl((2.08, -0.52, 1.5), 0.034, 0.34, t.dsteel, "x", 12)
    k.cyl((2.3, -0.52, 1.5), 0.016, 0.14, t.black, "x", 8)
    gl = Fr((2.25, 0, 1.335), (0, math.atan2(0.23, 0.98), 0))
    fr = tuple((gl.R @ Euler((0, 0, -PI / 2)).to_matrix()).to_euler())  # hatch frame whose hinge (local -Y) is the glacis' upper edge
    for yy in (-0.42, 0.42):  # steering-brake access hatches: swing up on their upper edge, brake drum below
        fb = Fr(gl.p(0, yy, 0.0), fr)
        # the hull MG barrel juts over the right hatch (its 0.5 m leaf sweeps the jacket from ~18 degrees on): it props open 14 degrees
        hatch(t, fb, 0.56, 0.5, bolts=0, part="hatch_brake_l" if yy > 0 else "hatch_brake_r", hi=95 if yy > 0 else 14)
        cut(nose, [cutter_box(t, fb.p(0, 0, -0.115), (0.46, 0.4, 0.47), fb.rot)])
        k.cyl(gl.p(-0.02, yy, -0.24), 0.13, 0.3, t.inner, "y", 16)
        k.cyl(gl.p(-0.02, yy, -0.24), 0.05, 0.36, t.dsteel, "y", 10)
    k.rivets(gl.p(-0.45, -0.92, 0.01), gl.p(-0.45, 0.92, 0.01), 12, 0.022, t.paint, gl.d(0, 0, 1))
    nose = Fr((2.45, 0, 0.64), (0, -math.atan2(0.44, 0.58), 0))  # local -Z = outward (forward-down)
    for i in range(7):  # spare track links across the nose plate
        yy = -0.57 + i * 0.19
        k.box(nose.p(0, yy, -0.03), (0.4, 0.16, 0.05), t.link, nose.rot)
        k.box(nose.p(0.06, yy, -0.065), (0.06, 0.17, 0.03), t.link, nose.rot)
        k.box(nose.p(-0.1, yy, -0.065), (0.06, 0.17, 0.03), t.link, nose.rot)
    k.cyl(nose.p(0.0, 0, -0.1), 0.025, 1.36, t.dsteel, "y", 8)
    for yy in (-0.66, 0.66):
        k.box(nose.p(0.0, yy, -0.05), (0.12, 0.05, 0.12), t.paint, nose.rot)
    for yy in (-0.7, 0.7):
        tow_hook(t, 2.5, yy, 0.6, 1)
        headlamp(t, 2.42, yy * 1.79, 1.22)
    # ---- roof hatches (driver / radio operator), turret ring ----
    for yy in (-0.57, 0.57):  # driver (+Y, behind the visor) / radio operator: hinged on the front edge,
        #                                                       plate + well fully ahead of the turret (x >= 1.24) and beside the mantlet
        hatch(t, Fr((1.45, yy, 1.81), (0, 0, PI / 2)), 0.46, 0.42, bolts=6, part="hatch_driver" if yy > 0 else "hatch_radio", hi=100)
        crew_well(t, hull, (1.45, yy, 1.81), 0.38, 0.42, 0.5, drive=yy > 0)
    # ---- engine deck: two access hatches, louvre grilles, rear muffler, tow hooks, lights ----
    for yy in (-0.45, 0.45):  # hinged on the outer edges, front edge at x -1.12 (behind the turret bin), engine bay below
        hatch(t, Fr((-1.42, yy, 1.66), (0, 0, PI) if yy > 0 else (0, 0, 0)), 0.6, 0.72, bolts=0, part="hatch_engine_l" if yy > 0 else "hatch_engine_r", hi=100)
        well(t, deck, Fr((-1.42, yy, 1.66)), 0.52, 0.62, 0.4)
    engine(t, (-1.42, 0, 1.4), (0.42, 1.3, 0.22))
    for xx in (-2.05, -2.45):
        for i in range(9):
            k.box((xx, -0.72 + i * 0.18, 1.69), (0.32, 0.1, 0.02), t.dsteel, (rad(30), 0, 0))
        k.box((xx, 0, 1.675), (0.36, 1.66, 0.02), t.black)
    k.lathe([(0, -0.55), (0.17, -0.55, "h"), (0.18, -0.5), (0.18, 0.5), (0.17, 0.55, "h"), (0, 0.55)], (-2.96, -0.1, 0.98), t.rust, 22, "y")
    for yy in (-0.55, 0.35):
        k.ring((-2.96, yy - 0.1, 0.98), 0.185, 0.018, t.dsteel, "y", 22, 5)
    t.P.append(lib.pipe([(-2.74, 0.55, 1.25), (-2.9, 0.55, 1.2), (-2.96, 0.4, 1.12)], 0.05, t.rust))
    k.lathe([(0.05, 0), (0.06, 0.1, "h"), (0.07, 0.1, "h"), (0.07, 0.2), (0.055, 0.2)], (-2.96, -0.66, 0.98), t.dsteel, 12, "-y")
    k.rivets((-2.766, -0.9, 1.5), (-2.766, 0.9, 1.5), 12, 0.024, t.paint, (-1, 0, 0))
    k.lathe([(0, -0.02), (0.13, -0.02, "h"), (0.13, 0.025, "h"), (0.1, 0.04), (0, 0.045)], (-2.765, 0.4, 1.3), t.paint, 22, "-x")
    for i in range(6):
        a = 2 * PI * i / 6
        k.bolt((-2.795, 0.4 + math.cos(a) * 0.1, 1.3 + math.sin(a) * 0.1), (-1, 0, 0), 0.016, t.dsteel)
    k.box((-2.81, -0.45, 1.5), (0.09, 0.66, 0.05), t.paint2)  # smoke candle rack
    for i in range(5):
        k.cyl((-2.81, -0.7 + i * 0.125, 1.62), 0.045, 0.2, t.paint2, "z", 12)
        k.cyl((-2.81, -0.7 + i * 0.125, 1.725), 0.03, 0.02, t.dsteel, "z", 10)
    for yy in (-0.72, 0.72):
        tow_hook(t, -2.82, yy, 0.6, -1)
        k.box((-2.78, yy, 1.4), (0.06, 0.12, 0.08), t.paint)
        k.box((-2.815, yy, 1.4), (0.01, 0.08, 0.05), M("#c22b22", 0.3, emit="#ff3a2a", strength=1.5))
    # ---- fender stowage: wooden box + shovel + axe (left), storage bin + jack + cable (right), tow cable ----
    t.box((0.4, 0.34, 0.26), (2.03, 1.2, 1.35), t.wood, 0.02)
    for zz in (1.29, 1.36, 1.43):
        k.box((2.03, 1.372, zz), (0.41, 0.012, 0.012), shade_m(t, "#5e3d22", 0.85))
    for xx in (1.85, 2.21):
        k.box((xx, 1.2, 1.35), (0.03, 0.35, 0.27), shade_m(t, "#6b4426", 0.82))
    shovel(t, -0.75, 0.95, 1.33, 1.25)
    axe(t, -2.1, -1.1, 1.33, 1.26)
    bin_box(t, (-1.6, -1.2, 1.38), (0.95, 0.4, 0.34), face=(1, -1), lid="lid_bin_fender")
    jack(t, 0.2, -1.32, 1.3)
    cable(t, [(-2.55, 1.08, 1.25), (-1.8, 1.07, 1.25), (-1.05, 1.08, 1.25)])
    # ---- turret: ring collar, faceted sloped body, roof plate, mantlet + short gun + coax, side hatches, cupola, bin ----
    tx, tz = 0.22, 1.82
    with lib.part("turret", kind="turn", pivot=(tx, 0, tz), axis=(0, 0, 1), lo=-180, hi=180):  # yaw, positive = left
        k.lathe([(0, 0), (0.86, 0, "h"), (0.86, 0.07, "h"), (0, 0.07)], (tx, 0, tz - 0.01), t.paint2, 40)
        bot = [(0.98, 0.58), (0.78, 0.9), (-0.82, 0.9), (-1.0, 0.56)]
        top = [(0.92, 0.5), (0.66, 0.7), (-0.66, 0.7), (-0.84, 0.44)]
        TZ1 = tz + 0.62
        t.P.append(
            chull([(tx + x, s * y, tz + 0.05) for x, y in bot for s in (-1, 1)] + [(tx + x, s * y, TZ1) for x, y in top for s in (-1, 1)], t.paint, 0.065)
        )
        t.P.append(
            chull(
                [(tx + x * 0.97, s * y * 0.97, TZ1 - 0.01) for x, y in top for s in (-1, 1)]
                + [(tx + x * 0.95, s * y * 0.95, TZ1 + 0.035) for x, y in top for s in (-1, 1)],
                t.paint,
                0.012,
            )
        )
        cx = tx - 0.52  # crew space inside the turret, open under the cupola
        cut(
            t.P[-2:],
            [
                cutter_box(t, (tx, 0, (tz + 0.12 + TZ1 - 0.06) / 2), (1.2, 1.0, TZ1 - 0.06 - tz - 0.12)),
                cutter_cyl(t, (cx, 0, (tz + 0.12 + TZ1 + 0.06) / 2), 0.25, TZ1 + 0.06 - tz - 0.12),
            ]
            + [cutter_box(t, (tx + 0.1, s * 0.7, tz + 0.33), (0.5, 0.6, 0.32)) for s in (-1, 1)],
        )  # side door openings into the crew space
        seat(t, (cx + 0.05, 0, tz + 0.26), (1, 0), 0.26, 0.11)
        gz = tz + 0.33
        for yy in (-0.45, 0.45):  # visors either side of the mantlet
            k.box((tx + 0.99, yy, gz + 0.06), (0.1, 0.18, 0.12), t.paint)
            k.box((tx + 1.042, yy, gz + 0.07), (0.01, 0.13, 0.025), t.glass)
        with lib.part("barrel", kind="turn", pivot=(tx + 1.03, 0, gz), axis=(0, -1, 0), lo=-8, hi=20):  # mantlet + gun + coax pitch up
            t.box((0.2, 0.66, 0.44), (tx + 1.03, 0, gz), bevel=0.07)
            k.lathe(
                [
                    (0, 0),
                    (0.125, 0, "h"),
                    (0.125, 0.26, "h"),
                    (0.1, 0.3),
                    (0.085, 0.34),
                    (0.078, 1.1),
                    (0.09, 1.13, "h"),
                    (0.09, 1.25, "h"),
                    (0.055, 1.25, "h"),
                    (0.055, 1.1),
                    (0, 1.1),
                ],
                (tx + 1.12, 0, gz),
                t.paint,
                22,
                "x",
            )
            k.cyl((tx + 1.2, -0.21, gz - 0.02), 0.026, 0.18, t.dsteel, "x", 8)
            breech(t, tx + 0.15, tx + 0.94, gz, 0.24, 0.24)
        tilt = math.atan2(0.2, 0.57)
        for s in (-1, 1):
            f = Fr((tx + 0.1, s * 0.8, tz + 0.33), (-s * (PI / 2 - tilt), 0, 0) if s > 0 else (PI / 2 - tilt, 0, 0))
            for dx in (-0.15, 0.15):  # two-leaf side door: each leaf on the pin of its outer edge, opens outward
                with lib.part(
                    f"door_turret_{'l' if s > 0 else 'r'}_{'front' if dx > 0 else 'back'}",
                    kind="hinge",
                    pivot=f.p(0.29 if dx > 0 else -0.29, 0, 0.03),
                    axis=f.d(0, 1 if dx > 0 else -1, 0),
                    lo=0,
                    hi=110,
                ):
                    hatch(t, Fr(f.p(dx, 0, 0.0), f.rot), 0.28, 0.42, hinge=False, handle=False)
                    k.box(f.p(dx, 0.05, 0.05), (0.14, 0.04, 0.03), t.glass, f.rot)
            for dx in (-0.29, 0.29):
                k.lathe([(0, -0.12), (0.024, -0.12, "h"), (0.024, 0.12, "h"), (0, 0.12)], f.p(dx, 0, 0.03), t.dsteel, 10, f.d(0, 1, 0))
            k.rivets((tx - 0.6, s * 0.73, TZ1 - 0.07), (tx + 0.62, s * 0.73, TZ1 - 0.07), 9, 0.024, t.paint, (0, s * math.cos(tilt), math.sin(tilt)))
            if v.get("mark"):
                mark(t, v["mark"], (tx - 0.55, s * 0.82, tz + 0.35), (PI / 2 - tilt, 0, 0) if s < 0 else (PI / 2 - tilt, 0, PI), 0.34)
        # cupola: open drum (dark sleeve inside), vision blocks with armour shutters, lid, handle
        k.lathe(
            [
                (0.22, 0),
                (0.36, 0, "h"),
                (0.36, 0.05, "h"),
                (0.31, 0.06),
                (0.31, 0.24, "h"),
                (0.34, 0.24, "h"),
                (0.34, 0.29, "h"),
                (0.27, 0.31, "h"),
                (0.22, 0.31, "h"),
                (0.22, 0),
            ],
            (cx, 0, TZ1),
            t.paint,
            32,
        )
        k.lathe([(0.217, 0.31), (0.217, -0.1)], (cx, 0, TZ1), t.dark, 32)
        for i in range(5):
            a = 2 * PI * i / 5 + PI / 5
            k.box((cx + math.cos(a) * 0.31, math.sin(a) * 0.31, TZ1 + 0.15), (0.05, 0.14, 0.06), t.glass, (0, 0, a))
            k.box((cx + math.cos(a) * 0.33, math.sin(a) * 0.33, TZ1 + 0.205), (0.05, 0.18, 0.025), t.paint, (0, 0, a))
        with lib.part("hatch_cupola", kind="hinge", pivot=(cx - 0.25, 0, TZ1 + 0.31), axis=(0, -1, 0), lo=0, hi=105):  # lid hinged at the back
            k.lathe([(0, 0), (0.25, 0, "h"), (0.25, 0.03), (0.2, 0.07), (0, 0.09)], (cx, 0, TZ1 + 0.31), t.paint, 28)
            k.beam((cx - 0.08, 0.0, TZ1 + 0.42), (cx + 0.08, 0.0, TZ1 + 0.42), 0.022, 0.022, t.steel)
        k.lathe([(0, 0), (0.09, 0, "h"), (0.09, 0.05), (0.05, 0.09), (0, 0.1)], (tx + 0.35, 0, TZ1 + 0.03), t.paint, 16)  # vent dome
        for x, y in ((tx + 0.7, 0.45), (tx + 0.7, -0.45), (tx - 0.75, 0.3)):  # lifting eyes
            k.ring((x, y, TZ1 + 0.06), 0.045, 0.014, t.dsteel, "y", 12, 5)
        bx = tx - 1.1
        bin_box(t, (bx, 0, tz + 0.36), (0.38, 1.15, 0.42), face=(0, -1), lid="lid_bin_turret", hi=100)
        k.rivets((bx, -0.5, tz + 0.57), (bx, 0.5, tz + 0.57), 7, 0.022, t.paint, (0, 0, 1))
        if v.get("mark"):
            mark(t, v["mark"], (bx - 0.2, 0, tz + 0.33), (PI / 2, 0, -PI / 2), 0.24)
    # ---- antenna (rear right) on a base, with its wooden rest trough ----
    k.lathe([(0, 0), (0.06, 0, "h"), (0.06, 0.05), (0.03, 0.12), (0, 0.14)], (-0.65, -1.12, 1.81), t.dsteel, 12)
    t.P.append(lib.rod((-0.65, -1.12, 1.9), (-0.9, -1.18, 4.0), 0.012, t.dsteel))
    return t.done("tank")


def shade_m(t, c, r):
    return M(c, r)


# ---------------- T-34-like (round cast turret, sloped hull, Christie wheels) ----------------
def tank_t34(v):
    t = T(v)
    k = t.k
    sp = dict(
        ty=1.2,
        tw=0.5,
        th=0.06,
        pitch=0.172,
        spr=(-2.66, 0.52, 0.32),
        idl=(2.64, 0.52, 0.31),
        wheels=[(x, 0.41) for x in (-1.92, -0.96, 0.0, 0.96, 1.92)],
        pads=1,
        horn_every=2,
        bolts=8,
        holes=6,
        wseg=24,
        teeth=10,
        spokes=8,
    )
    running_gear(t, sp)
    # ---- hull: lower hull + nose, sloped upper hull (glacis, sponsons, rear), roof plate, mudguards ----
    t.P.append(prism_y([(-2.8, 0.42), (2.5, 0.42), (2.98, 1.0), (-3.08, 1.0)], -0.93, 0.93, t.pdust, 0.04))
    lower = t.P[-1]
    t.P.append(
        chull([(x, s * y, z) for s in (-1, 1) for x, y, z in ((2.98, 1.45, 1.0), (-3.08, 1.45, 1.0), (1.78, 1.12, 1.6), (-2.78, 1.12, 1.6))], t.paint, 0.05)
    )
    upper = t.P[-1]
    t.box((4.48, 2.16, 0.035), (-0.5, 0, 1.612), bevel=0.012)
    roof = t.P[-1]
    for y in (-1, 1):
        t.P.append(
            chull(
                [
                    (2.92, y * 0.95, 1.0),
                    (2.92, y * 1.45, 1.0),
                    (2.92, y * 0.95, 0.965),
                    (2.92, y * 1.45, 0.965),
                    (3.26, y * 0.95, 0.84),
                    (3.26, y * 1.45, 0.84),
                    (3.25, y * 0.95, 0.81),
                    (3.25, y * 1.45, 0.81),
                ],
                t.paint,
                0.01,
            )
        )
        t.P.append(
            chull(
                [
                    (-3.0, y * 0.95, 1.0),
                    (-3.0, y * 1.45, 1.0),
                    (-3.0, y * 0.95, 0.965),
                    (-3.0, y * 1.45, 0.965),
                    (-3.2, y * 0.95, 0.9),
                    (-3.2, y * 1.45, 0.9),
                    (-3.19, y * 0.95, 0.87),
                    (-3.19, y * 1.45, 0.87),
                ],
                t.paint,
                0.01,
            )
        )
    # ---- glacis: driver hatch with periscopes, MG ball, spare links, headlamp, tow hooks, weld seams ----
    ga = math.atan2(0.6, 1.2)
    gl = Fr((2.38, 0, 1.3), (0, ga, 0))
    f = Fr(gl.p(0.02, 0.36, 0.0), gl.rot)
    with lib.part("hatch_driver", kind="hinge", pivot=f.p(-0.28, 0, 0.03), axis=f.d(0, -1, 0), lo=0, hi=70):  # hinged on its upper edge, swings up
        t.P.append(lib.box((0.52, 0.56, 0.05), f.p(0, 0, 0.025), t.paint, 0.02, f.rot))
        for dy in (-0.13, 0.13):
            k.box(f.p(-0.2, dy, 0.08), (0.08, 0.16, 0.07), t.paint, f.rot)
            k.box(f.p(-0.163, dy, 0.085), (0.01, 0.12, 0.035), t.glass, f.rot)
        k.beam(f.p(0.15, -0.08, 0.06), f.p(0.15, 0.08, 0.06), 0.022, 0.022, t.steel, up=f.d(0, 0, 1))
    for dy in (-0.18, 0.18):
        k.lathe([(0, -0.07), (0.03, -0.07, "h"), (0.03, 0.07, "h"), (0, 0.07)], f.p(-0.28, dy, 0.03), t.dsteel, 10, f.d(0, 1, 0))
    cut([lower, upper], [cutter_box(t, f.p(0, 0, -0.19), (0.44, 0.48, 0.62), f.rot)])  # driver's station behind the glacis hatch
    seat(t, f.p(-0.12, 0, -0.38), (1, 0), 0.26, 0.15)
    levers(t, 2.3, 0.36, 0.95, 0.25)
    mg_ball(t, *gl.p(0.12, -0.52, 0.0), r=0.11, n=gl.d(0, 0, 1))
    for yy in (-0.8, -0.27, 0.27, 0.8):  # spare track links stowed on the lower glacis, gaps between them
        spare_flat(k, Fr(gl.p(0.47, yy, 0.0), gl.rot), 0.44, 0.19, t.slink, t.dsteel)
    for yy in (-0.535, 0.0, 0.535):  # clamp brackets between the links
        k.box(gl.p(0.47, yy, 0.03), (0.3, 0.05, 0.06), t.paint, gl.rot)
        k.bolt(gl.p(0.47, yy, 0.06), gl.d(0, 0, 1), 0.016, t.dsteel)
    headlamp(t, 2.74, 0.98, 1.12)
    for yy in (-0.72, 0.72):
        tow_hook(t, 2.86, yy, 0.8, 1)
    for y in (-1, 1):  # weld seams glacis/sponson
        k.beam((2.97, y * 1.44, 1.01), (1.79, y * 1.115, 1.61), 0.03, 0.03, t.paint2)
    # ---- sponson sides: grab handles, fuel drums, spare links, tow cable, tools ----
    sa = math.atan2(0.33, 0.6)
    for s in (-1, 1):
        nv = (0, s * math.cos(sa), math.sin(sa))

        def side(x, z, s=s):
            return (x, s * (1.45 - (z - 1.0) * 0.55), z)

        for x0 in (0.9, -0.3):
            grab(t, side(x0, 1.42), side(x0 + 0.7, 1.42), nv, 0.07, 2)
        for xc in (-1.3, -2.15):
            fuel_tank(t, xc, s * (1.23 + 0.13), 1.47, 0.135, 0.62, nv)
        for xc in (1.35, 1.75):
            p = side(xc, 1.28)
            k.box((p[0], p[1] + s * 0.026, p[2] + 0.015), (0.16, 0.05, 0.4), t.link, (s * sa, 0, 0))
        cable(t, [side(1.6, 1.08), side(0.2, 1.08), side(-1.2, 1.08), side(-2.5, 1.08)], 0.024)
    for s, x0, L, tool in ((-1, 0.3, 1.4, shovel_f), (1, 0.0, 1.0, axe_f)):  # tools flat on the sloped sponsons
        tool(t, Fr((x0, s * (1.45 - 0.22 * 0.55), 1.22), (-s * (PI / 2 - sa), 0, 0)), L)
    # ---- engine deck: access hatch with bolts, louvre grilles, filler caps ----
    hatch(t, Fr((-1.75, 0, 1.63), (0, 0, PI / 2)), 0.82, 0.9, bolts=10, part="hatch_engine", hi=95)
    well(t, [upper, roof], Fr((-1.75, 0, 1.63)), 0.8, 0.72, 0.45)
    engine(t, (-1.75, 0, 1.33), (0.6, 0.5, 0.25))
    for yy in (-0.85, 0.85):
        for i in range(7):
            k.box((-1.75 - 0.42 + i * 0.14, yy, 1.66), (0.08, 0.32, 0.02), t.dsteel, (0, rad(30), 0))
        k.box((-1.75, yy, 1.635), (1.0, 0.36, 0.02), t.black)
    for yy in (-0.5, 0.5):
        k.lathe([(0, 0), (0.08, 0, "h"), (0.08, 0.04, "h"), (0.06, 0.06), (0, 0.065)], (-0.85, yy, 1.63), t.paint2, 16)
    # ---- rear: round transmission hatch with bolt ring, exhausts with covers, smoke drums, tow hooks ----
    rp = Fr((-2.93, 0, 1.3), (0, -math.atan2(0.6, 0.3), 0))  # local +Z = out of the rear plate, local +X = up the slope
    cut([lower, upper], [cutter_cyl(t, rp.p(0, 0, -0.15), 0.29, 0.4, rp.d(0, 0, 1))])  # transmission bay behind the round hatch
    k.box(rp.p(-0.02, 0, -0.27), (0.4, 0.44, 0.12), t.inner, rp.rot)  # gearbox casing + final drive shaft
    k.cyl(rp.p(0.0, 0, -0.2), 0.05, 0.56, t.dsteel, "y", 10)
    with lib.part("hatch_rear", kind="hinge", pivot=rp.p(0.36, 0, 0.03), axis=rp.d(0, 1, 0), lo=0, hi=90):  # hinged at the top, swings out
        k.lathe([(0, -0.02), (0.34, -0.02, "h"), (0.34, 0.03, "h"), (0.31, 0.045, "h"), (0, 0.045)], rp.p(0, 0, 0), t.paint, 32, rp.d(0, 0, 1))
        for i in range(12):
            a = 2 * PI * i / 12
            k.bolt(rp.p(math.cos(a) * 0.3, math.sin(a) * 0.3, 0.035), rp.d(0, 0, 1), 0.018, t.dsteel)
    for dy in (-0.16, 0.16):  # hinge knuckles on the upper edge
        k.lathe([(0, -0.06), (0.026, -0.06, "h"), (0.026, 0.06, "h"), (0, 0.06)], rp.p(0.36, dy, 0.03), t.dsteel, 10, rp.d(0, 1, 0))
    for yy in (-0.62, 0.62):
        k.lathe(
            [(0.06, -0.15), (0.075, -0.15, "h"), (0.075, 0.12, "h"), (0.085, 0.14), (0.085, 0.18, "h"), (0.055, 0.18, "h"), (0.055, 0.0)],
            (-3.0, yy, 0.76),
            t.rust,
            16,
            "-x",
        )
        k.box((-3.04, yy, 0.88), (0.3, 0.26, 0.04), t.paint, (0, rad(-10), 0))
        tow_hook(t, -2.92, yy * 1.1, 0.55, -1)
        k.lathe([(0, -0.22), (0.12, -0.22, "h"), (0.12, 0.22, "h"), (0, 0.22)], (-3.07, yy * 0.95, 1.12), t.paint2, 16, "y")
    # ---- turret: collar, faceted hexagonal turret (flat sloped sides), roof plate, cast mantlet + long gun, coax, twin
    #      round 'ear' hatches, periscopes, vent dome, vision blocks, pistol ports, handrails above the number, lifting eyes ----
    tx, tz = 0.62, 1.63
    with lib.part("turret", kind="turn", pivot=(tx, 0, tz), axis=(0, 0, 1), lo=-180, hi=180):  # yaw, positive = left
        k.lathe([(0, 0), (1.0, 0, "h"), (1.0, 0.06, "h"), (0, 0.06)], (tx, 0, tz - 0.02), t.paint2, 40)
        H = 0.74
        TZ1 = tz + H
        bot = [(1.12, 0.62), (0.62, 1.1), (-0.8, 1.1), (-1.24, 0.6)]
        top = [(0.96, 0.47), (0.48, 0.85), (-0.66, 0.85), (-1.04, 0.46)]
        t.P.append(
            chull([(tx + x, s * y, tz + 0.03) for x, y in bot for s in (-1, 1)] + [(tx + x, s * y, TZ1) for x, y in top for s in (-1, 1)], t.paint, 0.05)
        )
        t.P.append(chull([(tx + x * 0.97, s * y * 0.97, z) for x, y in top for s in (-1, 1) for z in (TZ1 - 0.01, TZ1 + 0.035)], t.paint, 0.012))
        cut(
            t.P[-2:],
            [cutter_box(t, (tx - 0.05, 0, (tz + 0.12 + TZ1 - 0.06) / 2), (1.3, 1.24, H - 0.18))]  # crew space, open under the ear hatches
            + [cutter_cyl(t, (tx - 0.42, s * 0.38, TZ1), 0.2, 0.2) for s in (-1, 1)],
        )
        for s in (-1, 1):
            seat(t, (tx - 0.37, s * 0.38, tz + 0.3), (1, 0), 0.26, 0.15)
        tilt = math.atan2(1.1 - 0.85, H - 0.03)  # side plate lean

        def sidey(z):  # side plate y at height z (outer surface)
            return 1.1 - (z - tz - 0.03) * (1.1 - 0.85) / (H - 0.03)

        for s in (-1, 1):  # weld seams on the side/front and side/rear edges
            for (x0, y0), (x1, y1) in ((bot[0], top[0]), (bot[1], top[1]), (bot[2], top[2]), (bot[3], top[3])):
                k.beam((tx + x0, s * y0, tz + 0.05), (tx + x1, s * y1, TZ1 - 0.02), 0.03, 0.03, t.paint2)
        gz = tz + 0.33
        with lib.part("barrel", kind="turn", pivot=(tx + 1.08, 0, gz), axis=(0, -1, 0), lo=-5, hi=25):  # mantlet + gun + coax pitch up
            t.box((0.32, 0.86, 0.5), (tx + 1.13, 0, gz), bevel=0.12)  # cast mantlet
            t.box((0.12, 0.22, 0.3), (tx + 1.27, 0.0, gz), bevel=0.04)  # gun cradle boss
            k.lathe(
                [
                    (0, 0),
                    (0.135, 0, "h"),
                    (0.135, 0.28, "h"),
                    (0.1, 0.34),
                    (0.085, 0.43),
                    (0.074, 1.7),
                    (0.084, 1.73, "h"),
                    (0.084, 1.82, "h"),
                    (0.05, 1.82, "h"),
                    (0.05, 1.7),
                    (0, 1.7),
                ],
                (tx + 1.3, 0, gz),
                t.paint,
                22,
                "x",
            )
            k.cyl((tx + 1.31, -0.26, gz - 0.07), 0.034, 0.08, t.paint, "x", 10)  # coax MG port
            k.cyl((tx + 1.36, -0.26, gz - 0.07), 0.016, 0.1, t.black, "x", 8)
            k.cyl((tx + 1.29, 0.26, gz + 0.12), 0.03, 0.02, t.glass, "x", 10)  # gun sight aperture
            breech(t, tx + 0.2, tx + 0.98, gz, 0.26, 0.26)
        for s in (-1, 1):  # twin round 'ear' hatches with hinges, handles and bolt rings
            hc = (tx - 0.42, s * 0.38, TZ1 + 0.034)
            with lib.part(
                "hatch_turret_l" if s > 0 else "hatch_turret_r", kind="hinge", pivot=(hc[0] - 0.27, hc[1], hc[2] + 0.03), axis=(0, -1, 0), lo=0, hi=105
            ):
                k.lathe([(0, 0), (0.26, 0, "h"), (0.26, 0.03, "h"), (0.235, 0.065), (0.13, 0.085), (0, 0.09)], hc, t.paint, 28)
                for i in range(8):
                    a = 2 * PI * (i + 0.5) / 8
                    k.bolt((hc[0] + math.cos(a) * 0.215, hc[1] + math.sin(a) * 0.215, hc[2] + 0.04), (0, 0, 1), 0.013, t.paint2)
                k.lathe([(0, -0.08), (0.03, -0.08, "h"), (0.03, 0.08, "h"), (0, 0.08)], (hc[0] - 0.27, hc[1], hc[2] + 0.03), t.dsteel, 10, "y")
                k.beam((hc[0] + 0.1, hc[1] - 0.07, hc[2] + 0.12), (hc[0] + 0.1, hc[1] + 0.07, hc[2] + 0.12), 0.02, 0.02, t.steel)
                for dy in (-0.07, 0.07):
                    k.beam((hc[0] + 0.1, hc[1] + dy, hc[2] + 0.12), (hc[0] + 0.1, hc[1] + dy, hc[2] + 0.07), 0.018, 0.018, t.steel)
            px = tx + 0.22  # periscope: armoured hood, glass, rain brow
            k.box((px, s * 0.5, TZ1 + 0.09), (0.18, 0.14, 0.12), t.paint)
            k.box((px + 0.093, s * 0.5, TZ1 + 0.09), (0.012, 0.1, 0.04), t.glass)
            k.box((px + 0.08, s * 0.5, TZ1 + 0.16), (0.08, 0.17, 0.025), t.paint)
            zv = tz + 0.47  # vision block on the front of the side plate
            f = Fr((tx + 0.36, s * (sidey(zv) + 0.03), zv), (s * tilt, 0, 0) if s > 0 else (-tilt, 0, 0))
            k.box(f.p(0, 0, 0), (0.24, 0.07, 0.12), t.paint, f.rot)
            k.box(f.p(0, s * 0.037, 0.005), (0.16, 0.012, 0.03), t.glass, f.rot)
            zp = tz + 0.24  # pistol port plug
            k.lathe(
                [(0.07, 0), (0.07, 0.025, "h"), (0.05, 0.04), (0, 0.045)],
                (tx - 0.62, s * (sidey(zp) - 0.01), zp),
                t.paint,
                14,
                (0, s * math.cos(tilt), math.sin(tilt)),
            )
            zr = tz + 0.6  # handrail above the number
            yr = sidey(zr) + 0.075
            k.cyl((tx - 0.12, s * yr, zr), 0.02, 0.9, t.paint2, "x", 8)
            for xx in (-0.5, 0.0, 0.28):
                k.beam((tx + xx, s * yr, zr), (tx + xx, s * (sidey(zr) - 0.01), zr), 0.022, 0.022, t.paint2)
            if v.get("mark"):
                zm = tz + 0.33
                mark(t, v["mark"], (tx - 0.12, s * (sidey(zm) + 0.006), zm), (PI / 2 - tilt, 0, 0) if s < 0 else (PI / 2 - tilt, 0, PI), 0.32)
        k.lathe([(0, 0), (0.12, 0, "h"), (0.12, 0.04), (0.08, 0.09), (0, 0.1)], (tx + 0.42, 0, TZ1 + 0.03), t.paint, 18)  # vent dome
        for x, y in ((tx + 0.72, 0.3), (tx + 0.72, -0.3), (tx - 0.86, 0.0)):  # lifting eyes
            k.ring((x, y, TZ1 + 0.075), 0.045, 0.014, t.dsteel, "y", 12, 5)
        rp = Fr((tx - 1.14, 0, tz + 0.38), (0, math.atan2(0.2, H - 0.03) - PI / 2, 0))  # bolted gun-removal plate on the rear face
        for i in range(6):
            k.bolt(rp.p(-0.12 + (i // 3) * 0.24, -0.28 + (i % 3) * 0.28, 0.0), rp.d(0, 0, 1), 0.016, t.paint2)
    # ---- antenna on the right sponson ----
    k.lathe([(0, 0), (0.06, 0, "h"), (0.06, 0.05), (0.03, 0.12), (0, 0.14)], (1.55, -1.25, 1.36), t.dsteel, 12, (0, -0.5, 0.86))
    t.P.append(lib.rod((1.5, -1.3, 1.45), (1.3, -1.36, 3.95), 0.012, t.dsteel))
    return t.done("tank")


# ---------------- Tiger-like (big box hull, interleaved wheels, horseshoe turret, 88 + muzzle brake, camo) ----------------
def tank_tiger(v):
    t = T(v)
    camo_m = M(v["camo_col"], 0.48, 0.1)
    k = t.k
    wheels = []
    for i in range(8):
        x = -1.96 + i * 0.56
        wheels.append((x, 0.4, 0.13, 0.2) if i % 2 == 0 else (x, 0.4, -0.13, 0.2))
    sp = dict(ty=1.4, tw=0.7, th=0.07, pitch=0.18, spr=(2.72, 0.53, 0.36), idl=(-2.74, 0.53, 0.35), wheels=wheels, pads=2, bolts=8, wseg=22)
    running_gear(t, sp)
    # ---- hull: lower hull + nose plate, superstructure over the tracks, short glacis, roof plate ----
    n0 = len(t.P)
    t.P.append(prism_y([(-2.98, 0.45), (2.6, 0.45), (2.98, 0.98), (2.98, 1.13), (-2.98, 1.13)], -1.02, 1.02, t.pdust, 0.045))
    t.box((5.48, 3.16, 0.76), (-0.26, 0, 1.5), bevel=0.05)
    sup = t.P[-1]
    t.P.append(chull([(x, y, z) for y in (-1.02, 1.02) for x, z in ((2.48, 1.12), (2.48, 1.24), (2.99, 1.12), (2.99, 1.16))], t.paint, 0.02))
    t.box((5.4, 3.1, 0.035), (-0.26, 0, 1.895), bevel=0.012)
    roof = t.P[-1]
    t.box((0.05, 2.0, 1.2), (-3.0, 0, 1.08), bevel=0.015)
    fenders(t, -3.0, 3.02, 1.02, 1.78, 1.13, front=0.25, rear=0.18, drop=0.16)
    camo_t = t.P[n0:]  # stripe targets: hull plates, fenders, mudflaps
    for s in (-1, 1):  # interlocking plate joints at the front corners
        for i in range(4):
            k.box((2.49, s * 1.5, 1.2 + i * 0.18), (0.06, 0.16, 0.08), t.paint2)
    # ---- front plate: visor, MG ball, two Bosch lamps, tow shackles, bolt rows ----
    visor(t, 2.5, 0.58, 1.6, 0.52, 0.24)
    mg_ball(t, 2.5, -0.62, 1.58, 0.12)
    for yy in (-1.25, 1.25):
        k.lathe([(0, -0.14), (0.05, -0.14), (0.1, -0.08), (0.11, -0.01, "h"), (0.11, 0.0)], (2.42, yy, 2.02), t.paint, 18, "x")
        k.ring((2.425, yy, 2.02), 0.105, 0.014, t.steel, "x", 18, 6)
        k.lathe([(0.095, -0.01), (0.07, 0.02), (0, 0.03)], (2.42, yy, 2.02), t.lamp, 18, "x")
        k.cyl((2.35, yy, 1.94), 0.025, 0.1, t.dsteel, "z", 8)
    for yy in (-0.78, 0.78):
        tow_hook(t, 2.94, yy, 0.82, 1)
    k.rivets((2.505, -1.4, 1.84), (2.505, 1.4, 1.84), 16, 0.026, t.paint, (1, 0, 0))
    k.rivets((2.985, -0.95, 0.96), (2.985, 0.95, 0.96), 10, 0.024, t.paint, (1, 0, 0))
    # ---- hull sides: long tow cables, cleaning-rod tube, tools, bolt rows ----
    for s in (-1, 1):
        y = s * 1.58
        cable(t, [(2.3, y + s * 0.04, 1.7), (0.5, y + s * 0.045, 1.66), (-1.3, y + s * 0.045, 1.66), (-2.7, y + s * 0.04, 1.7)], 0.03)
        for x in (1.6, 0.0, -1.8):
            k.box((x, y + s * 0.03, 1.66), (0.06, 0.07, 0.1), t.dsteel)
        k.rivets((-2.9, y, 1.2), (2.4, y, 1.2), 26, 0.024, t.paint, (0, s, 0))
    k.cyl((-0.3, 1.66, 1.4), 0.055, 2.6, t.paint2, "x", 12)
    for x in (-1.3, 0.7):
        k.box((x, 1.64, 1.4), (0.05, 0.1, 0.14), t.dsteel)
    shovel_f(t, Fr((1.0, -1.58, 1.42), (PI / 2, 0, 0)), 1.6)
    axe_f(t, Fr((-1.25, -1.58, 1.45), (PI / 2, 0, 0)), 1.1)
    # ---- engine deck: radiator grilles, fan grilles, engine hatch ----
    # hinged at the back; hinge-to-front-edge 0.67 < 0.70, so the swinging front edge passes under the turret bin (x < -1.75 at z 2.11)
    hatch(t, Fr((-2.16, 0, 1.91), (0, 0, -PI / 2)), 0.95, 0.66, bolts=10, part="hatch_engine", hi=100)
    hcut = [cutter_box(t, (-2.16, 0, 1.91 + (0.12 - 0.5) / 2), (0.58, 0.84, 0.62))]
    engine(t, (-2.16, 0, 1.6), (0.5, 0.7, 0.3))
    # ---- driver (+Y, behind the visor) / radio operator hatches on the hull roof, hinged on their outer edges, crew wells below ----
    for yy in (-0.62, 0.62):
        hatch(t, Fr((1.85, yy, 1.91), (0, 0, PI) if yy > 0 else (0, 0, 0)), 0.56, 0.5, bolts=0, part="hatch_driver" if yy > 0 else "hatch_radio", hi=100)
        hcut.append(cutter_box(t, (1.85, yy, 1.91 + (0.12 - 0.5) / 2), (0.46, 0.4, 0.62)))
        seat(t, (1.8, yy, 1.91 - 0.36), (1, 0), 0.26, 0.11)
        if yy > 0:
            levers(t, 1.95, yy, 1.44, 0.3)
    cut([sup, roof], hcut, keep=True)
    for yy in (-1.08, 1.08):
        k.box((-1.9, yy, 1.915), (1.5, 0.66, 0.02), t.black)
        for i in range(10):
            k.box((-2.55 + i * 0.145, yy, 1.94), (0.09, 0.62, 0.02), t.dsteel, (0, rad(-30), 0))
        k.lathe([(0, 0), (0.24, 0, "h"), (0.24, 0.04, "h"), (0, 0.04)], (-1.15, yy * 0.95, 1.91), t.black, 24)
        for rr in (0.08, 0.15, 0.22):
            k.ring((-1.15, yy * 0.95, 1.955), rr, 0.012, t.dsteel, "z", 24, 4)
    # ---- rear: exhaust stacks with guards, Feifel air filters + ducts, jack, tow hooks ----
    for yy in (-0.62, 0.62):
        k.lathe([(0.075, -0.4), (0.075, 0.25), (0.09, 0.28, "h"), (0.09, 0.32, "h"), (0.06, 0.32, "h"), (0.06, 0.1)], (-3.12, yy, 1.5), t.rust, 16, "z")
        t.P.append(lib.pipe([(-3.0, yy, 1.12), (-3.08, yy, 1.1), (-3.12, yy, 1.18)], 0.07, t.rust))
        k.box((-3.2, yy, 1.62), (0.04, 0.26, 0.46), t.paint)
        tow_hook(t, -3.02, yy * 1.15, 0.62, -1)
    for yy in (-1.15, 1.15):
        k.lathe([(0, -0.25), (0.15, -0.25, "h"), (0.16, -0.2), (0.16, 0.2), (0.15, 0.25, "h"), (0, 0.25)], (-3.18, yy, 1.35), t.paint, 18, "y")
        k.ring((-3.18, yy, 1.35), 0.162, 0.012, t.dsteel, "y", 18, 4)
        t.P.append(lib.pipe([(-3.18, yy, 1.5), (-3.18, yy, 1.85), (-2.9, yy, 1.94)], 0.05, t.paint2))
    jack_f(t, Fr((-3.11, 0.0, 1.66), (0, 0, PI / 2)))
    # ---- camo (reel v10 'bounce off'): long wavy olive stripes wrapping hull sides, deck, plates, fenders, turret, mantlet
    #      and barrel as one pattern: transverse bands leaning alternately, plus two long bands down the deck and turret ----
    #      a wider mid-tone band under each stripe (lower) fakes the soft sprayed edge. The stripe volumes are made once and
    #      wrapped per moving part (hull / turret / gun), so the stripes on the turret and gun ride with them.
    halo_m = M(mix(v["body"], v["camo_col"], 0.45), 0.48, 0.1)
    tones = []
    for tone, extra, lift, nres in ((halo_m, 0.085, 0.0035, 20), (camo_m, 0.0, 0.0075, 24)):
        slabs = []
        for i, (x, w, lean, tw_) in enumerate(
            (
                (-2.85, 0.34, -0.4, 0.15),
                (-1.95, 0.28, 0.36, -0.2),
                (-1.0, 0.36, -0.3, 0.1),
                (-0.05, 0.3, 0.42, -0.12),
                (0.9, 0.34, -0.36, 0.18),
                (1.85, 0.3, 0.3, -0.1),
                (2.75, 0.32, -0.42, 0.12),
                (3.55, 0.26, 0.3, 0.0),
            )
        ):
            slabs.append(slab((x, 0, 1.6), (1, tw_, lean), w + extra, [(0.16, 2.3, i * 1.3, 0), (0.13, 3.1, i * 2.1, 1), (0.06, 6.0, i, 1)], n=nres, seed=i))
        for i, (y, w) in enumerate(((0.62, 0.3), (-0.55, 0.26))):
            slabs.append(slab((0, y, 2.0), (0.12, 1, 0.22), w + extra, [(0.12, 1.6, i * 1.7, 0), (0.1, 2.4, i, 1)], E=4.2, n=nres + 6, seed=20 + i))
        tones.append((tone, lift, slabs))

    def camo(targets, name, cutters=()):
        for tone, lift, slabs in tones:
            t.P.append(wrap_paint(targets, slabs, tone, lift, name, inside_any(cutters, 0.002) if cutters else None))
        for c in cutters:
            bpy.data.objects.remove(c)

    # ---- turret: horseshoe walls, roof, mantlet + 88 with double-baffle brake, cupola, hatches, smoke cups, links, bin ----
    tx, tz = 0.05, 1.91
    with lib.part("turret", kind="turn", pivot=(tx, 0, tz), axis=(0, 0, 1), lo=-180, hi=180):  # yaw, positive = left
        k.lathe([(0, 0), (1.12, 0, "h"), (1.12, 0.06, "h"), (0, 0.06)], (tx, 0, tz - 0.01), t.paint2, 40)
        outline = [(1.05, 0.95), (0.98, 1.08), (0.85, 1.12), (-0.3, 1.12)] + [
            (-0.3 + 1.12 * math.cos(rad(a)), 1.12 * math.sin(rad(a))) for a in range(100, 180, 16)
        ]
        outline += [(x, -y) for x, y in outline] + [(-1.42, 0.0)]
        TZ1 = tz + 0.84
        t.P.append(chull([(tx + x, y, z) for x, y in outline for z in (tz + 0.04, TZ1)], t.paint, 0.05))
        t.P.append(chull([(tx + x * 0.96, y * 0.96, z) for x, y in outline for z in (TZ1 - 0.01, TZ1 + 0.035)], t.paint, 0.012))
        tcamo = t.P[-2:]
        cx, cy = tx - 0.6, 0.48
        tcut = [
            cutter_box(t, (tx - 0.1, 0, (tz + 0.12 + TZ1 - 0.07) / 2), (1.6, 1.6, 0.65)),  # crew space, open under cupola + loader hatch
            cutter_cyl(t, (cx, cy, TZ1 - 0.03), 0.215, 0.24),
            cutter_box(t, (tx - 0.15, -0.5, TZ1), (0.45, 0.4, 0.24)),
        ]
        cut(tcamo, tcut, keep=True)
        seat(t, (cx + 0.05, cy, tz + 0.3), (1, 0), 0.26, 0.15)
        seat(t, (tx - 0.12, -0.5, tz + 0.3), (1, 0), 0.26, 0.15)
        gz = tz + 0.42
        with lib.part("barrel", kind="turn", pivot=(tx + 1.12, 0, gz), axis=(0, -1, 0), lo=-8, hi=15):  # mantlet + 88 + coax pitch up
            t.box((0.3, 1.96, 0.8), (tx + 1.16, 0, gz), bevel=0.09)  # broad flat mantlet plate across the front
            gcamo = t.P[-1:]
            for s in (-1, 1):  # its bolted corners
                for zz in (gz - 0.3, gz + 0.3):
                    k.bolt((tx + 1.31, s * 0.86, zz), (1, 0, 0), 0.02, t.paint2)
            for yy in (0.36, 0.5):  # binocular sight ports
                k.cyl((tx + 1.31, yy, gz + 0.14), 0.04, 0.02, t.black, "x", 12)
            k.lathe(
                [(0, -0.02), (0.08, -0.02, "h"), (0.08, 0.04, "h"), (0.06, 0.06), (0, 0.065)], (tx + 1.31, -0.42, gz + 0.06), t.paint, 14, "x"
            )  # coax MG collar
            k.cyl((tx + 1.38, -0.42, gz + 0.06), 0.022, 0.06, t.black, "x", 8)
            L = 2.32
            kb = K(route=False)
            kb.lathe(
                [
                    (0, 0),
                    (0.2, 0, "h"),
                    (0.2, 0.26, "h"),
                    (0.15, 0.32),
                    (0.11, 0.42),
                    (0.1, 0.55),
                    (0.085, L - 0.02),
                    (0.12, L, "h"),
                    (0.185, L + 0.03),
                    (0.2, L + 0.07),
                    (0.19, L + 0.11),
                    (0.14, L + 0.135, "h"),
                    (0.125, L + 0.15, "h"),
                    (0.19, L + 0.17),
                    (0.2, L + 0.21),
                    (0.19, L + 0.255),
                    (0.16, L + 0.28),
                    (0.15, L + 0.3, "h"),
                    (0.06, L + 0.3, "h"),
                    (0.06, L + 0.1),
                    (0, L + 0.1),
                ],
                (tx + 1.31, 0, gz),
                t.paint,
                28,
                "x",
            )  # 88: sleeve, barrel, bulbous double-baffle brake
            t.P.append(kb.obj("gun"))
            gcamo.append(t.P[-1])
            for dx in (0.07, 0.215):  # baffle vents either side
                for yy in (-0.196, 0.196):
                    k.box((tx + 1.31 + L + dx, yy, gz), (0.07, 0.014, 0.16), t.black)
            k.ring((tx + 1.31 + 0.55, 0, gz), 0.103, 0.014, t.paint2, "x", 22, 5)
            breech(t, tx + 0.2, tx + 1.02, gz, 0.34, 0.34)
            camo(gcamo, "camo_gun")
        # cupola: an open drum (dark sleeve inside) over the crew space + 7 vision blocks + lid
        k.lathe(
            [
                (0.22, 0),
                (0.36, 0, "h"),
                (0.36, 0.05, "h"),
                (0.32, 0.06),
                (0.32, 0.24, "h"),
                (0.35, 0.24, "h"),
                (0.35, 0.29, "h"),
                (0.28, 0.31, "h"),
                (0.22, 0.31, "h"),
                (0.22, 0),
            ],
            (cx, cy, TZ1),
            t.paint,
            32,
        )
        k.lathe([(0.217, 0.31), (0.217, -0.1)], (cx, cy, TZ1), t.dark, 32)
        for i in range(7):
            a = 2 * PI * i / 7
            k.box((cx + math.cos(a) * 0.32, cy + math.sin(a) * 0.32, TZ1 + 0.15), (0.05, 0.12, 0.07), t.glass, (0, 0, a))
        with lib.part("hatch_cupola", kind="hinge", pivot=(cx - 0.25, cy, TZ1 + 0.31), axis=(0, -1, 0), lo=0, hi=105):  # lid hinged at the back
            k.lathe([(0, 0), (0.26, 0, "h"), (0.26, 0.03), (0.2, 0.07), (0, 0.09)], (cx, cy, TZ1 + 0.31), t.paint, 28)
            k.beam((cx - 0.08, cy, TZ1 + 0.42), (cx + 0.08, cy, TZ1 + 0.42), 0.022, 0.022, t.steel)
        hatch(t, Fr((tx - 0.15, -0.5, TZ1 + 0.03)), 0.55, 0.5, bolts=0, part="hatch_loader", hi=100)
        k.lathe([(0, 0), (0.1, 0, "h"), (0.1, 0.05), (0.05, 0.09), (0, 0.1)], (tx + 0.55, 0, TZ1 + 0.03), t.paint, 16)
        for s in (-1, 1):
            for i in range(3):  # smoke dischargers on the cheeks
                zz = gz + 0.05 + i * 0.13
                k.lathe([(0.04, -0.1), (0.045, -0.1, "h"), (0.045, 0.1, "h"), (0.035, 0.1)], (tx + 0.92, s * 1.17, zz), t.paint2, 8, (0.4, s * 0.8, 0.45))
            for i, (xx, dz) in enumerate(((tx - 0.06, 0.0), (tx + 0.23, -0.07), (tx + 0.52, -0.02))):  # three spare links, each on its own hook
                spare_link(k, xx, s * 1.12, gz + dz, s, 0.58, t.link2, t.dsteel, w=0.2)
                k.beam((xx, s * 1.12, gz + dz + 0.35), (xx, s * 1.2, gz + dz + 0.35), 0.04, 0.035, t.dsteel)
                k.beam((xx, s * 1.2, gz + dz + 0.35), (xx, s * 1.2, gz + dz + 0.28), 0.035, 0.035, t.dsteel)
            k.lathe([(0.07, 0), (0.07, 0.025, "h"), (0.05, 0.04), (0, 0.045)], (tx - 0.9, s * 0.94, gz), t.paint, 14, (-0.55, s * 0.84, 0))
        for x, y in ((tx + 0.8, 0.6), (tx + 0.8, -0.6), (tx - 1.1, 0.0)):
            k.ring((x, y, TZ1 + 0.06), 0.05, 0.016, t.dsteel, "y", 12, 5)
        # rear stowage bin: hollow body (dark lining, tarpaulin + ration box) and a lid above the seam, hinged on its top front edge
        bz0, bzs, bz1 = gz - 0.22, gz + 0.06, gz + 0.24

        def bpts(z0, z1, i=0.0):
            return [(tx - 1.38 - i - dx, y * (w - i), z) for dx, w in ((0.0, 0.7), (0.42 - 2 * i, 0.616)) for y in (-1, 1) for z in (z0, z1)]

        t.P.append(chull(bpts(bz0, bzs), t.paint, 0.06))
        tcamo.append(t.P[-1])
        tcut.append(cutter_hull(t, bpts(bz0 + 0.03, bzs + 0.05, 0.035)))
        cut([t.P[-1]], tcut[-1:], keep=True)
        k.cyl((tx - 1.62, 0, bz0 + 0.09), 0.06, 0.9, t.canvas, "y", 8)
        k.box((tx - 1.66, 0.3, bz0 + 0.2), (0.22, 0.3, 0.1), t.wood)
        with lib.part("lid_bin", kind="hinge", pivot=(tx - 1.38, 0, bz1), axis=(0, 1, 0), lo=0, hi=80):  # rear edge lifts
            t.P.append(chull(bpts(bzs, bz1), t.paint, 0.05))  # (the split itself is the seam: no seam band)
            t.P[-1].modifiers["bevel"].segments = 1  # tri cap: chamfered lid edges
            camo(t.P[-1:], "camo_lid")
        camo(tcamo, "camo_turret", tcut)
    camo(camo_t, "camo", hcut)
    for _, _, slabs in tones:
        for sl in slabs:
            bpy.data.objects.remove(sl)
    # ---- antenna rear right ----
    k.lathe([(0, 0), (0.06, 0, "h"), (0.06, 0.05), (0.03, 0.12), (0, 0.14)], (-2.45, -1.3, 1.91), t.dsteel, 12)
    t.P.append(lib.rod((-2.45, -1.3, 2.0), (-2.65, -1.36, 4.0), 0.012, t.dsteel))
    return t.done("tank")


# ---------------- light tank (Pz 38(t)-like, riveted, big outer leaf springs, wooden crate on the deck) ----------------
def tank_light(v):
    t = T(v)
    k = t.k
    sp = dict(
        ty=1.05,
        tw=0.32,
        th=0.05,
        pitch=0.13,
        spr=(1.98, 0.6, 0.28),
        idl=(-2.06, 0.52, 0.26),
        wheels=[(x, 0.36) for x in (-1.32, -0.52, 0.42, 1.22)],
        rollers=[-0.55, 0.85],
        rr_z=0.98,
        rr=0.075,
        springs=[(-0.92, 0.84), (0.82, 0.84)],
        bolts=6,
        wseg=22,
        teeth=16,
        gh=0.03,
    )
    running_gear(t, sp)
    # ---- hull: lower hull + nose, glacis wedge, superstructure, roof, engine deck, rear plate (all riveted) ----
    t.P.append(prism_y([(-2.2, 0.42), (1.75, 0.42), (2.1, 0.84), (2.1, 1.05), (-2.2, 1.05)], -0.86, 0.86, t.pdust, 0.035))
    t.P.append(chull([(x, y, z) for y in (-0.86, 0.86) for x, z in ((2.12, 1.03), (2.12, 1.08), (1.55, 1.03), (1.55, 1.28))], t.paint, 0.025))
    t.box((2.1, 2.1, 0.55), (0.5, 0, 1.325), bevel=0.035)
    t.box((2.05, 2.04, 0.03), (0.5, 0, 1.612), bevel=0.01)
    hull = t.P[-2:]  # superstructure + roof: the crew wells are cut into them
    t.box((1.66, 1.72, 0.45), (-1.37, 0, 1.275), bevel=0.035)
    t.box((0.04, 1.7, 0.95), (-2.21, 0, 0.95), bevel=0.012)
    fenders(t, -2.25, 2.02, 0.86, 1.22, 1.165, front=0.24, rear=0.18, drop=0.26)
    rivet_box(t, -0.55, 1.55, -1.05, 1.05, 1.05, 1.6, step=0.17, faces=("+x", "+y", "-y", "top"))
    rivet_box(t, -2.2, -0.55, -0.86, 0.86, 1.05, 1.5, step=0.17, faces=("-x", "+y", "-y", "top"))
    k.rivets((2.105, -0.8, 0.98), (2.105, 0.8, 0.98), 9, 0.024, t.paint, (1, 0, 0))
    k.rivets((2.105, -0.8, 0.9), (2.105, 0.8, 0.9), 9, 0.024, t.paint, (1, 0, 0))
    # ---- front plate: driver visor, MG ball with collar, headlamps, tow hooks ----
    visor(t, 1.55, 0.5, 1.36, 0.42, 0.2)
    mg_ball(t, 1.55, -0.48, 1.34, 0.1)
    for yy in (-1.08, 1.08):
        headlamp(t, 1.86, yy, 1.185)
    for yy in (-0.6, 0.6):
        tow_hook(t, 2.05, yy, 0.62, 1)
    # ---- roof hatches, side vision ports, number, tools, muffler, tow cable ----
    for yy in (-0.48, 0.48):  # driver / radio operator: hinged on the front edge, ahead of the turret
        hatch(t, Fr((1.32, yy, 1.627), (0, 0, PI / 2)), 0.36, 0.38, bolts=0, part="hatch_driver" if yy > 0 else "hatch_radio", hi=100)
        crew_well(t, hull, (1.32, yy, 1.627), 0.32, 0.32, 0.45, drive=yy > 0, lx=0.03)
    for s in (-1, 1):
        k.box((1.2, s * 1.065, 1.42), (0.3, 0.05, 0.12), t.paint)
        k.box((1.2, s * 1.09, 1.43), (0.22, 0.012, 0.025), t.glass)
        if v.get("mark"):
            mark(t, v["mark"], (0.35, s * 1.06, 1.39), (PI / 2, 0, 0) if s < 0 else (PI / 2, 0, PI), 0.36)
    shovel(t, -2.05, -0.65, 1.04, 1.225)
    jack(t, -1.25, -1.05, 1.255)
    cable(t, [(-0.4, -1.13, 1.215), (0.6, -1.12, 1.215), (1.45, -1.13, 1.215)], 0.022)
    k.lathe([(0, -0.6), (0.15, -0.6, "h"), (0.16, -0.55), (0.16, 0.55), (0.15, 0.6, "h"), (0, 0.6)], (-2.38, 0, 0.9), t.rust, 22, "y")
    for yy in (-0.62, 0.62):
        k.ring((-2.38, yy * 0.75, 0.9), 0.165, 0.016, t.dsteel, "y", 22, 5)
        tow_hook(t, -2.28, yy * 1.1, 0.55, -1)
    t.P.append(lib.pipe([(-2.21, 0.45, 1.15), (-2.33, 0.45, 1.1), (-2.38, 0.3, 1.02)], 0.045, t.rust))
    # ---- turret: riveted faceted body, roof, cupola, mantlet + 37 mm gun, coax MG ball, vision ports ----
    tx, tz = 0.42, 1.63
    with lib.part("turret", kind="turn", pivot=(tx, 0, tz), axis=(0, 0, 1), lo=-180, hi=180):  # yaw, positive = left
        k.lathe([(0, 0), (0.62, 0, "h"), (0.62, 0.06, "h"), (0, 0.06)], (tx, 0, tz - 0.01), t.paint2, 32)
        bot = [(0.66, 0.42), (0.52, 0.62), (-0.55, 0.62), (-0.68, 0.45)]
        top = [(0.6, 0.36), (0.46, 0.52), (-0.46, 0.52), (-0.58, 0.38)]
        TZ1 = tz + 0.52
        t.P.append(
            chull([(tx + x, s * y, tz + 0.04) for x, y in bot for s in (-1, 1)] + [(tx + x, s * y, TZ1) for x, y in top for s in (-1, 1)], t.paint, 0.035)
        )
        t.P.append(chull([(tx + x * 0.96, s * y * 0.96, z) for x, y in top for s in (-1, 1) for z in (TZ1 - 0.01, TZ1 + 0.03)], t.paint, 0.01))
        cx = tx - 0.2  # crew space: cavity inside the turret, open under the cupola
        cut(
            t.P[-2:],
            [
                cutter_box(t, (tx - 0.02, 0, (tz + 0.1 + TZ1 - 0.05) / 2), (0.85, 0.8, TZ1 - 0.05 - tz - 0.1)),
                cutter_cyl(t, (cx, 0.12, TZ1 - 0.03), 0.165, 0.18),
            ],
        )
        seat(t, (cx, 0.12, tz + 0.17), (1, 0), 0.24, 0.04)
        tilt = math.atan2(0.1, 0.48)
        for s in (-1, 1):
            nv = (0, s * math.cos(tilt), math.sin(tilt))
            k.rivets((tx - 0.45, s * 0.535, TZ1 - 0.05), (tx + 0.45, s * 0.535, TZ1 - 0.05), 7, 0.022, t.paint, nv)
            k.rivets((tx - 0.45, s * 0.61, tz + 0.1), (tx + 0.45, s * 0.61, tz + 0.1), 7, 0.022, t.paint, nv)
            k.box((tx + 0.1, s * 0.585, tz + 0.3), (0.26, 0.06, 0.11), t.paint, (s * tilt, 0, 0))
            k.box((tx + 0.1, s * 0.612, tz + 0.31), (0.18, 0.012, 0.025), t.glass, (s * tilt, 0, 0))
        k.rivets((tx + 0.64, -0.3, TZ1 - 0.05), (tx + 0.64, 0.3, TZ1 - 0.05), 5, 0.022, t.paint, (1, 0, 0))
        gz = tz + 0.27
        with lib.part("barrel", kind="turn", pivot=(tx + 0.66, 0, gz), axis=(0, -1, 0), lo=-8, hi=20):  # mantlet + 37 mm + coax pitch up
            t.box((0.16, 0.5, 0.34), (tx + 0.7, 0.04, gz), bevel=0.05)
            k.lathe(
                [
                    (0, 0),
                    (0.085, 0, "h"),
                    (0.085, 0.18, "h"),
                    (0.062, 0.24),
                    (0.046, 0.3),
                    (0.04, 1.32),
                    (0.05, 1.34, "h"),
                    (0.05, 1.4, "h"),
                    (0.03, 1.4, "h"),
                    (0.03, 1.3),
                    (0, 1.3),
                ],
                (tx + 0.78, 0.1, gz),
                t.paint,
                18,
                "x",
            )
            k.uvs((tx + 0.8, -0.16, gz - 0.02), 0.07, t.paint, 14, 7)
            k.cyl((tx + 1.0, -0.16, gz - 0.02), 0.028, 0.3, t.dsteel, "x", 10)
            breech(t, tx + 0.08, tx + 0.63, gz, 0.16, 0.16, 0.1)
        # cupola with 4 vision blocks + lid: an open drum (dark sleeve inside) over the crew space
        k.lathe(
            [
                (0.17, 0),
                (0.26, 0, "h"),
                (0.26, 0.04, "h"),
                (0.22, 0.05),
                (0.22, 0.19, "h"),
                (0.25, 0.19, "h"),
                (0.25, 0.23, "h"),
                (0.2, 0.25, "h"),
                (0.17, 0.25, "h"),
                (0.17, 0),
            ],
            (cx, 0.12, TZ1),
            t.paint,
            28,
        )
        k.lathe([(0.167, 0.25), (0.167, -0.1)], (cx, 0.12, TZ1), t.dark, 28)
        for i in range(4):
            a = 2 * PI * i / 4 + PI / 4
            k.box((cx + math.cos(a) * 0.22, 0.12 + math.sin(a) * 0.22, TZ1 + 0.12), (0.04, 0.1, 0.05), t.glass, (0, 0, a))
        with lib.part("hatch_cupola", kind="hinge", pivot=(cx - 0.19, 0.12, TZ1 + 0.26), axis=(0, -1, 0), lo=0, hi=105):  # lid hinged at the back
            k.lathe([(0, 0), (0.19, 0, "h"), (0.19, 0.03), (0.15, 0.06), (0, 0.07)], (cx, 0.12, TZ1 + 0.25), t.paint, 24)
        k.rivets((tx - 0.45, -0.4, TZ1 + 0.03), (tx + 0.45, -0.4, TZ1 + 0.03), 6, 0.02, t.paint, (0, 0, 1))
    # ---- the big crate on the engine deck (reel v10 'grab another'): dark core, vertical planks on every side with gaps,
    #      top boards, top/bottom battens, corner posts, nail heads, four steel strap rods over the top into deck eye bolts ----
    rnd = __import__("random").Random(5)
    woods = [M("#a8763f", 0.8), M("#b38449", 0.8), M("#9a6a38", 0.82)]
    cd = M("#6e4a2b", 0.84)
    CX, CZ0, SX, SY, SZ = -1.38, 1.5, 1.42, 1.56, 0.74
    t.P.append(lib.box((SX - 0.05, SY - 0.05, SZ - 0.03), (CX, 0, CZ0 + SZ / 2), cd, 0.01))
    PW, G = 0.16, 0.013

    def planks(n, span, mk):
        for i in range(n):
            c = -span / 2 + (i + 0.5) * span / n
            mk(c, span / n - G, woods[rnd.randrange(3)], rnd.uniform(-0.012, 0.0))

    for s in (-1, 1):  # long sides (+/-Y): vertical planks
        planks(round(SX / PW), SX - 0.06, lambda c, w, m, dz, s=s: k.box((CX + c, s * (SY / 2 - 0.012), CZ0 + SZ / 2 + dz / 2), (w, 0.03, SZ - 0.02 + dz), m))
        planks(round(SY / PW), SY - 0.06, lambda c, w, m, dz, s=s: k.box((CX + s * (SX / 2 - 0.012), c, CZ0 + SZ / 2 + dz / 2), (0.03, w, SZ - 0.02 + dz), m))
    planks(round(SY / PW), SY - 0.03, lambda c, w, m, dz: k.box((CX, c, CZ0 + SZ - 0.012), (SX - 0.03, w, 0.03), m))  # top boards
    for zz in (CZ0 + 0.07, CZ0 + SZ - 0.07):  # battens round all four faces
        for s in (-1, 1):
            k.box((CX, s * (SY / 2 + 0.008), zz), (SX - 0.1, 0.03, 0.1), cd)
            k.box((CX + s * (SX / 2 + 0.008), 0, zz), (0.03, SY - 0.1, 0.1), cd)
            for xx in (CX - SX / 2 + 0.12, CX - 0.2, CX + 0.2, CX + SX / 2 - 0.12):
                k.rivet((xx, s * (SY / 2 + 0.024), zz), (0, s, 0), 0.011, t.dsteel)
    for sx_ in (-1, 1):  # corner posts
        for sy_ in (-1, 1):
            k.box((CX + sx_ * (SX / 2 - 0.005), sy_ * (SY / 2 - 0.005), CZ0 + SZ / 2), (0.07, 0.07, SZ + 0.01), cd)
    for s in (-1, 1):  # stencil plate on the long sides
        k.box((CX, s * (SY / 2 + 0.01), CZ0 + SZ * 0.5), (0.36, 0.012, 0.16), M("#d8cba4", 0.8))
        k.box((CX, s * (SY / 2 + 0.017), CZ0 + SZ * 0.5), (0.26, 0.004, 0.035), t.black)
    ry, rt = SY / 2 + 0.03, CZ0 + SZ + 0.018  # strap rods hug the crate: eye bolt -> side -> over the lid -> side -> eye bolt
    for xx in (CX - 0.53, CX - 0.18, CX + 0.18, CX + 0.53):
        rope(
            k,
            [
                (xx, -0.84, CZ0 + 0.03),
                (xx, -ry, CZ0 + 0.1),
                (xx, -ry, rt - 0.02),
                (xx, -ry + 0.02, rt),
                (xx, ry - 0.02, rt),
                (xx, ry, rt - 0.02),
                (xx, ry, CZ0 + 0.1),
                (xx, 0.84, CZ0 + 0.03),
            ],
            0.014,
            t.dsteel,
        )
        for s in (-1, 1):
            k.ring((xx, s * 0.845, CZ0 + 0.035), 0.03, 0.01, t.dsteel, "x", 10, 4)
            k.box((xx, s * 0.845, CZ0 + 0.008), (0.06, 0.04, 0.016), t.dsteel)
            k.box((xx, s * ry, CZ0 + SZ - 0.07), (0.05, 0.02, 0.06), t.dsteel)  # clip on the batten
    # ---- antenna on the right rear of the superstructure ----
    k.lathe([(0, 0), (0.05, 0, "h"), (0.05, 0.05), (0.025, 0.11), (0, 0.12)], (-0.45, -0.92, 1.627), t.dsteel, 12)
    t.P.append(lib.rod((-0.45, -0.92, 1.7), (-0.65, -0.98, 4.0), 0.011, t.dsteel))
    return t.done("tank")


def tank(v):
    return {"pz4": tank_pz4, "t34": tank_t34, "tiger": tank_tiger, "light": tank_light}[v["style"]](v)


# ---------------- Czech hedgehog ----------------
def round_bar(k, c, d, u, n, L, W, T, m, crown=0.004, seg=7):
    """polished bar: stadium cross-section (W wide along u, T thick along n, fully rounded edges) whose flat faces are
    crowned, extruded L along d, smooth sides + flat end caps. Curved everywhere, so a mirror metal sweeps the whole sky
    (bright rim, dark ground, the sun spot) instead of showing one flat colour per face"""
    c, d, u, n = Vector(c), Vector(d), Vector(u), Vector(n)
    hw, ht = W / 2, T / 2
    prof = []
    for side in (1, -1):  # top face (crowned), rounded tip, bottom face, rounded tip
        for i in range(5):
            x = side * (-(hw - ht) + 2 * (hw - ht) * i / 4)
            prof.append((x, side * (ht + crown * (1 - (x / (hw - ht)) ** 2))))
        for i in range(1, seg):
            a = (PI / 2 - PI * i / seg) if side > 0 else (-PI / 2 - PI * i / seg)
            prof.append((side * (hw - ht) + ht * math.cos(a), ht * math.sin(a)))
    bm = k.bm
    mi = k._mi(m)
    rings = [[bm.verts.new(c + d * e * L / 2 + u * x + n * z) for x, z in prof] for e in (-1, 1)]
    N = len(prof)
    for i in range(N):
        j = (i + 1) % N
        f = bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
        f.material_index, f.smooth = mi, True
    for r in rings:
        f = bm.faces.new(r)
        f.material_index, f.smooth = mi, False
    bmesh.ops.recalc_face_normals(bm, faces=list({f for r in rings for vv in r for f in vv.link_faces}))


def hedgehog(v):
    """three mutually perpendicular SLIM L-section steel angles (about 1:14, each tilted 55 deg, 120 deg apart), all one
    weathered steel. Flanges are bevelled boxes so their edges catch the light; a worn lighter strip runs along each flange
    tip. Where two angles cross, their flanges lie back to back: a cleat plate each face, through bolts (heads one side,
    nuts the other). Rust as short run-offs down each face (gravity) plus a ragged patch at the foot end; optional low heap
    of sandbags + rubble round the three feet, resting on the tips' ground plane."""
    import random

    beam_m = M(v.get("color", "#3b302a"), v.get("rough", 0.7), v.get("metal", 0.35), emit=v.get("emit"), strength=v.get("emit_k", 1.0))
    edge_m = M(v.get("edge", "#86705c"), v.get("edge_rough", 0.42), v.get("edge_metal", 0.55), emit=v.get("edge_emit"), strength=v.get("edge_k", 1.0))
    rust_m = [M(c, 0.86, 0.15) for c in v.get("rust", [])]
    plate_m = M(v["plate"], v["plate_rough"], v.get("metal", 0.35)) if v.get("plate") else beam_m  # cleat plates + nuts (gold: brushed)
    k, P = K(), []
    rnd = random.Random(7)
    tl = rad(55)
    D = [Vector((math.sin(tl) * math.cos(rad(120 * i)), math.sin(tl) * math.sin(rad(120 * i)), math.cos(tl))) for i in range(3)]
    HL, FW, FT = 0.92, 0.13, v.get("ft", 0.027)
    bev = v.get("bevel", 0.008)

    def sg(i, j):
        return 1 if i < j else -1

    for i in range(3):
        d = D[i]
        for j in range(3):
            if j == i:
                continue
            l = 3 - i - j
            u, n = D[j], D[l] * sg(i, j)
            c = u * (FW / 2) + n * (FT / 2)
            R = Matrix((d, u, n)).transposed()
            if v.get("round"):
                round_bar(k, c, d, u, n, 2 * HL, FW, FT, beam_m)
            else:
                Rp = R if R.determinant() > 0 else Matrix((d, u, -n)).transposed()  # a box is symmetric: any proper rotation
                P.append(lib.box((2 * HL, FW, FT), tuple(c), beam_m, bev, Rp.to_euler()))
            # worn edge along the flange tip (light strip, just proud of the bevel)
            tip = u * (FW - 0.005) + n * (FT / 2)
            if not v.get("round"):
                k.beam(tuple(tip - d * (HL - 0.012)), tuple(tip + d * (HL - 0.012)), v.get("edge_w", 0.011), FT + 0.003, edge_m, up=tuple(n))
            for e in (-1, 1):  # rivet rows along each flange, both halves
                k.rivets(tuple(d * e * 0.26 + u * (FW * 0.66) + n * FT), tuple(d * e * (HL - 0.06) + u * (FW * 0.66) + n * FT), 4, 0.013, beam_m, tuple(n))
            if rust_m:  # rust: short dark run-offs DOWN the face (gravity) from rivets,
                for face in (1, -1):  # plus one ragged patch at the low (ground) end of each face
                    nn = n * face
                    base = n * (FT if face > 0 else 0.0) + nn * 0.0016
                    g = Vector((0, 0, -1))
                    gp = g - nn * g.dot(nn)
                    if gp.length < 0.25:
                        continue
                    gp.normalize()
                    gd, gu = gp.dot(d), gp.dot(u)
                    for q in range(3):
                        e = rnd.choice((-1, 1))
                        a_ = e * rnd.uniform(0.3, HL - 0.1)
                        u0 = FW * rnd.uniform(0.45, 0.75)
                        room = (u0 - 0.012) / -gu if gu < -1e-3 else (FW - 0.012 - u0) / gu if gu > 1e-3 else 9.0
                        room = min(room, (HL - 0.02 - a_) / gd if gd > 1e-3 else (a_ + HL - 0.02) / -gd if gd < -1e-3 else 9.0)
                        L = min(rnd.uniform(0.07, 0.16), room)
                        if L > 0.03:
                            streak(k, base + d * a_ + u * u0, gp, nn, L, rnd.uniform(0.006, 0.01), rust_m[q % len(rust_m)])
                    lowe = -1 if d.z > 0 else 1  # low end of this beam half
                    for q in range(3):  # ragged patch: three overlapping lobes
                        c = base + d * lowe * (HL - rnd.uniform(0.08, 0.16)) + u * FW * rnd.uniform(0.42, 0.58)
                        mx = (
                            Matrix.Translation(c)
                            @ Matrix((d, u, nn)).transposed().to_4x4()
                            @ Matrix.Rotation(rnd.uniform(-0.3, 0.3), 4, "Z")
                            @ Matrix.Diagonal((rnd.uniform(0.03, 0.05), rnd.uniform(0.014, 0.024), 1, 1))
                        )
                        decal(k, mx, rust_m[(q + 1) % len(rust_m)], 0.0012, 9)
    for i in range(3):  # crossings: cleat plates both faces + through bolts and nuts
        for j in range(i + 1, 3):
            l = 3 - i - j
            n = D[l] * sg(i, j)  # beam i's flange outer side; beam j's flange is on -n
            ctr = (D[i] + D[j]) * (FW * 0.52)
            for side in (1, -1):
                pc = ctr + n * side * (FT + 0.006)
                mx = Matrix.Translation(pc) @ Matrix((D[i], D[j], n)).transposed().to_4x4() @ Matrix.Diagonal((FW * 0.74, FW * 0.74, 0.012, 1))
                res = bmesh.ops.create_cube(k.bm, size=1.0, matrix=mx)
                if Matrix((D[i], D[j], n)).determinant() < 0:
                    bmesh.ops.reverse_faces(k.bm, faces=list({f for vv in res["verts"] for f in vv.link_faces}))
                k._paint(res["verts"], plate_m, smooth=False)
                for a, b in ((FW * 0.3, FW * 0.78), (FW * 0.78, FW * 0.3)):
                    q = D[i] * a + D[j] * b + n * side * (FT + 0.012)
                    if side > 0:
                        k.bolt(tuple(q), tuple(n * side), 0.015, edge_m if v.get("bright_bolts") else beam_m)
                    else:  # nut + thread stub
                        k.lathe(
                            [(0.022, -0.003), (0.022, 0.019, "h"), (0.009, 0.019, "h"), (0.009, 0.034, "h"), (0, 0.034)],
                            tuple(q),
                            plate_m,
                            6,
                            tuple(n * side),
                            smooth=False,
                        )
    if v.get("pile"):  # reel v12 'in the' / 'over,': a low heap of grey-beige sandbags
        bpy.context.view_layer.update()  # and rubble round each foot, lumps overlapping into one mound
        zmin = min(min((o.matrix_world @ vv.co).z for vv in o.data.vertices) for o in P)
        bag = [M("#a39b89", 0.93), M("#958d7b", 0.93), M("#aea692", 0.93)]
        tie = M("#6f6450", 0.9)
        stone = [M("#8e887c", 0.88), M("#7b766c", 0.88), M("#a19b8e", 0.88)]
        for i in range(3):
            foot = -D[i] * HL
            fo = Vector((foot.x, foot.y, 0))
            w_in = -fo.normalized()
            tg = Vector((-w_in.y, w_in.x, 0))
            ctr = fo + w_in * 0.1
            lumps = []  # (offset along tg, offset along w_in, layer)
            for a in range(7):  # bottom ring hugging the foot
                ang = 2 * PI * a / 7 + i
                lumps.append((math.cos(ang) * 0.18, math.sin(ang) * 0.15, 0))
            for a in range(3):  # second layer on top, nearer the beam
                ang = 2 * PI * a / 3 + i + 0.5
                lumps.append((math.cos(ang) * 0.11, math.sin(ang) * 0.09, 1))
            for q, (ot, ow, lvl) in enumerate(lumps):
                c = ctr + tg * (ot + rnd.uniform(-0.03, 0.03)) + w_in * (ow + rnd.uniform(-0.03, 0.03))
                sx, sy, sz = rnd.uniform(0.11, 0.15), rnd.uniform(0.075, 0.095), rnd.uniform(0.045, 0.06)
                yaw = math.atan2(c.y - ctr.y, c.x - ctr.x) + PI / 2 + rnd.uniform(-0.5, 0.5)
                tilt = (rnd.uniform(-0.12, 0.12), rnd.uniform(-0.15, 0.15) + (0.18 if lvl else 0.0), yaw)
                hz = math.sqrt((sz * math.cos(tilt[1])) ** 2 + (sx * math.sin(tilt[1])) ** 2 + (sy * math.sin(tilt[0])) ** 2)
                z = zmin + hz * 0.97 + lvl * 0.07  # bottom layer rests on the tips' ground plane
                k.uvs((c.x, c.y, z), 1.0, bag[(q + i) % 3], 12, 6, scale=(sx, sy, sz), rot=tilt)
                if q % 3 == 0:  # gathered, tied corner on some bags
                    ear = Vector((math.cos(yaw), math.sin(yaw), 0)) * sx * 0.95
                    k.cone((c.x + ear.x, c.y + ear.y, z + 0.004), 0.022, 0.008, 0.04, bag[(q + i) % 3], 6, (0, PI / 2, yaw))
                    k.ring((c.x + ear.x * 0.85, c.y + ear.y * 0.85, z + 0.004), 0.024, 0.005, tie, tuple(Vector((math.cos(yaw), math.sin(yaw), 0))), 8, 4)
            for q in range(6):  # rubble stones spilling off the heap edge
                ang = rnd.uniform(0, 2 * PI)
                rr = rnd.uniform(0.2, 0.26)
                c = ctr + tg * math.cos(ang) * rr + w_in * math.sin(ang) * rr * 0.85
                r = rnd.uniform(0.028, 0.055)
                k.ico((c.x, c.y, zmin + r * 0.6), r, stone[q % 3], 1, (1.0, rnd.uniform(0.75, 1.0), 0.6), (0, 0, rnd.uniform(0, PI)), smooth=False)
        for q in range(4):  # a few stones under the crossing
            ang = 2 * PI * q / 4 + 0.4
            r = rnd.uniform(0.035, 0.06)
            k.ico((math.cos(ang) * 0.15, math.sin(ang) * 0.15, zmin + r * 0.6), r, stone[q % 3], 1, (1.0, 0.85, 0.6), (0, 0, ang), smooth=False)
    P.append(k.obj("hedgehog_parts"))
    return lib.join(P, "hedgehog")


# ---------------- field gun ----------------
def gun_wheel(k, x, y, z, r, w, s, wood, tyre, metal, paint, spokes=12):
    """wooden artillery wheel, axle along Y: steel tyre, wooden felloe, tapered spokes, nave with steel bands, hub cap"""
    ax = "y" if s > 0 else "-y"
    k.lathe([(r * 0.9, -w / 2), (r, -w / 2, "h"), (r, w / 2, "h"), (r * 0.9, w / 2, "h"), (r * 0.9, -w / 2)], (x, y, z), tyre, 40, ax)
    k.lathe([(r * 0.78, -w * 0.4), (r * 0.9, -w * 0.4, "h"), (r * 0.9, w * 0.4, "h"), (r * 0.78, w * 0.4, "h"), (r * 0.78, -w * 0.4)], (x, y, z), wood, 40, ax)
    for i in range(spokes):
        a = 2 * PI * i / spokes
        mid = (x + math.cos(a) * r * 0.5, y, z + math.sin(a) * r * 0.5)
        k.cone(mid, r * 0.05, r * 0.032, r * 0.66, wood, seg=6, rot=(0, PI / 2 - a, 0))
    k.lathe(
        [(0, -w * 0.9), (r * 0.17, -w * 0.9, "h"), (r * 0.2, -w * 0.5), (r * 0.2, w * 0.5), (r * 0.19, w * 0.8, "h"), (0, w * 0.8)], (x, y, z), wood, 20, ax
    )
    for a0 in (-w * 0.45, w * 0.35):
        k.lathe([(r * 0.2, a0), (r * 0.215, a0, "h"), (r * 0.215, a0 + 0.035, "h"), (r * 0.2, a0 + 0.035)], (x, y, z), metal, 20, ax)
    k.lathe([(r * 0.12, w * 0.8), (r * 0.12, w * 1.15, "h"), (r * 0.09, w * 1.3), (0, w * 1.36)], (x, y, z), metal, 16, ax)
    for i in range(6):
        a = 2 * PI * i / 6
        k.bolt((x + math.cos(a) * r * 0.165, y + s * w * 0.8, z + math.sin(a) * r * 0.165), (0, s, 0), 0.014, metal)


def field_gun(v):
    r = v.get("rough", 0.44)
    paint, paint2 = M(v["body"], r, 0.12), M(shade(v["body"], 0.78), min(0.9, r + 0.06), 0.15)
    wood, tyre = M("#7c522e", 0.82), M("#2c2e30", 0.6, 0.55)
    wpaint = M("#5b4836", 0.82) if v.get("wood_wheels") else M(mix(shade(v["body"], 0.8), DUST, 0.12), 0.72, 0.08)  # dark weathered wood / painted
    wcap = M(shade(v["body"], 0.68), 0.66, 0.15)  # matte painted hub caps
    shield, gunm = M(v["body"], v.get("shield_rough", 0.62), 0.08), M(shade(v["body"], 0.72), 0.4, 0.3)
    steel, dsteel, glass = M("#a9adb2", 0.28, 0.9), M("#3e4043", 0.45, 0.75), M("#1a2631", 0.06, 0.3)
    k, P = K(), []
    WZ, WR = 0.62, 0.62
    for s in (-1, 1):  # wheels roll with drive
        with lib.part(f"wheel_{'l' if s > 0 else 'r'}", kind="spin", pivot=(0.2, s * 0.73, WZ), axis=(0, 1, 0), group="wheel", radius=WR):
            gun_wheel(k, 0.2, s * 0.73, WZ, WR, 0.11, s, wpaint, tyre, wcap, paint)
    k.cyl((0.2, 0, WZ), 0.05, 1.42, dsteel, "y", 12)
    P.append(lib.box((0.22, 1.1, 0.16), (0.2, 0, WZ + 0.1), paint, 0.03))  # axle tree
    # ---- carriage saddle + trunnions + cradle ----
    P.append(lib.box((0.62, 0.42, 0.34), (0.12, 0, WZ + 0.3), paint, 0.05))
    for s in (-1, 1):
        k.cyl((0.18, s * 0.24, WZ + 0.42), 0.07, 0.08, paint2, "y", 16)
        k.bolt((0.18, s * 0.28, WZ + 0.42), (0, s, 0), 0.025, steel)
    BZ = 1.13
    SX = 0.66
    APR_HI = 50
    gp = lib.part("barrel", kind="turn", pivot=(0.18, 0, WZ + 0.42), axis=(0, -1, 0), lo=-5, hi=25)  # cradle + gun elevate on the trunnions
    gp.__enter__()
    P.append(lib.box((1.75, 0.24, 0.16), (0.45, 0, BZ - 0.17), paint, 0.03))  # cradle
    # recuperator (above) + buffer (below): cylinders with end caps and straps
    for zz, r in ((BZ + 0.16, 0.075), (BZ - 0.3, 0.065)):
        k.lathe([(0, -0.8), (r * 0.8, -0.8, "h"), (r, -0.76), (r, 0.66), (r * 0.85, 0.7, "h"), (0, 0.7)], (0.55, 0, zz), paint, 20, "x")
        for xx in (0.05, 0.6, 1.05):
            k.ring((xx, 0, zz), r + 0.006, 0.014, paint2, "x", 20, 5)
        k.bolt((1.27, 0, zz), (1, 0, 0), 0.025, dsteel)
    # barrel: breech ring, tapered chase, muzzle swell, open bore
    k.lathe([(0, -0.2), (0.14, -0.2, "h"), (0.14, 0.18, "h"), (0.105, 0.22), (0.095, 0.9), (0.082, 2.22), (0, 2.22)], (0.32, 0, BZ), gunm, 24, "x")
    k.lathe(
        [(0, 2.2), (0.085, 2.2, "h"), (0.085, 2.25, "h"), (0.098, 2.29), (0.098, 2.42, "h"), (0.054, 2.42, "h"), (0.054, 2.26), (0, 2.26)],
        (0.32, 0, BZ),
        dsteel,
        24,
        "x",
    )  # steel muzzle swell, open bore
    k.cyl((0.32 + 2.27, 0, BZ), 0.052, 0.01, M("#0d0e10", 0.5), "x", 16)
    for xx in (0.9, 1.6):  # jacket bands
        k.ring((0.32 + xx, 0, BZ), 0.094 - (xx - 0.9) * 0.0095, 0.013, dsteel, "x", 22, 5)
    P.append(lib.box((0.34, 0.3, 0.3), (-0.02, 0, BZ), steel, 0.03))  # breech block
    k.box((-0.2, 0, BZ), (0.02, 0.22, 0.22), dsteel)
    k.beam((-0.18, 0.12, BZ + 0.05), (-0.36, 0.22, BZ - 0.05), 0.03, 0.03, steel)  # breech lever
    k.uvs((-0.37, 0.23, BZ - 0.06), 0.035, wood, 10, 6)
    P.append(lib.box((0.04, 0.34, 0.3), (SX + 0.2, 0, BZ), paint, 0.012))  # slot plate riding on the barrel,
    for yy in (-0.12, 0.12):  # >= 3 cm ahead of the shield at -5..+25 deg
        k.bolt((SX + 0.222, yy, BZ + 0.1), (1, 0, 0), 0.018, dsteel)
    gp.__exit__(None, None, None)
    # elevation (+Y) and traverse (-Y) hand wheels, elevation arc, sight with glass
    for s, xx, zz in ((1, 0.08, BZ - 0.22), (-1, -0.05, WZ + 0.36)):
        c = (xx, s * 0.36, zz)
        k.ring(c, 0.12, 0.013, steel, "y", 20, 5)
        for i in range(4):
            a = PI / 4 + i * PI / 2
            k.beam(c, (xx + math.cos(a) * 0.12, s * 0.36, zz + math.sin(a) * 0.12), 0.015, 0.015, steel)
        k.beam((xx + 0.12, s * 0.36, zz), (xx + 0.12, s * 0.45, zz), 0.022, 0.022, wood)
        k.cyl((xx, s * 0.28, zz), 0.025, 0.16, dsteel, "y", 8)
    P.append(lib.box((0.12, 0.08, 0.2), (0.05, 0.27, BZ + 0.16), paint, 0.015))
    k.lathe([(0, -0.18), (0.04, -0.18, "h"), (0.04, 0.14, "h"), (0.05, 0.16), (0.05, 0.2, "h"), (0, 0.2)], (0.05, 0.27, BZ + 0.3), paint2, 12, "x")
    k.cyl((0.25, 0.27, BZ + 0.3), 0.04, 0.012, glass, "x", 12)
    # ---- shield: ONE thin (3 cm) plate leaning back 6 deg: narrow between the wheels, wider above them, chamfered top
    # corners, sight notch in the top edge; stiffener ribs + rivet rows on the face, coplanar hinged lower apron below ----
    sh = Fr((SX, 0, 1.27), (0, -rad(6), 0))
    nx = sh.d(1, 0, 0)
    # outline (local y, z about z = 1.27); below z ~1.1 it stays inside the wheels (|y| < 0.62)
    out = [
        (-0.6, -0.41),
        (0.6, -0.41),
        (0.6, -0.17),
        (0.84, -0.17),
        (0.84, 0.3),
        (0.72, 0.44),
        (0.36, 0.44),
        (0.33, 0.31),
        (0.19, 0.31),
        (0.16, 0.44),
        (-0.72, 0.44),
        (-0.84, 0.3),
        (-0.84, -0.17),
        (-0.6, -0.17),
    ]

    def plate(outline, thick, m, bev=0.007):
        vs = [sh.p(e * thick / 2, y, z) for e in (1, -1) for y, z in outline]
        n = len(outline)
        fs = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        P.append(lib.mesh_from(vs, fs, m, "shield", bevel=bev))

    plate(out, 0.03, shield)
    for ly, lz0, lz1 in ((0.3, -0.38, 0.4), (-0.3, -0.38, 0.4), (0.7, -0.14, 0.28), (-0.7, -0.14, 0.28)):  # stiffener ribs
        k.box(sh.p(0.026, ly, (lz0 + lz1) / 2), (0.024, 0.04, lz1 - lz0), paint2, sh.rot)
        for e in (-1, 1):
            k.rivets(sh.p(0.016, ly + e * 0.045, lz0 + 0.03), sh.p(0.016, ly + e * 0.045, lz1 - 0.03), 6, 0.015, shield, nx)
    k.rivets(sh.p(0.016, -0.68, 0.4), sh.p(0.016, 0.68, 0.4), 15, 0.015, shield, nx)  # top and bottom rows
    k.rivets(sh.p(0.016, -0.55, -0.37), sh.p(0.016, 0.55, -0.37), 11, 0.015, shield, nx)
    k.box(sh.p(0.02, 0.265, 0.22), (0.02, 0.12, 0.05), M("#0d0e10", 0.4), sh.rot)  # sight window under the notch
    k.box(sh.p(0.03, 0.265, 0.27), (0.02, 0.15, 0.03), paint2, sh.rot)  # its sliding flap
    wear = M(mix(v["body"], "#b9b5a8", 0.32), 0.5, 0.3)  # paint worn off the exposed edges
    # lower apron, same plane, notched where the recoil buffer passes the hinge line: it folds forward up to APR_HI, where the
    # notch still clears the buffer at -5..+25 deg (a fuller fold would slice it)
    apr = [(-0.55, -0.92), (0.55, -0.92), (0.55, -0.45), (0.09, -0.45), (0.09, -0.64), (-0.09, -0.64), (-0.09, -0.45), (-0.55, -0.45)]
    with lib.part("flap_apron", kind="hinge", pivot=sh.p(0, 0, -0.43), axis=sh.d(0, -1, 0), lo=0, hi=APR_HI):  # folds forward and up
        plate(apr, 0.03, shield)
        k.beam(sh.p(0, -0.55, -0.914), sh.p(0, 0.55, -0.914), 0.014, 0.036, wear, up=nx)  # worn bottom edge
        k.rivets(sh.p(0.016, -0.5, -0.7), sh.p(0.016, 0.5, -0.7), 10, 0.015, shield, nx)
    edges = [
        ((-0.84, 0.3), (-0.72, 0.44)),
        ((-0.72, 0.44), (0.16, 0.44)),
        ((0.16, 0.44), (0.19, 0.31)),
        ((0.19, 0.31), (0.33, 0.31)),
        ((0.33, 0.31), (0.36, 0.44)),
        ((0.36, 0.44), (0.72, 0.44)),
        ((0.72, 0.44), (0.84, 0.3)),
        ((-0.84, -0.17), (-0.84, 0.3)),
        ((0.84, -0.17), (0.84, 0.3)),
    ]
    for (y0, z0), (y1, z1) in edges:
        my, mz = (y0 + y1) / 2, (z0 + z1) / 2
        iy, iz = (-0.012 if abs(my) > 0.8 and abs(y1 - y0) < 0.01 else 0.0) * (1 if my < 0 else -1), (-0.006 if mz > 0.2 else 0.006 if mz < -0.8 else 0.0)
        iy = 0.006 if (abs(y1 - y0) < 0.01 and my < 0) else -0.006 if (abs(y1 - y0) < 0.01 and my > 0) else iy
        k.beam(sh.p(0, y0 + iy, z0 + iz), sh.p(0, y1 + iy, z1 + iz), 0.014, 0.036, wear, up=nx)
    for yy in (-0.42, -0.2, 0.2, 0.42):  # hinge knuckles between plate and apron
        k.cyl(sh.p(0.0, yy, -0.43), 0.022, 0.12, dsteel, sh.d(0, 1, 0), 8)
    for s in (-1, 1):  # shield braces back to the cradle
        k.beam(sh.p(-0.03, s * 0.5, 0.3), (0.35, s * 0.13, BZ - 0.12), 0.03, 0.03, paint2)
        k.beam(sh.p(-0.03, s * 0.45, -0.3), (0.3, s * 0.2, WZ + 0.2), 0.03, 0.03, paint2)
    # ---- gunners' seats on the axle tree, trail toolbox ----
    for s in (-1, 1):
        k.beam((0.2, s * 0.5, WZ + 0.17), (-0.13, s * 0.5, WZ + 0.3), 0.04, 0.04, paint2)
        P.append(lib.box((0.2, 0.2, 0.035), (-0.15, s * 0.5, WZ + 0.32), paint2, 0.012))
        k.box((-0.245, s * 0.5, WZ + 0.39), (0.03, 0.18, 0.12), paint2)
    # ---- split trail: two tapered box legs, rivet rows, spades, lifting handles, cross brace ----
    for s in (-1, 1):
        a0, a1 = (0.0, s * 0.16), (-2.05, s * 0.48)
        P.append(
            chull(
                [(a0[0], a0[1] + dy, WZ + dz) for dy in (-0.09, 0.09) for dz in (-0.12, 0.12)]
                + [(a1[0], a1[1] + dy, 0.2 + dz) for dy in (-0.07, 0.07) for dz in (-0.07, 0.07)],
                paint,
                0.02,
            )
        )
        k.rivets((-0.1, s * 0.2, WZ + 0.1), (-1.9, s * 0.47, 0.29), 12, 0.016, paint, (0, 0, 1))
        P.append(lib.box((0.04, 0.34, 0.34), (-2.12, s * 0.5, 0.17), dsteel, 0.012, rot=(0, rad(-20), 0)))
        k.beam((-1.85, s * 0.43, 0.3), (-1.85, s * 0.43, 0.48), 0.025, 0.025, dsteel)
        k.beam((-1.65, s * 0.4, 0.34), (-1.65, s * 0.4, 0.5), 0.025, 0.025, dsteel)
        k.beam((-1.85, s * 0.43, 0.48), (-1.65, s * 0.4, 0.5), 0.025, 0.025, dsteel)
        k.box((-2.0, s * 0.47, 0.3), (0.12, 0.16, 0.04), dsteel)
    k.beam((-0.9, -0.32, 0.45), (-0.9, 0.32, 0.45), 0.06, 0.06, paint2)
    P.append(k.obj("gun_parts"))
    return lib.join(P, "gun")


MILITARY = {
    "tank_panzer_grey": (
        tank,
        dict(
            style="pz4",
            body="#34383d",
            rough=0.55,
            metal=0.15,
            mark="4",
            tags=["day", "countryside", "border", "autumn"],
            what="grey WW2 medium tank, short gun, number on side",
        ),
    ),
    "tank_t34_green": (
        tank,
        dict(
            style="t34",
            body="#6b7549",
            rough=0.82,
            metal=0.04,
            dust=0.26,
            mark="4",
            tags=["day", "snow", "battle", "factory"],
            what="green Soviet tank, round turret, sloped front",
        ),
    ),
    "tank_tiger_camo": (
        tank,
        dict(
            style="tiger",
            body="#b59b62",
            camo_col="#5d6a3c",
            tags=["day", "golden", "field"],
            what="big sand-yellow heavy tank with green camo blotches, muzzle brake",
        ),
    ),
    "tank_light_crate": (
        tank,
        dict(style="light", body="#4b5531", mark="4", tags=["snow", "winter", "dusk"], what="small olive light tank carrying a wooden crate"),
    ),
    "czech_hedgehog": (
        hedgehog,
        dict(
            color="#272422",
            rough=0.66,
            metal=0.4,
            edge="#7a7066",
            rust=["#5a3521", "#4b2d1d", "#683c22"],
            pile=True,
            tags=["border", "road", "beach"],
            what="anti-tank hedgehog of three crossed steel beams",
        ),
    ),
    "czech_hedgehog_gold": (
        hedgehog,
        dict(
            color="#ffdb6e",
            rough=0.18,
            metal=1.0,
            emit="#ffcf4a",
            emit_k=0.3,
            ft=0.036,
            round=True,
            plate="#d4a43e",
            plate_rough=0.46,
            edge="#ffe08a",
            edge_w=0.016,
            edge_rough=0.12,
            edge_metal=1.0,
            edge_emit="#ffc640",
            edge_k=2.5,
            bright_bolts=True,
            tags=["insert", "explainer"],
            what="golden hedgehog for a close-up insert",
        ),
    ),
    "field_gun_olive": (field_gun, dict(body="#4d5733", wood_wheels=True, tags=["day", "snow", "battle"], what="WW2 field gun on two wooden spoked wheels")),
    "field_gun_grey": (field_gun, dict(body="#34383d", rough=0.55, shield_rough=0.66, tags=["day", "border"], what="grey field cannon on spoked wheels")),
}


FAMILIES = {"military": MILITARY}
WORDS = {
    "tank": ["tank", "tanks", "panzer", "armour", "armored"],
    "plane": ["plane", "aeroplane", "airplane", "biplane", "triplane", "aircraft", "fighter", "jahaz"],
    "car": ["car", "cars", "gaadi", "automobile", "taxi", "police"],
    "van": ["van", "truck", "delivery"],
    "bus": ["bus", "coach"],
    "bike": ["bicycle", "bike", "cycle", "saikil"],
    "boat": ["boat", "boats", "naav", "fishing"],
    "warship": ["ship", "warship", "navy", "destroyer", "fleet"],
    "buoy": ["buoy", "marker"],
    "capsule": ["capsule", "spaceship", "space"],
    "rocket": ["rocket", "launch"],
    "heli": ["helicopter", "chopper"],
    "bomber": ["bomber", "plane", "aircraft"],
    "czech": ["hedgehog", "barrier", "obstacle"],
    "field": ["cannon", "gun", "artillery"],
}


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
            print("OK", vid, recs[-1]["tris"], "tris", recs[-1]["kb"], "KB", "size", recs[-1]["size"])
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
