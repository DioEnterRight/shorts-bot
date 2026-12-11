"""SEA family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_sea.py -- [--only ids] [--preview DIR]
Reel-quality boats: every hull is one lofted closed shell (stations along X, bow +X) built straight into bmesh: clinker
strakes with real laps (row boats), painted waterline / boot-top / sheer stripes on rows at fixed heights (fishing boat,
warship), bulwarks + cambered deck, raked stem. Details (ribs, thwarts, rails, portholes, turrets, nets...) are swept
ribbons / tubes / lathes on top. X = length (bow +X), Y = beam, Z = up; floor origin = the keel (lib.export).
"""

import contextlib
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import lib
from mathutils import Vector

M = lib.mat
PI, HP = math.pi, math.pi / 2
R90X, R90Y = (HP, 0, 0), (0, HP, 0)
DARK, STEEL, GLASS = dict(color="#24262a", rough=0.6, metal=0.3), dict(color="#b9bcc0", rough=0.3, metal=0.9), dict(color="#101b27", rough=0.08, metal=0.1)
BRASS = dict(color="#d4a24a", rough=0.3, metal=0.85)
TINT = dict(color="#5a7489", rough=0.06, metal=0.6)  # window glass: blue-grey, mirror-smooth -> catches the sky
SHINE = dict(color="#dcebf3", rough=0.08)  # painted-on sky highlight streak on window glass


def lamp_mat(col, tags, strength=1.2):
    """navigation / search light lens: glowing only on dusk / night variants (a day lamp blooms into a white blob)"""
    if any(t in tags for t in ("dusk", "night")):
        return M(col, 0.15, emit=col, strength=strength)
    return M(col, 0.1)


def text(s, loc, rot, size, m, ext=0.01):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = s, size, ext, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(m)
    return t


def sstep(a, b, x):
    """smoothstep from a (0) to b (1); a > b allowed (ramps toward smaller x)"""
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---------------- bmesh builder: ribbons, tubes, raw faces (one object, many parts) ----------------
class B(lib.Bm):
    def v(self, co):
        return self.bm.verts.new(co)

    def face(self, vs, m, smooth=False):
        f = self.bm.faces.new(vs)
        f.material_index = self._mi(m)
        f.smooth = smooth
        return f

    def ribbon(self, pts, up, w, h, m, caps=True, center=False, smooth=True):
        """rectangle swept along a polyline: w across (T x up), h along up (from the line outward, or centred).
        up / w may be one value or one per point. Long faces smooth, the 4 long edges sharp: crisp planks and rails."""
        P = [Vector(p) for p in pts]
        n = len(P)
        U = [Vector(up[i]) for i in range(n)] if isinstance(up, list) else [Vector(up)] * n
        W = w if isinstance(w, (list, tuple)) else [w] * n
        rings = []
        for i in range(n):
            T = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            S = T.cross(U[i]).normalized()
            Up = S.cross(T).normalized()
            c = P[i] - Up * (h / 2) if center else P[i]
            s = S * (W[i] / 2)
            rings.append([self.v(c - s), self.v(c + s), self.v(c + s + Up * h), self.v(c - s + Up * h)])
        for a, b in zip(rings, rings[1:]):
            for k in range(4):
                self.face((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]), m, smooth)
        if caps:
            self.face(rings[0], m)
            self.face(list(reversed(rings[-1])), m)
        if smooth:
            for a, b in zip(rings, rings[1:]):
                for k in range(4):
                    e = self.bm.edges.get((a[k], b[k]))
                    if e:
                        e.smooth = False
            for r in (rings[0], rings[-1]):
                for k in range(4):
                    e = self.bm.edges.get((r[k], r[(k + 1) % 4]))
                    if e:
                        e.smooth = False

    def tube(self, pts, r, m, seg=8, caps=True):
        """round tube along a polyline (rails, masts, ropes, davits, oar shafts); r one value or one per point"""
        P = [Vector(p) for p in pts]
        n = len(P)
        Rr = r if isinstance(r, (list, tuple)) else [r] * n
        rings, N = [], None
        for i in range(n):
            T = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            if N is None:
                a = Vector((0, 0, 1)) if abs(T.z) < 0.9 else Vector((1, 0, 0))
                N = T.cross(a).normalized()
            else:
                N = (N - T * N.dot(T)).normalized()
            Bn = T.cross(N)
            rings.append([self.v(P[i] + (N * math.cos(2 * PI * k / seg) + Bn * math.sin(2 * PI * k / seg)) * Rr[i]) for k in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                self.face((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]), m, True)
        if caps:
            self.face(rings[0], m)
            self.face(list(reversed(rings[-1])), m)

    def prism(self, poly, d, m, smooth=False):
        """flat polygon (list of 3D points) extruded by vector d (transom boards, plates, shields)"""
        a = [self.v(p) for p in poly]
        b = [self.v(Vector(p) + Vector(d)) for p in poly]
        self.face(a, m)
        self.face(list(reversed(b)), m)
        n = len(a)
        for k in range(n):
            self.face((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]), m, smooth)

    def obj(self, name):
        # an edge between a flat and a smooth face is a crease: keep it sharp (no dark smoothing smears)
        for e in self.bm.edges:
            fs = e.link_faces
            if len(fs) == 2 and fs[0].smooth != fs[1].smooth:
                e.smooth = False
        return super().obj(name)


def spline(pts, n=6):
    """Catmull-Rom densify (smooth curves for davits, rails, ropes)"""
    P = [Vector(p) for p in pts]
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3))
    out.append(P[-1])
    return [tuple(p) for p in out]


def wrap_text(s, size, m, place, ext=0.008, step=0.035, vstep=None):
    """painted lettering that follows a curved surface: the text is built flat (u right, v up, w out of the face,
    centred), sliced every 'step' across its width (and 'vstep' across its height) so it can bend, then every vertex
    is mapped with place(u, v, w) -> (x, y, z). place must keep the frame right-handed (det > 0) so the winding of
    the flat text still points out of the surface"""
    import bmesh

    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = s, size, ext, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    bm = bmesh.new()
    bm.from_mesh(t.data)
    xs_ = [v.co.x for v in bm.verts]
    ys_ = [v.co.y for v in bm.verts]
    cuts = []
    k = math.floor(min(xs_) / step) + 1
    while k * step < max(xs_):
        cuts.append(((k * step, 0, 0), (1, 0, 0)))
        k += 1
    if vstep:
        k = math.floor(min(ys_) / vstep) + 1
        while k * vstep < max(ys_):
            cuts.append(((0, k * vstep, 0), (0, 1, 0)))
            k += 1
    for co, no in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for v in bm.verts:
        v.co = Vector(place(v.co.x, v.co.y, v.co.z))
    bm.to_mesh(t.data)  # no normal recalc: the cap islands are open, recalc flips some (culled in the kit)
    bm.free()
    t.data.materials.clear()
    t.data.materials.append(m)
    return t


def wflag(b, p, L, Hh, bands, d=1, amp=0.035, waves=1.3, droop=0.025, t=0.012, n=16, u=(0.0, 1.0)):
    """cloth flag flying from the hoist p (top of the hoist edge) toward d*X: a slab whose sideways wave grows from the
    hoist and whose fly droops a little; bands = [(f0, f1, mat), ...] from the top (ensign stripes); u = the part of
    the length to build (a vertical strip or a canton laid over the field with a thicker t)"""
    k = max(2, int(n * (u[1] - u[0]) + 0.5))
    us = [u[0] + (u[1] - u[0]) * i / k for i in range(k + 1)]
    for f0, f1, mm in bands:
        pts = [
            (p[0] + d * L * q, p[1] + amp * math.sin(2 * PI * waves * q - 0.3) * min(1.0, 2.5 * q) + amp * 0.3 * q, p[2] - droop * q * q - Hh * (f0 + f1) / 2)
            for q in us
        ]
        b.ribbon(pts, (0, 0, 1), t, Hh * (f1 - f0), mm, center=True)


# ---------------- hull loft ----------------
class Hull:
    """one hull shape: beam(x) half-beam at the sheer, keel(x) / sheer(x) heights, vee(x) 0 round .. 1 V section,
    rake(x, s) fore/aft lean of the stem / transom (s = 0 keel .. 1 sheer)"""

    def __init__(self, beam, keel, sheer, vee, rake=lambda x, s: 0.0, top=None):
        self.beam, self.keel, self.sheer, self.vee, self.rake, self._top = beam, keel, sheer, vee, rake, top

    def top(self, x):
        """deck-edge height: the shape sheer, or a raised forecastle carried up vertically from the shape (same section
        below the break, so the hull side stays continuous)"""
        return max(self._top(x), self.sheer(x)) if self._top else self.sheer(x)

    def sec(self, x, phi):
        Bm_, zk, zs, v = self.beam(x), self.keel(x), self.sheer(x), self.vee(x)
        u = phi / HP
        return Bm_ * ((1 - v) * math.sin(phi) + v * u), zk + (zs - zk) * ((1 - v) * (1 - math.cos(phi)) + v * u)

    def nrm(self, x, phi):
        e = 1e-3
        y1, z1 = self.sec(x, max(phi - e, 0.0))
        y2, z2 = self.sec(x, min(phi + e, HP))
        l = math.hypot(y2 - y1, z2 - z1) or 1.0
        return (z2 - z1) / l, -(y2 - y1) / l

    def phi_z(self, x, z):
        lo, hi = 0.0, HP
        for _ in range(40):
            mid = (lo + hi) / 2
            if self.sec(x, mid)[1] < z:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2

    def phi_y(self, x, y):
        lo, hi = 0.0, HP
        for _ in range(40):
            mid = (lo + hi) / 2
            if self.sec(x, mid)[0] < y:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2

    def pt(self, x, phi, off=0.0):
        """starboard point at station x, section angle phi, offset 'off' along the outward normal -> (x, y, z)"""
        y, z = self.sec(x, phi)
        ny, nz = self.nrm(x, phi)
        y, z = y + ny * off, z + nz * off
        zk, zs = self.keel(x), self.sheer(x)
        return (x + self.rake(x, min(1.0, max(0.0, (z - zk) / max(zs - zk, 1e-6)))), max(y, 0.0) if phi < 1e-6 else y, z)

    def y_at(self, x, z, off=0.0):
        """half-breadth of the (offset) surface at height z"""
        return self.pt(x, self.phi_z(x, z), off)[1]

    def y_off(self, x, z, off):
        """half-breadth of the offset surface at exactly height z (y_at offsets a base point, so its z drifts)"""
        lo, hi = 0.0, HP
        for _ in range(40):
            mid = (lo + hi) / 2
            if self.pt(x, mid, off)[2] < z:
                lo = mid
            else:
                hi = mid
        return self.pt(x, (lo + hi) / 2, off)[1]


def ring(O, I):
    """closed station ring from the starboard outer list O (keel -> top) and inner list I (top -> centreline y=0);
    items (x, y, z, mat, flat); mat/flat belong to the segment from that point to the next one"""
    R = list(O) + list(I)
    c = R[-1]
    R[-1] = (c[0], c[1], c[2], I[-2][3], I[-2][4])
    for k in range(len(I) - 2, -1, -1):
        x, y, z = I[k][:3]
        m, f = (I[k - 1][3], I[k - 1][4]) if k >= 1 else (O[-1][3], O[-1][4])
        R.append((x, -y, z, m, f))
    for k in range(len(O) - 1, 0, -1):
        x, y, z = O[k][:3]
        R.append((x, -y, z, O[k - 1][3], O[k - 1][4]))
    return R


def loft(b, rings, flat_bands=(), caps=(None, None)):
    """connect same-length station rings with quads (material per segment); caps = (stern mat, bow mat) or None"""
    V = [[b.v(p[:3]) for p in R] for R in rings]
    for i in range(len(rings) - 1):
        va, vb, ra = V[i], V[i + 1], rings[i]
        n = len(va)
        for k in range(n):
            k2 = (k + 1) % n
            band = i in flat_bands and (abs(ra[k][2] - rings[i + 1][k][2]) > 1e-3 or abs(ra[k2][2] - rings[i + 1][k2][2]) > 1e-3)
            b.face((va[k], va[k2], vb[k2], vb[k]), ra[k][3], smooth=not (ra[k][4] or band))
    if caps[0]:
        b.face(list(reversed(V[0])), caps[0])
    if caps[1]:
        b.face(V[-1], caps[1])
    return V


def stations(x0, x1, n, p=1.0):
    """station xs from stern x0 to bow x1, denser at both ends (cosine)"""
    return [x0 + (x1 - x0) * (1 - math.cos(PI * i / (n - 1))) / 2 for i in range(n)]


def mirror(pts):
    return [(x, -y, z) for x, y, z in pts]


def shade(h, k):
    """hex colour scaled by k (k < 1 darker)"""
    h = h.lstrip("#")
    return "#" + "".join(f"{min(255, int(int(h[i : i + 2], 16) * k)):02x}" for i in (0, 2, 4))


def seams(b, H, zs_, x0, x1, m, below=0.15, step=0.15, w=0.014):
    """plank / plating seam lines: thin ribbons on both hull sides at fixed heights, only where the hull is there"""
    n = int((x1 - x0) / step) + 1
    for z in zs_:
        for s in (1, -1):
            run = []
            for i in range(n + 1):
                x = x0 + (x1 - x0) * i / n
                ok = H.keel(x) + 0.06 < z < H.sheer(x) - below
                if ok:
                    p = H.pt(x, H.phi_z(x, z))
                    run.append((p[0], s * (p[1] + 0.002), z))
                if (not ok or i == n) and len(run) > 1:
                    b.ribbon(run, (0, s, 0), w, 0.005, m, center=True)
                if not ok:
                    run = []


def mix(h1, h2, t):
    """hex colour blended t of the way from h1 to h2"""
    a, c = h1.lstrip("#"), h2.lstrip("#")
    return "#" + "".join(f"{int(int(a[i : i + 2], 16) * (1 - t) + int(c[i : i + 2], 16) * t):02x}" for i in (0, 2, 4))


def side_pt(H, x, z, off):
    """point on the (offset) starboard hull side at height z: the loft surface below the shape sheer, the vertical
    raised-forecastle side above it (H.top > H.sheer)"""
    if z >= H.sheer(x) - 1e-4:
        p = H.pt(x, HP)
        return (p[0], p[1] + off, z)
    lo, hi = 0.0, HP
    for _ in range(36):
        mid = (lo + hi) / 2
        if H.pt(x, mid, off)[2] < z:
            lo = mid
        else:
            hi = mid
    return H.pt(x, (lo + hi) / 2, off)


def vstripe(b, H, x, z0, z1, s, m, w, off=0.003, n=4, h=0.005):
    """vertical ribbon on the hull side from z0 up to z1 at station x (plate butt seams; w a list tapers a streak)"""
    pts = [side_pt(H, x, z0 + (z1 - z0) * i / (n - 1), off) for i in range(n)]
    b.ribbon([(p[0], s * p[1], p[2]) for p in pts], (0, s, 0), w, h, m, center=True)


def plating(b, H, bands, x0, x1, m, pitch=1.6, w=0.016):
    """staggered vertical butt seams between the horizontal plate seams: band j = (z0, z1, xa, xb)"""
    for j, (z0, z1, xa, xb_) in enumerate(bands):
        x = max(x0, xa) + (j % 2) * pitch / 2
        while x < min(x1, xb_):
            if H.keel(x) + 0.06 < z0 and z1 < H.top(x) - 0.04:
                for s in (1, -1):
                    vstripe(b, H, x, z0 + 0.01, z1 - 0.01, s, m, w, n=3)
            x += pitch


