"""NATURE family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_nature.py -- [--only ids] [--preview DIR] [--scratch DIR]

2026-12 reel-detail pass 2 (art-director notes): everything is built in one bmesh per model (class G, no operators).
- pines: 6-8 broad separate tiers of wide folded boughs (5-7 per tier, deep notches), banded dark core -> light tip,
  dark undersides, orange-brown striped trunk visible between the lower tiers; snow = one thick rounded slab per tier
  (white top, blue-grey overhanging rim) that follows the boughs (r7 / v06), no decals.
- broadleaf trees: 4-7 unequal noise-displaced leaf masses (leafy crinkled edge, sky gaps, dark core, sunlit top),
  a layout per id, primary branches into every mass, striped bark with a shade band under the canopy; autumn masses
  mix orange / yellow / red with green low inside; birch = columnar light canopy on a thin cream trunk.
- bare tree: one continuously tapered limb system, 5 levels, pointed twigs, snow lumps in the forks.
- bushes: low wide leaf masses on a closed base; flowers in three sizes sit inside the foliage; snow bush = one draped
  snow blanket (polar slab) with a blue shadow rim and a drift round the foot.
- rocks: smooth rounded stones (soft plane cuts, one warm-grey family, cavity / contact AO), soft moss gradient,
  rounded snow cap; mounds: wind-carved snow crest, rippled pale sand, clodded dark soil; clouds: 3-5 big lobes,
  rim puffs, flat base, cream top -> blue-grey underside.
fit() scales uniformly by the committed height, keeps w / d within 8 % of the committed size, cuts below z = 0.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh
import bpy
import lib
from mathutils import Euler, Matrix, Vector, noise

M = lib.mat
TRUNK = "#5a3c26"
SNOW, SNOW_SH, ICE = "#f2f6fb", "#d4e0ee", "#d8ecfa"

# committed sizes (catalog w, h, d in kit metres) - fit() matches the height and keeps w, d within 8 %
SIZE = {
    "pine_small": (2.12, 4.59, 2.12),
    "pine_snow_small": (2.12, 4.59, 2.11),
    "pine_mid": (3.3, 7.14, 3.29),
    "pine_snow_mid": (3.28, 7.14, 3.3),
    "pine_tall": (4.71, 10.2, 4.69),
    "pine_snow_tall": (4.68, 10.2, 4.72),
    "tree_oak_green": (3.13, 5.13, 3.15),
    "tree_oak_dark": (3.53, 5.89, 3.21),
    "tree_autumn_orange": (3.52, 4.77, 2.79),
    "tree_autumn_yellow": (3.35, 4.83, 3.05),
    "tree_autumn_red": (2.75, 4.99, 3.49),
    "tree_birch": (2.82, 5.52, 2.84),
    "tree_bare_winter": (2.26, 4.92, 2.63),
    "bush_green": (1.31, 1.03, 1.33),
    "bush_flowers": (1.42, 1.08, 1.5),
    "bush_snow": (1.55, 1.02, 1.21),
    "rock_grey": (1.32, 0.58, 1.29),
    "rock_pile": (1.61, 0.68, 1.62),
    "rock_snow": (1.54, 1.06, 1.33),
    "mound_snow": (6.0, 1.6, 4.0),
    "mound_dirt": (4.0, 1.2, 3.0),
    "mound_sand": (4.0, 1.2, 3.0),
    "mountain_snowcap": (151.59, 39.32, 91.58),
    "mountain_green": (95.39, 22.31, 56.44),
    "mountain_winter": (125.14, 30.32, 76.14),
    "cloud_white": (9.22, 4.45, 4.4),
    "cloud_pink": (8.6, 4.47, 4.4),
    "cloud_storm": (8.34, 4.57, 4.4),
    "grass_tuft": (0.57, 0.48, 0.42),
    "grass_flowers": (0.69, 0.57, 0.65),
    "grass_dry": (0.55, 0.47, 0.76),
    "hill_forest_green": (80.0, 22.32, 34.5),
    "hill_forest_pine": (80.2, 28.19, 34.51),
    "hill_forest_autumn": (80.0, 24.71, 34.16),
    "hill_forest_snow": (80.66, 30.42, 35.15),
    "hill_meadow": (80.27, 16.68, 34.51),
    "treeline_green": (41.15, 4.26, 10.76),
    "treeline_pine": (41.48, 8.41, 10.68),
    "treeline_snow": (41.45, 8.47, 10.44),
}


# ---------------- in-file builder (bmesh, many parts, per-face materials) ----------------
class G(lib.Bm):
    """lib.Bm + tapered tubes, star tiers, lumps with jitter, height fields with per-face materials. Faces marked
    'fixed' (open height fields, flat cards) keep their winding; every closed part gets its normals recalculated."""

    def __init__(self):
        super().__init__()
        self.fx = self.bm.faces.layers.int.new("fx")

    def paint(self, faces, m, smooth=True, fixed=False):
        i = self._mi(m)
        for f in faces:
            f.material_index = i
            f.smooth = smooth
            if fixed:
                f[self.fx] = 1
        return faces

    def lump(self, loc, r, m, sub=1, scale=(1, 1, 1), rot=(0, 0, 0), smooth=True, jit=0.0, rnd=None, mx=None, tone=None):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4))
        T = mx if mx is not None else self._mx(loc, [r * s for s in scale], rot)
        for v in res["verts"]:
            k = 1 + (rnd.uniform(-jit, jit) if jit and rnd else 0.0)
            v.co = T @ (v.co * k)
        faces = list({f for v in res["verts"] for f in v.link_faces})
        if tone:  # per-face material from the face normal (snow lumps: white top, blue-grey underside)
            for f in faces:
                f.normal_update()
                self.paint([f], tone(f), smooth)
        else:
            self.paint(faces, m, smooth)
        return faces

    def ball(self, loc, r, m, seg=8, rings=6, scale=(1, 1, 1), rot=(0, 0, 0)):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=self._mx(loc, [r * s for s in scale], rot))
        faces = list({f for v in res["verts"] for f in v.link_faces})
        return self.paint(faces, m, True)

    def tube(self, pts, radii, m, seg=6, smooth=True, flute=0.0, flat=1.0, xaxis=None, cap=True, cm=None):
        """tapered tube through pts (radius per point, 0 = pointed end): trunks, branches, roots, blades, stems.
        cm(k, z) -> material per face column k at height z (bark stripes, shade band under a canopy)"""
        P = [Vector(p) for p in pts]
        n = len(P)
        rings, xprev = [], None
        for i in range(n):
            d = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
            d = d.normalized() if d.length > 1e-9 else Vector((0, 0, 1))
            a = xprev if xprev is not None else (Vector(xaxis) if xaxis else (Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))))
            x = a - d * a.dot(d)
            if x.length < 1e-6:
                x = Vector((0, 1, 0)) - d * d.y
            x.normalize()
            y = d.cross(x)
            xprev = x
            r = radii[i]
            if r <= 1e-6:
                rings.append([self.bm.verts.new(P[i])])
            else:
                ring = []
                for k in range(seg):
                    t = 2 * math.pi * k / seg
                    rr = r * (1 + flute * math.sin(5 * t + i * 0.7))
                    ring.append(self.bm.verts.new(P[i] + (x * math.cos(t) * rr + y * math.sin(t) * rr * flat)))
                rings.append(ring)
        F, info = [], []
        for i, (A, B) in enumerate(zip(rings, rings[1:])):
            if len(A) == 1 and len(B) == 1:
                continue
            z = (P[i].z + P[i + 1].z) / 2
            for k in range(seg):
                k2 = (k + 1) % seg
                if len(A) == 1:
                    F.append(self.bm.faces.new((A[0], B[k], B[k2])))
                elif len(B) == 1:
                    F.append(self.bm.faces.new((A[k], A[k2], B[0])))
                else:
                    F.append(self.bm.faces.new((A[k], A[k2], B[k2], B[k])))
                info.append((k, z))
        if cap:
            for R in (rings[0], rings[-1]):
                if len(R) > 2:
                    F.append(self.bm.faces.new(R))
                    info.append((0, P[0].z if R is rings[0] else P[-1].z))
        if cm:
            for f, (k, z) in zip(F, info):
                self.paint([f], cm(k, z), smooth)
            return F
        return self.paint(F, m, smooth)

    def spike(self, base, r, h, m, seg=5, smooth=True):
        """true cone (apex vertex, no base cap): seg triangles - far pines, icicles"""
        bx, by, bz = base
        return self.tube([(bx, by, bz), (bx, by, bz + h)], [r, 0.0], m, seg=seg, smooth=smooth, cap=False)

    def star(
        self,
        c,
        r_out,
        r_in,
        th,
        n,
        m_top,
        m_under,
        rot=0.0,
        p=1.5,
        tilt=(0.0, 0.0),
        rings=(0.42, 0.74, 1.0),
        ridge=0.14,
        under=0.32,
        rnd=None,
        jit=0.18,
        smooth=False,
        angs=None,
        rads=None,
        lift=0.0,
        norm=None,
        bands=None,
    ):
        """one pine tier: a drooping star skirt (n boughs: tips low at r_out, notches higher at r_in), folded along each
        bough ridge, + a dark underside cone. bands = materials from the core (apex fan) out to the tips (ring pairs)."""
        mx = Matrix.Translation(Vector(c)) @ Euler((tilt[0], tilt[1], 0)).to_matrix().to_4x4()
        K = 2 * n
        if angs is None:
            angs, rads = [], []
            for k in range(K):
                angs.append(rot + math.pi * k / n + (rnd.uniform(-jit, jit) * math.pi / n if rnd else 0.0))
                rads.append((r_out if k % 2 == 0 else r_in) * (rnd.uniform(0.88, 1.08) if rnd else 1.0))
        R0 = norm or r_out

        def zf(rho, k, s):
            z = th * (1 - min(1.0, rho / R0) ** p) + lift
            if k % 2 == 0:
                z += ridge * th * math.sin(math.pi * s) * 0.6
            return z

        apex = self.bm.verts.new(mx @ Vector((0, 0, th + lift)))
        RV = [
            [self.bm.verts.new(mx @ Vector((math.cos(angs[k]) * rads[k] * s, math.sin(angs[k]) * rads[k] * s, zf(rads[k] * s, k, s)))) for k in range(K)]
            for s in rings
        ]
        B = bands or [m_top] * len(rings)
        self.paint([self.bm.faces.new((apex, RV[0][k], RV[0][(k + 1) % K])) for k in range(K)], B[0], smooth)
        for j, (A, Bq) in enumerate(zip(RV, RV[1:])):
            fs = []
            for k in range(K):
                k2 = (k + 1) % K
                if k % 2 == 0:  # diagonal along the bough ridge: crisp folded bough plates
                    fs += [self.bm.faces.new((A[k], A[k2], Bq[k2])), self.bm.faces.new((A[k], Bq[k2], Bq[k]))]
                else:
                    fs += [self.bm.faces.new((A[k], A[k2], Bq[k])), self.bm.faces.new((A[k2], Bq[k2], Bq[k]))]
            self.paint(fs, B[min(j + 1, len(B) - 1)], smooth)
        ua = self.bm.verts.new(mx @ Vector((0, 0, th * under + lift)))
        rim = RV[-1]
        self.paint([self.bm.faces.new((ua, rim[(k + 1) % K], rim[k])) for k in range(K)], m_under, smooth)
        return angs, rads, mx

    def hgrid(self, fz, x0, x1, y0, y1, nx, ny, fmat, drop=0.04, smooth=None):
        """height field z = fz(x, y); fmat(center, normal) -> material per face; faces whose corners all lie below
        'drop' are removed (no flat apron: the place's own ground shows); smooth(center, normal) -> bool"""
        V = [[self.bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, 0.0)) for i in range(nx + 1)] for j in range(ny + 1)]
        for row in V:
            for v in row:
                v.co.z = fz(v.co.x, v.co.y)
        F, dead = [], []
        for j in range(ny):
            for i in range(nx):
                q = (V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])
                f = self.bm.faces.new(q)
                (dead if max(v.co.z for v in q) < drop else F).append(f)
        bmesh.ops.delete(self.bm, geom=dead, context="FACES")
        for f in F:
            f.normal_update()
            c = f.calc_center_median()
            self.paint([f], fmat(c, f.normal), True if smooth is None else smooth(c, f.normal), fixed=True)
        loose = [v for v in self.bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(self.bm, geom=loose, context="VERTS")
        return F

    def polar(self, fz, W, D, nr, ns, fmat, edge=None, smooth=True, ring_s=None):
        """closed-rim mound height field over an (irregular) ellipse: centre fan + rings; fz(x, y, s) with s = 0 centre .. 1 rim"""
        e = edge or (lambda a: 1.0)
        c = self.bm.verts.new((0, 0, fz(0.0, 0.0, 0.0)))
        S = ring_s or [i / nr for i in range(1, nr + 1)]
        rings = []
        for s in S:
            ring = []
            for j in range(ns):
                a = 2 * math.pi * j / ns
                x, y = math.cos(a) * s * W / 2 * e(a), math.sin(a) * s * D / 2 * e(a)
                ring.append(self.bm.verts.new((x, y, fz(x, y, s))))
            rings.append(ring)
        F = [self.bm.faces.new((c, rings[0][j], rings[0][(j + 1) % ns])) for j in range(ns)]
        for A, B in zip(rings, rings[1:]):
            F += [self.bm.faces.new((A[j], B[j], B[(j + 1) % ns], A[(j + 1) % ns])) for j in range(ns)]
        for f in F:
            f.normal_update()
            self.paint([f], fmat(f.calc_center_median(), f.normal), smooth, fixed=True)
        return F

    def pillow(self, ftop, fbot, W, D, ring_s, ns, fmat, edge=None, center=(0.0, 0.0), smooth=True):
        """closed slab over an (irregular) ellipse: top surface ftop(x, y, s) and bottom fbot(x, y, s) meet at the rim
        (s = 1): snow blankets on bushes / rocks. fmat(face) -> material."""
        e = edge or (lambda a: 1.0)
        cx, cy = center
        S = list(ring_s)
        rim, tops, bots = [], [], []
        for j in range(ns):
            a = 2 * math.pi * j / ns
            x, y = cx + math.cos(a) * W / 2 * e(a), cy + math.sin(a) * D / 2 * e(a)
            rim.append(self.bm.verts.new((x, y, ftop(x, y, 1.0))))
        for s in S[:-1]:
            rt, rb = [], []
            for j in range(ns):
                a = 2 * math.pi * j / ns
                x, y = cx + math.cos(a) * s * W / 2 * e(a), cy + math.sin(a) * s * D / 2 * e(a)
                rt.append(self.bm.verts.new((x, y, ftop(x, y, s))))
                rb.append(self.bm.verts.new((x, y, fbot(x, y, s))))
            tops.append(rt)
            bots.append(rb)
        tops.append(rim)
        bots.append(rim)
        ct = self.bm.verts.new((cx, cy, ftop(cx, cy, 0.0)))
        cb = self.bm.verts.new((cx, cy, fbot(cx, cy, 0.0)))
        F = [self.bm.faces.new((ct, tops[0][j], tops[0][(j + 1) % ns])) for j in range(ns)]
        F += [self.bm.faces.new((cb, bots[0][(j + 1) % ns], bots[0][j])) for j in range(ns)]
        for A, B in zip(tops, tops[1:]):
            F += [self.bm.faces.new((A[j], B[j], B[(j + 1) % ns], A[(j + 1) % ns])) for j in range(ns)]
        for A, B in zip(bots, bots[1:]):
            F += [self.bm.faces.new((A[(j + 1) % ns], B[(j + 1) % ns], B[j], A[j])) for j in range(ns)]
        for f in F:
            f.normal_update()
            self.paint([f], fmat(f), smooth)
        return F

    def obj(self, name):
        free = [f for f in self.bm.faces if not f[self.fx]]
        if free:
            bmesh.ops.recalc_face_normals(self.bm, faces=free)
        self.bm.faces.layers.int.remove(self.fx)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        return o


def fit(o, vid):
    """bake the transform, cut everything below the ground (z < 0), scale uniformly to the committed height and keep the
    footprint within 8 % of the committed w x d (no stretching a narrow birch or a tapered pine back out)"""
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    if min(v.co.z for v in bm.verts) < -1e-4:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
    bm.to_mesh(o.data)
    bm.free()
    o.matrix_world = Matrix.Identity(4)
    vs = [v.co.copy() for v in o.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    w, h, d = SIZE[vid]
    k = h / max(mx.z - mn.z, 1e-6)
    rx, ry = (mx.x - mn.x) * k / w, (mx.y - mn.y) * k / d
    cx, cy = min(1.08, max(0.92, rx)) / rx, min(1.08, max(0.92, ry)) / ry
    if abs(rx - 1) > 0.2 or abs(ry - 1) > 0.2:
        print(f"OK-FIT {vid} natural w/d ratio {rx:.2f} {ry:.2f} (clamped to 8 %)")
    for v, p in zip(o.data.vertices, vs):
        v.co = Vector((p.x * k * cx, p.y * k * cy, (p.z - mn.z) * k))
    o.data.update()


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    """polynomial smooth minimum (soft plane cuts on rocks)"""
    hh = max(k - abs(a - b), 0.0) / k
    return min(a, b) - hh * hh * k * 0.25


def fib(n):
    """n roughly even directions on a sphere"""
    g = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1 - z * z))
        out.append(Vector((math.cos(g * i) * r, math.sin(g * i) * r, z)))
    return out


