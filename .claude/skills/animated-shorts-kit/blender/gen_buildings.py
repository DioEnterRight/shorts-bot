"""BUILDINGS family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_buildings.py -- [--only ids] [--preview DIR]
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import lib  # noqa: E402

M = lib.mat
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
GLASS = dict(color="#22313f", rough=0.12, metal=0.2)
LIT = dict(color="#ffe2a0", rough=0.3, emit="#ffc860", strength=2.5)
TRUNK = "#6e4a2e"


# ---------------- reel-detail toolkit (this family only) ----------------
import zlib  # noqa: E402
from contextlib import nullcontext  # noqa: E402

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402


def _rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def mix(a, b, t):
    """blend two '#rrggbb' colours"""
    x, y = _rgb(a), _rgb(b)
    return "#" + "".join(f"{round(p + (q - p) * t):02x}" for p, q in zip(x, y))


def shade(a, f):
    return "#" + "".join(f"{max(0, min(255, round(p * f))):02x}" for p in _rgb(a))


def seed(v):
    return random.Random(zlib.crc32(v["what"].encode("utf-8")))


class K(lib.Bm):
    """bulk builder for the hundreds of small parts: plain / chamfered boxes, boxes on any basis, tubes with flat
    caps, polygon prisms. Everything lands in one bmesh -> one object (fast, no operators)."""

    def _fm(self, faces, m, smooth=False):
        i = self._mi(m)
        for f in faces:
            f.material_index = i
            f.smooth = smooth

    def box(self, loc, size, m, ch=0.0, rot=(0, 0, 0)):
        self.boxm(self._mx(loc, size, rot), m, ch, min(size))

    def boxm(self, mx, m, ch=0.0, smin=1.0):
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mx)
        vs = res["verts"]
        self._fm({f for v in vs for f in v.link_faces}, m)
        if ch > 0:
            es = list({e for v in vs for e in v.link_edges})
            r = bmesh.ops.bevel(self.bm, geom=vs + es, offset=min(ch, 0.4 * smin), segments=1, affect="EDGES", profile=0.5,
                                clamp_overlap=True)
            self._fm(r["faces"], m)

    def dome(self, loc, size, m, sub=2, z0=0.0):
        """ellipsoid lump (sx, sy, sz radii) with everything below z0 flattened onto z0: snow drifts, mounds that sit
        on the ground without pushing the model's floor origin down"""
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0, matrix=self._mx(loc, size))
        for v in res["verts"]:
            if v.co.z < z0:
                v.co.z = z0
        self._paint(res["verts"], m, True)

    def basis_box(self, c, ax, ay, az, size, m, ch=0.0):
        """box centred at c with local axes ax, ay, az (unit vectors) and size along them"""
        R = Matrix((ax, ay, az)).transposed().to_4x4()
        self.boxm(Matrix.Translation(c) @ R @ Matrix.Diagonal((*size, 1)), m, ch, min(size))

    def tube(self, p1, p2, r, m, seg=12, cap=None, r2=None, caps=True):
        """cylinder / frustum from p1 to p2, smooth sides, flat caps (cap material optional: log end grain)"""
        a, b = Vector(p1), Vector(p2)
        q = (b - a).to_track_quat("Z", "Y").to_matrix()
        rb = r if r2 is None else r2
        A = [self.bm.verts.new(a + q @ Vector((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), 0))) for i in range(seg)]
        B = [self.bm.verts.new(b + q @ Vector((rb * math.cos(2 * math.pi * i / seg), rb * math.sin(2 * math.pi * i / seg), 0))) for i in range(seg)]
        sides = [self.bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i])) for i in range(seg)]
        self._fm(sides, m, smooth=True)
        if caps:
            self._fm([self.bm.faces.new(list(reversed(A))), self.bm.faces.new(B)], cap or m)

    def ring(self, c, axis, r0, r1, depth, m, seg=32):
        """flat annulus prism (clock rims, bezels) centred at c, axis = unit normal"""
        a = Vector(axis).normalized()
        e1 = a.orthogonal().normalized()
        e2 = a.cross(e1)
        c = Vector(c)
        L = []
        for d in (-depth / 2, depth / 2):
            for r in (r1, r0):
                L.append([self.bm.verts.new(c + a * d + (e1 * math.cos(2 * math.pi * i / seg) + e2 * math.sin(2 * math.pi * i / seg)) * r) for i in range(seg)])
        (bo, bi, fo, fi) = L
        fs = []
        for i in range(seg):
            j = (i + 1) % seg
            fs += [self.bm.faces.new((fo[i], fo[j], fi[j], fi[i])), self.bm.faces.new((bo[j], bo[i], bi[i], bi[j])),
                   self.bm.faces.new((bo[i], bo[j], fo[j], fo[i])), self.bm.faces.new((bi[j], bi[i], fi[i], fi[j]))]
        self._fm(fs, m)

    def prism(self, pts, axis, a0, a1, m, m_caps=None):
        """polygon pts [(p, q)...] extruded along axis: 'y' -> pts are (x, z), from y=a0 to a1; 'x' -> pts (y, z)"""
        def V(p, q, a):
            return self.bm.verts.new((p, a, q) if axis == "y" else (a, p, q))
        F = [V(p, q, a0) for p, q in pts]
        Bk = [V(p, q, a1) for p, q in pts]
        n = len(pts)
        sides = [self.bm.faces.new((F[i], F[(i + 1) % n], Bk[(i + 1) % n], Bk[i])) for i in range(n)]
        self._fm(sides, m)
        self._fm([self.bm.faces.new(F), self.bm.faces.new(list(reversed(Bk)))], m_caps or m)


class Face:
    """a wall plane: axis 'y' (normal along Y, u = x) or 'x' (normal along X, u = y); plane = coordinate of the
    outer surface, sign = +1/-1 outward. n = distance outward from the surface (negative = into the wall)."""

    def __init__(self, axis, plane, sign):
        self.axis, self.plane, self.sign = axis, plane, sign

    def p(self, u, n, z):
        w = self.plane + self.sign * n
        return (u, w, z) if self.axis == "y" else (w, u, z)

    def box(self, k, u, z, du, dz, n0, n1, m, ch=0.0):
        dn = n1 - n0
        size = (du, dn, dz) if self.axis == "y" else (dn, du, dz)
        k.box(self.p(u, (n0 + n1) / 2, z), size, m, ch)

    def poly(self, k, pts, n0, n1, m):
        """flat polygon [(u, z)...] on the face, extruded between depths n0..n1 (chevrons, glass sheen streaks)"""
        if len(pts) < 3:
            return
        k.prism(pts, self.axis, self.plane + self.sign * n0, self.plane + self.sign * n1, m)


def leaf_axis(F, edge=-1, out=False):
    """hinge axis of a leaf on face F hinged on its -u (edge=-1) or +u (edge=+1) side that swings into the building
    (out=True: outward): (hinge -> free edge) x (swing direction), the sign lib.part wants for a positive opening"""
    U = Vector(F.p(1, 0, 0)) - Vector(F.p(0, 0, 0))
    N = Vector(F.p(0, 1, 0)) - Vector(F.p(0, 0, 0))
    a = (-edge * U).cross(N if out else -N)
    return tuple(round(x, 6) for x in a)


class KQ(K):
    """single-sided outward quads that keep their winding (no normal recalc): thousands of brick faces at 2 tris each"""

    def quad(self, F, u0, u1, z0, z1, n, m):
        P = [Vector(F.p(u0, n, z0)), Vector(F.p(u1, n, z0)), Vector(F.p(u1, n, z1)), Vector(F.p(u0, n, z1))]
        out = Vector(F.p(0, 1, 0)) - Vector(F.p(0, 0, 0))
        if (P[1] - P[0]).cross(P[2] - P[0]).dot(out) < 0:
            P.reverse()
        f = self.bm.faces.new([self.bm.verts.new(p) for p in P])
        f.material_index = self._mi(m)
        f.smooth = False

    def obj(self, name):
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        return o


def clip_rect(poly, u0, u1, z0, z1):
    """Sutherland-Hodgman: clip polygon [(u, z)...] to the rectangle u0..u1 x z0..z1"""
    def cut(pts, inside, inter):
        out = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if inside(p):
                if not inside(q):
                    out.append(inter(q, p))
                out.append(p)
            elif inside(q):
                out.append(inter(q, p))
        return out

    def ix(a, b, u):
        t = (u - a[0]) / (b[0] - a[0])
        return (u, a[1] + t * (b[1] - a[1]))

    def iz(a, b, z):
        t = (z - a[1]) / (b[1] - a[1])
        return (a[0] + t * (b[0] - a[0]), z)

    pts = list(poly)
    for inside, inter in ((lambda p: p[0] >= u0, lambda a, b: ix(a, b, u0)), (lambda p: p[0] <= u1, lambda a, b: ix(a, b, u1)),
                          (lambda p: p[1] >= z0, lambda a, b: iz(a, b, z0)), (lambda p: p[1] <= z1, lambda a, b: iz(a, b, z1))):
        if not pts:
            break
        pts = cut(pts, inside, inter)
    return pts


def brickwork(kq, F, u0, u1, z0, z1, holes, tones, rnd, course=0.1, pitch=0.25, gap=0.014, proud=0.016, clip=None):
    """fine stretcher bond: one front quad per brick (staggered head joints, per-brick tone jitter) standing proud of
    the mortar slab, cut around openings and clipped to clip(z) -> half width (gables). tones[0] is the common brick."""
    Hs = [(uc - w / 2, uc + w / 2, zc - h / 2, zc + h / 2) for uc, zc, w, h in holes]
    nc = int((z1 - z0) / course + 1e-6)
    for c in range(nc):
        za = z0 + c * course + gap / 2
        zb = za + course - gap
        lo, hi = u0, u1
        if clip:
            hw = clip(zb + gap / 2) - 0.02
            lo, hi = max(lo, -hw), min(hi, hw)
            if hi - lo < 0.06:
                continue
        cuts = [(h[0], h[1]) for h in Hs if h[2] < zb and h[3] > za]
        off = pitch / 2 if c % 2 else 0.0
        for a, b in _subtract(lo, hi, cuts):
            x = u0 + off + math.floor((a - u0 - off) / pitch) * pitch
            while x < b:
                xa, xb = max(x + gap / 2, a), min(x + pitch - gap / 2, b)
                if xb - xa > 0.03:
                    kq.quad(F, xa, xb, za, zb, proud, tones[0] if rnd.random() < 0.46 else rnd.choice(tones))
                x += pitch


def _subtract(lo, hi, cuts):
    out, x = [], lo
    for a, b in sorted(cuts):
        if b <= x or a >= hi:
            continue
        if a > x:
            out.append((x, a))
        x = max(x, b)
    if x < hi:
        out.append((x, hi))
    return [(a, b) for a, b in out if b - a > 0.03]


def wall(k, F, u0, u1, z0, z1, holes, slab, dep, brick=None, alts=(), rnd=None, course=0.25, gap=0.045, clip=None,
         prob=0.08, slab_u=None, band_z0=None):
    """a wall face with rectangular openings (holes = [(uc, zc, w, h)]): a slab of depth dep cut around the openings
    (real reveals), then raised brick courses (joints show the mortar slab) clipped around openings and to
    clip(z) -> half width (gables); a few odd bricks stand proud in other shades."""
    Hs = [(uc - w / 2, uc + w / 2, zc - h / 2, zc + h / 2) for uc, zc, w, h in holes]
    if slab is not None:
        s0, s1 = slab_u or (u0, u1)
        us = sorted({s0, s1} | {a for h in Hs for a in h[:2] if s0 < a < s1})
        zs = sorted({z0, z1} | {a for h in Hs for a in h[2:] if z0 < a < z1})
        for j in range(len(zs) - 1):
            za, zb = zs[j], zs[j + 1]
            zm, run = (za + zb) / 2, None
            for i in range(len(us) - 1):
                ua, ub = us[i], us[i + 1]
                um = (ua + ub) / 2
                if any(h[0] < um < h[1] and h[2] < zm < h[3] for h in Hs):
                    if run:
                        F.box(k, (run[0] + run[1]) / 2, zm, run[1] - run[0], zb - za, -dep, 0, slab)
                    run = None
                    continue
                run = (run[0], ub) if run else (ua, ub)
            if run:
                F.box(k, (run[0] + run[1]) / 2, zm, run[1] - run[0], zb - za, -dep, 0, slab)
    if brick is None:
        return
    bz = z0 if band_z0 is None else band_z0
    nc = int((z1 - bz) / course + 1e-6)
    for c in range(nc):
        za = bz + c * course + gap / 2
        zb = za + course - gap
        lo, hi = u0, u1
        if clip:
            hw = clip(zb + gap / 2) - 0.03
            lo, hi = max(lo, -hw), min(hi, hw)
            if hi - lo < 0.1:
                continue
        cuts = [(h[0], h[1]) for h in Hs if h[2] < zb + gap and h[3] > za - gap]
        ivs = _subtract(lo, hi, cuts)
        for a, b in ivs:
            F.box(k, (a + b) / 2, (za + zb) / 2, b - a, zb - za, 0, 0.022, brick)
        if alts and rnd:
            x = lo + (0.13 if c % 2 else 0.0)
            while x + 0.25 < hi:
                if rnd.random() < prob and any(a <= x and x + 0.25 <= b for a, b in ivs):
                    F.box(k, x + 0.125, (za + zb) / 2, 0.235, zb - za - 0.008, 0, 0.036, rnd.choice(alts))
                x += 0.26


def glass_mats(lit=False):
    """window pane set: lit = one warm emissive card; day = a three-band sky-reflection gradient (light at the top,
    deep blue-grey below) plus a pale sheen for the diagonal glare streak"""
    if lit:
        g = M(**LIT)
        return {"glass": g, "grad": None, "sheen": None}
    grad = [M("#8fa7b9", 0.1, 0.3), M("#566e83", 0.1, 0.3), M("#34475b", 0.1, 0.3)]
    return {"glass": grad[1], "grad": grad, "sheen": M("#a3b9c8", 0.12, 0.3)}


def glare(k, F, u, z, w, h, n, m, thin=True):
    """diagonal glare streaks on a pane (a wide one + a thin one per ~1.3 m), clipped to the pane"""
    d = h * 0.55
    bw = min(0.2, w * 0.22)
    for i in range(max(1, round(w / 1.3))):
        a = u - w / 2 + w * (0.1 + i) / max(1, round(w / 1.3))
        for o, ww in (((0.0, bw), (bw + 0.07, 0.045)) if thin else ((0.0, bw),)):
            pts = clip_rect([(a + o, z - h / 2), (a + o + ww, z - h / 2), (a + o + ww + d, z + h / 2), (a + o + d, z + h / 2)],
                            u - w / 2, u + w / 2, z - h / 2, z + h / 2)
            F.poly(k, pts, n, n + 0.004, m)


def pane(k, F, u, z, w, h, mt, nb, sheen=True):
    """the glass card of an opening at depth nb: graded day reflection (or lit card) + diagonal glare streaks"""
    if mt.get("grad"):
        zt = z + h / 2
        for frac, gm in zip((0.36, 0.34, 0.30), mt["grad"]):
            F.box(k, u, zt - frac * h / 2, w, frac * h, nb, nb + 0.015, gm)
            zt -= frac * h
        if sheen and mt.get("sheen") and w > 0.3:
            glare(k, F, u, z, w, h, nb + 0.042, mt["sheen"])
    else:
        F.box(k, u, z, w, h, nb, nb + 0.015, mt["glass"])


GOODS = ["#c8312a", "#ef8a1e", "#f2c94c", "#7cb342", "#3f7fbf", "#e9e4d8", "#8a4f9e", "#d8603a"]


def shop_interior(k, F, u, z, w, h, nb, rnd, back_m, shelf_m, lit_m=None, rows=3, goods=None):
    """what a shop window shows: a back wall (dark, or a warm lit card at night), shelf boards with rows of coloured
    goods, a low counter with produce crates in front"""
    F.box(k, u, z, w, h, nb, nb + 0.015, lit_m or back_m)
    gm = [M(c, 0.55) for c in (goods or GOODS)]
    z0 = z - h / 2
    for r in range(rows):
        zs = z0 + h * (0.32 + 0.22 * r)
        if zs > z + h / 2 - 0.15:
            break
        F.box(k, u, zs, w - 0.04, 0.035, nb + 0.015, nb + 0.2, shelf_m)
        x = u - w / 2 + 0.06
        while x < u + w / 2 - 0.1:
            bw, bh = rnd.uniform(0.07, 0.14), rnd.uniform(0.1, 0.18)
            F.box(k, x + bw / 2, zs + 0.018 + bh / 2, bw * 0.9, bh, nb + 0.04, nb + 0.16, rnd.choice(gm))
            x += bw + 0.01
    F.box(k, u, z0 + h * 0.13, w - 0.04, h * 0.26, nb + 0.015, nb + 0.36, shelf_m, ch=0.01)       # counter / crates
    for i in range(int(w / 0.12)):
        k.ico(F.p(u - w / 2 + 0.08 + i * 0.12 + rnd.uniform(-0.02, 0.02), nb + 0.24 + rnd.uniform(-0.06, 0.06), z0 + h * 0.27 + 0.04),
              0.06, rnd.choice(gm[:4]), sub=1)


def drapes(k, F, u, z, iw, h, nb, cm, cs):
    """side curtains gathered at a tie-back + a pelmet, behind the glass sheen (cm = cloth, cs = fold shade)"""
    n0, n1 = nb + 0.02, nb + 0.034
    dw = iw * 0.21
    for s in (-1, 1):
        uc = u + s * (iw / 2 - dw / 2)
        F.box(k, uc, z + h * 0.2, dw, h * 0.56, n0, n1, cm)
        F.box(k, u + s * (iw / 2 - dw * 0.36), z - h * 0.21, dw * 0.72, h * 0.42, n0, n1, cm)
        F.box(k, uc - s * 0.2 * dw, z + h * 0.2, 0.025, h * 0.54, n1, n1 + 0.006, cs)
        F.box(k, u + s * (iw / 2 - dw * 0.42), z - 0.01, dw * 0.86, 0.045, n1, n1 + 0.012, cs)
    F.box(k, u, z + h / 2 - h * 0.05, iw, h * 0.1, n0, n1 + 0.008, cm)


def sash(k, F, u, z, w, h, mt, dep=0.16, cols=3, curtain=None, sill=None, lintel=None, key=True, rows=2, n_off=0.0, ch=0.016, rec=0.06, part=None):
    """sash window set deep in its opening: reveal linings (shadow line), graded glass card with a glare streak,
    gathered side curtains, frame recessed rec behind the wall face, meeting rail, muntins (cols x rows panes per
    sash), stone sill + lintel with keystone. n_off > 0 mounts it proud of a solid wall (gables).
    curtain = material or (cloth, fold shade)."""
    if n_off:
        F = Face(F.axis, F.plane + F.sign * n_off, F.sign)
    frame = mt["frame"]
    nb = -dep + 0.005
    fw = 0.085
    n1 = -rec
    n0 = max(nb - 0.002, n1 - 0.08)
    if mt.get("reveal") is not None:                                     # reveal returns in the wall colour, in shade
        rv, rd = mt["reveal"], (dep if not n_off else 0.06)
        for s in (-1, 1):
            F.box(k, u + s * (w / 2 - 0.012), z, 0.024, h, -rd, 0.004, rv)
        F.box(k, u, z + h / 2 - 0.012, w - 0.048, 0.024, -rd, 0.004, rv)
    iw = w - 2 * fw
    gw = iw
    if curtain:
        cm, cs = curtain if isinstance(curtain, tuple) else (curtain, curtain)
        drapes(k, F, u, z, iw, h - 2 * fw, nb, cm, cs)
        gw = iw * 0.56
    for s in (-1, 1):
        F.box(k, u + s * (w / 2 - fw / 2), z, fw, h, n0, n1, frame)
        F.box(k, u, z + s * (h / 2 - fw / 2), w, fw, n0, n1, frame)
    # part = name: the glazed casement (glass, glare, muntins, meeting rail) is a hinge part on the -u jamb that swings
    # into the room (pose {window: 0..1}); the box frame, drapes, sill and lintel stay on the wall
    with (lib.part(part, kind="hinge", pivot=F.p(u - iw / 2, nb, z), axis=leaf_axis(F), lo=0, hi=78) if part else nullcontext()):
        if part:
            pane(k, F, u, z, iw - 0.004, h - 2 * fw, mt, nb, sheen=False)
        else:
            pane(k, F, u, z, w - 0.04, h - 0.04, mt, nb, sheen=False)
        if mt.get("sheen") and gw > 0.25:                                # glare only on the clear glass between the drapes
            glare(k, F, u, z - 0.04, gw, h - 2 * fw - 0.2, nb + 0.042, mt["sheen"], thin=False)
        if part:                                                         # the leaf's own stiles + rails
            for s in (-1, 1):
                F.box(k, u + s * (iw / 2 - 0.025), z, 0.05, h - 2 * fw, nb + 0.016, n1 - 0.012, frame)
                F.box(k, u, z + s * (h / 2 - fw - 0.025), iw - 0.004, 0.05, nb + 0.016, n1 - 0.012, frame)
        if rows > 1:
            F.box(k, u, z, iw - 0.004 if part else w, 0.06, n0 if not part else nb + 0.016, n1 + 0.012 if not part else n1 - 0.012, frame)   # meeting rail
        mf = n1 - 0.012
        for i in range(1, cols):
            F.box(k, u - iw / 2 + iw * i / cols, z, 0.032, h - 2 * fw, mf - 0.03, mf, frame)
        if rows > 1:
            sh = (h - 2 * fw - 0.06) / 2
            for s in (-1, 1):
                F.box(k, u, z + s * (0.03 + sh / 2), iw, 0.032, mf - 0.03, mf, frame)
    if sill:
        F.box(k, u, z - h / 2 - 0.05, w + 0.26, 0.1, n0, 0.13, sill, ch=ch)
    if lintel:
        F.box(k, u, z + h / 2 + 0.1, w + 0.3, 0.2, -0.04, 0.055, lintel, ch=ch)
        if key:
            F.box(k, u, z + h / 2 + 0.13, 0.2, 0.3, -0.04, 0.085, lintel, ch=ch)


def slate_plane(k, O, U, S, ls, half_w, mats, rnd, tile=(0.42, 0.3), pitch=(0.44, 0.27), t=0.04, tilt=0.11, u0=0.0, lift=0.02):
    """tiles/slates on one roof plane: O = middle of the top edge, U = along the eave, S = downhill (unit),
    ls = slope length, half_w(s) = half width of the plane at distance s down the slope (hips taper it).
    Rows are staggered; each tile is tilted so its lower edge stands proud (shadow lines like the reel)."""
    O, U, S = Vector(O), Vector(U), Vector(S)
    N = U.cross(S)
    if N.z < 0:
        N = -N
    A = (S * math.cos(tilt) + N * math.sin(tilt)).normalized()
    Nt = (N * math.cos(tilt) - S * math.sin(tilt)).normalized()
    rows = max(1, int(ls / pitch[1] + 0.999))
    for r in range(rows):
        s = min(ls - tile[1] / 2, (r + 0.5) * pitch[1])
        hw = half_w(s)
        if hw < 0.08:
            continue
        x = -hw + (pitch[0] / 2 if r % 2 else 0.0) - pitch[0] / 2
        while x < hw:
            a, b = max(x, -hw), min(x + tile[0], hw)
            if b - a > 0.08:
                c = O + U * (u0 + (a + b) / 2) + S * s + N * (t / 2 + lift + rnd.uniform(0, 0.008))
                k.basis_box(c, A, U, Nt, (tile[1], b - a, t), mats[0] if rnd.random() < 0.8 else rnd.choice(mats))
            x += pitch[0]


def roof_gable_y(k, W2, ze, rh, y0, y1, mats, rnd, over=0.2, **kw):
    """slates on a ridge-along-Y gable roof: eaves at x = +/-(W2 + over), ridge at x = 0, z = ze + rh"""
    th = math.atan2(rh, W2)
    ls = (W2 + over) / math.cos(th)
    for s in (-1, 1):
        S = Vector((s * math.cos(th), 0, -math.sin(th)))
        slate_plane(k, (0, (y0 + y1) / 2, ze + rh), (0, 1, 0), S, ls, lambda _s: (y1 - y0) / 2, mats, rnd, **kw)
    return th


def roof_gable_x(k, D2, ze, rh, x0, x1, mats, rnd, over=0.2, **kw):
    """slates on a ridge-along-X gable roof: eaves at y = +/-(D2 + over)"""
    th = math.atan2(rh, D2)
    ls = (D2 + over) / math.cos(th)
    for s in (-1, 1):
        S = Vector((0, s * math.cos(th), -math.sin(th)))
        slate_plane(k, ((x0 + x1) / 2, 0, ze + rh), (1, 0, 0), S, ls, lambda _s: (x1 - x0) / 2, mats, rnd, **kw)
    return th


def roof_hip(k, A, B, ze, h, mats, rnd, cx=0.0, cy=0.0, **kw):
    """slates on a hipped roof over a rectangle of half sizes A (x) > B (y): ridge along X, four planes"""
    th = math.atan2(h, B)
    rl = A - B
    ct = math.cos(th)
    ls = B / ct
    for s in (-1, 1):
        S = Vector((0, s * ct, -math.sin(th)))
        slate_plane(k, (cx, cy, ze + h), (1, 0, 0), S, ls, lambda d: rl + d * ct, mats, rnd, **kw)
        S = Vector((s * ct, 0, -math.sin(th)))
        slate_plane(k, (cx + s * rl, cy, ze + h), (0, 1, 0), S, ls, lambda d: d * ct, mats, rnd, **kw)
    return th


def hip_solid(k, A, B, ze, h, m, cx=0.0, cy=0.0, m_under=None):
    """the roof body under the slates (hip shape), bottom face = soffit"""
    bm = k.bm
    c = [bm.verts.new((cx + x, cy + y, ze)) for x, y in ((-A, -B), (A, -B), (A, B), (-A, B))]
    rl = max(A - B, 0.0)
    r0, r1 = bm.verts.new((cx - rl, cy, ze + h)), bm.verts.new((cx + rl, cy, ze + h))
    fs = [bm.faces.new((c[0], c[1], r1, r0)), bm.faces.new((c[2], c[3], r0, r1)), bm.faces.new((c[1], c[2], r1)), bm.faces.new((c[3], c[0], r0))]
    k._fm(fs, m)
    k._fm([bm.faces.new((c[3], c[2], c[1], c[0]))], m_under or m)


def gutter_run(k, p1, p2, m, r=0.075):
    k.tube(p1, p2, r, m, seg=10)


def icicles(k, p1, p2, n, m, rnd, length=0.35):
    a, b = Vector(p1), Vector(p2)
    for i in range(n):
        p = a.lerp(b, (i + rnd.uniform(0.2, 0.8)) / n)
        L = length * rnd.uniform(0.4, 1.0)
        k.cone((p.x, p.y, p.z - L / 2), 0.035, 0.002, L, m, seg=5)


def snow_mats():
    """(cap, blue-shade underside, ice): a soft blue-white that holds detail in sun, never pure white"""
    return M("#dfe6ee", 0.74), M("#aebfd4", 0.8), M("#d4ecf8", 0.08, 0.1)


def snow_plane(k, O, U, S, ls, L, sn, rnd, t=0.28, lip=0.15, ice=True, lumps=True):
    """pillowy snow cap on one roof plane (O = ridge middle, U = along the ridge, S = downhill, ls = slope length to the
    eave, L = length along U): thick slab with rounded edges, a lip rolled over the eave with a blue underside,
    lumps on the lip and icicles hanging under it"""
    cap, shd, ice_m = sn
    O, U, S = Vector(O), Vector(U), Vector(S)
    N = U.cross(S)
    if N.z < 0:
        N = -N
    k.basis_box(O + S * (ls / 2) + N * (t / 2 + 0.02), S, U, N, (ls + 0.04, L + 0.06, t), cap, ch=min(0.11, t * 0.38))
    if lumps:                                                    # soft wind-blown pillows on the slab (shading, not flat)
        for i in range(max(2, int(L / 1.6))):
            for j in range(2):
                c = O + U * (-L / 2 + L * (i + rnd.uniform(0.3, 0.7)) / max(2, int(L / 1.6))) + S * (ls * (0.3 + 0.4 * j) + rnd.uniform(-0.2, 0.2)) + N * (t + 0.01)
                bmesh_lump(k, c, U, S, N, rnd.uniform(0.6, 1.0), rnd.uniform(0.45, 0.7), rnd.uniform(0.07, 0.11), cap)
    e = O + S * (ls + 0.01) + N * (t * 0.42)
    a, b = e - U * (L / 2 + 0.03), e + U * (L / 2 + 0.03)
    k.tube(a, b, lip, cap, seg=14)
    k.tube(a + U * 0.04 - N * lip * 0.38 + S * 0.015, b - U * 0.04 - N * lip * 0.38 + S * 0.015, lip * 0.78, shd, seg=12)
    for p in (a, b):
        k.ico(tuple(p), lip * 1.02, cap, sub=2)
    if lumps:
        n = max(3, int(L / 0.55))
        for i in range(n):
            p = a.lerp(b, (i + rnd.uniform(0.25, 0.75)) / n) + N * lip * 0.5 - S * 0.06
            k.ico(tuple(p), lip * rnd.uniform(0.75, 1.05), cap, sub=1, scale=(1.6, 1.6, 0.7))
    if ice:
        z = e - N * lip * 1.05
        icicles(k, a - N * lip * 1.05, b - N * lip * 1.05, max(4, int(L / 0.32)), ice_m, rnd, length=0.38)
    return e


def bmesh_lump(k, c, U, S, N, a, b, h, m):
    """flattened half-ellipsoid lump lying on a plane (axes U, S, normal N): radii a, b, height h"""
    R = Matrix((U, S, N)).transposed().to_4x4()
    res = bmesh.ops.create_icosphere(k.bm, subdivisions=2, radius=1.0, matrix=Matrix.Translation(c) @ R @ Matrix.Diagonal((a, b, h, 1)))
    for v in res["verts"]:
        d = (v.co - c).dot(N)
        if d < 0:
            v.co -= N * d
    k._paint(res["verts"], m, True)


def snow_ridge(k, p1, p2, r, m):
    """rounded snow bolster along a ridge (both caps meet under it)"""
    k.tube(p1, p2, r, m, seg=14)
    for p in (p1, p2):
        k.ico(tuple(p), r, m, sub=2)


def drifts(k, pts, sn, rnd, along="x"):
    """low snow mounds at the foot of walls: [(x, y, size)...], long axis along X (or Y)"""
    for x, y, s in pts:
        sx, sy = (s, s * 0.45) if along == "x" else (s * 0.45, s)
        k.dome((x, y, 0.0), (sx, sy, s * 0.3), sn[0])
        dx, dy = (s * 0.45, 0) if along == "x" else (0, s * 0.45)
        k.dome((x + dx, y + dy, 0.0), (sx * 0.55, sy * 0.8, s * 0.22), sn[0], sub=1)


# ---------------- buildings ----------------
def gable_outline(kind, W, RH, G):
    """right half of a Dutch street gable [(x, z')...] bottom (W/2, 0) to the top, and hw(z') = half width at z'.
    Always covers the roof section behind it (roof half width + margin)."""
    roof = lambda zp: max(0.0, W / 2 * (1 - zp / RH))
    if kind == "step":
        n = 4
        s = G / n
        steps = [W / 2] + [max(0.55, min(W / 2, roof(i * s) + 0.24)) for i in range(1, n)]
        pts = [(W / 2, 0.0)]
        for i in range(n):
            if i:
                pts.append((steps[i], i * s))
            pts.append((steps[i], (i + 1) * s))
        hw = lambda zp: steps[min(n - 1, max(0, int(zp / s)))]
        return pts, hw, steps, s
    nk, zn = (1.0, 1.8) if kind == "bell" else (1.45, 1.25)
    top = G - (0.45 if kind == "bell" else 0.6)

    def raw(zp):
        if kind == "neck" and zp < 0.55:
            return W / 2
        if zp < zn:
            if kind == "bell":
                t = zp / zn
                return nk + (W / 2 - nk) * (1 - t * t) ** 0.8
            t = (zp - 0.55) / (zn - 0.55)
            return nk + (W / 2 - nk) * (1 - math.sqrt(max(0.0, 1 - (1 - t) ** 2)))
        if zp < top:
            return nk
        t = min(1.0, (zp - top) / (G - top))
        return nk * (math.sqrt(max(0.0, 1 - t * t)) if kind == "bell" else (1 - t) + 0.08 * t)

    hw = lambda zp: max(raw(zp), roof(zp) + 0.18) if zp < G - 0.01 else raw(zp)
    zs = [i * 0.08 for i in range(int(G / 0.08) + 1)] + [G]
    pts = [(max(hw(z), 0.02), z) for z in zs]
    return pts, hw, None, None