# ---------------- row boat (clinker built) ----------------
def rowboat(v):
    """clinker rowing boat (reel v14): lapped strakes (two painted stripes), varnished interior with sawn ribs,
    floorboards, risers, thwarts + stern sheets, cap rails + rubbing strakes, keel/stem, ring rowlocks, oars out
    with painted tips, painter rope coil, bailer"""
    hull, trim, bottom = M(v["hull"], 0.36), M(v["trim"], 0.34), M(v["bottom"], 0.45)
    wood, ribm, seatm = M("#b07a43", 0.62), M("#7d4f29", 0.7), M("#c48d52", 0.6)
    keelm, brass, rope = M("#5e3b1f", 0.72), M(**BRASS), M("#d9c391", 0.9)
    leather, zinc = M("#4a2e1c", 0.82), M("#9aa3a8", 0.32, 0.8)
    L2 = 2.0

    def beam(x):
        t = x / L2
        b = 0.88 * max(0.0, 1 - t**2.3) ** 0.55 if t >= 0 else 0.88 * (1 - 0.42 * (-t) ** 2.6)
        return max(b, 0.028)

    H = Hull(
        beam,
        lambda x: 0.05 + (0.3 * (x / L2) ** 4 if x > 0 else 0.13 * (-x / L2) ** 3),
        lambda x: 0.53 + (0.13 if x > 0 else 0.07) * (x / L2) ** 2,
        lambda x: 0.9 * (x / L2) ** 1.6 if x > 0 else 0.3 * (x / L2) ** 2,
        lambda x, s: 0.15 * sstep(0.78 * L2, L2, x) * s**1.3 - 0.09 * sstep(-0.85 * L2, -L2, x) * s,
    )
    nS, lap, th = 6, 0.022, 0.03
    SC = [bottom, hull, trim, hull, hull, trim]  # two hull strakes together at the bow: room for the name
    xs = stations(-L2, L2, 36)
    R = []
    for x in xs:
        O = []
        for k in range(nS):
            pa, pb = HP * k / nS, HP * (k + 1) / nS
            O.append((*H.pt(x, pa, lap), SC[k], False))
            O.append((*H.pt(x, pb, 0.0), SC[k + 1] if k + 1 < nS else wood, True))
        I = [(*H.pt(x, HP * (1 - j / 8), -th), wood, False) for j in range(9)]
        R.append(ring(O, I))
    b = B()
    loft(b, R, caps=(None, hull))
    # transom board (covers the open stern ring), raked with the hull
    O0 = [p[:3] for p in R[0][: 2 * nS]]
    poly = O0 + mirror(list(reversed(O0)))[:-1]
    b.prism([(x - 0.02, y, z) for x, y, z in poly], (0.05, 0, 0), hull)
    xt = R[0][2 * nS - 1][0]
    b.ribbon([(xt - 0.01, -beam(-L2) - 0.01, H.sheer(-L2)), (xt - 0.01, beam(-L2) + 0.01, H.sheer(-L2))], (0, 0, 1), 0.07, 0.025, wood)
    # keel + stem: one ribbon from the transom along the keel, round the forefoot, up the raked stem
    kp = [(x, 0.0, H.keel(x) - lap) for x in xs[1:-1] if x < L2 * 0.97]
    xb = xs[-1]
    zk, zs = H.keel(xb), H.sheer(xb)
    kp += [(xb + H.rake(xb, s), 0.0, zk + (zs - zk) * s - lap * (1 - s)) for s in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)]
    kp.append((kp[-1][0] + 0.012, 0.0, zs + 0.04))
    ups = []
    for i in range(len(kp)):
        a, c = Vector(kp[max(i - 1, 0)]), Vector(kp[min(i + 1, len(kp) - 1)])
        t = (c - a).normalized()
        ups.append((t.z, 0.0, -t.x))
    b.ribbon(kp, ups, 0.055, 0.035, keelm)
    # gunwale: cap rail (top), rubbing strake (outside, trim), inwale (inside)
    for s in (1, -1):
        top = [(H.pt(x, HP)[0], s * (beam(x) - th / 2), H.sheer(x)) for x in xs[1:-1]]
        b.ribbon(top, (0, 0, 1), th + 0.045, 0.022, wood, center=False)
        rub = [(H.pt(x, HP)[0], s * (beam(x) + 0.002), H.sheer(x) - 0.035) for x in xs[1:-1]]
        b.ribbon(rub, (0, s, 0), 0.05, 0.022, trim, center=True)
        inw = [(H.pt(x, HP)[0], s * (beam(x) - th - 0.004), H.sheer(x) - 0.05) for x in xs[2:-3]]
        b.ribbon(inw, (0, -s, 0), 0.045, 0.018, ribm, center=True)
    # ribs (sawn frames) following the inner skin, keel to gunwale both sides
    for x in [-1.72 + 0.31 * i for i in range(12)]:
        ph = [HP * 0.96 * (1 - j / 7) for j in range(8)]
        side = [H.pt(x, p, -th) for p in ph]
        pts = side + mirror(list(reversed(side)))[1:]
        ups = [(0, -H.nrm(x, p)[0], -H.nrm(x, p)[1]) for p in ph] + [(0, H.nrm(x, p)[0], -H.nrm(x, p)[1]) for p in reversed(ph)][1:]
        b.ribbon(pts, ups, 0.038, 0.024, ribm)
    # floorboards resting on the ribs, risers carrying the thwarts
    floorm = M("#a87442", 0.66)
    for y in (-0.24, 0.0, 0.24):
        fx = [-1.45 + 0.27 * i for i in range(11)]
        pts = [(x, y, H.pt(x, H.phi_y(x, abs(y) + 1e-4), -th)[2] + 0.024) for x in fx]
        b.ribbon(pts, (0, 0, 1), 0.17, 0.018, floorm)
    zseat = 0.37
    for s in (1, -1):
        rx = [-1.75 + 0.3 * i for i in range(12)]
        pts = [
            (H.pt(x, H.phi_z(x, zseat + H.keel(x) - 0.065))[0], s * (H.y_at(x, zseat + H.keel(x) - 0.065, -th) - 0.008), zseat + H.keel(x) - 0.065) for x in rx
        ]
        b.ribbon(pts, (0, -s, 0), 0.05, 0.022, ribm, center=True)

    # seats and decks cut to the inner skin (boards follow the hull curve, nothing pokes through or floats short)
    def board(x0, x1, ztop, t, side=0, wdt=0.2, inset=0.008, n=6):
        xx = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
        out = [(x, H.y_at(x, ztop - t, -th) - inset) for x in xx]
        if side == 0:
            ring_ = [(x, y) for x, y in out] + [(x, -y) for x, y in reversed(out)]
        else:
            ring_ = [(x, side * y) for x, y in out] + [(x, side * (y - wdt)) for x, y in reversed(out)]
        b.prism([(x, y, ztop - t) for x, y in ring_], (0, 0, t), seatm)

    def knee(x, side, ztop, up=0.13, run=0.15, d=0.03):
        yi = H.y_at(x, ztop, -th) - 0.006
        yt = H.y_at(x, ztop + up, -th) - 0.006
        b.prism([(x - d / 2, side * (yi - run), ztop), (x - d / 2, side * yi, ztop), (x - d / 2, side * yt, ztop + up)], (d, 0, 0), wood)

    for xc, wd in ((-0.2, 0.24), (0.78, 0.22)):  # thwarts + hanging knees
        z = zseat + H.keel(xc)
        board(xc - wd / 2, xc + wd / 2, z, 0.04, n=2)
        for s in (1, -1):
            knee(xc, s, z)
    z = zseat + H.keel(-1.6)  # stern sheets (U: transom bench + two side benches)
    board(-1.88, -1.37, z, 0.04, n=4)
    for s in (1, -1):
        board(-1.37, -0.9, z, 0.04, side=s, wdt=0.2, n=4)
        knee(-1.0, s, z, up=0.11, run=0.12)
    zb = zseat + H.keel(1.6) + 0.02  # little bow deck (zb = its mid-thickness)
    board(1.43, 1.86, zb + 0.0175, 0.035, n=4)
    # breasthook at the stem, quarter knees at the transom corners (under the cap rail)
    zh = H.sheer(1.8) - 0.04
    yh = H.y_at(1.66, zh, -th) - 0.005
    b.prism([(1.96, 0.0, zh), (1.66, yh, zh), (1.66, -yh, zh)], (0, 0, 0.03), wood)
    for s in (1, -1):
        zq = H.sheer(-1.9) - 0.04
        y0 = H.y_at(-1.94, zq, -th) - 0.005
        b.prism([(-1.94, s * y0, zq), (-1.94, s * (y0 - 0.2), zq), (-1.72, s * (H.y_at(-1.72, zq, -th) - 0.005), zq)], (0, 0, 0.03), wood)
    # transom-hung rudder on pintles + tiller over the stern sheets. The blade + tiller are a turn part 'rudder' about
    # the raked pintle line (positive = blade to port = steer left); the brass gudgeons + pins stay on the transom
    xle = lambda z: -2.04 - 0.09 * min(1.0, max(0.0, (z - 0.18) / 0.42))
    with lib.part("rudder", kind="turn", pivot=(xle(0.24) - 0.005, 0, 0.24), axis=(xle(0.24) - xle(0.5), 0, -0.26), lo=-35, hi=35):
        rud = [(xle(0.12), 0.12), (xle(0.68), 0.68), (xle(0.68) - 0.1, 0.68), (xle(0.45) - 0.19, 0.42), (xle(0.2) - 0.22, 0.2), (xle(0.12) - 0.15, 0.1)]
        b.prism([(x, -0.016, z) for x, z in rud], (0, 0.032, 0), trim)
        b.prism(
            [(xle(0.6) - 0.005, -0.02, 0.6), (xle(0.68) - 0.005, -0.02, 0.68), (xle(0.68) - 0.1, -0.02, 0.68), (xle(0.6) - 0.09, -0.02, 0.6)],
            (0, 0.04, 0),
            keelm,
        )
        b.tube([(xle(0.68) - 0.045, 0, 0.665), (-1.9, 0, 0.69), (-1.6, 0, 0.715)], [0.024, 0.021, 0.017], wood, seg=10)
        b.uvs((-1.59, 0, 0.716), 0.024, keelm, seg=10, rings=6)
    for zp in (0.24, 0.5):
        b.cube((xle(zp) + 0.015, 0, zp), (0.05, 0.07, 0.035), brass)
        b.cone((xle(zp) - 0.005, 0, zp + 0.03), 0.012, 0.012, 0.1, brass, seg=8)
    o = b.obj("rowhull")
    P = [o]
    # ring rowlocks on brass sockets + oars out (painted tips), leather sleeves at the rowlock. Each ring swivels in its
    # socket about the vertical pin with its oar: turn part 'oar_l' (+y) / 'oar_r' (-y), group oar, positive = blades
    # sweep aft (the drive stroke; the axes are mirrored so one value rows both sides); the oar itself pivots in the
    # ring: nested turn part 'lift_*' (positive = blade lifts out of the water)
    xr = -0.5
    zr = H.sheer(xr) + 0.022
    d = Vector((0.24, 1.0, -0.2)).normalized()
    b2 = B()
    for s, sd in ((1, "l"), (-1, "r")):
        yr = beam(xr) - th / 2
        b2.cone((xr, s * yr, zr + 0.03), 0.02, 0.016, 0.06, brass, seg=10)
        c = Vector((xr, s * yr, zr + 0.095))
        with lib.part(f"oar_{sd}", kind="turn", pivot=tuple(c), axis=(0, 0, s), lo=-35, hi=35, group="oar"):
            P.append(lib.torus(0.045, 0.009, tuple(c), brass, rot=R90X, seg=20, mseg=6))
            with lib.part(f"lift_{sd}", kind="turn", pivot=tuple(c), axis=(s, -0.24, 0), lo=-12, hi=20, group="lift"):
                ds = Vector((d.x, s * d.y, d.z))
                tip = c + ds * ((1.9 - yr) / d.y)
                hand = c - ds * 0.45
                root = tip - ds * 0.62
                b2.tube([hand, hand + ds * 0.13], 0.019, wood, seg=10)
                b2.tube([hand + ds * 0.13, c - ds * 0.12], 0.024, wood, seg=10, caps=False)
                b2.tube([c - ds * 0.12, c + ds * 0.12], 0.03, leather, seg=10)
                b2.tube([c + ds * 0.12, root, root + ds * 0.08], [0.024, 0.021, 0.016], wood, seg=10)
                up = Vector((0, 0, 1))
                b2.ribbon([root, root + ds * 0.42], up, [0.05, 0.14], 0.012, wood, center=True)
                b2.ribbon([root + ds * 0.42, tip], up, 0.14, 0.012, trim, center=True)
    P.append(b2.obj("sockets"))
    # painter: ring bolt on the stem head, rope run down to a coil on the bow deck; bailer by the stern sheets
    xs_ = xs[-1] + H.rake(xs[-1], 0.85)
    P.append(lib.torus(0.035, 0.008, (xs_ + 0.04, 0, H.sheer(xs[-1]) - 0.05), brass, rot=R90X, seg=16, mseg=6))
    for i, (r, z) in enumerate(((0.11, 0.0), (0.095, 0.022), (0.08, 0.042))):
        P.append(lib.torus(r, 0.013, (1.62, 0.05, zb + 0.032 + z), rope, seg=24, mseg=6))
    b3 = B()
    zt = H.sheer(xs[-1])
    b3.tube(
        spline(
            [
                (xs_ + 0.07, 0, zt - 0.085),
                (xs_ + 0.1, 0, zt - 0.01),
                (xs_ + 0.02, 0.03, zt + 0.09),
                (1.92, 0.06, zt + 0.02),
                (1.78, 0.08, zb + 0.06),
                (1.68, 0.1, zb + 0.04),
            ],
            5,
        ),
        0.011,
        rope,
        seg=6,
    )
    P.append(b3.obj("painter"))
    zf = H.pt(-1.3, H.phi_y(-1.3, 0.25), -th)[2] + 0.042
    P.append(
        lib.lathe(
            [(0.0, 0.0), (0.075, 0.0), (0.09, 0.14), (0.094, 0.15), (0.084, 0.15), (0.07, 0.012), (0.0, 0.012)], (-1.3, 0.25, zf), zinc, seg=20, cap=False
        )
    )
    b4 = B()
    b4.tube(spline([(-1.3, 0.16, zf + 0.15), (-1.3, 0.2, zf + 0.25), (-1.3, 0.3, zf + 0.25), (-1.3, 0.34, zf + 0.15)], 4), 0.006, zinc, seg=6)
    # grab line: rope festoons along both sides under the rubbing strake, brass eyes at each hitch
    for s in (1, -1):
        hx = [-1.55 + 0.38 * i for i in range(7)]  # stops short of the bow quarters (the name)
        pts = []
        for i, x in enumerate(hx):
            zh = H.sheer(x) - 0.06
            pts.append((x, s * (beam(x) + 0.018), zh))
            b4.uvs((x, s * (beam(x) + 0.012), zh), 0.016, brass, seg=8, rings=4)
            if i + 1 < len(hx):
                xm_ = (x + hx[i + 1]) / 2
                pts.append((xm_, s * (H.y_at(xm_, H.sheer(xm_) - 0.15) + 0.02), H.sheer(xm_) - 0.14))
        b4.tube(spline(pts, 3), 0.01, rope, seg=6)
    # grapnel anchor lying on the floorboards in the bow, its rope to the coil
    ga = (1.0, -0.2, H.pt(1.0, H.phi_y(1.0, 0.2), -th)[2] + 0.06)
    b4.tube([(ga[0] - 0.16, ga[1], ga[2]), (ga[0] + 0.12, ga[1], ga[2])], 0.014, keelm, seg=8)
    for k in range(4):
        a = HP * k + 0.4
        cy, cz = math.cos(a), math.sin(a) * 0.5
        b4.tube(
            spline(
                [
                    (ga[0] + 0.11, ga[1], ga[2]),
                    (ga[0] + 0.16, ga[1] + 0.07 * cy, ga[2] + 0.07 * cz),
                    (ga[0] + 0.12, ga[1] + 0.11 * cy, ga[2] + 0.11 * cz),
                    (ga[0] + 0.07, ga[1] + 0.11 * cy, ga[2] + 0.1 * cz),
                ],
                3,
            ),
            0.011,
            keelm,
            seg=6,
        )
    b4.tube(
        spline([(ga[0] - 0.19, ga[1], ga[2]), (ga[0] - 0.05, ga[1] + 0.12, ga[2] - 0.01), (1.45, 0.02, zb + 0.03), (1.6, 0.03, zb + 0.04)], 4),
        0.009,
        rope,
        seg=5,
    )
    P.append(b4.obj("bail"))
    P.append(lib.torus(0.03, 0.007, (ga[0] - 0.19, ga[1], ga[2]), keelm, rot=R90X, seg=12, mseg=5))
    if v.get("name"):  # name painted big on both bow quarters across the two hull strakes, wrapped onto the hull
        nm = M(v.get("name_col", "#f4f1ea"), 0.4)
        xn = 1.2
        zn = (H.sec(xn, HP * 3 / nS)[1] + H.sec(xn, HP * 5 / nS)[1]) / 2
        for s in (1, -1):
            P.append(
                wrap_text(
                    v["name"],
                    0.2,
                    nm,
                    lambda u, vv, w, s=s: (lambda x, z: (x, s * (H.y_off(x, z, lap + 0.004) + 0.005 + w), z))(xn - s * u, zn + vv),
                    ext=0.005,
                    step=0.035,
                    vstep=0.04,
                )
            )
    return lib.join(P, "boat")