def snow_tone(top, side, under, k_top=0.55, k_side=-0.05):
    """face -> snow material by slope: lit white top, cool side, blue-grey underside / overhang"""

    def f(face):
        nz = face.normal.z
        return top if nz > k_top else (side if nz > k_side else under)

    return f


def stripes(rnd, mats, shade=None, z_shade=1e9, seg=10):
    """bark: a random light / mid / dark value per column (vertical striping) + a darker band in the canopy's shade"""
    pat = [rnd.choice((0, 1, 1, 2)) for _ in range(seg)]

    def cm(k, z):
        if shade is not None and z > z_shade:
            return shade
        return mats[pat[k % seg]]

    return cm


def drift(g, rnd, W, D, h, peak, tone, ns=48):
    """a soft snow drift ring round a foot (bush / boulder / tree): highest at s = peak, fading to nothing at the rim"""
    off = Vector((rnd.uniform(0, 40), rnd.uniform(0, 40), 0))
    fz = lambda x, y, s: (
        max(0.0, h * (math.exp(-(((s - peak) / 0.22) ** 2)) if s > peak else 1.0) * (1 + 0.25 * noise.noise(Vector((x * 2, y * 2, 0)) + off)) * (1 - s**6))
        - 0.01
    )
    g.polar(fz, W, D, 8, ns, lambda c, n: tone(type("F", (), {"normal": n})), ring_s=(0.2, 0.4, 0.55, 0.66, 0.76, 0.85, 0.93, 1.0))


# ---------------- pines ----------------
def snow_slab(g, mxt, angs, rads, th, p, R0, T, tone, ring_s=(0.3, 0.6, 0.82, 0.94, 1.0), sub=3, fan=False, cover=(0.64, 0.2)):
    """thick rounded snow slab on one pine tier: follows the tier's top (and its boughs: the rim is scalloped along the
    star outline), overhangs the notches and droops below the bough surface at its rim; closed (top + bottom)"""
    K = len(angs)
    A, E = [], []
    for k in range(K):
        a0, a1 = angs[k], angs[(k + 1) % K] + (2 * math.pi if k == K - 1 else 0.0)
        for j in range(sub):
            t = j / sub
            A.append(a0 + (a1 - a0) * t)
            E.append(cover[0] * (rads[k] + (rads[(k + 1) % K] - rads[k]) * t) + cover[1] * R0)
    N = len(A)

    def zt(rho):
        return th * (1 - min(1.0, rho / R0) ** p)

    D = 0.34 * T

    def ring(s, top):
        out = []
        for a, e in zip(A, E):
            rho = s * e
            z = zt(rho) + (T * max(0.0, 1 - s**4) ** 0.5 if top else -0.05 * T) - D * s**6
            out.append(g.bm.verts.new(mxt @ Vector((math.cos(a) * rho, math.sin(a) * rho, z))))
        return out

    tops = [ring(s, True) for s in ring_s]
    ct = g.bm.verts.new(mxt @ Vector((0, 0, zt(0) + T)))
    F = [g.bm.faces.new((ct, tops[0][j], tops[0][(j + 1) % N])) for j in range(N)]
    for P_, Q in zip(tops, tops[1:]):
        F += [g.bm.faces.new((P_[j], Q[j], Q[(j + 1) % N], P_[(j + 1) % N])) for j in range(N)]
    rim = tops[-1]
    cb = g.bm.verts.new(mxt @ Vector((0, 0, zt(0) - 0.08 * T)))
    if fan:
        F += [g.bm.faces.new((cb, rim[(j + 1) % N], rim[j])) for j in range(N)]
    else:
        bots = [ring(s, False) for s in ring_s[:-1]] + [rim]
        F += [g.bm.faces.new((cb, bots[0][(j + 1) % N], bots[0][j])) for j in range(N)]
        for P_, Q in zip(bots, bots[1:]):
            F += [g.bm.faces.new((P_[(j + 1) % N], Q[(j + 1) % N], Q[j], P_[j])) for j in range(N)]
    for f in F:
        f.normal_update()
        g.paint([f], tone(f), True)
    return F


def pine_mats(snowy):
    if snowy:
        pal = dict(core=M("#0f261c", 0.9), mid=M("#1a3d2c", 0.82), tip=M("#27573f", 0.74), hi=M("#2f6447", 0.68), under=M("#0b1d15", 0.92))
    else:
        pal = dict(core=M("#122a1b", 0.9), mid=M("#20442a", 0.8), tip=M("#2f5c34", 0.7), hi=M("#3e723e", 0.6), under=M("#0d2015", 0.92))
    pal["bark"] = [M("#8a5432", 0.86), M("#74452a", 0.9), M("#5c3620", 0.93)]
    pal["shade"] = M("#3e2516", 0.95)
    return pal