def townhouse(v):
    """Dutch canal house (reel r5 street): raised brick courses over mortar, recessed white sash windows with
    curtains, stone sills + keystone lintels, string courses, floor anchors, a stepped / bell / neck street gable
    with coping, attic windows and hoist beam, staggered slate roof with gutters, downpipe and chimney, panelled
    door with transom, stoop with railing. Front faces -Y."""
    W, D, floors = v.get("w", 4.6), v.get("d", 6.0), v.get("floors", 3)
    FH = 3.1
    H, RH = floors * FH, v.get("roof_h", 2.6)
    G = RH + 0.15
    rnd = seed(v)
    k = K()
    kq = KQ()
    bc = v["wall"]
    paint = v.get("paint")                       # painted brick (white house): near-uniform tone, no odd bricks
    if paint:
        tones = [M(bc, 0.72), M(shade(bc, 0.975), 0.74), M(mix(bc, "#e6e0d2", 0.3), 0.72)]
        mortar = M(shade(bc, 0.86), 0.9)
    else:
        tones = [M(bc, 0.76), M(shade(bc, 0.88), 0.78), M(mix(bc, "#c9794e", 0.18), 0.76), M(mix(bc, "#5a3436", 0.16), 0.8),
                 M(shade(bc, 1.08), 0.75)]
        mortar = M(mix(bc, "#a89a8e", 0.42), 0.9)
    brick = tones[0]
    trim = M(v.get("trim", "#f2efe6"), 0.42)
    stone = M("#e6dfd2", 0.62)
    plinth = M("#4d4744", 0.85)
    lit = v.get("lit")
    mt = glass_mats(lit)
    mt["frame"] = M(v.get("frame", v.get("trim", "#f2efe6")), 0.42)
    mt["reveal"] = M(shade(bc, 0.66 if not paint else 0.8), 0.85)
    curtain = (M(v.get("curtain", "#e4d8c4"), 0.95), M(shade(v.get("curtain", "#e4d8c4"), 0.8), 0.95))
    door_m = M(v.get("door", "#2f4a3a"), 0.38)
    gold = M("#d9a441", 0.28, 0.85)
    zinc = M("#8d959c", 0.32, 0.8)
    iron = M("#1e2124", 0.45, 0.6)
    wood = M("#4a3426", 0.8)
    roof_c = v.get("roof", "#3d3a3a")
    slates = [M(roof_c, 0.8), M(shade(roof_c, 1.1), 0.82), M(shade(roof_c, 0.88), 0.82)]
    under = M(shade(roof_c, 0.55), 0.9)
    sn = snow_mats() if v.get("snow") else None
    snow = sn[0] if sn else None
    dep = 0.16
    shopfront = bool(v.get("awning"))
    # ---- openings ----
    front, side, back = [], [], []
    dx = W * 0.29
    door = (dx, 1.58, 1.05, 2.44)
    front.append(door)
    if shopfront:
        front.append((-0.55, 1.62, 2.3, 1.95))
    else:
        front += [(-dx, 1.75, 0.95, 1.75), (0.0, 1.75, 0.95, 1.75)]
    for f in range(1, floors):
        h = 1.75 - 0.1 * (f - 1)
        front += [(u, f * FH + 1.55, 0.95, h) for u in (-dx, 0.0, dx)]
    for f in range(floors):
        side += [(u, f * FH + 1.65, 0.95, 1.55) for u in (-1.1, 1.3)]
        back += [(u, f * FH + 1.65, 0.9, 1.5) for u in (-1.0, 1.0)]
    Ff, Fb = Face("y", -D / 2, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    # ---- interior (was a dark core box): a real room per storey behind its own openings, a floor per storey ----
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    plaster = M(v.get("plaster", "#ece4d2"), 0.85)
    fboards = [M("#a87a4c", 0.66), M("#9a6c40", 0.7), M("#b58855", 0.64)]
    for f in range(floors):
        za = 0.36 if f == 0 else f * FH + 0.05
        zz = (f + 1) * FH - 0.06
        hs = lambda L: [h for h in L if za < h[1] < zz]                                           # noqa: E731
        room_shell(k, ix0, ix1, iy0, iy1, za, zz, {"front": hs(front), "back": hs(back), "right": hs(side), "left": hs(side)},
                   plaster, fboards[0], M("#f4efe6", 0.9), rnd, boards=fboards)
        if f == 0 and shopfront:
            furnish_shop_small(k, ix0, ix1, iy0, iy1, za, zz, rnd, lit=bool(lit))
        elif f <= 1:
            furnish_home(k, ix0, ix1, iy0, iy1, za, zz, rnd, lit=bool(lit))
        else:
            furnish_bedroom(k, ix0, ix1, iy0, iy1, za, zz, rnd, lit=bool(lit))
    # ---- walls: mortar slab with real reveals + fine stretcher-bond brick faces ----
    for F, (u0, u1), holes, su in ((Ff, (-W / 2, W / 2), front, None), (Fb, (-W / 2, W / 2), back, None),
                                   (Fx[0], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep)), (Fx[1], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep))):
        wall(k, F, u0, u1, 0.0, H, holes, mortar, dep, slab_u=su)
        brickwork(kq, F, u0, u1, 0.5, H, holes, tones, rnd)
    # plinth, string courses, eaves cornice on the sides
    for F, (u0, u1), holes in ((Ff, (-W / 2, W / 2), front), (Fb, (-W / 2, W / 2), []), (Fx[0], (-D / 2, D / 2), []), (Fx[1], (-D / 2, D / 2), [])):
        for a, b in _subtract(u0 - 0.07, u1 + 0.07, [(h[0] - h[2] / 2, h[0] + h[2] / 2) for h in holes if h[1] - h[3] / 2 < 0.5]):
            F.box(k, (a + b) / 2, 0.25, b - a, 0.5, -0.02, 0.07, plinth, ch=0.02)
        for f in range(1, floors):
            F.box(k, (u0 + u1) / 2, f * FH, u1 - u0 + 0.13, 0.14, -0.02, 0.065, stone, ch=0.02)
    Ff.box(k, 0, H + 0.02, W + 0.13, 0.16, -0.02, 0.07, stone, ch=0.02)
    # ---- windows ----
    nwin = 0
    for u, z, w, h in front[1:]:                                 # street-front sashes open (casement parts)
        if shopfront and z < FH:
            continue
        nwin += 1
        sash(k, Ff, u, z, w, h, mt, dep, curtain=curtain, sill=stone, lintel=stone, part=f"window_{nwin}")
    for u, z, w, h in back:
        sash(k, Fb, u, z, w, h, mt, dep, curtain=curtain, sill=stone, lintel=stone, key=False)
    for F in Fx:
        for u, z, w, h in side:
            sash(k, F, u, z, w, h, mt, dep, cols=2, curtain=curtain, sill=stone, lintel=stone, key=False)
    # wall anchors (muurankers): small iron I-ties with a round boss, just above each floor's string course
    for f in range(1, floors):
        for s in (-1, 1):
            u = s * (W / 2 - 0.3)
            Ff.box(k, u, f * FH + 0.22, 0.045, 0.24, 0.0, 0.03, iron, ch=0.008)
            Ff.box(k, u, f * FH + 0.33, 0.12, 0.035, 0.0, 0.03, iron, ch=0.008)
            Ff.box(k, u, f * FH + 0.11, 0.12, 0.035, 0.0, 0.03, iron, ch=0.008)
            k.cone(Ff.p(u, 0.035, f * FH + 0.22), 0.035, 0.03, 0.02, iron, seg=8, rot=R90X)
    # ---- door: panelled leaf, frame, transom, knob, hood, stoop with railing ----
    u, zc, w, h = door
    zb = zc - h / 2
    fw = 0.085
    # the panelled leaf is a hinge part on its -u edge, swinging into the hall (pose {door: 0..1})
    with lib.part("door", kind="hinge", pivot=Ff.p(u - (w - 2 * fw + 0.02) / 2, -dep + 0.03, zb + 1.0), axis=leaf_axis(Ff), lo=0, hi=95):
        Ff.box(k, u, zb + 1.0, w - 2 * fw + 0.02, 2.0, -dep + 0.03, -dep + 0.075, door_m, ch=0.01)
        for r in range(3):
            for s in (-1, 1):
                Ff.box(k, u + s * 0.2, zb + 0.35 + r * 0.62, 0.3, 0.5 if r < 2 else 0.42, -dep + 0.075, -dep + 0.1, door_m, ch=0.012)
        k.uvs(Ff.p(u + 0.3, -dep + 0.13, zb + 1.0), 0.045, gold)
        k.uvs(Ff.p(u + 0.3, -dep - 0.01, zb + 1.0), 0.045, gold)
        Ff.box(k, u, zb + 1.3, 0.22, 0.05, -dep + 0.075, -dep + 0.09, gold)                   # letter slot
    for s in (-1, 1):
        Ff.box(k, u + s * (w / 2 - fw / 2), zc, fw, h, -0.12, -0.02, trim)
    Ff.box(k, u, zb + h - fw / 2, w, fw, -0.12, -0.02, trim)
    Ff.box(k, u, zb + 2.03, w, 0.07, -0.12, -0.02, trim)
    Ff.box(k, u, zb + 2.25, w - 2 * fw, 0.36, -dep + 0.005, -dep + 0.025, mt["glass"])
    for s in (-1, 1):
        Ff.box(k, u + s * 0.15, zb + 2.25, 0.03, 0.36, -0.1, -0.07, trim)
    Ff.box(k, u, zb + h + 0.08, w + 0.36, 0.14, -0.04, 0.12, stone, ch=0.02)                  # door hood
    Ff.box(k, u - 0.58, 1.7, 0.16, 0.11, 0.0, 0.035, M("#2c4f8a", 0.35))                     # house number tile
    for i, (hz, dn) in enumerate(((0.09, 0.78), (0.27, 0.42))):
        Ff.box(k, u, hz, w + 0.55, 0.18, -0.02, dn, stone, ch=0.02)
    for s in (-1, 1):
        x = u + s * (w / 2 + 0.22)
        k.tube(Ff.p(x, 0.72, 0.18), Ff.p(x, 0.72, 1.05), 0.022, iron, seg=8)
        k.tube(Ff.p(x, 0.72, 1.05), Ff.p(x, 0.02, 1.28), 0.022, iron, seg=8)
        for t in (0.3, 0.55):
            n = 0.72 - 0.7 * t
            k.tube(Ff.p(x, n, 0.36 if n < 0.45 else 0.18), Ff.p(x, n, 1.05 + 0.23 * t), 0.012, iron, seg=6)
    if lit or v.get("lamp"):
        lamp = M("#fff3c8", 0.3, emit="#ffc860", strength=4.0)
        k.tube(Ff.p(u - w / 2 - 0.3, -0.02, 2.55), Ff.p(u - w / 2 - 0.3, 0.3, 2.55), 0.02, iron, seg=6)
        k.cone(Ff.p(u - w / 2 - 0.3, 0.3, 2.42), 0.11, 0.08, 0.26, lamp, seg=8)
        k.cone(Ff.p(u - w / 2 - 0.3, 0.3, 2.6), 0.14, 0.02, 0.12, iron, seg=8)
    # ---- shop front + striped awning (cream) ----
    if shopfront:
        u, zc, w, h = front[1]
        nb = -dep - 0.24                      # the shop window shows a shallow display behind the glass line
        for sg in (-1, 1):                    # display box: side cheeks + ceiling in the reveal colour
            Ff.box(k, u + sg * (w / 2 - 0.02), zc, 0.04, h, nb, -dep, mt["reveal"])
        Ff.box(k, u, zc + h / 2 - 0.02, w, 0.04, nb, -dep, mt["reveal"])
        shop_interior(k, Ff, u, zc, w - 0.1, h - 0.1, nb, rnd, M("#3a2c24", 0.85), M("#c9a878", 0.75), lit_m=mt["glass"] if lit else None)
        if not lit:
            glare(k, Ff, u, zc, w - 0.1, h - 0.1, -0.15, mt["sheen"])
        for s in (-1, 1):
            Ff.box(k, u + s * (w / 2 - 0.06), zc, 0.12, h, -0.13, -0.05, mt["frame"])
            Ff.box(k, u, zc + s * (h / 2 - 0.06), w, 0.12, -0.13, -0.05, mt["frame"])
            Ff.box(k, u + s * w / 6, zc, 0.05, h, -0.12, -0.07, mt["frame"])
        Ff.box(k, u, zc + h / 2 - 0.42, w, 0.05, -0.12, -0.07, mt["frame"])
        Ff.box(k, u, zc - h / 2 - 0.06, w + 0.2, 0.1, -0.13, 0.12, stone, ch=0.015)
        pil = M(v.get("shop_trim", "#ece5d6"), 0.5)                                       # painted shopfront surround
        for x in (-W / 2 + 0.13, u + w / 2 + 0.11, W / 2 - 0.13):
            Ff.box(k, x, 1.45, 0.26 if abs(x) > W / 2 - 0.2 else 0.2, 2.9, -0.02, 0.06, pil, ch=0.015)
            Ff.box(k, x, 0.25, 0.32 if abs(x) > W / 2 - 0.2 else 0.26, 0.5, -0.02, 0.09, plinth, ch=0.015)
        ac, bc2 = M(v["awning"], 0.75), M("#f4efe4", 0.8)
        z0, z1, out = 2.98, 2.45, 1.1
        L = math.hypot(out, z0 - z1)
        Ax = Vector((0, -out / L, (z1 - z0) / L))
        Nx = Vector((1, 0, 0)).cross(Ax).normalized()
        n_str = int((W - 0.2) / 0.32)
        for i in range(n_str):
            x = -(n_str * 0.32) / 2 + 0.16 + i * 0.32
            c = Vector(Ff.p(x, out / 2 + 0.04, (z0 + z1) / 2))
            k.basis_box(c, Vector((1, 0, 0)), Ax, Nx, (0.32, L, 0.03), ac if i % 2 == 0 else bc2)
            k.sector(Ff.p(x, out + 0.05, z1 + 0.02), 0.001, 0.16, math.pi, 2 * math.pi, 0.02, bc2 if i % 2 == 0 else ac, seg=8)
        k.box(Ff.p(0, out + 0.05, z1 + 0.04), (n_str * 0.32 + 0.04, 0.03, 0.08), ac)
        for s in (-1, 1):
            k.tube(Ff.p(s * (n_str * 0.16), 0.0, 2.2), Ff.p(s * (n_str * 0.16), out, z1), 0.018, iron, seg=6)
        Ff.box(k, 0, 3.4, 2.7, 0.42, -0.02, 0.07, M(v.get("board", "#1f3a2a"), 0.4), ch=0.02)   # shop sign board
    # ---- street gable ----
    kind = v.get("gable", "step")
    pts, hw, steps, s = gable_outline(kind, W, RH, G)
    poly = [(x, H + z) for x, z in pts] + [(-x, H + z) for x, z in reversed(pts)]
    k.prism(poly, "y", -D / 2, -D / 2 + 0.36, mortar)
    gwin = []
    for cand in (((-0.75, 0.7), (0.75, 0.7)), ((-0.5, 0.55), (0.5, 0.55)), ((0.0, 0.8),)):
        if all(abs(uu) + ww / 2 + 0.16 < hw(1.75) for uu, ww in cand):
            gwin = [(uu, H + 0.85, ww, 0.95) for uu, ww in cand]
            break
    if hw(2.25) > 0.48:
        gwin.append((0.0, H + 1.92, 0.5, 0.5))
    brickwork(kq, Ff, -W / 2, W / 2, H + 0.1, H + G - 0.1, gwin, tones, rnd, clip=lambda z: hw(z - H))
    for u, z, w, h in gwin:
        sash(k, Ff, u, z, w, h, mt, dep, cols=2 if w < 0.75 else 3, rows=1 if h < 0.7 else 2, curtain=curtain,
             sill=stone, lintel=stone, key=h > 0.7, n_off=dep)
    if kind == "step":
        n = len(steps)
        for i in range(n):
            a = steps[i + 1] if i + 1 < n else 0.0
            for sg in ((-1, 1) if a > 0 else (1,)):
                lo, hi = (a - 0.05, steps[i] + 0.07) if a > 0 else (-steps[i] - 0.07, steps[i] + 0.07)
                Ff.box(k, sg * (lo + hi) / 2, H + (i + 1) * s + 0.05, hi - lo, 0.1, -0.38, 0.07, stone, ch=0.02)
                if snow:                                                    # pillow of snow on every step
                    Ff.box(k, sg * (lo + hi) / 2, H + (i + 1) * s + 0.15, hi - lo + 0.04, 0.16, -0.4, 0.1, snow, ch=0.065)
                if a > 0:
                    k.uvs(Ff.p(sg * (steps[i] - 0.08), -0.15, H + (i + 1) * s + 0.2), 0.11, stone, seg=10, rings=6)
        k.cone(Ff.p(0, -0.15, H + G + 0.24), 0.14, 0.02, 0.32, stone, seg=4)
    else:
        P = [(x, -D / 2 - 0.02, H + z) for x, z in reversed(pts)] + [(-x, -D / 2 - 0.02, H + z) for x, z in pts[1:]]
        k_trim = lib.pipe(P[::2] + [P[-1]], 0.075 if not snow else 0.1, snow or trim)
        k.uvs(Ff.p(0, -0.15, H + G + 0.14), 0.13, stone, seg=12, rings=8)
        k.cone(Ff.p(0, -0.15, H + G + 0.02), 0.12, 0.08, 0.1, stone, seg=10)
        for sg in (-1, 1):
            k.sector(Ff.p(sg * (W / 2 - 0.25), 0.03, H + 0.02), 0.08, 0.3, 0 if sg > 0 else math.pi / 2,
                     math.pi / 2 if sg > 0 else math.pi, 0.08, stone, seg=8)
    # hoist beam with hook
    zh = H + G - 0.28
    Ff.box(k, 0, zh, 0.16, 0.18, -0.3, 0.8, wood)
    k.cone(Ff.p(0, 0.74, zh - 0.16), 0.02, 0.02, 0.18, iron, seg=6)
    k.box(Ff.p(0, 0.74, zh - 0.26), (0.08, 0.02, 0.06), iron)
    # ---- roof: underlay body, slates (or snow), ridge, fascia, gutters, downpipe, back gable, chimney ----
    over = 0.15
    th = math.atan2(RH, W / 2)
    xe, ze = W / 2 + over, H - over * math.tan(th)
    y0, y1 = -D / 2 + 0.3, D / 2 + 0.25
    ls = (W / 2 + over) / math.cos(th)
    for sg in (-1, 1):                                                                      # underlay boards (thin, soffit below)
        S = Vector((sg * math.cos(th), 0, -math.sin(th)))
        Nn = Vector((sg * math.sin(th), 0, math.cos(th)))
        k.basis_box(Vector((0, (y0 + y1) / 2, H + RH)) + S * (ls / 2) - Nn * 0.05, S, Vector((0, 1, 0)), Nn, (ls + 0.06, y1 - y0, 0.1), under)
    k.prism([(-W / 2, H), (W / 2, H), (0, H + RH)], "y", D / 2 - 0.3, D / 2, mortar)
    brickwork(kq, Fb, -W / 2, W / 2, H + 0.05, H + RH - 0.2, [], tones, rnd, clip=lambda z: W / 2 * (1 - (z - H) / RH))
    if snow:
        for sg in (-1, 1):
            S = Vector((sg * math.cos(th), 0, -math.sin(th)))
            snow_plane(k, (0, (y0 + y1) / 2, H + RH), (0, 1, 0), S, ls, y1 - y0, sn, rnd, t=0.3, lip=0.16)
        snow_ridge(k, (0, y0 - 0.02, H + RH + 0.2), (0, y1 + 0.02, H + RH + 0.2), 0.2, snow)
    else:
        roof_gable_y(k, W / 2, H, RH, y0, y1, slates, rnd, over=over)
        k.tube((0, y0, H + RH + 0.05), (0, y1, H + RH + 0.05), 0.11, slates[2], seg=12)
    for sg in (-1, 1):
        k.box((sg * (xe + 0.01), (y0 + y1) / 2 - 0.15, ze - 0.06), (0.05, y1 - y0 + 0.3, 0.2), trim)
        k.tube((sg * (xe + 0.1), -D / 2 + 0.02, ze - 0.06), (sg * (xe + 0.1), y1, ze - 0.06), 0.075, zinc, seg=10)
    for sg in (-1, 1):                                                                      # back barge boards
        a = Vector((sg * xe, y1 + 0.02, ze - 0.02))
        b = Vector((0, y1 + 0.02, H + RH + 0.02))
        mid, dv = (a + b) / 2, (b - a)
        k.basis_box(mid, dv.normalized(), Vector((0, 1, 0)), dv.normalized().cross(Vector((0, 1, 0))), (dv.length, 0.05, 0.2), trim)
    xd, yd = xe + 0.1, -D / 2 + 0.32
    k.tube((xd, yd, ze - 0.1), (W / 2 + 0.11, yd, ze - 0.55), 0.05, zinc, seg=8)
    k.tube((W / 2 + 0.11, yd, ze - 0.55), (W / 2 + 0.11, yd, 0.18), 0.05, zinc, seg=8)
    k.tube((W / 2 + 0.11, yd, 0.18), (W / 2 + 0.22, yd - 0.02, 0.06), 0.05, zinc, seg=8)
    for z in [0.8 + i * 2.2 for i in range(int(H / 2.2))]:
        k.box((W / 2 + 0.07, yd, z), (0.1, 0.13, 0.05), iron)
    cxm, cym = 0.75, D / 2 - 1.4
    zr = H + RH - cxm * math.tan(th)
    P = [lib.box((0.6, 0.8, H + RH + 1.05 - zr + 0.3), (cxm, cym, (zr - 0.3 + H + RH + 1.05) / 2), brick, 0.03),
         lib.box((0.8, 1.0, 0.12), (cxm, cym, H + RH + 1.1), stone, 0.03)]
    for i in range(int((H + RH + 1.0 - zr) / 0.25)):
        k.box((cxm, cym, zr + 0.12 + i * 0.25), (0.64, 0.84, 0.04), mortar)
    for yy in (-0.22, 0.22):
        k.tube((cxm, cym + yy, H + RH + 1.14), (cxm, cym + yy, H + RH + 1.42), 0.09, M("#b5603e", 0.7), seg=12, r2=0.07)
    if snow:
        k.dome((cxm, cym, H + RH + 1.16), (0.44, 0.54, 0.17), snow, z0=H + RH + 1.16)                # chimney cap
        for F, holes in ((Ff, [f for f in front[1:] if f[1] > FH or not shopfront] + gwin), (Fb, back), (Fx[0], side), (Fx[1], side)):
            for u, z, w, h in holes:                                                                  # snow on every sill
                F.box(k, u, z - h / 2 + 0.035, w + 0.2, 0.09, -0.08, 0.12, snow, ch=0.035)
        Ff.box(k, door[0], door[1] + door[3] / 2 + 0.2, door[2] + 0.34, 0.12, -0.02, 0.13, snow, ch=0.05)
        Ff.box(k, door[0], 0.4, door[2] + 0.5, 0.08, -0.02, 0.4, snow, ch=0.035)                      # stoop top
        drifts(k, [(x, D / 2 + 0.02, 0.8) for x in (-1.4, 0.6, 1.7)], sn, rnd)
        drifts(k, [(sg * W / 2, y, 0.7) for sg in (-1, 1) for y in (-1.8, 0.2, 2.1)], sn, rnd, along="y")
        drifts(k, [(-1.5, -D / 2 - 0.05, 0.7)], sn, rnd)
    if shopfront:
        bpy.ops.object.text_add(location=Ff.p(0, 0.09, 3.4), rotation=(math.pi / 2, 0, 0))
        t = bpy.context.object
        t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v.get("sign", "BAKKERIJ"), 0.32, 0.015, "CENTER", "CENTER"
        bpy.ops.object.convert(target="MESH")
        t.data.materials.append(gold)
        P.append(t)
    if kind != "step":
        P.append(k_trim)
    P.append(k.obj("house_parts"))
    P.append(kq.obj("house_bricks"))
    return lib.join(P, "house")


def quoins(k, cx, cy, sx, sy, z0, z1, m, step=0.44, long=0.62, short=0.36, proud=0.045, ch=0.02):
    """alternating long/short stone corner blocks on the corner (cx, cy); sx, sy = outward signs of the two faces"""
    i, z = 0, z0
    while z + step <= z1 + 1e-6:
        a, b = (long, short) if i % 2 == 0 else (short, long)
        zc, hh = z + step / 2, step - 0.05
        k.box((cx - sx * (a - proud) / 2, cy + sy * (proud - 0.1) / 2, zc), (a + proud, proud + 0.1, hh), m, ch=ch)
        k.box((cx + sx * (proud - 0.1) / 2, cy - sy * (b - proud) / 2, zc), (proud + 0.1, b + proud, hh), m, ch=ch)
        z += step
        i += 1


def arch_top(k, F, u, zs, w, dep, fill, stone, glass, frame, key=True):
    """round head over a rectangular opening whose top is zs + w/2: spandrel fill, sunburst fanlight, stone ring"""
    r = w / 2
    a0 = F.plane
    a1 = F.plane - F.sign * dep
    arc = [(u + r * math.cos(math.pi * i / 14), zs + r * math.sin(math.pi * i / 14)) for i in range(15)]
    pts = [(u - r, zs + r + 0.001), (u + r, zs + r + 0.001)] + arc
    if F.axis == "y":
        k.prism(pts, "y", a0, a1, fill)
        yc = lambda n: F.plane + F.sign * n
        k.sector((u, yc(-dep + 0.015), zs), 0.01, r - 0.04, 0, math.pi, 0.02, glass, seg=14)
        k.sector((u, yc(-0.07), zs), r - 0.09, r, 0, math.pi, 0.08, frame, seg=14)
        for i in range(1, 6):
            a = math.pi * i / 6
            k.box((u + math.cos(a) * r * 0.48, yc(-0.08), zs + math.sin(a) * r * 0.48), (r * 0.9, 0.03, 0.03), frame, rot=(0, -a, 0))
        k.sector((u, yc(0.02), zs), r, r + 0.22, 0, math.pi, 0.09, stone, seg=16)
        if key:
            F.box(k, u, zs + r + 0.12, 0.24, 0.34, -0.03, 0.1, stone, ch=0.02)


def clock(k, c, normal, r, face, ring, hand, tick):
    """round clock: face disc, rim, 12 ticks, two hands; normal = outward axis ('-y', '+x', ...)"""
    ax, s = normal[1], 1 if normal[0] == "+" else -1
    x, y, z = c

    def P(du, dn, dz):
        return (x + du, y + s * dn, z + dz) if ax == "y" else (x + s * dn, y + du, z + dz)

    rot = (math.pi / 2, 0, 0) if ax == "y" else (0, math.pi / 2, 0)
    k.cone(P(0, 0.03, 0), r, r, 0.06, face, seg=32, rot=rot, smooth=False)
    nv = {"-y": (0, -1, 0), "+y": (0, 1, 0), "-x": (-1, 0, 0), "+x": (1, 0, 0)}[normal]
    k.ring(P(0, 0.045, 0), nv, r, r + 0.08, 0.09, ring)
    for i in range(12):
        a = 2 * math.pi * i / 12
        L = 0.16 if i % 3 == 0 else 0.09
        du, dz = math.cos(a) * (r - 0.06 - L / 2), math.sin(a) * (r - 0.06 - L / 2)
        size = (L, 0.02, 0.035) if ax == "y" else (0.02, L, 0.035)
        k.box(P(du, 0.07, dz), size, tick, rot=(0, -a, 0) if ax == "y" else (a, 0, 0))
    for a, L, wd in ((math.radians(62), r * 0.5, 0.06), (math.radians(-30), r * 0.78, 0.04)):
        du, dz = math.cos(a) * L / 2, math.sin(a) * L / 2
        size = (L, 0.02, wd) if ax == "y" else (0.02, L, wd)
        k.box(P(du, 0.085, dz), size, hand, rot=(0, -a, 0) if ax == "y" else (a, 0, 0))
    k.cone(P(0, 0.1, 0), 0.05, 0.05, 0.03, hand, seg=10, rot=rot)


def furnish_hall(k, x0, x1, y0, y1, z0, z1, rnd, lit=False, upper=False, mats=None):
    """town hall rooms. ground: public hall with rows of benches facing the mayor's desk on a dais at the back wall,
    two flags and a portrait; upper: council chamber with a long table and chairs, cabinets. Brass chandeliers."""
    mats = mats or {}                                                       # reuse the building's materials (KB cap)
    wood, dark = mats.get("wood", M("#8a5a34", 0.55)), M("#3a2a22", 0.38)
    gold = M("#d9a441", 0.28, 0.85)
    bulb = M("#fff4d8", 0.2, emit="#ffd890", strength=4.0) if lit else mats.get("white", M("#f0ebe1", 0.42))
    flag = mats.get("flags", (M("#c8312a", 0.8), M("#2f5fa8", 0.8)))
    if not upper:
        k.box((0.0, y1 - 0.9, z0 + 0.1), (5.0, 1.6, 0.2), wood)                                     # dais
        k.box((0.0, y1 - 1.0, z0 + 0.6), (3.0, 0.7, 0.8), dark)                                      # mayor's desk
        k.box((0.0, y1 - 1.0, z0 + 1.02), (3.1, 0.8, 0.05), wood)
        for x in (-0.8, 0.0, 0.8):
            chair(k, x, y1 - 0.4, z0 + 0.2, (0, 1), wood, dark)
        for s_ in (-1, 1):                                                                           # flags
            fx = s_ * 2.2
            k.tube((fx, y1 - 0.4, z0 + 0.2), (fx, y1 - 0.4, z0 + 2.6), 0.025, gold, seg=6)
            k.box((fx + s_ * 0.36, y1 - 0.4, z0 + 2.25), (0.7, 0.02, 0.5), flag[s_ > 0])
            k.box((fx + s_ * 0.36, y1 - 0.4, z0 + 2.08), (0.7, 0.021, 0.16), M("#f0ebe1", 0.42))
        k.box((0.0, y1 - 0.03, z0 + 2.4), (1.0, 0.04, 1.2), gold)                                   # portrait
        k.box((0.0, y1 - 0.05, z0 + 2.4), (0.86, 0.03, 1.06), dark)
        for row in range(3):                                                                         # public benches
            for s_ in (-1, 1):
                bench(k, s_ * 2.6, y0 + 1.3 + row * 1.15, z0, 3.4, "x", wood, dark, back=-1)
    else:
        table(k, 0.0, 0.2, z0, 5.0, 1.3, 0.78, wood, dark)                                          # council table
        for i in range(4):
            for s_ in (-1, 1):
                chair(k, -1.65 + i * 1.1, 0.2 + s_ * 0.95, z0, (0, s_), wood, dark)
        for s_ in (-1, 1):
            chair(k, s_ * 2.9, 0.2, z0, (s_, 0), wood, dark)
            k.box((s_ * (x1 - 0.3), y1 - 1.3, z0 + 1.0), (0.5, 1.6, 2.0), wood)                     # cabinets
        k.box((0.0, 0.2, z0 + 0.81), (0.4, 0.3, 0.02), M("#f0ebe1", 0.42))
    for x in (-3.5, 0.0, 3.5):                                                                       # brass pendants
        k.tube((x, 0.0, z1), (x, 0.0, z1 - 0.7), 0.008, gold, seg=4)
        k.tube((x, 0.0, z1 - 0.65), (x, 0.0, z1 - 0.82), 0.14, gold, r2=0.22, seg=12, caps=False)
        k.uvs((x, 0.0, z1 - 0.8), 0.065, bulb)