# ---------------- buoy ----------------
def buoy(v):
    """conical spar buoy (reel v14 'had pointed'): a slim truncated cone in painted bands (colour / white / colour)
    with a flat top, only a thin black waterline band, a thin rubbing lip; bolted top plate, lifting eyes, a light
    strut tripod bracing a thin black staff that rises straight out of the top, a small lantern collar, a tube radar
    reflector and two small solar panels on the struts, a waving flag; boarding ladder, mooring eye + chain, the
    number painted big on four faces (wrapped round the cone)"""
    col, white = M(v["color"], 0.36), M("#f2efe8", 0.38)
    black, steel = M("#1f2124", 0.5), M("#8d949a", 0.34, 0.85)
    staffm, grey = M("#1c1d20", 0.45), M("#7d8288", 0.48)
    lit = any(t in v["tags"] for t in ("dusk", "night"))
    lc = v.get("light", "#e0281c")
    lens = M(lc, 0.12, emit=lc, strength=0.9) if lit else M(lc, 0.12)
    cell = M("#1f4f9e", 0.12, 0.35)
    P = []
    # float body: rounded foot, then a straight truncated cone (r 0.44 -> 0.21) up to the flat top at z = 1.0
    ZT = 0.84
    prof = [(0.0, 0.0), (0.22, 0.004), (0.34, 0.022), (0.41, 0.055), (0.45, 0.1), (0.22, ZT)]

    def r_at(z):
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            if z0 <= z <= z1:
                return r0 + (r1 - r0) * (z - z0) / max(z1 - z0, 1e-6)
        return prof[-1][0]

    def band(z0, z1, m, n=4):
        zz = sorted(set([z0 + (z1 - z0) * i / n for i in range(n + 1)] + [pz for _, pz in prof if z0 < pz < z1]))
        P.append(lib.lathe([(r_at(z), z) for z in zz], (0, 0, 0), m, seg=48, cap=True))

    bands = v.get("bands", ((0.0, 0.065, black), (0.065, 0.4, col), (0.4, 0.6, white), (0.6, ZT, col)))
    for z0, z1, m in bands:
        band(z0, z1, m)
    P.append(lib.torus(r_at(0.08) + 0.004, 0.02, (0, 0, 0.08), col, seg=48, mseg=8))  # thin rubbing lip
    P.append(lib.torus(r_at(ZT - 0.015) + 0.002, 0.016, (0, 0, ZT - 0.015), col, seg=40, mseg=6))  # rolled top edge
    P.append(lib.lathe([(0.205, 0), (0.205, 0.025), (0.19, 0.035), (0.0, 0.04)], (0, 0, ZT), steel, seg=40))  # top plate
    P.append(lib.rivet_ring((0, 0, ZT + 0.03), "z", 0.175, 16, 0.01, steel))
    b = B()
    for a in (PI / 3, PI, 5 * PI / 3):  # lifting eyes on the top plate
        b.tube(
            spline(
                [
                    (0.16 * math.cos(a - 0.16), 0.16 * math.sin(a - 0.16), ZT + 0.03),
                    (0.16 * math.cos(a), 0.16 * math.sin(a), ZT + 0.09),
                    (0.16 * math.cos(a + 0.16), 0.16 * math.sin(a + 0.16), ZT + 0.03),
                ],
                4,
            ),
            0.011,
            steel,
            seg=6,
        )
    # staff straight out of the middle, braced by three light struts (foot pads on the plate)
    b.cone((0, 0, ZT + 0.08), 0.05, 0.04, 0.08, staffm, seg=14)
    b.tube([(0, 0, ZT + 0.04), (0, 0, 2.13)], [0.022, 0.016], staffm, seg=10)
    struts = []
    for a in (0.0, 2 * PI / 3, 4 * PI / 3):
        p0 = Vector((0.15 * math.cos(a), 0.15 * math.sin(a), ZT + 0.04))
        p1 = Vector((0.03 * math.cos(a), 0.03 * math.sin(a), 1.3))
        b.tube([p0, p1], 0.011, grey, seg=6)
        b.cube(tuple(p0), (0.05, 0.05, 0.016), grey, rot=(0, 0, a))
        struts.append((a, p0, p1))
    b.cone((0, 0, 1.305), 0.04, 0.04, 0.03, grey, seg=12)  # strut collar on the staff
    # lantern collar on the staff: dark base, lens, dark hood with a vent knob
    b.cone((0, 0, 1.34), 0.07, 0.06, 0.04, black, seg=20)
    b.cone((0, 0, 1.405), 0.058, 0.058, 0.09, lens, seg=20)
    b.cone((0, 0, 1.465), 0.075, 0.04, 0.04, black, seg=20)
    # tube radar reflector higher on the staff: a grey cylinder with three flanges
    b.cone((0, 0, 1.72), 0.035, 0.035, 0.18, grey, seg=12)
    for z in (1.64, 1.72, 1.8):
        b.cone((0, 0, z), 0.048, 0.048, 0.012, grey, seg=12)
    b.uvs((0, 0, 2.14), 0.024, M(**BRASS), seg=10, rings=6)
    # two small solar panels on the struts (grey frame, 2 x 2 blue cells, a glint bar), tilted to the sky
    for a, p0, p1 in struts[1:]:
        c = p0 + (p1 - p0) * 0.55
        e = math.atan2(0.9, 1.0)  # panel normal: outward, 42 deg up
        n_ = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        t_ = Vector((-math.sin(a), math.cos(a), 0))
        u_ = Vector((-math.sin(e) * math.cos(a), -math.sin(e) * math.sin(a), math.cos(e)))
        rot = (0, -e, a)
        c = c + n_ * 0.02
        b.cube(tuple(c), (0.012, 0.2, 0.16), grey, rot=rot)
        for i in (-1, 1):
            for j in (-1, 1):
                b.cube(tuple(c + n_ * 0.007 + t_ * (0.047 * i) + u_ * (0.037 * j)), (0.006, 0.084, 0.064), cell, rot=rot)
    # mooring eye low on the body
    b.tube(spline([(0.43, -0.05, 0.15), (0.5, 0.0, 0.11), (0.43, 0.05, 0.15)], 4), 0.016, steel, seg=6)
    # waving flag on the staff top
    wflag(b, (0.02, 0, 2.1), 0.3, 0.2, [(0.0, 1.0, M(v.get("flag", "#f1c232"), 0.7))], d=1, amp=0.045, droop=0.03)
    # boarding ladder on the -x side, stood off the cone on brackets
    zz = [0.22 + 0.1 * i for i in range(6)]
    for t in (-1, 1):
        rail = [(-(r_at(z) + 0.055), t * 0.12, z) for z in [0.16] + zz + [ZT + 0.02]]
        b.tube(rail, 0.013, steel, seg=6)
        for z in (0.22, ZT - 0.07):
            b.tube([(-(r_at(z) - 0.005), t * 0.12, z), (-(r_at(z) + 0.055), t * 0.12, z)], 0.01, steel, seg=6)
    for z in zz:
        b.tube([(-(r_at(z) + 0.055), -0.12, z), (-(r_at(z) + 0.055), 0.12, z)], 0.011, steel, seg=6)
    P.append(b.obj("fittings"))
    path = [(0.48, 0.03, 0.09), (0.485, 0.1, 0.055), (0.48, 0.17, 0.03), (0.465, 0.245, 0.018), (0.44, 0.32, 0.018), (0.405, 0.39, 0.018)]
    for i, p in enumerate(path):
        q, pp = path[min(i + 1, len(path) - 1)], path[max(i - 1, 0)]
        yaw = math.atan2(q[1] - pp[1], q[0] - pp[0])
        o = lib.torus(0.026, 0.009, p, steel, rot=(HP if i % 2 else 0, 0, yaw), seg=10, mseg=5)
        o.scale = (1.55, 1, 1)
        P.append(o)
    # the number painted big on the lower colour band, four times round the cone (wrapped onto the surface)
    numm = M(v.get("num_col", "#f6f3ec"), 0.4)
    zc = 0.235

    def onto(a0):
        r0 = r_at(zc)
        return lambda u, vv, w: (lambda a, z, rr: (rr * math.cos(a), rr * math.sin(a), z))(a0 + u / r0, zc + vv, r_at(zc + vv) + 0.006 + w)

    for k in range(4):
        P.append(wrap_text(v.get("num", "4"), 0.28, numm, onto(PI / 4 + k * HP), ext=0.005, step=0.03, vstep=0.06))
    return lib.join(P, "buoy")


# ---------------- decked hulls (fishing boat, warship, whalers) ----------------
def decked(H, xs, wl, bh, sh, bw, camber, th, m, zrows=None):
    """station rings of a decked hull: anti-fouling below the waterline wl, boot-top band (bh), topsides, optional
    sheer stripe (sh tall), cap, bulwark inner face (bw(x) tall), cambered deck. m: anti, boot, hull, stripe, cap, bulw, deck"""
    R = []
    for x in xs:
        zk, zs = H.keel(x), H.top(x)
        fw = min(max(H.phi_z(x, wl), 0.12), HP - 0.5)
        fb = max(H.phi_z(x, wl + bh), fw + 0.04)
        end = min(max(H.phi_z(x, zs - sh), fb + 0.1), HP - 0.04) if sh else HP
        O = [(*H.pt(x, fw * j / 4), m["anti"], False) for j in range(4)]
        O.append((*H.pt(x, fw), m["boot"], False))
        if zrows:  # topsides rows at fixed heights (equal on both sides of a deck break: no twisted slivers)
            ph = [fb]
            for z in zrows:
                ph.append(min(max(H.phi_z(x, min(z, H.sheer(x) - 0.03)), ph[-1] + 0.01), HP - 0.04 * (len(zrows) - len(ph) + 1)))
            O += [(*H.pt(x, p), m["hull"], False) for p in ph]
        else:
            O += [(*H.pt(x, fb + (end - fb) * j / 3), m["hull"], False) for j in range(3)]
        if sh:
            O.append((*H.pt(x, end), m["stripe"], False))
        ptop = H.pt(x, HP)
        O.append((ptop[0], ptop[1], zs, m["cap"], True))
        yt = O[-1][1]
        te = min(th, 0.45 * yt)
        zd = zs - bw(x)
        yd = H.y_at(x, zd)
        yde = max(yd - te, 0.3 * yd)

        def rk(z):
            return x + H.rake(x, min(1.0, max(0.0, (z - zk) / max(zs - zk, 1e-6))))

        I = [
            (rk(zs), yt - te, zs, m["bulw"], False),
            (rk(zd), yde, zd, m["deck"], True),
            (rk(zd), 0.5 * yde, zd + 0.75 * camber, m["deck"], True),
            (rk(zd), 0.0, zd + camber, m["deck"], True),
        ]
        R.append(ring(O, I))
    return R


def deck_of(H, bw, camber, th):
    """deck surface helpers matching decked(): z(x, y) on the deck, half(x) = deck half-width"""

    def half(x):
        zd = H.top(x) - bw(x)
        yd = H.y_at(x, zd)
        te = min(th, 0.45 * H.pt(x, HP)[1])
        return max(yd - te, 0.3 * yd)

    def z(x, y=0.0):
        zd, h, a = H.top(x) - bw(x), half(x), abs(y)
        if a >= 0.5 * h:
            return zd + 0.75 * camber * max(0.0, h - a) / (0.5 * h)
        return zd + 0.75 * camber + 0.25 * camber * (0.5 * h - a) / (0.5 * h)

    return z, half


def keel_stem(b, H, xs, x_from, depth, w, m, head=0.04):
    """keel strip from x_from forward along the keel, round the forefoot and up the raked stem (one ribbon)"""
    kp = [(x, 0.0, H.keel(x)) for x in xs if x_from <= x < xs[-1] * 0.97]
    xb = xs[-1]
    zk, zs = H.keel(xb), H.top(xb)
    kp += [(xb + H.rake(xb, s), 0.0, zk + (zs - zk) * s) for s in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)]
    kp.append((kp[-1][0] + 0.01, 0.0, zs + head))
    ups = []
    for i in range(len(kp)):
        t = (Vector(kp[min(i + 1, len(kp) - 1)]) - Vector(kp[max(i - 1, 0)])).normalized()
        ups.append((t.z, 0.0, -t.x))
    b.ribbon(kp, ups, w, depth, m)


def life_ring(P, loc, axis_rot, R, r, orange, white):
    """orange life ring with 4 white bands; axis_rot = rotation putting the ring's axis where wanted"""
    o = lib.torus(R, r, loc, orange, rot=axis_rot, seg=32, mseg=8)
    P.append(o)
    from mathutils import Euler

    rm = Euler(axis_rot).to_matrix()
    for k in range(4):
        a = PI / 4 + k * HP
        c = Vector(loc) + rm @ Vector((R * math.cos(a), R * math.sin(a), 0))
        tdir = rm @ Vector((-math.sin(a), math.cos(a), 0))
        bb = B()
        bb.tube([c - tdir * 0.035, c + tdir * 0.035], r * 1.12, white, seg=10)
        P.append(bb.obj("band"))


def chain(P, pts, m, r=0.03, wire=0.009):
    """chain of alternating links along pts (each point = one link centre)"""
    for i, p in enumerate(pts):
        q, pp = Vector(pts[min(i + 1, len(pts) - 1)]), Vector(pts[max(i - 1, 0)])
        d = q - pp
        yaw = math.atan2(d.y, d.x)
        pitch = -math.atan2(d.z, math.hypot(d.x, d.y))
        o = lib.torus(r, wire, p, m, rot=(HP if i % 2 else 0, pitch, yaw), seg=10, mseg=5)
        o.scale = (1.55, 1, 1)
        P.append(o)


def net_pile(b, cx, cy, sx, sy, layers, netm, fl, rope, zf, folds=5):
    """heap of folded net on a deck: stacked layers of fat snaking folds (narrower toward the top), a float line with
    floats across the top fold. zf(x, y) = deck height"""
    top = []
    for k in range(layers):
        f = 1 - 0.2 * k
        n = folds * 6
        pts, rr = [], []
        for j in range(n + 1):
            t = j / n
            x = cx + sx * f * (2 * t - 1)
            y = cy + sy * f * 0.82 * math.sin(PI * folds * t + 1.3 * k)
            pts.append((x, y, zf(x, y) + 0.055 + 0.07 * k + 0.012 * math.sin(7 * t + k)))
            rr.append(0.06 + 0.014 * math.sin(5 * j + 2 * k))
        b.tube(pts, rr, netm, seg=8)
        top = pts
    line = [(x, y, z + 0.058) for x, y, z in top]
    b.tube(line, 0.01, rope, seg=5)
    for j in range(2, len(line) - 1, 5):
        b.uvs(line[j], 0.04, fl, seg=8, rings=5, scale=(1.35, 1, 1))


def drum_net(b, xd, zc, yl, R, netm, base, fl, rope, pitch=0.085):
    """net wound on a drum (axle along Y at x=xd, z=zc): dark core, one lumpy helical layer of net turns, and a float
    line spiralling round it with floats strung on it"""
    b.cone((xd, 0, zc), R - 0.025, R - 0.025, 2 * yl, base, seg=28, rot=R90X)
    nt = (2 * yl - 0.09) / pitch
    pts = []
    for i in range(int(nt * 22) + 1):
        t = i / 22
        a = 2 * PI * t
        y = -yl + 0.045 + pitch * t
        r = R + 0.018 * math.sin(3 * a + 9 * y) + 0.01 * math.sin(7 * a + 1.3)
        pts.append((xd + r * math.cos(a), y, zc + r * math.sin(a)))
    b.tube(pts, 0.046, netm, seg=8)
    lp = []
    nt2 = (2 * yl - 0.16) / 0.3
    for i in range(int(nt2 * 24) + 1):
        t = i / 24
        a = 2 * PI * t + 0.7
        lp.append((xd + (R + 0.05) * math.cos(a), -yl + 0.08 + 0.3 * t, zc + (R + 0.05) * math.sin(a)))
    b.tube(lp, 0.011, rope, seg=5)
    for j in range(2, len(lp) - 1, 3):
        x, y, z = lp[j]
        a = math.atan2(z - zc, x - xd)
        b.uvs((xd + (R + 0.075) * math.cos(a), y, zc + (R + 0.075) * math.sin(a)), 0.042, fl, seg=8, rings=5, scale=(1, 1.3, 1))