def pine_into(g, rnd, base, h, pal, snow=None, tiers=7, spikes=(5, 7), first=0.27, width=0.235, cones=None, roots=True):
    """a reel pine (r3 / r7 / v12): broad separate tiers of wide folded boughs, banded dark core -> light tips, dark
    undersides, deep notches so the orange-brown trunk shows between the lower tiers; snow = a thick slab per tier"""
    bx, by, bz = base
    tr = 0.027 * h
    zf = bz + first * h
    g.tube(
        [(bx, by, bz - 0.03), (bx, by, bz + 0.04 * h), (bx, by, zf * 0.55), (bx, by, zf), (bx, by, bz + 0.55 * h), (bx, by, bz + 0.93 * h)],
        [tr * 1.45, tr * 1.1, tr, tr * 0.9, tr * 0.58, tr * 0.12],
        None,
        seg=10,
        flute=0.05,
        cm=stripes(rnd, pal["bark"], pal["shade"], zf + 0.25 * h / tiers, seg=10),
    )
    if roots:
        for k in range(4):
            a = 2 * math.pi * k / 4 + rnd.uniform(-0.4, 0.4)
            g.tube(
                [
                    (bx + math.cos(a) * tr * 0.4, by + math.sin(a) * tr * 0.4, bz + 0.05 * h),
                    (bx + math.cos(a) * tr * 1.5, by + math.sin(a) * tr * 1.5, bz + 0.012 * h),
                    (bx + math.cos(a) * tr * 2.5, by + math.sin(a) * tr * 2.5, bz - 0.02),
                ],
                [tr * 0.45, tr * 0.3, tr * 0.1],
                pal["bark"][1],
                seg=5,
            )
    sp = h * (1 - first) / (tiers + 0.6)
    lay = []
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        z0 = zf + i * sp
        ro = (h * width * (1 - 0.84 * t) ** 0.85 + h * 0.025) * rnd.uniform(0.93, 1.05)
        th = (bz + h - z0) if i == tiers - 1 else sp * 1.3 + ro * 0.04
        n = rnd.randint(*spikes) if i < tiers - 2 else spikes[0]
        p = 1.3 + 0.5 * (1 - t)
        tilt = (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04))
        bands = [pal["core"], pal["mid"], pal["hi"] if t > 0.5 else pal["tip"]]
        A = g.star(
            (bx, by, z0),
            ro,
            ro * 0.45,
            th,
            n,
            None,
            pal["under"],
            rot=rnd.uniform(0, 6.3),
            p=p,
            tilt=tilt,
            rnd=rnd,
            rings=(0.4, 0.72, 1.0),
            ridge=0.2,
            bands=bands,
            jit=0.14,
        )
        lay.append((A, ro, th, p, n))
        if snow:
            snow_slab(g, A[2], A[0], A[1], th, p, ro, 0.24 * sp if i < tiers - 1 else 0.18 * sp, snow)
        elif i < tiers - 1:  # inner ring of shorter boughs, offset half a bough: fills the notches (lush, layered fronds)
            ri = ro * 0.7
            g.star(
                (bx, by, z0 + 0.32 * sp),
                ri,
                ri * 0.45,
                th * 0.82,
                n,
                None,
                pal["under"],
                rot=A[0][0] + math.pi / n,
                p=p,
                tilt=tilt,
                rnd=rnd,
                rings=(0.45, 1.0),
                ridge=0.2,
                bands=[pal["core"], pal["mid"], pal["tip"]],
                jit=0.14,
            )
    if cones:  # a few hanging cones under the lower tiers
        for (angs, rads, mxt), ro, th, p, n in lay[1 : max(3, len(lay) // 2)]:
            for k in rnd.sample(range(0, 2 * n, 2), 2):
                a, R = angs[k], rads[k] * 0.6
                q = mxt @ Vector((math.cos(a) * R, math.sin(a) * R, th * 0.2 - 0.09))
                g.lump(q, 0.05, cones, sub=1, scale=(1, 1, 1.8), rot=(rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0))
    return lay


def pine_lod(g, rnd, base, h, tops, under, bark, snow=None, tiers=5, spikes=(5, 6)):
    """mid-ground pine for treelines: the same tiered bough design, fewer faces; snow = one soft cap per tier"""
    bx, by, bz = base
    g.tube([(bx, by, bz - 0.1), (bx, by, bz + 0.9 * h)], [0.032 * h, 0.006 * h], bark, seg=5, cap=False)
    first = 0.22
    sp = h * (1 - first) / (tiers + 0.6)
    for i in range(tiers):
        t = i / max(1, tiers - 1)
        z0 = bz + first * h + i * sp
        ro = (h * 0.27 * (1 - 0.84 * t) ** 0.85 + h * 0.03) * rnd.uniform(0.92, 1.06)
        th = (bz + h - z0) if i == tiers - 1 else sp * 1.3
        n = rnd.randint(*spikes)
        p = 1.3 + 0.5 * (1 - t)
        rings = (1.0,) if snow else (0.55, 1.0)
        bands = [tops[0], tops[min(len(tops) - 1, 1 + int(t * (len(tops) - 1)))]] if not snow else [tops[min(len(tops) - 1, int(t * len(tops)))]]
        A = g.star((bx, by, z0), ro, ro * 0.48, th, n, None, under, rot=rnd.uniform(0, 6.3), p=p, rnd=rnd, rings=rings, ridge=0.15, bands=bands, smooth=True)
        if snow:
            snow_slab(g, A[2], A[0], A[1], th, p, ro, 0.32 * sp, snow, ring_s=(0.6, 1.0), sub=1, fan=True)


def pine(v):
    rnd = random.Random(v.get("seed", 1))
    h = v.get("h", 6.0)
    g = G()
    snowy = v.get("snow")
    pal = pine_mats(snowy)
    snow = snow_tone(M("#f5f7fb", 0.66), M("#dbe4f0", 0.72), M("#a9bad2", 0.8)) if snowy else None
    tiers = {4.5: 6, 7.0: 7, 10.0: 8}.get(h, 7)
    pine_into(g, rnd, (0, 0, 0), h, pal, snow=snow, tiers=tiers, cones=None if snowy else M("#5a3a22", 0.84))
    if snowy:  # soft drift round the foot (no dark ground star)
        st = snow_tone(M("#f5f7fb", 0.66), M("#dbe4f0", 0.72), M("#b8c7dc", 0.8), k_top=0.6, k_side=0.2)
        g.lump((0, 0, -0.03), 0.09 * h, None, sub=4, scale=(1.3, 1.15, 0.22), jit=0.05, rnd=rnd, tone=st)
    return g.obj("pine")


# ---------------- broadleaf trees ----------------
HUES = {
    "green": ("#1a3618", "#2a5222", "#35632a", "#457833"),
    "dark": ("#122a16", "#1e3e20", "#284e28", "#355f2f"),
    "orange": ("#6a3012", "#ac501c", "#c46822", "#da8430"),
    "yellow": ("#6c5012", "#ad881f", "#c6a02a", "#dcb83c"),
    "red": ("#561c12", "#90301c", "#a63c22", "#c0502a"),
    "olive": ("#2c3a18", "#3e5020", "#4c5e26", "#5e7030"),
    "birch": ("#34501c", "#5a8030", "#6a9238", "#80a844"),
    "bush": ("#163018", "#24461f", "#2d5626", "#3a682e"),
    "bush_snow": ("#10261a", "#1a3a20", "#214626", "#2a522e"),
}
ROUGH4 = (0.92, 0.86, 0.76, 0.62)

# canopy layouts per id: (x / ax, y / ay, z in the canopy zone 0..1, radius / min(ax, ay), vertical scale)
LAYOUT = {
    "round": [
        (0.0, 0.05, 0.56, 0.62, 0.9),
        (0.66, 0.18, 0.3, 0.46, 0.82),
        (-0.6, 0.34, 0.33, 0.48, 0.84),
        (0.1, -0.64, 0.28, 0.45, 0.82),
        (-0.28, -0.2, 0.86, 0.4, 0.82),
        (0.44, -0.28, 0.66, 0.34, 0.8),
    ],
    "tall": [
        (0.0, 0.0, 0.46, 0.6, 0.95),
        (0.08, 0.1, 0.86, 0.46, 0.9),
        (0.62, 0.3, 0.24, 0.44, 0.82),
        (-0.62, 0.12, 0.3, 0.46, 0.82),
        (0.14, -0.62, 0.22, 0.42, 0.8),
        (-0.4, -0.36, 0.66, 0.36, 0.82),
        (0.5, -0.2, 0.62, 0.3, 0.8),
    ],
    "spread": [
        (-0.42, 0.05, 0.46, 0.66, 0.74),
        (0.46, -0.08, 0.5, 0.62, 0.74),
        (0.02, 0.2, 0.82, 0.5, 0.8),
        (0.8, 0.28, 0.26, 0.36, 0.7),
        (-0.82, -0.3, 0.24, 0.34, 0.7),
        (0.05, -0.58, 0.34, 0.4, 0.74),
    ],
    "lumpy": [
        (0.06, 0.0, 0.58, 0.58, 0.9),
        (-0.58, -0.3, 0.38, 0.5, 0.82),
        (0.6, -0.18, 0.4, 0.46, 0.84),
        (-0.2, 0.62, 0.3, 0.44, 0.8),
        (0.46, 0.52, 0.62, 0.36, 0.8),
        (-0.34, 0.1, 0.9, 0.38, 0.8),
        (0.26, -0.62, 0.2, 0.32, 0.76),
    ],
    "vase": [
        (0.0, 0.0, 0.5, 0.62, 1.05),
        (0.0, -0.1, 0.86, 0.5, 0.95),
        (-0.1, 0.62, 0.3, 0.5, 0.9),
        (0.1, -0.64, 0.26, 0.48, 0.88),
        (0.5, 0.3, 0.62, 0.38, 0.9),
        (-0.45, -0.35, 0.68, 0.36, 0.88),
    ],
    "column": [
        (0.0, 0.0, 0.1, 0.62, 1.15),
        (0.22, 0.14, 0.32, 0.6, 1.2),
        (-0.2, -0.16, 0.5, 0.6, 1.2),
        (0.16, -0.05, 0.7, 0.54, 1.2),
        (-0.08, 0.12, 0.88, 0.44, 1.15),
        (0.5, -0.3, 0.42, 0.34, 1.1),
        (-0.48, 0.32, 0.6, 0.32, 1.1),
    ],
}


def mass(g, rnd, c, R, sc, tone, sub=3, amp=(0.08, 0.055, 0.1), freq=(1.4, 3.2, 7.5), flat=0.62, verts=None):
    """one soft leaf mass: icosphere displaced by three octaves of noise (the fine one gives the leafy crinkled edge),
    flattened underside; tone(face, displacement) paints it (dark core / cavities, lit top)"""
    off = [Vector((rnd.uniform(0, 90), rnd.uniform(0, 90), rnd.uniform(0, 90))) for _ in amp]
    res = bmesh.ops.create_icosphere(g.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4))
    vs = res["verts"]
    c = Vector(c)
    dsp = {}
    zf = -flat * R * sc[2]
    for v in vs:
        d = v.co.normalized()
        e = amp[0] * noise.noise(d * freq[0] + off[0]) + amp[1] * noise.noise(d * freq[1] + off[1])
        e += amp[2] * (2 * abs(noise.noise(d * freq[2] + off[2])) - 0.45)  # leaf clumps split by dark crevices: a leafy, broken edge
        q = Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * (R * (1 + e))
        if q.z < zf:
            q.z = zf + (q.z - zf) * 0.5
        v.co = c + q
        dsp[v] = e
        if verts is not None:
            verts.append((v.co.copy(), Vector((d.x / sc[0], d.y / sc[1], d.z / sc[2])).normalized(), c, R, sc))
    for f in {f for v in vs for f in v.link_faces}:
        f.normal_update()
        tone(f, sum(dsp[v] for v in f.verts) / len(f.verts))
    return vs


def foliage_tone(g, rnd, pick, zlo, zhi, axis=(0.0, 0.0), dither=0.0, inward=0.45):
    """face -> one of 4 values (deep core, dark, mid, sunlit) from slope, height in the canopy, cavity and facing
    inward; pick(k, centre) -> the material (hue per mass, autumn mixing)"""

    def tone(f, e):
        n, c = f.normal, f.calc_center_median()
        hz = 2 * (c.z - zlo) / max(zhi - zlo, 1e-3) - 1
        o = Vector((c.x - axis[0], c.y - axis[1], 0))
        inn = max(0.0, -n.dot(o.normalized())) if o.length > 1e-4 else 0.0
        L = 0.5 * n.z + 0.45 * hz + 3.2 * e - inward * inn + 0.18 * noise.noise(c * 2.2) + (rnd.uniform(-dither, dither) if dither else 0.0)
        k = 0 if L < -0.45 else 1 if L < -0.02 else 2 if L < 0.44 else 3
        g.paint([f], pick(k, c), True)

    return tone


def blob(g, rnd, c, R, sc, m, sub=3, amp=(0.09, 0.045), freq=(1.3, 2.9), flat=0.55):
    """one soft leaf mass in ONE material (the sun and the soft shadows do the gradient; no per-face tones = no camo):
    a low-frequency lumpy icosphere with a flattened underside. Returns shape(d) -> surface point for direction d."""
    off = [Vector((rnd.uniform(0, 90), rnd.uniform(0, 90), rnd.uniform(0, 90))) for _ in amp]
    c = Vector(c)
    zf = -flat * R * sc[2]

    def shape(d):
        e = sum(a * noise.noise(d * f + o) for a, f, o in zip(amp, freq, off))
        q = Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * (R * (1 + e))
        if q.z < zf:
            q.z = zf + (q.z - zf) * 0.5
        return c + q

    res = bmesh.ops.create_icosphere(g.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4))
    for v in res["verts"]:
        v.co = shape(v.co.normalized())
    g.paint(list({f for v in res["verts"] for f in v.link_faces}), m, True)
    return shape


def leaf(g, rnd, p, n, L, m, tilt=(0.55, 1.15), w=0.5, sink=0.22):
    """one folded leaf card (2 flat triangles) rooted just under the surface at p, leaning out of it (tilt from the normal
    toward a random tangent): hundreds of them give the canopy its leafy broken edge and a fine leaf texture"""
    t = n.orthogonal().normalized()
    t.rotate(Matrix.Rotation(rnd.uniform(0, 6.283), 3, n))
    a = rnd.uniform(*tilt)
    d = (n * math.cos(a) + t * math.sin(a)).normalized()
    s = d.cross(n)
    s = s.normalized() if s.length > 1e-6 else t.cross(n).normalized()
    up = n - d * n.dot(d)
    up = up.normalized() if up.length > 1e-6 else n
    b = p - n * sink * L
    W = w * L
    mid = b + d * 0.42 * L
    vs = [g.bm.verts.new(b), g.bm.verts.new(mid + s * W / 2 - up * W * 0.22), g.bm.verts.new(b + d * L), g.bm.verts.new(mid - s * W / 2 - up * W * 0.22)]
    g.paint([g.bm.faces.new((vs[0], vs[1], vs[2])), g.bm.faces.new((vs[0], vs[2], vs[3]))], m, smooth=False, fixed=True)


def inside_any(p, others, k=0.97):
    for c, R, sc in others:
        q = p - c
        if Vector((q.x / (R * sc[0]), q.y / (R * sc[1]), q.z / (R * sc[2]))).length < k:
            return True
    return False


def leaves_on(g, rnd, shape, c, R, sc, L, tone, others, dens=4.0, down=-0.35, cap=900, sizes=(0.75, 1.25)):
    """leaf cards over one mass (skips the underside and spots buried in a neighbour mass); tone(p, n) -> material"""
    area = 4 * math.pi * R * R * (sc[0] * sc[1] + sc[0] * sc[2] + sc[1] * sc[2]) / 3
    n = min(cap, int(dens * area / (L * L)))
    rot = Euler((rnd.uniform(0, 6.3), rnd.uniform(0, 6.3), rnd.uniform(0, 6.3))).to_matrix()
    out = 0
    for d in fib(n):
        d = (rot @ d + Vector((rnd.gauss(0, 0.05), rnd.gauss(0, 0.05), rnd.gauss(0, 0.05)))).normalized()
        if d.z < down:
            continue
        p = shape(d)
        if others and inside_any(p, others):
            continue
        nn = Vector((d.x / sc[0], d.y / sc[1], d.z / sc[2])).normalized()
        leaf(g, rnd, p, nn, L * rnd.uniform(*sizes), tone(p, nn))
        out += 1
    return out


def limb(g, a, b, r0, r1, m, seg=6, lift=0.12, cm=None, rnd=None):
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    j = (lambda: rnd.uniform(-0.06, 0.06) * L) if rnd else (lambda: 0.0)
    p1 = a.lerp(b, 0.35) + Vector((j(), j(), L * lift * 0.7))
    p2 = a.lerp(b, 0.7) + Vector((j(), j(), L * lift))
    g.tube([a, p1, p2, b], [r0, r0 + (r1 - r0) * 0.38, r0 + (r1 - r0) * 0.72, r1], m, seg=seg, cm=cm)