def town_hall(v):
    """Dutch classicist town hall (reel r5): raised brick courses, white stone quoins, rusticated plinth, string
    course, dentil cornice, 7 bays of tall sash windows with curtains, a projecting centre with an arched double door
    (sunburst fanlight, steps, railings, lanterns) and arched window, pediment with a round clock, hipped slate roof
    with hip caps, chimneys, white clock tower (4 clocks), lantern, dome, gold ball and weather vane. Front -Y."""
    W, D, H = 14.0, 8.0, 7.5
    rnd = seed(v)
    k = K()
    kq = KQ()
    bc = v["wall"]
    tones = [M(bc, 0.76), M(shade(bc, 0.88), 0.78), M(mix(bc, "#c98a5e", 0.2), 0.76), M(mix(bc, "#6a3a36", 0.18), 0.8),
             M(shade(bc, 1.07), 0.75)]
    brick = tones[0]
    mortar = M(mix(bc, "#b0a294", 0.42), 0.9)
    stone = M("#f0ebe1", 0.42)
    plinth = M("#b9b2a6", 0.8)
    lit = v.get("lit")
    mt = glass_mats(lit)
    mt["frame"] = stone
    mt["reveal"] = M(shade(bc, 0.64), 0.85)
    curtain = (M("#e4d8c4", 0.95), M("#b9ab96", 0.95))
    roof_c = v.get("roof", "#232a42")
    slates = [M(roof_c, 0.78), M(shade(roof_c, 1.12), 0.8), M(shade(roof_c, 0.86), 0.8)]
    under = M(shade(roof_c, 0.55), 0.9)
    gold = M("#d9a441", 0.28, 0.85)
    iron = M("#1e2124", 0.45, 0.6)
    door_m = M("#3a2a22", 0.38)
    white = M("#f4f1ea", 0.4)
    dep = 0.18
    RP, RW = 0.35, 2.85                          # risalit projection, half width
    bays = [(i - 3) * 1.9 for i in range(7)]
    zg, hg, zf, hf, wn = 2.45, 2.1, 5.65, 2.2, 1.05
    Ff, Fr, Fb = Face("y", -D / 2, -1), Face("y", -D / 2 - RP, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    def bw(F, u0, u1, holes, dd=dep, slab_u=None, z0=0.0, z1=H, bz=0.9, course=0.12, pitch=0.29, **kw2):
        wall(k, F, u0, u1, z0, z1, holes, mortar, dd, slab_u=slab_u)
        brickwork(kq, F, u0, u1, bz, z1, holes, tones, rnd, course=course, pitch=pitch, **kw2)
    # ---- walls ----
    main = [(u, z, wn, h) for u in bays if abs(u) > RW for z, h in ((zg, hg), (zf, hf))]
    bw(Ff, -W / 2, -RW, [h for h in main if h[0] < 0])
    bw(Ff, RW, W / 2, [h for h in main if h[0] > 0])
    door = (0.0, 0.9 + (2.1 + 0.8) / 2, 1.6, 2.1 + 0.8)
    awin = (0.0, zf + 0.1, wn + 0.15, hf + 0.2)
    risa = [door, awin] + [(u, z, wn, h) for u in (-1.9, 1.9) for z, h in ((zg, hg), (zf, hf))]
    bw(Fr, -RW, RW, risa)
    for s in (-1, 1):
        bw(Face("x", s * RW, s), -D / 2 - RP, -D / 2, [], dd=RP / 2)
    back = [(u, z, wn, h) for u in bays for z, h in ((zg, hg), (zf, hf))]
    bw(Fb, -W / 2, W / 2, back, course=0.15, pitch=0.37)          # the back is rarely seen: larger bricks (tri/KB budget for the interior)
    side = [(u, z, wn, h) for u in (-2.4, 0.0, 2.4) for z, h in ((zg, hg), (zf, hf))]
    for F in Fx:
        bw(F, -D / 2, D / 2, side, slab_u=(-D / 2 + dep, D / 2 - dep), course=0.13, pitch=0.31)
    # ---- interior (was a dark core box): public hall below, council chamber above, a floor per storey. The risalit
    # is a shallow vestibule open to the hall, so the front lining has one tall opening behind it ----
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    vx = RW - RP / 2
    fb = M("#8a5a34", 0.55)
    pl = stone                                                            # white stone doubles as the plaster (KB cap)
    for za, zz, up in ((0.9, 3.94, False), (4.0, H - 0.06, True)):
        hs = lambda L: [h for h in L if za < h[1] < zz]                                           # noqa: E731
        room_shell(k, ix0, ix1, iy0, iy1, za, zz, {"front": hs(main) + [(0.0, (za + zz) / 2, 2 * vx, zz - za + 0.4)], "back": hs(back),
                                                   "right": hs(side), "left": hs(side)},
                   pl, fb, pl, rnd, plank=2.0)
        k.box((0, (-D / 2 - RP + dep + iy0) / 2, za - 0.03), (2 * vx, iy0 + D / 2 + RP - dep + 0.02, 0.06), fb)   # vestibule floor
        furnish_hall(k, ix0, ix1, iy0, iy1, za, zz, rnd, lit=bool(lit), upper=up, mats={"wood": fb, "white": stone, "flags": (tones[0], slates[0])})
    for s_ in (-1, 1):                                                    # close the corner between risalit and front wall
        k.box((s_ * (vx + RP / 4), -D / 2 + dep / 2, H / 2), (RP / 2, dep, H), mortar)
    # rusticated plinth (stone blocks with joints), string course, frieze + dentil cornice
    for F, u0, u1, cut in ((Ff, -W / 2, -RW, None), (Ff, RW, W / 2, None), (Fr, -RW, RW, (-0.8, 0.8)), (Fb, -W / 2, W / 2, None),
                           (Fx[0], -D / 2, D / 2, None), (Fx[1], -D / 2, D / 2, None)):
        for a, b in _subtract(u0 - 0.06, u1 + 0.06, [cut] if cut else []):   # dark joint backing behind the blocks
            F.box(k, (a + b) / 2, 0.445, b - a, 0.85, -0.02, 0.035, M("#6f6a62", 0.9))
        for zr, hr in ((0.22, 0.4), (0.67, 0.4)):
            x, i = u0 - 0.07, 0
            while x < u1 + 0.07:
                L = min(0.9 if i % 2 == 0 else 0.62, u1 + 0.07 - x)
                if L > 0.08 and not (cut and cut[0] - 0.01 < x + L / 2 < cut[1] + 0.01):
                    F.box(k, x + L / 2, zr, L - 0.035, hr - 0.035, -0.02, 0.08, plinth, ch=0.025 if F.axis == "y" and F.sign < 0 else 0.0)
                x += L
                i += 1
        F.box(k, (u0 + u1) / 2, 0.9, u1 - u0 + 0.2, 0.08, -0.02, 0.1, stone, ch=0.02)
        F.box(k, (u0 + u1) / 2, 4.0, u1 - u0 + 0.17, 0.22, -0.02, 0.085, stone, ch=0.025)
        F.box(k, (u0 + u1) / 2, H - 0.08, u1 - u0 + 0.3, 0.16, -0.02, 0.14, stone, ch=0.02)
        F.box(k, (u0 + u1) / 2, H + 0.12, u1 - u0 + 0.5, 0.24, -0.02, 0.3, stone, ch=0.03)
        nd = int((u1 - u0 + 0.2) / 0.26)
        for i in range(nd):
            F.box(k, u0 - 0.1 + 0.13 + i * 0.26, H - 0.25, 0.12, 0.17, -0.02, 0.1, stone)
    for s in (-1, 1):                                                     # risalit side faces: plinth + cornice
        Fs = Face("x", s * RW, s)
        for zr in (0.22, 0.67):
            Fs.box(k, -D / 2 - RP / 2, zr, RP + 0.02, 0.365, -0.02, 0.08, plinth, ch=0.02)
        Fs.box(k, -D / 2 - RP / 2, 4.0, RP + 0.02, 0.22, -0.02, 0.085, stone, ch=0.02)
        Fs.box(k, -D / 2 - RP / 2, H + 0.12, RP + 0.02, 0.24, -0.02, 0.3, stone, ch=0.02)
    # quoins
    for sx in (-1, 1):
        for sy in (-1, 1):
            quoins(k, sx * W / 2, sy * D / 2, sx, sy, 0.92, H - 0.2, stone, ch=0.02 if sy < 0 else 0.0)
        quoins(k, sx * RW, -D / 2 - RP, sx, -1, 0.92, H - 0.2, stone)
    # ---- windows ----
    nwin = 0
    for F, holes, cur in ((Ff, main, curtain), (Fr, risa[2:], curtain), (Fb, back, None)):
        for u, z, w, h in holes:
            op = F is Ff and z < 4.0                                     # the ground-floor street windows open (KB cap)
            nwin += op
            sash(k, F, u, z, w, h, mt, dep, cols=3, curtain=cur, sill=stone, lintel=stone, key=cur is not None, ch=0.0 if cur is None else 0.016,
                 part=f"window_{nwin}" if op else None)
    for F in Fx:
        for u, z, w, h in side:
            sash(k, F, u, z, w, h, mt, dep, cols=3, curtain=curtain, sill=stone, lintel=stone)
    # arched first floor window over the door
    u, z, w, h = awin
    zs = z + h / 2 - w / 2
    sash(k, Fr, u, (z - h / 2 + zs) / 2, w, zs - (z - h / 2), mt, dep, cols=3, curtain=curtain, sill=stone)
    arch_top(k, Fr, u, zs, w, dep, brick, stone, mt["glass"], stone)
    # ---- arched double door, fanlight, steps, railings, lanterns ----
    u, zc, w, h = door
    zb, zs = zc - h / 2, zc - h / 2 + 2.1
    for s in (-1, 1):                         # two leaves: hinge parts on the outer jambs, both swing in (pose {door: 1})
        with lib.part(f"door_{'lr'[s > 0]}", kind="hinge", pivot=Fr.p(u + s * (w / 2 - 0.05), -dep + 0.03, zb + 1.05), axis=leaf_axis(Fr, edge=s),
                      lo=0, hi=95):
            Fr.box(k, u + s * w / 4, zb + 1.05, w / 2 - 0.1, 2.1, -dep + 0.03, -dep + 0.07, door_m, ch=0.01)
            for r in range(3):
                Fr.box(k, u + s * w / 4, zb + 0.35 + r * 0.65, w / 2 - 0.3, 0.5, -dep + 0.07, -dep + 0.095, door_m, ch=0.012)
            k.uvs(Fr.p(u + s * 0.1, -dep + 0.12, zb + 1.05), 0.045, gold)
            k.uvs(Fr.p(u + s * 0.1, -dep - 0.01, zb + 1.05), 0.045, gold)
        Fr.box(k, u + s * (w / 2 - 0.05), zb + 1.05, 0.1, 2.1, -0.12, -0.02, stone)
    Fr.box(k, u, zs + 0.03, w, 0.07, -0.12, -0.02, stone)
    arch_top(k, Fr, u, zs, w, dep, brick, stone, mt["glass"], stone)
    for i in range(4):                                                    # steps
        Fr.box(k, 0, 0.9 - 0.1125 - i * 0.225, 3.2 + 0.2 * i, 0.225, -0.02, 0.36 * (i + 1), plinth if i else stone, ch=0.02)
    for s in (-1, 1):
        x = s * 1.72
        k.box(Fr.p(x, 1.45, 0.6), (0.3, 0.3, 1.2), stone, ch=0.03)
        k.tube(Fr.p(x, 1.45, 1.2), Fr.p(x, 1.45, 2.1), 0.035, iron, seg=8)
        lamp = M("#fff3c8", 0.3, emit="#ffc860", strength=4.0 if lit else 1.2)
        k.cone(Fr.p(x, 1.45, 2.27), 0.13, 0.1, 0.32, lamp, seg=8)
        k.cone(Fr.p(x, 1.45, 2.48), 0.17, 0.02, 0.14, iron, seg=8)
        k.tube(Fr.p(x, 1.4, 1.15), Fr.p(x, 0.05, 1.95), 0.025, iron, seg=8)
        for t in (0.2, 0.4, 0.6, 0.8):
            n = 1.4 - 1.35 * t
            zst = 0.9 - 0.225 * min(3, int(n / 0.36))
            k.tube(Fr.p(x, n, zst), Fr.p(x, n, 1.15 + 0.8 * t), 0.014, iron, seg=6)
    # ---- roof: hip body + slates + caps, pediment with clock + cross gable, chimneys ----
    A, B, ze, rh = W / 2 + 0.3, D / 2 + 0.3, H + 0.24, 3.15
    hip_solid(k, A, B, ze, rh, under)
    tile = dict(tile=(0.72, 0.46), pitch=(0.75, 0.42), t=0.05)
    roof_hip(k, A, B, ze, rh, slates, rnd, **tile)
    rl, top = A - B, ze + rh
    k.tube((-rl, 0, top + 0.06), (rl, 0, top + 0.06), 0.13, slates[2], seg=12)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.tube((sx * rl, 0, top + 0.06), (sx * (A + 0.05), sy * (B + 0.05), ze + 0.04), 0.12, slates[2], seg=10)
    PW, PH = RW + 0.2, 2.0
    zp = H + 0.24
    k.prism([(-PW, zp), (PW, zp), (0, zp + PH)], "y", -D / 2 - RP, -D / 2 + 0.2, mortar)
    brickwork(kq, Fr, -PW, PW, zp + 0.1, zp + PH - 0.2, [(0, zp + 0.8, 1.45, 1.45)], tones, rnd, course=0.12, pitch=0.29,
              clip=lambda z: PW * (1 - (z - zp) / PH) - 0.15)
    th = math.atan2(PH, PW)
    for sg in (-1, 1):                                                    # raking cornices
        a = Vector((sg * (PW + 0.3), -D / 2 - RP - 0.15, zp - 0.12))
        b = Vector((0, -D / 2 - RP - 0.15, zp + PH + 0.08))
        dv = (b - a)
        k.basis_box((a + b) / 2, dv.normalized(), Vector((0, 1, 0)), dv.normalized().cross(Vector((0, 1, 0))), (dv.length, 0.42, 0.24), stone, ch=0.03)
    clock(k, (0, -D / 2 - RP, zp + 0.8), "-y", 0.6, white, iron, gold, iron)
    for sg in (-1, 1):                                                    # cross gable roof back into the hip
        S = Vector((sg * math.cos(th), 0, -math.sin(th)))
        Nn = Vector((sg * math.sin(th), 0, math.cos(th)))
        ls = (PW + 0.25) / math.cos(th)
        y0, y1 = -D / 2 - RP - 0.1, -1.2
        k.basis_box(Vector((0, (y0 + y1) / 2, zp + PH)) + S * (ls / 2) - Nn * 0.05, S, Vector((0, 1, 0)), Nn, (ls, y1 - y0, 0.1), under)
    roof_gable_y(k, PW, zp, PH, -D / 2 - RP - 0.05, -1.2, slates, rnd, over=0.25, **tile)
    k.tube((0, -D / 2 - RP, zp + PH + 0.1), (0, -1.2, zp + PH + 0.1), 0.12, slates[2], seg=12)
    for sx in (-1, 1):
        cx, cy = sx * 4.6, 1.6
        zr = ze + rh * (1 - max(abs(cy) / B, (abs(cx) - rl) / B))
        k.box((cx, cy, (zr - 0.3 + top + 0.6) / 2), (0.7, 0.9, top + 0.9 - zr), brick, ch=0.03)
        for i in range(int((top + 0.5 - zr) / 0.25)):
            k.box((cx, cy, zr + 0.1 + i * 0.25), (0.74, 0.94, 0.04), mortar)
        k.box((cx, cy, top + 0.66), (0.9, 1.1, 0.14), stone, ch=0.03)
        for yy in (-0.24, 0.24):
            k.tube((cx, cy + yy, top + 0.72), (cx, cy + yy, top + 1.0), 0.1, M("#b5603e", 0.7), seg=12, r2=0.08)
    # ---- clock tower: white base, pilasters, 4 clocks, cornice, open lantern, dome, ball + vane ----
    tz0, tz1, TW = top - 1.25, top + 2.05, 1.4
    k.box((0, 0, (tz0 + tz1) / 2), (2 * TW, 2 * TW, tz1 - tz0), white, ch=0.04)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * (TW - 0.1), sy * (TW - 0.1), (top + tz1) / 2), (0.34, 0.34, tz1 - top), white, ch=0.03)
    k.box((0, 0, top + 0.15), (2 * TW + 0.12, 2 * TW + 0.12, 0.18), white, ch=0.03)
    for nm, c in (("-y", (0, -TW - 0.02, top + 1.05)), ("+y", (0, TW + 0.02, top + 1.05)), ("+x", (TW + 0.02, 0, top + 1.05)), ("-x", (-TW - 0.02, 0, top + 1.05))):
        clock(k, c, nm, 0.6, white, iron, gold, iron)
    k.box((0, 0, tz1 + 0.12), (2 * TW + 0.35, 2 * TW + 0.35, 0.24), white, ch=0.04)
    k.box((0, 0, tz1 + 0.3), (2 * TW + 0.1, 2 * TW + 0.1, 0.14), white, ch=0.03)
    lz0, lz1, LR = tz1 + 0.37, tz1 + 1.75, 1.0
    k.cone((0, 0, (lz0 + lz1) / 2), 0.78, 0.78, lz1 - lz0, M("#3a3533", 0.8), seg=8, smooth=False)
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        p = (LR * math.cos(a), LR * math.sin(a))
        k.tube((p[0], p[1], lz0), (p[0], p[1], lz1), 0.09, white, seg=10)
    k.cone((0, 0, lz0 + 0.06), LR + 0.25, LR + 0.25, 0.12, white, seg=8, smooth=False)
    k.cone((0, 0, lz1 + 0.12), LR + 0.18, LR + 0.18, 0.24, white, seg=8, smooth=False)
    for i in range(24):
        a = 2 * math.pi * i / 24
        k.tube((1.25 * math.cos(a), 1.25 * math.sin(a), lz0 + 0.12), (1.25 * math.cos(a), 1.25 * math.sin(a), lz0 + 0.55), 0.025, white, seg=6)
    P = [lib.torus(1.25, 0.04, (0, 0, lz0 + 0.57), white, seg=32, mseg=6)]
    dome = [(1.2, 0), (1.15, 0.12), (1.0, 0.35), (0.78, 0.62), (0.55, 0.85), (0.38, 1.0), (0.3, 1.12), (0.22, 1.2), (0.12, 1.26), (0, 1.28)]
    P.append(lib.lathe(dome, (0, 0, lz1 + 0.24), slates[0], seg=8, smooth=False))
    P.append(lib.lathe([(0.14, 0), (0.2, 0.1), (0.2, 0.3), (0, 0.42)], (0, 0, lz1 + 1.45), gold, seg=16))
    k.uvs((0, 0, lz1 + 2.05), 0.2, gold, seg=16, rings=10)
    k.tube((0, 0, lz1 + 1.5), (0, 0, lz1 + 3.0), 0.035, gold, seg=8)
    k.box((0.1, 0, lz1 + 2.6), (0.9, 0.03, 0.06), gold)
    k.cone((0.6, 0, lz1 + 2.6), 0.12, 0.0, 0.25, gold, seg=4, rot=(0, math.pi / 2, 0))
    k.box((-0.28, 0, lz1 + 2.68), (0.22, 0.02, 0.16), gold)
    P.append(k.obj("hall_parts"))
    P.append(kq.obj("hall_bricks"))
    return lib.join(P, "hall")


def seams(k, F, u0, u1, z0, z1, step, holes, m, n1=0.02, wdt=0.06):
    """vertical cladding seams (raised strips) every step, broken around openings"""
    Hs = [(uc - w / 2, uc + w / 2, zc - h / 2, zc + h / 2) for uc, zc, w, h in holes]
    n = int((u1 - u0) / step)
    for i in range(1, n + 1):
        u = u0 + i * step * (u1 - u0) / (n * step) if n else u0
        if u >= u1 - 0.05:
            continue
        for a, b in _subtract(z0, z1, [(h[2] - 0.05, h[3] + 0.05) for h in Hs if h[0] - 0.05 < u < h[1] + 0.05]):
            F.box(k, u, (a + b) / 2, wdt, b - a, 0, n1, m)


def hjoints(k, F, u0, u1, z0, z1, step, holes, m, n1=0.016, ht=0.035):
    """horizontal cladding panel joints every step (sandwich-panel shop walls, reel v07 supermarket)"""
    Hs = [(uc - w / 2, uc + w / 2, zc - h / 2, zc + h / 2) for uc, zc, w, h in holes]
    z = z0 + step
    while z < z1:
        for a, b in _subtract(u0 + 0.03, u1 - 0.03, [(h[0] - 0.06, h[1] + 0.06) for h in Hs if h[2] - 0.06 < z < h[3] + 0.06]):
            F.box(k, (a + b) / 2, z, b - a, ht, 0, n1, m)
        z += step


def lamp_goose(k, F, u, z, out, iron, lampm):
    """gooseneck sign lamp: wall plate, curved arm, shade + glowing lens"""
    F.box(k, u, z, 0.12, 0.18, 0, 0.03, iron)
    k.tube(F.p(u, 0.02, z), F.p(u, out * 0.6, z + 0.12), 0.02, iron, seg=6)
    k.tube(F.p(u, out * 0.6, z + 0.12), F.p(u, out, z + 0.02), 0.02, iron, seg=6)
    k.cone(F.p(u, out, z - 0.04), 0.12, 0.03, 0.12, iron, seg=10)
    k.cone(F.p(u, out, z - 0.105), 0.1, 0.1, 0.012, lampm, seg=10)


def string_lights(k, p1, p2, spans, sag, n, wire, bulb):
    """festoon lights: a sagging wire in spans with round bulbs hanging along it"""
    a, b = Vector(p1), Vector(p2)
    pts = []
    N = spans * 8
    for i in range(N + 1):
        t = i / N
        f = (t * spans) % 1.0
        pts.append(a.lerp(b, t) - Vector((0, 0, sag * 4 * f * (1 - f))))
    for p, q in zip(pts, pts[1:]):
        k.tube(p, q, 0.01, wire, seg=4, caps=False)
    for i in range(n):
        t = (i + 0.5) / n
        f = (t * spans) % 1.0
        p = a.lerp(b, t) - Vector((0, 0, sag * 4 * f * (1 - f) + 0.07))
        k.uvs(tuple(p), 0.055, bulb, seg=8, rings=5)


def roof_unit(k, c, m, dark, fan=True):
    """rooftop AC unit: louvred box + fan ring + hub + blades"""
    x, y, z = c
    k.box((x, y, z + 0.27), (1.2, 0.9, 0.54), m, ch=0.03)
    for i in range(5):
        k.box((x - 0.61, y, z + 0.1 + i * 0.09), (0.02, 0.8, 0.04), dark)
    if fan:
        k.ring((x + 0.15, y, z + 0.56), (0, 0, 1), 0.3, 0.36, 0.05, m)
        k.cone((x + 0.15, y, z + 0.55), 0.3, 0.3, 0.02, dark, seg=16)
        k.cone((x + 0.15, y, z + 0.58), 0.07, 0.07, 0.06, m, seg=10)
        for a in (0, 2.1, 4.2):
            k.box((x + 0.15 + math.cos(a) * 0.15, y + math.sin(a) * 0.15, z + 0.575), (0.26, 0.08, 0.015), m, rot=(0.3, 0, a))


def fruit_stall(k, F, u, n, rnd, wood, fruits):
    """market stall: trestle table with slatted crates heaped with fruit"""
    F.box(k, u, 0.78, 2.2, 0.06, n - 0.35, n + 0.35, wood, ch=0.015)
    for s in (-1, 1):
        for t in (-1, 1):
            k.box(F.p(u + s * 0.95, n + t * 0.28, 0.38), (0.06, 0.06, 0.76), wood)
    for i, fm in enumerate(fruits):
        cu = u - 0.72 + i * 0.72
        for nn in (n - 0.285, n + 0.285):
            F.box(k, cu, 0.95, 0.66, 0.3, nn - 0.015, nn + 0.015, wood)
        for s in (-1, 1):
            F.box(k, cu + s * 0.315, 0.95, 0.03, 0.3, n - 0.3, n + 0.3, wood)
        for j in (0.86, 1.04):
            F.box(k, cu, j, 0.66, 0.05, n + 0.3, n + 0.33, wood)
        for _ in range(11):
            p = F.p(cu + rnd.uniform(-0.25, 0.25), n + rnd.uniform(-0.22, 0.22), 1.08 + rnd.uniform(0, 0.08))
            k.ico(p, 0.075, fm, sub=1)


def fruit_panel(k, F, u, z, kind, plate, rim, rnd):
    """square white icon panel on the cladding with a framed 3D fruit (supermarket reel v07): apple, orange,
    tomato, lemon"""
    F.box(k, u, z, 1.05, 1.05, -0.02, 0.06, plate, ch=0.02)
    for s in (-1, 1):
        F.box(k, u + s * 0.5, z, 0.05, 1.05, 0.0, 0.08, rim)
        F.box(k, u, z + s * 0.5, 1.05, 0.05, 0.0, 0.08, rim)
    leaf = M("#4f9a3a", 0.55)
    stem = M("#6b4a2e", 0.8)
    c = F.p(u, 0.26, z - 0.04)
    sq = (1, 0.62, 1) if F.axis == "y" else (0.62, 1, 1)                 # relief: flattened toward the wall
    if kind == "apple":
        k.uvs(c, 0.3, M("#d0322b", 0.42), seg=16, rings=10, scale=sq)
        k.uvs(F.p(u + 0.1, 0.36, z + 0.1), 0.08, M("#f06a5a", 0.4), seg=8, rings=5)    # highlight blush
    elif kind == "orange":
        k.uvs(c, 0.3, M("#ef8a1e", 0.5), seg=16, rings=10, scale=sq)
    elif kind == "tomato":
        k.uvs(c, 0.31, M("#e0402e", 0.38), seg=16, rings=10, scale=(sq[0], sq[1], 0.86))
        for i in range(5):
            a = 2 * math.pi * i / 5 + 0.3
            k.box(F.p(u + math.cos(a) * 0.08, 0.36, z + 0.22 + math.sin(a) * 0.04), (0.14, 0.03, 0.035) if F.axis == "y" else (0.03, 0.14, 0.035),
                  leaf, rot=(0, -a, 0) if F.axis == "y" else (a, 0, 0))
    else:  # lemon
        k.uvs(c, 0.3, M("#f2c832", 0.45), seg=16, rings=10, scale=(1.25 * sq[0], 0.62 if F.axis == "y" else 1.25, 0.82))
        for s in (-1, 1):
            k.cone(F.p(u + s * 0.38, 0.26, z - 0.04), 0.07, 0.0, 0.1, M("#f2c832", 0.45), seg=8, rot=(0, s * math.pi / 2, 0))
    if kind in ("apple", "orange"):
        k.cone(F.p(u, 0.3, z + 0.3), 0.022, 0.018, 0.14, stem, seg=6)
        k.ico(F.p(u + 0.12, 0.3, z + 0.32), 1.0, leaf, sub=1, scale=(0.13, 0.04, 0.06) if F.axis == "y" else (0.04, 0.13, 0.06),
              rot=(0, -0.5, 0) if F.axis == "y" else (0.5, 0, 0))