# ---------------- fishing boat ----------------
def fishing(v):
    """small wooden fishing boat (reel v14 harbour): V hull with red anti-fouling, black boot-top, sheer stripe, cap
    rail, white bulwarks, planked deck; wheelhouse with framed windows, door, visor, roof rail, searchlight, horn,
    radar, side lights, life ring, exhaust stack; mast with crosstree, lamps, stays + shrouds, cargo boom with block
    and hook; hatch, windlass + chain, anchor, bollards, bow pulpit rail; net drum with floats, fish crates, dhan
    buoys, floats on the rail, tyre fenders on ropes; skeg, propeller, rudder; registration number + name"""
    hullm, cab, stripe = M(v["hull"], 0.36), M(v["trim"], 0.38), M(v.get("stripe", v["trim"]), 0.36)
    anti, boot = M("#a3322a", 0.55), M("#1d1e21", 0.5)
    deckb, plank = M("#3a2a1e", 0.85), M("#b58858", 0.7)
    capw, bulw, rub = M("#8a5a32", 0.62), M(v.get("bulwark", "#ece7dc"), 0.42), M("#1e1f22", 0.8)
    glass, steel, brass = M(**GLASS), M(**STEEL), M(**BRASS)
    rubber, rope = M("#151618", 0.88), M("#d8c08c", 0.9)
    net, floatm = M(v.get("net", "#2f6b52"), 0.92), M("#f06a1c", 0.45)
    dark = M("#2a2d31", 0.5, 0.3)
    red_l, green_l = lamp_mat("#d42a20", v["tags"]), lamp_mat("#1fae48", v["tags"])
    white_l = lamp_mat("#f6f1e2", v["tags"])
    tint, shine = M(**TINT), M(**SHINE)
    crate1, crate2 = M(v.get("crate", "#2f74c0"), 0.5), M("#d8452f", 0.5)
    L2 = 3.25
    H = Hull(
        lambda x: max(0.03, 1.18 * max(0.0, 1 - (x / L2) ** 2.4) ** 0.5 if x >= 0 else 1.18 * (1 - 0.25 * (-x / L2) ** 2.5)),
        lambda x: 0.05 + (0.55 * (x / L2) ** 5 if x > 0 else 0.32 * (-x / L2) ** 2.8),
        lambda x: 1.02 + (0.42 * (x / L2) ** 2.2 if x > 0 else 0.12 * (x / L2) ** 2),
        lambda x: 0.25 + (0.65 * (x / L2) ** 1.5 if x > 0 else 0.15 * (x / L2) ** 2),
        lambda x, s: 0.3 * sstep(0.75 * L2, L2, x) * s**1.2 - 0.06 * sstep(-0.85 * L2, -L2, x) * s,
    )
    bw = lambda x: 0.26 + 0.1 * max(0.0, x / L2) ** 2
    camber, th = 0.05, 0.07
    xs = stations(-L2, L2, 46)
    b = B()
    R = decked(H, xs, 0.42, 0.09, 0.14, bw, camber, th, dict(anti=anti, boot=boot, hull=hullm, stripe=stripe, cap=capw, bulw=bulw, deck=deckb))
    loft(b, R, caps=(hullm, hullm))
    dz, half = deck_of(H, bw, camber, th)
    keel_stem(b, H, xs, -2.2, 0.05, 0.08, rub, head=0.05)
    seams(b, H, (0.62, 0.73, 0.84, 0.95, 1.06), -3.15, 3.05, M(shade(v["hull"], 0.72), 0.45), below=0.17)
    # planked deck: raised planks over a dark deck, gaps between
    for j in range(17):
        y = -0.88 + 0.11 * j
        pts = [(x, y, dz(x, y) - 0.004) for x in [-3.2 + 0.2 * i for i in range(33)] if abs(y) + 0.06 < half(x) - 0.01]
        if len(pts) > 1:
            b.ribbon(pts, (0, 0, 1), 0.1, 0.022, plank)
    # cap rail on the bulwark top, rubbing strake at deck level
    for s in (1, -1):
        top = [(H.pt(x, HP)[0], s * (H.pt(x, HP)[1] - th / 2), H.sheer(x)) for x in xs[1:-1]]
        b.ribbon(top, (0, 0, 1), th + 0.05, 0.035, capw)
        zr = lambda x: H.sheer(x) - bw(x) - 0.04
        rb = [(H.pt(x, H.phi_z(x, zr(x)))[0], s * (H.y_at(x, zr(x)) + 0.004), zr(x)) for x in xs[2:-2]]
        b.ribbon(rb, (0, s, 0), 0.09, 0.04, rub, center=True)
    # transom bulwark (closes the stern notch) + its cap
    x0 = -L2 + 0.04
    yt0 = H.pt(-L2, HP)[1] - th
    b.cube((x0, 0, dz(-L2) + bw(-L2) / 2), (0.07, 2 * yt0 + 0.02, bw(-L2) + 0.02), bulw)
    b.ribbon([(x0 - 0.04, -yt0 - th, H.sheer(-L2)), (x0 - 0.04, yt0 + th, H.sheer(-L2))], (0, 0, 1), 0.14, 0.035, capw)
    # skeg, rudder, propeller
    sk = [(x, 0.0, H.keel(x) + 0.03) for x in (-1.6, -2.0, -2.4, -2.8)]
    poly = [(x, -0.04, z) for x, _, z in sk] + [(-2.8, -0.04, 0.02), (-1.6, -0.04, 0.02)]
    b.prism(poly, (0, 0.08, 0), anti)
    # rudder blade: turn part about its stock (positive = trailing edge to port); prop: spin part (group prop, turns)
    with lib.part("rudder", kind="turn", pivot=(-3.1, 0, (H.keel(-3.1) + 0.07) / 2), axis=(0, 0, -1), lo=-35, hi=35):
        b.prism([(-3.08, -0.025, H.keel(-3.1) + 0.03), (-3.4, -0.025, H.keel(-3.1) + 0.03), (-3.4, -0.025, 0.08), (-3.12, -0.025, 0.04)], (0, 0.05, 0), anti)
    b.tube([(-2.6, 0, 0.21), (-3.0, 0, 0.21)], 0.025, steel, seg=10)
    with lib.part("prop", kind="spin", pivot=(-2.97, 0, 0.21), axis=(1, 0, 0)):
        b.cone((-2.97, 0, 0.21), 0.055, 0.03, 0.12, brass, seg=12, rot=R90Y)
        for k in range(3):
            a = 2 * PI * k / 3
            b.cube((-2.96, 0.1 * math.cos(a), 0.21 + 0.1 * math.sin(a)), (0.03, 0.09, 0.15), brass, rot=(a - HP, 0.5, 0))
    o_h = b.obj("hull")
    P = [o_h]
    # ---- wheelhouse ----
    xw, lw, hw, Hh = -1.1, 1.4, 0.8, 1.36
    z0 = dz(xw, hw)
    z1 = z0 + Hh
    # hollow wheelhouse (walls T thick; outside = the old box), a door opening in the -y wall over a 0.26 m sill
    T = 0.05
    xd0, xd1, zd1 = xw - 0.6, xw - 0.1, z0 + 1.1
    for x, w in ((xw + lw / 2 - T / 2, T), (xw - lw / 2 + T / 2, T)):  # front + back walls
        P.append(lib.box((w, 2 * hw, Hh), (x, 0, z0 + Hh / 2), cab, 0.02))
    P.append(lib.box((lw - 2 * T, T, Hh), (xw, hw - T / 2, z0 + Hh / 2), cab, 0.01))  # +y wall
    for x0_, x1_, za, zb_ in ((xw - lw / 2 + T, xd0, z0, z1), (xd1, xw + lw / 2 - T, z0, z1), (xd0, xd1, zd1, z1), (xd0, xd1, z0, z0 + 0.26)):
        P.append(lib.box((x1_ - x0_, T, zb_ - za), ((x0_ + x1_) / 2, -hw + T / 2, (za + zb_) / 2), cab, 0.005))  # -y wall round the door
    P.append(lib.box((lw - 2 * T, 2 * hw - 2 * T, 0.03), (xw, 0, max(z0, dz(xw, 0)) + 0.04), M("#6a4c33", 0.85), 0.0))  # floor
    for z, hh in ((z0 + 0.13, 0.26), (z0 + 0.9, 0.04)):  # the old bands, now a frame round the outside
        for sx in (-1, 1):
            P.append(lib.box((0.015 + T, 2 * hw + 0.03, hh), (xw + sx * (lw / 2 + 0.0075 - T / 2), 0, z), hullm, 0.008))
        P.append(lib.box((lw + 0.03, 0.015 + T, hh), (xw, hw + 0.0075 - T / 2, z), hullm, 0.008))
        for x0_, x1_ in (
            ((xw - lw / 2 - 0.015, xd0 - 0.01), (xd1 + 0.01, xw + lw / 2 + 0.015)) if z > z0 + 0.5 else ((xw - lw / 2 - 0.015, xw + lw / 2 + 0.015),)
        ):
            P.append(lib.box((x1_ - x0_, 0.015 + T, hh), ((x0_ + x1_) / 2, -hw - 0.0075 + T / 2, z), hullm, 0.008))
    xf = xw + lw / 2
    # inside: console under the front windows with a compass and a throttle lever (part 'throttle'), the spoked helm
    # (spin part 'helm', value = turns) on its pedestal, a stool, a chart table with a chart, a lamp
    xi = xf - T
    P.append(lib.box((0.34, 1.3, 0.82), (xi - 0.17, 0, z0 + 0.44), dark, 0.03))
    P.append(lib.box((0.36, 1.32, 0.03), (xi - 0.17, 0, z0 + 0.86), M("#7a5a3c", 0.6), 0.01))
    P.append(lib.lathe([(0, 0), (0.07, 0), (0.08, 0.06), (0.06, 0.11), (0, 0.12)], (xi - 0.18, 0.35, z0 + 0.87), brass, seg=18))
    with lib.part("throttle", kind="turn", pivot=(xi - 0.2, -0.4, z0 + 0.88), axis=(0, -1, 0), lo=0, hi=60):
        P.append(lib.rod((xi - 0.2, -0.4, z0 + 0.88), (xi - 0.26, -0.4, z0 + 1.08), 0.012, steel))
        P.append(lib.sphere(0.03, (xi - 0.26, -0.4, z0 + 1.1), M("#b3261e", 0.5), 12, 6))
    P.append(lib.cyl(0.04, 0.3, (xi - 0.42, 0, z0 + 0.75), steel, rot=R90Y, seg=12, bevel=0.005))  # helm shaft
    with lib.part("helm", kind="spin", pivot=(xi - 0.58, 0, z0 + 0.75), axis=(-1, 0, 0)):
        P.append(lib.torus(0.24, 0.022, (xi - 0.58, 0, z0 + 0.75), M("#7a5032", 0.6), rot=(0, HP, 0), seg=28, mseg=8))
        bh = B()
        for k in range(8):
            a = 2 * PI * k / 8
            bh.tube([(xi - 0.58, 0, z0 + 0.75), (xi - 0.58, 0.32 * math.cos(a), z0 + 0.75 + 0.32 * math.sin(a))], 0.012, M("#7a5032", 0.6), seg=6)
        bh.cone((xi - 0.58, 0, z0 + 0.75), 0.06, 0.06, 0.06, brass, seg=14, rot=R90Y)
        P.append(bh.obj("helm"))
    P.append(lib.cyl(0.13, 0.04, (xi - 0.85, 0, z0 + 0.55), M("#3d2a1c", 0.7), seg=18, bevel=0.01))  # stool behind the helm
    P.append(lib.cyl(0.03, 0.52, (xi - 0.85, 0, z0 + 0.29), steel, seg=10, bevel=0))
    xc = xw - lw / 2 + T + 0.16  # chart table in the back corner (+y)
    P.append(lib.box((0.32, 0.4, 0.04), (xc, hw - T - 0.21, z0 + 0.82), M("#7a5a3c", 0.6), 0.008))
    P.append(lib.box((0.24, 0.3, 0.004), (xc, hw - T - 0.21, z0 + 0.842), M("#e9dfc2", 0.8), 0.0))  # chart
    P.append(lib.box((0.04, 0.34, 0.78), (xc + 0.13, hw - T - 0.21, z0 + 0.42), M("#5a3f2a", 0.7), 0.008))  # table leg panel
    P.append(lib.lathe([(0, 0), (0.07, 0.01), (0.08, 0.06), (0, 0.09)], (xw, 0, z1 - 0.12), M("#fff0c8", 0.3, emit="#ffd690", strength=1.5), seg=14))
    bwn = B()  # windows: tinted glass, sky streak, thick frame, sill
    for y in (-0.5, 0.0, 0.5):
        pwin(bwn, (xf, y, z0 + 1.13), "+x", 0.4, 0.38, tint, hullm, shine)
    for s in (1, -1):
        pwin(bwn, (xw + 0.35, s * hw, z0 + 1.13), "+y" if s > 0 else "-y", 0.46, 0.38, tint, hullm, shine)
    pwin(bwn, (xw - 0.3, hw, z0 + 1.13), "+y", 0.36, 0.38, tint, hullm, shine)
    pwin(bwn, (xw - lw / 2, 0.25, z0 + 1.13), "-x", 0.36, 0.34, tint, hullm, shine)
    P.append(bwn.obj("windows"))
    # door on the -y side: panel in the opening, porthole, brass handles: hinge part 'door' on its -X edge, swings in
    # (0 shut .. 1 open 90 deg; outward it would hit the bulwark); it rests on the 0.26 m sill
    dpiv = (xd0 + 0.005, -hw + 0.03, z0 + 0.685)
    with lib.part("door", pivot=dpiv, axis=axis_for((0, 0, 1), dpiv, (xw - 0.35, -hw + 0.03, z0 + 0.685), (0, 1, 0)), lo=0, hi=90):
        P.append(lib.box((0.49, 0.03, 0.82), (xw - 0.35, -hw + 0.015, z0 + 0.685), hullm, 0.008))
        P.append(lib.cyl(0.1, 0.034, (xw - 0.35, -hw + 0.012, z0 + 0.88), glass, rot=R90X, seg=20, bevel=0))
        P.append(lib.torus(0.1, 0.018, (xw - 0.35, -hw - 0.005, z0 + 0.88), brass, rot=R90X, seg=20, mseg=6))
        P.append(lib.cyl(0.018, 0.06, (xw - 0.15, -hw - 0.02, z0 + 0.6), brass, rot=R90X, seg=10, bevel=0))
        P.append(lib.cyl(0.018, 0.06, (xw - 0.15, -hw + 0.05, z0 + 0.6), brass, rot=R90X, seg=10, bevel=0))
    life_ring(P, (xw - lw / 2 - 0.06, -0.32, z0 + 0.95), (0, HP, 0), 0.19, 0.05, floatm, M("#f4f2ec", 0.45))
    # brass ship's bell on a bracket at the wheelhouse front
    P.append(lib.box((0.16, 0.04, 0.04), (xf + 0.08, -0.25, z0 + 0.86), dark, 0.01))
    P.append(
        lib.lathe(
            [(0.0, 0.16), (0.03, 0.155), (0.055, 0.13), (0.06, 0.07), (0.075, 0.015), (0.08, 0.0), (0.07, 0.0), (0.05, 0.06), (0.04, 0.14)],
            (xf + 0.14, -0.25, z0 + 0.68),
            brass,
            seg=24,
            cap=False,
        )
    )
    # roof, front visor, roof rail, searchlight, horn, radar, aerials, side lights
    P.append(lib.box((lw + 0.24, 2 * hw + 0.24, 0.1), (xw + 0.04, 0, z1 + 0.05), hullm, 0.04))
    P.append(lib.box((0.3, 2 * hw + 0.24, 0.035), (xf + 0.22, 0, z1 - 0.03), hullm, 0.012, rot=(0, 0.28, 0)))
    bb = B()
    rr = [(xw - 0.68, -0.9, z1 + 0.32), (xw + 0.68, -0.9, z1 + 0.32), (xw + 0.68, 0.9, z1 + 0.32), (xw - 0.68, 0.9, z1 + 0.32), (xw - 0.68, -0.9, z1 + 0.32)]
    bb.tube(rr, 0.016, steel, seg=6, caps=False)
    for p in rr[:-1] + [(xw, 0.9, z1 + 0.32), (xw, -0.9, z1 + 0.32)]:
        bb.cone((p[0], p[1], z1 + 0.21), 0.012, 0.012, 0.22, steel, seg=6)
    bb.cone((xw + 0.45, 0.45, z1 + 0.17), 0.04, 0.04, 0.14, dark, seg=10)  # searchlight post
    bb.cone((xw + 0.35, -0.45, z1 + 0.16), 0.03, 0.03, 0.12, dark, seg=8)  # horn post
    bb.cone((xw + 0.45, -0.45, z1 + 0.25), 0.035, 0.1, 0.22, brass, seg=14, rot=R90Y)  # horn
    bb.cone((xw - 0.25, 0, z1 + 0.18), 0.07, 0.06, 0.16, dark, seg=12)  # radar pedestal
    bb.cube((xw - 0.25, 0, z1 + 0.3), (0.1, 0.95, 0.07), M("#e9ebec", 0.35), rot=(0, 0, 0.5))
    for y in (-0.6, 0.6):
        bb.tube([(xw - 0.6, y, z1 + 0.1), (xw - 0.6, y, 2.78)], [0.015, 0.008], dark, seg=6)
        bb.uvs((xw - 0.6, y, 2.79), 0.018, dark, seg=8, rings=4)
    for s, lm in ((1, red_l), (-1, green_l)):  # side light boards: red port (+y), green starboard
        bb.cube((xf - 0.2, s * (hw + 0.04), z1 - 0.2), (0.32, 0.02, 0.16), dark)
        bb.cube((xf - 0.08, s * (hw + 0.065), z1 - 0.2), (0.08, 0.03, 0.09), lm)
    P.append(bb.obj("wh_parts"))
    P.append(
        lib.lathe([(0.0, -0.11), (0.09, -0.1), (0.12, -0.02), (0.12, 0.05), (0.13, 0.07), (0.0, 0.07)], (xw + 0.45, 0.45, z1 + 0.33), dark, seg=24, rot=R90Y)
    )
    P.append(
        lib.cyl(
            0.115,
            0.02,
            (xw + 0.52, 0.45, z1 + 0.33),
            lamp_mat("#e9eef0", v["tags"]) if "dusk" in v["tags"] else M("#7d8e9a", 0.08, 0.4),
            rot=R90Y,
            seg=24,
            bevel=0,
        )
    )
    P.append(lib.torus(0.118, 0.012, (xw + 0.535, 0.45, z1 + 0.33), dark, rot=R90Y, seg=24, mseg=5))
    # life-raft canister in its cradle on the wheelhouse roof (straps, hydrostatic release)
    xl = xw - 0.6
    P.append(
        lib.lathe(
            [(0.0, -0.3), (0.07, -0.296), (0.12, -0.275), (0.14, -0.23), (0.14, 0.23), (0.12, 0.275), (0.07, 0.296), (0.0, 0.3)],
            (xl, 0, z1 + 0.33),
            M("#f2f0ea", 0.38),
            seg=28,
            rot=R90X,
        )
    )
    for y in (-0.15, 0.15):
        P.append(lib.torus(0.142, 0.012, (xl, y, z1 + 0.33), dark, rot=R90X, seg=28, mseg=5))
        P.append(lib.box((0.34, 0.06, 0.1), (xl, y, z1 + 0.15), dark, 0.01))
    P.append(lib.torus(0.141, 0.006, (xl, 0, z1 + 0.33), M("#d64a2a", 0.45), rot=R90X, seg=28, mseg=4))
    P.append(lib.box((0.07, 0.05, 0.08), (xl + 0.17, 0.24, z1 + 0.17), M("#d64a2a", 0.45), 0.01))
    # exhaust stack behind the wheelhouse: pipe, black top, rain cap, bracket
    xe, ye = xw - lw / 2 - 0.14, 0.45
    P.append(
        lib.lathe(
            [(0.1, 0), (0.1, z1 + 0.18 - z0), (0.12, z1 + 0.21 - z0), (0.12, z1 + 0.36 - z0), (0.1, z1 + 0.39 - z0)], (xe, ye, z0), hullm, seg=20, cap=True
        )
    )
    P.append(lib.lathe([(0.105, 0), (0.105, 0.14), (0.0, 0.14)], (xe, ye, z1 + 0.39), M("#1a1b1d", 0.55), seg=20))
    P.append(lib.cyl(0.16, 0.03, (xe, ye, z1 + 0.6), M("#1a1b1d", 0.55), seg=20, bevel=0.008))
    for k in range(3):
        a = 2 * PI * k / 3
        P.append(
            lib.rod(
                (xe + 0.08 * math.cos(a), ye + 0.08 * math.sin(a), z1 + 0.52),
                (xe + 0.12 * math.cos(a), ye + 0.12 * math.sin(a), z1 + 0.59),
                0.008,
                M("#1a1b1d", 0.55),
            )
        )
    P.append(lib.box((0.16, 0.05, 0.05), (xe + 0.08, ye, z1 - 0.2), steel, 0.01))
    # ---- mast, crosstree, lamps, boom, rigging ----
    xm = 0.95
    zm = dz(xm)
    bm = B()
    bm.tube([(xm, 0, zm), (xm, 0, 2.8)], [0.065, 0.04], M("#e9e6df", 0.4), seg=12)
    bm.cone((xm, 0, zm + 0.05), 0.11, 0.085, 0.1, dark, seg=14)
    bm.tube([(xm, -0.45, 2.4), (xm, 0.45, 2.4)], 0.03, M("#e9e6df", 0.4), seg=8)
    for zl, lm in ((2.6, green_l), (2.25, white_l)):  # mast lamps: bracket, dark housing, lens, hood
        bm.cube((xm + 0.06, 0, zl - 0.06), (0.08, 0.03, 0.025), dark)
        bm.cone((xm + 0.1, 0, zl - 0.04), 0.045, 0.045, 0.02, dark, seg=12)
        bm.cone((xm + 0.1, 0, zl + 0.005), 0.038, 0.038, 0.07, lm, seg=14)
        bm.cone((xm + 0.1, 0, zl + 0.05), 0.05, 0.02, 0.03, dark, seg=12)
    bm.tube([(xm - 0.06, 0, 1.22), (-0.05, 0, 1.98)], [0.045, 0.03], M("#e9e6df", 0.4), seg=10)  # cargo boom
    bm.cone((xm - 0.03, 0, 1.2), 0.06, 0.06, 0.1, dark, seg=10)
    rig = M("#3a3b3d", 0.7)
    for a_, b_ in (
        ((xm, 0, 2.76), (3.48, 0, H.sheer(L2) + 0.03)),
        ((xm, 0, 2.76), (xf - 0.02, 0, z1 + 0.1)),
        ((xm, 0, 2.72), (-0.05, 0, 1.98)),
        ((-0.05, 0, 1.98), (-0.05, 0, 1.77)),
    ):
        bm.tube([a_, b_], 0.008, rig, seg=5)
    for s in (1, -1):
        for xx in (xm - 0.3, xm + 0.3):
            bm.tube([(xm, s * 0.05, 2.38), (xx, s * (H.pt(xx, HP)[1] - th / 2), H.sheer(xx) + 0.035)], 0.007, rig, seg=5)
    bm.cube((-0.05, 0, 1.72), (0.06, 0.05, 0.1), dark)  # cargo block + hook, hauled up clear of the hatch cover
    bm.tube(spline([(-0.05, 0, 1.67), (-0.05, 0, 1.6), (-0.02, 0, 1.57), (0.0, 0, 1.61)], 3), 0.012, steel, seg=6)
    P.append(bm.obj("mast"))
    P.append(lib.lathe([(0.0, 0), (0.055, 0.0), (0.055, 0.025), (0.045, 0.03)], (xm, 0, 2.78), dark, seg=16))  # masthead lantern
    P.append(lib.lathe([(0.045, 0), (0.05, 0.02), (0.05, 0.075), (0.045, 0.09)], (xm, 0, 2.81), white_l, seg=16, cap=False))
    P.append(lib.lathe([(0.058, 0), (0.058, 0.012), (0.04, 0.04), (0.012, 0.055), (0.012, 0.075), (0.0, 0.078)], (xm, 0, 2.9), dark, seg=16))
    for k in range(3):
        a = 2 * PI * k / 3 + 0.5
        P.append(lib.rod((xm + 0.049 * math.cos(a), 0.049 * math.sin(a), 2.81), (xm + 0.049 * math.cos(a), 0.049 * math.sin(a), 2.9), 0.006, dark))
    # ---- hatch, windlass + chain + anchor, bollards, bow pulpit ----
    xh = 0.2
    P.append(lib.box((0.78, 0.96, 0.22), (xh, 0, dz(xh) + 0.1), cab, 0.03))
    P.append(lib.box((0.64, 0.82, 0.004), (xh, 0, dz(xh) + 0.212), M("#0b0c0e", 0.95), 0.0))  # the dark hold under the lid
    # the hatch cover slides off sideways onto its +y runners (0 shut .. 1 = 0.5 m aside; a hinged lid would hit the
    # cargo fall that hangs over the hatch)
    with lib.part("hatch", kind="slide", pivot=(xh, 0, dz(xh) + 0.246), axis=(0, 1, 0), lo=0, hi=0.5):
        P.append(lib.box((0.86, 1.04, 0.06), (xh, 0, dz(xh) + 0.246), hullm, 0.025))
        for y in (-0.3, 0.3):
            bh_ = B()
            bh_.tube(spline([(xh - 0.12, y, dz(xh) + 0.27), (xh, y, dz(xh) + 0.33), (xh + 0.12, y, dz(xh) + 0.27)], 3), 0.014, steel, seg=6)
            P.append(bh_.obj("hdl"))
    xwl = 2.4
    zwl = dz(xwl)
    P.append(lib.box((0.34, 0.6, 0.16), (xwl, 0, zwl + 0.07), dark, 0.03))
    P.append(lib.cyl(0.1, 0.5, (xwl, 0, zwl + 0.27), hullm, rot=R90X, seg=20, bevel=0.01))
    for y in (-0.31, 0.31):
        P.append(
            lib.lathe(
                [(0.0, -0.04), (0.16, -0.04), (0.17, -0.02), (0.13, 0.0), (0.17, 0.02), (0.16, 0.04), (0.0, 0.04)],
                (xwl, y, zwl + 0.27),
                steel,
                seg=20,
                rot=R90X,
            )
        )
    hx = 3.05
    chain(
        P,
        [(xwl + 0.08 + (hx - xwl - 0.1) * i / 9, 0.31, zwl + 0.12 - 0.08 * math.sin(PI * i / 9) + (dz(hx) - zwl) * i / 9) for i in range(10)],
        steel,
        r=0.026,
        wire=0.009,
    )
    ya = H.y_at(2.6, 0.95) + 0.03
    ba = B()
    ang = -math.atan2(H.y_at(2.75, 0.95) - H.y_at(2.45, 0.95), 0.3)
    ba.cube((2.6, ya, 1.06), (0.05, 0.04, 0.42), dark, rot=(0, 0, -ang))
    ba.cube((2.6, ya, 0.86), (0.28, 0.05, 0.05), dark, rot=(0, 0, -ang))
    for s in (-1, 1):
        ba.cube((2.6 + s * 0.13, ya, 0.91), (0.05, 0.05, 0.14), dark, rot=(0, s * 0.4, -ang))
    P.append(ba.obj("anchor"))
    P.append(lib.torus(0.05, 0.015, (2.6, ya, 1.29), dark, rot=R90X, seg=12, mseg=5))
    # mooring line coiled by the bow bollards, a heap of net with floats on the foredeck
    for i, (r, z) in enumerate(((0.17, 0.0), (0.15, 0.025), (0.13, 0.05))):
        P.append(lib.torus(r, 0.022, (2.55, 0.52, dz(2.55, 0.52) + 0.02 + z), rope, seg=24, mseg=6))
    bn = B()
    net_pile(bn, 1.55, -0.48, 0.38, 0.25, 3, net, floatm, rope, lambda x, y: dz(x, y) - 0.02)
    P.append(bn.obj("netpile"))
    for xb_, ys in ((2.85, 0.38), (-2.95, 0.62)):
        for y in (ys, -ys):
            P.append(lib.lathe([(0.07, 0), (0.06, 0.03), (0.055, 0.16), (0.08, 0.18), (0.08, 0.21), (0.0, 0.215)], (xb_, y, dz(xb_, y) - 0.01), dark, seg=14))
    bp = B()
    rail = []
    for xx in [1.9 + 0.2 * i for i in range(8)]:
        yy = H.pt(xx, HP)[1] - th / 2
        rail.append((xx, yy, H.sheer(xx) + 0.32))
    tip = (3.42, 0.0, H.sheer(L2) + 0.32)
    bp.tube(spline(rail + [tip] + mirror(list(reversed(rail))), 2), 0.018, steel, seg=8)
    for p in rail[::2] + mirror(rail[::2]):
        bp.cone((p[0], p[1], p[2] - 0.16), 0.014, 0.014, 0.32, steel, seg=6)
    P.append(bp.obj("pulpit"))
    # ---- aft deck: net drum with floats, fish crates, dhan buoys ----
    xd = -2.72
    zc = dz(xd) + 0.56
    for y in (-0.76, 0.76):
        P.append(lib.box((0.14, 0.08, 0.6), (xd - 0.1, y, dz(xd) + 0.28), hullm, 0.02, rot=(0, 0.3, 0)))
        P.append(lib.box((0.14, 0.08, 0.6), (xd + 0.1, y, dz(xd) + 0.28), hullm, 0.02, rot=(0, -0.3, 0)))
    P.append(lib.cyl(0.07, 1.62, (xd, 0, zc), steel, rot=R90X, seg=16, bevel=0.01))
    bf = B()
    with lib.part("drum", kind="spin", pivot=(xd, 0, zc), axis=(0, 1, 0)):
        for y in (-0.68, 0.68):
            P.append(lib.lathe([(0.0, -0.02), (0.48, -0.02), (0.5, 0.0), (0.48, 0.02), (0.0, 0.02)], (xd, y, zc), hullm, seg=36, rot=R90X))
        drum_net(bf, xd, zc, 0.655, 0.36, net, M(shade(v.get("net", "#2f6b52"), 0.6), 0.9), floatm, rope)
    # stern roller on the transom cap, net tail running off the drum, over the roller and down the transom
    zr = H.sheer(-L2) + 0.035 + 0.06
    xr_ = -L2 - 0.03
    bf.cone((xr_, 0.6, zr), 0.06, 0.06, 0.62, steel, seg=16, rot=R90X)
    for y in (0.27, 0.93):
        bf.cube((xr_, y, zr - 0.04), (0.16, 0.04, 0.16), dark)
    a0 = math.radians(205)
    tail = [
        (xd + 0.4 * math.cos(a0), 0.6, zc + 0.4 * math.sin(a0)),
        (-3.12, 0.6, zr + 0.1),
        (xr_ - 0.02, 0.6, zr + 0.075),
        (xr_ - 0.075, 0.6, zr + 0.02),
        (xr_ - 0.1, 0.6, zr - 0.12),
        (xr_ - 0.09, 0.6, zr - 0.25),
        (xr_ - 0.11, 0.6, zr - 0.36),
    ]
    tail = spline(tail, 3)
    for k in range(4):  # the tail as a bundle of net folds, floats on the outer one
        yk = 0.44 + 0.1 * k
        bf.tube(
            [(x - 0.008 * math.sin(0.7 * i + 1.7 * k), yk + 0.018 * math.sin(0.55 * i + 2 * k), z) for i, (x, _, z) in enumerate(tail)],
            [0.055 + 0.008 * math.sin(0.9 * i + k) for i in range(len(tail))],
            net,
            seg=8,
        )
    for i in range(4, len(tail), 3):
        bf.uvs((tail[i][0] - 0.02, 0.8, tail[i][2]), 0.042, floatm, seg=8, rings=5, scale=(1, 1, 1.3))
    for k in range(5):  # floats hung on the aft bulwark (-y side)
        xx = -2.25 + 0.22 * k
        yy = -(H.pt(xx, HP)[1] + 0.05)
        bf.uvs((xx, yy, H.sheer(xx) - 0.22), 0.075, floatm, seg=12, rings=8)
        bf.tube([(xx, yy + 0.04, H.sheer(xx) + 0.035), (xx, yy, H.sheer(xx) - 0.15)], 0.006, rope, seg=5)
    for k, (xx, yy) in enumerate(((-2.05, 0.45), (-2.1, -0.5))):  # dhan buoys: pole, float, flag
        bf.tube([(xx, yy, dz(xx, yy)), (xx + 0.12, yy, 2.45)], 0.018, dark, seg=6)
        bf.uvs((xx + 0.02, yy, dz(xx, yy) + 0.2), 0.13, floatm, seg=14, rings=8)
        wflag(bf, (xx + 0.12, yy, 2.43), 0.3, 0.2, [(0.0, 1.0, crate2 if k else M("#202226", 0.6))], d=1, amp=0.03)
    P.append(bf.obj("floats"))
    for i, (xx, yy, zz, m_) in enumerate(((-1.95, 0.52, 0, crate1), (-1.95, 0.52, 0.17, crate2), (-1.95, 0.0, 0, crate1), (-2.0, 0.26, 0.34, crate1))):
        zb_ = dz(xx, yy) + zz
        P.append(lib.box((0.44, 0.3, 0.16), (xx, yy, zb_ + 0.08), m_, 0.02))
        for s in (1, -1):
            P.append(lib.box((0.1, 0.01, 0.035), (xx, yy + s * 0.151, zb_ + 0.115), dark, 0.0))
    # ---- tyre fenders on ropes, portholes, registration number + name ----
    for s in (1, -1):
        for xx in (-1.9, -0.2, 1.4):
            zt = H.sheer(xx) - 0.46
            yt_ = H.y_at(xx, zt) + 0.06
            P.append(lib.torus(0.15, 0.055, (xx, s * yt_, zt), rubber, rot=R90X, seg=24, mseg=8))
            br = B()
            br.tube(
                [(xx, s * (H.pt(xx, HP)[1] - 0.02), H.sheer(xx) + 0.04), (xx, s * (H.pt(xx, HP)[1] + 0.04), H.sheer(xx) + 0.02), (xx, s * yt_, zt + 0.16)],
                0.009,
                rope,
                seg=5,
            )
            P.append(br.obj("tyre_rope"))
        # registration painted big on the bow topsides, under the rubbing strake, wrapped onto the hull flare
        xn = 2.0
        zn = 0.655
        P.append(
            wrap_text(
                v.get("reg", "BF 27"),
                0.3,
                M("#f6f4ee", 0.4),
                lambda u, vv, w, s=s: (lambda x, z: (x, s * (H.y_off(x, z, 0.004) + 0.006 + w), z))(xn - s * u, zn + vv),
                ext=0.006,
                step=0.04,
                vstep=0.05,
            )
        )
    xt_ = -L2 - 0.06 * 0.5 - 0.025
    P.append(text(v.get("name", "MARIA"), (xt_, 0, 0.78), (HP, 0, -HP), 0.2, M("#f6f4ee", 0.4), 0.01))
    return lib.join(P, "fishing")