def broadleaf(v):
    rnd = random.Random(v.get("seed", 2))
    W, H, D = SIZE[v["_vid"]]
    kind = v.get("kind", "oak")
    if kind == "bare":
        return bare_tree(v, rnd, W, H, D)
    g = G()
    birch = kind == "birch"
    hues = v.get("hues", {"green": 1.0})
    P = {k: [M(c, r) for c, r in zip(HUES[k], ROUGH4)] for k in list(hues) + (["olive"] if v.get("litter") else [])}
    if birch:
        bark = [M("#ece6d6", 0.74), M("#ddd5c2", 0.78), M("#c8c0ae", 0.82)]
        grey, shade, dark, twig = M("#a39d90", 0.84), M("#8e887c", 0.86), M("#24221f", 0.88), M("#5e5448", 0.9)
        tr = 0.0135 * H
    else:
        bark = [M("#6e4c32", 0.9), M("#5a3e28", 0.93), M("#47311f", 0.95)]
        shade, twig = M("#33241a", 0.95), None
        twig = bark[1]
        tr = 0.034 * H
    ax, ay = W / 2, D / 2
    zb = H * (0.22 if birch else 0.36)
    zt = H
    rm = min(ax, ay)
    lay = LAYOUT[v.get("shape", "round")]
    masses = []
    for x, y, z, r, sz in lay:
        R = r * rm * rnd.uniform(0.94, 1.06) * (1.12 if birch else 1.0)
        cz = zb + z * (zt - zb)
        masses.append(
            (
                Vector((x * ax * (1.15 if birch else 1.0) + rnd.uniform(-0.05, 0.05) * ax, y * ay + rnd.uniform(-0.05, 0.05) * ay, cz)),
                R,
                (rnd.uniform(0.95, 1.05), rnd.uniform(0.95, 1.05), sz),
            )
        )
    zlo = min(c.z - R * s[2] * 0.6 for c, R, s in masses)
    zhi = max(c.z + R * s[2] for c, R, s in masses)
    names, wts = list(hues), [hues[k] for k in hues]
    # canopy: every mass ONE material (no painted camo); a dark core blob in the middle shows through the sky gaps; the
    # leafy edge and the fine leaf texture come from leaf cards; hue per mass (autumn: orange / yellow / red clumps,
    # green ones low and inside); leaves lighter toward the sunlit top
    cxy = Vector((sum(c.x for c, _, _ in masses) / len(masses), sum(c.y for c, _, _ in masses) / len(masses), 0))
    green_low = "olive" in P
    blob(
        g,
        rnd,
        (cxy.x, cxy.y, zlo + 0.45 * (zhi - zlo)),
        0.5 * rm,
        (1.15 if not birch else 0.8, 1.1 if not birch else 0.8, 1.5 if birch else 1.0),
        (P["olive"] if green_low else P[names[0]])[0],
        sub=3,
        flat=0.3,
    )
    shrink = 0.9
    body = [(c, R * shrink, sc) for c, R, sc in masses]
    order = sorted(range(len(masses)), key=lambda j: -masses[j][1])
    Lf = (0.045 if birch else 0.058) * H
    for i, (c, R, sc) in enumerate(body):
        hz = (c.z - zlo) / max(zhi - zlo, 1e-3)
        main = names[0] if i == 0 else rnd.choices(names, wts)[0]
        if green_low and hz < 0.42 and (c.xy - cxy.xy).length < 0.75 * rm and i:
            main = "olive"
        kb = 2 if hz > 0.72 else 1
        shape = blob(g, rnd, c, R, sc, P[main][kb], sub=4 if i in order[:2] else 3)
        others = [o for j, o in enumerate(body) if j != i]
        mix = [k for k in names if k != main] or [main]

        def tone(p, nn, main=main, mix=mix):
            h = main if rnd.random() < 0.8 else rnd.choice(mix)
            lv = 0.6 * nn.z + 1.0 * ((p.z - zlo) / max(zhi - zlo, 1e-3) - 0.5) + rnd.gauss(0, 0.2)
            return P[h][1 if lv < -0.35 else 2 if lv < 0.32 else 3]

        leaves_on(g, rnd, shape, c, R, sc, Lf, tone, others, dens=3.6, cap=700)
    # trunk (striped bark, darker in the canopy's shade) + primary branches into every mass
    fork = Vector((rnd.uniform(-0.04, 0.04) * W, rnd.uniform(-0.04, 0.04) * D, zb + (0.0 if birch else 0.04) * (zt - zb)))
    lead_top = masses[0][0] if not birch else Vector((masses[-3][0].x * 0.3, masses[-3][0].y * 0.3, zt - 0.08 * H))
    if birch:
        bpat = [rnd.choice((0, 0, 1, 2)) for _ in range(10)]

        def cm(k, z):  # cream bark, greyer toward the foot, shaded inside the canopy, patchy value per column
            if z < 0.07 * H:
                return grey
            if z > zb + 0.12 * H:
                return shade
            if z < 0.22 * H:
                return (bark[2], grey, bark[1])[(k + int(z * 5)) % 3]
            return bark[(bpat[k % 10] + int(z * 3)) % 3]

        g.tube(
            [(0, 0, -0.03), (0, 0, 0.06 * H), (fork.x * 0.5, fork.y * 0.5, fork.z * 0.6), fork, fork.lerp(lead_top, 0.5), lead_top],
            [tr * 1.25, tr * 1.08, tr, tr * 0.9, tr * 0.62, tr * 0.25],
            None,
            seg=10,
            cm=cm,
        )
        for k in range(rnd.randint(17, 22)):  # sparse irregular black lenticels (horizontal), a few bigger scars
            z = rnd.uniform(0.07, 0.95) * fork.z * 1.05
            a = rnd.uniform(0, 6.3)
            rz = tr * (1.0 - 0.1 * z / fork.z) + 0.003
            big = rnd.random() < 0.25
            g.cube(
                (math.cos(a) * rz, math.sin(a) * rz, z),
                (0.01, rnd.uniform(0.05, 0.1) if not big else rnd.uniform(0.09, 0.14), rnd.uniform(0.012, 0.022) if not big else rnd.uniform(0.025, 0.04)),
                dark,
                rot=(0, 0, a),
            )
    else:
        cm = stripes(rnd, bark, shade, zb - 0.12 * H, seg=10)
        g.tube(
            [(0, 0, -0.04), (0, 0, 0.05 * H), (fork.x * 0.3, fork.y * 0.3, 0.3 * H), fork, fork.lerp(lead_top, 0.6)],
            [tr * 1.6, tr * 1.12, tr, tr * 0.86, tr * 0.5],
            None,
            seg=10,
            flute=0.05,
            cm=cm,
        )
        for k in range(5):  # root flare
            a = 2 * math.pi * k / 5 + rnd.uniform(-0.3, 0.3)
            g.tube(
                [
                    (math.cos(a) * tr * 0.5, math.sin(a) * tr * 0.5, 0.1 * H),
                    (math.cos(a) * tr * 1.5, math.sin(a) * tr * 1.5, 0.022 * H),
                    (math.cos(a) * tr * 2.5, math.sin(a) * tr * 2.5, -0.02),
                ],
                [tr * 0.6, tr * 0.42, tr * 0.16],
                bark[1],
                seg=6,
            )
        for k in range(3):  # bark knots
            a, z = rnd.uniform(0, 6.3), rnd.uniform(0.14, 0.4) * H
            g.lump((math.cos(a) * tr * 0.92, math.sin(a) * tr * 0.92, z), tr * 0.28, bark[2], sub=1, scale=(1, 1, 1.4))
    bm_ = twig if birch else bark[1]
    for c, R, sc in masses[1:]:  # primary branches: from the fork / trunk into each mass (they show in the sky gaps)
        s0 = fork + Vector((0, 0, rnd.uniform(-0.05, 0.25) * (c.z - fork.z)))
        if birch:
            s0 = Vector((0, 0, min(c.z - R * 0.3, fork.z + (c.z - fork.z) * 0.6)))
        e = s0.lerp(c, 0.82)
        r0 = tr * (0.42 if birch else 0.52)
        limb(g, s0, e, r0, r0 * 0.3, bm_, seg=6 if not birch else 5, lift=0.1, rnd=rnd)
        if rnd.random() < 0.7:  # a side twig into the gap
            q = s0.lerp(e, rnd.uniform(0.45, 0.7))
            o = (q - Vector((0, 0, q.z))).normalized() if (q.xy.length > 1e-3) else Vector((1, 0, 0))
            tip = q + (o + Vector((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 0.6))).normalized() * R * rnd.uniform(0.45, 0.7)
            g.tube([q, q.lerp(tip, 0.5) + Vector((0, 0, 0.04)), tip], [r0 * 0.3, r0 * 0.18, 0.0], bm_, seg=4)
    if v.get("litter"):  # fallen leaves: sparse irregular leaf-shaped cards drifting to one side
        drift = rnd.uniform(0, 6.3)
        lv = [P[k][j] for k in hues for j in (1, 2, 3)]
        n_ = 0
        while n_ < 30:
            rr = abs(rnd.gauss(0.0, 0.42)) * rm * 1.1 + tr * 2.2
            a = drift + rnd.gauss(0.0, 0.9)
            x, y = math.cos(a) * rr, math.sin(a) * rr
            if abs(x) > ax * 1.02 or abs(y) > ay * 1.02:
                continue
            n_ += 1
            L_, w_ = rnd.uniform(0.07, 0.11), rnd.uniform(0.035, 0.055)
            rot = rnd.uniform(0, 6.3)
            u, w2 = Vector((math.cos(rot), math.sin(rot), 0)), Vector((-math.sin(rot), math.cos(rot), 0))
            p0 = Vector((x, y, 0.008 + rnd.uniform(0, 0.01)))
            vv = [
                g.bm.verts.new(p0 - u * L_ / 2),
                g.bm.verts.new(p0 - u * L_ * 0.05 - w2 * w_ / 2 + Vector((0, 0, 0.006))),
                g.bm.verts.new(p0 + u * L_ / 2 + Vector((0, 0, 0.012))),
                g.bm.verts.new(p0 - u * L_ * 0.05 + w2 * w_ / 2 + Vector((0, 0, 0.006))),
            ]
            g.paint([g.bm.faces.new(vv)], rnd.choice(lv), smooth=False, fixed=True)
    return g.obj("tree")


def bare_tree(v, rnd, W, H, D):
    """leafless winter tree (v06): one continuously tapered limb system, 5 levels down to pointed twigs (a dense twig
    crown), small rounded snow lumps in the forks, a few icicles, a soft drift round the foot"""
    g = G()
    bark = [M("#5e4a3a", 0.9), M("#4e3c2e", 0.93), M("#3f3025", 0.95)]
    twig = M("#3c3028", 0.9)
    snow = snow_tone(M("#f5f7fb", 0.68), M("#dbe4f0", 0.74), M("#b2c2d8", 0.8), k_top=0.5, k_side=-0.1)
    ice = M(ICE, 0.12)
    tr = 0.032 * H
    LEN = [0.36, 0.2, 0.14, 0.1, 0.07, 0.05]
    SEG = [10, 7, 5, 4, 3, 3]
    KIDS = [3, 3, 2, 2, 2, 0]
    NP = [4, 4, 4, 4, 3, 3]
    cmT = stripes(rnd, bark, None, seg=10)

    def grow(p, d, r0, depth, leader_of=None):
        L = LEN[depth] * H * rnd.uniform(0.85, 1.1)
        end_r = 0.0 if depth == 5 else r0 * 0.62
        up = Vector((0, 0, 1))
        side = d.cross(up)
        side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
        pts, rad = [p], [r0]
        q, dd = p.copy(), d.copy()
        ns = NP[depth] - 1
        for s in range(1, ns + 1):  # a gently bending limb, curving up a little
            dd = (dd + side * rnd.uniform(-0.12, 0.12) + up * (0.06 if depth > 0 else 0.0)).normalized()
            q = q + dd * L / ns
            pts.append(q.copy())
            rad.append(r0 + (end_r - r0) * s / ns)
        g.tube(pts, rad, None if depth == 0 else (bark[1] if depth < 3 else twig), seg=SEG[depth], cm=cmT if depth == 0 else None)
        if depth == 5:
            return
        end = pts[-1]
        grow(end - dd * end_r * 0.5, (dd + Vector((rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15), 0.12))).normalized(), end_r, depth + 1)
        a = 0.0  # the first kid's angle is drawn below (k == 0); the rest step on from it
        for k in range(KIDS[depth]):
            t = rnd.uniform(0.45, 0.9) if depth > 0 else rnd.uniform(0.7, 0.98)
            i = min(ns - 1, int(t * ns))
            f = t * ns - i
            at = pts[i].lerp(pts[i + 1], f)
            r_at = rad[i] + (rad[i + 1] - rad[i]) * f
            a = rnd.uniform(0, 6.3) if k == 0 else a + 2 * math.pi / (KIDS[depth] + 1) + rnd.uniform(-0.4, 0.4)
            out = Vector((math.cos(a), math.sin(a), 0))
            nd = (dd * 0.5 + out * rnd.uniform(0.45, 0.7) + up * (0.55 if depth < 3 else 0.6)).normalized()
            rk = r_at * (0.68 if depth == 0 else 0.6)
            grow(at - nd * rk * 0.6, nd, rk, depth + 1)
            if depth <= 3 and rnd.random() < (0.8 if depth <= 1 else 0.5 if depth == 2 else 0.25):  # snow lump sitting in the crotch
                s = rk * (2.0 if depth <= 1 else 1.7)
                ang = math.atan2(nd.y, nd.x)
                g.lump(
                    at + nd * rk * 1.1 + Vector((0, 0, rk * 0.9 + r_at * 0.3)),
                    s,
                    None,
                    sub=3 if depth == 0 else 2,
                    scale=(1.6, 1.0, 0.6),
                    rot=(0, 0, ang),
                    tone=snow,
                )
            if depth in (2, 3) and nd.z < 0.75 and rnd.random() < 0.2:  # icicle under the limb
                L_ = rnd.uniform(0.07, 0.14)
                g.cone(at - Vector((0, 0, r_at + L_ / 2)), 0.002, r_at * 0.7, L_, ice, seg=5)

    grow(Vector((0, 0, -0.04)), Vector((0.03, 0.02, 1)).normalized(), tr, 0)
    for k in range(5):  # root flare
        a = 2 * math.pi * k / 5 + rnd.uniform(-0.3, 0.3)
        g.tube(
            [
                (math.cos(a) * tr * 0.5, math.sin(a) * tr * 0.5, 0.09 * H),
                (math.cos(a) * tr * 1.5, math.sin(a) * tr * 1.5, 0.02 * H),
                (math.cos(a) * tr * 2.5, math.sin(a) * tr * 2.5, -0.02),
            ],
            [tr * 0.55, tr * 0.4, tr * 0.14],
            bark[1],
            seg=6,
        )
    st = snow_tone(M("#f5f7fb", 0.68), M("#dbe4f0", 0.74), M("#b8c7dc", 0.8), k_top=0.6, k_side=0.2)
    g.lump((0, 0, -0.05), tr * 3.6, None, sub=4, scale=(1.25, 1.05, 0.24), jit=0.05, rnd=rnd, tone=st)  # drift round the foot
    for k in range(2):
        a = rnd.uniform(0, 6.3)
        g.lump((math.cos(a) * tr * 3.2, math.sin(a) * tr * 3.2, -0.03), tr * 1.6, None, sub=3, scale=(1.3, 1, 0.36), rot=(0, 0, a), tone=st)
    return g.obj("tree")