def furnish_shop(k, x0, x1, y0, y1, z0, z1, rnd, style="super", lit=False):
    """a real shop floor. super: four double-sided gondolas of goods, wall shelving at the back, two checkouts with
    tills by the entrance, a produce display, basket stack, ceiling strip lights. market: produce island with crates,
    shelving on the back wall, a counter with till and scale, sacks, pendant lamps."""
    wood, dark = M("#8a6a44", 0.72), M("#2a2d30", 0.55)
    steel = M("#c9cbcd", 0.35, 0.5)
    fruit = [M(c, 0.5) for c in ("#c8312a", "#ef8a1e", "#f2c94c", "#7cb342")]
    if style == "super":
        for x in (-4.5, -1.5, 1.5, 4.5):                                                       # gondolas
            for f in (-1, 1):
                shelf_unit(k, x + f * 0.22, 1.0, z0, 3.6, "y", f, 1.7, 4, steel, rnd, dep=0.42)
            k.box((x, 1.0, z0 + 1.75), (0.06, 3.6, 0.22), M("#d22e2a", 0.4))                    # aisle header
        shelf_unit(k, -0.75, y1 - 0.25, z0, 6.5, "x", -1, 2.0, 4, steel, rnd, dep=0.45)   # stops short of door_back
        for x in (3.4, 5.0):                                                                    # checkouts
            k.box((x, -2.3, z0 + 0.45), (0.6, 1.6, 0.9), M("#e9e7e2", 0.4))
            k.box((x, -2.3, z0 + 0.91), (0.5, 1.5, 0.03), dark)
            k.box((x, -3.0, z0 + 1.05), (0.34, 0.28, 0.25), M("#3a3d40", 0.4, 0.3))            # till + screen
            k.box((x, -3.0, z0 + 1.3), (0.3, 0.03, 0.2), M("#5a8ab0", 0.25, emit="#7ab0e0", strength=1.2))
            k.tube((x + 0.3, -3.1, z0 + 1.0), (x + 0.3, -3.1, z0 + 1.7), 0.02, steel, seg=6)  # lane light
            k.box((x + 0.3, -3.1, z0 + 1.78), (0.2, 0.2, 0.15), M("#d22e2a", 0.4))
            chair(k, x - 0.55, -2.8, z0, (-1, 0), M("#3a3d40", 0.5), dark)
        table(k, -4.2, -2.7, z0, 2.0, 0.9, 0.75, wood, dark)                                   # produce display
        for i in range(24):
            k.ico((-5.1 + (i % 8) * 0.25 + rnd.uniform(-0.03, 0.03), -3.0 + (i // 8) * 0.3, z0 + 0.82), 0.09, fruit[(i // 8 + i) % 4], sub=1)
        for i in range(4):                                                                     # basket stack
            k.box((-3.4, -3.9, z0 + 0.1 + i * 0.12), (0.45, 0.32, 0.14), M("#d22e2a", 0.45))
        dl = M("#fff6dc", 0.3, emit="#ffe9b0", strength=2.0)
        for y in (-2.2, 0.6, 3.2):                                                             # strip lights
            k.box((0.0, y, z1 - 0.04), (11.0, 0.14, 0.05), dl)
    else:
        table(k, 0.5, 0.6, z0, 2.0, 1.0, 0.78, wood, dark)                                     # produce island
        for i in range(6):
            cx, cy = 0.5 - 0.66 + (i % 3) * 0.66, 0.6 - 0.25 + (i // 3) * 0.5
            k.box((cx, cy, z0 + 0.86), (0.6, 0.44, 0.16), M("#b08850", 0.85))
            for j in range(6):
                k.ico((cx - 0.18 + (j % 3) * 0.18, cy - 0.1 + (j // 3) * 0.2, z0 + 0.97), 0.08, fruit[i % 4], sub=1)
        shelf_unit(k, -1.5, y1 - 0.22, z0, 5.5, "x", -1, 2.0, 4, wood, rnd)
        k.box((2.2, -1.9, z0 + 0.5), (1.9, 0.6, 1.0), wood)                    # counter + till + scale (clear of window_r1's swing)
        k.box((2.2, -1.9, z0 + 1.02), (2.0, 0.66, 0.04), M("#5a3a22", 0.6))
        k.box((2.7, -1.9, z0 + 1.15), (0.36, 0.3, 0.22), M("#3a3d40", 0.4, 0.3))
        k.box((1.6, -1.9, z0 + 1.07), (0.3, 0.3, 0.06), steel)
        k.tube((1.6, -1.9, z0 + 1.1), (1.6, -1.9, z0 + 1.35), 0.012, steel, seg=4)
        k.tube((1.6, -1.9, z0 + 1.35), (1.6, -1.9, z0 + 1.4), 0.12, steel, seg=10)
        for i in range(3):                                                                     # sacks
            k.tube((x1 - 0.4, -0.6 + i * 0.5, z0), (x1 - 0.4, -0.6 + i * 0.5, z0 + 0.6), 0.2, M("#d8c8a0", 0.95), seg=8, r2=0.16)
        lamp(k, -1.5, 0.0, z1, lit)
        lamp(k, 2.0, -1.0, z1, lit)


def furnish_bar(k, x0, x1, y0, y1, z0, z1, rnd, lit=False):
    """a bar: counter with taps and a foot rail, back bar shelves of bottles, stools, round tables with chairs, pendant
    lamps over the counter (they glow in the lit variant)"""
    wood, dark, brass = M("#6a3a22", 0.55), M("#2a1c14", 0.6), M("#d9a441", 0.28, 0.85)
    yc = y1 - 1.6
    k.box((-0.4, yc, z0 + 0.52), (3.6, 0.6, 1.04), wood)                                       # counter
    k.box((-0.4, yc - 0.05, z0 + 1.07), (3.8, 0.75, 0.06), dark)
    k.tube((-2.2, yc - 0.42, z0 + 0.22), (1.4, yc - 0.42, z0 + 0.22), 0.025, brass, seg=6)     # foot rail
    for i in range(3):                                                                         # taps
        x = -1.0 + i * 0.4
        k.tube((x, yc + 0.1, z0 + 1.1), (x, yc + 0.1, z0 + 1.42), 0.03, brass, seg=6)
        k.box((x, yc - 0.0, z0 + 1.4), (0.04, 0.2, 0.04), brass)
    for x in (-1.9, -1.0, -0.1, 0.8):                                                          # stools
        stool(k, x, yc - 0.75, z0, M("#7a2a22", 0.6), dark, ht=0.78)
    for r_ in range(3):                                                                        # back bar + bottles
        zs = z0 + 1.2 + r_ * 0.45
        k.box((-0.4, y1 - 0.15, zs), (3.6, 0.28, 0.03), wood)
        for i in range(12):
            x = -2.0 + i * 0.29 + rnd.uniform(-0.04, 0.04)
            c = rnd.choice(["#2f6a3a", "#7a3a22", "#c9a24a", "#e8e2d4", "#3a4a7a"])
            hh = rnd.uniform(0.22, 0.32)
            k.tube((x, y1 - 0.15, zs + 0.015), (x, y1 - 0.15, zs + 0.015 + hh), 0.035, M(c, 0.15, 0.1), seg=6)
            k.tube((x, y1 - 0.15, zs + 0.015 + hh), (x, y1 - 0.15, zs + 0.09 + hh), 0.012, M(c, 0.15, 0.1), seg=5)
    k.box((-0.4, y1 - 0.03, z0 + 2.7), (2.4, 0.03, 0.5), M("#16161c", 0.5))                    # mirror strip
    for x, y in ((-1.4, y0 + 1.3), (1.4, y0 + 1.4), (-2.6, 0.2)):     # tables + chairs, clear of the casements' swing
        k.tube((x, y, z0), (x, y, z0 + 0.72), 0.04, dark, seg=8)
        k.tube((x, y, z0 + 0.72), (x, y, z0 + 0.76), 0.36, wood, seg=14)
        k.tube((x, y, z0 + 0.005), (x, y, z0 + 0.03), 0.25, dark, seg=10)
        for sx in (-1, 1):
            chair(k, x + sx * 0.62, y, z0, (sx, 0), M("#5a2a1a", 0.6), dark)
    for x in (-1.6, -0.4, 0.8):
        lamp(k, x, yc, z1, lit, drop=0.9, shade_c="#a23a2e")


def shop(v):
    """street shops (reel v07): supermarket box with cladding seams, sign band with lettering + logo, recessed
    aluminium shop front with sliding doors, canopy, rooftop AC units, loading shutter; market = white brick, striped
    awnings, fruit stall; bar = dark brick, lit cafe-curtain windows, neon, lanterns, blade sign, chalk board. Front -Y."""
    style = v.get("style", "super")
    W, D, H = v.get("w", 14.0), 9.0, (5.5 if style == "super" else 5.0)
    rnd = seed(v)
    k = K()
    kq = KQ()
    wc = v.get("wall", "#f1f0ec")
    lit = v.get("lit")
    wallm = M(wc, 0.55)
    mortar = M(mix(wc, "#8f8a82" if style != "bar" else "#55525c", 0.55), 0.9)
    seam = M(shade(wc, 0.74), 0.4)
    joint = M(shade(wc, 0.84), 0.45)
    band = M(v["band"], 0.36)
    alu = M("#3b4148", 0.3, 0.75)
    gm = glass_mats(lit)
    glass = gm["glass"]
    base = M("#55524e", 0.85)
    coping = M("#c9cbcd", 0.3, 0.7)
    tar, seam = M("#2f2d2b", 0.92), M("#3b3835", 0.86)      # bitumen membrane roof (the reels' shops: dark flat roofs)
    unit = M("#c7c9c6", 0.4, 0.4)
    dark = M("#26292d", 0.6)
    white = M("#fbfbf7", 0.35)
    wood = M("#8a5a34", 0.8)
    iron = M("#1e2124", 0.45, 0.6)
    dep = 0.2
    brick = style in ("market", "bar")
    Ff, Fb = Face("y", -D / 2, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    if style == "super":
        GW = round(W * 0.36, 2)
        front = [(0.0, 1.75, GW, 3.3)]
    elif style == "market":
        front = [(-W * 0.24, 1.75, W * 0.32, 2.1), (W * 0.1, 1.7, 1.3, 2.5), (W * 0.33, 1.75, W * 0.2, 2.1)]
    else:
        front = [(-W * 0.3, 1.65, 1.15, 2.4), (W * 0.02, 1.95, 1.8, 1.8), (W * 0.31, 1.95, 1.8, 1.8)]
    side = [(-1.5, 1.6, 3.2, 3.2)] if style == "super" else [(-1.9, 2.0, 1.2, 1.5), (1.9, 2.0, 1.2, 1.5)]
    sides = {1: side, -1: [] if style == "super" else side}
    back = [(W * 0.3, 1.45, 1.0, 2.1)]
    # interior (was a dark core box): the shop floor behind every real opening, furnished per style
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    fz0 = 0.02 if style == "super" else 0.4
    if style == "super":
        room_shell(k, ix0, ix1, iy0, iy1, fz0, H - 0.3, {"front": front, "back": back, "right": side},
                   M("#f1f0ec", 0.6), M("#d9d6d0", 0.4), M("#f4f3ef", 0.8), rnd,
                   boards=[M("#d9d6d0", 0.35), M("#c9c6c0", 0.38), M("#e4e1dc", 0.35)], plank=0.9)
    else:
        room_shell(k, ix0, ix1, iy0, iy1, fz0, H - 0.3, {"front": front, "back": back, "right": side, "left": side},
                   M("#efe6d6", 0.85) if style == "market" else M("#5a3a3a", 0.8), M("#a87a4c", 0.7), M("#f4efe6", 0.9) if style == "market" else M("#2a2228", 0.85),
                   rnd, boards=[M("#a87a4c", 0.66), M("#9a6c40", 0.7), M("#b58855", 0.64)] if style == "market" else
                   [M("#5a3a24", 0.6), M("#4a2e1c", 0.62), M("#6a442a", 0.58)])
    if style == "bar":
        furnish_bar(k, ix0, ix1, iy0, iy1, fz0, H - 0.3, rnd, lit=bool(lit))
    else:
        furnish_shop(k, ix0, ix1, iy0, iy1, fz0, H - 0.3, rnd, style, lit=bool(lit))
    if style == "market":                                       # painted white brick: tight tones
        tones = [M(wc, 0.72), M(shade(wc, 0.96), 0.74), M(mix(wc, "#e3d8c4", 0.35), 0.72)]
    else:                                                       # dark engineering brick with a little purple/blue spread
        tones = [M(wc, 0.76), M(shade(wc, 0.86), 0.78), M(mix(wc, "#5a4a62", 0.3), 0.76), M(shade(wc, 1.15), 0.76)]
    for F, (u0, u1), holes, su in ((Ff, (-W / 2, W / 2), front, None), (Fb, (-W / 2, W / 2), back, None),
                                   (Fx[0], (-D / 2, D / 2), sides[1], (-D / 2 + dep, D / 2 - dep)), (Fx[1], (-D / 2, D / 2), sides[-1], (-D / 2 + dep, D / 2 - dep))):
        wall(k, F, u0, u1, 0.0, H, holes, mortar if brick else wallm, dep, slab_u=su)
        if brick:
            brickwork(kq, F, u0, u1, 0.4, H - 0.05, holes, tones, rnd)
    if not brick:                                               # cladding: vertical seams + horizontal panel joints
        for F, (u0, u1), holes in ((Ff, (-W / 2, W / 2), front), (Fb, (-W / 2, W / 2), back), (Fx[0], (-D / 2, D / 2), side), (Fx[1], (-D / 2, D / 2), [])):
            seams(k, F, u0, u1, 0.4, H - 0.05, 2.5, holes, seam, n1=0.025, wdt=0.07)
            hjoints(k, F, u0, u1, 0.4, H - 0.3, 0.62, holes, joint)
    # base, parapet coping, flat roof, rooftop units, downpipes
    for F, (u0, u1), holes in ((Ff, (-W / 2, W / 2), front), (Fb, (-W / 2, W / 2), back), (Fx[0], (-D / 2, D / 2), side), (Fx[1], (-D / 2, D / 2), [])):
        for a, b in _subtract(u0 - 0.06, u1 + 0.06, [(h[0] - h[2] / 2, h[0] + h[2] / 2) for h in holes if h[1] - h[3] / 2 < 0.4]):
            F.box(k, (a + b) / 2, 0.2, b - a, 0.4, -0.02, 0.06, base, ch=0.02)
        F.box(k, (u0 + u1) / 2, H + 0.12, u1 - u0 + 0.16, 0.24, -0.25, 0.08, coping, ch=0.025)
    # flat roof: bitumen membrane on the deck, lapped seams every metre, upstands turned up the parapet, two repair
    # patches and a drain (own random stream: the facade's random draws stay as they were)
    k.box((0, 0, H - 0.25), (W - 0.4, D - 0.4, 0.1), tar)
    for i in range(1, int(W - 0.4)):
        k.box((-(W - 0.4) / 2 + i, 0, H - 0.195), (0.07, D - 0.5, 0.012), seam)
    for sx in (-1, 1):
        k.box((sx * (W / 2 - 0.23), 0, H - 0.08), (0.05, D - 0.4, 0.26), tar)
    for sy in (-1, 1):
        k.box((0, sy * (D / 2 - 0.23), H - 0.08), (W - 0.4, 0.05, 0.26), tar)
    rr = random.Random(int(W * 10) + len(style))
    for _ in range(2):
        k.box((rr.uniform(-W / 3, W / 3), rr.uniform(-D / 3, D / 3), H - 0.196), (rr.uniform(0.6, 1.1), rr.uniform(0.5, 0.9), 0.01),
              M(rr.choice(["#242220", "#3d3a36"]), 0.9))
    k.tube((-W / 2 + 0.6, D / 2 - 0.6, H - 0.199), (-W / 2 + 0.6, D / 2 - 0.6, H - 0.185), 0.12, M("#1c1d1f", 0.5, 0.6), seg=12)
    units = [(-W * 0.25, 1.5), (W * 0.1, 2.2), (W * 0.32, 0.4)][: 3 if style == "super" else (2 if style == "market" else 1)]
    sk = 0.17 if style == "super" else 0.0                      # tall box: plant sits below the parapet line
    for x, y in units:
        roof_unit(k, (x, y, H - 0.2 - sk), unit, dark)
    for x, y in ((-W * 0.35, -1.0), (W * 0.38, 2.5)):
        k.tube((x, y, H - 0.2), (x, y, H + 0.25 - sk), 0.1, coping, seg=10)
        k.cone((x, y, H + 0.32 - sk), 0.17, 0.05, 0.14, coping, seg=10)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 + 0.09), sy * (D / 2 - 0.35)
            k.tube((x, y, H - 0.05), (x, y, 0.18), 0.065, coping, seg=8)
            k.tube((x, y, 0.18), (x, y - sy * 0.15, 0.05), 0.065, coping, seg=8)
    # ---- shop front ----
    if style == "super":
        u, zc, w, h = front[0]
        z0, z1 = zc - h / 2, zc + h / 2
        rd = 1.05                                                   # recessed glazed entrance (reel v07 'and anyone')
        lining = M(shade(wc, 0.9), 0.5)
        for sg in (-1, 1):                                          # recess cheeks + ceiling with downlights
            Ff.box(k, u + sg * (w / 2 - 0.03), zc, 0.06, h, -rd, -dep, lining)
        Ff.box(k, u, z1 - 0.03, w, 0.06, -rd, -dep, lining)
        dl = M("#fff6dc", 0.3, emit="#ffe9b0", strength=3.0 if lit else 1.6)
        for i in range(3):
            k.cone(Ff.p(u - w / 3 + i * w / 3, -rd * 0.55, z1 - 0.065), 0.12, 0.12, 0.012, dl, seg=12)
        Ff.box(k, u, 0.01, w, 0.02, -rd, -dep, M("#9a968e", 0.85))                          # recess floor
        Ff.box(k, u, 0.03, w * 0.5, 0.02, -rd + 0.02, -0.25, dark)                          # entrance mat
        # the glazing shows the real store behind it (no pane card: glare streaks only)
        npan = 4
        gz = z0 + 2.45                                                                       # transom rail
        pw_ = (w - 0.12) / npan
        for i in range(npan + 1):                                                            # mullions (the centre one
            x = u - w / 2 + 0.06 + pw_ * i                                                   # only above the doors)
            if i == npan // 2:
                Ff.box(k, x, (gz + z1) / 2, 0.11, z1 - gz, -rd - 0.06, -rd + 0.06, alu)
            else:
                Ff.box(k, x, zc, 0.11, h, -rd - 0.06, -rd + 0.06, alu)
        for z in (z0 + 0.06, z1 - 0.07, gz):
            Ff.box(k, u, z, w - 0.1, 0.12, -rd - 0.06, -rd + 0.06, alu)
        for i in range(npan):
            x = u - w / 2 + 0.06 + pw_ * (i + 0.5)
            if not lit:
                glare(k, Ff, x, (gz + z1) / 2, pw_ - 0.12, z1 - gz - 0.15, -rd + 0.005, gm["sheen"], thin=False)
                if i in (0, npan - 1):
                    glare(k, Ff, x, (z0 + gz) / 2, pw_ - 0.12, gz - z0 - 0.15, -rd + 0.005, gm["sheen"])
        # two sliding glass leaves (slide parts, group door) just inside the glazing line: pose {door: 1} slides each
        # one sideways behind its fixed pane
        for sg in (-1, 1):
            xc = u + sg * pw_ / 2
            with lib.part(f"door_{'lr'[sg > 0]}", kind="slide", axis=(sg, 0, 0), lo=0, hi=pw_ - 0.1):
                for e in (-1, 1):
                    Ff.box(k, xc + e * (pw_ / 2 - 0.04), (z0 + 0.12 + gz - 0.06) / 2, 0.07, gz - z0 - 0.18, -rd - 0.13, -rd - 0.07, alu)
                for z in (z0 + 0.16, gz - 0.1):
                    Ff.box(k, xc, z, pw_ - 0.02, 0.08, -rd - 0.13, -rd - 0.07, alu)
                if not lit:
                    glare(k, Ff, xc, (z0 + gz) / 2, pw_ - 0.14, gz - z0 - 0.3, -rd - 0.1, gm["sheen"])
                k.tube(Ff.p(u + sg * 0.2, -rd - 0.05, z0 + 0.75), Ff.p(u + sg * 0.2, -rd - 0.05, z0 + 1.55), 0.022, coping, seg=6)
        pil = M("#f4f3ef", 0.42)                                                             # portal frame + canopy slab
        for sg in (-1, 1):
            Ff.box(k, u + sg * (w / 2 + 0.22), z1 / 2 + 0.05, 0.44, z1 + 0.1, -0.02, 0.28, pil, ch=0.03)
        cz = z1 + 0.24
        Ff.box(k, u, cz, w + 1.6, 0.42, -0.02, 0.92, pil, ch=0.05)
        Ff.box(k, u, cz - 0.05, w + 1.64, 0.14, 0.86, 0.96, band, ch=0.02)                     # red edge on the slab
        for i in range(4):
            k.cone(Ff.p(u - w * 0.36 + i * w * 0.24, 0.5, cz - 0.215), 0.1, 0.1, 0.012, dl, seg=12)
        # fruit icon panels on the white cladding (apple, orange | tomato, lemon)
        fr = [("apple", -w / 2 - 2.1), ("orange", -w / 2 - 0.95), ("tomato", w / 2 + 0.95), ("lemon", w / 2 + 2.1)]
        for kind, x in fr:
            fruit_panel(k, Ff, x, 2.55, kind, pil, M("#bfc3c6", 0.4, 0.5), rnd)
        # loading shutter on +X
        u, zc, w, h = side[0]
        steel = [M("#a9b0b7", 0.34, 0.6), M("#8e959c", 0.36, 0.6)]
        # roll-up shutter: a slide part rolling up into the wall above (pose {shutter: 1} opens the loading bay)
        with lib.part("shutter", kind="slide", axis=(0, 0, 1), lo=0, hi=2.35):
            for i in range(int(h / 0.16)):
                Fx[0].box(k, u, zc - h / 2 + 0.08 + i * 0.16, w, 0.13, -dep + 0.02, -dep + 0.06, steel[i % 2], ch=0.01)
            Fx[0].box(k, u, zc - h / 2 + 0.12, w, 0.16, -dep + 0.02, -dep + 0.085, dark, ch=0.015)        # bottom rail + handles
            for s in (-1, 1):
                Fx[0].box(k, u + s * 0.6, zc - h / 2 + 0.35, 0.22, 0.05, -dep + 0.06, -dep + 0.1, dark)
        Fx[0].box(k, u, zc + h / 2 + 0.2, w + 0.3, 0.4, -0.02, 0.25, coping, ch=0.03)              # roll box
        for s in (-1, 1):
            Fx[0].box(k, u + s * (w / 2 + 0.06), zc, 0.12, h, -0.05, 0.08, M("#f2c230", 0.45), ch=0.01)   # yellow guide rails
            for i in range(6):
                Fx[0].box(k, u + s * (w / 2 + 0.06), 0.25 + i * 0.32, 0.13, 0.16, 0.0, 0.085, M("#1d1d1f", 0.6))
        Fx[0].box(k, u, 0.08, w + 0.6, 0.16, -0.02, 0.8, M("#9a968e", 0.85), ch=0.02)
        for i in range(int((w + 0.6) / 0.25)):                                                      # hazard edge
            Fx[0].box(k, u - (w + 0.6) / 2 + 0.125 + i * 0.25, 0.165, 0.25, 0.012, 0.62, 0.79,
                      M("#f2c230", 0.45) if i % 2 == 0 else M("#1d1d1f", 0.6))
        for s in (-1, 1):                                                                           # rubber dock bumpers
            Fx[0].box(k, u + s * (w / 2 - 0.25), 0.55, 0.3, 0.45, 0.0, 0.16, M("#1a1a1a", 0.85), ch=0.03)
            k.tube(Fx[0].p(u + s * (w / 2 + 0.75), 0.6, 0.0), Fx[0].p(u + s * (w / 2 + 0.75), 0.6, 0.95), 0.1,
                   M("#f2c230", 0.45), seg=12)                                                     # bollards
            for zz in (0.35, 0.7):
                k.tube(Fx[0].p(u + s * (w / 2 + 0.75), 0.6, zz), Fx[0].p(u + s * (w / 2 + 0.75), 0.6, zz + 0.1), 0.104,
                       M("#1d1d1f", 0.6), seg=12)
        dl = M("#fff3c8", 0.3, emit="#ffc860", strength=3.0 if lit else 0.8)
        lamp_goose(k, Fx[0], u, zc + h / 2 + 0.55, 0.7, iron, dl)
        Fx[0].box(k, u + w / 2 + 0.6, 2.4, 0.22, 0.5, 0.0, 0.08, dark, ch=0.02)                    # dock signal
        for j, (c1, e1) in enumerate((("#ff4a3a", "#ff3020"), ("#3ad06a", "#30ff70"))):
            k.cone(Fx[0].p(u + w / 2 + 0.6, 0.1, 2.52 - j * 0.24), 0.07, 0.07, 0.03, M(c1, 0.3, emit=e1, strength=2.5),
                   seg=12, rot=R90Y)
        # clerestory windows high on the blank -X side + aluminium corner trims
        for i in range(4):
            yy = -D / 2 + 1.4 + i * (D - 2.8) / 3
            Fx[1].box(k, yy, 3.45, 1.3, 0.6, 0.0, 0.035, glass)
            for s in (-1, 1):
                Fx[1].box(k, yy + s * 0.68, 3.45, 0.08, 0.7, 0.0, 0.06, alu)
                Fx[1].box(k, yy, 3.45 + s * 0.33, 1.44, 0.07, 0.0, 0.06, alu)
            Fx[1].box(k, yy, 3.45, 0.05, 0.6, 0.0, 0.05, alu)
        for sx in (-1, 1):
            for sy in (-1, 1):
                k.box((sx * (W / 2 + 0.03), sy * (D / 2 + 0.03), (0.4 + H) / 2), (0.16, 0.16, H - 0.4), alu, ch=0.02)
    elif style == "market":
        aw1, aw2 = band, white
        for hi, (u, zc, w, h) in enumerate(front):
            if abs(u - W * 0.1) < 0.01:
                with lib.part("door", kind="hinge", pivot=Ff.p(u - (w - 0.16) / 2, -dep + 0.03, zc - 0.25), axis=leaf_axis(Ff), lo=0, hi=95):
                    Ff.box(k, u, zc - 0.25, w - 0.16, h - 0.5, -dep + 0.03, -dep + 0.07, M(v["band"], 0.38), ch=0.01)
                    Ff.box(k, u, zc - 0.1, w - 0.4, 1.0, -dep + 0.07, -dep + 0.09, glass)
                    k.uvs(Ff.p(u + 0.45, -dep + 0.12, zc - 0.5), 0.04, coping)
                    k.uvs(Ff.p(u + 0.45, -dep - 0.01, zc - 0.5), 0.04, coping)
                Ff.box(k, u, zc + h / 2 - 0.25, w - 0.16, 0.4, -dep + 0.005, -dep + 0.025, glass)
                for s in (-1, 1):
                    Ff.box(k, u + s * (w / 2 - 0.05), zc, 0.1, h, -0.14, -0.02, white)
                Ff.box(k, u, zc + h / 2 - 0.05, w, 0.1, -0.14, -0.02, white)
                Ff.box(k, u, 0.09, w + 0.5, 0.18, -0.02, 0.45, M("#9a968e", 0.85), ch=0.02)
                continue
            Ff.box(k, u, zc, w, h, -dep + 0.005, -dep + 0.025, glass)
            npan = max(2, round(w / 1.0))
            for i in range(npan + 1):
                Ff.box(k, u - w / 2 + w * i / npan, zc, 0.09, h, -0.14, -0.02, white)
            for z in (zc - h / 2 + 0.05, zc + h / 2 - 0.05, zc + h / 2 - 0.5):
                Ff.box(k, u, z, w, 0.09, -0.14, -0.02, white)
            Ff.box(k, u, zc - h / 2 - 0.06, w + 0.2, 0.12, -0.05, 0.12, white, ch=0.015)
        for u, zc, w, h in front:                               # striped awnings over every opening
            z0, z1, out = zc + h / 2 + 0.45, zc + h / 2 - 0.1, 0.85
            L = math.hypot(out, z0 - z1)
            Ax = Vector((0, -out / L, (z1 - z0) / L))
            Nx = Vector((1, 0, 0)).cross(Ax).normalized()
            n_str = max(3, int((w + 0.3) / 0.3))
            sw = (w + 0.3) / n_str
            for i in range(n_str):
                x = u - (w + 0.3) / 2 + sw * (i + 0.5)
                k.basis_box(Vector(Ff.p(x, out / 2 + 0.03, (z0 + z1) / 2)), Vector((1, 0, 0)), Ax, Nx, (sw, L, 0.03), aw1 if i % 2 == 0 else aw2)
                k.sector(Ff.p(x, out + 0.04, z1 + 0.01), 0.001, sw / 2, math.pi, 2 * math.pi, 0.02, aw2 if i % 2 == 0 else aw1, seg=8)
            for s in (-1, 1):
                k.tube(Ff.p(u + s * (w + 0.3) / 2, 0.0, z1 - 0.35), Ff.p(u + s * (w + 0.3) / 2, out, z1), 0.016, iron, seg=6)
        fruit_stall(k, Ff, front[0][0], 0.58, rnd, wood, [M("#c8312a", 0.45), M("#ef8a1e", 0.5), M("#7cb342", 0.5)])
        for i in range(3):                                      # flower buckets by the door
            x = W * 0.1 + 0.95 + i * 0.32
            k.tube(Ff.p(x, 0.35, 0.0), Ff.p(x, 0.35, 0.32), 0.13, M("#5a6a74", 0.35, 0.6), seg=12, r2=0.15)
            for j in range(6):
                k.ico(Ff.p(x + rnd.uniform(-0.1, 0.1), 0.35 + rnd.uniform(-0.1, 0.1), 0.45 + rnd.uniform(0, 0.12)), 0.06,
                      M(("#e94b6a", "#f6d55c", "#f0f0f0")[i], 0.6), sub=1)
    else:  # bar
        u, zc, w, h = front[0]
        with lib.part("door", kind="hinge", pivot=Ff.p(u - (w - 0.16) / 2, -dep + 0.03, zc - 0.2), axis=leaf_axis(Ff), lo=0, hi=95):
            Ff.box(k, u, zc - 0.2, w - 0.16, h - 0.4, -dep + 0.03, -dep + 0.07, wood, ch=0.01)
            Ff.box(k, u, zc + 0.25, w - 0.5, 0.8, -dep + 0.07, -dep + 0.09, glass)
            k.uvs(Ff.p(u + 0.4, -dep + 0.12, zc - 0.4), 0.045, M("#d9a441", 0.28, 0.85))
            k.uvs(Ff.p(u + 0.4, -dep - 0.01, zc - 0.4), 0.045, M("#d9a441", 0.28, 0.85))
        Ff.box(k, u, zc + h / 2 - 0.2, w - 0.16, 0.36, -dep + 0.005, -dep + 0.025, glass)
        for s in (-1, 1):
            Ff.box(k, u + s * (w / 2 - 0.05), zc, 0.1, h, -0.14, -0.02, wood)
        Ff.box(k, u, zc + h / 2 - 0.05, w, 0.1, -0.14, -0.02, wood)
        Ff.box(k, u, 0.09, w + 0.5, 0.18, -0.02, 0.4, M("#6e6a64", 0.85), ch=0.02)
        cur = M("#a23a2e", 0.9)
        for j, (u, zc, w, h) in enumerate(front[1:]):
            # the glazed sash is a PAIR of casements (glass, cafe curtain on its brass rod, bars) meeting mid-window,
            # hinged on both jambs and swinging into the bar: half-width leaves clear the tables behind them
            lw = (w - 0.08) / 2
            for e, ab in ((-1, "a"), (1, "b")):
                uc = u + e * lw / 2
                with lib.part(f"window_f{j + 1}{ab}", kind="hinge", pivot=Ff.p(u + e * (w / 2 - 0.04), -dep + 0.005, zc),
                              axis=leaf_axis(Ff, edge=e), lo=0, hi=78):
                    Ff.box(k, uc, zc, lw - 0.004, h - 0.08, -dep + 0.005, -dep + 0.025, glass)
                    Ff.box(k, uc, zc - h * 0.22, lw - 0.02, h * 0.5, -dep + 0.035, -dep + 0.055, cur)
                    Ff.box(k, uc, zc + 0.03, lw - 0.004, 0.025, -dep + 0.05, -dep + 0.07, M("#d9a441", 0.28, 0.85))
                    Ff.box(k, u - w / 2 + w * (1.5 + e) / 3, zc, 0.08, h - 0.08, -0.14, -0.02, wood)
                    Ff.box(k, u + e * 0.025, zc, 0.05, h - 0.08, -0.14, -0.02, wood)        # meeting stile
                    Ff.box(k, uc, zc + 0.35, lw - 0.004, 0.08, -0.14, -0.02, wood)
            for i in (0, 3):
                Ff.box(k, u - w / 2 + w * i / 3, zc, 0.08, h, -0.14, -0.02, wood)
            for z in (zc - h / 2 + 0.04, zc + h / 2 - 0.04):
                Ff.box(k, u, z, w, 0.08, -0.14, -0.02, wood)
            Ff.box(k, u, zc - h / 2 - 0.06, w + 0.2, 0.12, -0.05, 0.13, M("#6e6a64", 0.8), ch=0.015)
            z0, z1, out = zc + h / 2 + 0.5, zc + h / 2 + 0.05, 0.8          # dark canvas awning
            L = math.hypot(out, z0 - z1)
            Ax = Vector((0, -out / L, (z1 - z0) / L))
            k.basis_box(Vector(Ff.p(u, out / 2 + 0.03, (z0 + z1) / 2)), Vector((1, 0, 0)), Ax, Vector((1, 0, 0)).cross(Ax).normalized(), (w + 0.3, L, 0.04), band)
            Ff.box(k, u, z1 - 0.1, w + 0.32, 0.22, out, out + 0.03, band)
        lampm = M("#fff3c8", 0.3, emit="#ffc860", strength=4.0)
        for x in (front[0][0] - 0.85, front[0][0] + 0.85):
            k.tube(Ff.p(x, 0.0, 2.75), Ff.p(x, 0.32, 2.75), 0.025, iron, seg=6)
            k.cone(Ff.p(x, 0.32, 2.62), 0.11, 0.08, 0.28, lampm, seg=8)
            k.cone(Ff.p(x, 0.32, 2.82), 0.14, 0.02, 0.12, iron, seg=8)
        bx = front[0][0]                                        # blade sign on a bracket
        k.tube(Ff.p(bx + 0.6, 0.0, 3.6), Ff.p(bx + 0.6, 1.0, 3.6), 0.03, iron, seg=6)
        k.box(Ff.p(bx + 0.6, 0.55, 3.15), (0.06, 0.8, 0.7), band, ch=0.02)
        k.ring(Ff.p(bx + 0.6, 0.55, 3.15), (1, 0, 0), 0.22, 0.27, 0.09, M("#ff5fa2", 0.3, emit="#ff4f9a", strength=5.0), seg=20)
        k.box(Ff.p(bx + 1.2, 0.55, 0.45), (0.6, 0.05, 0.9), dark, ch=0.01, rot=(0.18, 0, 0))     # chalk board
        k.box(Ff.p(bx + 1.2, 0.85, 0.45), (0.6, 0.05, 0.9), dark, ch=0.01, rot=(-0.18, 0, 0))
    extra = []
    lampw = M("#fff3c8", 0.3, emit="#ffc860", strength=4.0 if lit else 1.0)
    if style != "super":                                        # side windows on both sides, corner pilasters, cornice
        mk = style == "market"
        fr = white if mk else wood
        cur = M("#efe6d6", 0.95) if mk else M("#a23a2e", 0.9)
        sill_m = M("#b9b2a6", 0.7)
        pil = band if mk else M("#5d5a63", 0.78)
        louv = M(shade(v["band"], 1.3), 0.4)
        for fi, F in enumerate(Fx):
            for j, (u, zc, w, h) in enumerate(side):
                tag = f"{'rl'[fi]}{j + 1}"
                sash(k, F, u, zc, w, h, {"glass": glass, "frame": fr}, dep, cols=2, curtain=cur, sill=sill_m, lintel=sill_m, key=False,
                     part=f"window_{tag}")
                if mk:                                          # green louvred shutters: hinge parts built folded open
                    for s in (-1, 1):                           # (as built = open); shut (pose 0) each leaf covers half the window
                        L = w / 2 + 0.05                        # leaf = hinge offset + half the window: the pair meets mid-window
                        uc = u + s * (w / 2 + 0.05 + L / 2)
                        with lib.part(f"shutter_{tag}{'lr'[s > 0]}", kind="hinge", pivot=F.p(u + s * (w / 2 + 0.05), 0.095, zc),
                                      axis=leaf_axis(F, edge=s, out=True), lo=-180, hi=0):
                            F.box(k, uc, zc + 0.005, L - 0.01, h, 0.02, 0.07, band, ch=0.012)   # clears the sill shut
                            for i in range(8):
                                F.box(k, uc, zc - h / 2 + 0.16 + i * (h - 0.26) / 7, L - 0.12, 0.045, 0.07, 0.095, louv)
                            for zz in (zc - h / 2 + 0.2, zc + h / 2 - 0.2):
                                F.box(k, u + s * (w / 2 + 0.2), zz, 0.3, 0.04, 0.07, 0.09, iron)
                else:                                           # dark canvas awning with a valance
                    z0, z1, out = zc + h / 2 + 0.4, zc + h / 2 + 0.05, 0.42
                    L = math.hypot(out, z0 - z1)
                    U = Vector(F.p(1, 0, 0)) - Vector(F.p(0, 0, 0))
                    Ax = (Vector(F.p(0, out, z1)) - Vector(F.p(0, 0, z0))).normalized()
                    k.basis_box(Vector(F.p(u, out / 2 + 0.02, (z0 + z1) / 2)), U, Ax, U.cross(Ax).normalized(), (w + 0.3, L, 0.04), band)
                    F.box(k, u, z1 - 0.09, w + 0.32, 0.2, out, out + 0.03, band)
            F.box(k, 0, H - 0.42, D + 0.06, 0.26, -0.02, 0.1, pil, ch=0.02)          # cornice band
            F.box(k, 0, H - 0.58, D + 0.02, 0.06, -0.02, 0.06, pil)
        Fb.box(k, 0, H - 0.42, W + 0.06, 0.26, -0.02, 0.1, pil, ch=0.02)
        Fb.box(k, 0, H - 0.58, W + 0.02, 0.06, -0.02, 0.06, pil)
        for sx in (-1, 1):
            for sy in (-1, 1):
                k.box((sx * (W / 2 + 0.03), sy * (D / 2 + 0.03), (0.4 + H - 0.45) / 2), (0.34, 0.34, H - 0.85), pil, ch=0.025)
                k.box((sx * (W / 2 + 0.03), sy * (D / 2 + 0.03), H - 0.42), (0.42, 0.42, 0.14), pil, ch=0.025)
        if mk:                                                  # painted wall advert + lettering + gooseneck lamps (+X)
            Fs = Fx[0]
            Fs.box(k, 0, 3.72, 2.7, 0.95, 0.0, 0.05, band, ch=0.02)
            for s in (-1, 1):
                Fs.box(k, 0, 3.72 + s * 0.42, 2.7, 0.06, 0.05, 0.07, white)
                Fs.box(k, s * 1.32, 3.72, 0.06, 0.9, 0.05, 0.07, white)
            k.ring(Fs.p(-0.95, 0.07, 3.72), (1, 0, 0), 0.2, 0.3, 0.04, white, seg=24)
            k.cone(Fs.p(-0.95, 0.06, 3.72), 0.2, 0.2, 0.03, M("#c8312a", 0.45), seg=20, rot=R90Y)
            k.cone(Fs.p(-0.95, 0.07, 3.93), 0.03, 0.06, 0.12, M("#4f8a3a", 0.6), seg=6)
            for s in (-1, 1):
                lamp_goose(k, Fs, s * 0.9, 4.42, 0.55, iron, lampw)
            bpy.ops.object.text_add(location=Fs.p(0.35, 0.07, 3.72), rotation=(math.pi / 2, 0, math.pi / 2))
            t2 = bpy.context.object
            t2.data.body, t2.data.size, t2.data.extrude, t2.data.align_x, t2.data.align_y = "FRESH", 0.5, 0.02, "CENTER", "CENTER"
            bpy.ops.object.convert(target="MESH")
            t2.data.materials.append(white)
            extra.append(t2)
        else:                                                   # festoon lights + neon cocktail sign (+X)
            Fs = Fx[0]
            bulb = M("#fff1c4", 0.3, emit="#ffcf70", strength=5.0)
            for sy in (-1, 1):
                k.tube(Fs.p(sy * (D / 2 - 0.25), 0.0, H - 0.7), Fs.p(sy * (D / 2 - 0.25), 0.32, H - 0.7), 0.02, iron, seg=6)
            string_lights(k, Fs.p(-D / 2 + 0.25, 0.32, H - 0.7), Fs.p(D / 2 - 0.25, 0.32, H - 0.7), 3, 0.32, 21, iron, bulb)
            Fs.box(k, 0, 3.55, 1.3, 1.1, 0.0, 0.05, M("#16161c", 0.5), ch=0.03)
            neon_p = M("#ff5fa2", 0.3, emit="#ff4f9a", strength=5.0)
            neon_c = M("#7ff0ff", 0.3, emit="#40e8ff", strength=5.0)
            k.ring(Fs.p(0, 0.09, 3.55), (1, 0, 0), 0.43, 0.48, 0.04, neon_p, seg=28)
            k.prism([(-0.28, 3.72), (0.28, 3.72), (0.02, 3.42), (-0.02, 3.42)], "x", W / 2 + 0.06, W / 2 + 0.09, neon_c)
            k.tube(Fs.p(0, 0.075, 3.43), Fs.p(0, 0.075, 3.22), 0.018, neon_c, seg=6)
            k.tube(Fs.p(-0.12, 0.075, 3.21), Fs.p(0.12, 0.075, 3.21), 0.018, neon_c, seg=6)
            k.uvs(Fs.p(0.1, 0.085, 3.66), 0.05, neon_p, seg=8, rings=5)
    else:                                                       # supermarket: tall red fascia wraps all four faces
        fz, fh, fp = H - 0.78, 1.62, 0.3
        grey = M("#a3aab0", 0.38, 0.35)
        for F, L2, ext in ((Ff, W / 2, fp), (Fb, W / 2, fp), (Fx[0], D / 2, -0.03), (Fx[1], D / 2, -0.03)):
            F.box(k, 0, fz, 2 * (L2 + ext), fh, -0.02, fp, band, ch=0.05)
            F.box(k, 0, fz - fh / 2 - 0.1, 2 * (L2 + ext) - 0.1, 0.18, -0.02, fp - 0.08, grey, ch=0.02)
            for z in (fz + fh / 2 - 0.1, fz - fh / 2 + 0.1):
                F.box(k, 0, z, 2 * (L2 + ext) + 0.02, 0.05, 0.0, fp + 0.02, white)
            F.box(k, 0, H + 0.14, 2 * (L2 + ext) + 0.1, 0.2, -0.25, fp + 0.05, coping, ch=0.025)       # cap flashing
        for F, x in ((Fx[0], -D / 2 + 1.1), (Fb, -W / 2 + 1.1)):
            nv = (1, 0, 0) if F.axis == "x" else (0, 1, 0)
            k.ring(F.p(x, fp + 0.03, fz), nv, 0.36, 0.5, 0.05, white, seg=28)
            k.cone(F.p(x, fp + 0.02, fz), 0.36, 0.36, 0.04, band, seg=28, rot=R90Y if F.axis == "x" else R90X)
            k.cone(F.p(x, fp + 0.04, fz), 0.18, 0.18, 0.04, white, seg=4, rot=R90Y if F.axis == "x" else R90X)
    u, zc, w, h = back[0]
    plank_door(k, Fb, u, zc - h / 2, w - 0.1, h - 0.05, -dep + 0.06, M("#4a5560", 0.45), iron, ring=False, part="door_back")
    Fb.box(k, u, zc + h / 2 + 0.12, w + 0.4, 0.12, -0.02, 0.5, coping, ch=0.02)
    # ---- sign band, lettering, logo ----
    neon = style == "bar"
    sz, sp = (H - 0.78, 0.3) if style == "super" else (H - 0.8, 0.35)
    if not neon:
        if style != "super":
            Ff.box(k, 0, H - 0.8, W + 0.1, 1.3, -0.02, 0.35, band, ch=0.05)
            for z in (H - 0.18, H - 1.42):
                Ff.box(k, 0, z, W + 0.12, 0.06, 0.0, 0.37, white)
        lx = -W / 2 + 1.0
        k.ring(Ff.p(lx, sp + 0.04, sz), (0, -1, 0), 0.32, 0.46, 0.06, white, seg=28)
        k.cone(Ff.p(lx, sp + 0.03, sz), 0.32, 0.32, 0.04, band, seg=28, rot=R90X)
        k.cone(Ff.p(lx, sp + 0.06, sz), 0.16, 0.16, 0.04, white, seg=4, rot=R90X)
    else:
        Ff.box(k, 0, H - 0.75, W * 0.7, 0.9, -0.02, 0.12, M("#16161c", 0.5), ch=0.03)
    em = dict(emit="#ff4f9a", strength=5.0) if neon else dict(emit="#ffffff", strength=1.2 if lit else 0.6)
    bpy.ops.object.text_add(location=Ff.p(0.5 if not neon else 0.0, sp + 0.08 if not neon else 0.17, sz), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v["label"], 0.85 if not neon else 0.7, 0.05, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(M("#ffffff" if not neon else "#ffd0e6", 0.35, **em))
    extra.append(kq.obj("shop_bricks")) if brick else None
    return lib.join([t, k.obj("shop_parts")] + extra, "shop")


def plank_door(k, F, u, zb, w, h, n, m, iron, gap=0.018, ring=True, part=None, hi=95):
    """vertical plank door with ledges, a diagonal brace, strap hinges and a ring pull (n = outer face offset).
    part = name: the leaf is a hinge part on its -u (strap hinge) edge that swings into the building"""
    if part:
        with lib.part(part, kind="hinge", pivot=F.p(u - w / 2, n - 0.05, zb + h / 2), axis=leaf_axis(F), lo=0, hi=hi):
            plank_door(k, F, u, zb, w, h, n, m, iron, gap, ring)
            k.uvs(F.p(u + w / 2 - 0.15, n - 0.07, zb + h * 0.5), 0.035, iron, seg=6, rings=4)      # inside latch knob
        return
    np_ = max(3, round(w / 0.2))
    pw = w / np_
    for i in range(np_):
        F.box(k, u - w / 2 + pw * (i + 0.5), zb + h / 2, pw - gap, h, n - 0.05, n, m, ch=0.008)
    for z in (zb + 0.3, zb + h - 0.3):
        F.box(k, u, z, w - 0.1, 0.14, n, n + 0.04, m, ch=0.01)
    L = math.hypot(w - 0.2, h - 0.75)
    a = math.atan2(h - 0.75, w - 0.2)
    c = F.p(u, n + 0.02, zb + h / 2)
    size = (L, 0.04, 0.12) if F.axis == "y" else (0.04, L, 0.12)
    k.box(c, size, m, rot=(0, -a * F.sign, 0) if F.axis == "y" else (a, 0, 0))
    for z in (zb + 0.3, zb + h - 0.3):
        F.box(k, u - w / 2 + 0.25, z, 0.5, 0.06, n + 0.04, n + 0.06, iron)
        k.uvs(F.p(u - w / 2 + 0.06, n + 0.06, z), 0.035, iron, seg=6, rings=4)
    if ring:
        k.ring(F.p(u + w / 2 - 0.15, n + 0.06, zb + h * 0.5), (0, 1, 0) if F.axis == "y" else (1, 0, 0), 0.05, 0.075, 0.02, iron, seg=12)


def cabin(v):
    """log cabin (reel r4): round logs with end grain, crossed corner joints, chinking, stone footing, stacked log
    gables, plank roof with barge boards, ridge boards and purlin ends, fieldstone chimney, plank door with strap
    hinges, 4-pane window with plank shutters and flower box, lantern, woodpile with chopping block. Front -Y."""
    W, D, n, r, st = 6.0, 5.0, 9, 0.17, 0.32
    rnd = seed(v)
    k = K()
    lc = v.get("log", "#8a5a34")
    logs = [M(lc, 0.8), M(shade(lc, 0.86), 0.84), M(shade(lc, 1.1), 0.8)]
    grain = M(mix(lc, "#e8c99a", 0.55), 0.9)
    chink = M("#cdb994", 0.95)
    rc = v.get("roof", "#4a3326")
    planks = [M(rc, 0.85), M(shade(rc, 1.18), 0.85), M(shade(rc, 0.85), 0.88)]
    batt = M(shade(rc, 0.7), 0.86)
    stones = [M("#8a8680", 0.9), M("#a39e95", 0.88), M("#6f6b66", 0.9)]
    light = M("#c9a878", 0.75)
    iron = M("#1e2124", 0.45, 0.6)
    lit = v.get("lit")
    glass = M(**LIT) if lit else M(**GLASS)
    snow = M("#f4f7fb", 0.6) if v.get("snow") else None
    z0 = 0.35
    H = z0 + (n - 1) * st + st / 2 + r
    door = (-1.2, 0.2, 1.0, 1.91)           # u, bottom, w, h
    win = (1.4, 1.16, 1.0, 0.95)
    swin = (0.35, 1.3, 0.85, 0.8)           # gable-end windows (both sides)
    sops = [(swin[0], swin[1] + swin[3] / 2, swin[2], swin[3])]
    # interior: one room behind the real openings (the logs show inside, so no lining; was a dark core box)
    room_shell(k, -W / 2 + 0.2, W / 2 - 0.2, -D / 2 + 0.2, D / 2 - 0.2, 0.2, H - 0.12, {}, None, M("#9a6c40", 0.7), M(shade(lc, 0.9), 0.85),
               rnd, boards=[M("#9a6c40", 0.7), M("#8a5e36", 0.72), M("#a87a4c", 0.68)], lined=False)
    furnish_home(k, -W / 2 + 0.2, W / 2 - 0.2, -D / 2 + 0.2, D / 2 - 0.2, 0.2, H - 0.12, rnd, lit=bool(v.get("lit")))
    # chinking slabs (fill the grooves between logs), cut around the openings
    Ff = Face("y", -D / 2, -1)
    ops = [(door[0], door[1] + door[3] / 2, door[2], door[3]), (win[0], win[1] + win[3] / 2, win[2], win[3])]
    for F, holes in ((Face("y", -D / 2 - 0.05, -1), ops), (Face("y", D / 2 + 0.05, 1), []), (Face("x", W / 2 + 0.05, 1), sops), (Face("x", -W / 2 - 0.05, -1), sops)):
        L2 = (W if F.axis == "y" else D) / 2
        wall(k, F, -L2, L2, 0.2, H - 0.05, holes, chink, 0.25)
    # footing stones
    for F, L2 in ((Face("y", -D / 2, -1), W / 2), (Face("y", D / 2, 1), W / 2), (Face("x", W / 2, 1), D / 2), (Face("x", -W / 2, -1), D / 2)):
        x = -L2 - 0.3
        while x < L2 + 0.3:
            s = rnd.uniform(0.28, 0.42)
            k.ico(F.p(x + s / 2, 0.0, 0.13), 1.0, rnd.choice(stones), sub=1, scale=(s * 0.55, 0.22, 0.17) if F.axis == "y" else (0.22, s * 0.55, 0.17))
            x += s
    # logs: front/back along X, sides along Y half a log higher -> crossed corners
    def log(p1, p2, rr=r):
        k.tube(p1, p2, rr * rnd.uniform(0.94, 1.06), rnd.choice(logs), seg=14, cap=grain)

    for i in range(n):
        z = z0 + i * st
        for y in (-D / 2, D / 2):
            cuts = []
            if y < 0:
                for u, zb, w, h in (door, win):
                    if zb < z < zb + h:
                        cuts.append((u - w / 2, u + w / 2))
            for a, b in _subtract(-W / 2 - 0.35, W / 2 + 0.35, cuts):
                log((a, y, z), (b, y, z))
        zs_ = z + st / 2
        cuts = [(swin[0] - swin[2] / 2, swin[0] + swin[2] / 2)] if swin[1] < zs_ < swin[1] + swin[3] else []
        for x in (-W / 2, W / 2):
            for a, b in _subtract(-D / 2 - 0.35, D / 2 + 0.35, cuts):
                log((x, a, zs_), (x, b, zs_))
    # roof geometry
    rh, ov, ovx = 1.7, 0.45, 0.4
    zr = H + rh
    th = math.atan2(rh, D / 2)
    hw = lambda z: D / 2 * (zr - z) / rh
    j = 0
    while True:                                                   # stacked gable logs, shortening upward
        z = H + st / 2 + j * st - 0.1
        L2 = hw(z + r * 0.5)
        if L2 < 0.3:
            break
        for x in (-W / 2, W / 2):
            log((x, -L2, z), (x, L2, z))
        j += 1
    for x in (-W / 2, W / 2):                                     # chink behind the gable logs
        k.prism([(-D / 2, H - 0.05), (D / 2, H - 0.05), (0, zr - 0.05)], "x", x - 0.05, x + 0.05, chink)
    for y, zz in ((0.0, zr - 0.22), (-D / 4 - 0.1, zr - rh / 2 - 0.25), (D / 4 + 0.1, zr - rh / 2 - 0.25)):
        k.tube((-W / 2 - ovx - 0.15, y, zz), (W / 2 + ovx + 0.15, y, zz), 0.15, rnd.choice(logs), seg=14, cap=grain)
    ls = (D / 2 + ov) / math.cos(th)
    for sg in (-1, 1):
        S = Vector((0, sg * math.cos(th), -math.sin(th)))
        Nn = Vector((0, sg * math.sin(th), math.cos(th)))
        top = Vector((0, 0, zr))
        k.basis_box(top + S * (ls / 2) - Nn * 0.04, S, Vector((1, 0, 0)), Nn, (ls, W + 2 * ovx, 0.08), planks[2])
        if snow:
            k.basis_box(top + S * (ls / 2 + 0.02) + Nn * 0.16, S, Vector((1, 0, 0)), Nn, (ls + 0.12, W + 2 * ovx + 0.1, 0.24), snow, ch=0.08)
            e = top + S * (ls + 0.04)
            for i in range(16):
                k.ico((-W / 2 - ovx + (W + 2 * ovx) * (i + 0.5) / 16, e.y, e.z + 0.08), 0.17, snow, sub=1, scale=(1.5, 1.0, 0.7))
            icicles(k, (-W / 2 - ovx, e.y, e.z - 0.04), (W / 2 + ovx, e.y, e.z - 0.04), 16, M("#dff1fb", 0.08), rnd)
        else:
            nb = int((W + 2 * ovx) / 0.3)
            pw = (W + 2 * ovx) / nb
            for i in range(nb):
                x = -W / 2 - ovx + pw * (i + 0.5)
                L = ls + rnd.uniform(-0.06, 0.08)
                k.basis_box(top + S * (L / 2) + Nn * (0.035 + rnd.uniform(0, 0.012)) + Vector((x, 0, 0)), S, Vector((1, 0, 0)), Nn,
                            (L, pw - 0.03, 0.06), rnd.choice(planks), ch=0.01)
            for i in range(1, nb):                                # board-and-batten: a batten over every joint
                x = -W / 2 - ovx + pw * i
                k.basis_box(top + S * (ls / 2 + 0.02) + Nn * 0.085 + Vector((x, 0, 0)), S, Vector((1, 0, 0)), Nn,
                            (ls - 0.02, 0.075, 0.045), batt, ch=0.012)
            for i in range(nb):                                   # nail heads on the battens
                x = -W / 2 - ovx + pw * (i + 1)
                if i + 1 < nb:
                    for d in (0.35, ls * 0.5, ls - 0.3):
                        k.cone(tuple(top + S * d + Nn * 0.11 + Vector((x, 0, 0))), 0.016, 0.016, 0.012, iron, seg=6,
                               rot=(math.atan2(-Nn.y, Nn.z), 0, 0))
        for x in (-W / 2 - ovx, W / 2 + ovx):                     # barge boards
            k.basis_box(top + S * (ls / 2) + Nn * 0.02 + Vector((x - math.copysign(0.03, x), 0, 0)), S, Vector((1, 0, 0)), Nn,
                        (ls + 0.05, 0.06, 0.3), planks[1], ch=0.01)
        k.basis_box(top + S * 0.16 + Nn * 0.12, S, Vector((1, 0, 0)), Nn, (0.36, W + 2 * ovx + 0.1, 0.05), snow or planks[1], ch=0.01)
    # fieldstone chimney through the back slope
    cx, cy = W / 2 - 1.0, 1.2
    zs = zr - abs(cy) * math.tan(th)
    ztop = zr + 0.2
    k.box((cx, cy, (zs - 0.4 + ztop) / 2), (0.8, 0.8, ztop - zs + 0.4), M("#77726b", 0.95))
    zc = zs - 0.3
    i = 0
    while zc < ztop - 0.1:
        for f in range(4):
            for s in range(3):
                t = (s - 1) * 0.27 + (0.13 if i % 2 else 0.0)
                if abs(t) > 0.4:
                    continue
                nx, ny = ((0, -1), (1, 0), (0, 1), (-1, 0))[f]
                p = (cx + nx * 0.41 + ny * t, cy + ny * 0.41 - nx * t, zc + 0.11)
                sz = (0.25, 0.1, 0.19) if nx == 0 else (0.1, 0.25, 0.19)
                k.box(p, (sz[0] * rnd.uniform(0.85, 1.05), sz[1], sz[2] * rnd.uniform(0.85, 1.0)), rnd.choice(stones), ch=0.03,
                      rot=(0, 0, rnd.uniform(-0.06, 0.06)))
        zc += 0.22
        i += 1
    k.box((cx, cy, ztop + 0.05), (1.0, 1.0, 0.1), stones[2], ch=0.03)
    k.box((cx, cy, ztop + 0.1), (0.5, 0.5, 0.04), M("#151516", 0.9))
    if snow:
        k.box((cx, cy, ztop + 0.14), (1.0, 1.0, 0.1), snow, ch=0.04)
    # door: frame boards, plank door, stone step
    u, zb, w, h = door
    for s in (-1, 1):
        Ff.box(k, u + s * (w / 2 - 0.06), zb + h / 2, 0.12, h, -0.2, 0.22, light, ch=0.01)
    Ff.box(k, u, zb + h + 0.07, w + 0.3, 0.14, -0.2, 0.24, light, ch=0.01)
    plank_door(k, Ff, u, zb, w - 0.24, h - 0.02, -0.12, M("#5a3a22", 0.75), iron, part="door")
    Ff.box(k, u, 0.1, w + 0.5, 0.2, -0.1, 0.55, stones[1], ch=0.04)
    # windows: frame, 4 panes, plank shutters with Z-ledges, flower box (front + both gable ends)
    shut = M("#5a3a22", 0.78)

    def cwin(F, u, zb, w, h, box=True, tag="f"):
        for s in (-1, 1):
            F.box(k, u + s * (w / 2 - 0.06), zb + h / 2, 0.12, h + 0.12, -0.16, 0.22, light, ch=0.01)
            F.box(k, u, zb + h / 2 + s * (h / 2 - 0.03), w, 0.12, -0.16, 0.22, light, ch=0.01)
        # the 4-pane casement swings into the cabin (pose {window: 1}); hinge on the -u frame board
        with lib.part(f"window_{tag}", kind="hinge", pivot=F.p(u - w / 2 + 0.12, -0.12, zb + h / 2), axis=leaf_axis(F), lo=0, hi=78):
            F.box(k, u, zb + h / 2, w - 0.24, h - 0.12, -0.12, -0.1, glass)
            F.box(k, u, zb + h / 2, 0.05, h - 0.12, -0.11, -0.05, light)
            F.box(k, u, zb + h / 2, w - 0.24, 0.05, -0.11, -0.05, light)
        # plank shutters: hinge parts on the frame edge, built folded open (as built = open); shut (pose 0) the pair
        # meets mid-window: each leaf is the hinge offset + half the window wide
        for s in (-1, 1):
            L = w / 2 + 0.05
            x0, pw = u + s * (w / 2 + 0.05 + L / 2), L / 3
            with lib.part(f"shutter_{tag}{'lr'[s > 0]}", kind="hinge", pivot=F.p(u + s * (w / 2 + 0.05), 0.3, zb + h / 2),
                          axis=leaf_axis(F, edge=s, out=True), lo=-180, hi=0):
                for i in range(3):
                    F.box(k, x0 + (i - 1) * pw, zb + h / 2, pw - 0.01, h + 0.05, 0.22, 0.26, shut, ch=0.006)
                for z in (zb + 0.18, zb + h - 0.18):
                    F.box(k, x0, z, L - 0.04, 0.08, 0.26, 0.28, shut)
                    F.box(k, u + s * (w / 2 + 0.2), z, 0.3, 0.035, 0.28, 0.3, iron)       # strap hinge
        if not box:
            return
        # flower box hung below the sill: its blooms stay under the window bottom, clear of the shut shutters
        F.box(k, u, zb - 0.37, w + 0.25, 0.24, 0.2, 0.48, shut, ch=0.01)
        if snow:
            F.box(k, u, zb - 0.23, w + 0.3, 0.08, 0.18, 0.5, snow, ch=0.03)
        else:
            nf = int(w / 0.11)
            for i in range(nf):
                k.ico(F.p(u - w / 2 + 0.05 + i * (w + 0.1) / nf + rnd.uniform(-0.03, 0.03), 0.34 + rnd.uniform(-0.06, 0.06), zb - 0.2 + rnd.uniform(0, 0.08)),
                      0.08, M(("#d8433a", "#f2c94c", "#e9e4f0")[i % 3], 0.6), sub=1)
                k.ico(F.p(u - w / 2 + 0.1 + i * (w + 0.1) / nf, 0.3, zb - 0.26), 0.07, M("#4f8a3a", 0.7), sub=1)

    cwin(Ff, *win)
    cwin(Face("x", W / 2, 1), *swin, tag="r")
    cwin(Face("x", -W / 2, -1), *swin, box=False, tag="l")
    # lantern by the door
    lamp = M("#fff3c8", 0.3, emit="#ffc860", strength=4.5 if lit else 0.8)
    lx = door[0] + door[2] / 2 + 0.3
    k.tube(Ff.p(lx, 0.15, 2.05), Ff.p(lx, 0.42, 2.05), 0.025, iron, seg=6)
    k.cone(Ff.p(lx, 0.42, 1.9), 0.1, 0.08, 0.26, lamp, seg=8)
    k.cone(Ff.p(lx, 0.42, 2.08), 0.13, 0.02, 0.12, iron, seg=8)
    # woodpile under the eave + chopping block with an axe
    wx0 = -W / 2 + 0.05
    for row in range(5):
        for i in range(7 - (row % 2)):
            x = wx0 + 0.09 + (row % 2) * 0.08 + i * 0.165
            z = 0.1 + row * 0.15
            k.tube(Ff.p(x, 0.22, z), Ff.p(x, 0.68, z), 0.075 * rnd.uniform(0.85, 1.1), rnd.choice(logs), seg=7, cap=grain)
    if snow:
        Ff.box(k, wx0 + 0.55, 0.85, 1.2, 0.12, 0.2, 0.7, snow, ch=0.05)
    bx = W / 2 - 0.45
    k.tube(Ff.p(bx, 0.6, 0.0), Ff.p(bx, 0.6, 0.45), 0.2, logs[1], seg=12, cap=grain)
    k.box(Ff.p(bx + 0.05, 0.6, 0.62), (0.05, 0.05, 0.5), light, rot=(0.0, 0.35, 0.0))
    k.box(Ff.p(bx - 0.02, 0.6, 0.43), (0.16, 0.02, 0.1), iron, rot=(0.0, 0.35, 0.0))
    if snow:
        for x in (-2.0, 0.3, 2.4):
            k.ico(Ff.p(x, 0.3, 0.02), 1.0, snow, sub=2, scale=(0.9, 0.35, 0.22))
    bx, by = W / 2 + 0.52, D / 2 - 0.85                                  # rain barrel with iron hoops
    P = [lib.lathe([(0.0, 0.0), (0.25, 0.0), (0.29, 0.2), (0.31, 0.42), (0.29, 0.64), (0.25, 0.82), (0.0, 0.82)], (bx, by, 0.0),
                   logs[0], seg=20, smooth=True)]
    for zz, rr in ((0.12, 0.275), (0.7, 0.275)):
        k.ring((bx, by, zz), (0, 0, 1), rr - 0.01, rr + 0.02, 0.05, iron, seg=20)
    k.cone((bx, by, 0.83), 0.24, 0.24, 0.02, snow or M("#2a3a44", 0.08, 0.2), seg=18)
    return lib.join(P + [k.obj("cabin_parts")], "cabin")


def siding(k, F, u0, u1, z0, z1, holes, mats, rnd, course=0.2, tilt=0.09, t=0.03, clip=None, gap=0.035):
    """horizontal lap boards: each course tilted so its lower edge stands proud (shadow lines), cut around openings
    and clipped to clip(z) -> half width (gables)"""
    Hs = [(uc - w / 2, uc + w / 2, zc - h / 2, zc + h / 2) for uc, zc, w, h in holes]
    N = Vector(F.p(0, 1, 0)) - Vector(F.p(0, 0, 0))
    Z = Vector((0, 0, 1))
    U = Vector((1, 0, 0)) if F.axis == "y" else Vector((0, 1, 0))
    up = Z * math.cos(tilt) - N * math.sin(tilt)
    nn = N * math.cos(tilt) + Z * math.sin(tilt)
    nc = int((z1 - z0) / course + 1e-6)
    for c in range(nc):
        za = z0 + c * course
        zb = za + course
        lo, hi = u0, u1
        if clip:
            hw = clip(zb)
            lo, hi = max(lo, -hw), min(hi, hw)
            if hi - lo < 0.12:
                continue
        for a, b in _subtract(lo, hi, [(h[0], h[1]) for h in Hs if h[2] < zb - 0.02 and h[3] > za + 0.02]):
            c3 = Vector(F.p((a + b) / 2, t / 2 + course * 0.5 * math.sin(tilt), (za + zb) / 2))
            k.basis_box(c3, U, up, nn, (b - a, course - gap, t), mats[0] if rnd.random() < 0.8 else rnd.choice(mats))


def casing(k, F, u, z, w, h, m, n1=0.07, wd=0.13, crown=True, sill=True):
    """painted trim boards round an opening: jambs, head with a little crown, sill with drip"""
    for s in (-1, 1):
        F.box(k, u + s * (w / 2 + wd / 2), z, wd, h + 2 * wd, -0.02, n1, m, ch=0.01)
    F.box(k, u, z + h / 2 + wd / 2, w + 2 * wd, wd, -0.02, n1, m, ch=0.01)
    if crown:
        F.box(k, u, z + h / 2 + wd + 0.04, w + 2 * wd + 0.16, 0.08, -0.02, n1 + 0.07, m, ch=0.015)
    if sill:
        F.box(k, u, z - h / 2 - 0.05, w + 2 * wd + 0.12, 0.08, -0.05, n1 + 0.08, m, ch=0.015)



# ---------------- interiors (owner rule: every building is real inside; doors are lib.part hinges) ----------------

def room_shell(k, x0, x1, y0, y1, z0, z1, holes, plaster, floor_m, ceil_m, rnd, boards=None, lined=True, plank=0.32, ceiling=True):
    """an interior box behind real wall openings: plaster lining on the four inner faces (cut around the same holes as
    the outer walls: holes = {'front': [...], 'back': [...], 'right': [...], 'left': [...]} in each face's u/z), a plank
    floor (top at z0) and a ceiling (underside at z1). Front = -Y, right = +X."""
    t = 0.02
    faces = {"front": (Face("y", y0, -1), (x0, x1)), "back": (Face("y", y1, 1), (x0, x1)),
             "right": (Face("x", x1, 1), (y0, y1)), "left": (Face("x", x0, -1), (y0, y1))}
    for key, (F, (u0, u1)) in faces.items():
        if not lined:                                           # bare inner walls (log cabin): no lining, no skirting
            break
        # the lining sits just inside the inner wall surface: plane moved inward by t, depth t
        Fi = Face(F.axis, F.plane - F.sign * t, F.sign)
        wall(k, Fi, u0, u1, z0, z1, holes.get(key, []), plaster, t)
        Fi.box(k, (u0 + u1) / 2, z0 + 0.06, u1 - u0, 0.12, -t - 0.02, -t, boards[2] if boards else floor_m, ch=0.005)   # skirting
    n = max(4, int((x1 - x0) / plank))
    tones = boards or [floor_m]
    for i in range(n):                                          # floor boards along Y with hairline gaps
        bx0 = x0 + (x1 - x0) * i / n
        k.box((bx0 + (x1 - x0) / n / 2, (y0 + y1) / 2, z0 - 0.03), ((x1 - x0) / n - 0.008, y1 - y0, 0.06), tones[i % len(tones)])
    if ceiling:
        k.box(((x0 + x1) / 2, (y0 + y1) / 2, z1 + 0.03), (x1 - x0, y1 - y0, 0.06), ceil_m)


def furnish_home(k, x0, x1, y0, y1, z0, z1, rnd, lit=False, door_u=0.0):
    """a lived-in room: rug, table + two chairs, bed with pillow and blanket, cupboard, stove with pipe, shelf with
    jars, framed picture, ceiling lamp (glows when lit). Keeps a clear path from the front door (u = door_u)."""
    wood, dark = M("#8a5a34", 0.6), M("#5a3a22", 0.65)
    W, D = x1 - x0, y1 - y0
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    k.box((cx + W * 0.12, cy + D * 0.05, z0 + 0.008), (W * 0.42, D * 0.38, 0.016), M("#9a2f2a", 0.95))          # rug
    k.box((cx + W * 0.12, cy + D * 0.05, z0 + 0.02), (W * 0.36, D * 0.3, 0.012), M("#c9a24a", 0.95))
    tx, ty, tz = cx + W * 0.12, cy + D * 0.08, z0 + 0.74                                                          # table
    k.box((tx, ty, tz), (1.2, 0.75, 0.05), wood, ch=0.012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((tx + sx * 0.52, ty + sy * 0.3, z0 + 0.36), (0.06, 0.06, 0.72), dark)
    k.tube((tx - 0.2, ty, tz + 0.03), (tx - 0.2, ty, tz + 0.2), 0.05, M("#e9e4da", 0.4), seg=10)                 # jug + cup
    k.tube((tx + 0.25, ty - 0.1, tz + 0.03), (tx + 0.25, ty - 0.1, tz + 0.1), 0.035, M("#3f6fa8", 0.35), seg=10)
    for sx in (-1, 1):                                                                                             # chairs
        cxh = tx + sx * 0.85
        k.box((cxh, ty, z0 + 0.45), (0.42, 0.42, 0.04), wood, ch=0.01)
        for ax in (-1, 1):
            for ay in (-1, 1):
                k.box((cxh + ax * 0.17, ty + ay * 0.17, z0 + 0.22), (0.04, 0.04, 0.45), dark)
        k.box((cxh + sx * 0.19, ty, z0 + 0.72), (0.04, 0.42, 0.5), wood, ch=0.008)
    bx, by = x1 - 0.55, y1 - 1.05                                                                                  # bed (back right)
    k.box((bx, by, z0 + 0.22), (0.95, 1.95, 0.28), wood, ch=0.02)
    k.box((bx, by, z0 + 0.42), (0.88, 1.88, 0.16), M("#f1ede4", 0.85), ch=0.04)
    k.box((bx, by - 0.25, z0 + 0.52), (0.92, 1.3, 0.06), M(rnd.choice(["#3d6a9a", "#7a3c62", "#4e7a3e"]), 0.9), ch=0.025)
    k.box((bx, y1 - 0.25, z0 + 0.56), (0.62, 0.32, 0.14), M("#ffffff", 0.8), ch=0.05)
    k.box((bx, y1 - 0.06, z0 + 0.55), (0.95, 0.06, 0.9), dark, ch=0.015)
    ux, uy = x0 + 0.35, y1 - 0.75                                                                                  # cupboard (back left)
    k.box((ux, uy, z0 + 0.95), (0.6, 1.2, 1.9), wood, ch=0.02)
    for s in (-1, 1):
        k.box((ux + 0.31, uy + s * 0.29, z0 + 1.0), (0.02, 0.54, 1.6), M("#9c6a40", 0.55), ch=0.008)
        k.uvs((ux + 0.33, uy + s * 0.06, z0 + 1.0), 0.025, M("#d9a441", 0.28, 0.85))
    sx_, sy_ = x0 + 0.45, y0 + 1.0                                                                                 # stove + pipe (front left)
    k.box((sx_, sy_, z0 + 0.4), (0.6, 0.55, 0.8), M("#262626", 0.5, 0.6), ch=0.03)
    k.box((sx_, sy_, z0 + 0.82), (0.66, 0.6, 0.04), M("#3a3a3a", 0.35, 0.8))
    k.box((sx_ + 0.31, sy_, z0 + 0.35), (0.02, 0.3, 0.22), M("#ff8a3a", 0.4, emit="#ff7a2a", strength=3.0) if lit else M("#1a1a1a", 0.6))
    k.tube((sx_, sy_, z0 + 0.84), (sx_, sy_, z1), 0.07, M("#262626", 0.45, 0.6), seg=10)
    k.box((cx - W * 0.1, y1 - 0.14, z0 + 1.5), (1.4, 0.24, 0.04), wood)                                         # shelf + jars
    for i in range(5):
        k.tube((cx - W * 0.1 - 0.55 + i * 0.27, y1 - 0.14, z0 + 1.52), (cx - W * 0.1 - 0.55 + i * 0.27, y1 - 0.14, z0 + 1.52 + 0.14 + 0.04 * (i % 2)),
               0.055, M(("#c9a24a", "#6a8f4a", "#b0502e", "#d8d2c4", "#3f6fa8")[i], 0.35), seg=10)
    k.box((cx - W * 0.1, y1 - 0.03, z0 + 2.1), (0.7, 0.03, 0.5), M("#c9a24a", 0.4, 0.6))                        # picture
    k.box((cx - W * 0.1, y1 - 0.05, z0 + 2.1), (0.6, 0.03, 0.4), M(rnd.choice(["#6a9ac0", "#e0b060", "#7aa060"]), 0.7))
    k.tube((cx, cy, z1), (cx, cy, z1 - 0.5), 0.008, M("#222222", 0.5))                                           # ceiling lamp
    k.tube((cx, cy, z1 - 0.45), (cx, cy, z1 - 0.62), 0.16, M("#e8dcc0", 0.5), r2=0.24, seg=16, caps=False)
    k.uvs((cx, cy, z1 - 0.6), 0.07, M("#fff4d8", 0.2, emit="#ffd890", strength=4.0) if lit else M("#f4efe4", 0.3))


# ---- furniture kit for the interiors (plain boxes, few tris; everything sits on the floor z0) ----
def table(k, x, y, z0, lx, ly, ht, top, leg):
    k.box((x, y, z0 + ht - 0.025), (lx, ly, 0.05), top)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((x + sx * (lx / 2 - 0.06), y + sy * (ly / 2 - 0.06), z0 + (ht - 0.05) / 2), (0.05, 0.05, ht - 0.05), leg)


def bench(k, x, y, z0, L, along, m, leg, back=0):
    """seat L long along 'x' or 'y'; back = +1/-1 puts a backrest on that side (perpendicular axis)"""
    ax = along == "x"
    k.box((x, y, z0 + 0.44), (L, 0.38, 0.05) if ax else (0.38, L, 0.05), m)
    for t in (-1, 1):
        o = t * (L / 2 - 0.12)
        k.box((x + o, y, z0 + 0.21) if ax else (x, y + o, z0 + 0.21), (0.06, 0.32, 0.42) if ax else (0.32, 0.06, 0.42), leg)
    if back:
        k.box((x, y + back * 0.18, z0 + 0.72) if ax else (x + back * 0.18, y, z0 + 0.72), (L, 0.04, 0.42) if ax else (0.04, L, 0.42), m)


def chair(k, x, y, z0, back, m, leg):
    """back = (dx, dy) unit pointing to the backrest side"""
    k.box((x, y, z0 + 0.45), (0.42, 0.42, 0.04), m)
    for ax in (-1, 1):
        for ay in (-1, 1):
            k.box((x + ax * 0.17, y + ay * 0.17, z0 + 0.22), (0.04, 0.04, 0.45), leg)
    k.box((x + back[0] * 0.19, y + back[1] * 0.19, z0 + 0.72), (0.04 if back[0] else 0.42, 0.04 if back[1] else 0.42, 0.5), m)


def stool(k, x, y, z0, seat, leg, ht=0.72):
    k.tube((x, y, z0 + ht - 0.04), (x, y, z0 + ht), 0.19, seat, seg=12)
    k.tube((x, y, z0), (x, y, z0 + ht - 0.04), 0.025, leg, seg=6)
    k.tube((x, y, z0 + 0.005), (x, y, z0 + 0.02), 0.17, leg, seg=10)


def lamp(k, x, y, z1, lit, drop=0.5, shade_c="#e8dcc0"):
    """pendant: flex, shade, bulb (the bulb glows in lit variants)"""
    k.tube((x, y, z1), (x, y, z1 - drop), 0.008, M("#222222", 0.5), seg=4)
    k.tube((x, y, z1 - drop + 0.05), (x, y, z1 - drop - 0.12), 0.14, M(shade_c, 0.5), r2=0.22, seg=12, caps=False)
    k.uvs((x, y, z1 - drop - 0.1), 0.065, M("#fff4d8", 0.2, emit="#ffd890", strength=4.0) if lit else M("#f4efe4", 0.3))


def shelf_unit(k, x, y, z0, L, along, face, ht, n, wood, rnd, goods=None, dep=0.36):
    """open shelving against a wall: back board, n shelves of coloured goods; face = +1/-1 the side it opens toward"""
    ax = along == "x"
    gm = [M(c, 0.55) for c in (goods or GOODS)]
    P = lambda a, d, z: (x + a, y + face * d, z) if ax else (x + face * d, y + a, z)   # noqa: E731
    S = lambda a, d, z: (a, d, z) if ax else (d, a, z)                                     # noqa: E731
    k.box(P(0, -dep / 2 + 0.01, z0 + ht / 2), S(L, 0.02, ht), wood)
    for t in (-1, 1):
        k.box(P(t * (L / 2 - 0.015), 0, z0 + ht / 2), S(0.03, dep, ht), wood)
    for i in range(n):
        zs = z0 + 0.12 + i * (ht - 0.2) / max(1, n - 1)
        k.box(P(0, 0, zs), S(L - 0.04, dep, 0.03), wood)
        if i == n - 1 and n > 1:
            break
        a = -L / 2 + 0.06
        while a < L / 2 - 0.12:
            bw, bh = rnd.uniform(0.1, 0.2), rnd.uniform(0.12, 0.24)
            k.box(P(a + bw / 2, 0.02, zs + 0.015 + bh / 2), S(bw * 0.9, dep * 0.7, bh), rnd.choice(gm))
            a += bw + 0.02


def bunk(k, x, y, z0, along, frame, mat_, blanket, top=1.22):
    """two-tier bunk 0.9 x 1.95 (length along 'x' or 'y'); top = upper tier height (posts end 0.48 above it).
    Under a window that swings in, keep top + 0.48 below the sill so the casement clears the bunk."""
    ax = along == "x"
    L, Wd = 1.95, 0.9
    ph = top + 0.48 if top >= 1.2 else top + 0.2
    for t in (-1, 1):
        for q in (-1, 1):
            k.box((x + t * (L / 2 - 0.03), y + q * (Wd / 2 - 0.03), z0 + ph / 2) if ax else (x + q * (Wd / 2 - 0.03), y + t * (L / 2 - 0.03), z0 + ph / 2),
                  (0.06, 0.06, ph), frame)
    for zz in (0.26 if top < 1.2 else 0.32, top):
        k.box((x, y, z0 + zz), (L, Wd, 0.08) if ax else (Wd, L, 0.08), frame)
        k.box((x, y, z0 + zz + 0.09), (L - 0.06, Wd - 0.06, 0.1) if ax else (Wd - 0.06, L - 0.06, 0.1), mat_)
        k.box((x + 0.15 if ax else x, y if ax else y + 0.15, z0 + zz + 0.15), (L * 0.68, Wd - 0.04, 0.05) if ax else (Wd - 0.04, L * 0.68, 0.05), blanket)


def locker(k, x, y, z0, face, along, m, dark):
    """steel locker 0.5 wide, 1.8 tall, its door on the 'face' side (+1/-1 across the 'along' wall)"""
    ax = along == "x"
    k.box((x, y, z0 + 0.9), (0.5, 0.45, 1.8) if ax else (0.45, 0.5, 1.8), m)
    d = face * 0.23
    k.box((x, y + d, z0 + 0.95) if ax else (x + d, y, z0 + 0.95), (0.42, 0.01, 1.6) if ax else (0.01, 0.42, 1.6), dark)
    for zz in (1.55, 1.6, 1.65):
        k.box((x, y + d * 1.03, z0 + zz) if ax else (x + d * 1.03, y, z0 + zz), (0.3, 0.012, 0.015) if ax else (0.012, 0.3, 0.015), m)


def stove(k, x, y, z0, z1, lit):
    k.box((x, y, z0 + 0.35), (0.5, 0.5, 0.7), M("#262626", 0.5, 0.6))
    k.box((x, y, z0 + 0.72), (0.56, 0.56, 0.04), M("#3a3a3a", 0.35, 0.8))
    k.box((x, y - 0.255, z0 + 0.3), (0.26, 0.02, 0.2), M("#ff8a3a", 0.4, emit="#ff7a2a", strength=3.0) if lit else M("#1a1a1a", 0.6))
    k.tube((x, y, z0 + 0.74), (x, y, z1), 0.07, M("#262626", 0.45, 0.6), seg=8)


def furnish_barracks(k, x0, x1, y0, y1, z0, z1, rnd, lit=False, stoves=()):
    """camp hut: two-tier bunks along both long walls, steel lockers by the door end, table + two benches, stoves
    under the roof pipes, a shelf of kit, bare bulbs"""
    frame, mat_, wood, leg = M("#5a4630", 0.8), M("#c9c1ac", 0.95), M("#8a6a44", 0.75), M("#4a3826", 0.8)
    blank = M(rnd.choice(["#4a5340", "#5a5446", "#3f4a55"]), 0.95)
    # the bunks stand head-on under the casements (sill 1.25 m up, leaves swing 0.9 m in): low two-tier bunks whose
    # posts end at 1.2 m, below the sill, so a window opened into the hut clears them
    for x in (x0 + 0.75, x0 + 3.35, -1.8 * (x1 - x0) / 11.76, 1.8 * (x1 - x0) / 11.76, x1 - 1.5):
        bunk(k, x, y1 - 1.0, z0, "y", frame, mat_, blank, top=1.0)
    for x in (x0 + 0.75, x0 + 3.35):
        bunk(k, x, y0 + 1.0, z0, "y", frame, mat_, blank, top=1.0)
    for i in range(4):
        locker(k, x1 - 0.25, y0 + 1.35 + i * 0.52, z0, -1, "y", M("#5c6650", 0.45, 0.5), M("#4a5240", 0.5, 0.5))
    table(k, 1.0, y0 + 1.25, z0, 2.0, 0.7, 0.76, wood, leg)
    for s in (-1, 1):
        bench(k, 1.0, y0 + 1.25 + s * 0.6, z0, 1.9, "x", wood, leg)
    k.tube((0.6, y0 + 1.2, z0 + 0.76), (0.6, y0 + 1.2, z0 + 0.88), 0.045, M("#7a7f84", 0.4, 0.7), seg=8)      # mess tins
    k.box((1.4, y0 + 1.3, z0 + 0.79), (0.3, 0.2, 0.06), M("#e9e4d6", 0.8))
    for x, y in stoves:
        stove(k, x, y, z0, z1, lit)
    cy = (y0 + y1) / 2                                          # kit shelf on the solid end wall, beside its window
    k.box((x0 + 0.14, cy - 1.3, z0 + 1.75), (0.26, 1.2, 0.03), wood)
    for i in range(4):
        k.box((x0 + 0.14, cy - 1.75 + i * 0.3, z0 + 1.86), (0.2, 0.22, 0.18), M(("#5a5446", "#4a5340", "#7a6a4a")[i % 3], 0.9))
    for x in (-3.0, 0.0, 3.0):
        lamp(k, x, (y0 + y1) / 2, z1, lit, drop=0.35, shade_c="#3a3d3f")


def furnish_bedroom(k, x0, x1, y0, y1, z0, z1, rnd, lit=False):
    """an upper-storey bedroom: rug, bed with pillow + blanket against the back wall, wardrobe, chair, pendant lamp"""
    wood, dark = M("#8a5a34", 0.6), M("#5a3a22", 0.65)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    k.box((cx, cy - 0.3, z0 + 0.008), ((x1 - x0) * 0.5, (y1 - y0) * 0.35, 0.016), M(rnd.choice(["#7a3c62", "#3d6a9a", "#9a2f2a"]), 0.95))
    bx, by = x1 - 0.6, y1 - 1.05
    k.box((bx, by, z0 + 0.22), (0.95, 1.95, 0.28), wood)
    k.box((bx, by, z0 + 0.42), (0.88, 1.88, 0.16), M("#f1ede4", 0.85))
    k.box((bx, by - 0.25, z0 + 0.52), (0.92, 1.3, 0.06), M(rnd.choice(["#3d6a9a", "#7a3c62", "#4e7a3e", "#c9a24a"]), 0.9))
    k.box((bx, y1 - 0.25, z0 + 0.56), (0.62, 0.32, 0.14), M("#ffffff", 0.8))
    k.box((bx, y1 - 0.06, z0 + 0.55), (0.95, 0.06, 0.9), dark)
    k.box((x0 + 0.33, y1 - 0.75, z0 + 0.95), (0.6, 1.1, 1.9), wood)                                  # wardrobe
    k.box((x0 + 0.64, y1 - 0.75, z0 + 0.95), (0.02, 1.0, 1.7), M("#9c6a40", 0.55))
    chair(k, x0 + 0.5, cy - 0.6, z0, (-1, 0), wood, dark)
    lamp(k, cx, cy, z1, lit)


def furnish_shop_small(k, x0, x1, y0, y1, z0, z1, rnd, lit=False, goods=None):
    """a narrow ground-floor shop: shelving with goods on the back wall, a counter with a till along one side,
    crates of produce, pendant lamp"""
    wood, dark = M("#8a6a44", 0.72), M("#3a2c22", 0.7)
    shelf_unit(k, (x0 + x1) / 2, y1 - 0.22, z0, x1 - x0 - 0.3, "x", -1, 2.1, 4, wood, rnd, goods=goods)
    k.box((x0 + 0.42, 0.0, z0 + 0.48), (0.6, 2.0, 0.96), wood)                                      # counter
    k.box((x0 + 0.42, 0.0, z0 + 0.98), (0.68, 2.08, 0.04), dark)
    k.box((x0 + 0.42, -0.5, z0 + 1.1), (0.32, 0.36, 0.2), M("#3a3d40", 0.4, 0.3))                   # till
    k.box((x0 + 0.42, 0.5, z0 + 1.03), (0.3, 0.3, 0.06), M("#c9cbcd", 0.35, 0.5))                   # scale pan
    for i in range(3):                                                                              # produce crates
        x, y = x1 - 0.45, -0.6 + i * 0.6
        k.box((x, y, z0 + 0.2), (0.6, 0.5, 0.4), M("#b08850", 0.85))
        for j in range(4):
            k.ico((x - 0.14 + (j % 2) * 0.28, y - 0.1 + (j // 2) * 0.2, z0 + 0.45), 0.09,
                  M(("#f2c94c", "#ef8a1e", "#c8312a")[i], 0.5), sub=1)
    lamp(k, (x0 + x1) / 2, 0.0, z1, lit)


def wood_house(v):
    """Scandinavian wooden house: lap siding, white corner boards, cased 6-pane windows with curtains, panelled door
    under a little gabled porch roof with brackets and steps, stone foundation, gables with attic windows and white
    barge boards, tile roof with gutters, downpipes and chimney. Front -Y."""
    W, D, H = 7.0, 5.3, 3.6
    rnd = seed(v)
    k = K()
    wc = v["wall"]
    boards = [M(wc, 0.62), M(shade(wc, 0.92), 0.65), M(shade(wc, 1.06), 0.6)]
    trim = M("#f4f2ec", 0.42)
    lit = v.get("lit")
    mt = {"glass": M(**LIT) if lit else M(**GLASS), "frame": trim}
    curtain = M("#efe6d6", 0.95)
    rc = v.get("roof", "#2e2a2a")
    tiles = [M(rc, 0.48), M(shade(rc, 1.14), 0.5), M(shade(rc, 0.86), 0.5)]
    under = M(shade(rc, 0.7), 0.9)
    stone = [M("#8f8b84", 0.88), M("#a7a299", 0.88), M("#77736d", 0.9)]
    zinc = M("#8d959c", 0.32, 0.8)
    door_m = M(v.get("door", "#3b5a7a"), 0.38)
    snow = M("#f4f7fb", 0.6) if v.get("snow") else None
    dep, zb = 0.14, 0.45
    rh, ov = 2.4, 0.3
    zr = H + rh
    th = math.atan2(rh, D / 2)
    Ff, Fb = Face("y", -D / 2, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    door = (0.0, zb + 1.1, 1.0, 2.2)
    front = [door, (-2.2, 2.0, 1.0, 1.3), (2.2, 2.0, 1.0, 1.3)]
    back = [(-1.8, 2.0, 1.0, 1.3), (1.8, 2.0, 1.0, 1.3)]
    side = [(-1.1, 2.0, 0.9, 1.3), (1.2, 2.0, 0.9, 1.3)]
    # interior: one lived-in room behind the real openings (was a dark core box)
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    room_shell(k, ix0, ix1, iy0, iy1, zb, H - 0.06, {"front": front, "back": back, "right": side, "left": side},
               M("#ece4d2", 0.85), M("#a87a4c", 0.7), M("#f4efe6", 0.9), rnd, boards=[M("#a87a4c", 0.66), M("#9a6c40", 0.7), M("#b58855", 0.64)])
    furnish_home(k, ix0, ix1, iy0, iy1, zb, H - 0.06, rnd, lit=bool(v.get("lit")))
    gw = (0.0, H + 0.95, 0.7, 0.9)
    under_m = M(shade(wc, 0.6), 0.8)
    for F, (u0, u1), holes, su in ((Ff, (-W / 2, W / 2), front, None), (Fb, (-W / 2, W / 2), back, None),
                                   (Fx[0], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep)), (Fx[1], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep))):
        wall(k, F, u0, u1, zb, H, holes, under_m, dep, slab_u=su)
        siding(k, F, u0, u1, zb, H, holes, boards, rnd, tilt=0.15)
        for a, b in _subtract(u0 - 0.06, u1 + 0.06, [(h[0] - h[2] / 2 - 0.15, h[0] + h[2] / 2 + 0.15) for h in holes if h[1] - h[3] / 2 < zb + 0.05]):
            x = a
            while x < b - 0.05:
                L = min(rnd.uniform(0.45, 0.75), b - x)
                F.box(k, x + L / 2, zb / 2, L - 0.03, zb - 0.03, -0.02, 0.07, rnd.choice(stone), ch=0.025)
                x += L
        F.box(k, (u0 + u1) / 2, zb + 0.06, u1 - u0 + 0.06, 0.12, -0.02, 0.09, trim, ch=0.015)
    for sx in (-1, 1):                                          # corner boards
        for sy in (-1, 1):
            k.box((sx * (W / 2 + 0.03), sy * (D / 2 + 0.03), (zb + H) / 2), (0.24, 0.24, H - zb), trim, ch=0.015)
    for F in Fx:                                                # gable ends: siding clipped to the roof + attic window
        k.prism([(-D / 2, H), (D / 2, H), (0, zr)], "x", F.plane - F.sign * 0.3, F.plane, under_m)
        siding(k, F, -D / 2, D / 2, H, zr - 0.25, [gw], boards, rnd, tilt=0.15, clip=lambda z: D / 2 * (zr - z) / rh - 0.04)
        F.box(k, 0, H + 0.04, D + 0.1, 0.1, -0.02, 0.1, trim, ch=0.015)
        sash(k, F, *gw, mt, dep, cols=2, rows=1, curtain=curtain, n_off=0.06)
        casing(k, F, *gw, trim, n1=0.12)
    for F, holes, tag in ((Ff, front[1:], "f"), (Fb, back, "b"), (Fx[0], side, None), (Fx[1], side, None)):
        for i, (u, z, w, h) in enumerate(holes):
            sash(k, F, u, z, w, h, mt, dep, cols=2, curtain=curtain, part=f"window_{tag}{i + 1}" if tag else None)
            casing(k, F, u, z, w, h, trim)
            if snow:
                F.box(k, u, z - h / 2 - 0.0, w + 0.4, 0.06, -0.04, 0.15, snow, ch=0.02)
            if F is Ff:                                         # flower box on brackets under the front windows
                F.box(k, u, z - h / 2 - 0.27, w + 0.12, 0.22, 0.03, 0.31, trim, ch=0.015)
                for s_ in (-1, 1):
                    F.box(k, u + s_ * (w / 2 - 0.08), z - h / 2 - 0.46, 0.05, 0.2, 0.0, 0.22, trim)
                if snow:
                    F.box(k, u, z - h / 2 - 0.14, w + 0.14, 0.06, 0.03, 0.33, snow, ch=0.02)
                else:
                    nf = int((w + 0.1) / 0.12)
                    for i in range(nf):
                        k.ico(F.p(u - w / 2 + (i + 0.5) * (w + 0.1) / nf - 0.05, 0.17 + rnd.uniform(-0.06, 0.06), z - h / 2 - 0.12 + rnd.uniform(0, 0.07)),
                              0.075, M(("#e2504a", "#f4f1ea", "#e9a3c0")[i % 3], 0.6), sub=1)
                        k.ico(F.p(u - w / 2 + (i + 0.5) * (w + 0.1) / nf - 0.02, 0.2, z - h / 2 - 0.16), 0.065, M("#4f8a3a", 0.7), sub=1)
    # door, porch roof on brackets, steps
    u, zc, w, h = door
    # the door leaf is a hinge part: hinged on its -X edge, opens inward (+Y) up to 95 degrees (pose {door: 0..1})
    with lib.part("door", kind="hinge", pivot=Ff.p(u - w / 2 + 0.02, -dep + 0.03, zc), axis=(0, 0, 1), lo=0, hi=95):
        Ff.box(k, u, zc - 0.35, w - 0.04, h - 0.7, -dep + 0.03, -dep + 0.075, door_m, ch=0.01)
        for r in range(2):
            for s in (-1, 1):
                Ff.box(k, u + s * 0.2, zc - h / 2 + 0.35 + r * 0.6, 0.3, 0.45, -dep + 0.075, -dep + 0.1, door_m, ch=0.012)
        Ff.box(k, u, zc + h / 2 - 0.35, w - 0.04, 0.66, -dep + 0.005, -dep + 0.025, mt["glass"])
        for s in (-1, 1):
            Ff.box(k, u + s * 0.17, zc + h / 2 - 0.35, 0.03, 0.66, -0.1, -0.07, trim)
        Ff.box(k, u, zc + h / 2 - 0.7, w - 0.04, 0.07, -0.11, -0.03, door_m)
        k.uvs(Ff.p(u + 0.36, -dep + 0.13, zc - 0.1), 0.04, M("#d9a441", 0.28, 0.85))      # outside knob
        k.uvs(Ff.p(u + 0.36, -dep + 0.01, zc - 0.1), 0.04, M("#d9a441", 0.28, 0.85))      # inside knob
    casing(k, Ff, u, zc, w, h, trim, sill=False)
    pz, pw2, pd = zc + h / 2 + 0.3, 0.95, 0.7
    pth = math.atan2(0.55, pw2)
    for s in (-1, 1):
        S = Vector((s * math.cos(pth), 0, -math.sin(pth)))
        Nn = Vector((s * math.sin(pth), 0, math.cos(pth)))
        lsp = (pw2 + 0.12) / math.cos(pth)
        k.basis_box(Vector(Ff.p(0, pd / 2, pz + 0.55)) + S * (lsp / 2) + Nn * 0.04, S, Vector((0, 1, 0)), Nn, (lsp, pd + 0.1, 0.08), snow or tiles[0], ch=0.02)
        k.box(Ff.p(s * (pw2 - 0.05), pd / 2, pz - 0.04), (0.09, pd, 0.09), trim)
        k.box(Ff.p(s * (pw2 - 0.05), 0.3, pz - 0.33), (0.07, 0.07, 0.74), trim, rot=(0.75, 0, 0))
    k.prism([(-pw2, pz), (pw2, pz), (0, pz + 0.55)], "y", -D / 2 - pd + 0.02, -D / 2 - pd + 0.12, trim)
    for i, (hz, dn) in enumerate(((0.075, 0.72), (0.225, 0.48), (0.375, 0.24))):
        Ff.box(k, u, hz, w + 0.7, 0.15, -0.02, dn, M("#a7a299", 0.85), ch=0.02)
    # roof: underlay boards, tiles (or snow), ridge, fascia, gutters, downpipes, chimney
    ls = (D / 2 + ov) / math.cos(th)
    for sg in (-1, 1):
        S = Vector((0, sg * math.cos(th), -math.sin(th)))
        Nn = Vector((0, sg * math.sin(th), math.cos(th)))
        top = Vector((0, 0, zr))
        k.basis_box(top + S * (ls / 2) - Nn * 0.05, S, Vector((1, 0, 0)), Nn, (ls + 0.05, W + 2 * ov, 0.1), under)
        if snow:
            k.basis_box(top + S * (ls / 2 + 0.02) + Nn * 0.13, S, Vector((1, 0, 0)), Nn, (ls + 0.1, W + 2 * ov + 0.1, 0.22), snow, ch=0.08)
            e = top + S * (ls + 0.03)
            for i in range(18):
                k.ico((-W / 2 - ov + (W + 2 * ov) * (i + 0.5) / 18, e.y, e.z + 0.06), 0.16, snow, sub=1, scale=(1.4, 1.0, 0.7))
            icicles(k, (-W / 2 - ov, e.y, e.z - 0.1), (W / 2 + ov, e.y, e.z - 0.1), 16, M("#dff1fb", 0.08), rnd)
        e = top + S * ls
        k.box((0, e.y + sg * 0.02, e.z - 0.1), (W + 2 * ov, 0.05, 0.22), trim)
        k.tube((-W / 2 - ov, e.y + sg * 0.1, e.z - 0.12), (W / 2 + ov, e.y + sg * 0.1, e.z - 0.12), 0.075, zinc, seg=10)
        for x in (-W / 2 - ov + 0.25, W / 2 + ov - 0.25):
            k.tube((x, e.y + sg * 0.1, e.z - 0.15), (x, sg * (D / 2 + 0.1), e.z - 0.55), 0.05, zinc, seg=8)
            k.tube((x, sg * (D / 2 + 0.1), e.z - 0.55), (x, sg * (D / 2 + 0.1), 0.15), 0.05, zinc, seg=8)
    if not snow:
        roof_gable_x(k, D / 2, H, rh, -W / 2 - ov, W / 2 + ov, tiles, rnd, over=ov, tile=(0.34, 0.33), pitch=(0.36, 0.3))
        k.tube((-W / 2 - ov, 0, zr + 0.07), (W / 2 + ov, 0, zr + 0.07), 0.12, tiles[2], seg=12)
    for sx in (-1, 1):                                          # barge boards with a little drop at the eaves
        for sy in (-1, 1):
            a = Vector((sx * (W / 2 + ov - 0.02), sy * (D / 2 + ov), H - ov * math.tan(th) - 0.02))
            b = Vector((sx * (W / 2 + ov - 0.02), 0, zr + 0.03))
            dv = b - a
            k.basis_box((a + b) / 2, dv.normalized(), Vector((1, 0, 0)), dv.normalized().cross(Vector((1, 0, 0))), (dv.length + 0.1, 0.06, 0.24), trim)
    cx, cy = 1.3, 0.5
    zs = zr - cy * math.tan(th)
    k.box((cx, cy, (zs - 0.3 + zr + 0.3) / 2), (0.6, 0.6, zr + 0.3 - zs + 0.3), M("#ece8df", 0.6), ch=0.03)
    k.box((cx, cy, zr + 0.35), (0.76, 0.76, 0.1), M("#2a2c2f", 0.5, 0.5), ch=0.02)
    k.box((cx, cy, zr + 0.53), (0.7, 0.7, 0.05), M("#2a2c2f", 0.5, 0.5), ch=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((cx + sx * 0.3, cy + sy * 0.3, zr + 0.44), (0.04, 0.04, 0.18), M("#2a2c2f", 0.5, 0.5))
    if snow:
        k.box((cx, cy, zr + 0.59), (0.74, 0.74, 0.09), snow, ch=0.04)
    return lib.join([k.obj("whouse_parts")], "whouse")


def barracks(v):
    """WW2 camp barracks hut: raised on concrete piers, lap-board walls, cased windows with plank shutters, tar-paper
    roof with battens, stove pipes, gable vents, door with steps, handrail, lamp and block number board. Front -Y."""
    W, D, H, zb = 12.0, 5.5, 3.0, 0.6
    rnd = seed(v)
    k = K()
    wc = v.get("wall", "#5a3e28")
    boards = [M(wc, 0.85), M(shade(wc, 0.88), 0.88), M(shade(wc, 1.12), 0.85)]
    gapm = M(shade(wc, 0.5), 0.9)
    trim = M("#e9e4d6", 0.5)
    shut = M(v.get("shutter", "#3f6b3a"), 0.6)
    tar = M("#2f2c2a", 0.92)
    batten = M("#3d3935", 0.85)
    conc = M("#8f8b84", 0.88)
    iron = M("#1e2124", 0.45, 0.6)
    glass = M(**GLASS)
    mt = {"glass": glass, "frame": trim}
    dep = 0.12
    zt = zb + H
    rh, ov = 1.6, 0.4
    zr = zt + rh
    th = math.atan2(rh, D / 2)
    Ff, Fb = Face("y", -D / 2, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    wins = [(-4.8 + i * 2.4, zb + 1.8, 1.0, 1.1) for i in range(5)]
    door = (W / 2 - 1.3, zb + 1.05, 1.0, 2.1)
    front = [w for w in wins if abs(w[0] - door[0]) > 1.0] + [door]
    back = list(wins)
    side = [(0.0, zb + 1.8, 0.9, 1.0)]
    # interior: one long bunk room behind the real openings (was a dark core box)
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    room_shell(k, ix0, ix1, iy0, iy1, zb, zt - 0.06, {"front": front, "back": back, "right": side, "left": side},
               M(mix(wc, "#c9b48e", 0.55), 0.85), M("#8a6a44", 0.75), M(mix(wc, "#d8c8a6", 0.6), 0.9), rnd,
               boards=[M("#8a6a44", 0.78), M("#7a5c3a", 0.8), M("#957452", 0.76)])
    furnish_barracks(k, ix0, ix1, iy0, iy1, zb, zt - 0.06, rnd, stoves=[(-W / 4, 1.0), (W / 4, 1.0)])
    for F, (u0, u1), holes, su in ((Ff, (-W / 2, W / 2), front, None), (Fb, (-W / 2, W / 2), back, None),
                                   (Fx[0], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep)), (Fx[1], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep))):
        wall(k, F, u0, u1, zb, zt, holes, gapm, dep, slab_u=su)
        siding(k, F, u0, u1, zb, zt, holes, boards, rnd, course=0.25, tilt=0.1)
        F.box(k, (u0 + u1) / 2, zb + 0.08, u1 - u0 + 0.1, 0.16, -0.02, 0.08, boards[1], ch=0.01)
        F.box(k, (u0 + u1) / 2, zt - 0.06, u1 - u0 + 0.1, 0.12, -0.02, 0.08, boards[1], ch=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * (W / 2 + 0.03), sy * (D / 2 + 0.03), zb + H / 2), (0.2, 0.2, H), boards[2], ch=0.01)
    for F in Fx:                                                # gables with louvred vents
        k.prism([(-D / 2, zt), (D / 2, zt), (0, zr)], "x", F.plane - F.sign * 0.25, F.plane, gapm)
        siding(k, F, -D / 2, D / 2, zt, zr - 0.2, [(0, zt + 0.75, 0.8, 0.55)], boards, rnd, course=0.25, tilt=0.1,
               clip=lambda z: D / 2 * (zr - z) / rh - 0.04)
        F.box(k, 0, zt + 0.75, 0.8, 0.55, -0.05, 0.0, M("#1a1a1a", 0.9))
        for i in range(4):
            F.box(k, 0, zt + 0.55 + i * 0.13, 0.78, 0.04, -0.02, 0.06, trim)
        casing(k, F, 0, zt + 0.75, 0.8, 0.55, trim, n1=0.06, crown=False, sill=False)
    # piers under the floor
    for x in (-W / 2 + 0.4, -W / 4, 0.0, W / 4, W / 2 - 0.4):
        for y in (-D / 2 + 0.35, 0.0, D / 2 - 0.35):
            k.box((x, y, zb / 2), (0.42, 0.42, zb), conc, ch=0.03)
    k.box((0, 0, zb - 0.1), (W - 0.2, D - 0.2, 0.2), boards[2])
    # windows with plank shutters
    # the plank shutters are hinge parts on the casing edge, built folded open against the wall (as built = open):
    # pose {shutter: 0} swings them 180 degrees shut over the glass, the pair meeting mid-window
    for F, holes, tag in ((Ff, [w for w in front if w is not door], "f"), (Fb, back, "b"), (Fx[0], side, "r"), (Fx[1], side, "l")):
        for j, (u, z, w, h) in enumerate(holes):
            sash(k, F, u, z, w, h, mt, dep, cols=2, rows=1 if h < 1.05 else 2, part=f"window_{tag}{j + 1}" if tag in "fb" else None)
            casing(k, F, u, z, w, h, trim, n1=0.06, crown=False)
            for s in (-1, 1):
                L = w / 2 + 0.05                                        # hinge offset + half the window
                c, pw = u + s * (w / 2 + 0.05 + L / 2), L / 3
                with lib.part(f"shutter_{tag}{j + 1}{'lr'[s > 0]}", kind="hinge", pivot=F.p(u + s * (w / 2 + 0.05), 0.12, z),
                              axis=leaf_axis(F, edge=s, out=True), lo=-180, hi=0):
                    for i in range(3):
                        F.box(k, c + (i - 1) * pw, z + 0.025, pw - 0.01, h + 0.05, 0.06, 0.1, shut, ch=0.006)   # clears the sill shut
                    for zz in (z - h / 2 + 0.15, z + h / 2 - 0.15):
                        F.box(k, c, zz, L - 0.05, 0.07, 0.1, 0.12, shut)
    # door, steps, handrail, lamp, number board
    u, zc, w, h = door
    plank_door(k, Ff, u, zc - h / 2, w - 0.06, h - 0.04, -dep + 0.06, M(shade(wc, 0.75), 0.8), iron, part="door")
    casing(k, Ff, u, zc, w, h, trim, n1=0.06, sill=False)
    for i in range(3):
        Ff.box(k, u, zb - 0.1 - i * 0.2, 1.6, 0.06, 0.15 + i * 0.32, 0.15 + i * 0.32 + 0.34, boards[2], ch=0.01)
    for s in (-1, 1):
        k.box(Ff.p(u + s * 0.82, 0.55, zb / 2 - 0.1), (0.08, 1.0, 0.1), boards[1], rot=(0.55, 0, 0))
        k.box(Ff.p(u + s * 0.86, 1.0, 0.45), (0.07, 0.07, 0.9), boards[1])
        k.tube(Ff.p(u + s * 0.86, 1.02, 0.95), Ff.p(u + s * 0.86, 0.05, zb + 0.95), 0.03, boards[1], seg=6)
    Ff.box(k, u, zc + h / 2 + 0.32, 1.6, 0.06, -0.02, 0.55, tar)
    lamp = M("#fff3c8", 0.3, emit="#ffc860", strength=1.5)
    k.tube(Ff.p(u - 0.85, 0.0, zc + h / 2 + 0.12), Ff.p(u - 0.85, 0.25, zc + h / 2 + 0.12), 0.02, iron, seg=6)
    k.cone(Ff.p(u - 0.85, 0.3, zc + h / 2 + 0.05), 0.16, 0.05, 0.12, iron, seg=10)
    k.uvs(Ff.p(u - 0.85, 0.3, zc + h / 2 - 0.03), 0.07, lamp)
    Ff.box(k, -1.2, zb + 2.7, 1.3, 0.42, -0.02, 0.05, M("#ece6d2", 0.6), ch=0.01)
    # tar-paper roof, battens, ridge, fascia, stove pipes
    ls = (D / 2 + ov) / math.cos(th)
    for sg in (-1, 1):
        S = Vector((0, sg * math.cos(th), -math.sin(th)))
        Nn = Vector((0, sg * math.sin(th), math.cos(th)))
        top = Vector((0, 0, zr))
        k.basis_box(top + S * (ls / 2), S, Vector((1, 0, 0)), Nn, (ls, W + 2 * ov, 0.12), tar, ch=0.02)
        for i in range(int((W + 2 * ov) / 0.75) + 1):
            x = -W / 2 - ov + 0.05 + i * (W + 2 * ov - 0.1) / int((W + 2 * ov) / 0.75)
            k.basis_box(top + S * (ls / 2) + Nn * 0.08 + Vector((x, 0, 0)), S, Vector((1, 0, 0)), Nn, (ls, 0.07, 0.05), batten, ch=0.01)
        for d in (0.15, ls - 0.1):
            k.basis_box(top + S * d + Nn * 0.075, S, Vector((1, 0, 0)), Nn, (0.06, W + 2 * ov, 0.03), batten)
        e = top + S * ls
        k.box((0, e.y, e.z - 0.12), (W + 2 * ov, 0.05, 0.22), boards[1])
    k.tube((-W / 2 - ov, 0, zr + 0.06), (W / 2 + ov, 0, zr + 0.06), 0.1, batten, seg=8)
    for x in (-W / 4, W / 4):
        y = 1.0
        zs = zr - y * math.tan(th)
        k.tube((x, y, zs - 0.1), (x, y, zr + 0.36), 0.09, M("#4a4d50", 0.45, 0.7), seg=12)
        k.cone((x, y, zr + 0.42), 0.24, 0.05, 0.12, M("#4a4d50", 0.45, 0.7), seg=12)
        k.tube((x, y, zs - 0.02), (x, y, zs + 0.06), 0.18, tar, seg=12)
    bpy.ops.object.text_add(location=Ff.p(-1.2, 0.07, zb + 2.7), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v.get("label", "BLOCK 4"), 0.3, 0.012, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(M("#1d1d1f", 0.5))
    return lib.join([t, k.obj("barracks_parts")], "barracks")


def beam(k, p1, p2, wd, m, up=(0, 0, 1), ch=0.0):
    """square timber from p1 to p2 (wd x wd section)"""
    a, b = Vector(p1), Vector(p2)
    A = (b - a).normalized()
    u = Vector(up)
    if abs(A.dot(u)) > 0.95:
        u = Vector((1, 0, 0))
    B = u.cross(A).normalized()
    C = A.cross(B)
    k.basis_box((a + b) / 2, A, B, C, ((b - a).length, wd, wd), m, ch=ch)


def tower(v):
    """camp guard tower: concrete footings, tapered square legs, X-braces and girts with bolts, joisted plank deck,
    plank-walled cabin with an open window band, shingled pyramid roof with finial, ladder; lamp = searchlight."""
    rnd = seed(v)
    k = K()
    wc = v.get("wood", "#6b4a2e")
    woods = [M(wc, 0.85), M(shade(wc, 0.85), 0.88), M(shade(wc, 1.15), 0.82)]
    dark = M(shade(wc, 0.55), 0.85)
    iron = M("#1e2124", 0.45, 0.6)
    conc = M("#9a968e", 0.88)
    rc = "#3a3430"
    shingles = [M(rc, 0.7), M(shade(rc, 1.25), 0.72), M(shade(rc, 0.8), 0.75)]
    top, B0, B1 = 6.0, 1.62, 1.3
    leg = lambda sx, sy, z: (sx * (B0 + (B1 - B0) * z / top), sy * (B0 + (B1 - B0) * z / top), z)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * B0, sy * B0, 0.15), (0.55, 0.55, 0.3), conc, ch=0.04)
            beam(k, leg(sx, sy, 0.25), leg(sx, sy, top + 0.05), 0.24, woods[0], ch=0.02)
            for z in (0.4, 2.0, 4.0):
                k.cone(leg(sx, sy, z), 0.07, 0.07, 0.04, iron, seg=6)
    for z in (0.5, 3.0, 5.75):                                     # girts
        for s in (-1, 1):
            beam(k, leg(-1, s, z), leg(1, s, z), 0.12, woods[1])
            beam(k, leg(s, -1, z), leg(s, 1, z), 0.12, woods[1])
    for z0, z1 in ((0.5, 3.0), (3.0, 5.75)):                       # X braces on four sides with a centre bolt
        for s in (-1, 1):
            for a, b in ((leg(-1, s, z0), leg(1, s, z1)), (leg(1, s, z0), leg(-1, s, z1)), (leg(s, -1, z0), leg(s, 1, z1)), (leg(s, 1, z0), leg(s, -1, z1))):
                beam(k, a, b, 0.09, woods[2])
            zc = (z0 + z1) / 2
            p = leg(0, s, zc)
            k.cone((p[0], p[1] + s * 0.07, zc), 0.06, 0.06, 0.04, iron, seg=6, rot=R90X)
            p = leg(s, 0, zc)
            k.cone((p[0] + s * 0.07, p[1], zc), 0.06, 0.06, 0.04, iron, seg=6, rot=R90Y)
    for i in range(5):                                             # joists + deck planks
        k.box((-1.4 + i * 0.7, 0, top - 0.06), (0.14, 3.5, 0.2), dark)
    for i in range(12):
        k.box((0, -1.65 + i * 0.3, top + 0.08), (3.6 + rnd.uniform(-0.05, 0.05), 0.27, 0.08), rnd.choice(woods), ch=0.01)
    # cabin: corner posts, plank walls, window band, sill + head beams
    C, zw0, zw1, zwt = 1.55, top + 0.12, top + 1.12, top + 1.95
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * C, sy * C, (zw0 + zwt) / 2), (0.16, 0.16, zwt - zw0), woods[0], ch=0.015)
    pw = (2 * C - 0.2) / 11
    for F in (Face("y", -C, -1), Face("y", C, 1), Face("x", C, 1), Face("x", -C, -1)):
        front = F.axis == "y" and F.sign < 0
        n = 11
        for i in range(n):
            if front and 4 <= i <= 6:
                continue
            F.box(k, -C + 0.1 + pw * (i + 0.5), (zw0 + zw1) / 2, pw - 0.025, zw1 - zw0, -0.06, 0.0,
                  rnd.choice(woods), ch=0.008)
        F.box(k, 0, zw1 + 0.05, 2 * C + 0.2, 0.1, -0.08, 0.12, woods[1], ch=0.015)
        F.box(k, 0, zwt - 0.05, 2 * C + 0.16, 0.12, -0.08, 0.06, woods[1], ch=0.015)
        if front:                                                    # rail split around the gate
            for sg in (-1, 1):
                F.box(k, sg * (C + 1.5 * pw) / 2, (zw0 + zw1) / 2, C - 1.5 * pw, 0.1, 0.0, 0.04, dark)
        else:
            F.box(k, 0, (zw0 + zw1) / 2, 2 * C, 0.1, 0.0, 0.04, dark)
        for u in (-0.55, 0.55):
            F.box(k, u, (zw1 + zwt) / 2, 0.08, zwt - zw1, -0.08, 0.0, woods[0])
    # gate in the front wall where the ladder arrives: a hinge part (group door) swinging into the cabin
    Fg = Face("y", -C, -1)
    with lib.part("door", kind="hinge", pivot=Fg.p(-1.5 * pw, -0.06, (zw0 + zw1) / 2), axis=leaf_axis(Fg), lo=0, hi=100):
        for i in range(3):
            Fg.box(k, (i - 1) * pw, (zw0 + zw1) / 2, pw - 0.025, zw1 - zw0 - 0.04, -0.06, 0.0, rnd.choice(woods), ch=0.008)
        Fg.box(k, 0, (zw0 + zw1) / 2, 3 * pw - 0.03, 0.1, 0.0, 0.04, dark)
        Fg.box(k, -1.5 * pw + 0.18, zw1 - 0.2, 0.3, 0.035, 0.0, 0.05, iron)                    # strap hinges + latch
        Fg.box(k, -1.5 * pw + 0.18, zw0 + 0.2, 0.3, 0.035, 0.0, 0.05, iron)
        Fg.box(k, 1.5 * pw - 0.08, zw1 - 0.3, 0.1, 0.04, 0.0, 0.06, iron)
    # inside the cabin (was a dark core box): table + radio + chair, field telephone, crate, lantern under the roof
    lit = bool(v.get("lamp"))
    tw, tl = M(shade(wc, 1.2), 0.75), dark
    table(k, 0.3, C - 0.45, zw0, 1.3, 0.6, 0.78, tw, tl)
    k.box((0.0, C - 0.48, zw0 + 0.95), (0.5, 0.32, 0.3), M("#4a5240", 0.6, 0.3))                         # radio set
    k.box((0.0, C - 0.645, zw0 + 0.95), (0.42, 0.01, 0.2), M("#1e2124", 0.5))
    for i in range(3):
        k.uvs((-0.14 + i * 0.14, C - 0.655, zw0 + 0.98), 0.025, M("#e9e4d6", 0.4) if i else M("#ffb43a", 0.3, emit="#ffa020", strength=2.0), seg=6, rings=4)
    k.tube((0.0, C - 0.48, zw0 + 1.1), (0.15, C - 0.4, zw0 + 1.7), 0.008, iron, seg=4)                 # whip aerial
    k.box((0.65, C - 0.45, zw0 + 0.8), (0.24, 0.16, 0.04), M("#2f4a6a", 0.7))                           # log book
    k.tube((0.85, C - 0.5, zw0 + 0.78), (0.85, C - 0.5, zw0 + 0.86), 0.04, M("#7a7f84", 0.4, 0.7), seg=8)
    chair(k, 0.3, C - 1.15, zw0, (0, -1), tw, tl)
    k.box((-C + 0.12, 0.5, zw0 + 0.85), (0.1, 0.22, 0.3), M("#3a3d3f", 0.5, 0.4))                       # field telephone
    k.tube((-C + 0.19, 0.42, zw0 + 0.94), (-C + 0.19, 0.58, zw0 + 0.94), 0.025, M("#1e2124", 0.5), seg=6)
    k.box((C - 0.4, -0.6, zw0 + 0.22), (0.5, 0.7, 0.44), M("#6a5a3a", 0.8))                              # ammo crate
    lamp(k, 0.0, 0.0, zwt + 0.05, lit, drop=0.35, shade_c="#3a3d3f")
    A = C + 0.5
    hip_solid(k, A, A, zwt + 0.05, 1.05, M("#2a2622", 0.9))
    roof_hip(k, A, A, zwt + 0.05, 1.05, shingles, rnd, tile=(0.3, 0.26), pitch=(0.32, 0.23), t=0.035)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.tube((0, 0, zwt + 1.12), (sx * (A + 0.04), sy * (A + 0.04), zwt + 0.06), 0.07, shingles[2], seg=8)
    k.cone((0, 0, zwt + 1.2), 0.1, 0.02, 0.25, iron, seg=8)
    # ladder up the front through a hatch
    for s in (-1, 1):
        beam(k, (s * 0.35, -2.25, 0.0), (s * 0.35, -1.75, top + 0.15), 0.08, woods[1])
    for i in range(15):
        z = 0.35 + i * 0.4
        y = -2.25 + 0.5 * z / (top + 0.15)
        k.box((0, y, z), (0.7, 0.07, 0.06), woods[2])
    if v.get("lamp"):
        lens = M("#fff3c8", 0.3, emit="#ffe08a", strength=6.0)
        body = M("#3d4247", 0.4, 0.6)
        sx, sy, sz = 0.9, -C - 0.05, zw1 + 0.4
        # searchlight: the yoke yaws on its base (turn part 'searchlight'), the lamp pitches in the yoke ('tilt', + = up)
        with lib.part("searchlight", kind="turn", pivot=(sx, sy, sz - 0.27), axis=(0, 0, 1), lo=-80, hi=80):
            for s in (-1, 1):
                k.box((sx + s * 0.3, sy, sz - 0.05), (0.05, 0.08, 0.4), body)
            k.box((sx, sy, sz - 0.27), (0.65, 0.12, 0.05), body)
            with lib.part("searchlight_tilt", kind="turn", pivot=(sx, sy, sz - 0.03), axis=(-1, 0, 0), lo=-25, hi=45, group="tilt"):
                k.tube((sx, sy + 0.25, sz + 0.05), (sx, sy - 0.25, sz - 0.1), 0.24, body, seg=18)
                k.ring((sx, sy - 0.26, sz - 0.1), (0, -1, -0.3), 0.2, 0.27, 0.05, M("#b9bcc0", 0.3, 0.9), seg=18)
                k.cone((sx, sy - 0.25, sz - 0.1), 0.21, 0.21, 0.02, lens, seg=18, rot=(math.pi / 2 - 0.29, 0, 0))
                k.tube((sx, sy + 0.25, sz + 0.05), (sx, sy + 0.4, sz + 0.12), 0.05, iron, seg=8)
    return lib.join([k.obj("tower_parts")], "tower")


def furnish_workshop(k, L, R, rnd, lit=False):
    """hangar workshop (Quonset, axis X, doors at +X): workbench with vice and toolbox under a pegboard tool wall,
    parts shelving, oil drums, crate stack, a radial engine on a stand, rolling tool cart, stepladder, pendant lamps
    on the crown. The front half stays clear for the aircraft."""
    wood, dark = M("#8a6a44", 0.75), M("#3a3d3f", 0.5, 0.4)
    steel, red = M("#7a7f84", 0.35, 0.8), M("#b8322a", 0.45, 0.3)
    peg = M("#c9b48e", 0.85)
    yb = R - 1.0
    table(k, -4.0, yb, 0.0, 3.6, 0.8, 0.9, wood, dark)                                        # workbench
    k.box((-4.0, yb, 0.25), (3.4, 0.7, 0.03), wood)
    k.box((-5.4, yb - 0.25, 0.97), (0.18, 0.12, 0.1), steel)                                   # vice
    k.box((-3.0, yb + 0.1, 1.0), (0.55, 0.3, 0.22), red)                                       # toolbox
    k.box((-4.2, yb, 0.93), (0.4, 0.25, 0.06), M("#4a5240", 0.6))
    k.box((-4.0, yb + 0.45, 1.75), (3.6, 0.04, 1.3), peg)                                      # tool wall
    for i in range(14):
        x = -5.6 + i * 0.24
        if i % 3 == 0:
            k.box((x, yb + 0.41, 1.7 + rnd.uniform(-0.3, 0.3)), (0.05, 0.02, 0.4), steel)      # spanners
        elif i % 3 == 1:
            k.box((x, yb + 0.41, 1.8), (0.04, 0.02, 0.3), dark)                                # hammer
            k.box((x, yb + 0.41, 1.97), (0.14, 0.03, 0.05), steel)
        else:
            k.ring((x, yb + 0.42, 1.9), (0, 1, 0), 0.05, 0.08, 0.02, red, seg=10)              # coil / tape
    for i in range(2):
        shelf_unit(k, -5.4 + i * 1.6, -R + 0.9, 0.0, 1.5, "x", 1, 2.0, 4, M("#4a5560", 0.45, 0.5), rnd,
                   goods=["#6a5a3a", "#8a8f94", "#4a5240", "#b8322a", "#c9a24a"], dep=0.5)
    for x, y in ((-7.1, -3.4), (-6.5, -3.5), (-6.8, -2.9)):                                    # oil drums
        k.tube((x, y, 0.0), (x, y, 0.88), 0.29, M(rnd.choice(["#2f4a6a", "#5a6a3a", "#8a2a22"]), 0.45, 0.4), seg=14)
        k.tube((x, y, 0.88), (x, y, 0.9), 0.27, dark, seg=14)
    for i, (x, y, z) in enumerate(((-7.0, 2.6, 0.3), (-6.3, 2.7, 0.3), (-6.7, 2.6, 0.9))):  # crates
        k.box((x, y, z), (0.62, 0.62, 0.6), M("#8a6a3a" if i % 2 else "#7a5a32", 0.85))
    k.tube((-3.5, 0.0, 0.0), (-3.5, 0.0, 0.9), 0.05, red, seg=8)                               # engine stand
    k.box((-3.5, 0.0, 0.03), (0.9, 0.9, 0.06), red)
    k.tube((-3.5, -0.2, 1.25), (-3.5, 0.45, 1.25), 0.28, steel, seg=14)                        # radial engine
    for j in range(7):
        a = 2 * math.pi * j / 7
        k.tube((-3.5 + 0.3 * math.cos(a), -0.05, 1.25 + 0.3 * math.sin(a)), (-3.5 + 0.62 * math.cos(a), -0.05, 1.25 + 0.62 * math.sin(a)),
               0.1, M("#5a5f64", 0.4, 0.7), seg=8)
    k.box((-1.5, -2.6, 0.5), (0.6, 0.45, 0.8), red)                                            # tool cart
    for z in (0.35, 0.65):
        k.box((-1.5, -2.83, z), (0.5, 0.01, 0.03), dark)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.tube((-1.5 + sx * 0.25, -2.6 + sy * 0.18, 0.0), (-1.5 + sx * 0.25, -2.6 + sy * 0.18, 0.1), 0.05, dark, seg=8)
    for s in (-1, 1):                                                                           # stepladder
        k.box((-6.0, 0.2 + s * 0.25, 1.0), (0.05, 0.05, 2.0), M("#c9a24a", 0.6), rot=(0, s * 0.18, 0))
    for i in range(5):
        k.box((-6.0, 0.2, 0.3 + i * 0.36), (0.1, 0.5, 0.04), M("#c9a24a", 0.6))
    k.box((-3.6, -1.0, 0.003), (1.6, 1.1, 0.006), M("#3a3836", 0.95))                         # oil stain
    for x in (-5.0, -1.0, 3.0):
        lamp(k, x, 0.0, R - 0.05, lit, drop=1.6, shade_c="#3a3d3f")


def semi_plate(k, R, a0, a1, holes, m, seg=32):
    """semicircular end wall (radius R in the y/z plane, from x = a0 to a1) with rectangular openings
    holes = [(u0, u1, z0, z1)]: horizontal bands between the arc vertices and the hole edges, each band split around
    the holes into quads whose outer edges follow the arc polygon"""
    arc = [(R * math.cos(math.pi * j / seg), R * math.sin(math.pi * j / seg)) for j in range(seg // 2 + 1)]   # right half, z up
    zs = sorted({z for _, z in arc} | {h[2] for h in holes if 0 < h[2] < R} | {h[3] for h in holes if 0 < h[3] < R})

    def f(z):
        for (ua, za), (ub, zb) in zip(arc, arc[1:]):
            if za - 1e-9 <= z <= zb + 1e-9:
                return ua + (ub - ua) * (z - za) / max(1e-9, zb - za)
        return 0.0
    for za, zb in zip(zs, zs[1:]):
        zm = (za + zb) / 2
        fa, fb = f(za), f(zb)
        cuts = sorted((h[0], h[1]) for h in holes if h[2] < zm < h[3])
        edges = [("arc", -1)] + [e for c in cuts for e in (("u", c[0]), ("u", c[1]))] + [("arc", 1)]
        for i in range(0, len(edges), 2):
            (ka, va), (kb, vb) = edges[i], edges[i + 1]
            la, lb = (va * fa, va * fb) if ka == "arc" else (va, va)
            ra, rb = (vb * fa, vb * fb) if kb == "arc" else (vb, vb)
            if ra - la < 1e-4 and rb - lb < 1e-4:
                continue
            pts = [(la, za), (ra, za), (rb, zb), (lb, zb)]
            pts = [p for i_, p in enumerate(pts) if (abs(p[0] - pts[i_ - 1][0]) > 1e-6 or abs(p[1] - pts[i_ - 1][1]) > 1e-6)]
            if len(pts) >= 3:
                k.prism(pts, "x", a0, a1, m)


def hangar(v):
    """Quonset hangar (axis X, doors at +X): corrugated arch skin, rib arches, footing curbs, end walls with sliding
    doors on a track, wicket door, arch windows, number board, roof ventilators, jointed concrete slab."""
    rnd = seed(v)
    k = K()
    wc = v.get("wall", "#8e9399")
    skin = M(wc, 0.38, 0.55)
    rib = M(shade(wc, 0.78), 0.4, 0.55)
    endm = M(shade(wc, 0.92), 0.45, 0.4)
    door_m = M(shade(wc, 0.7), 0.5, 0.35)
    dark = M("#2a2d30", 0.6)
    conc = M("#a29e96", 0.9)
    joint = M("#6e6b66", 0.9)
    glass = M(**GLASS)
    white = M("#f2f0ea", 0.45)
    L, R = 16.0, 6.0
    # corrugated skin: radius ripples along X (rings like real corrugated iron)
    bm = k.bm
    nx, na = 128, 40
    rows = []
    for i in range(nx + 1):
        x = -L / 2 + L * i / nx
        rr = R + 0.045 * math.cos(2 * math.pi * i / 4)
        rows.append([bm.verts.new((x, rr * math.cos(math.pi * j / na), rr * math.sin(math.pi * j / na))) for j in range(na + 1)])
    fs = []
    for i in range(nx):
        for j in range(na):
            fs.append(bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j])))
    k._fm(fs, skin, smooth=True)
    for i in range(7):                                             # rib arches (the end ones frame the end walls)
        x = -L / 2 + 0.1 + i * (L - 0.2) / 6
        for j in range(na):
            a0, a1 = math.pi * j / na, math.pi * (j + 1) / na
            am = (a0 + a1) / 2
            rr = R + (0.12 if i in (0, 6) else 0.08)
            c = Vector((x, rr * math.cos(am), rr * math.sin(am)))
            t = Vector((0, -math.sin(am), math.cos(am)))
            nrm = Vector((0, math.cos(am), math.sin(am)))
            k.basis_box(c, Vector((1, 0, 0)), t, nrm, (0.3 if i in (0, 6) else 0.22, rr * (a1 - a0) + 0.01, 0.2 if i in (0, 6) else 0.12), rib)
    sky = M("#dfe9ec", 0.18, 0.15)                                  # translucent skylight sheets in alternate bays
    bay = (L - 0.2) / 6
    for i in (0, 2, 4, 5):
        x = -L / 2 + 0.1 + bay * (i + 0.5)
        for s in (-1, 1):
            for j in range(5):
                a0 = 0.78 + 0.07 * j
                am = a0 + 0.035 if s > 0 else math.pi - a0 - 0.035
                rr = R + 0.07
                c = Vector((x, rr * math.cos(am), rr * math.sin(am)))
                t = Vector((0, -math.sin(am), math.cos(am)))
                nrm = Vector((0, math.cos(am), math.sin(am)))
                k.basis_box(c, Vector((1, 0, 0)), t, nrm, (bay * 0.62, rr * 0.07 + 0.012, 0.03), sky)
            for e in (-1, 1):                                       # sheet edge strips
                am = (0.78 + 0.035 * (1 + e) * 5) if s > 0 else math.pi - (0.78 + 0.035 * (1 + e) * 5)
                c = Vector((x, (R + 0.085) * math.cos(am), (R + 0.085) * math.sin(am)))
                t = Vector((0, -math.sin(am), math.cos(am)))
                nrm = Vector((0, math.cos(am), math.sin(am)))
                k.basis_box(c, Vector((1, 0, 0)), t, nrm, (bay * 0.66, 0.06, 0.035), rib)
    for s in (-1, 1):
        k.box((0, s * (R + 0.05), 0.15), (L + 0.2, 0.45, 0.3), conc, ch=0.03)
    # end walls: semicircle plates, the +X one with doors
    dw, dh = 4.0, 4.3
    # end walls with real openings (were solid plates): the big doorway + two wickets at +X, one wicket at -X
    semi_plate(k, R, L / 2 - 0.15, L / 2 + 0.02, [(-dw + 0.05, dw - 0.05, 0.0, dh), (4.425, 5.375, 0.0, 2.1), (-5.375, -4.425, 0.0, 2.1)], endm)
    semi_plate(k, R, -L / 2 + 0.15, -L / 2 - 0.02, [(1.025, 1.975, 0.0, 2.1)], endm)
    Fd = Face("x", L / 2 + 0.02, 1)
    # two sliding leaves (slide parts, group door), each hung on two rollers: pose {door: 1} rolls them 2.4 m apart
    for s in (-1, 1):
        u0 = s * dw / 2
        Fo = Face("x", L / 2 + 0.24, 1)                             # the leaves hang on an outer track, clear of the wickets
        with lib.part(f"door_{'lr'[s > 0]}", kind="slide", axis=(0, s, 0), lo=0, hi=2.4):
            Fo.box(k, u0, dh / 2 + 0.05, dw - 0.08, dh, 0.0, 0.1, door_m, ch=0.02)
            for i in range(12):
                Fo.box(k, u0, 0.3 + i * 0.35, dw - 0.2, 0.08, 0.1, 0.14, door_m)
            for u in (u0 - dw / 2 + 0.1, u0 + dw / 2 - 0.1):
                Fo.box(k, u, dh / 2 + 0.05, 0.12, dh, 0.1, 0.16, rib)
            Fo.box(k, u0 - s * (dw / 2 - 0.35), 1.2, 0.08, 0.5, 0.14, 0.2, dark)
            Fo.box(k, u0 - s * (dw / 2 - 0.35), 1.2, 0.08, 0.5, -0.06, 0.0, dark)              # inside handle
            for i in range(3):                                      # window strip in each leaf
                Fo.box(k, u0 - 1.1 + i * 1.1, 3.3, 0.8, 0.5, 0.1, 0.13, glass)
                Fo.box(k, u0 - 1.1 + i * 1.1, 3.3, 0.9, 0.6, 0.08, 0.11, white)
            for u in (u0 - 1.6, u0 + 1.6):                          # its rollers
                k.tube(Fo.p(u, 0.25, dh + 0.06), Fo.p(u, 0.35, dh + 0.06), 0.09, rib, seg=12)
    Fd.box(k, 0, dh + 0.25, 2 * dw + 4.8, 0.25, 0.0, 0.47, dark, ch=0.02)          # door track (runs over the slide)
    Fd.box(k, 0, 0.03, 2 * dw + 4.6, 0.06, 0.0, 0.52, dark)
    for j, u in enumerate((-4.9, 4.9)):                             # wicket doors: hinge parts swinging in
        with lib.part(f"door_w{j + 1}", kind="hinge", pivot=Fd.p(u - 0.475, 0.0, 1.05), axis=leaf_axis(Fd), lo=0, hi=95):
            Fd.box(k, u, 1.05, 0.95, 2.1, 0.0, 0.08, door_m, ch=0.02)
            Fd.box(k, u, 1.6, 0.55, 0.5, 0.08, 0.1, glass)
            Fd.box(k, u + 0.32, 1.05, 0.06, 0.18, 0.08, 0.13, dark)
            Fd.box(k, u + 0.32, 1.05, 0.06, 0.18, -0.05, 0.0, dark)
        Fd.box(k, u, 2.2, 1.1, 0.1, 0.0, 0.2, white, ch=0.02)
    for a in (0.62, 0.86, 1.1, 1.34, 1.58, 1.82, 2.06, 2.3, 2.54):  # arch windows above the doors
        u, z = (R - 0.9) * math.cos(a), (R - 0.9) * math.sin(a)
        if z < dh + 0.8:
            continue
        Fd.box(k, u, z, 0.75, 0.55, 0.0, 0.05, glass)
        Fd.box(k, u, z, 0.85, 0.65, -0.01, 0.035, white)
    Fd.box(k, 0, dh + 1.1, 1.8, 0.9, 0.0, 0.06, dark, ch=0.02)
    Fb = Face("x", -L / 2 - 0.02, -1)
    with lib.part("door_back", kind="hinge", pivot=Fb.p(1.5 - 0.475, 0.0, 1.05), axis=leaf_axis(Fb), lo=0, hi=95):
        Fb.box(k, 1.5, 1.05, 0.95, 2.1, 0.0, 0.08, door_m, ch=0.02)
        Fb.box(k, 1.82, 1.05, 0.06, 0.18, 0.08, 0.13, dark)
        Fb.box(k, 1.82, 1.05, 0.06, 0.18, -0.05, 0.0, dark)
    Fb.box(k, 1.5, 2.2, 1.1, 0.1, 0.0, 0.2, white, ch=0.02)
    furnish_workshop(k, L, R, rnd)
    for u in (-2.5, 2.5):
        Fb.box(k, u, 3.0, 1.0, 0.7, 0.0, 0.05, glass)
        Fb.box(k, u, 3.0, 1.1, 0.8, -0.01, 0.035, white)
    # roof ventilators on the crown
    vents = []
    for x in (-4.0, 0.0, 4.0):
        k.tube((x, 0, R - 0.1), (x, 0, R + 0.25), 0.15, rib, seg=12)
        vents.append(lib.lathe([(0.18, 0), (0.3, 0.08), (0.32, 0.25), (0.22, 0.38), (0, 0.42)], (x, 0, R + 0.22), skin, seg=14, smooth=False))
    # slab with expansion joints
    k.box((0, 0, -0.1), (L + 1, 2 * R + 1, 0.2), conc)
    for x in (-4.0, 0.0, 4.0):
        k.box((x, 0, 0.002), (0.05, 2 * R + 0.9, 0.006), joint)
    k.box((0, 0, 0.002), (L + 0.9, 0.05, 0.006), joint)
    bpy.ops.object.text_add(location=Fd.p(0, 0.07, dh + 1.1), rotation=(math.pi / 2, 0, math.pi / 2))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v.get("label", "07"), 0.6, 0.012, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(white)
    return lib.join([t, k.obj("hangar_parts")] + vents, "hangar")


def sentry_box(v):
    """striped sentry box: plinth, corner posts, raised striped panels, open doorway with lintel and emblem, side
    windows, floor board, shelf, pyramid roof with eave trim and finial."""
    a, b = M(v["c1"], 0.42), M(v["c2"], 0.42)
    k = K()
    roofm = M(v.get("roof", "#2e2e30"), 0.45)
    dark = M("#2a2827", 0.8)
    glass = M(**GLASS)
    gold = M("#d9a441", 0.28, 0.85)
    S, H = 0.55, 2.35
    k.box((0, 0, 0.06), (1.3, 1.3, 0.12), M("#77736d", 0.85), ch=0.02)
    # interior (was a dark core box): panelled lining with the doorway and side-window openings, floor, ceiling
    room_shell(k, -S + 0.07, S - 0.07, -S + 0.07, S - 0.07, 0.16, H - 0.06,
               {"front": [(0, 1.08, 0.66, 1.84)], "right": [(0, 1.7, 0.6, 0.45)], "left": [(0, 1.7, 0.6, 0.45)]},
               M(mix(v["c2"], "#c9c1ac", 0.4), 0.7), M("#7a5a3c", 0.85), M(mix(v["c2"], "#d8d2c4", 0.5), 0.8), random.Random(7), plank=0.2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * S, sy * S, H / 2 + 0.07), (0.13, 0.13, H - 0.1), a, ch=0.02)
    # the door leaf is a hinge part on the left jamb, built standing open against the inside of the left wall:
    # (as built = open, the sentry box's usual look); pose {door: 0} swings it 90 degrees shut across the doorway
    with lib.part("door", kind="hinge", pivot=(-0.33, -S + 0.04, 1.08), axis=(0, 0, -1), lo=90, hi=0):
        for i in range(4):                                   # 0.24 .. 1.98: clears the floor and the door head
            k.box((-0.35, -S + 0.04 + 0.33, 0.23 + 0.44 * (i + 0.5)), (0.04, 0.64, 0.42), a if i % 2 == 0 else b, ch=0.008)
        k.uvs((-0.38, -S + 0.04 + 0.58, 1.05), 0.03, gold, seg=8, rings=5)
        k.uvs((-0.32, -S + 0.04 + 0.58, 1.05), 0.03, gold, seg=8, rings=5)
    k.tube((0.22, 0.12, 0.16), (0.22, 0.12, 0.62), 0.02, dark, seg=6)               # stool (clear of the door swing)
    k.tube((0.22, 0.12, 0.62), (0.22, 0.12, 0.66), 0.15, M("#7a5a3c", 0.8), seg=12)
    k.tube((0.22, 0.12, 0.17), (0.22, 0.12, 0.19), 0.13, dark, seg=10)
    k.tube((0.0, 0.0, H - 0.06), (0.0, 0.0, H - 0.2), 0.006, dark, seg=4)            # bulb
    k.uvs((0.0, 0.0, H - 0.24), 0.05, M("#f4efe4", 0.3))
    nb = 8
    for F in (Face("y", S, 1), Face("x", S, 1), Face("x", -S, -1), Face("y", -S, -1)):
        for i in range(nb):
            z0, z1 = 0.12 + i * (H - 0.12) / nb, 0.12 + (i + 1) * (H - 0.12) / nb
            zc = (z0 + z1) / 2
            mm = a if i % 2 == 0 else b
            if F.axis == "y" and F.sign < 0 and zc < 2.0:
                for sgn in (-1, 1):                                  # narrow striped jambs beside the doorway
                    F.box(k, sgn * (S - 0.14), zc, 0.16, z1 - z0 - 0.02, -0.04, 0.03, mm, ch=0.01)
                continue
            if F.axis == "x" and 1.45 < zc < 1.95:
                for sgn in (-1, 1):
                    F.box(k, sgn * (S - 0.1), zc, 0.08, z1 - z0 - 0.02, -0.04, 0.03, mm, ch=0.01)
                continue
            F.box(k, 0, zc, 2 * S - 0.12, z1 - z0 - 0.02, -0.04, 0.03, mm, ch=0.012)
    for F in (Face("x", S, 1), Face("x", -S, -1)):                  # side windows
        F.box(k, 0, 1.7, 0.6, 0.45, -0.04, -0.02, glass)
        for s in (-1, 1):
            F.box(k, s * 0.33, 1.7, 0.06, 0.55, -0.04, 0.04, b)
            F.box(k, 0, 1.7 + s * 0.25, 0.72, 0.06, -0.04, 0.04, b)
        F.box(k, 0, 1.7, 0.04, 0.45, -0.035, 0.0, b)
    Fd = Face("y", -S, -1)
    Fd.box(k, 0, 2.0, 2 * S + 0.04, 0.12, -0.04, 0.06, b, ch=0.015)          # lintel + emblem
    k.ring(Fd.p(0, 0.08, 2.17), (0, -1, 0), 0.0001, 0.13, 0.04, a, seg=18)
    k.ring(Fd.p(0, 0.11, 2.17), (0, -1, 0), 0.06, 0.09, 0.03, gold, seg=18)
    k.box((0, S - 0.22, 1.1), (2 * S - 0.25, 0.28, 0.05), b)                     # shelf on the back wall + logbook + mug
    k.box((-0.15, S - 0.24, 1.14), (0.24, 0.18, 0.03), M("#2f4a6a", 0.7))
    k.tube((0.12, S - 0.22, 1.125), (0.12, S - 0.22, 1.21), 0.035, M("#e9e4da", 0.4), seg=8)
    k.box((0, 0, 0.14), (2 * S - 0.2, 2 * S - 0.2, 0.04), M("#7a5a3c", 0.85))
    k.box((0, 0, H + 0.1), (2 * S + 0.26, 2 * S + 0.26, 0.1), b, ch=0.02)
    for F in (Face("y", -S - 0.13, -1), Face("y", S + 0.13, 1), Face("x", S + 0.13, 1), Face("x", -S - 0.13, -1)):
        F.box(k, 0, H + 0.1, 2 * S + 0.3, 0.06, -0.01, 0.025, a)                   # fascia stripe
        for i in range(7):                                                          # rafter tails under the eave
            F.box(k, -S + 0.08 + i * (2 * S - 0.16) / 6, H + 0.02, 0.05, 0.07, -0.16, 0.0, a)
    rf = lib.cyl(1.0, 0.55, (0, 0, H + 0.42), roofm, seg=4, bevel=0.015, r2=0.06)
    rf.rotation_euler = (0, 0, math.pi / 4)
    for sx in (-1, 1):                                                             # hip ridge caps
        for sy in (-1, 1):
            k.tube((0, 0, H + 0.68), (sx * 0.69, sy * 0.69, H + 0.16), 0.025, b, seg=8)
    k.cone((0, 0, H + 0.715), 0.075, 0.045, 0.07, b, seg=12)                    # finial: collar, ball, spike
    k.uvs((0, 0, H + 0.78), 0.06, gold, seg=12, rings=8)
    k.cone((0, 0, H + 0.86), 0.022, 0.0, 0.1, gold, seg=8)
    k.box((0, -S + 0.02, 0.14), (2 * S - 0.16, 0.12, 0.04), M("#7a5a3c", 0.85), ch=0.01)       # threshold step
    k.box((0.24, S - 0.12, 1.4), (0.14, 0.07, 0.22), dark, ch=0.015)             # field telephone + handset
    k.tube((0.19, S - 0.17, 1.47), (0.29, S - 0.17, 1.47), 0.02, dark, seg=6)
    for sx in (-1, 1):                                                            # base bolts on the plinth
        for sy in (-1, 1):
            k.cone((sx * 0.6, sy * 0.6, 0.125), 0.025, 0.025, 0.02, M("#3a3c3e", 0.35, 0.8), seg=6)
    return lib.join([rf, k.obj("sentry_parts")], "sentry")


def furnish_station(k, x0, x1, y0, y1, z0, z1, rnd, wc, lit=False, px=1.35, stove_xy=None):
    """country station: waiting room (x < px) with slatted benches, timetable, wall clock and notice board; a partition
    with the ticket window (grille, counter shelf) and an office door (hinge part); ticket office with a desk, chair,
    ticket rack, safe and stove under the chimney; ceiling lamps"""
    wood, leg = M("#8a6a44", 0.72), M("#3a2c22", 0.7)
    part_m = M(mix(wc, "#efe6d2", 0.55), 0.8)
    iron = M("#1e2124", 0.45, 0.6)
    t = 0.08
    # partition wall at x = px: ticket window (y -0.45..0.45, z0+1.0..1.7) and an office door (y 1.0..1.85, h 2.05)
    wy0, wy1, wz0, wz1 = -0.45, 0.45, z0 + 1.0, z0 + 1.7
    dy0, dy1, dh = 1.0, 1.85, 2.05
    for ya, yb_, za, zb_ in ((y0, wy0, z0, z1), (wy1, dy0, z0, z1), (dy1, y1, z0, z1), (wy0, wy1, z0, wz0), (wy0, wy1, wz1, z1), (dy0, dy1, z0 + dh, z1)):
        k.box((px, (ya + yb_) / 2, (za + zb_) / 2), (t, yb_ - ya, zb_ - za), part_m)
    k.box((px - 0.18, 0.0, wz0 - 0.02), (0.32, 1.1, 0.04), wood)                                    # counter shelf
    for i in range(7):                                                                              # grille bars
        k.tube((px - 0.01, wy0 + 0.11 * (i + 1), wz0), (px - 0.01, wy0 + 0.11 * (i + 1), wz1), 0.008, M("#c9a24a", 0.3, 0.8), seg=4)
    k.box((px - 0.06, 0.0, wz1 + 0.12), (0.03, 0.9, 0.18), M("#1d2f4f", 0.5))                       # TICKETS board
    k.box((px - 0.08, 0.0, wz1 + 0.12), (0.01, 0.7, 0.06), M("#efe6d2", 0.5))
    with lib.part("door_office", kind="hinge", pivot=(px, dy0 + 0.02, z0 + dh / 2), axis=(0, 0, 1), lo=0, hi=90):
        k.box((px, (dy0 + dy1) / 2, z0 + dh / 2), (0.045, dy1 - dy0 - 0.04, dh - 0.02), M(shade(wc, 0.8), 0.5))
        k.uvs((px - 0.04, dy1 - 0.12, z0 + 1.0), 0.03, M("#d9a441", 0.28, 0.85))
    # waiting room: two benches along the back wall, one along the left wall, timetable, clock, notice board
    for x in (x0 + 1.3, x0 + 3.05):
        bench(k, x, y1 - 0.3, z0, 1.6, "x", wood, leg, back=1)
    bench(k, x0 + 0.3, -0.2, z0, 1.6, "y", wood, leg, back=-1)
    clock(k, (x0 + 3.6, y1 - 0.02, z0 + 2.45), "-y", 0.22, M("#fbfaf5", 0.4), iron, iron, iron)
    k.box((x0 + 3.6, y1 - 0.02, z0 + 1.75), (0.7, 0.03, 0.9), M("#2a3a2a", 0.8))                    # timetable
    for i in range(6):
        k.box((x0 + 3.6, y1 - 0.04, z0 + 2.05 - i * 0.12), (0.55, 0.01, 0.03), M("#efe6d2", 0.6))
    k.box((x0 + 0.95, y1 - 0.02, z0 + 1.95), (0.6, 0.03, 0.45), M("#9a7a52", 0.85))                 # notice board
    for i, c in enumerate(("#f2efe6", "#e9d08a", "#d9e4ee")):
        k.box((x0 + 0.8 + i * 0.16, y1 - 0.04, z0 + 1.95 + 0.05 * (i % 2)), (0.13, 0.01, 0.18), M(c, 0.7))
    # ticket office: desk + chair facing the window, ticket rack, safe, stove
    table(k, px + 0.5, 0.0, z0, 0.6, 1.2, 0.76, wood, leg)
    chair(k, px + 1.05, 0.0, z0, (1, 0), wood, leg)
    k.box((px + 0.45, -0.3, z0 + 0.8), (0.3, 0.25, 0.06), M("#c9a24a", 0.6))                       # cash box
    k.box((x1 - 0.12, -1.0, z0 + 1.6), (0.2, 0.9, 0.7), wood)                                       # ticket rack
    for i in range(6):
        for j in range(3):
            k.box((x1 - 0.21, -1.35 + i * 0.14, z0 + 1.38 + j * 0.2), (0.02, 0.1, 0.12), M(("#e9d08a", "#d98a6a", "#a9c4d8")[j], 0.7))
    k.box((x1 - 0.35, -1.65, z0 + 0.4), (0.55, 0.5, 0.8), M("#2f3a33", 0.4, 0.5))                  # safe
    k.uvs((x1 - 0.35, -1.92, z0 + 0.5), 0.05, M("#c9a24a", 0.3, 0.8))
    if stove_xy:
        stove(k, stove_xy[0], stove_xy[1], z0, z1, lit)
    lamp(k, (x0 + px) / 2, 0.0, z1, lit)
    lamp(k, (px + x1) / 2, 0.0, z1, lit)


def station(v):
    """wooden country depot (reel r1): plank platform with stone edge, board-and-batten walls, recessed sash windows
    with casings, panelled double door with transom, bay window, deep hipped slate roof on brackets with fascia,
    hip caps and finials, name board, brick chimney, lamp, wall clock, bench, timetable board, milk churns.
    Front faces -Y (the track side)."""
    W, D, H, zp = v.get("w", 9.0), 4.6, 3.2, 0.35
    rnd = seed(v)
    k = K()
    wc = v["wall"]
    wall_m = M(wc, 0.62)
    batten = M(shade(wc, 0.88), 0.6)
    trim = M(v.get("trim", "#efe6d2"), 0.42)
    rc = v.get("roof", "#3d4a5e")
    slates = [M(rc, 0.45), M(shade(rc, 1.1), 0.5), M(shade(rc, 0.88), 0.5)]
    under = M(shade(rc, 0.6), 0.85)
    lit = v.get("lit")
    mt = {"glass": M(**LIT) if lit else M(**GLASS), "frame": trim}
    curtain = M("#efe6d6", 0.95)
    planks = [M("#7a5a3c", 0.85), M("#86664a", 0.85), M("#6b4d33", 0.88)]
    stone = M("#b9b3a6", 0.8)
    iron = M("#1e2124", 0.45, 0.6)
    brick = M("#7a4a3a", 0.8)
    snow = M("#f4f7fb", 0.6) if v.get("snow") else None
    dep = 0.14
    z0, z1 = zp, zp + H
    # platform: plank deck, stone edge on the track side, skirting
    y0, y1 = -5.6, 5.0
    k.box((0, (y0 + y1) / 2, zp / 2 - 0.02), (W + 3.0, y1 - y0, zp - 0.04), M("#5a4632", 0.9))
    nb = int((y1 - y0 - 0.5) / 0.3)
    for i in range(nb):
        y = y0 + 0.5 + (i + 0.5) * (y1 - y0 - 0.5) / nb
        x = -W / 2 - 1.5
        while x < W / 2 + 1.45:
            L = min(rnd.uniform(2.0, 3.6), W / 2 + 1.5 - x)
            k.box((x + L / 2, y, zp - 0.03), (L - 0.02, (y1 - y0 - 0.5) / nb - 0.025, 0.06), rnd.choice(planks))
            x += L
    k.box((0, y0 + 0.25, zp - 0.04), (W + 3.0, 0.5, 0.1), stone, ch=0.02)
    k.box((0, y0 + 0.03, zp / 2 - 0.04), (W + 3.0, 0.06, zp - 0.1), stone)
    # walls with real openings + battens
    Ff, Fb = Face("y", -D / 2, -1), Face("y", D / 2, 1)
    Fx = [Face("x", W / 2, 1), Face("x", -W / 2, -1)]
    door = (0.0, z0 + 1.3, 1.5, 2.6)
    front = [door, (-W / 2 + 1.3, z0 + 1.75, 1.0, 1.5)]
    bay = (2.2, 1.8)
    back = [(-2.0, z0 + 1.75, 1.0, 1.5), (2.0, z0 + 1.75, 1.0, 1.5)]
    side = [(0.0, z0 + 1.75, 1.0, 1.5)]
    # interior (was a dark core box): waiting room + ticket office behind a partition with the ticket window
    ix0, ix1, iy0, iy1 = -W / 2 + dep, W / 2 - dep, -D / 2 + dep, D / 2 - dep
    room_shell(k, ix0, ix1, iy0, iy1, z0, z1 - 0.06, {"front": front, "back": back, "right": side, "left": side},
               M(mix(wc, "#efe6d2", 0.7), 0.85), M("#8a6a44", 0.7), M("#f1ebe0", 0.9), rnd,
               boards=[M("#8a6a44", 0.72), M("#7a5c3a", 0.75), M("#957452", 0.7)])
    furnish_station(k, ix0, ix1, iy0, iy1, z0, z1 - 0.06, rnd, wc, lit=bool(lit), px=1.35, stove_xy=(W / 2 - 1.4, 0.8))
    for F, (u0, u1), holes, su in ((Ff, (-W / 2, W / 2), front, None), (Fb, (-W / 2, W / 2), back, None),
                                   (Fx[0], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep)), (Fx[1], (-D / 2, D / 2), side, (-D / 2 + dep, D / 2 - dep))):
        wall(k, F, u0, u1, z0, z1, holes, wall_m, dep, slab_u=su)
        Hs = [(h[0] - h[2] / 2 - 0.16, h[0] + h[2] / 2 + 0.16, h[1] - h[3] / 2 - 0.16, h[1] + h[3] / 2 + 0.24) for h in holes]
        if F is Ff:
            Hs.append((bay[0] - bay[1] / 2, bay[0] + bay[1] / 2, z0, z1))
        u = u0 + 0.15
        while u < u1 - 0.1:
            for a, b in _subtract(z0 + 0.25, z1 - 0.2, [(h[2], h[3]) for h in Hs if h[0] < u < h[1]]):
                F.box(k, u, (a + b) / 2, 0.06, b - a, 0, 0.035, batten)
            u += 0.3
        F.box(k, (u0 + u1) / 2, z0 + 0.12, u1 - u0 + 0.1, 0.24, -0.02, 0.07, trim, ch=0.015)
        F.box(k, (u0 + u1) / 2, z1 - 0.12, u1 - u0 + 0.1, 0.24, -0.02, 0.07, trim, ch=0.015)
        F.box(k, (u0 + u1) / 2, z0 + 1.0, u1 - u0 + 0.06, 0.08, -0.02, 0.06, trim)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box((sx * (W / 2 + 0.02), sy * (D / 2 + 0.02), (z0 + z1) / 2), (0.2, 0.2, H), trim, ch=0.015)
    for F, holes, tag in ((Ff, front[1:], "f"), (Fb, back, "b"), (Fx[0], side, None), (Fx[1], side, None)):
        for i, (u, z, w, h) in enumerate(holes):
            sash(k, F, u, z, w, h, mt, dep, cols=2, curtain=curtain, part=f"window_{tag}{i + 1}" if tag else None)
            casing(k, F, u, z, w, h, trim)
    # double door with transom
    u, zc, w, h = door
    zb = zc - h / 2
    for s in (-1, 1):                         # two leaves: hinge parts on the outer jambs, both swing in (pose {door: 1})
        with lib.part(f"door_{'lr'[s > 0]}", kind="hinge", pivot=Ff.p(u + s * (w / 2 - 0.04), -dep + 0.03, zb + 1.05), axis=leaf_axis(Ff, edge=s),
                      lo=0, hi=95):
            Ff.box(k, u + s * w / 4, zb + 1.05, w / 2 - 0.08, 2.1, -dep + 0.03, -dep + 0.07, M(v.get("door", "#3e5a40"), 0.4), ch=0.01)
            for r in range(2):
                Ff.box(k, u + s * w / 4, zb + 0.45 + r * 0.95, w / 2 - 0.3, 0.7, -dep + 0.07, -dep + 0.095, M(v.get("door", "#3e5a40"), 0.4), ch=0.012)
            k.uvs(Ff.p(u + s * 0.1, -dep + 0.12, zb + 1.05), 0.04, M("#d9a441", 0.28, 0.85))
            k.uvs(Ff.p(u + s * 0.1, -dep + 0.0, zb + 1.05), 0.04, M("#d9a441", 0.28, 0.85))
    Ff.box(k, u, zb + 2.35, w - 0.1, 0.4, -dep + 0.005, -dep + 0.025, mt["glass"])
    Ff.box(k, u, zb + 2.13, w, 0.07, -0.11, -0.03, trim)
    casing(k, Ff, u, zc, w, h, trim, sill=False)
    # bay window
    bx, bw = bay
    by0, bd = -D / 2, 0.75
    k.box((bx, by0 - bd / 2, z0 + 0.45), (bw, bd, 0.9), wall_m, ch=0.02)
    k.box((bx, by0 - bd / 2, z0 + 0.93), (bw + 0.12, bd + 0.1, 0.08), trim, ch=0.015)
    k.box((bx, by0 - bd / 2, z0 + 0.93 + 1.2), (bw - 0.1, bd - 0.05, 1.2), mt["glass"])
    for xx in (bx - bw / 2 + 0.05, bx - 0.3, bx + 0.3, bx + bw / 2 - 0.05):
        k.box((xx, by0 - bd + 0.02, z0 + 1.55), (0.08, 0.08, 1.2), trim)
    for yy in (by0 - bd + 0.02,):
        k.box((bx, yy, z0 + 1.55), (bw, 0.05, 0.05), trim)
    k.box((bx, by0 - bd / 2, z0 + 2.2), (bw + 0.16, bd + 0.16, 0.14), trim, ch=0.015)
    k.box((bx, by0 - bd / 2, z0 + 2.65), (bw, bd, 0.8), wall_m)
    # hipped roof on brackets: underlay body, slates, caps, fascia, finials
    A, B, rh = W / 2 + 1.3, D / 2 + 1.3, 1.6
    ze = z1
    extra = []
    hip_solid(k, A, B, ze, rh, under)
    if snow:
        hip_solid(k, A + 0.06, B + 0.06, ze + 0.07, rh + 0.06, snow)
        for sx in (-1, 1):
            for i in range(20):
                k.ico((-A + 2 * A * (i + 0.5) / 20, sx * (B + 0.06), ze + 0.1), 0.14, snow, sub=1, scale=(1.5, 1.0, 0.6))
        for s in (-1, 1):
            icicles(k, (-A, s * (B + 0.02), ze - 0.05), (A, s * (B + 0.02), ze - 0.05), 22, M("#dff1fb", 0.08), rnd)
    else:
        roof_hip(k, A, B, ze, rh, slates, rnd, tile=(0.44, 0.32), pitch=(0.46, 0.29))
        rl = A - B
        k.tube((-rl, 0, ze + rh + 0.05), (rl, 0, ze + rh + 0.05), 0.11, slates[2], seg=10)
        for sx in (-1, 1):
            for sy in (-1, 1):
                k.tube((sx * rl, 0, ze + rh + 0.05), (sx * (A + 0.04), sy * (B + 0.04), ze + 0.03), 0.1, slates[2], seg=8)
            k.cone((sx * rl, 0, ze + rh + 0.3), 0.07, 0.01, 0.45, iron, seg=8)
            k.uvs((sx * rl, 0, ze + rh + 0.15), 0.09, iron, seg=10, rings=6)
    for s in (-1, 1):
        k.box((0, s * (B + 0.02), ze - 0.06), (2 * A + 0.08, 0.06, 0.2), trim)
        k.box((s * (A + 0.02), 0, ze - 0.06), (0.06, 2 * B + 0.08, 0.2), trim)
    for x in [(-W / 2 + 0.4 + i * (W - 0.8) / 5) for i in range(6)]:          # brackets
        for sy in (-1, 1):
            k.box((x, sy * (D / 2 + 0.55), ze - 0.12), (0.1, 1.1, 0.12), trim)
            beam(k, (x, sy * (D / 2 + 0.03), ze - 0.85), (x, sy * (D / 2 + 1.0), ze - 0.15), 0.08, trim)
    for y in (-D / 2 + 0.5, 0.0, D / 2 - 0.5):
        for sx in (-1, 1):
            k.box((sx * (W / 2 + 0.55), y, ze - 0.12), (1.1, 0.1, 0.12), trim)
            beam(k, (sx * (W / 2 + 0.03), y, ze - 0.85), (sx * (W / 2 + 1.0), y, ze - 0.15), 0.08, trim)
    # name board on two posts at the platform edge side of the roof
    nx = -W / 2 + 2.4
    ny = -B - 0.04
    k.box((nx, ny, ze + 0.5), (4.4, 0.1, 0.84), M("#2c2622", 0.6), ch=0.02)
    k.box((nx, ny - 0.04, ze + 0.5), (4.2, 0.12, 0.7), M("#f2ead6", 0.55), ch=0.02)
    for s in (-1, 1):
        k.box((nx + s * 2.0, ny + 0.06, ze + 0.2), (0.1, 0.1, 0.8), M("#2c2622", 0.6))
    bpy.ops.object.text_add(location=(nx, ny - 0.11, ze + 0.5), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v.get("label", "PINE CREEK"), 0.42, 0.01, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(M("#24201c", 0.5))
    # brick chimney with courses, cap and pots
    cx, cy = W / 2 - 1.4, 0.8
    zs = ze + rh * (1 - max(abs(cy) / B, (abs(cx) - (A - B)) / B))
    ctop = zp + H + 2.1
    k.box((cx, cy, (zs - 0.3 + ctop) / 2), (0.55, 0.55, ctop - zs + 0.3), brick, ch=0.03)
    for i in range(int((ctop - zs) / 0.22)):
        k.box((cx, cy, zs + 0.1 + i * 0.22), (0.59, 0.59, 0.035), M("#c9b8a6", 0.9))
    k.box((cx, cy, ctop + 0.05), (0.75, 0.75, 0.1), stone, ch=0.02)
    k.tube((cx, cy, ctop + 0.1), (cx, cy, ctop + 0.32), 0.12, M("#b5603e", 0.7), seg=12, r2=0.09)
    if snow:
        k.box((cx, cy, ctop + 0.12), (0.76, 0.76, 0.06), snow, ch=0.02)
    # lamp, wall clock, bench, timetable board, milk churns
    lampm = M("#fff0c0", 0.3, emit="#ffd27a", strength=4.0 if lit else 1.5)
    lx = -W / 2 + 0.6
    k.tube(Ff.p(lx, -0.02, 2.95), Ff.p(lx, 0.4, 2.95), 0.025, iron, seg=6)
    P = [lib.lathe([(0.0, 0.0), (0.12, 0.02), (0.15, 0.2), (0.1, 0.32), (0.0, 0.36)], Ff.p(lx, 0.4, 2.62), lampm, seg=16)]
    k.cone(Ff.p(lx, 0.4, 3.02), 0.18, 0.03, 0.12, iron, seg=10)
    clock(k, Ff.p(-1.45, 0.0, z0 + 2.65), "-y", 0.24, M("#fbfaf5", 0.4), iron, iron, iron)
    bxn = -1.9
    for s in (-1, 1):
        k.box(Ff.p(bxn + s * 0.75, 0.35, zp + 0.22), (0.06, 0.4, 0.44), iron)
    for i in range(3):
        k.box(Ff.p(bxn, 0.2 + i * 0.13, zp + 0.46), (1.8, 0.11, 0.04), planks[1], ch=0.008)
    for i in range(2):
        k.box(Ff.p(bxn, 0.05, zp + 0.66 + i * 0.16), (1.8, 0.04, 0.11), planks[1], ch=0.008)
    Ff.box(k, -2.95, z0 + 1.6, 0.7, 0.9, 0.0, 0.05, M("#2c2622", 0.6), ch=0.01)
    Ff.box(k, -2.95, z0 + 1.6, 0.58, 0.78, 0.05, 0.07, M("#f2ead6", 0.6))
    churn = M("#c9ccd0", 0.3, 0.85)
    for i, (x, yy) in enumerate(((W / 2 - 0.4, -3.0), (W / 2 - 0.05, -3.25), (W / 2 + 0.3, -2.95))):
        P.append(lib.lathe([(0.2, 0), (0.2, 0.5), (0.13, 0.62), (0.11, 0.72), (0.14, 0.74), (0.14, 0.8), (0, 0.82)], (x, yy, zp), churn, seg=14))
    # cast-iron platform lamps (reel r1) and a wooden baggage cart
    post = M("#1f3a30", 0.4, 0.5)
    for lxp in (-W / 2 - 0.8, W / 2 + 0.9):
        lyp = y0 + 0.75
        P.append(lib.lathe([(0.2, 0), (0.2, 0.12), (0.15, 0.18), (0.15, 0.32), (0.08, 0.42), (0.065, 2.7), (0.09, 2.78),
                            (0.09, 2.84), (0.05, 2.9), (0, 2.92)], (lxp, lyp, zp), post, seg=12))
        k.box((lxp, lyp, zp + 2.62), (0.7, 0.05, 0.05), post)                          # ladder bar
        k.cone((lxp, lyp, zp + 3.06), 0.15, 0.2, 0.3, lampm, seg=4, rot=(0, 0, math.pi / 4), smooth=False)
        for sx_ in (-1, 1):
            for sy_ in (-1, 1):
                k.tube((lxp + sx_ * 0.12, lyp + sy_ * 0.12, zp + 2.92), (lxp + sx_ * 0.16, lyp + sy_ * 0.16, zp + 3.22), 0.015, post, seg=4)
        k.cone((lxp, lyp, zp + 3.3), 0.27, 0.03, 0.18, post, seg=4, rot=(0, 0, math.pi / 4), smooth=False)
        k.uvs((lxp, lyp, zp + 3.42), 0.05, post, seg=8, rings=5)
        if snow:
            k.cone((lxp, lyp, zp + 3.36), 0.2, 0.04, 0.1, snow, seg=8)
    cxp, cyp = 2.4, -4.0                                                               # baggage cart
    for i in range(5):
        k.box((cxp - 0.64 + i * 0.32, cyp, zp + 0.62), (0.3, 0.9, 0.05), rnd.choice(planks), ch=0.008)
    for sy_ in (-1, 1):
        k.box((cxp, cyp + sy_ * 0.42, zp + 0.56), (1.7, 0.08, 0.1), planks[2], ch=0.01)
        k.box((cxp - 0.2, cyp + sy_ * 0.44, zp + 0.78), (1.3, 0.04, 0.3), planks[1], ch=0.008)
        c = (cxp + 0.1, cyp + sy_ * 0.52, zp + 0.34)
        k.ring(c, (0, 1, 0), 0.27, 0.34, 0.06, iron, seg=20)
        k.tube((c[0], c[1] - 0.05, c[2]), (c[0], c[1] + 0.05, c[2]), 0.06, iron, seg=10)
        for a in range(8):
            ang = a * math.pi / 4
            k.box((c[0] + math.cos(ang) * 0.14, c[1], c[2] + math.sin(ang) * 0.14), (0.28, 0.03, 0.035), planks[2], rot=(0, -ang, 0))
    k.tube((cxp - 0.85, cyp, zp + 0.58), (cxp - 1.35, cyp, zp + 1.05), 0.03, iron, seg=6)       # handle + legs
    k.tube((cxp - 1.35, cyp - 0.22, zp + 1.05), (cxp - 1.35, cyp + 0.22, zp + 1.05), 0.03, iron, seg=6)
    for sy_ in (-1, 1):
        k.tube((cxp - 0.75, cyp + sy_ * 0.38, zp + 0.55), (cxp - 0.75, cyp + sy_ * 0.38, zp), 0.025, iron, seg=6)
    for j, (dx, dz, sz) in enumerate(((-0.35, 0.82, (0.6, 0.42, 0.34)), (0.3, 0.8, (0.5, 0.36, 0.3)), (-0.3, 1.16, (0.42, 0.32, 0.28)))):
        k.box((cxp + dx, cyp, zp + dz), sz, M(("#7a4a2a", "#3f5a6e", "#8a6a3a")[j], 0.6), ch=0.03)                       # trunks
        k.box((cxp + dx, cyp, zp + dz + sz[2] / 2 + 0.005), (sz[0] * 0.5, sz[1] + 0.01, 0.02), M("#d9a441", 0.28, 0.85))
    P += extra
    P.append(t)
    P.append(k.obj("station_parts"))
    return lib.join(P, "station")



BUILDINGS = {
    "house_dutch_brick": (townhouse, dict(wall="#9a3d2e", awning="#2f5fa8", sign="KAAS", board="#1d2f4f", tags=["day", "town", "golden"], what="Dutch brick townhouse, white windows, front gable")),
    "house_dutch_brown": (townhouse, dict(wall="#7a4b33", floors=4, gable="neck", door="#7a2a22", awning="#2f5fa8", sign="BOEKEN", board="#2a2320", tags=["day", "town", "city"], what="tall brown brick townhouse")),
    "house_dutch_cream": (townhouse, dict(wall="#e1cfa2", roof="#7a3a2a", awning="#c9402e", gable="bell", door="#7a2a22", tags=["day", "town", "street"], what="cream townhouse with red shop awning")),
    "house_dutch_white_lit": (townhouse, dict(wall="#e2ddd2", paint=True, frame="#33493d", lit=True, gable="neck", roof="#2f3436", tags=["night", "dusk", "town"], what="white townhouse at night, warm lit windows")),
    "house_dutch_snow": (townhouse, dict(wall="#8e4b35", snow=True, lit=True, tags=["snow", "winter", "town"], what="brick townhouse with snow on the roof")),
    "town_hall_brick": (town_hall, dict(wall="#a65640", tags=["day", "town", "golden"], what="brick town hall with white trim and clock tower")),
    "town_hall_night": (town_hall, dict(wall="#8e3e2c", lit=True, tags=["night", "town"], what="town hall at night, lit windows")),
    "supermarket_red": (shop, dict(band="#d22e2a", style="super", label="SUPERMARKET", tags=["day", "town", "parking"], what="supermarket with red sign band")),
    "shop_green_market": (shop, dict(band="#2f7a45", style="market", label="MARKET", w=10.0, tags=["day", "street"], what="small green market shop")),
    "shop_night_bar": (shop, dict(band="#2a2a6a", style="bar", label="BAR", w=8.0, lit=True, wall="#3a3a44", tags=["night", "city", "neon"], what="night bar, lit window")),
    "cabin_log": (cabin, dict(tags=["day", "forest", "camp"], what="log cabin with stone chimney")),
    "cabin_log_snow_lit": (cabin, dict(snow=True, lit=True, tags=["snow", "winter", "night", "dusk"], what="snowy log cabin, warm lit window")),
    "house_red_wood": (wood_house, dict(wall="#a5302a", tags=["day", "countryside", "farm"], what="red Scandinavian wooden house, white trim")),
    "house_red_wood_snow": (wood_house, dict(wall="#a5302a", snow=True, lit=True, tags=["snow", "winter"], what="red wooden house with snowy roof")),
    "house_yellow_wood": (wood_house, dict(wall="#e2b84a", door="#7a2a22", tags=["day", "countryside", "golden"], what="yellow wooden house")),
    "barracks_wood": (barracks, dict(tags=["day", "camp", "pow"], what="long wooden barracks hut with green shutters")),
    "barracks_grey": (barracks, dict(wall="#6a6a64", shutter="#6a3a2a", tags=["day", "camp", "winter"], what="grey barracks hut")),
    "watchtower_wood": (tower, dict(tags=["day", "camp", "dusk"], what="wooden guard tower with ladder")),
    "watchtower_lamp": (tower, dict(lamp=True, wood="#4e3a28", tags=["night", "dusk", "camp", "escape"], what="guard tower with a searchlight")),
    "station_wood_blue": (station, dict(wall="#5a7a9a", roof="#3a4658", tags=["day", "railway", "station", "countryside"], what="wooden country railway station, blue boards, name board 'PINE CREEK'")),
    "station_wood_red": (station, dict(wall="#9a3a2a", roof="#3a3430", label="RED HILL", tags=["day", "railway", "station", "golden"], what="red wooden railway station, name board 'RED HILL'")),
    "station_wood_snow": (station, dict(wall="#6a4a3a", roof="#3a3430", snow=True, lit=True, label="NORTH PASS", tags=["snow", "winter", "railway", "station", "dusk"], what="snowy wooden station at dusk, lit windows")),
    "hangar_grey": (hangar, dict(tags=["day", "airfield", "base"], what="arched metal hangar")),
    "hangar_green": (hangar, dict(wall="#5d6a4a", tags=["day", "airfield", "military"], what="olive arched hangar")),
    "sentry_box_czech": (sentry_box, dict(c1="#1d1d1f", c2="#f2f2f2", roof="#c8302a", tags=["border", "day"], what="striped border sentry box")),
    "sentry_box_red": (sentry_box, dict(c1="#c8302a", c2="#f2f2f2", tags=["border", "palace"], what="red and white sentry box")),
}


FAMILIES = {"buildings": BUILDINGS}
WORDS = {"hill": ["hill", "hills", "forest", "woods", "pahadi"], "treeline": ["trees", "forest", "woods", "jungle"], "pine": ["pine", "tree", "forest", "fir", "jungle"], "tree": ["tree", "trees", "ped", "forest"], "bush": ["bush", "shrub", "jhaadi"],
         "rock": ["rock", "stone", "boulder", "pathar"], "mound": ["mound", "heap", "pile", "snow", "dirt"], "mountain": ["mountain", "mountains", "hills", "pahad"],
         "cloud": ["cloud", "clouds", "badal", "sky"], "grass": ["grass", "ghaas", "field"], "house": ["house", "home", "building", "ghar"],
         "town": ["town hall", "hall", "clock tower", "city hall"], "supermarket": ["supermarket", "store", "shop"], "shop": ["shop", "store", "market", "bar", "dukaan"],
         "cabin": ["cabin", "hut", "lodge"], "barracks": ["barracks", "hut", "camp", "prison camp"], "watchtower": ["tower", "watchtower", "guard tower"],
         "hangar": ["hangar", "shed", "airfield"], "sentry": ["sentry box", "guard post", "checkpoint"], "lamp": ["lamp", "street light", "lamppost"],
         "telegraph": ["pole", "telegraph", "wires"], "traffic": ["traffic light", "signal"], "bench": ["bench"], "border": ["barrier", "border", "checkpoint", "boom"],
         "flag": ["flag", "jhanda"], "fence": ["fence", "wire", "barbed wire"], "rail": ["track", "tracks", "railway", "rail", "signal"], "station": ["station", "depot", "railway station", "platform"], "mailbox": ["mailbox", "letter box", "post"],
         "hydrant": ["hydrant"], "bunting": ["flags", "bunting", "decorations"]}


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
            words = WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