# ---------------- warship (WW2 destroyer) ----------------
def railing(b, pts, m, hs=(0.3, 0.55), spacing=0.55, r=0.013):
    """stanchions every 'spacing' along the base polyline pts + one tube rail per height in hs"""
    P = [Vector(p) for p in pts]
    acc, nxt = 0.0, 0.0
    for a, c in zip(P, P[1:]):
        seg = (c - a).length
        while nxt <= acc + seg:
            q = a + (c - a) * ((nxt - acc) / max(seg, 1e-6))
            b.cone((q.x, q.y, q.z + hs[-1] / 2), r * 1.1, r * 1.1, hs[-1], m, seg=6)
            nxt += spacing
        acc += seg
    for h in hs:
        b.tube([(p.x, p.y, p.z + h) for p in P], r, m, seg=6, caps=True)


def portholes(b, H, xs, z, rim, pane, s):
    for x in xs:
        y = H.y_at(x, z)
        dyx = (H.y_at(x + 0.05, z) - H.y_at(x - 0.05, z)) / 0.1
        yaw = math.atan(dyx) * s
        b.cone((x, s * (y + 0.004), z), 0.075, 0.075, 0.03, rim, seg=12, rot=(HP, 0, yaw))
        b.cone((x, s * (y + 0.012), z), 0.058, 0.058, 0.03, pane, seg=12, rot=(HP, 0, yaw))