# ---------------- bushes ----------------
BUSH = [
    (0.0, 0.02, 0.44, 0.64, 0.95),
    (0.58, 0.26, 0.2, 0.5, 0.86),
    (-0.56, 0.3, 0.2, 0.52, 0.84),
    (0.2, -0.58, 0.19, 0.48, 0.86),
    (-0.4, -0.44, 0.17, 0.44, 0.82),
    (0.6, -0.32, 0.16, 0.4, 0.8),
]


def bush(v):
    rnd = random.Random(v.get("seed", 3))
    W, H, D = SIZE[v["_vid"]]
    g = G()
    snowy = v.get("snow")
    pal = [M(c, r) for c, r in zip(HUES["bush_snow" if snowy else "bush"], ROUGH4)]
    twig = M("#4a3624", 0.95)
    ax, ay = W / 2, D / 2
    rm = min(ax, ay)
    for k in range(6):  # stems at the foot
        a = rnd.uniform(0, 6.3)
        g.tube([(0, 0, 0), (math.cos(a) * 0.12, math.sin(a) * 0.12, 0.14), (math.cos(a) * 0.28, math.sin(a) * 0.28, 0.26)], [0.03, 0.022, 0.012], twig, seg=5)
    masses = []
    for i, (x, y, z, r, sz) in enumerate(BUSH):
        masses.append(
            (
                Vector((x * ax * 0.78, y * ay * 0.78, z * H)),
                r * rm * rnd.uniform(0.94, 1.06),
                (rnd.uniform(1.0, 1.12), rnd.uniform(1.0, 1.12), sz * (0.72 if snowy and i == 0 else 1.0)),
            )
        )
    zhi = max(c.z + R * s[2] for c, R, s in masses)
    pick = lambda k, c: pal[k]
    surf = []
    for c, R, sc in masses:
        mass(g, rnd, c, R, sc, foliage_tone(g, rnd, pick, 0.0, zhi, inward=0.3), sub=4, flat=0.4, verts=surf)
    # closed base: a low wide mass so no light leaks between the lobes at the foot
    mass(g, rnd, (0, 0, 0.1 * H), rm * 0.66, (1.05, 1.05, 0.3), lambda f, e: g.paint([f], pal[0], True), sub=3, amp=(0.06, 0.03, 0.0), flat=0.2)
    if v.get("flowers"):  # many small flowers in three sizes, sitting in the foliage (not stickers on top)
        petal = [M(v["flowers"], 0.6), M("#e8687e", 0.62)]
        centre = M("#f2c94a", 0.42)
        vis = []
        for p, nn, c, R, sc in surf:
            if nn.z < -0.15 or p.z < 0.12 * H:
                continue
            if any((Vector(((p.x - c2.x) / sc2[0], (p.y - c2.y) / sc2[1], (p.z - c2.z) / sc2[2]))).length < R2 * 0.98 for c2, R2, sc2 in masses if c2 != c):
                continue
            vis.append((p, nn))
        for p, nn in rnd.sample(vis, min(54, len(vis))):
            r = rnd.choices((0.03, 0.042, 0.056), (0.45, 0.35, 0.2))[0]
            flower(g, rnd, p + nn * r * 0.15, nn, r, rnd.choice(petal), centre)
    if snowy:  # one continuous snow blanket draped over the top, a blue shadow rim, a drift round the foot, icicles

        def top(x, y):
            z = 0.0
            for c, R, sc in masses:
                u = ((x - c.x) / (R * sc[0])) ** 2 + ((y - c.y) / (R * sc[1])) ** 2
                if u < 1:
                    z = max(z, c.z + R * sc[2] * math.sqrt(1 - u) * 1.04)
            return z

        T = 0.085 * H
        hem = 0.42 * H

        def redge(a):  # the blanket's hem: where the canopy top has dropped to about half the bush height
            r = 1.5 * max(ax, ay)  # outermost point still above the hem (side lobes are covered too)
            while r > 0.05 and top(math.cos(a) * r, math.sin(a) * r) < hem:
                r -= 0.01
            return r * (0.97 + 0.07 * math.sin(3 * a + 0.7) + 0.04 * math.sin(7 * a + 2.0))

        RE = {}
        edge = lambda a: RE.setdefault(round(a, 6), redge(a))
        ftop = lambda x, y, s: top(x, y) + T * max(0.0, 1 - s**4) ** 0.5 - 0.05 * H * s**5
        fbot = lambda x, y, s: top(x, y) - 0.06 * H - 0.05 * H * s**5
        st = snow_tone(M("#f5f7fb", 0.66), M("#dce5f1", 0.72), M("#a9bad2", 0.8), k_top=0.6, k_side=0.15)
        g.pillow(ftop, fbot, 2.0, 2.0, (0.25, 0.5, 0.7, 0.85, 0.94, 1.0), 56, st, edge=edge)
        drift(g, rnd, W * 0.98, D * 0.98, 0.16 * H, 0.55, st)  # snow piled round the foot (one soft ring)
        ice = M(ICE, 0.12)
        for k in range(5):
            a = rnd.uniform(0, 6.3)
            x, y = math.cos(a) * ax * 0.72, math.sin(a) * ay * 0.72
            L_ = rnd.uniform(0.07, 0.12)
            g.cone((x, y, top(x, y) - 0.04 * H - L_ / 2), 0.002, 0.018, L_, ice, seg=5)
    return g.obj("bush")


def flower(g, rnd, p, n, r, petal, centre, k=5):
    """a flat five-petal flower (one star polygon) + a small domed centre, facing n"""
    T = Matrix.Translation(p) @ n.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(rnd.uniform(0, 6.3), 4, "Z")
    c = g.bm.verts.new(T @ Vector((0, 0, r * 0.08)))
    ring = []
    for i in range(2 * k):
        a = math.pi * i / k
        rr = r if i % 2 == 0 else r * 0.42
        ring.append(g.bm.verts.new(T @ Vector((math.cos(a) * rr, math.sin(a) * rr, -0.15 * r if i % 2 == 0 else 0.0))))
    g.paint([g.bm.faces.new((c, ring[i], ring[(i + 1) % (2 * k)])) for i in range(2 * k)], petal, smooth=False, fixed=True)
    g.cone(T @ Vector((0, 0, r * 0.12)), r * 0.3, r * 0.12, r * 0.18, centre, seg=6, rot=T.to_euler())


# ---------------- rocks ----------------
class Stone:
    """a smooth rounded stone: noisy ellipsoid with soft plane cuts (worn flat faces with rounded edges)"""

    def __init__(self, rnd, c, half, cuts=6, soft=0.22, amp=0.09):
        self.c, self.h = Vector(c), Vector(half)
        self.off = Vector((rnd.uniform(0, 50), rnd.uniform(0, 50), rnd.uniform(0, 50)))
        self.off2 = Vector((rnd.uniform(0, 50), rnd.uniform(0, 50), rnd.uniform(0, 50)))
        self.pl = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.2, 1.0))).normalized(), rnd.uniform(0.66, 0.86)) for _ in range(cuts)]
        self.soft, self.amp = soft, amp

    def disp(self, d):
        return self.amp * noise.noise(d * 1.4 + self.off) + 0.028 * noise.noise(d * 4.2 + self.off2)

    def R(self, d):
        s = 1 + self.disp(d)
        for n, o in self.pl:
            dn = d.dot(n)
            if dn > 0.05:
                s = smin(s, o / dn, self.soft)
        return s

    def inside(self, p):
        q = Vector(((p.x - self.c.x) / self.h.x, (p.y - self.c.y) / self.h.y, (p.z - self.c.z) / self.h.z))
        L = q.length
        if L < 1e-6:
            return True
        return L <= self.R(q / L) and q.z > -0.5

    def top(self, x, y):
        lo = self.c.z
        if not self.inside(Vector((x, y, lo))):
            return None
        hi = self.c.z + self.h.z * 1.5
        for _ in range(16):
            m = (lo + hi) / 2
            if self.inside(Vector((x, y, m))):
                lo = m
            else:
                hi = m
        return lo

    def build(self, g, tone, sub=3):
        res = bmesh.ops.create_icosphere(g.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4))
        vs = res["verts"]
        dv = {}
        for v in vs:
            d = v.co.normalized()
            q = d * self.R(d)
            q.z = max(q.z, -0.5)
            v.co = Vector((self.c.x + q.x * self.h.x, self.c.y + q.y * self.h.y, self.c.z + q.z * self.h.z))
            dv[v] = self.disp(d)
        fs = list({f for v in vs for f in v.link_faces})
        for f in fs:
            f.normal_update()
            g.paint([f], tone(f, sum(dv[v] for v in f.verts) / len(f.verts)), True)
        return fs


def rock_tones():
    return [M("#5c5850", 0.9), M("#77726a", 0.84), M("#858078", 0.78), M("#948f86", 0.72)]


def stone_tone(rnd, tones, height, others=(), moss=None, moss_off=None):
    """one warm-grey family: AO in cavities, on the contact band and where stones touch; lit top; soft moss gradient"""

    def tone(f, e):
        n, c = f.normal, f.calc_center_median()
        L = 0.45 * n.z + 0.5 * (c.z / max(height, 1e-3)) * 2 - 0.5 + 4.0 * e + rnd.uniform(-0.06, 0.06)
        if c.z < 0.1 * height:
            L -= 0.55
        if any(o.inside(c + n * 0.07) for o in others):
            L -= 0.8
        k = 0 if L < -0.55 else 1 if L < -0.15 else 2 if L < 0.75 else 3
        if moss and n.z > 0.3 and k >= 1:
            mv = noise.noise(c * 2.4 + moss_off) + 0.6 * (n.z - 0.5)
            if mv > 0.42:
                return moss[2] if k == 3 else moss[1]
            if mv > 0.22:
                return moss[0]
        return tones[k]

    return tone