# ---- wall furniture (warship superstructure, wheelhouses): one local frame per wall face ----
FACE = {"+x": 0.0, "+y": HP, "-x": PI, "-y": -HP}
ZV = Vector((0, 0, 1))


def _fr(face):
    a = FACE[face]
    return Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)), a


def wband(b, c, face, L, h, n, glass, frame, visor=None, fw=0.045, mull=0.03):
    """a run of n windows on a wall (c = centre on the wall face): ONE glass strip behind thin mullions and a light
    frame (reads as windows, not vent slits), a sill and an optional raked visor (eyebrow) above"""
    N, T, a = _fr(face)
    c = Vector(c)
    b.cube(tuple(c + N * 0.006), (0.02, L, h), glass, rot=(0, 0, a))
    for k in (-1, 1):
        b.cube(tuple(c + N * 0.02 + ZV * k * (h / 2 + fw / 2 - 0.006)), (0.04, L + 2 * fw, fw), frame, rot=(0, 0, a))
    for k in range(n + 1):
        b.cube(tuple(c + N * 0.02 + T * (-L / 2 + L * k / n)), (0.04, fw if k in (0, n) else mull, h), frame, rot=(0, 0, a))
    b.cube(tuple(c + N * 0.045 + ZV * (-h / 2 - fw + 0.012)), (0.07, L + 2 * fw + 0.04, 0.025), frame, rot=(0, 0, a))  # sill
    if visor:
        b.cube(tuple(c + N * 0.08 + ZV * (h / 2 + fw + 0.012)), (0.16, L + 2 * fw + 0.06, 0.022), visor, rot=(0, 0.22, a))


def pwin(b, c, face, w, h, glass, frame, shine, fw=0.06):
    """one framed window on a flat wall (c = centre on the face): tinted glass pane, two painted sky streaks across
    its upper corner, a thick four-bar frame (a middle mullion only on wide windows) and a sill"""
    N, T, a = _fr(face)
    c = Vector(c)
    b.cube(tuple(c + N * 0.008), (0.016, w, h), glass, rot=(0, 0, a))
    for off, ln, th in ((-0.08, 0.55, 0.045), (0.05, 0.4, 0.018)):
        q = c + N * 0.018 + T * (-w * 0.18 + off) + ZV * (h * 0.12 + off * 0.6)
        b.cube(tuple(q), (0.004, min(w, h) * ln, th), shine, rot=(0.8, 0, a))
    for k in (-1, 1):
        b.cube(tuple(c + N * 0.026 + ZV * k * (h / 2 + fw / 2 - 0.01)), (0.04, w + 2 * fw - 0.02, fw), frame, rot=(0, 0, a))
        b.cube(tuple(c + N * 0.026 + T * k * (w / 2 + fw / 2 - 0.01)), (0.04, fw, h), frame, rot=(0, 0, a))
    if w > 0.5:
        b.cube(tuple(c + N * 0.026), (0.04, fw * 0.7, h), frame, rot=(0, 0, a))
    b.cube(tuple(c + N * 0.05 + ZV * (-h / 2 - fw + 0.015)), (0.08, w + 2 * fw + 0.04, 0.03), frame, rot=(0, 0, a))


def door(b, c, face, w, h, slab, frame, dog, hinge=1, port=None, rim=None):
    """watertight door on a wall (c = bottom centre on the wall face): coaming frame, slab, 6 dog levers on the opening
    edge + 2 on the hinge edge, 3 hinge blocks, optional little round window"""
    N, T, a = _fr(face)
    c = Vector(c)
    r = (0, 0, a)
    b.cube(tuple(c + N * 0.012 + ZV * (h / 2 + 0.02)), (0.024, w + 0.1, h + 0.1), frame, rot=r)
    b.cube(tuple(c + N * 0.035 + ZV * (h / 2 + 0.02)), (0.03, w, h), slab, rot=r)
    for k in (-1, 1):  # top + bottom stiffener bars on the slab
        b.cube(tuple(c + N * 0.055 + ZV * (h / 2 + 0.02 + k * h * 0.36)), (0.015, w * 0.86, 0.035), slab, rot=r)
    for t, z in ((-hinge, 0.2), (-hinge, 0.5), (-hinge, 0.8), (hinge, 0.35), (hinge, 0.65)):
        p = c + N * 0.06 + T * (t * (w / 2 - 0.05)) + ZV * (0.02 + h * z)
        b.cube(tuple(p), (0.03, 0.07, 0.02), dog, rot=r)
    for z in (0.15, 0.5, 0.85):
        b.cube(tuple(c + N * 0.045 + T * (hinge * (w / 2 + 0.03)) + ZV * (0.02 + h * z)), (0.05, 0.06, 0.07), dog, rot=r)
    if port:
        q = c + N * 0.05 + ZV * (0.02 + h * 0.72)
        b.cone(tuple(q), 0.075, 0.075, 0.03, rim, seg=14, rot=(HP, 0, a + HP))
        b.cone(tuple(q + N * 0.008), 0.058, 0.058, 0.03, port, seg=14, rot=(HP, 0, a + HP))


def louvre(b, c, face, L, h, n, frame, slat, back):
    """vent grille: dark back plate, frame, n raked slats (never a black hole)"""
    N, T, a = _fr(face)
    c = Vector(c)
    b.cube(tuple(c + N * 0.008), (0.016, L, h), back, rot=(0, 0, a))
    for k in (-1, 1):
        b.cube(tuple(c + N * 0.022 + ZV * k * (h / 2 + 0.015)), (0.03, L + 0.06, 0.03), frame, rot=(0, 0, a))
        b.cube(tuple(c + N * 0.022 + T * k * (L / 2 + 0.015)), (0.03, 0.03, h + 0.06), frame, rot=(0, 0, a))
    for k in range(n):
        b.cube(tuple(c + N * 0.03 + ZV * (-h / 2 + h * (k + 0.5) / n)), (0.05, L - 0.01, 0.014), slat, rot=(0, 0.55, a))


def wport(b, c, face, r, rim, pane):
    """round port light on a flat wall"""
    N, _T, a = _fr(face)
    c = Vector(c)
    b.cone(tuple(c + N * 0.01), r + 0.018, r + 0.018, 0.03, rim, seg=14, rot=(HP, 0, a + HP))
    b.cone(tuple(c + N * 0.018), r, r, 0.03, pane, seg=14, rot=(HP, 0, a + HP))


def ladder(b, p0, p1, side, w, m, step=0.24, r=0.014, hand=0.4):
    """two rails + round rungs from p0 up to p1; rails run on as hand rails 'hand' above the top"""
    p0, p1, S = Vector(p0), Vector(p1), Vector(side).normalized() * (w / 2)
    for k in (-1, 1):
        b.tube([p0 + S * k, p1 + S * k, p1 + S * k + ZV * hand], r, m, seg=6)
    n = max(2, int((p1 - p0).length / step))
    for k in range(1, n + 1):
        q = p0 + (p1 - p0) * (k / (n + 1))
        b.tube([q - S, q + S], r * 0.8, m, seg=6)


def seam_box(b, x0, x1, y0, y1, z0, z1, m, nx=3, zs=(0.5,), w=0.016):
    """plate seams on the four walls of a box deckhouse: horizontal lines at fractions zs, vertical every (x1-x0)/nx"""
    d = 0.004
    for f in zs:
        z = z0 + (z1 - z0) * f
        for y in (y0 - d, y1 + d):
            b.ribbon([(x0 + 0.04, y, z), (x1 - 0.04, y, z)], (0, 1 if y > 0 else -1, 0), w, 0.004, m, center=True)
        for x in (x0 - d, x1 + d):
            b.ribbon([(x, y0 + 0.04, z), (x, y1 - 0.04, z)], (1 if x > (x0 + x1) / 2 else -1, 0, 0), w, 0.004, m, center=True)
    for k in range(1, nx):
        x = x0 + (x1 - x0) * k / nx
        for y in (y0 - d, y1 + d):
            b.ribbon([(x, y, z0 + 0.06), (x, y, z1 - 0.06)], (0, 1 if y > 0 else -1, 0), w, 0.004, m, center=True)


def bitts(b, x, y, z, m, cap):
    """double mooring bitts on a base plate"""
    b.cube((x, y, z + 0.015), (0.4, 0.15, 0.03), m)
    for k in (-1, 1):
        b.cone((x + k * 0.11, y, z + 0.11), 0.055, 0.05, 0.18, m, seg=12)
        b.cone((x + k * 0.11, y, z + 0.205), 0.072, 0.072, 0.02, cap, seg=12)


def mushroom(b, x, y, z, m, r=0.09):
    """mushroom deck vent"""
    b.cone((x, y, z + 0.1), 0.04, 0.04, 0.2, m, seg=10)
    b.cone((x, y, z + 0.22), r, r * 0.6, 0.06, m, seg=14)
    b.cone((x, y, z + 0.185), r, r, 0.012, m, seg=14)


def axis_for(axis, pivot, pt, want):
    """the hinge axis signed so that a small POSITIVE turn moves pt along 'want' (right-hand rule)"""
    a = Vector(axis).normalized()
    return tuple(a if a.cross(Vector(pt) - Vector(pivot)).dot(Vector(want)) >= 0 else -a)


def hatch(b, x, y, z, lx, ly, m, dog, name=None):
    """raised deck hatch with coaming, lid and dogs; name = the lid is a hinge part on its -X edge (0 shut .. 1 open
    90 deg) over a dark hold opening"""
    b.cube((x, y, z + 0.05), (lx + 0.06, ly + 0.06, 0.1), m)
    if name:
        b.cube((x, y, z + 0.1005), (lx - 0.06, ly - 0.06, 0.002), M("#0b0c0e", 0.95))
    with lib.part(name, pivot=(x - lx / 2, y, z + 0.13), axis=(0, -1, 0), lo=0, hi=90, group="hatch") if name else contextlib.nullcontext():
        b.cube((x, y, z + 0.115), (lx, ly, 0.03), m)
    for k in (-1, 1):
        for t in (-0.3, 0.3):
            b.cube((x + t * lx, y + k * (ly / 2 + 0.035), z + 0.09), (0.05, 0.02, 0.04), dog)
        b.cube((x + k * (lx / 2 + 0.035), y, z + 0.09), (0.02, 0.05, 0.04), dog)


def _applied(o):
    """bake an object's transform into its mesh (origin back at the world origin)"""
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def turret(g, dark, canvas, steel, kz=1.4, kb=1.5, kl=1.3, elev=0.07, name=None, at=(0, 0, 0), face=0.0):
    """twin gun house at the origin facing +X: barbette, sloped-front house, tapered barrels with muzzle swell and
    blast bags, sighting hoods, roof hatch, vent, rivet rows, rear ladder. The house is stretched kz tall (its plan
    already fills the forecastle), the barrels are kb thicker and kl longer and elevated a little, so the guns
    register in the side silhouette at fleet distance (reel v14). Built at the origin, then baked to 'at' turned by
    'face'. name: the house is turn part 'turret_<name>' (traverse, positive = left), the guns nested turn part
    'barrel_<name>' (positive = elevate)."""
    from mathutils import Matrix

    M4 = Matrix.Translation(at) @ Matrix.Rotation(face, 4, "Z")
    tb = lib.part(f"turret_{name}", kind="turn", pivot=tuple(at), axis=(0, 0, 1), lo=-150, hi=150) if name else contextlib.nullcontext()
    tb.__enter__()
    P = [lib.cyl(0.78, 0.28, (0, 0, 0.14), dark, seg=40, bevel=0.03), lib.cyl(0.8, 0.05, (0, 0, 0.27), g, seg=40, bevel=0.012)]
    v = [
        (-0.72, -0.62, 0.27),
        (0.55, -0.5, 0.27),
        (0.55, 0.5, 0.27),
        (-0.72, 0.62, 0.27),
        (-0.72, -0.6, 0.95),
        (0.22, -0.46, 0.95),
        (0.22, 0.46, 0.95),
        (-0.72, 0.6, 0.95),
    ]
    P.append(lib.mesh_from(v, [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], g, "house", bevel=0.05, smooth=True))
    b = B()
    for y in (-0.42, 0.42):
        b.cube((0.0, y, 1.0), (0.26, 0.13, 0.1), g)
        b.cube((0.13, y, 1.0), (0.01, 0.09, 0.05), M(**GLASS))
    b.cube((-0.42, 0.18, 0.965), (0.34, 0.36, 0.03), dark)
    b.tube(spline([(-0.5, 0.1, 0.98), (-0.42, 0.1, 1.03), (-0.34, 0.1, 0.98)], 3), 0.012, steel, seg=6)
    b.cone((-0.45, -0.3, 1.02), 0.06, 0.06, 0.12, dark, seg=12)
    b.cone((-0.45, -0.3, 1.09), 0.1, 0.03, 0.04, dark, seg=12)
    for z in (0.45, 0.6, 0.75):
        b.tube([(-0.74, -0.18, z), (-0.74, 0.18, z)], 0.012, steel, seg=6)
    # gun mantlet on the sloped face, side access doors, a seam round the house, barbette ring bolts
    b.cube((0.44, 0, 0.56), (0.07, 0.82, 0.36), dark, rot=(0, -0.45, 0))
    for s in (1, -1):
        b.cube((-0.32, s * 0.572, 0.6), (0.34, 0.03, 0.42), dark, rot=(s * 0.06, 0, s * -0.1))
        for z in (0.45, 0.6, 0.75):
            b.cube((-0.2, s * (0.585 - 0.06 * (z - 0.6)), z), (0.06, 0.03, 0.02), steel, rot=(s * 0.06, 0, s * -0.1))
        b.ribbon([(-0.7, s * 0.624, 0.34), (0.5, s * 0.513, 0.34)], (0, s, 0), 0.02, 0.006, dark, center=True)
    for k in range(20):
        a = 2 * PI * (k + 0.5) / 20
        b.cone((0.79 * math.cos(a), 0.79 * math.sin(a), 0.3), 0.022, 0.018, 0.03, steel, seg=6)
    P.append(b.obj("tparts"))
    for s in (1, -1):
        P.append(lib.rivet_row((-0.68, s * 0.59, 0.9), (0.18, s * 0.46, 0.9), 9, 0.016, g, normal=(0, s, 0)))
    h = _applied(lib.join(P, "turret_house"))
    h.scale = (1.0, 1.0, kz)
    _applied(h)
    # barrels (built at full size, not stretched): blast bag, tapered chase, muzzle swell with a bore
    Q = [h]
    zb = 0.56 * kz
    prof = [(0.1, 0), (0.1, 0.22), (0.08, 0.28), (0.068, 0.7), (0.058, 1.75), (0.067, 1.82), (0.067, 1.92), (0.04, 1.92), (0.035, 1.86)]
    trun = M4 @ Vector((0.34, 0, zb))
    gb = (
        lib.part(f"barrel_{name}", kind="turn", pivot=tuple(trun), axis=(math.sin(face), -math.cos(face), 0), lo=-5, hi=30)
        if name
        else contextlib.nullcontext()
    )
    with gb:
        for y in (-0.24, 0.24):
            Q.append(lib.lathe([(r * kb, z * kl) for r, z in prof], (0.34, y, zb), g, seg=20, rot=(0, HP - elev, 0)))
            Q.append(
                lib.lathe([(0.105 * kb, 0), (0.145 * kb, 0.05), (0.15 * kb, 0.12), (0.115 * kb, 0.2)], (0.34, y, zb), canvas, seg=20, rot=(0, HP - elev, 0))
            )
    for o in Q:  # bake the placement (parts keep their tags)
        o.matrix_world = M4 @ o.matrix_world
        _applied(o)
    t = h if name else lib.join(Q, "turret")  # named: the barrels stay their own part node
    tb.__exit__(None, None, None)
    return t


def funnel(P, x, z0, h, r, g, black, steel, brass, rake=-0.12, sy=0.62):
    """raked oval funnel: body, black cap band, dark top, two steam pipes + whistle up the aft side"""
    from mathutils import Matrix

    parts = [
        lib.lathe([(r, 0), (r * 0.985, h - 0.26), (r * 0.985, h)], (x, 0, z0), g, seg=36, cap=False),
        lib.lathe(
            [(r * 1.0, h - 0.27), (r * 1.01, h - 0.26), (r * 1.01, h + 0.03), (r * 0.93, h + 0.05), (r * 0.9, h + 0.02)], (x, 0, z0), black, seg=36, cap=False
        ),
        lib.lathe([(r * 0.92, h - 0.05), (0.0, h - 0.05)], (x, 0, z0), M("#101112", 0.7), seg=36, cap=False),
    ]
    for o in parts:
        o.scale = (1, sy, 1)
        o.rotation_euler = (0, -rake * -1 if False else rake, 0)
        P.append(o)
    rm = Matrix.Rotation(rake, 3, "Y")
    b = B()
    for dy in (-0.12, 0.12):
        a = Vector((x, 0, z0)) + rm @ Vector((-r - 0.07, dy, 0.4))
        c = Vector((x, 0, z0)) + rm @ Vector((-r - 0.07, dy, h + 0.2))
        b.tube([a, c], 0.035, g, seg=8)
        b.tube([c, c + rm @ Vector((0, 0, 0.05))], 0.045, black, seg=8)
    w = Vector((x, 0, z0)) + rm @ Vector((-r - 0.07, 0.0, h - 0.5))
    b.cone(tuple(w), 0.05, 0.04, 0.22, brass, seg=10, rot=(0, rake, 0))
    # top grille (bars across the mouth), pipe clamps, foot ring + rivets at the casing
    for k in (-1, 0, 1):
        f = 0.97 if k == 0 else 0.85  # off-centre bars shorter: the mouth is an oval
        b.cube(tuple(Vector((x, 0, z0)) + rm @ Vector((k * r * 0.42, 0, h - 0.02))), (0.035, 2 * r * sy * f, 0.03), steel, rot=(0, rake, 0))
        b.cube(tuple(Vector((x, 0, z0)) + rm @ Vector((0, k * r * sy * 0.42, h - 0.035))), (2 * r * f, 0.035, 0.03), steel, rot=(0, rake, 0))
    for zc in (0.9, h - 0.6):
        for dy in (-0.12, 0.12):
            b.cube(tuple(Vector((x, 0, z0)) + rm @ Vector((-r - 0.035, dy, zc))), (0.09, 0.1, 0.04), black, rot=(0, rake, 0))
    P.append(b.obj("fpipes"))
    for zc, rr in ((0.05, 1.04), (h * 0.5, 1.012)):
        o = lib.torus(r * rr, 0.022, tuple(Vector((x, 0, z0)) + rm @ Vector((0, 0, zc))), g, seg=40, mseg=6)
        o.scale = (1, sy, 1)
        o.rotation_euler = (0, rake, 0)
        P.append(o)


def warship(v):
    """WW2 destroyer (reel v14 fleet): flared raked bow, raised forecastle with a break, anti-fouling / boot-top,
    portholes, hull number, anchors in hawse + chain to capstans, breakwater, two twin turrets, layered bridge
    (windows, wings, searchlights, compass platform, director + rangefinder), tripod foremast with yard, crow's nest
    and radar, two raked funnels with caps + steam pipes, torpedo tubes, whalers on davits with falls, cowl vents,
    aft deckhouse with AA tub, mainmast, depth-charge racks, K-guns, railings round every deck, ensign + jack"""
    g, sup = M(v["hull"], 0.4), M(v.get("sup", v["hull"]), 0.42)
    deck, anti, boot = M(v["deck"], 0.78), M("#8a2c26", 0.55), M("#1c1d20", 0.5)
    dark, black = M(v.get("dark", "#4c5258"), 0.45, 0.2), M("#17181a", 0.55)
    steel, brass, glass = M("#c3c7cb", 0.3, 0.85), M(**BRASS), M(**GLASS)
    canvas, white = M("#cbbf9f", 0.85), M("#f2f0ea", 0.4)
    lit = v.get("lit")
    pane = M("#ffd98a", 0.2, emit="#ffcf6b", strength=2.2) if lit else M("#1b232c", 0.08, 0.3)
    lamp = lamp_mat("#fff1c4", v["tags"], strength=2.5)
    prim = brass if lit else M(shade(v["hull"], 0.72), 0.42)  # port light rims: painted grey by day, brass when lit
    railm = M(shade(v.get("sup", v["hull"]), 1.12), 0.42, 0.15)  # painted rails (bare steel sparkles at distance)
    L2, xb = 8.8, 2.4
    H = Hull(
        lambda x: max(0.03, 1.38 * max(0.0, 1 - (x / L2) ** 2.1) ** 0.55 if x >= 0 else 1.38 * (1 - 0.36 * (-x / L2) ** 2.4)),
        lambda x: 0.45 * sstep(0.82 * L2, L2, x) ** 1.5 if x > 0 else 0.5 * (-x / L2) ** 4,
        lambda x: 1.5 + (1.06 * sstep(0.3 * L2, L2, x) ** 1.2 if x > 0 else 0.08 * (x / L2) ** 2),
        lambda x: 0.12 + 0.8 * (x / L2) ** 2.2 if x > 0 else 0.08,
        lambda x, s: 0.6 * sstep(0.8 * L2, L2, x) * s**1.5 - 0.12 * sstep(-0.9 * L2, -L2, x) * s,
        top=lambda x: 2.2 + 0.36 * ((x - xb) / (L2 - xb)) ** 2 if x > xb else 0.0,
    )
    bw = lambda x: 0.24 if x > xb else 0.05
    camber, th = 0.06, 0.05
    xs = sorted([x for x in stations(-L2, L2, 64) if abs(x - xb) > 0.08] + [xb - 0.012, xb + 0.012])
    ib = max(i for i, x in enumerate(xs) if x < xb)

    b = B()
    R = decked(H, xs, 0.68, 0.12, 0, bw, camber, th, dict(anti=anti, boot=boot, hull=g, stripe=g, cap=g, bulw=g, deck=deck), zrows=(1.12, 1.44))

    loft(b, R, flat_bands=(ib,), caps=(g, g))
    dz, half = deck_of(H, bw, camber, th)
    keel_stem(b, H, xs, -7.5, 0.05, 0.1, black, head=0.02)
    seams(b, H, (1.02, 1.3), -8.6, 8.9, M(shade(v["hull"], 0.8), 0.45), below=0.05, step=0.3, w=0.018)
    seams(b, H, (1.62, 2.0), xb + 0.05, 8.9, M(shade(v["hull"], 0.8), 0.45), below=0.1, step=0.3, w=0.018)
    seamm = M(shade(v["hull"], 0.8), 0.45)
    for s in (1, -1):  # the horizontal seams carried up the vertical forecastle side (above the shape sheer)
        for z in (1.62, 2.0):
            run = [(x, s * (H.pt(x, HP)[1] + 0.002), z) for x in [xb + 0.12 + 0.3 * i for i in range(17)] if H.sheer(x) < z - 0.02 and z < H.top(x) - 0.1]
            if len(run) > 1:
                b.ribbon(run, (0, s, 0), 0.018, 0.005, seamm, center=True)
    plating(b, H, [(0.82, 1.02, -8.3, 7.0), (1.02, 1.3, -8.3, 7.0), (1.3, 1.62, -8.3, 7.0), (1.62, 2.0, xb + 0.1, 7.0)], -8.3, 6.9, seamm)
    # scuppers along the deck edge with rust / grime streaks running down the topsides; rust under the hawse pipes
    rust, grime = M(mix(v["hull"], "#8e5232", 0.3), 0.5), M(shade(v["hull"], 0.87), 0.48)
    scup = M(shade(v["hull"], 0.45), 0.6)
    for k, xx in enumerate((-7.3, -6.0, -4.75, -3.5, -2.2, -0.95, 0.45, 1.75, 3.3, 4.55, 5.8)):
        zt = H.top(xx) - (0.1 if xx < xb else 0.32)
        ln = (0.42, 0.62, 0.34, 0.55, 0.48)[k % 5]
        for s in (1, -1):
            p = side_pt(H, xx, zt, 0.004)
            b.cube((p[0], s * (p[1] - 0.004), zt), (0.1, 0.014, 0.032), scup)
            vstripe(b, H, xx + 0.01 * s, max(0.84, zt - 0.03 - ln), zt - 0.025, s, rust if k % 2 else grime, [0.025, 0.06, 0.09, 0.1], n=4)
    for s in (1, -1):
        for dx, ln in ((-0.09, 0.55), (0.07, 0.4)):
            vstripe(b, H, 8.0 + dx, 1.5 - ln, 1.5, s, rust, [0.012, 0.03, 0.045, 0.05], n=4)
    for s in (1, -1):
        portholes(b, H, [2.9 + 0.42 * i for i in range(9)], 1.82, prim, pane, s)  # stop short of the hull number
        portholes(b, H, [-7.6 + 0.45 * i for i in range(15)], 1.18, prim, pane, s)
    # railings: main deck edges + stern, forecastle bulwark tops
    for s in (1, -1):
        main = [(x, s * (H.pt(x, HP)[1] - th / 2), H.top(x)) for x in [-8.55 + 0.5 * i for i in range(22)] if x < xb - 0.05]
        railing(b, main, railm)
        fc = [(x, s * (H.pt(x, HP)[1] - th / 2), H.top(x)) for x in [xb + 0.1 + 0.45 * i for i in range(14)]]
        railing(b, fc, railm, hs=(0.18, 0.34))
    xs0 = -8.62
    yst = H.pt(xs0, HP)[1] - th / 2
    railing(b, [(xs0, -yst, H.top(xs0)), (xs0, yst, H.top(xs0))], railm)
    # deck fittings: mooring bitts along both sides, mushroom vents, dogged hatches, deck plate seams
    dseam = M(shade(v["deck"], 1.3), 0.7)
    for s in (1, -1):
        for xx in (4.95, -1.95, -6.3):
            yy = s * (half(xx) - 0.3)
            bitts(b, xx, yy, dz(xx, yy) - 0.01, dark, black)
        for xx, yy in ((5.3, 0.4), (-4.3, 0.45)):
            mushroom(b, xx, s * yy, dz(xx, yy) - 0.01, dark)
    for k, (xx, lx, ly) in enumerate(((4.95, 0.4, 0.5), (-4.45, 0.4, 0.45), (-7.15, 0.4, 0.4))):
        hatch(b, xx, 0, dz(xx) - 0.01, lx, ly, g, black, name=f"hatch_{k + 1}")
    for x0_, x1_ in ((-8.45, xb - 0.08), (xb + 0.08, 8.2)):
        n_ = int((x1_ - x0_) / 0.25)
        for yy in (-0.5, 0.5):
            b.ribbon(
                [(x0_ + (x1_ - x0_) * i / n_, yy, dz(x0_ + (x1_ - x0_) * i / n_, yy) + 0.003) for i in range(n_ + 1)],
                (0, 0, 1),
                0.02,
                0.004,
                dseam,
                center=True,
            )
        for xx in [x0_ + 0.5 + 1.1 * i for i in range(int((x1_ - x0_ - 0.5) / 1.1) + 1)]:
            hh = half(xx) - 0.08
            b.ribbon([(xx, -hh + 2 * hh * j / 8, dz(xx, -hh + 2 * hh * j / 8) + 0.003) for j in range(9)], (0, 0, 1), 0.02, 0.004, dseam, center=True)
    # breakwater, capstans, hawse chain, jackstaff
    xbw = 7.35
    for s in (1, -1):
        b.cube((xbw, s * 0.42, dz(xbw) + 0.14), (0.9, 0.04, 0.3), g, rot=(0, 0, -s * 0.55))
    for s in (1, -1):
        y = s * 0.3
        b.cone((7.85, y, dz(7.85) + 0.08), 0.13, 0.1, 0.16, dark, seg=16)
        b.cone((7.85, y, dz(7.85) + 0.2), 0.08, 0.13, 0.08, dark, seg=16)
    xj = xs[-1] + H.rake(xs[-1], 1.0) - 0.1
    b.tube([(xj, 0, H.top(L2)), (xj + 0.04, 0, H.top(L2) + 0.9)], [0.025, 0.015], steel, seg=6)
    jb = M("#2b4f8a", 0.6)
    wflag(b, (xj - 0.01, 0, H.top(L2) + 0.89), 0.34, 0.22, [(0.0, 0.4, jb), (0.4, 0.6, white), (0.6, 1.0, jb)], d=-1, amp=0.03, droop=0.02)
    # stern: depth-charge racks with drums, K-guns, ensign staff + flag
    for s in (1, -1):
        for dy in (-0.11, 0.11):
            b.cube((-7.95, s * 0.55 + dy, dz(-7.95) + 0.18), (1.0, 0.035, 0.035), steel, rot=(0, -0.08, 0))
        for k in range(4):
            xx = -8.3 + 0.24 * k
            b.cone((xx, s * 0.55, dz(xx) + 0.31 + 0.02 * k), 0.12, 0.12, 0.22, black, seg=12, rot=R90X)
            b.cone((xx, s * 0.55, dz(xx) + 0.31 + 0.02 * k), 0.125, 0.125, 0.04, M("#c8b04a", 0.5), seg=12, rot=R90X)
        b.cone((-6.9, s * 0.95, dz(-6.9) + 0.08), 0.12, 0.1, 0.16, dark, seg=12)
        b.cone((-6.9, s * 1.02, dz(-6.9) + 0.3), 0.07, 0.07, 0.4, dark, seg=12, rot=(s * -0.7, 0, 0))
    xe = xs0 - 0.05
    b.tube([(xe, 0, H.top(xs0)), (xe - 0.03, 0, H.top(xs0) + 1.25)], [0.028, 0.016], steel, seg=6)
    ens_r, ens_b = M("#c8302a", 0.6), M("#24407a", 0.6)  # naval ensign: white field, red cross, blue canton
    wflag(b, (xe - 0.03, 0, H.top(xs0) + 1.24), 0.6, 0.36, [(0.0, 1.0, white)], d=-1, amp=0.05, droop=0.03)
    wflag(b, (xe - 0.03, 0, H.top(xs0) + 1.24), 0.6, 0.36, [(0.4, 0.6, ens_r)], d=-1, amp=0.05, droop=0.03, t=0.018)
    wflag(b, (xe - 0.03, 0, H.top(xs0) + 1.24), 0.6, 0.36, [(0.0, 1.0, ens_r)], d=-1, amp=0.05, droop=0.03, t=0.018, u=(0.44, 0.56))
    wflag(b, (xe - 0.03, 0, H.top(xs0) + 1.24), 0.6, 0.36, [(0.0, 0.4, ens_b)], d=-1, amp=0.05, droop=0.03, t=0.024, u=(0.0, 0.44))
    o = b.obj("hull")
    P = [o]
    # anchors in the hawse on both bow sides + chain to the capstans
    anc = M("#4a4f55", 0.42, 0.55)
    hplate = M(shade(v["hull"], 1.28), 0.4)
    for s in (1, -1):
        za, xa = 1.78, 8.05
        ya = H.y_at(xa, za)
        yaw = math.atan((H.y_at(xa + 0.1, za) - H.y_at(xa - 0.1, za)) / 0.2) * s
        zc = za + 0.14  # hawse plate laid on the flared bow at its own height, tilted with the flare
        pc = side_pt(H, xa, zc, 0.012)
        fl = math.atan((side_pt(H, xa, zc + 0.1, 0)[1] - side_pt(H, xa, zc - 0.1, 0)[1]) / 0.2)
        rp = (HP - s * fl, 0, yaw)
        P.append(lib.cyl(0.21, 0.035, (pc[0], s * pc[1], zc), hplate, rot=rp, seg=24, bevel=0.01))
        pp = side_pt(H, xa, za + 0.18, 0.03)
        P.append(lib.torus(0.13, 0.03, (pp[0], s * pp[1], za + 0.18), hplate, rot=rp, seg=20, mseg=6))
        P.append(lib.cyl(0.11, 0.02, (pp[0], s * (pp[1] - 0.006), za + 0.18), black, rot=rp, seg=16, bevel=0))
        ba = B()
        ba.cube((xa, s * (ya + 0.06), za), (0.07, 0.05, 0.42), anc, rot=(0, 0, yaw))  # shank
        ba.cube((xa, s * (ya + 0.06), za - 0.2), (0.36, 0.06, 0.07), anc, rot=(0, 0, yaw))  # crown
        for k in (-1, 1):
            ba.cube((xa + k * 0.16, s * (ya + 0.06), za - 0.12), (0.08, 0.07, 0.19), anc, rot=(0, k * 0.45, yaw))  # flukes
        P.append(ba.obj("anchor"))
    bn = B()  # navel pipes on the forecastle + the cable to the capstans (kept inside the deck edge)
    for s in (1, -1):
        bn.cone((8.17, s * 0.27, dz(8.17) + 0.025), 0.075, 0.065, 0.05, dark, seg=14)
        bn.cone((8.17, s * 0.27, dz(8.17) + 0.05), 0.05, 0.05, 0.012, black, seg=14)
    P.append(bn.obj("navel"))
    for s in (1, -1):
        chain(P, [(8.13 - 0.07 * i, s * (0.28 + 0.004 * i), dz(8.0) + 0.04) for i in range(4)], black, r=0.035, wire=0.011)
    # turrets: A on the forecastle, Y aft (facing astern)
    for tag, xt, face in (("a", 6.3, 0.0), ("y", -5.7, PI)):
        P.append(turret(g, dark, canvas, steel, name=tag, at=(xt, 0, dz(xt) - 0.2), face=face))
    # bridge: deckhouse, bridge with windows + wings, compass platform with dodger, director + rangefinder
    zf = dz(3.6, 1.0)
    P.append(lib.box((2.2, 2.0, 0.9), (3.6, 0, zf + 0.45), sup, 0.05))
    z2 = zf + 0.9
    P.append(lib.box((1.6, 1.8, 0.78), (3.75, 0, z2 + 0.39), sup, 0.05))
    P.append(lib.box((1.66, 1.86, 0.05), (3.75, 0, z2 + 0.8), dark, 0.015))
    # superstructure furniture: framed window bands with visors, watertight doors, port lights, louvres, ladders, seams
    light = M(shade(v.get("sup", v["hull"]), 1.22), 0.36)
    seam = M(shade(v.get("sup", v["hull"]), 0.82), 0.45)
    bs = B()
    wband(bs, (4.55, 0, z2 + 0.48), "+x", 1.5, 0.3, 6, pane, light, visor=sup)
    for s in (1, -1):
        fs = "+y" if s > 0 else "-y"
        wband(bs, (3.6, s * 0.9, z2 + 0.48), fs, 0.9, 0.3, 3, pane, light, visor=sup)
        door(bs, (3.15, s * 1.0, zf), fs, 0.44, 0.72, sup, dark, black, hinge=-s, port=pane, rim=prim)
        wport(bs, (3.58, s * 1.0, zf + 0.55), fs, 0.065, prim, pane)
        ladder(bs, (2.72, s * 1.03, zf), (2.72, s * 1.03, z2 - 0.02), (1, 0, 0), 0.34, steel)
        louvre(bs, (4.7, s * 0.55, zf + 0.5), "+x", 0.36, 0.3, 5, light, dark, black)
        wport(bs, (4.7, s * 0.12, zf + 0.55), "+x", 0.06, prim, pane)
    seam_box(bs, 2.5, 4.7, -1.0, 1.0, zf, zf + 0.9, seam, nx=4, zs=(0.25, 0.85))
    seam_box(bs, 2.95, 4.55, -0.9, 0.9, z2, z2 + 0.78, seam, nx=3, zs=(0.12,))
    P.append(bs.obj("bridge_kit"))
    for s in (1, -1):
        P.append(lib.box((0.7, 0.48, 0.06), (4.1, s * 1.13, z2 + 0.02), sup, 0.015))
        P.append(lib.box((0.7, 0.04, 0.3), (4.1, s * 1.36, z2 + 0.2), sup, 0.01))
        P.append(lib.box((0.04, 0.48, 0.3), (4.44, s * 1.13, z2 + 0.2), sup, 0.01))
        P.append(lib.lathe([(0.0, -0.12), (0.1, -0.11), (0.13, -0.02), (0.13, 0.06), (0.0, 0.06)], (4.12, s * 1.15, z2 + 0.48), dark, seg=20, rot=R90Y))
        P.append(lib.cyl(0.12, 0.02, (4.19, s * 1.15, z2 + 0.48), lamp if lit else M("#7d8e9a", 0.08, 0.4), rot=R90Y, seg=20, bevel=0))
        P.append(lib.box((0.06, 0.06, 0.3), (4.1, s * 1.15, z2 + 0.22), dark, 0.01))
    z3 = z2 + 0.83
    P.append(lib.box((1.5, 1.75, 0.06), (3.85, 0, z3), sup, 0.02))
    P.append(lib.box((0.05, 1.75, 0.32), (4.58, 0, z3 + 0.17), sup, 0.012))
    P.append(lib.box((0.05, 1.8, 0.04), (4.64, 0, z3 + 0.29), dark, 0.0))
    for s in (1, -1):
        P.append(lib.box((1.0, 0.05, 0.32), (4.1, s * 0.86, z3 + 0.17), sup, 0.012))
    P.append(lib.cyl(0.28, 0.16, (3.45, 0, z3 + 0.1), dark, seg=24, bevel=0.02))
    P.append(lib.box((0.72, 0.66, 0.48), (3.45, 0, z3 + 0.42), sup, 0.06))
    P.append(lib.cyl(0.07, 1.5, (3.5, 0, z3 + 0.58), dark, rot=R90X, seg=16, bevel=0.01))
    for s in (1, -1):
        P.append(lib.box((0.16, 0.12, 0.18), (3.5, s * 0.78, z3 + 0.58), dark, 0.02))
    P.append(lib.cyl(0.1, 0.02, (3.82, 0, z3 + 0.5), glass, rot=R90Y, seg=16, bevel=0))
    # tripod foremast: pole, legs, crow's nest, yard with lamps, radar frame, topmast light, signal halyards
    xm, zm0 = 2.75, zf + 0.9
    bm = B()
    bm.tube([(xm, 0, zm0), (xm, 0, 6.88)], [0.075, 0.04], sup, seg=12)
    for s in (1, -1):
        bm.tube([(xm - 0.18, s * 0.62, zm0), (xm - 0.02, s * 0.04, 4.9)], 0.045, sup, seg=10)
        bm.cube((xm - 0.18, s * 0.62, zm0 + 0.012), (0.14, 0.14, 0.024), dark)
    bm.tube([(xm, -1.15, 5.7), (xm, 1.15, 5.7)], [0.03, 0.03], sup, seg=8)
    for s in (1, -1):
        bm.cone((xm, s * 1.12, 5.66), 0.025, 0.025, 0.06, lamp, seg=8)
        bm.tube([(xm, s * 1.1, 5.7), (4.1, s * 1.3, z2 + 0.32)], 0.006, M("#2a2b2d", 0.7), seg=4)
    bm.cube((xm + 0.05, 0, 6.32), (0.06, 0.8, 0.42), dark)
    for k in range(5):
        bm.cube((xm + 0.09, -0.32 + 0.16 * k, 6.32), (0.03, 0.025, 0.4), steel)
    bm.cone((xm, 0, 6.92), 0.03, 0.03, 0.06, lamp, seg=8)
    P.append(bm.obj("mast"))
    P.append(lib.lathe([(0.0, 0.0), (0.27, 0.0), (0.28, 0.02), (0.28, 0.3), (0.25, 0.3), (0.25, 0.04), (0.08, 0.04)], (xm, 0, 4.75), sup, seg=28, cap=False))
    # funnels on casings, torpedo tubes, whalers on davits, cowl vents, light AA guns
    zm = dz(0.0)
    for xf_, hf in ((1.35, 2.5), (-1.1, 2.3)):
        P.append(lib.box((1.5, 1.3, 0.45), (xf_, 0, zm + 0.2), sup, 0.05))
        bc = B()
        for s in (1, -1):
            for k in range(3):
                louvre(bc, (xf_ - 0.42 + 0.42 * k, s * 0.65, zm + 0.2), "+y" if s > 0 else "-y", 0.28, 0.24, 4, light, dark, black)
        seam_box(bc, xf_ - 0.75, xf_ + 0.75, -0.65, 0.65, zm - 0.02, zm + 0.42, seam, nx=2, zs=(0.82,))
        P.append(bc.obj("casing"))
        funnel(P, xf_, zm + 0.42, hf, 0.56, sup, black, steel, brass)
    xt0 = 0.12
    P.append(lib.cyl(0.38, 0.14, (xt0, 0, zm + 0.07), dark, seg=24, bevel=0.02))
    P.append(lib.box((1.1, 0.8, 0.12), (xt0, 0, zm + 0.2), sup, 0.03))
    for y in (-0.24, 0.0, 0.24):
        P.append(lib.cyl(0.1, 1.9, (xt0 + 0.1, y, zm + 0.38), g, rot=R90Y, seg=16, bevel=0.015))
        P.append(lib.cyl(0.108, 0.06, (xt0 + 1.05, y, zm + 0.38), dark, rot=R90Y, seg=16, bevel=0.01))
        P.append(lib.cyl(0.108, 0.08, (xt0 - 0.85, y, zm + 0.38), dark, rot=R90Y, seg=16, bevel=0.01))
    P.append(lib.box((0.3, 0.3, 0.3), (xt0 - 0.65, 0.42, zm + 0.42), sup, 0.03))
    bw_ = B()
    for s in (1, -1):
        whaler(bw_, (0.12, s * 1.0, zm + 0.78), 1.7, 0.24, 0.3, white, canvas, M("#8a5a32", 0.65))
        for xx in (0.12 - 0.72, 0.12 + 0.72):
            y0 = s * (H.pt(xx, HP)[1] - 0.06)
            bw_.tube(spline([(xx, y0, H.top(xx)), (xx, y0, zm + 1.25), (xx, s * 1.18, zm + 1.5), (xx, s * 1.0, zm + 1.45)], 4), 0.032, sup, seg=8)
            bw_.tube([(xx, s * 1.0, zm + 1.43), (xx, s * 1.0, zm + 1.1)], 0.008, M("#d9c391", 0.9), seg=4)
        for xx in (2.05, -0.1):
            bw_.tube(
                spline([(xx, s * 0.5, zm), (xx, s * 0.5, zm + 0.5), (xx + 0.08, s * 0.5, zm + 0.64), (xx + 0.22, s * 0.5, zm + 0.66)], 4), 0.07, sup, seg=12
            )
            bw_.cone((xx + 0.27, s * 0.5, zm + 0.66), 0.09, 0.14, 0.12, sup, seg=14, rot=R90Y)
            bw_.cone((xx + 0.33, s * 0.5, zm + 0.66), 0.115, 0.115, 0.01, black, seg=14, rot=R90Y)
    for s in (1, -1):  # 20 mm singles just aft of the break
        xa = 1.95
        bw_.cone((xa, s * 0.92, zm + 0.25), 0.06, 0.05, 0.5, dark, seg=10)
        bw_.cube((xa + 0.05, s * 0.92, zm + 0.55), (0.18, 0.12, 0.12), dark)
        bw_.cone((xa + 0.4, s * 0.92, zm + 0.6), 0.022, 0.018, 0.7, dark, seg=8, rot=(0, 1.35, 0))
        bw_.cube((xa + 0.15, s * 0.92, zm + 0.62), (0.03, 0.34, 0.24), g, rot=(0, -0.2, 0))
    P.append(bw_.obj("boats"))
    # aft deckhouse, AA tub with twin mount, mainmast, railing round the tub
    xh = -2.9
    za = dz(xh, 0.75)
    P.append(lib.box((1.4, 1.5, 0.75), (xh, 0, za + 0.375), sup, 0.05))
    zt = za + 0.75
    ba_ = B()
    for s in (1, -1):
        fs = "+y" if s > 0 else "-y"
        door(ba_, (xh + 0.48, s * 0.75, za), fs, 0.4, 0.62, sup, dark, black, hinge=s, port=pane, rim=prim)
        louvre(ba_, (xh + 0.7, s * 0.42, za + 0.42), "+x", 0.3, 0.26, 4, light, dark, black)
    ladder(ba_, (xh - 0.73, 0.38, za), (xh - 0.73, 0.38, zt), (0, 1, 0), 0.3, steel)
    seam_box(ba_, xh - 0.7, xh + 0.7, -0.75, 0.75, za, zt, seam, nx=3, zs=(0.2, 0.9))
    P.append(ba_.obj("aft_kit"))
    P.append(lib.lathe([(0.55, 0), (0.55, 0.36), (0.51, 0.36), (0.51, 0.02), (0.0, 0.02)], (xh + 0.2, 0, zt), sup, seg=36, cap=False))
    P.append(lib.cyl(0.14, 0.25, (xh + 0.2, 0, zt + 0.14), dark, seg=16, bevel=0.02))
    P.append(lib.box((0.32, 0.36, 0.2), (xh + 0.22, 0, zt + 0.36), dark, 0.03))
    for y in (-0.1, 0.1):
        P.append(lib.cyl(0.03, 1.0, (xh + 0.7, y, zt + 0.46), dark, rot=(0, 1.4, 0), seg=10, bevel=0))
        P.append(lib.cyl(0.045, 0.12, (xh + 1.16, y, zt + 0.52), black, rot=(0, 1.4, 0), seg=10, bevel=0))
    bk = B()
    bk.tube([(xh - 0.45, 0, zt), (xh - 0.45, 0, 4.7)], [0.055, 0.03], sup, seg=10)
    bk.tube([(xh - 0.45, 0, 4.2), (xh - 1.05, 0, 4.45)], 0.02, sup, seg=6)
    bk.tube([(xh - 0.45, -0.6, 4.35), (xh - 0.45, 0.6, 4.35)], 0.02, sup, seg=6)
    bk.cone((xh - 0.45, 0, 4.73), 0.03, 0.03, 0.06, lamp, seg=8)
    railing(
        bk,
        [(xh - 0.65, -0.72, zt), (xh + 0.65, -0.72, zt), (xh + 0.65, 0.72, zt), (xh - 0.65, 0.72, zt), (xh - 0.65, -0.72, zt)],
        railm,
        hs=(0.25, 0.45),
        spacing=0.4,
    )
    P.append(bk.obj("aft"))
    # carley floats (life rafts) on the deckhouse sides, ready-use lockers
    for s in (1, -1):
        for xc_, zc_, ys_ in ((4.2, zf + 0.42, 1.03), (-3.12, za + 0.4, 0.78)):
            o = lib.torus(0.22, 0.065, (xc_, s * ys_, zc_), canvas, rot=R90X, seg=24, mseg=8)
            o.scale = (1.7, 1, 1)
            P.append(o)
            P.append(lib.box((0.5, 0.01, 0.14), (xc_, s * ys_, zc_), M("#7a7f72", 0.8), 0.0))
        P.append(lib.box((0.36, 0.28, 0.26), (5.45, s * 0.75, dz(5.45, 0.75) + 0.13), sup, 0.025))
        P.append(lib.box((0.36, 0.28, 0.26), (-4.6, s * 0.8, dz(-4.6, 0.8) + 0.13), sup, 0.025))
    # hull number on both bow sides

    for s in (1, -1):  # painted onto the flared bow (flat text sank into the flare)
        xn, zn = 6.95, 1.62
        P.append(
            wrap_text(
                v.get("number", "27"),
                0.62,
                white,
                lambda u, vv, w, s=s: (lambda x, z: (x, s * (H.y_off(x, z, 0.004) + 0.006 + w), z))(xn - s * u, zn + vv),
                ext=0.008,
                step=0.06,
                vstep=0.08,
            )
        )
    return lib.join(P, "ship")