def rock(v):
    rnd = random.Random(v.get("seed", 4))
    W, _H, D = SIZE[v["_vid"]]
    g = G()
    T = rock_tones()
    pebble = M("#5a554d", 0.4)
    if v.get("pile"):
        S = [
            Stone(rnd, (-0.3, 0.1, 0.22), (0.52, 0.46, 0.5)),
            Stone(rnd, (0.5, -0.24, 0.15), (0.4, 0.36, 0.36)),
            Stone(rnd, (0.2, 0.62, 0.12), (0.34, 0.3, 0.3)),
            Stone(rnd, (0.12, -0.1, 0.5), (0.24, 0.22, 0.2)),
        ]
        for i, s in enumerate(S):
            s.build(g, stone_tone(rnd, T, 0.85, others=[o for o in S if o is not s]), sub=4)
        nper = 14
    else:
        snowy = v.get("snow")
        if snowy:
            S = [Stone(rnd, (0, 0, 0.3), (0.7, 0.62, 0.54), cuts=5), Stone(rnd, (0.56, -0.42, 0.08), (0.24, 0.22, 0.18))]
        else:
            S = [Stone(rnd, (0, 0, 0.18), (0.62, 0.62, 0.4), cuts=6), Stone(rnd, (0.46, -0.44, 0.06), (0.22, 0.2, 0.15))]
        moss = [M("#6c6e4c", 0.88), M("#4e6228", 0.92), M("#62782e", 0.9)] if v.get("moss") else None
        hgt = S[0].c.z + S[0].h.z
        S[0].build(g, stone_tone(rnd, T, hgt, others=[S[1]], moss=moss, moss_off=Vector((rnd.uniform(0, 40), rnd.uniform(0, 40), 0))), sub=5)
        S[1].build(g, stone_tone(rnd, T, hgt, others=[S[0]]), sub=4)
        nper = 10
        if snowy:  # a soft rounded snow cap draped over the boulder's top + drifts at the foot
            s0 = S[0]
            edge = lambda a: 1 + 0.1 * math.sin(3 * a + 1.1) + 0.05 * math.sin(5 * a + 0.3)

            def top(x, y):
                z = s0.top(x, y)
                return z if z is not None else s0.c.z

            Tk = 0.09
            ftop = lambda x, y, s: top(x, y) + Tk * max(0.0, 1 - s**4) ** 0.5 - 0.07 * s**5
            fbot = lambda x, y, s: top(x, y) - 0.06 - 0.07 * s**5
            st = snow_tone(M("#f5f7fb", 0.66), M("#dce5f1", 0.72), M("#a9bad2", 0.8), k_top=0.6, k_side=0.15)
            g.pillow(ftop, fbot, s0.h.x * 1.25, s0.h.y * 1.25, (0.2, 0.45, 0.66, 0.82, 0.93, 1.0), 56, st, edge=edge)
            drift(g, rnd, s0.h.x * 1.95, s0.h.y * 1.95, 0.12, 0.6, st)
    for k in range(nper):  # pebbles round the foot (wet, glossy)
        a, rr = rnd.uniform(0, 6.3), rnd.uniform(0.6, 0.85)
        g.lump(
            (math.cos(a) * rr * W / 2, math.sin(a) * rr * D / 2, 0.012),
            rnd.uniform(0.022, 0.045),
            pebble if k % 3 else T[2],
            sub=2,
            scale=(1.3, 1.0, 0.6),
            rot=(0, 0, rnd.uniform(0, 3)),
            jit=0.12,
            rnd=rnd,
        )
    return g.obj("rock")


# ---------------- mounds ----------------
def mound(v):
    rnd = random.Random(v.get("seed", 11))
    W, H, D = SIZE[v["_vid"]]
    g = G()
    kind = v["kind"]
    off = Vector((rnd.uniform(0, 50), rnd.uniform(0, 50), 0))
    edge = lambda a: 1 + 0.08 * math.sin(3 * a + 1.3) + 0.05 * math.sin(7 * a)
    if kind == "snow":  # wind-carved: gentle windward slope, crest pushed to the lee side, a soft cornice lip
        u0 = 0.28
        S = [M("#fbf4e8", 0.66), M("#e9eef5", 0.72), M("#c9d6e7", 0.78), M("#a2b5d0", 0.84), M("#b6c5db", 0.8)]

        def fz(x, y, s):
            u, w = x / (W / 2 * 0.92), y / (D / 2 * 0.92)
            if u < u0:  # windward: long convex rise
                f = math.sin(math.pi / 2 * max(0.0, (u + 1) / (u0 + 1))) ** 1.3
            else:  # lee: steep drop under the crest, flattening out
                f = max(0.0, 1 - ((u - u0) / (1 - u0)) ** 0.75)
            z = H * f * max(0.0, 1 - w * w) ** 0.7
            z += 0.012 * H * noise.noise(Vector((x * 0.6, y * 1.4, 0)) + off) * (1 - s)
            return max(0.0, z * (1 - s**8)) if s < 1 else 0.0

        def fmat(c, n):
            nz = n.z + rnd.uniform(-0.03, 0.03)
            s = math.hypot(c.x / (W / 2 * 0.92), c.y / (D / 2 * 0.92))
            if s > 0.86 and nz > 0.5:
                return S[4]
            return S[0] if nz > 0.93 else S[1] if nz > 0.8 else S[2] if nz > 0.62 else S[3]

        g.polar(fz, W * 0.92, D * 0.92, 18, 64, fmat, edge=edge, ring_s=[i / 18 for i in range(1, 19)])
        ice, rk = M(ICE, 0.1), M("#6a665e", 0.82)
        for k in range(6):  # a few ice chunks on the windward side
            x, y = rnd.uniform(-0.4, 0.05) * W, rnd.uniform(-0.3, 0.3) * D
            g.lump((x, y, fz(x, y, 0.5) * 0.9 + 0.02), rnd.uniform(0.06, 0.1), ice, sub=1, scale=(1.2, 1, 0.8), smooth=False, jit=0.3, rnd=rnd)
        for k in range(2):  # rocks peeking out at the rim
            a = rnd.uniform(2.0, 4.2)
            g.lump((math.cos(a) * W * 0.44, math.sin(a) * D * 0.44, 0.02), rnd.uniform(0.15, 0.22), rk, sub=2, scale=(1.3, 1, 0.7), jit=0.15, rnd=rnd)
        return g.obj("mound")
    if kind == "dirt":
        S = [M("#5e4a38", 0.94), M("#4a3a2c", 0.95), M("#382c22", 0.96), M("#6c5846", 0.92)]

        def fz(x, y, s):
            z = H * (1 - s * s) ** 1.1
            z += 0.13 * H * noise.noise(Vector((x * 2.2, y * 2.2, 0)) + off) * (1 - s) + 0.05 * H * noise.noise(Vector((x * 6, y * 6, 3)) + off) * (1 - s)
            return max(0.0, z) if s < 1 else 0.0

        def fmat(c, n):
            k = noise.noise(c * 1.7 + off) + 0.5 * noise.noise(c * 5 + off)
            if n.z < 0.55:
                return S[2]
            return S[3] if k > 0.35 and n.z > 0.8 else S[0] if k > -0.1 else S[1]

        g.polar(fz, W * 0.92, D * 0.92, 16, 56, fmat, edge=edge, smooth=False)
    else:
        S = [M("#d8c49c", 0.94), M("#e6d6b2", 0.9), M("#c2aa80", 0.95), M("#cdb68e", 0.95)]
        phase = lambda x, y: x * 10.5 + 1.6 * noise.noise(Vector((x * 0.6, y * 0.6, 0)) + off) + y * 1.5

        def fz(x, y, s):
            z = H * (1 - s * s) ** 1.15
            z += 0.035 * math.sin(phase(x, y)) * (1 - s**3)
            return max(0.0, z) if s < 1 else 0.0

        def fmat(c, n):
            ph = math.sin(phase(c.x, c.y))
            if n.z < 0.6:
                return S[2]
            return S[1] if ph > 0.45 else S[3] if ph < -0.45 else S[0]

        g.polar(fz, W * 0.92, D * 0.92, 20, 72, fmat, edge=edge)

    def on(x, y):
        a = math.atan2(y / (D / 2), x / (W / 2))
        s = math.hypot(x / (W / 2 * 0.92 * edge(a)), y / (D / 2 * 0.92 * edge(a)))
        return fz(x, y, min(1.0, s)) if s < 1 else 0.0

    if kind == "dirt":
        stone, root = M("#7a766e", 0.45), M("#2e231a", 0.92)
        for k in range(34):  # clods: irregular, faceted, darker and lighter than the soil
            x, y = rnd.uniform(-0.44, 0.44) * W, rnd.uniform(-0.44, 0.44) * D
            g.lump(
                (x, y, on(x, y) + 0.01),
                rnd.uniform(0.05, 0.12),
                rnd.choice(S),
                sub=1,
                scale=(1.2, 1.0, 0.7),
                smooth=False,
                jit=0.38,
                rnd=rnd,
                rot=(rnd.uniform(0, 1), rnd.uniform(0, 1), rnd.uniform(0, 6.3)),
            )
        for k in range(10):  # stones
            x, y = rnd.uniform(-0.45, 0.45) * W, rnd.uniform(-0.45, 0.45) * D
            g.lump((x, y, on(x, y) + 0.01), rnd.uniform(0.05, 0.09), stone, sub=2, scale=(1.3, 1.0, 0.7), jit=0.15, rnd=rnd)
        for k in range(5):  # roots sticking out
            a = rnd.uniform(0, 6.3)
            x, y = math.cos(a) * W * 0.3, math.sin(a) * D * 0.3
            z = on(x, y)
            g.tube([(x, y, z - 0.05), (x * 1.15, y * 1.15, z + 0.12), (x * 1.3, y * 1.3, z + 0.18)], [0.03, 0.02, 0.0], root, seg=5)
    else:
        shell, peb = M("#efd6c8", 0.4), M("#8a7e6c", 0.5)
        for k in range(9):
            a, rr = rnd.uniform(0, 6.3), rnd.uniform(0.3, 0.9)
            x, y = math.cos(a) * rr * W * 0.42, math.sin(a) * rr * D * 0.42
            g.cone((x, y, on(x, y) + 0.015), 0.05, 0.008, 0.035, shell, seg=6, rot=(rnd.uniform(-0.4, 0.4), 0, rnd.uniform(0, 3)))
        for k in range(12):
            a, rr = rnd.uniform(0, 6.3), rnd.uniform(0.2, 1.0)
            x, y = math.cos(a) * rr * W * 0.44, math.sin(a) * rr * D * 0.44
            g.lump((x, y, on(x, y) + 0.01), rnd.uniform(0.025, 0.05), peb, sub=1, scale=(1.3, 1, 0.6), smooth=False, jit=0.2, rnd=rnd)
        dry = M("#b09048", 0.8)
        for k in range(3):
            a = rnd.uniform(0, 6.3)
            tuft_into(g, rnd, (math.cos(a) * W * 0.42, math.sin(a) * D * 0.42, 0), 0.35, [dry], n=9)
    return g.obj("mound")


# ---------------- grass ----------------
def blade(g, rnd, base, ang, tilt, L, w, m, bend=0.6, seg=4):
    pts, rad = [], []
    p = Vector(base)
    for k in range(5):
        t = k / 4
        tl = tilt + bend * t * t
        d = Vector((math.cos(ang) * math.sin(tl), math.sin(ang) * math.sin(tl), math.cos(tl)))
        if k:
            p = p + d * (L / 4)
        pts.append(p.copy())
        rad.append(w * (1 - t) ** 0.7 if k < 4 else 0.0)
    g.tube(pts, rad, m, seg=seg, flat=0.28, xaxis=(-math.sin(ang), math.cos(ang), 0))
    return pts[-1]


def tuft_into(g, rnd, base, h, mats, n=30, spread=0.08):
    bx, by, bz = base
    tips = []
    for k in range(n):
        a = rnd.uniform(0, 6.3)
        rr = rnd.uniform(0, spread)
        L = h * rnd.uniform(0.55, 1.05)
        tilt = rnd.uniform(0.05, 0.5) * (0.4 + rr / spread)
        tips.append(
            blade(g, rnd, (bx + math.cos(a) * rr, by + math.sin(a) * rr, bz - 0.01), a, tilt, L, h * 0.035, rnd.choice(mats), bend=rnd.uniform(0.2, 0.9))
        )
    return tips


def grass(v):
    rnd = random.Random(v.get("seed", 7))
    _W, H, _D = SIZE[v["_vid"]]
    g = G()
    if v.get("dry"):
        mats = [M("#8a6a2a", 0.9), M("#b08a3a", 0.76), M("#c9a44a", 0.62)]
    else:
        mats = [M("#2a5420", 0.9), M("#3a6e26", 0.76), M("#528c36", 0.62)]
    tips = tuft_into(g, rnd, (0, 0, 0), H * 0.95, mats, n=v.get("n", 26), spread=0.07)  # scattered by the hundred: keep it ~800 tris
    if v.get("dry"):  # seed heads on the tallest stalks
        head = M("#d8b868", 0.6)
        for t in sorted(tips, key=lambda p: -p.z)[:7]:
            g.lump(t, 0.016, head, sub=1, scale=(1, 1, 2.6), rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 0))
    if v.get("flower"):  # daisies on thin stems
        petal, centre, stem = M(v["flower"], 0.62), M("#f2c230", 0.42), M("#3e7228", 0.72)
        for k in range(4):
            a = 2 * math.pi * k / 4 + rnd.uniform(-0.4, 0.4)
            top = Vector((math.cos(a) * 0.16, math.sin(a) * 0.16, H * rnd.uniform(0.75, 0.98)))
            g.tube([(math.cos(a) * 0.03, math.sin(a) * 0.03, 0), (top.x * 0.6, top.y * 0.6, top.z * 0.6), top], [0.007, 0.006, 0.005], stem, seg=4)
            daisy(g, rnd, top, Vector((math.cos(a) * 0.4, math.sin(a) * 0.4, 1)).normalized(), 0.05, petal, centre, k=9)
    return g.obj("grass")