def whaler(b, c, L, Bw, D, hullm, cover, wood):
    """small pulling boat (lifeboat) as one closed loft: white clinker-less hull, wooden gunwale, crowned canvas cover"""
    cx, cy, cz = c
    l2 = L / 2
    H = Hull(
        lambda x: max(0.015, Bw * max(0.0, 1 - abs(x / l2) ** 2.2) ** 0.6),
        lambda x: cz + 0.07 * abs(x / l2) ** 3,
        lambda x: cz + D + 0.06 * (x / l2) ** 2,
        lambda x: 0.2 + 0.5 * abs(x / l2) ** 2,
    )
    R = []
    for x in stations(-l2, l2, 16):
        O = [(*H.pt(x, HP * j / 5), hullm, False) for j in range(5)] + [(*H.pt(x, HP), wood, True)]
        yt, zs = O[-1][1], O[-1][2]
        I = [(x, yt * 0.85, zs, cover, False), (x, yt * 0.45, zs + 0.05, cover, False), (x, 0.0, zs + 0.07, cover, False)]
        R.append([(p[0] + cx, p[1] + cy, p[2], p[3], p[4]) for p in ring(O, I)])
    loft(b, R, caps=(hullm, hullm))


SEA = {
    "boat_row_white": (
        rowboat,
        dict(
            hull="#ece8de",
            trim="#2b5c8a",
            bottom="#a8352c",
            name="PIP",
            name_col="#1a2638",
            tags=["day", "sea", "harbour"],
            what="small white rowing boat with oars",
        ),
    ),
    "boat_row_red": (rowboat, dict(hull="#b8352c", trim="#f1efe8", bottom="#2c3f45", name="ROSA", tags=["day", "lake", "sea"], what="red rowing boat")),
    "boat_fishing_blue": (
        fishing,
        dict(
            hull="#2f5f9a",
            trim="#f3f0e8",
            reg="BF 27",
            name="MARIA",
            tags=["day", "sea", "harbour", "golden"],
            what="blue fishing boat with a little wheelhouse",
        ),
    ),
    "boat_fishing_green": (
        fishing,
        dict(
            hull="#3b6b4a",
            trim="#e8d9b0",
            stripe="#f3ecd6",
            reg="GR 12",
            name="ANNA",
            crate="#e0a52a",
            net="#2c5f92",
            tags=["day", "sea"],
            what="green fishing boat",
        ),
    ),
    "warship_grey": (
        warship,
        dict(hull="#7d858c", sup="#8b939a", deck="#4d5359", number="27", tags=["sea", "day", "fleet"], what="grey navy ship with two gun turrets"),
    ),
    "warship_dark": (
        warship,
        dict(
            hull="#3c4756",
            sup="#475362",
            deck="#272c33",
            dark="#2a3039",
            number="41",
            lit=True,
            tags=["sea", "dusk", "night", "fleet"],
            what="dark grey destroyer",
        ),
    ),
    "buoy_red": (buoy, dict(color="#c8302a", light="#d8241a", num="4", tags=["sea", "day"], what="red buoy with a little yellow flag")),
    "buoy_yellow": (buoy, dict(color="#f0c030", flag="#c8302a", light="#f2b51e", num="Y1", num_col="#22252a", tags=["sea", "day"], what="yellow marker buoy")),
}


FAMILIES = {"sea": SEA}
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