def daisy(g, rnd, p, n, r, petal, centre, k=5):
    q = n.to_track_quat("Z", "Y").to_matrix().to_4x4()
    T = Matrix.Translation(p) @ q
    g.lump(None, 0, centre, sub=1, mx=T @ Matrix.Diagonal((r * 0.42, r * 0.42, r * 0.3, 1)))
    a0 = rnd.uniform(0, 6.3)
    for i in range(k):
        a = a0 + 2 * math.pi * i / k
        g.lump(
            None,
            0,
            petal,
            sub=1,
            mx=T @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((r * 0.62, 0, -r * 0.05)) @ Matrix.Diagonal((r * 0.6, r * 0.36, r * 0.14, 1)),
        )


# ---------------- clouds ----------------
def cloud(v):
    """cumulus (v03 / v07): 3-5 big billowy lobes, small lobes only on the rim, a flat shaded base; warm cream top
    fading through white to a soft blue-grey underside"""
    rnd = random.Random(v.get("seed", 6))
    W, _H, D = SIZE[v["_vid"]]
    g = G()
    T = [M(c, r) for c, r in zip(v["tones"], (0.62, 0.7, 0.8, 0.88, 0.95))]
    zb = 0.6
    lobes = []
    nb = rnd.choice((4, 5))
    for k in range(nb):  # big lobes: the middle one tallest
        t = k / (nb - 1) - 0.5
        r = (1.75 - abs(t) * 1.3) * rnd.uniform(0.92, 1.08)
        lobes.append(((t * W * 0.56 + rnd.uniform(-0.2, 0.2), rnd.uniform(-0.35, 0.35), zb + r * 0.62), r, 4))
    lobes.append(((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.2, 0.2), zb + 2.3), rnd.uniform(1.1, 1.3), 4))  # the crown
    for k in range(12):  # small lobes along the rim only
        a = 2 * math.pi * k / 12 + rnd.uniform(-0.15, 0.15)
        x, y = math.cos(a) * W * 0.4, math.sin(a) * D * 0.32
        r = rnd.uniform(0.5, 0.72)
        lobes.append(((x, y, zb + r * 0.45), r, 3))
    ztop = max(c[2] + r for c, r, s in lobes)

    def tone(f):
        n, c = f.normal, f.calc_center_median()
        if n.z < -0.4 or c.z < zb + 0.08:
            return T[4]
        h = (c.z - zb) / (ztop - zb) + 0.25 * n.z + rnd.uniform(-0.04, 0.04)
        return T[0] if h > 0.82 else T[1] if h > 0.55 else T[2] if h > 0.3 else T[3]

    for c, r, s in lobes:
        res = bmesh.ops.create_icosphere(g.bm, subdivisions=s, radius=1.0, matrix=Matrix.Identity(4))
        sc = (1.1, 1.05, 0.95)
        for vt in res["verts"]:
            d = vt.co.normalized()
            vt.co = Vector(c) + Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * (1 + 0.03 * noise.noise(d * 2.5 + Vector(c)))
            if vt.co.z < zb:  # flat base
                vt.co.z = zb - (zb - vt.co.z) * 0.1
        for f in {f for vt in res["verts"] for f in vt.link_faces}:
            f.normal_update()
            g.paint([f], tone(f), True)
    return g.obj("cloud")


# ---------------- mountains ----------------
def mountain(v):
    rnd = random.Random(v.get("seed", 5))
    W, H, D = SIZE[v["_vid"]]
    g = G()
    kind = v.get("kind", "snowcap")
    off = Vector((rnd.uniform(0, 90), rnd.uniform(0, 90), rnd.uniform(0, 90)))
    npk = 4
    peaks = []
    for i in range(npk):
        peaks.append(
            (
                (i / (npk - 1) - 0.5) * W * 0.6 + rnd.uniform(-0.04, 0.04) * W,
                rnd.uniform(0.0, 0.16) * D,
                H * (1.0 if i == 1 else rnd.uniform(0.62, 0.9)),
                W * rnd.uniform(0.17, 0.23),
                D * rnd.uniform(0.36, 0.46),
            )
        )
    f0 = 7.0 / W

    def hz(x, y):
        b = 0.0
        for px, py, ph, sx, sy in peaks:
            dd = math.sqrt(((x - px) / sx) ** 2 + ((y - py) / sy) ** 2)
            b = max(b, ph * max(0.0, 1 - dd) ** 1.25)
        r, amp, f = 0.0, 1.0, f0
        for o in range(4):
            nn = 1 - abs(noise.noise(off + Vector((x * f, y * f, o * 3.1))))
            r += amp * nn * nn
            amp *= 0.5
            f *= 2.1
        z = b * (0.5 + 0.62 * r / 1.875)
        e = (x / (W / 2)) ** 2 + (y / (D / 2)) ** 2
        return z * smooth01((1 - e) / 0.3)

    pal = {
        "snowcap": ("#4a6234", "#62665e", "#4a4c48", SNOW, "#21402a"),
        "green": ("#4a7232", "#6a6a58", "#4e4e42", "#5a8238", "#2a4a26"),
        "winter": ("#e6edf4", "#6e7888", "#525a68", SNOW, "#1e3a30"),
    }[kind]
    grassm, rockm, rockd, snowm, treem = M(pal[0], 0.95), M(pal[1], 0.86), M(pal[2], 0.95), M(pal[3], 0.68), M(pal[4], 0.8)
    snowline = H * (0.62 if kind == "snowcap" else 0.0)

    def fmat(c, n):
        k = noise.noise(c * 0.08 + off)
        if kind == "green":
            if n.z < 0.62:
                return rockm if k > -0.2 else rockd
            return snowm if c.z > H * 0.5 + 4 * k else grassm
        if kind == "winter":
            if n.z < 0.6:
                return rockm if k > -0.1 else rockd
            return snowm
        if c.z > snowline + H * 0.1 * k and n.z > 0.42:
            return snowm
        if n.z < 0.7:
            return rockm if k > -0.15 else rockd
        return grassm

    g.hgrid(hz, -W / 2, W / 2, -D / 2, D / 2, 112, 66, fmat, drop=0.05, smooth=lambda c, n: n.z > 0.7)
    sm = M(SNOW, 0.7) if kind == "winter" else None
    placed, tries = 0, 0
    while placed < 1500 and tries < 30000:
        tries += 1
        x, y = rnd.uniform(-W / 2, W / 2), rnd.uniform(-D / 2, D / 2)
        z = hz(x, y)
        if z < 0.6 or z > H * (0.42 if kind != "green" else 0.7):
            continue
        dx, dy = hz(x + 1, y) - hz(x - 1, y), hz(x, y + 1) - hz(x, y - 1)
        if math.hypot(dx, dy) > 1.5 or noise.noise(Vector((x, y, 0)) * 0.05 + off) < -0.1:
            continue
        placed += 1
        s = rnd.uniform(0.8, 1.25) * W / 150 * 1.15
        if kind == "green" and rnd.random() < 0.55:
            g.lump((x, y, z + 1.2 * s), 1.3 * s, treem if rnd.random() < 0.6 else grassm, sub=1, scale=(1, 1, 1.3), jit=0.1, rnd=rnd)
        else:
            g.spike((x, y, z - 0.2), 1.2 * s, 3.6 * s, treem)
            g.spike((x, y, z + 1.6 * s), 0.8 * s, 3.0 * s, treem)
            if sm:
                g.spike((x, y, z + 2.0 * s), 0.74 * s, 2.7 * s, sm)
    return g.obj("mountain")


# ---------------- backdrop hills + treelines ----------------
def small_tree(g, rnd, x, y, z, th, bark, leaves, n_mass=3):
    """mid-ground broadleaf for treelines / meadows: trunk + a few small noise masses (same look as the hero trees)"""
    cz = z + th * 0.62
    g.tube([(x, y, z - 0.1), (x, y, z + th * 0.35), (x, y, cz)], [0.1 * th / 3.6, 0.08 * th / 3.6, 0.05 * th / 3.6], bark, seg=5)
    rl = th * 0.2
    zlo, zhi = cz - rl, cz + rl * 1.6
    pick = lambda k, c: leaves[min(len(leaves) - 1, k + (1 if k < 3 and rnd.random() < 0.3 else 0))]
    tone = foliage_tone(g, rnd, pick, zlo, zhi, axis=(x, y), dither=0.15)
    mass(g, rnd, (x, y, cz + rl * 0.25), rl * 1.15, (1, 1, 1.05), tone, sub=2, amp=(0.1, 0.06, 0.0), freq=(1.4, 3.5, 1.0), flat=0.4)
    for k in range(n_mass - 1):
        a = rnd.uniform(0, 6.3)
        mass(
            g,
            rnd,
            (x + math.cos(a) * rl * 0.9, y + math.sin(a) * rl * 0.9, cz + rl * rnd.uniform(-0.25, 0.5)),
            rl * rnd.uniform(0.7, 0.85),
            (1, 1, 0.95),
            tone,
            sub=2,
            amp=(0.1, 0.06, 0.0),
            freq=(1.4, 3.5, 1.0),
            flat=0.4,
        )


def hill_forest(v):
    """backdrop hill covered in trees (reel r1: a fine-grained dark forest on a soft hill behind the station). One mesh: a
    height field (no flat apron) + thousands of small tree lumps / cone pines. Front slope faces the camera (-Y).
    detail: 'far' (small lumps / 3-cone pines), 'round' (mid-ground broadleaf masses), 'star' (mid-ground tiered pines),
    'meadow' (detailed copses)."""
    rnd = random.Random(v.get("seed", 21))
    W, D, H = v.get("w", 80.0), v.get("d", 34.0), v.get("h", 24.0)
    g = G()
    ground = M(v.get("ground", "#2e4826"), 0.95)
    ground2 = M(v.get("ground2", v.get("ground", "#2e4826")), 0.9)
    leaves = [M(c, 0.7 + 0.04 * (i % 3)) for i, c in enumerate(v["leaves"])]
    bark = M("#4a3424", 0.95)
    snowm = M(SNOW, 0.66) if v.get("snow") else None
    off = Vector((rnd.uniform(0, 50), rnd.uniform(0, 50), 0))
    bumps = [
        (
            rnd.uniform(-W * 0.38, W * 0.38),
            rnd.uniform(-D * 0.05, D * 0.3),
            rnd.uniform(0.55, 1.0) * H,
            rnd.uniform(W * 0.1, W * 0.22),
            rnd.uniform(D * 0.28, D * 0.45),
        )
        for _ in range(v.get("bumps", 5))
    ]

    def hz(x, y):
        z = max(h * math.exp(-(((x - bx) / sx) ** 2) - ((y - by) / sy) ** 2) for bx, by, h, sx, sy in bumps)
        z += 0.6 * math.sin(x * 0.35 + y * 0.2) * min(1.0, z / 3)
        edge = min(1.0, (y + D / 2) / (D * 0.18), (D / 2 - y) / (D * 0.1), (W / 2 - abs(x)) / (W * 0.08))
        return max(0.0, z * max(0.0, edge) - v.get("base_cut", 0.25))  # tails cut to exactly 0: no raised apron sheet

    g.hgrid(
        hz, -W / 2, W / 2, -D / 2, D / 2, v.get("nx", 64), v.get("ny", 26), lambda c, n: ground2 if noise.noise(c * 0.12 + off) > 0.25 else ground, drop=0.03
    )
    kind, n, detail = v.get("trees", "round"), v.get("n", 520), v.get("detail", "far")
    if detail == "star":
        snow_lod = snow_tone(M("#f2f5fa", 0.68), M("#d8e2ee", 0.74), M("#a8b8d0", 0.82)) if snowm else None
    placed = 0
    while placed < n:
        x, y = rnd.uniform(-W / 2 * 0.97, W / 2 * 0.97), rnd.uniform(-D / 2 * 0.92, D / 2 * 0.95)
        z = hz(x, y)
        if z < v.get("min_z", 0.4) and rnd.random() > v.get("flat_trees", 0.08):
            continue
        if v.get("clumps") and noise.noise(Vector((x, y, 0)) * 0.07 + off) < v["clumps"]:
            continue
        placed += 1
        s = rnd.uniform(0.75, 1.3) * v.get("tree", 1.0)
        hi = min(1.0, z / max(H, 1e-3))
        pick = lambda: leaves[min(len(leaves) - 1, max(0, int(rnd.random() * len(leaves) * (0.75 + 0.35 * hi))))]
        m = pick()
        if kind == "round" and detail == "far":  # small dark lump (+ a smaller one on top): fine-grained forest
            r = 1.05 * s
            g.lump((x, y, z + r * 0.95), r, m, sub=1, scale=(1, 1, 1.4), rot=(rnd.uniform(0, 1), rnd.uniform(0, 1), rnd.uniform(0, 6.3)), jit=0.12, rnd=rnd)
            if rnd.random() < 0.65:
                g.lump(
                    (x + rnd.uniform(-0.3, 0.3) * r, y + rnd.uniform(-0.3, 0.3) * r, z + r * 2.05),
                    r * rnd.uniform(0.5, 0.7),
                    pick(),
                    sub=1,
                    scale=(1, 1, 1.25),
                    rot=(rnd.uniform(0, 1), 0, rnd.uniform(0, 6.3)),
                    jit=0.12,
                    rnd=rnd,
                )
        elif kind == "round":  # mid-ground / meadow tree: trunk + small leaf masses
            th = 3.6 * s if detail == "round" else 5.0 * s
            small_tree(g, rnd, x, y, z, th, bark, leaves, n_mass=v.get("masses", 3))
        elif detail == "star":  # mid-ground pine: tiered boughs (+ a snow cap per tier)
            pine_lod(g, rnd, (x, y, z), 6.2 * s, [m, pick(), leaves[-1]], leaves[0], bark, snow=snow_lod, tiers=v.get("tiers", 5))
        else:  # far pine: three stacked cones; snow = a white cone over each tier,
            h = 5.0 * s  # lifted so a green band shows under every tier (no white diamonds)
            z0 = z - 0.15
            for zz, rr, hh in ((0.0, 1.15, 0.62), (0.3, 0.85, 0.5), (0.56, 0.55, 0.44)):
                g.spike((x, y, z0 + zz * h), rr * s, hh * h, m if zz != 0.3 else pick())
                if snowm:
                    g.spike((x, y, z0 + (zz + 0.12 * hh) * h), rr * s * 0.9, hh * h * 0.9, snowm)
    if v.get("extras"):  # meadow: boulders + bushes in the grass
        rk = rock_tones()
        for k in range(v["extras"]):
            x, y = rnd.uniform(-W * 0.42, W * 0.42), rnd.uniform(-D * 0.4, D * 0.4)
            z = hz(x, y)
            if rnd.random() < 0.4:
                sz = rnd.uniform(0.8, 1.6)
                st = Stone(rnd, (x, y, z + 0.1), (sz * 0.5, sz * 0.5, rnd.uniform(0.3, 0.5)))
                st.build(g, stone_tone(rnd, rk, z + 0.6), sub=3)
            else:
                tone = foliage_tone(g, rnd, lambda k_, c: leaves[min(len(leaves) - 1, k_ + 1)], z, z + 1.0, axis=(x, y))
                for j in range(3):
                    mass(
                        g,
                        rnd,
                        (x + rnd.uniform(-0.5, 0.5), y + rnd.uniform(-0.5, 0.5), z + 0.35),
                        rnd.uniform(0.38, 0.5),
                        (1, 1, 0.8),
                        tone,
                        sub=2,
                        amp=(0.1, 0.06, 0.0),
                        freq=(1.4, 3.5, 1.0),
                    )
    return g.obj("hill")


NATURE = {}
for i, (h, s) in enumerate([(4.5, False), (7.0, False), (10.0, False)]):
    NATURE[f"pine_{['small', 'mid', 'tall'][i]}"] = (pine, dict(h=h, seed=i, tags=["day", "forest", "countryside"], what=f"green pine tree {h} m"))
    NATURE[f"pine_snow_{['small', 'mid', 'tall'][i]}"] = (
        pine,
        dict(h=h, seed=i + 7, snow=True, green="#2a4f3c", tags=["snow", "winter", "dusk", "night"], what=f"snowy pine tree {h} m, snow on every tier"),
    )
NATURE.update(
    {
        "tree_oak_green": (broadleaf, dict(hues={"green": 1.0}, shape="round", tags=["day", "town", "countryside", "summer"], what="round green leafy tree")),
        "tree_oak_dark": (broadleaf, dict(hues={"dark": 1.0}, shape="tall", h=6.0, seed=9, tags=["day", "forest", "park"], what="big dark-green leafy tree")),
        "tree_autumn_orange": (
            broadleaf,
            dict(
                hues={"orange": 0.55, "yellow": 0.25, "red": 0.2},
                shape="spread",
                seed=11,
                litter=True,
                tags=["autumn", "golden", "countryside"],
                what="autumn tree, orange leaves",
            ),
        ),
        "tree_autumn_yellow": (
            broadleaf,
            dict(
                hues={"yellow": 0.6, "orange": 0.3, "olive": 0.1},
                shape="lumpy",
                seed=12,
                litter=True,
                tags=["autumn", "golden"],
                what="autumn tree, yellow leaves",
            ),
        ),
        "tree_autumn_red": (
            broadleaf,
            dict(
                hues={"red": 0.55, "orange": 0.3, "yellow": 0.15}, shape="vase", seed=13, litter=True, tags=["autumn", "dusk"], what="autumn tree, red leaves"
            ),
        ),
        "tree_birch": (
            broadleaf,
            dict(hues={"birch": 1.0}, kind="birch", shape="column", h=5.5, seed=14, tags=["day", "forest", "camp"], what="white birch tree"),
        ),
        "tree_bare_winter": (broadleaf, dict(kind="bare", seed=15, tags=["snow", "winter"], what="bare winter tree with snow clumps")),
        "bush_green": (bush, dict(tags=["day", "town", "park"], what="round green bush")),
        "bush_flowers": (bush, dict(flowers="#d83a50", seed=5, tags=["day", "garden", "golden"], what="bush with red flowers")),
        "bush_snow": (bush, dict(snow=True, seed=6, tags=["snow", "winter"], what="snow-covered bush")),
        "rock_grey": (rock, dict(moss=True, tags=["day", "countryside", "mountain"], what="grey boulder")),
        "rock_pile": (rock, dict(pile=True, seed=8, tags=["day", "beach", "quarry"], what="pile of three rocks")),
        "rock_snow": (rock, dict(snow=True, seed=9, tags=["snow", "winter"], what="boulder with a snow cap")),
        "mound_snow": (mound, dict(kind="snow", tags=["snow", "winter", "trench"], what="smooth snow mound (hide a soldier in it)")),
        "mound_dirt": (mound, dict(kind="dirt", seed=12, tags=["day", "dig", "tunnel"], what="heap of dug dirt")),
        "mound_sand": (mound, dict(kind="sand", seed=13, tags=["day", "desert", "beach"], what="sand heap")),
        "mountain_snowcap": (mountain, dict(kind="snowcap", tags=["day", "backdrop", "railway"], what="backdrop mountains with snowy peaks")),
        "mountain_green": (mountain, dict(kind="green", seed=8, tags=["day", "countryside", "backdrop"], what="green hills backdrop")),
        "mountain_winter": (mountain, dict(kind="winter", seed=9, tags=["snow", "backdrop", "dusk"], what="white winter mountains backdrop")),
        "hill_forest_green": (
            hill_forest,
            dict(
                leaves=["#1a3320", "#1f3c24", "#244628", "#2b502c", "#335a30", "#41663a"],
                n=1600,
                tree=0.62,
                ground="#26401f",
                ground2="#2c4a24",
                tags=["day", "backdrop", "railway", "countryside", "forest"],
                what="backdrop hill covered in round green trees (80 x 34 x 24 m)",
            ),
        ),
        "hill_forest_pine": (
            hill_forest,
            dict(
                leaves=["#18321f", "#1e3c26", "#24462c", "#2c5232", "#345a38"],
                trees="pine",
                seed=22,
                n=2600,
                tree=0.6,
                ground="#24391f",
                ground2="#2c4426",
                tags=["day", "backdrop", "forest", "mountain", "camp"],
                what="backdrop hill covered in pine forest",
            ),
        ),
        "hill_forest_autumn": (
            hill_forest,
            dict(
                leaves=["#6a3a16", "#8e5420", "#a86a24", "#8a3a1e", "#7a7428", "#2e4a26"],
                seed=23,
                n=1700,
                tree=0.62,
                ground="#4a4426",
                ground2="#56502c",
                tags=["autumn", "golden", "backdrop", "countryside"],
                what="backdrop hill of orange / yellow / red autumn trees",
            ),
        ),
        "hill_forest_snow": (
            hill_forest,
            dict(
                leaves=["#16302a", "#1c3a30", "#224436"],
                trees="pine",
                snow=True,
                seed=24,
                n=1700,
                tree=0.7,
                ground="#eef3f8",
                ground2="#dde6f0",
                tags=["snow", "winter", "backdrop", "dusk", "night"],
                what="snowy backdrop hill with snow-capped pines",
            ),
        ),
        "hill_meadow": (
            hill_forest,
            dict(
                leaves=["#1e3c1c", "#2c5226", "#3c6a2e", "#56843a"],
                seed=25,
                n=70,
                h=14.0,
                bumps=6,
                ground="#3a6226",
                ground2="#42692a",
                detail="meadow",
                masses=4,
                clumps=-0.1,
                extras=14,
                tags=["day", "backdrop", "countryside", "farm"],
                what="low green meadow hill with a few trees",
            ),
        ),
        "treeline_green": (
            hill_forest,
            dict(
                leaves=["#16301a", "#1f3c20", "#2c5028", "#3e6a34"],
                seed=26,
                n=200,
                w=40.0,
                d=8.0,
                h=1.0,
                bumps=3,
                min_z=-1,
                tree=0.85,
                detail="round",
                masses=3,
                ground="#2e4a24",
                tags=["day", "countryside", "railway", "park", "backdrop"],
                what="line of round green trees 40 m (mid-ground)",
            ),
        ),
        "treeline_pine": (
            hill_forest,
            dict(
                leaves=["#16301f", "#22462c", "#2e5836", "#3e6c40"],
                trees="pine",
                detail="star",
                seed=27,
                n=190,
                w=40.0,
                d=8.0,
                h=1.0,
                bumps=3,
                min_z=-1,
                ground="#2c4426",
                tags=["day", "forest", "camp", "border", "backdrop"],
                what="line of pines 40 m (mid-ground)",
            ),
        ),
        "treeline_snow": (
            hill_forest,
            dict(
                leaves=["#14302a", "#1a3a30", "#224436"],
                trees="pine",
                detail="star",
                snow=True,
                tiers=4,
                seed=28,
                n=140,
                w=40.0,
                d=8.0,
                h=1.0,
                bumps=3,
                min_z=-1,
                ground="#eef3f8",
                tags=["snow", "winter", "backdrop"],
                what="line of snowy pines 40 m (mid-ground)",
            ),
        ),
        "cloud_white": (cloud, dict(tones=("#fff1dc", "#fbf8f3", "#eef0f4", "#d6dde9", "#b6c2d6"), tags=["day", "sky"], what="puffy white cloud")),
        "cloud_pink": (
            cloud,
            dict(tones=("#ffe4d6", "#fbdfe2", "#f2d0d8", "#dcbccc", "#b8a2bc"), seed=7, tags=["sunset", "golden", "sky"], what="pink sunset cloud"),
        ),
        "cloud_storm": (
            cloud,
            dict(tones=("#9aa0ac", "#868c98", "#727884", "#5e6470", "#444852"), seed=8, tags=["storm", "rain", "sky"], what="dark storm cloud"),
        ),
        "grass_tuft": (grass, dict(tags=["day", "countryside", "field"], what="tuft of grass")),
        "grass_flowers": (grass, dict(flower="#f4f1e8", seed=9, tags=["day", "meadow", "spring"], what="grass tuft with white flowers")),
        "grass_dry": (grass, dict(dry=True, seed=10, n=34, tags=["autumn", "desert", "golden"], what="dry yellow grass tuft")),
    }
)


FAMILIES = {"nature": NATURE}
WORDS = {
    "hill": ["hill", "hills", "forest", "woods", "pahadi"],
    "treeline": ["trees", "forest", "woods", "jungle"],
    "pine": ["pine", "tree", "forest", "fir", "jungle"],
    "tree": ["tree", "trees", "ped", "forest"],
    "bush": ["bush", "shrub", "jhaadi"],
    "rock": ["rock", "stone", "boulder", "pathar"],
    "mound": ["mound", "heap", "pile", "snow", "dirt"],
    "mountain": ["mountain", "mountains", "hills", "pahad"],
    "cloud": ["cloud", "clouds", "badal", "sky"],
    "grass": ["grass", "ghaas", "field"],
    "house": ["house", "home", "building", "ghar"],
    "town": ["town hall", "hall", "clock tower", "city hall"],
    "supermarket": ["supermarket", "store", "shop"],
    "shop": ["shop", "store", "market", "bar", "dukaan"],
    "cabin": ["cabin", "hut", "lodge"],
    "barracks": ["barracks", "hut", "camp", "prison camp"],
    "watchtower": ["tower", "watchtower", "guard tower"],
    "hangar": ["hangar", "shed", "airfield"],
    "sentry": ["sentry box", "guard post", "checkpoint"],
    "lamp": ["lamp", "street light", "lamppost"],
    "telegraph": ["pole", "telegraph", "wires"],
    "traffic": ["traffic light", "signal"],
    "bench": ["bench"],
    "border": ["barrier", "border", "checkpoint", "boom"],
    "flag": ["flag", "jhanda"],
    "fence": ["fence", "wire", "barbed wire"],
    "rail": ["track", "tracks", "railway", "rail", "signal"],
    "station": ["station", "depot", "railway station", "platform"],
    "mailbox": ["mailbox", "letter box", "post"],
    "hydrant": ["hydrant"],
    "bunting": ["flags", "bunting", "decorations"],
}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    if "--scratch" in a:  # dry run: GLBs + catalog go to a scratch dir (the kit's library is untouched)
        d = Path(a[a.index("--scratch") + 1])
        lib.OUT, lib.CAT = d / "models", d / "catalog"
    fams = list(FAMILIES)
    for fam in fams:
        recs = []
        for vid, (build, v) in FAMILIES[fam].items():
            if only and vid not in only:
                continue
            lib.reset()
            v["_vid"] = vid
            o = build(v)
            fit(o, vid)
            words = WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            print("OK", lib.LOG[-1], flush=True)
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
