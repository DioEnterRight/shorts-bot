"""AIR family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_air.py -- [--only ids] [--preview DIR]

Reel pass (2026-12): WW1 biplanes / triplane (slab-sided box fuselage with a real cockpit, one-colour cowl drum with a dark
open mouth and a recessed rotary engine, matte slab wings with square-ish tips and faint flush rib tapes, streamlined struts,
one thin wire per rigging diagonal (the triplane: thick I-struts only), varnished walnut prop with a bolted hub, disc-hub
wheels, twin guns, big livery rudder, painted roundels / crosses that follow the surfaces), a gear-down B-29 style bomber,
a two-tone rescue helicopter, the Vostok ball (quilted bands; scorched = charred) and a chunky toy rocket.
Generator option spin=True (no catalog id): props / rotors become translucent spin discs for flying shots.
Matte parts use roughness >= 0.6 (the kit adds a clear coat below that).
Frame: X = front, Y = left side (the kit camera sees the -Y side), Z = up; lib.export puts the floor origin.
"""

import contextlib
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh
import bpy
import lib
from mathutils import Matrix, Vector

M = lib.mat
V = Vector
TAU = 2 * math.pi
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
D2R = math.pi / 180


# ---------------- small maths ----------------
def sgn(v):
    return 1.0 if v >= 0 else -1.0


def lerp(a, b, t):
    return a + (b - a) * t


def frange(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def mix(h1, h2, t):
    a = [int(h1.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)]
    c = [int(h2.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(a, c))


def pchip(xs, ys, x):
    """monotone cubic through (xs, ys) (no overshoot: fuselage tables stay fair)"""
    n = len(xs)
    if x <= xs[0]:
        return ys[0]
    if x >= xs[-1]:
        return ys[-1]
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [d[0]] + [0.0] * (n - 2) + [d[-1]]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    k = max(i for i in range(n - 1) if xs[i] <= x)
    t = (x - xs[k]) / h[k]
    return (2 * t**3 - 3 * t**2 + 1) * ys[k] + (t**3 - 2 * t**2 + t) * h[k] * m[k] + (-2 * t**3 + 3 * t**2) * ys[k + 1] + (t**3 - t**2) * h[k] * m[k + 1]


class Curve:
    """table rows (x, a, b, ...) -> callable x -> [a, b, ...] (pchip per column)"""

    def __init__(self, rows):
        rows = sorted(rows)
        self.xs = [r[0] for r in rows]
        self.cols = [[r[k] for r in rows] for k in range(1, len(rows[0]))]

    def __call__(self, x):
        return [pchip(self.xs, c, x) for c in self.cols]


def frame(d):
    d = V(d).normalized()
    a = Z if abs(d.z) < 0.9 else X
    e1 = a.cross(d).normalized()
    return e1, d.cross(e1), d


def dirv(az, el):
    az, el = az * D2R, el * D2R
    return V((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))


def angles(n, extra=()):
    a = {round(TAU * i / n, 6) for i in range(n)}
    a |= {round(e % TAU, 6) for e in extra}
    return sorted(a)


def in_arc(t, a0, a1):
    return ((t - a0) % TAU) <= ((a1 - a0) % TAU)


# ---------------- builder ----------------
class B(lib.Bm):
    """lib.Bm + lofts / lathes / tubes / struts / conformal decals. Winding: closed parts are fixed per part; obj() keeps
    it (no global recalc) and marks edges sharper than 50 deg (glTF splits the normals there)."""

    def face(self, vs, m, smooth=True):
        f = self.bm.faces.new(vs)
        f.material_index = self._mi(m)
        f.smooth = smooth
        return f

    def loft(self, rings, m, mat=None, cap=True, capm=None, wrap=False, smooth=True):
        """rings of equal length (or length 1 = pole); mat(j, i) = material of the face between rings j/j+1, points i/i+1"""
        Vs = [[self.bm.verts.new(tuple(p)) for p in ring] for ring in rings]
        F = []
        L = len(Vs)
        for j in range(L if wrap else L - 1):
            a, b = Vs[j], Vs[(j + 1) % L]
            n = max(len(a), len(b))
            for i in range(n):
                i2 = (i + 1) % n
                if len(a) == 1:
                    q = (a[0], b[i2], b[i])
                elif len(b) == 1:
                    q = (a[i], a[i2], b[0])
                else:
                    q = (a[i], a[i2], b[i2], b[i])
                F.append(self.face(q, mat(j, i) if mat else m, smooth))
        if cap and not wrap:
            for ring in (Vs[0], Vs[-1]):
                if len(ring) > 2:
                    F.append(self.face(ring, capm or m, smooth))
        bmesh.ops.recalc_face_normals(self.bm, faces=F)
        return F

    def lathe(self, prof, c, d, m, seg=32, mat=None, capm=None, ring=False, phase=0.0):
        """revolve prof [(r, z)] round axis d through c (z measured along d from c); ring=True closes the profile (torus-like)"""
        e1, e2, dd = frame(d)
        c = V(c)
        rings = []
        for r, z in prof:
            if r < 1e-5:
                rings.append([c + dd * z])
            else:
                rings.append([c + dd * z + (e1 * math.cos(TAU * i / seg + phase) + e2 * math.sin(TAU * i / seg + phase)) * r for i in range(seg)])
        return self.loft(rings, m, mat=mat, capm=capm, wrap=ring)

    def tube(self, pts, r, m, seg=6, loop=False, up=None, cap=True):
        P = [V(p) for p in pts]
        n = len(P)
        T = []
        for k in range(n):
            a, c = (P[k - 1], P[(k + 1) % n]) if loop else (P[max(k - 1, 0)], P[min(k + 1, n - 1)])
            T.append((c - a).normalized())
        N = []
        for k in range(n):
            base = V(up) if up is not None else (N[-1] if N else (Z if abs(T[0].z) < 0.9 else X))
            nk = base - T[k] * base.dot(T[k])
            if nk.length < 1e-6:
                alt = X if abs(T[k].x) < 0.9 else Y
                nk = alt - T[k] * alt.dot(T[k])
            N.append(nk.normalized())
        rings = []
        for k in range(n):
            bn = T[k].cross(N[k])
            rings.append([P[k] + (N[k] * math.cos(TAU * i / seg) + bn * math.sin(TAU * i / seg)) * r for i in range(seg)])
        return self.loft(rings, m, wrap=loop, cap=cap)

    def strut(self, p1, p2, a, bb, m, seg=10, fwd=X):
        """streamlined strut (ellipse a along the flight direction, bb across)"""
        p1, p2 = V(p1), V(p2)
        d = (p2 - p1).normalized()
        c = V(fwd) - d * d.dot(V(fwd))
        c = c.normalized() if c.length > 1e-6 else frame(d)[0]
        e = d.cross(c)
        ring = lambda p: [p + c * a * math.cos(TAU * i / seg) + e * bb * math.sin(TAU * i / seg) for i in range(seg)]
        return self.loft([ring(p1), ring(p2)], m)

    def bolt(self, p, n, r, m, flat=0.55):
        self.uvs(tuple(p), r, m, seg=6, rings=3, scale=(1, 1, flat), rot=tuple(V(n).to_track_quat("Z", "Y").to_euler()))

    def plate(self, p, n, size, m):
        """flat box lying on a surface (local Z = normal n)"""
        self.cube(tuple(p), size, m, rot=tuple(V(n).to_track_quat("Z", "Y").to_euler()))

    # ---- conformal decals: F(u, v, off) -> point on the surface pushed out by off ----
    def _orient(self, faces, hint):
        for f in faces:
            f.normal_update()
            h = V(hint(f.calc_center_median())) if callable(hint) else V(hint)
            if f.normal.dot(h) < 0:
                f.normal_flip()

    def decal(self, F, polys, m, off, hint, nu=4, nv=4):
        """convex (u, v) quads / triangles painted on the surface"""
        faces = []
        for poly in polys:
            if len(poly) == 3:
                A, Bq, C = [V((p[0], p[1], 0)) for p in poly]
                n = max(nu, nv)
                G = [[self.bm.verts.new(F(*(A + (Bq - A) * (j / n) + (C - A) * (i / n)).xy, off)) for j in range(n - i + 1)] for i in range(n + 1)]
                for i in range(n):
                    for j in range(n - i):
                        faces.append(self.face((G[i][j], G[i][j + 1], G[i + 1][j]), m))
                        if j < n - i - 1:
                            faces.append(self.face((G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]), m))
                continue
            A, Bq, C, D = [V((p[0], p[1], 0)) for p in poly]
            G = [[None] * (nv + 1) for _ in range(nu + 1)]
            for i in range(nu + 1):
                for j in range(nv + 1):
                    s, t = i / nu, j / nv
                    q = A * (1 - s) * (1 - t) + Bq * s * (1 - t) + C * s * t + D * (1 - s) * t
                    G[i][j] = self.bm.verts.new(F(q.x, q.y, off))
            for i in range(nu):
                for j in range(nv):
                    faces.append(self.face((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]), m))
        self._orient(faces, hint)
        return faces

    def disc(self, F, cu, cv, r0, r1, m, off, hint, seg=40, nr=2):
        """annulus (r0 > 0) or disc (r0 = 0) painted on the surface"""
        rings = []
        for k in range(nr + 1):
            r = r0 + (r1 - r0) * k / nr
            if r < 1e-6:
                rings.append([self.bm.verts.new(F(cu, cv, off))])
            else:
                rings.append([self.bm.verts.new(F(cu + r * math.cos(TAU * i / seg), cv + r * math.sin(TAU * i / seg), off)) for i in range(seg)])
        faces = []
        for a, bb in zip(rings, rings[1:]):
            for i in range(seg):
                i2 = (i + 1) % seg
                q = (a[0], bb[i], bb[i2]) if len(a) == 1 else (a[i], a[i2], bb[i2], bb[i])
                faces.append(self.face(q, m))
        self._orient(faces, hint)
        return faces

    def ring_on(self, F, cu, cv, ru, rv, off, r, m, seg=8, n=40):
        """raised frame / seam tube following an ellipse (ru, rv) drawn on the surface"""
        return self.tube([F(cu + ru * math.cos(TAU * k / n), cv + rv * math.sin(TAU * k / n), off) for k in range(n)], r, m, seg=seg, loop=True)

    def path_on(self, F, uv, off, r, m, seg=6, loop=False, step=0.06):
        pts = []
        n = len(uv)
        for k in range(n if loop else n - 1):
            (u0, v0), (u1, v1) = uv[k], uv[(k + 1) % n]
            m_ = max(1, int(math.hypot(u1 - u0, v1 - v0) / step))
            pts += [(u0 + (u1 - u0) * i / m_, v0 + (v1 - v0) * i / m_) for i in range(m_)]
        if not loop:
            pts.append(uv[-1])
        return self.tube([F(u, v, off) for u, v in pts], r, m, seg=seg, loop=loop)

    def obj(self, name, sharp=50):
        lim = math.radians(sharp)
        for e in self.bm.edges:
            if len(e.link_faces) == 2:
                try:
                    if e.calc_face_angle() > lim:
                        e.smooth = False
                except ValueError:
                    pass
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        return o


def autosharp(o, sharp=50):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    lim = math.radians(sharp)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                e.smooth = e.calc_face_angle() <= lim
            except ValueError:
                pass
    bm.to_mesh(o.data)
    bm.free()


def cut(o, cutter):
    """boolean difference (exact); the cutter's material lines the hole (cockpit tub, open hatch)"""
    md = o.modifiers.new("cut", "BOOLEAN")
    md.operation = "DIFFERENCE"
    md.object = cutter
    for k, val in (("solver", "EXACT"), ("material_mode", "TRANSFER")):
        with contextlib.suppress(Exception):  # attribute or enum value missing in this Blender version
            setattr(md, k, val)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    autosharp(o)
    return o


def text_on(s, F, cu, cv, size, m, off, hint, ext=0.006, flip=False):
    """3D text laid on a surface (u along the line, v up); flip = written for the +Y side (reads from outside)"""
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude = s, size, ext
    t.data.align_x, t.data.align_y = "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    for vx in t.data.vertices:
        u, v, w = vx.co
        vx.co = F(cu - u if flip else cu + u, cv + v, off + ext + w)
    bm = bmesh.new()
    bm.from_mesh(t.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(t.data)
    bm.free()
    t.data.materials.clear()
    t.data.materials.append(m)
    return t


# ---------------- analytic shapes ----------------
class Body:
    """fuselage / boom / nacelle: fn(x) -> (top, bot, hw, shoulder, n_top, n_bot). Sections are superellipses: n_top above
    the shoulder line (rounded decking), n_bot below (boxy sides); yo shifts sideways (nacelles)."""

    def __init__(self, fn, yo=0.0):
        self.fn, self.yo = fn, yo

    def sec(self, x):
        top, bot, hw, sh, nt, nb = self.fn(x)
        zs = bot + sh * (top - bot)
        return zs, max(top - zs, 1e-4), max(zs - bot, 1e-4), max(hw, 1e-4), nt, nb

    def pt(self, x, th, off=0.0):
        zs, ht, hb, hw, nt, nb = self.sec(x)
        c, s = math.cos(th), math.sin(th)
        n, h = (nt, ht) if s >= 0 else (nb, hb)
        y = hw * sgn(c) * abs(c) ** (2 / n)
        z = zs + h * sgn(s) * abs(s) ** (2 / n)
        if off:
            gy = sgn(c) * abs(c) ** (2 * (n - 1) / n) / hw
            gz = sgn(s) * abs(s) ** (2 * (n - 1) / n) / h
            L = math.hypot(gy, gz) or 1.0
            y, z = y + off * gy / L, z + off * gz / L
        return V((x, self.yo + y, z))

    def side(self, x, z, s=1, off=0.0):
        """point on the +Y (s=1) or -Y (s=-1) side at height z, pushed out by off"""
        zs, ht, hb, hw, nt, nb = self.sec(x)
        n, h, d = (nt, ht, z - zs) if z >= zs else (nb, hb, zs - z)
        f = min(1.0, max(0.0, d / h))
        y = hw * max(0.0, 1 - f**n) ** (1 / n)
        gy, gz = (y / hw) ** (n - 1) / hw, f ** (n - 1) / h * sgn(z - zs)
        L = math.hypot(gy, gz) or 1.0
        return V((x, self.yo + s * (y + off * gy / L), z + off * gz / L))

    def top(self, x, y=0.0):
        zs, ht, _hb, hw, nt, _nb = self.sec(x)
        return zs + ht * max(0.0, 1 - min(1.0, abs(y - self.yo) / hw) ** nt) ** (1 / nt)

    def bot(self, x, y=0.0):
        zs, _ht, hb, hw, _nt, nb = self.sec(x)
        return zs - hb * max(0.0, 1 - min(1.0, abs(y - self.yo) / hw) ** nb) ** (1 / nb)

    def loft(self, b, xs, ths, m=None, mat=None, off=None, capm=None):
        rings = []
        for x in xs:
            if self.fn(x)[2] < 0.004:
                zs = self.sec(x)[0]
                rings.append([V((x, self.yo, zs))])
            else:
                rings.append([self.pt(x, th, off(x, th) if off else 0.0) for th in ths])
        return b.loft(rings, m, mat=mat, capm=capm)


def naca(u, t, cam, p=0.4):
    yt = 5 * t * (0.2969 * math.sqrt(max(u, 0.0)) - 0.126 * u - 0.3516 * u * u + 0.2843 * u**3 - 0.1036 * u**4)
    if cam == 0:
        yc = 0.0
    elif u < p:
        yc = cam / p**2 * (2 * p * u - u * u)
    else:
        yc = cam / (1 - p) ** 2 * ((1 - 2 * p) + 2 * p * u - u * u)
    return yc + yt, yc - yt


U_WING = [1.0, 0.88, 0.775, 0.745, 0.64, 0.52, 0.41, 0.31, 0.22, 0.14, 0.08, 0.035, 0.0]


class Wing:
    """lofted aerofoil: stations s along the span (Y), chord along -X from le(s), chord line at zc(s) (Z).
    vert=True: span along Z, thickness along Y (fins). tf maps local points (rotor blades, rocket fins)."""

    def __init__(self, ss, le, ch, zc, t=0.1, cam=0.04, us=None, vert=False, gap=0.003, tf=None):
        self.ss, self.le, self.ch, self.zc, self.cam, self.vert, self.gap, self.tf = ss, le, ch, zc, cam, vert, gap, tf
        self.t = t if callable(t) else (lambda s, t=t: t)
        us = sorted(set(us or U_WING), reverse=True)
        self.ring_u = [(u, 1) for u in us] + [(u, -1) for u in reversed(us[:-1])]

    def at(self, x, s, side=1, off=0.0, grow=0.0):
        le, c = self.le(s), self.ch(s)
        u = min(1.0, max(0.0, (le - x) / c))
        return self._p(s, u, side, off + grow, x)

    def _p(self, s, u, side, grow=0.0, x=None):
        le, c, zc = self.le(s), self.ch(s), self.zc(s)
        up, lo = naca(u, self.t(s), self.cam)
        h = (up if side > 0 else lo) * c + side * (self.gap * u + grow)
        if x is None:
            x = le - u * c + (grow if u == 0 else 0) - (grow if u == 1 else 0)
        p = V((x, zc + h, s)) if self.vert else V((x, s, zc + h))
        return self.tf(p) if self.tf else p

    def sec(self, s, grow=0.0):
        return [self._p(s, u, side, grow) for u, side in self.ring_u]

    def build(self, b, matfn, ss=None):
        ss = ss or self.ss
        n = len(self.ring_u)

        def mat(j, i):
            (u0, s0), (u1, s1) = self.ring_u[i], self.ring_u[(i + 1) % n]
            side = s0 if s0 == s1 else 1
            return matfn((ss[j] + ss[j + 1]) / 2, (u0 + u1) / 2, side)

        return b.loft([self.sec(s) for s in ss], None, mat=mat, capm=matfn(ss[-1], 0.5, 1))

    def ribs(self, b, ss, m, w=0.026, grow=0.006):
        for s in ss:
            b.loft([self.sec(s - w / 2, grow), self.sec(s + w / 2, grow)], m)


def axis_for(axis, pivot, pt, want):
    """the hinge axis signed so that a small POSITIVE turn moves pt along 'want' (right-hand rule)"""
    a = V(axis).normalized()
    return tuple(a if a.cross(V(pt) - V(pivot)).dot(V(want)) >= 0 else -a)


def hinge_pt(w, s, u):
    """point on the camber line of wing w at station s, chord fraction u (0 = leading edge, 1 = trailing edge)"""
    return (w._p(s, u, 1) + w._p(s, u, -1)) / 2


def chord_part(w, uc, rear):
    """the same wing over part of its chord: rear=False = leading edge back to uc (ends in a spar face), rear=True = uc
    to the trailing edge (a control surface, its nose face at uc)"""
    n = Wing.__new__(Wing)
    n.__dict__.update(w.__dict__)
    us = {u for u, _ in w.ring_u}
    keep = sorted({u for u in us if (u >= uc if rear else u <= uc)} | {uc}, reverse=True)
    n.ring_u = [(u, 1) for u in keep] + [(u, -1) for u in (reversed(keep) if rear else reversed(keep[:-1]))]
    return n


def wing_flaps(b, w, matfn, bays, uc, want, lo=-25, hi=25, group=None, gap=0.012):
    """build wing w with control surfaces (blender/PARTS.md): inside each bay (name, s0, s1) the chord stops at uc and the
    rest is its own turn part 'name', hinged on the camber line at uc; a positive value moves its trailing edge along
    'want' (ailerons / elevators: down = (0, 0, -1); rudders: to the left = (0, 1, 0)). Elsewhere the full chord."""
    edges = {round(x, 4) for _, a, c in bays for x in (a, c)}
    ss = sorted({round(x, 4) for x in w.ss} | edges)
    pieces, cur = [], [ss[0]]
    for x in ss[1:]:
        cur.append(x)
        if x in edges:
            pieces.append(cur)
            cur = [x]
    if len(cur) > 1:
        pieces.append(cur)
    front, rear = chord_part(w, uc, False), chord_part(w, uc, True)
    for pc in pieces:
        m = (pc[0] + pc[-1]) / 2
        bay = next((bb for bb in bays if min(bb[1], bb[2]) < m < max(bb[1], bb[2])), None)
        if bay is None:
            w.build(b, matfn, ss=pc)
            continue
        front.build(b, matfn, ss=pc)
        a0, a1 = pc[0] + gap, pc[-1] - gap
        fs = [a0] + [x for x in pc if a0 + 0.004 < x < a1 - 0.004] + [a1]
        p0, p1 = hinge_pt(w, a0, uc), hinge_pt(w, a1, uc)
        piv = (p0 + p1) / 2
        te = hinge_pt(w, (a0 + a1) / 2, 1.0)
        with lib.part(bay[0], kind="turn", pivot=tuple(piv), axis=axis_for(p1 - p0, piv, te, want), lo=lo, hi=hi, group=group):
            rear.build(b, matfn, ss=fs)


def planform(half, le0, c0, tip, rake=0.3, cut=None, sc=0.0, sp=1.0):
    """straight wing with rounded tips (elliptic over the last 'tip'), optional centre cut-out and scalloped trailing edge"""

    def k(y):
        s = abs(y) - (half - tip)
        return 1.0 if s <= 0 else math.sqrt(max(0.0, 1 - (s / tip) ** 2))

    def le(y):
        return le0 - (1 - k(y)) * c0 * rake

    def ch(y):
        c = c0 * k(y)
        if cut:
            w, dep = cut
            c -= dep * math.sqrt(max(0.0, 1 - (y / w) ** 2))
        if sc and abs(y) < half - tip:
            c -= sc * math.sin(math.pi * (((y + half - tip) / sp) % 1.0)) ** 2
        return max(c, 0.012)

    return le, ch


def planform_sq(half, le0, c0, r, cut=None):
    """toy slab wing: straight, square-ish tips (corner radius r front and back), optional centre cut-out"""

    def off(y):
        d = abs(y) - (half - r)
        return 0.0 if d <= 0 else r - math.sqrt(max(0.0, r * r - d * d))

    def le(y):
        return le0 - off(y)

    def ch(y):
        c = c0 - 2 * off(y)
        if cut:
            w, dep = cut
            c -= dep * math.sqrt(max(0.0, 1 - (y / w) ** 2))
        return max(c, 0.012)

    return le, ch


def alpha_mat(color, alpha, rough=0.5):
    """translucent material (spin / blur discs; generator option only - the kit can't toggle parts of a merged GLB)"""
    m = bpy.data.materials.new(f"disc_{color.lstrip('#')}")
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = lib.hexrgb(color)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Alpha"].default_value = alpha
    for k, val in (("blend_method", "BLEND"), ("surface_render_method", "BLENDED")):
        with contextlib.suppress(Exception):  # attribute or enum value missing in this Blender version
            setattr(m, k, val)
    return m


def spin_disc(b, c, d, R, m, r0=0.12, seg=48):
    """thin lens-shaped disc standing in for a spinning prop / rotor"""
    b.lathe([(0, -0.006), (r0, -0.01), (R, -0.003), (R, 0.003), (r0, 0.01), (0, 0.006)], c, d, m, seg=seg)


def wing_stations(half, tip, dx, extra=()):
    inner = half - tip
    n = max(2, int(round(inner / dx)))
    ribs = [inner * k / n for k in range(-n, n + 1)]
    ss = {round(r, 4) for r in ribs} | {round(inner * (k + 0.5) / n, 4) for k in range(-n, n)}
    for k in range(1, 8):
        a = tip * math.sin(math.pi / 2 * k / 7)
        ss |= {round(inner + a, 4), round(-inner - a, 4)}
    ss |= {round(e, 4) for e in extra}
    return sorted(ss), ribs, inner / n


def plate_x(b, xs, zb, zt, th, matfn):
    """thin vertical plate sliced along X (rudders): rounded edges, outline zb(x)..zt(x)"""
    rings = []
    for x in xs:
        lo, hi = zb(x), zt(x)
        if hi - lo < 3 * th:
            mid = (hi + lo) / 2
            lo, hi = mid - 1.5 * th, mid + 1.5 * th
        rings.append([V((x, th, lo + th)), V((x, th, hi - th)), V((x, 0, hi)), V((x, -th, hi - th)), V((x, -th, lo + th)), V((x, 0, lo))])
    return b.loft(rings, None, mat=lambda j, i: matfn((xs[j] + xs[j + 1]) / 2))


def propeller(b, c, d, R, nb, blade, tip, phase=0.0, chord=0.19, root=0.1, beta=(0.95, 0.32), thick=(0.075, 0.018), tipf=0.86, streak=None):
    """lofted twisted blades (flat back, rounded tip, painted / sheathed tip band)"""
    e1, e2, dd = frame(d)
    c = V(c)
    fs = [0, 0.06, 0.15, 0.27, 0.4, 0.53, 0.65, 0.75, 0.83, 0.89, 0.93, 0.965, 0.988, 1.0]
    for k in range(nb):
        a = phase + TAU * k / nb
        er = e1 * math.cos(a) + e2 * math.sin(a)
        et = dd.cross(er)
        rings = []
        for f in fs:
            r = root + (R - root) * f
            cc = chord * (0.55 + 0.45 * min(1.0, f / 0.45))
            if f > 0.8:
                cc *= math.sqrt(max(0.0, 1 - ((f - 0.8) / 0.2) ** 2))
            cc = max(cc, 0.012)
            tt = lerp(thick[0], thick[1], f) * min(1.0, cc / chord + 0.2)
            be = lerp(beta[0], beta[1], f)
            cdir, tdir = et * math.cos(be) - dd * math.sin(be), et * math.sin(be) + dd * math.cos(be)
            pts = []
            for i in range(12):
                q = TAU * i / 12
                pts.append(c + er * r + cdir * (math.cos(q) * cc / 2) + tdir * (math.sin(q) * tt / 2 * (1.0 if math.sin(q) > 0 else 0.4)))
            rings.append(pts)
        b.loft(rings, blade, mat=lambda j, i: tip if fs[j] >= tipf else (streak if streak and i in (3, 9) and fs[j] > 0.1 else blade))


def roundel(b, F, cu, cv, r, cols, off, hint):
    """concentric rings, outer -> inner"""
    n = len(cols)
    for k, col in enumerate(cols):
        b.disc(F, cu, cv, r * (n - k - 1) / n, r * (n - k) / n, col, off, hint, seg=40, nr=1 if k < n - 1 else 2)


def iron_cross(b, F, cu, cv, S, white, black, off, hint):
    """cross patee on a white square (Fokker)"""
    b.decal(F, [((cu - S, cv - S), (cu + S, cv - S), (cu + S, cv + S), (cu - S, cv + S))], white, off, hint, 5, 5)
    w0, w1, L = 0.17 * S, 0.42 * S, 0.88 * S
    polys = [((cu - w0, cv - w0), (cu + w0, cv - w0), (cu + w0, cv + w0), (cu - w0, cv + w0))]
    for ax, ay in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        px, py = -ay, ax  # perpendicular
        p = lambda r, w: (cu + ax * r + px * w, cv + ay * r + py * w)
        polys.append((p(w0, -w0), p(L, -w1), p(L, w1), p(w0, w0)))
    b.decal(F, polys, black, off + 0.01, hint, 3, 3)


def star_polys(cu, cv, R, rot):
    ri = R * 0.382
    o = [(cu + R * math.cos(rot + TAU * k / 5), cv + R * math.sin(rot + TAU * k / 5)) for k in range(5)]
    n = [(cu + ri * math.cos(rot + TAU * k / 5 + TAU / 10), cv + ri * math.sin(rot + TAU * k / 5 + TAU / 10)) for k in range(5)]
    return [(n[k - 1], o[k], n[k]) for k in range(5)] + [((cu, cv), n[k], n[(k + 1) % 5]) for k in range(5)]


def us_star(b, F, cu, cv, R, blue, white, red, off, hint, up=(0.0, 1.0)):
    """US star-and-bar (1947+): blue disc + bar band, white star + bars, red bar stripe; up = direction of the star point"""
    ux, uy = up
    rx, ry = uy, -ux

    def q(a0, a1, c0, c1):
        pt = lambda a, c: (cu + rx * a + ux * c, cv + ry * a + uy * c)
        return (pt(a0, c0), pt(a1, c0), pt(a1, c1), pt(a0, c1))

    b.disc(F, cu, cv, 0, R, blue, off, hint, seg=40, nr=2)
    for s in (-1, 1):
        b.decal(F, [q(s * 0.7 * R, s * 2.05 * R, -0.34 * R, 0.34 * R)], blue, off, hint, 6, 2)
        b.decal(F, [q(s * 0.75 * R, s * 1.95 * R, -0.25 * R, 0.25 * R)], white, off + 0.009, hint, 6, 2)
        b.decal(F, [q(s * 0.98 * R, s * 1.88 * R, -0.085 * R, 0.085 * R)], red, off + 0.018, hint, 6, 1)
    b.decal(F, star_polys(cu, cv, R * 0.97, math.atan2(uy, ux)), white, off + 0.009, hint, 3, 3)


def wheel(b, P, c, r, tyre, rimm, hubm, spokem, cover=None, ns=16):
    """aero wheel, axle along Y: fat tyre, rim, hub and wire spokes or a fabric cover"""
    c = V(c)
    P.append(lib.torus(r - 0.06, 0.06, tuple(c), tyre, rot=(math.pi / 2, 0, 0), seg=44, mseg=12))
    b.lathe([(r - 0.135, -0.035), (r - 0.105, -0.04), (r - 0.105, 0.04), (r - 0.135, 0.035)], c, Y, rimm, seg=44, ring=True)
    b.lathe([(0, -0.105), (0.035, -0.105), (0.045, -0.08), (0.06, -0.065), (0.06, 0.065), (0.045, 0.08), (0.035, 0.105), (0, 0.105)], c, Y, hubm, seg=16)
    if cover:
        b.lathe([(0, -0.08), (0.08, -0.074), (r - 0.115, -0.032), (r - 0.115, 0.032), (0.08, 0.074), (0, 0.08)], c, Y, cover, seg=40)
        for s in (-1, 1):
            b.disc(lambda u, v, o, s=s: c + Y * s * (0.074 + o) + X * u + Z * v, 0, 0, 0.075, 0.1, hubm, 0.004, Y * s, seg=24, nr=1)
    else:
        e1, e2, _ = frame(Y)
        for k in range(ns):
            a = TAU * k / ns
            side = 1 if k % 2 else -1
            p0 = c + Y * (0.06 * side) + (e1 * math.cos(a) + e2 * math.sin(a)) * 0.052
            p1 = c + (e1 * math.cos(a + 0.15) + e2 * math.sin(a + 0.15)) * (r - 0.125)
            b.tube([p0, p1], 0.0065, spokem, seg=4, cap=False)


# =====================================================================================================================
# WW1 biplanes / triplane
# =====================================================================================================================
FUS = Curve(
    [
        (-2.28, 1.86, 1.62, 0.075, 0.5, 3.0, 5.0),
        (-2.18, 1.87, 1.58, 0.1, 0.52, 3.0, 5.0),
        (-1.8, 1.91, 1.42, 0.19, 0.56, 3.0, 5.5),
        (-1.2, 1.95, 1.24, 0.3, 0.6, 3.0, 6.0),
        (-0.5, 2.0, 1.08, 0.38, 0.62, 3.0, 6.0),
        (0.2, 2.03, 1.0, 0.41, 0.62, 3.0, 6.0),
        (0.9, 2.03, 0.96, 0.43, 0.6, 2.8, 4.5),
        (1.35, 2.0, 0.95, 0.47, 0.55, 2.4, 2.6),
        (1.56, 1.97, 0.95, 0.51, 0.5, 2.0, 2.0),
    ]
)


def biplane(v):
    """WW1 toy biplane / triplane: slab-sided box fuselage, flat matte slab wings with square-ish tips and faint tapes, one
    colour cowl drum with a dark open mouth, varnished walnut prop, disc-hub wheels, single thin rigging wires, big rudder"""
    tri = v.get("wings", 2) == 3
    b, bf = B(), B()
    P = []
    paint = M(v["body"], 0.64)
    wing_m = M(v["wing"], 0.66)
    tape_m = M(mix(v["wing"], "#ffffff", 0.07), 0.7)
    under_m = M(v.get("under", v["wing"]), 0.68)
    tape_u = M(mix(v.get("under", v["wing"]), "#ffffff", 0.07), 0.7)
    cowl_m = M(v["cowl"], 0.44, 0.75) if v.get("cowl_metal", True) else M(v["cowl"], 0.6)
    panel_m = M(v["panel"], 0.46, 0.72) if v.get("panel") else paint
    strut_m = M(v.get("strut", "#6e4a2c"), 0.62)
    steel, dark, gunm = M("#a7adb4", 0.3, 0.9), M("#2a2c30", 0.5, 0.4), M("#2e3136", 0.36, 0.75)
    eng = M("#55595f", 0.42, 0.7)
    walnut, laminate = M("#331d10", 0.5), M("#5e3a22", 0.52)
    wood, brass, rubber = M("#8c5a32", 0.42), M("#c9a04a", 0.28, 0.85), M("#1c1c1f", 0.86)
    leather, hole, glass = M("#5b3521", 0.7), M("#111214", 0.92), M("#2a3b4c", 0.06, 0.3)
    seam = M(mix(v["wing"], "#000000", 0.32), 0.7)
    cord = M("#b49a6c", 0.86)
    wire = M("#454a51", 0.4, 0.6)
    white_d, black_d = M("#f1efe8", 0.62), M("#141416", 0.62)
    NZ = 1.46
    fus = Body(FUS)

    # ---------- fuselage: slab-sided box, rounded decking, stringers behind the cockpit, real cockpit ----------
    xs = sorted(set([round(x, 4) for x in frange(-2.28, 1.56, 44)] + [0.95]))
    ths = angles(56)
    nth = len(ths)

    def fmat(j, i):
        xm = (xs[j] + xs[j + 1]) / 2
        tm = (ths[i] + (ths[(i + 1) % nth] + (TAU if i == nth - 1 else 0))) / 2
        if xm > 0.95:
            return panel_m
        if math.sin(tm) < -0.75 and v.get("under_body"):
            return under_m
        return paint

    def foff(x, th):
        if x < -0.9 and math.sin(th) > 0.7:
            return 0.006 * (0.5 + 0.5 * math.cos(10 * (th - math.pi / 2))) * min(1.0, (-0.9 - x) / 0.25)
        return 0.0

    fus.loft(bf, xs, ths, mat=fmat, off=foff, capm=paint)
    fo = bf.obj("fuselage")
    cx, ca, cb = -0.45, 0.33, 0.235
    dz = fus.top(cx, 0)
    bc = B()
    ell = lambda z: [V((cx + ca * math.cos(TAU * i / 32), cb * math.sin(TAU * i / 32), z)) for i in range(32)]
    bc.loft([ell(dz - 0.42), ell(dz + 0.4)], hole)
    P.append(cut(fo, bc.obj("cutter")))
    b.tube(
        [
            V(
                (
                    cx + (ca + 0.025) * math.cos(TAU * k / 44),
                    (cb + 0.025) * math.sin(TAU * k / 44),
                    fus.top(cx + (ca + 0.025) * math.cos(TAU * k / 44), (cb + 0.025) * math.sin(TAU * k / 44)) + 0.022,
                )
            )
            for k in range(44)
        ],
        0.048,
        leather,
        seg=10,
        loop=True,
        up=Z,
    )
    P.append(lib.box((0.22, 0.36, 0.34), (cx - 0.17, 0, dz - 0.27), M("#8a6a3a", 0.8), 0.04))  # wicker seat
    b.tube([V((cx + 0.14, 0, dz - 0.42)), V((cx + 0.1, 0, dz - 0.06))], 0.014, dark, seg=6)  # stick
    b.uvs((cx + 0.1, 0, dz - 0.05), 0.03, dark, seg=8, rings=5)
    # nose: screw row at the panel line, louvres, foot step, filler cap
    for s in (-1, 1):
        for z in frange(1.08, 1.9, 9):
            p = fus.side(0.95, z, s)
            b.bolt(p, fus.side(0.95, z, s, 0.01) - p, 0.014, steel if v.get("panel") else M(mix(v["body"], "#000000", 0.35), 0.5))
        for k in range(4):
            x = 1.08 + k * 0.1
            p = fus.side(x, 1.22, s, 0.004)
            b.plate(p, fus.side(x, 1.22, s, 0.01) - p, (0.07, 0.02, 0.016), hole)
        p = fus.side(-0.9, 1.34, s, 0.002)  # kick-in foot step: dark recess + a short dark grab bar over it
        b.plate(p, fus.side(-0.9, 1.34, s, 0.01) - p, (0.15, 0.08, 0.012), hole)
        b.tube(
            [fus.side(-0.97, 1.4, s, -0.005), fus.side(-0.96, 1.4, s, 0.022), fus.side(-0.84, 1.4, s, 0.022), fus.side(-0.83, 1.4, s, -0.005)],
            0.009,
            gunm,
            seg=6,
        )
    b.lathe([(0, 0), (0.05, 0), (0.05, 0.02), (0.035, 0.035), (0, 0.04)], (-1.05, 0, fus.top(-1.05) - 0.01), Z, brass, seg=16)

    # ---------- cowl: one drum, deep dark open mouth, rotary engine recessed inside (a hint of cylinder heads) ----------
    cprof = [
        (0.5, 1.47),
        (0.53, 1.55),
        (0.553, 1.67),
        (0.556, 1.8),
        (0.538, 1.93),
        (0.5, 2.01),
        (0.452, 2.055),
        (0.412, 2.07),
        (0.386, 2.062),
        (0.372, 2.03),
        (0.364, 1.95),
        (0.355, 1.82),
        (0.3, 1.74),
        (0, 1.72),
    ]
    b.lathe(cprof, (0, 0, NZ), X, cowl_m, seg=48, mat=lambda j, i: hole if j >= 9 else cowl_m)
    e1, e2, _ = frame(X)
    bm_ = brass if v.get("cowl_metal", True) else M(mix(v["cowl"], "#000000", 0.35), 0.5)
    for k in range(18):
        a = TAU * k / 18
        n = e1 * math.cos(a) + e2 * math.sin(a)
        b.bolt(V((1.6, 0, NZ)) + n * 0.54, n, 0.013, bm_)
    EX = 1.84
    b.lathe([(0, EX - 0.1), (0.15, EX - 0.1), (0.16, EX - 0.03), (0.14, EX + 0.05), (0.09, EX + 0.1), (0, EX + 0.11)], (0, 0, NZ), X, eng, seg=28)
    for k in range(9):
        a = TAU * k / 9 + 0.2
        dr = V((0, math.cos(a), math.sin(a)))
        prof = [(0, 0.1), (0.045, 0.1)]
        z = 0.13
        for _ in range(5):
            prof += [(0.045, z), (0.06, z + 0.004), (0.06, z + 0.014), (0.045, z + 0.018)]
            z += 0.024
        prof += [(0.05, 0.28), (0.045, 0.3), (0.025, 0.31), (0, 0.312)]
        b.lathe(prof, V((EX, 0, NZ)), dr, eng, seg=8)
    b.lathe([(0, -0.02), (0.045, -0.02), (0.045, 0.3), (0, 0.3)], V((EX + 0.08, 0, NZ)), X, steel, seg=12)  # shaft to the hub

    # ---------- varnished walnut prop on a bolted hub (or a faint spin disc) ----------
    PX = 2.16
    with lib.part("prop", kind="spin", pivot=(PX, 0, NZ), axis=(1, 0, 0)) if not v.get("spin") else contextlib.nullcontext():
        b.lathe([(0, -0.1), (0.1, -0.1), (0.125, -0.06), (0.125, 0.06), (0.1, 0.09), (0, 0.095)], (PX, 0, NZ), X, walnut, seg=28)
        b.lathe([(0, 0.08), (0.09, 0.08), (0.09, 0.115), (0.07, 0.125), (0, 0.13)], (PX, 0, NZ), X, steel, seg=28)
        for k in range(6):
            a = TAU * k / 6
            b.bolt(V((PX + 0.125, 0, NZ)) + (e1 * math.cos(a) + e2 * math.sin(a)) * 0.062, X, 0.014, brass)
        b.lathe([(0, 0.125), (0.035, 0.125), (0.03, 0.15), (0, 0.16)], (PX, 0, NZ), X, brass, seg=16)
        if v.get("spin"):
            spin_disc(b, (PX, 0, NZ), X, 1.12, alpha_mat("#5a3a24", 0.2))
        else:
            propeller(b, (PX, 0, NZ), X, 1.12, 2, walnut, brass, phase=math.pi / 2 + 0.3, chord=0.21, tipf=0.9, streak=laminate)

    # ---------- wings: matte slabs, square-ish tips, one clean rounded leading edge, faint flush rib tapes ----------
    RT = 0.14
    if tri:
        specs = [
            dict(half=2.85, le0=0.95, c0=1.04, zc=lambda y: 1.0, t=0.16, ail=False),
            dict(half=3.1, le0=1.05, c0=1.04, zc=lambda y: 2.06, t=0.16, ail=False),
            dict(half=3.6, le0=1.15, c0=1.04, zc=lambda y: 2.6, t=0.16, ail=True),
        ]
    else:
        specs = [
            dict(half=3.65, le0=0.98, c0=1.2, zc=lambda y: 1.0 + abs(y) * 0.0524, t=0.135, ail=True),
            dict(half=4.0, le0=1.22, c0=1.3, zc=lambda y: 2.42, t=0.135, ail=True, cut=(0.45, 0.34)),
        ]
    W = []
    TW = 0.013
    for sp in specs:
        half, ail = sp["half"], sp["ail"]
        extra = [round(0.05 * k * s, 3) for k in range(1, 10) for s in (-1, 1)] if sp.get("cut") else [0.0]
        ss0, ribs, _rsp = wing_stations(half, RT, 0.3, extra)
        tapes = [r for r in ribs if abs(r) < half - 0.25 and (not sp.get("cut") or abs(r) > 0.5)]
        ss = sorted(set(ss0) | {round(r + d, 4) for r in tapes for d in (-TW, TW)})
        le, ch = planform_sq(half, sp["le0"], sp["c0"], RT, cut=sp.get("cut"))
        w = Wing(ss, le, ch, sp["zc"], t=sp["t"], cam=0.03, gap=0.012)

        def wm(s, u, side, half=half, ail=ail, tapes=tapes):
            if ail and 0.745 < u < 0.775 and half * 0.45 < abs(s) < half - 0.3:
                return seam
            if 0.02 < u < 0.97 and any(abs(s - r) < TW for r in tapes):
                return tape_m if side > 0 else tape_u
            return wing_m if side > 0 else under_m

        if ail:  # ailerons: turn parts 'aileron_<l|r><wing>' from the seam (u 0.76) back, positive = trailing edge down
            k = len(W) + 1
            bays = [(f"aileron_l{k}", half * 0.45, half - 0.3), (f"aileron_r{k}", -(half - 0.3), -half * 0.45)]
            wing_flaps(b, w, wm, bays, 0.76, (0, 0, -1), group="aileron")
        else:
            w.build(b, wm)
        W.append(w)
    low, up = W[0], W[-1]
    wx = lambda w, y, u: w.le(y) - u * w.ch(y)

    # ---------- struts + rigging (one thin wire per diagonal; the triplane has none, only I-struts) ----------
    wr = 0.0085

    def fitting(p, n=1):
        b.cube(tuple(p), (0.14 if tri else 0.1, 0.075, 0.018), steel)

    if tri:
        mid = W[1]
        for s in (-1, 1):
            for y in (s * 2.3, s * 1.3):
                pl, pu = low.at(wx(low, y, 0.42), y, 1), up.at(wx(up, y, 0.42), y, -1)
                b.strut(pl - Z * 0.03, pu + Z * 0.03, 0.11, 0.045, strut_m)
                for p in (pl, pu, mid.at(wx(mid, y, 0.42), y, 1), mid.at(wx(mid, y, 0.42), y, -1)):
                    fitting(p)
            # cabane: N of thick struts from the fuselage sides to the upper wing
            f0, r0 = V((0.92, s * 0.36, fus.top(0.92, 0.36) - 0.04)), V((0.22, s * 0.38, fus.top(0.22, 0.38) - 0.04))
            f1, r1 = up.at(0.86, s * 0.6, -1) + Z * 0.02, up.at(0.28, s * 0.6, -1) + Z * 0.02
            for p, q in ((f0, f1), (r0, r1), (r0, f1)):
                b.strut(p, q, 0.05, 0.035, strut_m)
            for q in (f1, r1):
                fitting(q)
    else:
        yS = 2.45
        for s in (-1, 1):
            y = s * yS
            fl, rl = low.at(wx(low, y, 0.18), y, 1), low.at(wx(low, y, 0.76), y, 1)
            fu, ru = up.at(wx(up, y, 0.18), y, -1), up.at(wx(up, y, 0.76), y, -1)
            for p, q in ((fl, fu), (rl, ru)):
                b.strut(p - Z * 0.03, q + Z * 0.03, 0.055, 0.024, strut_m)
                fitting(p)
                fitting(q)
            ry = s * 0.47
            wires = [
                (low.at(wx(low, ry, 0.2), ry, 1), fu),
                (low.at(wx(low, ry, 0.72), ry, 1), ru),  # flying wires
                (up.at(wx(up, ry, 0.18), ry, -1), fl),
                (up.at(wx(up, ry, 0.7), ry, -1), rl),
            ]  # landing wires
            for p, q in wires:
                b.tube([p, q], wr, wire, seg=5, cap=False)
                dd = (q - p).normalized()
                tb = p + (q - p) * 0.12
                b.tube([tb - dd * 0.035, tb + dd * 0.035], 0.014, brass, seg=6)
            for xf, xu in ((1.08, 1.02), (0.38, 0.3)):  # cabane
                b.strut(V((xf, s * 0.3, fus.top(xf, 0.3) - 0.03)), up.at(xu, s * 0.42, -1) + Z * 0.02, 0.04, 0.02, strut_m)
            b.tube([up.at(wx(up, s * 3.2, 0.8), s * 3.2, -1), low.at(wx(low, s * 3.0, 0.8), s * 3.0, 1)], 0.014, strut_m, seg=6)  # aileron link

    # ---------- undercarriage ----------
    ax, az, wrad = 0.92, 0.4, 0.4
    for s in (-1, 1):
        for xf in (1.3, 0.48):
            b.strut(V((xf, s * 0.33, fus.bot(xf, 0.33) + 0.05)), V((ax + (0.03 if xf > 1 else -0.03), s * 0.62, az + 0.02)), 0.045, 0.02, strut_m)
        for k in range(5):  # shock-cord turns binding the axle to the V apex
            b.lathe([(0.03, -0.012), (0.044, -0.012), (0.05, 0.0), (0.044, 0.012), (0.03, 0.012)], (ax, s * (0.56 + 0.026 * k), az), Y, cord, seg=14, ring=True)
        b.cube((ax, s * 0.62, az + 0.06), (0.16, 0.05, 0.05), steel)
    b.tube([V((ax, -0.93, az)), V((ax, 0.93, az))], 0.022, steel, seg=10)
    if tri:  # Fokker axle wing
        aw = Wing(frange(-0.72, 0.72, 6), lambda y: ax + 0.17, lambda y: 0.42, lambda y: az, t=0.16, cam=0.03, us=[1, 0.8, 0.6, 0.4, 0.25, 0.12, 0.05, 0])
        aw.build(b, lambda s, u, side: paint if side > 0 else under_m)
    else:
        b.strut(V((ax, -0.62, az + 0.03)), V((ax, 0.62, az + 0.03)), 0.05, 0.02, strut_m)
    hubc = M(v.get("wheel_cover", "#e6dcc2"), 0.6)
    for s in (-1, 1):  # wheels: spin parts (group wheel) rolling forward for a positive drive
        with lib.part(f"wheel_{'l' if s > 0 else 'r'}", kind="spin", pivot=(ax, s * 0.8, wrad), axis=(0, 1, 0), radius=wrad, group="wheel"):
            wheel(b, P, (ax, s * 0.8, wrad), wrad, rubber, dark, steel, steel, cover=hubc)

    # ---------- tail: tailplane in the wing colours, small fin, big livery rudder on a squared tail post ----------
    TZ = 1.74
    tl, tc = planform_sq(1.28, -1.6, 0.74, 0.3, cut=(0.14, 0.12))
    tss0, _, _ = wing_stations(1.28, 0.3, 0.26, [round(0.035 * k * s, 3) for k in range(1, 5) for s in (-1, 1)])
    tail = Wing(tss0, tl, tc, lambda y: TZ, t=0.11, cam=0.0, gap=0.006, us=[1, 0.85, 0.7, 0.63, 0.6, 0.5, 0.38, 0.26, 0.15, 0.07, 0.03, 0])
    # elevators: turn parts 'elevator_<l|r>' behind the seam (u 0.63), positive = trailing edge down
    wing_flaps(
        b,
        tail,
        lambda s, u, side: seam if 0.6 < u < 0.63 and abs(s) > 0.16 else wing_m,
        [("elevator_l", 0.16, 0.98), ("elevator_r", -0.98, -0.16)],
        0.63,
        (0, 0, -1),
        group="elevator",
    )
    hx, a = -2.25, 0.36
    if not tri:
        fss = [1.8, 1.9, 2.0, 2.1, 2.2, 2.28, 2.34, 2.38, 2.405]
        fle = lambda z: -1.88 - (z - 1.8) / 0.6 * 0.3
        fin = Wing(
            fss,
            fle,
            lambda z: max((fle(z) - hx - 0.01) * (1.0 if z < 2.3 else max(0.08, math.sqrt(max(0.0, 1 - ((z - 2.3) / 0.11) ** 2)))), 0.012),
            lambda z: 0.0,
            t=0.12,
            cam=0.0,
            vert=True,
            us=[1, 0.7, 0.45, 0.25, 0.1, 0.03, 0],
        )
        fin.build(b, lambda s, u, side: paint)
    ztop = 2.6 if not tri else 2.56
    rt = lambda x: min(1.0, max(0.0, (hx - x) / a))
    zt = lambda x: 1.62 + (ztop - 1.62) * max(0.0, 1 - rt(x) ** 2.4) ** (1 / 2.4)
    zb = lambda x: 1.6 + 0.05 * rt(x) ** 2
    rx = [hx + 0.02] + [hx - a * math.sin(math.pi / 2 * k / 14) for k in range(15)]
    stripes = v.get("rudder")
    rud_m = [M(c, 0.62) for c in stripes] if stripes else [white_d] * 3
    # rudder: turn part about the hinge post, positive = trailing edge to the left (+Y); its horns ride with it
    with lib.part("rudder", kind="turn", pivot=(hx + 0.012, 0, (1.58 + ztop) / 2), axis=(0, 0, -1), lo=-30, hi=30):
        plate_x(b, rx, zb, zt, 0.026, lambda x: rud_m[min(2, int(rt(x) * 3))])
        for s in (-1, 1):
            b.cube((hx - 0.06, s * 0.1, 1.68), (0.1, 0.012, 0.12), steel)
    b.tube([V((hx + 0.012, 0, 1.58)), V((hx + 0.012, 0, ztop + 0.03))], 0.018, steel, seg=6)  # hinge post
    for k in range(3):
        b.cube((hx + 0.012, 0, 1.75 + k * 0.32), (0.05, 0.06, 0.03), steel)  # hinges
    for s in (-1, 1):
        horn = V((hx - 0.06, s * 0.1, 1.68))
        b.tube([horn + Z * 0.05, fus.side(-1.45, 1.55, s, 0.004)], 0.008, wire, seg=5, cap=False)
        eh = V((-2.12, s * 0.5, TZ - 0.05))
        b.cube(tuple(eh), (0.08, 0.012, 0.12), steel)
        b.tube([eh - Z * 0.05, fus.side(-1.5, 1.4, s, 0.004)], 0.008, wire, seg=5, cap=False)
        if not tri:
            b.tube([tail.at(-1.95, s * 0.75, 1), V((-2.12, 0, 2.3))], 0.008, wire, seg=5, cap=False)  # bracing
    p0 = V((-1.95, 0, fus.bot(-1.95) + 0.03))
    p1 = V((-2.18, 0, p0.z - 0.32))
    b.strut(p0, p1, 0.045, 0.025, wood)
    b.tube([p1 + V((0.07, 0, 0.012)), p1 + V((-0.09, 0, -0.02))], 0.018, steel, seg=6)
    b.tube([V((-1.75, 0, fus.bot(-1.75) + 0.02)), p0.lerp(p1, 0.5)], 0.013, cord, seg=6)

    # ---------- guns, sight, windscreen ----------
    gz = 2.25 if tri else 2.09
    gx0, gx1 = (0.42, 1.22) if tri else (0.62, 1.38)
    for s in (-1, 1):
        y = s * 0.13
        b.lathe(
            [
                (0, gx0),
                (0.05, gx0),
                (0.053, gx0 + 0.02),
                (0.053, gx1 - 0.06),
                (0.043, gx1 - 0.04),
                (0.043, gx1),
                (0.032, gx1 + 0.025),
                (0.022, gx1 + 0.06),
                (0, gx1 + 0.06),
            ],
            (0, y, gz),
            X,
            gunm,
            seg=16,
        )
        for k in range(8):
            x = gx0 + 0.09 + k * (gx1 - gx0 - 0.22) / 7
            for th in (0.0, 0.85):
                n = V((0, s * math.sin(th), math.cos(th)))
                b.cube(tuple(V((x, y, gz)) + n * 0.052), (0.045, 0.014, 0.012), hole, rot=(-s * th, 0, 0))
        P.append(lib.box((0.4 if not tri else 0.34, 0.1, 0.13), (gx0 - 0.19, y, gz + 0.01), gunm, 0.015))
        b.tube([V((gx0 - 0.12, y + s * 0.05, gz + 0.03)), V((gx0 - 0.12, y + s * 0.11, gz + 0.03))], 0.012, steel, seg=6)
        b.cube((gx0 - 0.2, y + s * 0.07, gz - 0.035), (0.13, 0.03, 0.09), brass)
        if tri:
            for x in (gx0 - 0.25, gx0 + 0.3):
                b.tube([V((x, y, 2.05)), V((x, y, gz - 0.03))], 0.014, steel, seg=6)
    if not tri:
        P.append(lib.sphere(1, (gx0 - 0.15, 0, fus.top(gx0 - 0.15) - 0.02), panel_m, 24, 12, scale=(0.5, 0.27, 0.11)))  # hump
    b.tube([V((gx1 - 0.3, 0, gz + 0.05)), V((gx1 - 0.3, 0, gz + 0.13))], 0.008, steel, seg=4)
    P.append(lib.torus(0.06, 0.007, (gx1 - 0.3, 0, gz + 0.19), steel, rot=(0, math.pi / 2, 0), seg=24, mseg=6))
    wsx = -0.06 if not tri else -0.02
    wz = fus.top(wsx) + 0.08
    P.append(lib.box((0.012, 0.3, 0.14), (wsx, 0, wz), glass, 0.0, rot=(0, -0.45, 0)))
    b.tube(
        [V((wsx + 0.03, -0.155, wz - 0.07)), V((wsx - 0.03, -0.155, wz + 0.065)), V((wsx - 0.03, 0.155, wz + 0.065)), V((wsx + 0.03, 0.155, wz - 0.07))],
        0.012,
        steel,
        seg=6,
    )

    # ---------- markings (painted on the surfaces) ----------
    WT = lambda w: lambda u, s, o: w.at(u, s, 1, o)
    WB = lambda w: lambda u, s, o: w.at(u, s, -1, o)
    FS = lambda s: lambda u, z, o: fus.side(u, z, s, o)
    if tri:
        for s in (-1, 1):
            yy = s * 2.55
            iron_cross(b, WT(up), wx(up, yy, 0.5), yy, 0.38, white_d, black_d, 0.009, Z)
            yy = s * 2.0
            iron_cross(b, WB(low), wx(low, yy, 0.5), yy, 0.34, white_d, black_d, 0.009, -Z)
            iron_cross(b, FS(s), -1.32, 1.6, 0.2, white_d, black_d, 0.004, Y * s)
            iron_cross(b, lambda u, z, o, s=s: V((u, s * (0.026 + o), z)), hx - 0.16, 2.05, 0.12, white_d, black_d, 0.003, Y * s)
    else:
        cols = [M(c, 0.62) for c in v["rings"]]
        for s in (-1, 1):
            yy = s * 3.0
            roundel(b, WT(up), wx(up, yy, 0.47), yy, 0.46, cols, 0.009, Z)
            yy = s * 2.55
            roundel(b, WB(low), wx(low, yy, 0.47), yy, 0.43, cols, 0.009, -Z)
            roundel(b, FS(s), -1.3, 1.56, 0.22, cols, 0.006, Y * s)
            if v.get("letter"):
                ch, col = v["letter"]
                P.append(text_on(ch, FS(s), -0.88, 1.54, 0.34, M(col, 0.62), 0.004, Y * s, ext=0.004, flip=s > 0))
    return lib.join(P + [b.obj("plane_parts")], "plane")


# =====================================================================================================================
# bomber (B-29 style, gear down: twin-wheel nose leg, twin-wheel mains under the inboard nacelles, open doors)
# =====================================================================================================================
def bomber(v):
    b = B()
    P = []
    metal = M(v["body"], 0.3, 0.85)
    metal2 = M(mix(v["body"], "#000000", 0.1), 0.38, 0.8)
    seam = M(mix(v["body"], "#000000", 0.4), 0.45, 0.7)
    boot = M("#1d1e21", 0.8)
    glass = M("#2c3e52", 0.06, 0.4)
    frame_m = M(mix(v["body"], "#ffffff", 0.15), 0.26, 0.85)
    dark, gunm, steel = M("#202226", 0.5, 0.4), M("#2e3136", 0.36, 0.75), M("#8d939a", 0.32, 0.9)
    blade, yellow = M("#5a5f66", 0.42, 0.5), M("#f2c230", 0.4)
    tyre, chrome = M("#1c1c1f", 0.86), M("#c9ced4", 0.22, 0.95)
    blue, white, red, black = M("#1c2a5a", 0.4), M("#f2f2ee", 0.4), M("#b3262b", 0.4), M("#141416", 0.42)
    exh = M("#8a6a52", 0.4, 0.8)
    lred, lgreen = M("#b8352c", 0.35, emit="#ff2a20", strength=1.0), M("#2f8a4c", 0.35, emit="#1fb850", strength=0.8)

    def ff(x):
        R, zc = 0.75, 2.2
        if x > 5.45:
            r = R * math.sqrt(max(0.0, 1 - ((x - 5.45) / 1.0) ** 2))
        elif x < -2.6:
            t = min(1.0, (-2.6 - x) / 3.15)
            r = R * (1 - 0.6 * t**1.25)
            zc = 2.95 - 0.1 * t * t - r
            if x < -5.75:
                r *= math.sqrt(max(0.0, 1 - ((x + 5.75) / 0.27) ** 2))
        else:
            r = R
        return (zc + r, zc - r, r, 0.5, 2.0, 2.0)

    fus = Body(ff)
    seams_x = [4.6, 3.2, 1.95, -0.9, -2.6, -4.1]
    seam_th = [33.75 * D2R, 146.25 * D2R, 213.75 * D2R, 326.25 * D2R]
    xs = {round(x, 4) for x in frange(-2.6, 5.45, 24)}
    xs |= {round(5.45 + 1.0 * math.sin(math.pi / 2 * k / 12), 4) for k in range(13)}
    xs |= {round(x, 4) for x in frange(-5.75, -2.6, 14)} | {round(-5.75 - 0.27 * math.sin(math.pi / 2 * k / 8), 4) for k in range(9)}
    xs |= {5.3, 5.62, 5.95, 6.2, -5.55} | {round(x + d, 4) for x in seams_x for d in (-0.012, 0.012)}
    xs = sorted(xs)
    ths = angles(56, [t + d for t in seam_th for d in (-0.012, 0.012)] + [a * D2R for a in (22.5, 157.5, 225, 235, 305, 315)])
    nth = len(ths)

    def glazed(x, t):
        if x > 5.95:
            return not in_arc(t, 235 * D2R, 305 * D2R)
        if x > 5.3:
            return in_arc(t, 22.5 * D2R, 157.5 * D2R)
        if x < -5.55:
            return not in_arc(t, 225 * D2R, 315 * D2R)
        return False

    def fmat(j, i):
        x0, x1 = xs[j], xs[j + 1]
        t0, t1 = ths[i], ths[(i + 1) % nth] + (TAU if i == nth - 1 else 0)
        tm = ((t0 + t1) / 2) % TAU
        if glazed((x0 + x1) / 2, tm):
            return glass
        if x1 - x0 < 0.03 or t1 - t0 < 0.03:
            return seam
        return metal

    fus.loft(b, xs, ths, mat=fmat)
    FR = 0.014

    def fr_ring(x, a0, a1):
        b.tube([fus.pt(x, (a0 + (a1 - a0) * k / 24) * D2R, 0.005) for k in range(25)], FR, frame_m, seg=6)

    def fr_mer(th, x0, x1):
        b.tube([fus.pt(x0 + (x1 - x0) * k / 14, th * D2R, 0.005) for k in range(15)], FR, frame_m, seg=6)

    fr_ring(5.3, 22.5, 157.5)
    fr_ring(5.62, 22.5, 157.5)
    fr_ring(5.95, -55, 235)
    fr_ring(6.2, -55, 235)
    for th in (22.5, 45, 67.5, 90, 112.5, 135, 157.5):
        fr_mer(th, 5.3, 6.36)
    for th in (-55, 0, 180, 235):
        fr_mer(th, 5.95, 6.36)
    fr_ring(-5.55, -45, 225)
    for th in (-45, 0, 45, 90, 135, 180, 225):
        fr_mer(th, -5.55, -5.93)
    # rivet rows along the forward seams
    for xsr in (4.6, 3.2, 1.95):
        for d in (-0.04, 0.04):
            for k in range(12):
                for base in (100, -80):
                    t = (base + 160 * (k + 0.5) / 12) * D2R
                    p = fus.pt(xsr + d, t, 0.002)
                    b.bolt(p, fus.pt(xsr + d, t, 0.01) - p, 0.011, metal2)

    # ---------- wings: de-icing boots, flap + aileron seams, nav lights ----------
    half = 9.0
    NAC = (2.7, 5.2)
    wle0 = lambda y: 1.9 - 1.3 * min(abs(y), half) / half
    wc0 = lambda y: 2.7 - 1.6 * min(abs(y), half) / half
    kk = lambda y: 1.0 if abs(y) <= half - 0.5 else math.sqrt(max(0.0, 1 - ((abs(y) - half + 0.5) / 0.5) ** 2))
    wle = lambda y: wle0(y) - (1 - kk(y)) * wc0(y) * 0.35
    wch = lambda y: max(wc0(y) * kk(y), 0.015)
    wzc = lambda y: 2.32 + abs(y) * 0.075
    ys = set()
    for s in (-1, 1):
        ys |= {round(s * x, 4) for x in frange(0, 8.5, 34)}
        ys |= {round(s * (8.5 + 0.5 * math.sin(math.pi / 2 * k / 7)), 4) for k in range(1, 8)}
    wing = Wing(
        sorted(ys),
        wle,
        wch,
        wzc,
        t=lambda y: 0.15 - 0.06 * min(abs(y), half) / half,
        cam=0.02,
        us=[1, 0.92, 0.84, 0.76, 0.745, 0.73, 0.64, 0.54, 0.44, 0.34, 0.25, 0.17, 0.1, 0.085, 0.05, 0.02, 0],
    )

    def wmat(s, u, side):
        a = abs(s)
        if u < 0.088 and a > 0.9 and min(abs(a - n) for n in NAC) > 0.5:
            return boot
        if 0.73 < u < 0.745 and (0.9 < a < 5.9 or 6.3 < a < 8.4):
            return seam
        if u > 0.745 and 6.3 < a < 8.4:
            return metal2
        return metal

    # ailerons (outboard, u > 0.745): turn parts 'aileron_<l|r>', positive = trailing edge down
    wing_flaps(b, wing, wmat, [("aileron_l", 6.3, 8.4), ("aileron_r", -8.4, -6.3)], 0.745, (0, 0, -1), group="aileron")
    for s, lm in ((1, lred), (-1, lgreen)):
        b.uvs(tuple(wing.at(wle(s * 8.95) - 0.05, s * 8.95, 1, 0.0) - Z * 0.02), 0.045, lm, seg=10, rings=6)

    # ---------- nacelles, cowls, engines, props ----------
    for ki, yn in enumerate((-5.2, -2.7, 2.7, 5.2)):
        zw, lw, tw = wzc(yn), wle(yn), wle(yn) - wch(yn)
        xf = lw + 1.05
        zn = zw - 0.12

        def nf(x, xf=xf, tw=tw, zn=zn, zw=zw):
            t = 0.0 if x > xf - 0.9 else min(1.0, (xf - 0.9 - x) / (xf - 0.9 - (tw - 0.35)))
            r = 0.44 * max(0.0, 1 - t**1.7) ** 0.6
            z = lerp(zn, zw + 0.02, t)
            return (z + r, z - r, r, 0.5, 2.0, 2.0)

        nac = Body(nf, yo=yn)
        nxs = sorted(set([round(x, 4) for x in frange(tw - 0.35, xf - 0.9, 14)] + [round(x, 4) for x in frange(xf - 0.9, xf, 5)]))
        nac.loft(b, nxs, angles(32), m=metal, capm=dark)
        c = V((0, yn, zn))
        b.lathe([(0.33, xf - 0.06), (0.44, xf - 0.08), (0.458, xf), (0.44, xf + 0.06), (0.35, xf + 0.065)], c, X, frame_m, seg=40, ring=True)
        e1, e2, _ = frame(X)
        for k in range(12):
            a = TAU * k / 12
            n = e1 * math.cos(a) + e2 * math.sin(a)
            b.uvs(tuple(V((xf + 0.01, yn, zn)) + n * 0.28), 0.07, steel, seg=6, rings=3, scale=(1, 1, 0.7), rot=tuple(X.to_track_quat("Z", "Y").to_euler()))
        # spinner + prop: spin part 'prop_<1..4>' (right outer to left outer), group prop
        with (
            lib.part(f"prop_{ki + 1}", kind="spin", pivot=(xf + 0.16, yn, zn), axis=(1, 0, 0), group="prop") if not v.get("spin") else contextlib.nullcontext()
        ):
            b.lathe([(0.17, xf + 0.02), (0.168, xf + 0.15), (0.125, xf + 0.3), (0.055, xf + 0.38), (0, xf + 0.4)], c, X, metal, seg=28)
            if v.get("spin"):
                spin_disc(b, (xf + 0.16, yn, zn), X, 1.28, alpha_mat("#5a5f66", 0.2), r0=0.18)
            else:
                propeller(
                    b, (xf + 0.16, yn, zn), X, 1.28, 4, blade, yellow, phase=math.pi / 4, chord=0.27, root=0.14, beta=(1.0, 0.45), thick=(0.08, 0.022), tipf=0.9
                )
        for k in range(16):
            a = TAU * k / 16
            n = e1 * math.cos(a) + e2 * math.sin(a)
            b.cube(tuple(V((xf - 0.85, yn, zn)) + n * 0.445), (0.2, 0.16, 0.014), metal2, rot=(a - math.pi / 2, 0, 0))  # cowl flaps
        sy = sgn(yn)
        b.tube([V((xf - 0.7, yn + sy * 0.32, zn - 0.28)), V((xf - 1.7, yn + sy * 0.34, zn - 0.3))], 0.05, exh, seg=10)
        b.lathe([(0, -0.06), (0.12, -0.06), (0.13, 0.0), (0.12, 0.06), (0, 0.06)], (xf - 1.75, yn + sy * 0.34, zn - 0.3), Y, steel, seg=20)  # turbo

    # ---------- tail: fin with fillet, rudder, stabiliser, letter ----------
    def fle0(z):
        return -1.75 - (z - 2.8) / 0.32 * 1.25 if z < 3.12 else -3.0 - (z - 3.12) / 1.25 * 1.62

    fte = lambda z: -5.95 + (z - 2.8) * 0.13
    fk = lambda z: 1.0 if z <= 4.12 else math.sqrt(max(0.0, 1 - ((z - 4.12) / 0.28) ** 2))
    fle = lambda z: fle0(z) - (1 - fk(z)) * (fle0(z) - fte(z)) * 0.4
    fch = lambda z: max((fle0(z) - fte(z)) * fk(z), 0.015)
    fzs = sorted(
        set([2.8, 2.9, 3.0, 3.12] + [round(x, 4) for x in frange(3.12, 4.12, 8)] + [round(4.12 + 0.28 * math.sin(math.pi / 2 * k / 7), 4) for k in range(8)])
    )
    fin = Wing(
        fzs,
        fle,
        fch,
        lambda z: 0.0,
        t=lambda z: min(0.11, 0.14 / fch(z)),
        cam=0.0,
        vert=True,
        tf=lambda p: V((p.x, p.y, 2.8 + (p.z - 2.8) * 0.875)),
        us=[1, 0.9, 0.8, 0.7, 0.675, 0.66, 0.55, 0.44, 0.33, 0.22, 0.12, 0.06, 0.05, 0.02, 0],
    )
    # rudder (u > 0.675 above z 2.95): turn part 'rudder', positive = trailing edge to the left (+Y)
    wing_flaps(
        b,
        fin,
        lambda s, u, side: boot if (u < 0.055 and s > 3.15) else seam if (0.66 < u < 0.675 and s > 2.95) else metal2 if u > 0.675 else metal,
        [("rudder", 2.95, 4.1)],
        0.675,
        (0, 1, 0),
        lo=-30,
        hi=30,
    )
    hss = sorted({round(s * 2.5 * (k / 10 if k < 8 else 0.8 + 0.2 * math.sin(math.pi / 2 * (k - 8) / 2)), 4) for k in range(11) for s in (-1, 1)})
    hk = lambda y: 1.0 if abs(y) <= 2.0 else math.sqrt(max(0.0, 1 - ((abs(y) - 2.0) / 0.5) ** 2))
    hle = lambda y: -4.25 - 0.5 * abs(y) / 2.5 - (1 - hk(y)) * 0.3
    hch = lambda y: max((1.3 - 0.45 * abs(y) / 2.5) * hk(y), 0.015)
    hst = Wing(hss, hle, hch, lambda y: 2.62, t=0.1, cam=0.0, us=[1, 0.85, 0.66, 0.64, 0.5, 0.35, 0.2, 0.1, 0.065, 0.05, 0.02, 0])
    # elevators (u > 0.66): turn parts 'elevator_<l|r>', positive = trailing edge down
    wing_flaps(
        b,
        hst,
        lambda s, u, side: boot if (u < 0.06 and abs(s) > 0.35) else seam if 0.64 < u < 0.66 else metal2 if u > 0.66 else metal,
        [("elevator_l", 0.45, 2.0), ("elevator_r", -2.0, -0.45)],
        0.66,
        (0, 0, -1),
        group="elevator",
    )
    for s in (-1, 1):
        F = lambda u, z, o, s=s: fin.at(u, z, s, o)
        b.disc(F, -4.95, 3.72, 0.33, 0.4, black, 0.003, Y * s, seg=40, nr=1)
        P.append(text_on("R", F, -4.95, 3.71, 0.46, black, 0.003, Y * s, ext=0.004, flip=s > 0))

    # ---------- turrets, blisters, antenna, pitots ----------
    for x, upw, fwd in ((3.55, True, 1), (-1.0, True, -1), (3.1, False, 1), (-2.2, False, -1)):
        d = Z if upw else -Z
        cc = fus.pt(x, math.pi / 2 if upw else 3 * math.pi / 2) - d * 0.05
        b.lathe([(0.3, 0), (0.31, 0.05), (0.28, 0.13), (0.19, 0.2), (0.08, 0.235), (0, 0.24)], cc, d, metal, seg=32)
        b.cube(tuple(cc + d * 0.16 + X * fwd * 0.12), (0.2, 0.2, 0.05), dark, rot=(0, 0, 0))
        for s in (-1, 1):
            p = cc + d * 0.13 + Y * s * 0.08 + X * fwd * 0.15
            b.tube([p, p + X * fwd * 0.7], 0.022, gunm, seg=8)
            b.tube([p + X * fwd * 0.68, p + X * fwd * 0.76], 0.03, gunm, seg=8)
    for s in (-1, 1):
        c0 = fus.side(-2.45, 2.35, s) - Y * s * 0.04
        b.lathe([(0.22, 0), (0.22, 0.05), (0.19, 0.13), (0.11, 0.19), (0, 0.21)], c0, Y * s, glass, seg=32)
        b.lathe([(0.21, 0.0), (0.25, 0.0), (0.25, 0.06), (0.21, 0.06)], c0, Y * s, frame_m, seg=32, ring=True)
        for x in (4.15, 3.85):
            p = fus.side(x, 2.42, s)
            b.lathe([(0.1, 0), (0.1, 0.012), (0, 0.014)], p - Y * s * 0.005, Y * s, glass, seg=20)
            b.lathe([(0.1, 0.0), (0.12, 0.0), (0.12, 0.02), (0.1, 0.02)], p - Y * s * 0.008, Y * s, frame_m, seg=20, ring=True)
        b.tube([fus.side(5.55, 2.0, s, -0.02), fus.side(5.55, 2.0, s, 0.06), fus.side(5.55, 2.0, s, 0.06) + X * 0.35], 0.012, steel, seg=6)
    ca = fus.pt(2.3, math.pi / 2) - Z * 0.04
    b.lathe([(0.17, 0), (0.17, 0.04), (0.14, 0.11), (0.08, 0.16), (0, 0.17)], ca, Z, glass, seg=28)
    b.lathe([(0.16, 0.0), (0.2, 0.0), (0.2, 0.05), (0.16, 0.05)], ca, Z, frame_m, seg=28, ring=True)
    b.tube([V((4.3, 0, 2.92)), V((4.3, 0, 3.14))], 0.016, steel, seg=6)
    b.tube([V((4.3, 0, 3.14)), fin.at(fle(4.0) - 0.02, 4.0, 1, -0.05)], 0.007, steel, seg=4)

    # ---------- belly: bomb-bay door outlines + centre split; crew door aft (-Y) ----------
    FB = lambda u, y, o: V((u, y, fus.bot(u, y) - o))
    for x0, x1 in ((1.95, 2.85), (-1.95, -0.95)):
        b.path_on(FB, [(x0, -0.42), (x1, -0.42), (x1, 0.42), (x0, 0.42)], 0.004, 0.011, seam, seg=5, loop=True, step=0.08)
        b.path_on(FB, [(x0, 0.0), (x1, 0.0)], 0.004, 0.009, seam, seg=5, step=0.1)
    FSm = lambda u, z, o: fus.side(u, z, -1, o)
    b.path_on(FSm, [(-4.32, 2.0), (-3.98, 2.0), (-3.98, 2.48), (-4.32, 2.48)], 0.004, 0.011, seam, seg=5, loop=True, step=0.06)
    b.path_on(FSm, [(-4.03, 2.2), (-4.03, 2.3)], 0.03, 0.012, steel, seg=5)

    # ---------- landing gear (down): twin-wheel mains under the inboard nacelles, twin-wheel nose leg, open doors ----------
    GZ = 0.92  # ground (floor) level

    def tyre_wheel(c, r, w):
        hw = w / 2
        b.lathe(
            [
                (r * 0.62, -hw * 0.78),
                (r * 0.82, -hw),
                (r * 0.96, -hw * 0.82),
                (r, -hw * 0.35),
                (r, hw * 0.35),
                (r * 0.96, hw * 0.82),
                (r * 0.82, hw),
                (r * 0.62, hw * 0.78),
            ],
            c,
            Y,
            tyre,
            seg=20,
            ring=True,
        )
        b.lathe(
            [
                (0, -hw * 0.9),
                (r * 0.22, -hw * 0.9),
                (r * 0.3, -hw * 0.7),
                (r * 0.64, -hw * 0.66),
                (r * 0.64, hw * 0.66),
                (r * 0.3, hw * 0.7),
                (r * 0.22, hw * 0.9),
                (0, hw * 0.9),
            ],
            c,
            Y,
            metal2,
            seg=20,
        )

    def leg(top, axle, r_up, r_lo):
        mid = top.lerp(axle, 0.55)
        b.lathe([(0, 0), (r_up, 0), (r_up, (mid - top).length), (0, (mid - top).length)], top, (mid - top).normalized(), steel, seg=12)
        b.lathe(
            [(0, 0), (r_lo, 0), (r_lo, (axle - mid).length + 0.02), (0, (axle - mid).length + 0.02)],
            mid - (axle - mid).normalized() * 0.05,
            (axle - mid).normalized(),
            chrome,
            seg=12,
        )
        b.lathe([(0, -0.03), (r_up * 1.25, -0.03), (r_up * 1.25, 0.03), (0, 0.03)], mid, (axle - mid).normalized(), steel, seg=12)  # gland nut

    for yn in (-2.7, 2.7):
        zn = wzc(yn) - 0.12
        zb = zn - 0.44
        xm, rw = 0.55, 0.36
        ax_ = V((xm, yn, GZ + rw))
        leg(V((xm, yn, zb + 0.15)), ax_ + Z * 0.06, 0.085, 0.062)
        b.lathe([(0, -0.34), (0.05, -0.34), (0.05, 0.34), (0, 0.34)], ax_, Y, steel, seg=10)  # axle
        for k, dy in enumerate((-0.21, 0.21)):  # spin parts 'wheel_<l|r><1|2>' (group wheel)
            with lib.part(f"wheel_{'l' if yn > 0 else 'r'}{k + 1}", kind="spin", pivot=tuple(ax_ + Y * dy), axis=(0, 1, 0), radius=rw, group="wheel"):
                tyre_wheel(ax_ + Y * dy, rw, 0.2)
        b.tube([V((xm, yn, GZ + rw + 0.45)), V((xm + 0.75, yn, zb + 0.08))], 0.04, steel, seg=8)  # drag brace
        b.tube([V((xm - 0.06, yn, GZ + rw + 0.12)), V((xm - 0.16, yn, GZ + rw + 0.24)), V((xm - 0.05, yn, GZ + rw + 0.36))], 0.022, steel, seg=6)  # torque link
        b.cube((xm + 0.05, yn, zb + 0.03), (1.3, 0.56, 0.04), dark)  # open wheel well
        for s in (-1, 1):  # doors hanging open (static: with the gear down they cannot shut past the tyres)
            b.cube((xm + 0.05, yn + s * 0.32, zb - 0.16), (1.2, 0.035, 0.36), metal2)
            b.tube([V((xm + 0.4, yn + s * 0.3, zb - 0.02)), V((xm + 0.4, yn + s * 0.12, zb - 0.28))], 0.014, steel, seg=5)
    xn = 4.55
    zbn = fus.bot(xn)
    axn = V((xn, 0, GZ + 0.21))
    leg(V((xn, 0, zbn + 0.1)), axn + Z * 0.04, 0.06, 0.045)
    b.lathe([(0, -0.2), (0.035, -0.2), (0.035, 0.2), (0, 0.2)], axn, Y, steel, seg=10)
    for k, dy in enumerate((-0.13, 0.13)):  # nose wheels: spin parts 'wheel_n<1|2>'
        with lib.part(f"wheel_n{k + 1}", kind="spin", pivot=tuple(axn + Y * dy), axis=(0, 1, 0), radius=0.21, group="wheel"):
            tyre_wheel(axn + Y * dy, 0.21, 0.12)
    b.tube([V((xn, 0, GZ + 0.42)), V((xn - 0.45, 0, zbn + 0.02))], 0.03, steel, seg=8)
    for s in (-1, 1):
        p = fus.pt(xn - 0.05, 3 * math.pi / 2 + s * 0.42)
        b.cube(tuple(p - Z * 0.17 + Y * s * 0.03), (0.85, 0.03, 0.3), metal2)
    FBn = lambda u, y, o: V((u, y, fus.bot(u, y) - o))
    b.decal(FBn, [((xn - 0.48, -0.26), (xn + 0.38, -0.26), (xn + 0.38, 0.26), (xn - 0.48, 0.26))], dark, 0.004, -Z, 6, 2)
    # ---------- markings: star-and-bar, US AIR FORCE ----------
    for s in (-1, 1):
        FSd = lambda u, z, o, s=s: fus.side(u, z, s, o)
        us_star(b, FSd, -3.3, 2.32, 0.3, blue, white, red, 0.004, Y * s, up=(0.0, 1.0))
        P.append(text_on(v.get("mark", "U.S. AIR FORCE"), FSd, 3.75, 2.12, 0.3, blue, 0.003, Y * s, ext=0.004, flip=s > 0))
    us_star(b, lambda u, y, o: wing.at(u, y, 1, o), wle(6.2) - 0.5 * wch(6.2), 6.2, 0.42, blue, white, red, 0.004, Z, up=(1.0, 0.0))
    us_star(b, lambda u, y, o: wing.at(u, y, -1, o), wle(-6.2) - 0.5 * wch(-6.2), -6.2, 0.42, blue, white, red, 0.004, -Z, up=(1.0, 0.0))
    return lib.join(P + [b.obj("bomber_parts")], "bomber")


# =====================================================================================================================
# rescue helicopter
# =====================================================================================================================
HELI = Curve(
    [
        (2.02, 1.3, 1.1, 0.06, 0.5, 2, 2),
        (1.95, 1.58, 0.82, 0.4, 0.5, 2.2, 2.2),
        (1.75, 1.82, 0.66, 0.6, 0.5, 2.4, 2.4),
        (1.4, 1.98, 0.57, 0.7, 0.52, 2.8, 2.8),
        (0.9, 2.08, 0.55, 0.74, 0.55, 3.0, 3.2),
        (0.0, 2.1, 0.55, 0.75, 0.55, 3.0, 3.4),
        (-0.7, 2.06, 0.6, 0.72, 0.55, 3.0, 3.2),
        (-1.25, 2.0, 0.85, 0.57, 0.58, 2.8, 2.8),
        (-1.8, 1.98, 1.3, 0.36, 0.55, 2.5, 2.5),
        (-2.5, 1.98, 1.52, 0.25, 0.5, 2.3, 2.3),
        (-3.4, 1.97, 1.63, 0.19, 0.5, 2.2, 2.2),
        (-4.15, 1.98, 1.7, 0.15, 0.5, 2.2, 2.2),
        (-4.3, 1.98, 1.72, 0.14, 0.5, 2.2, 2.2),
    ]
)
HUMP = Curve(
    [
        (-1.45, 2.0, 1.96, 0.05, 0.5, 2, 2),
        (-1.35, 2.12, 1.96, 0.2, 0.2, 2.2, 2),
        (-1.0, 2.32, 1.96, 0.4, 0.15, 2.8, 2),
        (-0.4, 2.38, 1.96, 0.46, 0.15, 3, 2),
        (0.6, 2.36, 1.96, 0.44, 0.15, 2.8, 2),
        (0.85, 2.25, 1.96, 0.36, 0.2, 2.5, 2),
        (1.0, 2.04, 1.98, 0.06, 0.5, 2, 2),
    ]
)


def heli(v):
    b = B()
    P = []
    red = M(v["body"], 0.38, 0.05)
    white = M("#f1f1ed", 0.4)
    glass = M("#2b3e50", 0.05, 0.35)
    dark, steel, hole = M("#25272b", 0.5, 0.4), M("#a9afb6", 0.3, 0.9), M("#121314", 0.9)
    blade, _rubber, yellow = M("#80868e", 0.48, 0.35), M("#1c1c1f", 0.85), M("#f2c230", 0.4)
    exh = M("#7a7f86", 0.45, 0.6)
    frame_r = M(mix(v["body"], "#000000", 0.25), 0.4)
    lamp = M("#efe6cf", 0.3, emit="#ffe9b0", strength=1.5)
    lred, lgreen = M("#b8352c", 0.35, emit="#ff2a20", strength=1.0), M("#2f8a4c", 0.35, emit="#1fb850", strength=0.8)
    fus = Body(HELI)
    xs = sorted(set([round(x, 4) for x in frange(-4.3, 2.02, 52)] + [1.2, 1.62, 1.93, -3.45, -3.15]))
    ths = angles(48, [-11.25 * D2R, 191.25 * D2R])
    nth = len(ths)

    def glazed(x, t):
        if 1.2 < x < 1.62:
            return in_arc(t, -11.25 * D2R, 191.25 * D2R)
        if 1.62 < x < 1.93:
            return in_arc(t, -45 * D2R, 225 * D2R)
        return False

    def fmat(j, i):
        xm = (xs[j] + xs[j + 1]) / 2
        tm = ((ths[i] + ths[(i + 1) % nth] + (TAU if i == nth - 1 else 0)) / 2) % TAU
        if glazed(xm, tm):
            return glass
        if -2.05 < xm < -0.72:
            return white
        if xm > -0.72 and in_arc(tm, 215 * D2R, 325 * D2R):
            return white
        return red

    fus.loft(b, xs, ths, mat=fmat)
    for x, a0, a1 in ((1.2, -11.25, 191.25), (1.62, -45, 225), (1.93, -45, 225)):
        b.tube([fus.pt(x, (a0 + (a1 - a0) * k / 24) * D2R, 0.006) for k in range(25)], 0.017, red, seg=6)
    for th, x0, x1 in (
        (30, 1.2, 1.93),
        (60, 1.2, 1.93),
        (90, 1.2, 1.93),
        (120, 1.2, 1.93),
        (150, 1.2, 1.93),
        (-11.25, 1.2, 1.62),
        (191.25, 1.2, 1.62),
        (-45, 1.62, 1.93),
        (225, 1.62, 1.93),
        (0, 1.62, 1.93),
        (180, 1.62, 1.93),
    ):
        b.tube([fus.pt(x0 + (x1 - x0) * k / 10, th * D2R, 0.006) for k in range(11)], 0.017, red, seg=6)
    # wipers
    for th in (60, 120):
        p = fus.pt(1.66, th * D2R, 0.03)
        b.tube([p, p + (fus.pt(1.85, (th + 8) * D2R, 0.03) - p)], 0.008, dark, seg=4)
    # ---------- door, windows, step, handle (camera side -Y), windows (+Y) ----------
    FSm = lambda u, z, o: fus.side(u, z, -1, o)
    FSp = lambda u, z, o: fus.side(u, z, 1, o)

    def rrect(u0, u1, v0, v1, r, n=6):
        pts = []
        for cu, cv, a0 in ((u1 - r, v0 + r, -90), (u1 - r, v1 - r, 0), (u0 + r, v1 - r, 90), (u0 + r, v0 + r, 180)):
            for k in range(n + 1):
                a = (a0 + 90 * k / n) * D2R
                pts.append((cu + r * math.cos(a), cv + r * math.sin(a)))
        return pts

    b.path_on(FSm, rrect(-0.62, 0.22, 0.72, 1.82, 0.08), 0.006, 0.013, dark, loop=True)
    b.decal(FSm, [((-0.48, 1.3), (0.08, 1.3), (0.08, 1.66), (-0.48, 1.66))], glass, 0.005, -Y, 6, 2)
    b.path_on(FSm, rrect(-0.48, 0.08, 1.3, 1.66, 0.05), 0.008, 0.016, white, loop=True)
    b.path_on(FSm, [(0.1, 1.15), (0.1, 1.27)], 0.04, 0.014, steel)
    b.path_on(FSm, [(-1.05, 1.88), (0.32, 1.88)], 0.02, 0.014, steel)
    for F, xw in ((FSm, (0.62, -1.2)), (FSp, (0.62, -0.05, -1.2))):
        for x in xw:
            b.disc(F, x, 1.45, 0, 0.17, glass, 0.005, (lambda p, F=F: F(x, 1.45, 1) - F(x, 1.45, 0)), seg=28, nr=2)
            b.ring_on(F, x, 1.45, 0.18, 0.18, 0.008, 0.024, white if x > -0.72 else frame_r, seg=8, n=32)
    for s in (-1, 1):
        p = fus.side(-0.2, 0.62, s) + Y * s * 0.14
        b.cube(tuple(p), (0.34, 0.14, 0.03), dark)
        b.tube([p + Y * (-s * 0.06) + X * 0.12, fus.side(-0.08, 0.7, s)], 0.012, steel, seg=4)
        b.tube([p + Y * (-s * 0.06) - X * 0.12, fus.side(-0.32, 0.7, s)], 0.012, steel, seg=4)
    # ---------- engine hump: intake, louvres, exhausts, beacon ----------
    hump = Body(HUMP)
    hump.loft(b, sorted({round(x, 4) for x in frange(-1.45, 1.0, 22)}), angles(32), m=red)
    b.cube((0.9, 0, 2.15), (0.05, 0.56, 0.14), hole, rot=(0, -0.5, 0))
    for k in range(5):
        b.cube((0.93, 0, 2.1 + k * 0.025), (0.02, 0.58, 0.01), steel, rot=(0, -0.5, 0))
    for s in (-1, 1):
        for k in range(5):
            x = -0.15 - k * 0.15
            p = hump.side(x, 2.2, s, 0.004)
            b.plate(p, hump.side(x, 2.2, s, 0.02) - p, (0.05, 0.16, 0.014), hole)
        ed = V((-0.55, s * 0.8, -0.12)).normalized()  # short stubby exhaust stack out of the hump side
        ep = hump.side(-0.85, 2.12, s, -0.04)
        b.lathe(
            [(0, -0.02), (0.08, -0.02), (0.08, 0.22), (0.095, 0.235), (0.095, 0.29), (0.068, 0.29), (0.068, 0.2), (0, 0.19)],
            ep,
            ed,
            exh,
            seg=20,
            mat=lambda j, i: hole if j >= 5 else exh,
        )
        b.lathe([(0.083, 0.06), (0.092, 0.07), (0.092, 0.1), (0.083, 0.11)], ep, ed, steel, seg=20, ring=True)
    b.uvs((-1.05, 0, hump.top(-1.05) + 0.02), 0.05, lred, seg=10, rings=6)
    b.uvs((-0.55, 0, fus.bot(-0.55) - 0.02), 0.045, lred, seg=10, rings=6)
    # ---------- main rotor: mast, swashplate, pitch links, hub, grips, 4 blades ----------
    O = V((0, 0, 0))
    b.lathe([(0, 2.3), (0.09, 2.3), (0.08, 2.45), (0.07, 2.74), (0, 2.74)], O, Z, steel, seg=20)
    b.lathe([(0.1, 2.47), (0.23, 2.47), (0.24, 2.5), (0.23, 2.53), (0.1, 2.53)], O, Z, dark, seg=28, ring=True)
    rotor = lib.part("rotor", kind="spin", pivot=(0, 0, 2.8), axis=(0, 0, 1))  # hub, grips, links, blades (value = turns)
    rotor.__enter__()
    b.lathe([(0, 2.72), (0.2, 2.72), (0.22, 2.76), (0.22, 2.83), (0.18, 2.86), (0, 2.87)], O, Z, steel, seg=28)
    b.lathe([(0.12, 2.86), (0.1, 2.9), (0.05, 2.925), (0, 2.93)], O, Z, red, seg=20)
    for a in (15, 105, 195, 285):
        ar = a * D2R
        d = V((math.cos(ar), math.sin(ar), 0))
        tg = Z.cross(d)
        b.cube(tuple(d * 0.38 + Z * 2.795), (0.5, 0.2, 0.1), steel, rot=(0, 0, ar))
        b.lathe([(0, -0.08), (0.035, -0.08), (0.035, 0.08), (0, 0.08)], d * 0.2 + Z * 2.795, tg, dark, seg=12)
        b.tube([d * 0.22 + tg * 0.06 + Z * 2.53, d * 0.3 + tg * 0.07 + Z * 2.76], 0.012, steel, seg=5)
        if v.get("spin"):
            continue
        bch = lambda r: 0.4 + 0.15 * min(1.0, (r - 0.5) / 0.4)
        bl = Wing(
            sorted({0.5, 0.7, 0.9, 1.2, 1.6, 2.0, 2.4, 2.8, 3.1, 3.15, 3.25, 3.33, 3.39, 3.43, 3.46, 3.48}),
            lambda r: bch(r) / 2,
            lambda r: bch(r) if r < 3.3 else max(bch(r) * math.sqrt(max(0.0, 1 - ((r - 3.3) / 0.18) ** 2)), 0.03),
            lambda r: 2.8 - 0.045 * (r - 0.5),
            t=0.1,
            cam=0.02,
            us=[1, 0.85, 0.65, 0.45, 0.3, 0.18, 0.09, 0.04, 0],
            tf=lambda p, ar=ar: V((p.x * math.sin(ar) + p.y * math.cos(ar), -p.x * math.cos(ar) + p.y * math.sin(ar), p.z)),
        )
        bl.build(b, lambda r, u, side: white if 2.95 < r < 3.15 else blade)
    if v.get("spin"):
        spin_disc(b, (0, 0, 2.76), Z, 3.48, alpha_mat("#9aa0a8", 0.18), r0=0.3, seg=64)
    rotor.__exit__(None, None, None)
    # ---------- tail: fin, tail rotor, stabilisers, bumper, lights, aerials ----------
    fzs = [1.85, 2.0, 2.15, 2.3, 2.45, 2.58, 2.68, 2.76, 2.82, 2.86, 2.88]
    tfle = lambda z: -3.72 - (z - 1.85) * 0.58
    tfch = lambda z: max((0.86 - (z - 1.85) * 0.32) * (1.0 if z < 2.68 else math.sqrt(max(0.0, 1 - ((z - 2.68) / 0.2) ** 2))), 0.02)
    tfin = Wing(fzs, tfle, tfch, lambda z: 0.0, t=0.15, cam=0.0, vert=True, us=[1, 0.75, 0.5, 0.3, 0.15, 0.05, 0])
    tfin.build(b, lambda z, u, side: white)
    for z in (2.05, 2.35):  # fin stripes in the body colour
        b.decal(
            lambda u, zz, o: tfin.at(u, zz, -1, o),
            [((tfle(z) - 0.02, z), (tfle(z) - tfch(z) + 0.03, z), (tfle(z + 0.12) - tfch(z + 0.12) + 0.03, z + 0.12), (tfle(z + 0.12) - 0.02, z + 0.12))],
            red,
            0.003,
            -Y,
            6,
            1,
        )
        b.decal(
            lambda u, zz, o: tfin.at(u, zz, 1, o),
            [((tfle(z) - 0.02, z), (tfle(z) - tfch(z) + 0.03, z), (tfle(z + 0.12) - tfch(z + 0.12) + 0.03, z + 0.12), (tfle(z + 0.12) - 0.02, z + 0.12))],
            red,
            0.003,
            Y,
            6,
            1,
        )
    TRC = V((-4.47, -0.11, 2.48))
    b.lathe([(0, 0), (0.09, 0), (0.1, 0.05), (0.07, 0.11), (0, 0.13)], TRC + Y * 0.05, -Y, dark, seg=20)
    with lib.part("rotor_tail", kind="spin", pivot=tuple(TRC - Y * 0.1), axis=(0, 1, 0), group="rotor"):
        propeller(b, TRC - Y * 0.1, -Y, 0.56, 3, blade, white, phase=0.4, chord=0.15, root=0.06, beta=(0.5, 0.18), thick=(0.035, 0.014), tipf=0.82)
        b.lathe([(0, 0.0), (0.05, 0.0), (0.05, 0.05), (0, 0.07)], TRC - Y * 0.08, -Y, red, seg=16)
    hs = Wing(
        sorted({round(s * x, 4) for x in (0, 0.2, 0.4, 0.6, 0.75, 0.82, 0.88, 0.92, 0.95, 0.97) for s in (-1, 1)}),
        lambda y: -3.3,
        lambda y: max(0.5 * (1.0 if abs(y) < 0.75 else math.sqrt(max(0.0, 1 - ((abs(y) - 0.75) / 0.22) ** 2))), 0.02),
        lambda y: 1.8,
        t=0.15,
        cam=0.0,
        us=[1, 0.75, 0.5, 0.3, 0.15, 0.05, 0],
    )
    hs.build(b, lambda y, u, side: white if abs(y) > 0.72 else red)
    b.uvs((-3.52, 0.96, 1.8), 0.032, lred, seg=8, rings=5)
    b.uvs((-3.52, -0.96, 1.8), 0.032, lgreen, seg=8, rings=5)
    b.uvs((-4.71, 0, 2.3), 0.03, lamp, seg=8, rings=5)
    b.tube([V((-4.05, 0, 1.76)), V((-4.3, 0, 1.45)), V((-4.55, 0, 1.45))], 0.02, steel, seg=6)
    b.tube([V((-2.4, 0, 1.92)), V((-2.48, 0, 2.38))], 0.008, steel, seg=4)
    b.tube([V((-1.35, 0, 2.08)), V((-4.4, 0, 2.66))], 0.006, steel, seg=4)
    b.tube([V((1.98, 0, 1.3)), V((2.25, 0, 1.3))], 0.012, steel, seg=6)
    # ---------- skids + cross tubes ----------
    for s in (-1, 1):
        P.append(
            lib.pipe(
                [(-1.2, s * 0.85, 0.06), (0.4, s * 0.85, 0.06), (1.12, s * 0.85, 0.07), (1.38, s * 0.85, 0.16), (1.5, s * 0.85, 0.32)], 0.05, steel, seg=10
            )
        )
        for x in (-0.9, 0.0, 0.9):
            b.cube((x, s * 0.85, 0.012), (0.2, 0.07, 0.024), dark)
    for x in (0.75, -0.6):
        P.append(
            lib.pipe([(x, -0.85, 0.08), (x, -0.84, 0.3), (x, -0.64, 0.5), (x, 0, 0.6), (x, 0.64, 0.5), (x, 0.84, 0.3), (x, 0.85, 0.08)], 0.045, steel, seg=10)
        )
    # ---------- rescue: winch davit + hook, searchlight ----------
    wxp = -0.2
    b.tube([V((wxp, -0.66, 1.98)), V((wxp, -0.74, 2.18)), V((wxp, -1.04, 2.18))], 0.03, yellow, seg=8)
    b.lathe([(0, -0.13), (0.075, -0.13), (0.08, 0.13), (0, 0.13)], (wxp, -0.74, 2.08), Y, yellow, seg=16)
    b.lathe([(0.03, -0.025), (0.06, -0.025), (0.06, 0.025), (0.03, 0.025)], (wxp, -1.04, 2.14), X, dark, seg=16, ring=True)
    b.tube([V((wxp, -1.1, 2.12)), V((wxp, -1.1, 1.36))], 0.006, dark, seg=4)
    P.append(lib.torus(0.04, 0.01, (wxp, -1.1, 1.32), steel, rot=(math.pi / 2, 0, 0), seg=16, mseg=6))
    sd = V((0.6, 0, -0.8)).normalized()
    b.lathe([(0, -0.1), (0.07, -0.1), (0.11, 0.02), (0.12, 0.08), (0, 0.08)], (1.5, 0, 0.66), sd, dark, seg=20)
    b.lathe([(0.105, 0.08), (0.08, 0.095), (0, 0.1)], (1.5, 0, 0.66), sd, lamp, seg=20)
    # ---------- lettering ----------
    for s in (-1, 1):
        P.append(text_on("RESCUE", lambda u, z, o, s=s: fus.side(u, z, s, o), -2.55, 1.79, 0.15, white, 0.003, Y * s, ext=0.004, flip=s > 0))
    return lib.join(P + [b.obj("heli_parts")], "heli")


# =====================================================================================================================
# Vostok ball
# =====================================================================================================================
def capsule(v):
    """Vostok ball: matte shell of soft horizontal quilted bands (no meridian seams), thick dark gunmetal porthole frames,
    a recessed bevelled side hatch with a raised handle and hinges. scorched=True: evenly charred near-black brown shell with
    a soot gradient (darkest on the heat-shield side), faint lighter streaks, the side hatch blown open (padded seat inside)"""
    sc = v.get("scorched")
    R, C = 1.25, V((0, 0, 1.25))
    P = []
    b, bs = B(), B()
    shell = M(v["body"], 0.72)
    groove = M(mix(v["body"], "#000000", 0.16), 0.76)
    trim = M(mix(v["body"], "#000000", 0.1), 0.7)
    gunm = M("#383b40", 0.42, 0.7) if not sc else M("#2c2a28", 0.72, 0.45)
    bronze = M("#2b2219", 0.76, 0.25)
    glass = M("#3f5a68", 0.08, 0.15) if not sc else M("#2e3438", 0.25, 0.3)
    hole = M("#0f0f10", 0.95)
    steel = M("#5d6167", 0.5, 0.6)
    HS = dirv(165, -38)  # heat-shield side (soot is heaviest there)
    chars = [M(mix("#0b0908", "#1d1713", k / 7), 0.9 - 0.005 * k) for k in range(8)]
    streak = M("#211a15", 0.88)
    NB = 14
    AMP = 0.011 if not sc else 0.005
    BW = math.pi / NB

    def band_r(la):
        q = (la + math.pi / 2) / BW
        k = min(NB - 1, max(0, int(q)))
        fa = q - k
        return R * (1 + AMP * math.sin(math.pi * min(1.0, max(0.0, fa))) ** 0.5)

    # ---------- the shell: soft latitude cushions, shallow grooves between them ----------
    FA = [0.0, 0.06, 0.25, 0.5, 0.75, 0.94]
    lat = [(-math.pi / 2, 0.0)]
    for k in range(NB):
        for fa in FA:
            if k == 0 and fa == 0.0:
                continue
            lat.append((-math.pi / 2 + BW * (k + fa), fa))
    lat.append((math.pi / 2, 1.0))
    NLON = 40
    rings = []
    for la, fa in lat:
        if abs(abs(la) - math.pi / 2) < 1e-6:
            rings.append([C + Z * R * math.sin(la)])
            continue
        rr = band_r(la)
        rings.append([C + V((math.cos(la) * math.cos(TAU * i / NLON), math.cos(la) * math.sin(TAU * i / NLON), math.sin(la))) * rr for i in range(NLON)])

    def qmat(j, i):
        (l0, f0), (l1, f1) = lat[j], lat[j + 1]
        if sc:
            lm, om = (l0 + l1) / 2, TAU * (i + 0.5) / NLON
            d = V((math.cos(lm) * math.cos(om), math.cos(lm) * math.sin(om), math.sin(lm)))
            t = d.dot(HS)
            return chars[min(7, max(0, int((0.85 - t) / 1.7 * 8)))]
        if f1 == 0.06 or f0 == 0.94:
            return groove
        return shell

    bs.loft(rings, shell, mat=qmat)
    ball = bs.obj("ball")

    def zR(rho, lift=0.0):
        return math.sqrt(max(0.0, (R + lift) ** 2 - rho * rho))

    def hp(d, rho, phi, lift):
        e1, e2, dd = frame(d)
        return C + dd * zR(rho, lift) + (e1 * math.cos(phi) + e2 * math.sin(phi)) * rho

    def bolt_ring(d, rho, lift, n, r, m):
        for k in range(n):
            p = hp(d, rho, TAU * (k + 0.5) / n, lift)
            b.bolt(p, p - C, r, m)

    # ---------- main side hatch (camera side) ----------
    dH = dirv(-62, 14)
    cutter = B()
    cutter.lathe([(0, R - 0.5), (0.45, R - 0.5), (0.45, R + 0.4), (0, R + 0.4)], C, dH, hole, seg=40)
    cut(ball, cutter.obj("hatch_cut"))
    if True:  # the padded ejection seat behind the hatch (seen through the opening)
        up = (Z - dH * dH.z).normalized()
        rt = up.cross(dH)
        rot = Matrix((rt, up, dH)).transposed().to_euler()
        pad, strap, frm = M("#5d564c", 0.84), M("#a9552b", 0.72), M("#3a3c40", 0.5, 0.6)
        at = lambda r_, u_, d_: tuple(C + rt * r_ + up * u_ + dH * d_)
        b.cube(at(0, 0.02, 0.76), (0.62, 0.82, 0.05), frm, rot=rot)
        b.uvs(at(0, 0.06, 0.8), 1.0, pad, seg=16, rings=8, scale=(0.24, 0.3, 0.055), rot=rot)
        for k in (-1, 1):
            b.uvs(at(k * 0.27, 0.04, 0.82), 1.0, pad, seg=10, rings=6, scale=(0.055, 0.34, 0.07), rot=rot)
            b.cube(at(k * 0.11, 0.06, 0.855), (0.055, 0.6, 0.016), strap, rot=rot)
        b.uvs(at(0, 0.38, 0.81), 1.0, pad, seg=12, rings=6, scale=(0.15, 0.075, 0.06), rot=rot)
        b.uvs(at(0, -0.36, 0.86), 1.0, pad, seg=12, rings=6, scale=(0.24, 0.06, 0.12), rot=rot)
        b.cube(at(0, -0.06, 0.865), (0.1, 0.1, 0.03), steel, rot=rot)
    if sc:  # blown hatch: a bare gunmetal rim round the opening
        b.lathe([(0.42, zR(0.42, -0.07)), (0.55, zR(0.55, -0.01)), (0.55, zR(0.55, 0.045)), (0.42, zR(0.42, 0.045))], C, dH, gunm, seg=40, ring=True)
        bolt_ring(dH, 0.505, 0.047, 20, 0.016, gunm)
    else:
        # bevelled frame ring, the door recessed inside it (a dark gap round it), raised lever handle on posts, hinges
        b.lathe(
            [(0.6, zR(0.6) - 0.04), (0.6, zR(0.6, 0.03)), (0.575, zR(0.575, 0.06)), (0.52, zR(0.52, 0.065)), (0.495, zR(0.495, 0.05)), (0.49, zR(0.49, 0.01))],
            C,
            dH,
            trim,
            seg=48,
        )
        b.lathe([(0.49, zR(0.49, 0.01)), (0.475, zR(0.475, 0.012)), (0.475, zR(0.475, 0.03))], C, dH, hole, seg=48)
        bolt_ring(dH, 0.548, 0.068, 20, 0.016, gunm)
        e1, e2, _dd = frame(dH)
        k0, k1 = hp(dH, 0.5, math.pi - 0.45, 0.075), hp(dH, 0.5, math.pi + 0.45, 0.075)
        for pk in (k0, k1):  # hinge knuckles stay on the frame
            tg = (k1 - k0).normalized()
            b.lathe([(0, -0.07), (0.035, -0.07), (0.035, 0.07), (0, 0.07)], pk, tg, gunm, seg=12)
        # the door: hinge part 'hatch' on the knuckle line, positive swings it out (0 shut .. 1 open 110 deg)
        piv = (k0 + k1) / 2
        door_c = C + dH * (R + 0.046)
        with lib.part("hatch", pivot=tuple(piv), axis=axis_for(k1 - k0, piv, door_c, dH), lo=0, hi=110):
            b.lathe([(0.475, zR(0.475, 0.03)), (0.46, zR(0.46, 0.042)), (0.3, zR(0.3, 0.046)), (0, R + 0.048)], C, dH, shell, seg=48)
            b.lathe([(0, R - 0.02), (0.47, zR(0.47, -0.02)), (0.47, zR(0.47, 0.03))], C, dH, gunm, seg=40)  # inner skin
            for rho in (0.1, 0.34):  # horizontal grab bar on two posts
                p0 = hp(dH, rho, 0.0, 0.04)
                b.tube([p0, p0 + (p0 - C).normalized() * 0.1], 0.026, gunm, seg=8)
            b.tube([hp(dH, 0.08, 0.0, 0.135), hp(dH, 0.36, 0.0, 0.135)], 0.03, gunm, seg=8)
            for ph in (math.pi - 0.45, math.pi + 0.45):  # straps from the knuckles across the door
                b.plate(hp(dH, 0.38, ph, 0.05), (hp(dH, 0.5, ph, 0.075) - C).normalized(), (0.06, 0.24, 0.016), trim)
    # ---------- portholes: thick dark gunmetal frames, bolt rings, domed glass ----------
    rim_m = gunm if not sc else bronze
    for d, rr in ((dirv(0, 7), 0.32), (dirv(48, 30), 0.2)):
        prof = [
            (rr + 0.15, zR(rr + 0.15) - 0.05),
            (rr + 0.15, zR(rr + 0.15, 0.035)),
            (rr + 0.13, zR(rr + 0.13, 0.08)),
            (rr + 0.07, zR(rr + 0.07, 0.1)),
            (rr + 0.02, zR(rr + 0.02, 0.085)),
            (rr, zR(rr, 0.04)),
            (rr * 0.6, zR(rr * 0.6, 0.046)),
            (rr * 0.3, zR(rr * 0.3, 0.049)),
            (0, R + 0.05),
        ]
        b.lathe(prof, C, d, rim_m, seg=48, mat=lambda j, i: glass if j >= 5 else rim_m)
        bolt_ring(d, rr + 0.1, 0.098, 12 if rr > 0.25 else 8, 0.017, rim_m)
    # ---------- top (parachute) hatch in the body colour + lifting eye, aerials, mast ----------
    b.lathe(
        [(0.4, zR(0.4) - 0.04), (0.4, zR(0.4, 0.035)), (0.37, zR(0.37, 0.05)), (0.33, zR(0.33, 0.052)), (0, R + 0.055)],
        C,
        Z,
        trim if not sc else chars[5],
        seg=40,
    )
    bolt_ring(Z, 0.375, 0.05, 14, 0.015, gunm)
    P.append(lib.torus(0.07, 0.02, (0, 0, 2 * R + 0.12), gunm, rot=(math.pi / 2, 0, 0), seg=20, mseg=6))
    b.tube([V((0, 0, 2 * R + 0.03)), V((0, 0, 2 * R + 0.06))], 0.03, gunm, seg=10)
    for az in (-125, 125):
        d = dirv(az, 50)
        base = C + d * R
        b.lathe([(0, -0.02), (0.045, -0.02), (0.035, 0.08), (0, 0.09)], base, d, gunm, seg=12)
        dh = V((d.x, d.y, 0)).normalized()
        tip = base + d * 0.07 + (dh * 0.35 + Z * 0.94) * 0.92
        b.tube([base + d * 0.07, tip], 0.012, steel if not sc else gunm, seg=6)
        b.uvs(tuple(tip), 0.03, steel if not sc else gunm, seg=8, rings=5)
    d = dirv(180, 70)
    b.tube([C + d * R, C + d * (R + 0.55)], 0.014, steel if not sc else gunm, seg=6)
    b.uvs(tuple(C + d * (R + 0.55)), 0.028, steel if not sc else gunm, seg=8, rings=5)
    # lifting lugs, valves, umbilical plate
    for az in (45, 135, 225, 315):
        d = dirv(az, 0)
        P.append(lib.torus(0.07, 0.02, tuple(C + d * (R + 0.03)), gunm, rot=tuple(Z.cross(d).to_track_quat("Z", "Y").to_euler()), seg=18, mseg=6))
    for az, el in ((120, -10), (-150, 20), (20, -35)):
        d = dirv(az, el)
        b.lathe([(0.09, R - 0.03), (0.09, R + 0.03), (0.06, R + 0.055), (0, R + 0.065)], C, d, gunm, seg=16)
    d = dirv(180, -18)
    b.plate(C + d * (R + 0.015), d, (0.36, 0.26, 0.08), M("#25272b", 0.6, 0.4))
    for k in range(6):
        b.uvs(tuple(C + d * (R + 0.06) + Z * (0.06 * (k // 3) - 0.03) + Y * (0.08 * (k % 3) - 0.08)), 0.02, gunm, seg=6, rings=3)
    # ---------- scorched: faint lighter streaks blown back from the heat shield ----------
    if sc:
        rnd = random.Random(11)
        a = HS
        e1, e2, _ = frame(a)
        for k in range(12):
            ph = TAU * k / 12 + rnd.uniform(-0.2, 0.2)
            bd = e1 * math.cos(ph) + e2 * math.sin(ph)
            cd = a.cross(bd)
            th0, th1 = rnd.uniform(0.55, 0.8), rnd.uniform(1.35, 1.9)
            w0, w1 = rnd.uniform(0.03, 0.05), 0.008

            def F(u, vv, off, bd=bd, cd=cd):
                dd = (a * math.cos(u) + bd * math.sin(u) + cd * vv).normalized()
                la = math.asin(max(-1.0, min(1.0, dd.z)))
                return C + dd * (band_r(la) + off)

            b.decal(F, [((th0, -w0), (th1, -w1), (th1, w1), (th0, w0))], streak, 0.006, lambda p: p - C, 8, 1)
    return lib.join([ball] + P + [b.obj("capsule_parts")], "capsule")


# =====================================================================================================================
# toy rocket
# =====================================================================================================================
def rocket(v):
    """chunky toy rocket: fat body with a slight mid bulge, matte paint, thick swept fins with rounded edges and foot pads,
    big portholes with thick bolted rims, a raised bevelled hatch with hinges and a handle, rivet seams, engine bell"""
    b = B()
    P = []
    w = M(v["body"], 0.62)
    red = M(v["trim"], 0.62)
    seam = M("#8e9399", 0.45, 0.6)
    eng = M("#4a4d52", 0.38, 0.85)
    steel, dark, glass = M("#b4b9bf", 0.3, 0.9), M("#25272b", 0.5, 0.4), M("#3f6178", 0.06, 0.3)
    rim = M("#3a3d42", 0.4, 0.75)
    soot = M("#1d1c1b", 0.7, 0.5)
    RB, Z0, Z1, ZN = 1.12, 1.5, 8.3, 2.7

    def Rz(z):
        t = min(1.0, max(0.0, (z - Z0) / (Z1 - Z0)))
        return RB * (1 + 0.045 * math.sin(math.pi * t))

    seams = [1.55, 4.2, 5.9]
    special = [1.65, 2.2, 2.75, 2.95, 3.35, 6.3, 6.75]
    prof = [(0, 1.02), (0.7, 1.02), (0.87, 1.06), (0.98, 1.18), (1.08, 1.36), (RB, Z0)]
    for z in seams:
        r = Rz(z)
        prof += [(r, z - 0.014), (r - 0.01, z - 0.006), (r - 0.01, z + 0.006), (r, z + 0.014)]
    for z in special:
        prof.append((Rz(z), z))
    for z in frange(Z0, Z1, 24)[1:]:
        if min(abs(z - q) for q in seams + special) > 0.04:
            prof.append((Rz(z), z))
    for k in range(1, 19):
        t = k / 18
        prof.append((RB * (1 - t * t) ** 0.55 if k < 18 else 0.0, Z1 + ZN * t))
    prof = sorted(prof, key=lambda p: p[1])
    zs = [p[1] for p in prof]

    def bmat(j, i):
        z0, z1 = zs[j], zs[j + 1]
        zm = (z0 + z1) / 2
        if z1 - z0 < 0.02 and zm > Z0:
            return seam
        if zm < Z0:
            return eng
        if 1.65 < zm < 2.75:  # red / white roll-pattern band (quadrants line up with the fins)
            return red if (zm > 2.2) ^ ((i // 6) % 2 == 1) else w
        if zm > Z1 or 2.95 < zm < 3.35 or 6.3 < zm < 6.75:
            return red
        return w

    b.lathe(prof, V((0, 0, 0)), Z, w, seg=48, mat=bmat)
    e1, e2, _ = frame(Z)
    for z in seams + [Z1]:
        for dz in (-0.05, 0.05):
            for k in range(32):
                a = TAU * (k + 0.5) / 32
                n = e1 * math.cos(a) + e2 * math.sin(a)
                rr = Rz(z + dz) if z < Z1 or dz < 0 else RB * (1 - (dz / ZN) ** 2) ** 0.55
                b.bolt(n * rr + Z * (z + dz), n, 0.014, seam)
    b.lathe([(RB - 0.006, Z1 - 0.012), (RB + 0.012, Z1 - 0.008), (RB + 0.012, Z1 + 0.008), (RB - 0.006, Z1 + 0.012)], V((0, 0, 0)), Z, steel, seg=48, ring=True)
    # nozzle bell (wall thickness) + cooling rings + gimbal rods
    K = 1.32
    b.lathe(
        [
            (0.22 * K, 1.08),
            (0.25 * K, 0.92),
            (0.33 * K, 0.7),
            (0.44 * K, 0.48),
            (0.53 * K, 0.3),
            (0.565 * K, 0.3),
            (0.575 * K, 0.34),
            (0.47 * K, 0.5),
            (0.36 * K, 0.72),
            (0.29 * K, 0.92),
            (0.3 * K, 1.08),
        ],
        V((0, 0, 0)),
        Z,
        eng,
        seg=40,
        mat=lambda j, i: soot if j < 4 else eng,
    )
    for z, r in ((0.45, 0.5), (0.62, 0.43), (0.8, 0.355)):
        b.lathe([(r * K, z - 0.02), (r * K + 0.03, z - 0.014), (r * K + 0.03, z + 0.014), (r * K, z + 0.02)], V((0, 0, 0)), Z, steel, seg=40, ring=True)
    for a in (45, 225):
        d = dirv(a, 0)
        b.tube([d * 0.68 + Z * 1.05, d * 0.47 + Z * 0.78], 0.03, steel, seg=8)
    # four thick swept fins (rounded edges, blunt trailing edge), steel leading edges, foot pads, root rivets
    S0, ST = 0.8, 1.86
    fle0 = lambda s: 3.75 - (s - S0) / (ST - S0) * 2.0
    fk = lambda s: 1.0 if s < 1.66 else math.sqrt(max(0.0, 1 - ((s - 1.66) / (ST - 1.66)) ** 2))
    fle = lambda s: fle0(s) - (1 - fk(s)) * (fle0(s) - 0.15) * 0.55
    fch = lambda s: max((fle0(s) - 0.15) * fk(s), 0.03)
    fss = sorted(set([round(x, 4) for x in frange(S0, 1.66, 8)] + [round(1.66 + (ST - 1.66) * math.sin(math.pi / 2 * k / 7), 4) for k in range(8)]))
    for az in (0, 90, 180, 270):
        ar = az * D2R
        tf = lambda p, ar=ar: V((p.y * math.cos(ar) - p.z * math.sin(ar), p.y * math.sin(ar) + p.z * math.cos(ar), p.x))
        fin = Wing(
            fss,
            fle,
            fch,
            lambda s: 0.0,
            t=lambda s: min(0.16, 0.19 / fch(s)),
            cam=0.0,
            gap=0.014,
            us=[1, 0.9, 0.78, 0.62, 0.45, 0.3, 0.18, 0.1, 0.07, 0.05, 0.025, 0],
            tf=tf,
        )
        fin.build(b, lambda s, u, side: steel if u < 0.07 else red)
        d = dirv(az, 0)
        b.lathe([(0, 0.0), (0.16, 0.0), (0.17, 0.05), (0.12, 0.14), (0, 0.16)], d * 1.68, Z, dark, seg=20)
        for side in (-1, 1):
            for k in range(11):
                z = 0.35 + k * 0.3
                if z > fle0(1.2) - 0.12:
                    continue
                p = fin.at(z, 1.2, side, 0.0)
                b.bolt(p, (fin.at(z, 1.2, side, 0.02) - p), 0.014, seam)
    CY = lambda u, z, o: V((math.cos(u / RB) * (Rz(z) + o), math.sin(u / RB) * (Rz(z) + o), z))
    for az, spans in ((0, [(1.56, 8.28)]), (90, [(1.56, 8.28)]), (180, [(1.56, 8.28)]), (270, [(1.56, 4.28), (5.76, 7.08), (8.02, 8.28)])):
        for za, zb_ in spans:  # longitudinal seams (broken round the hatch and the porthole on the camera side)
            b.path_on(CY, [(az * D2R * RB, za), (az * D2R * RB, zb_)], 0.0, 0.008, seam, seg=5, step=0.4)
    # cable raceway following the bulge, crew windows (big, thick bolted rims), hatch, aerials, pitot, umbilical plate
    ra = 45 * D2R * RB
    b.tube([CY(ra, z, 0.05) for z in frange(1.8, 8.1, 16)], 0.06, w, seg=8)
    for zc in (1.78, 8.12):
        b.cube(tuple(CY(ra, zc, 0.05)), (0.14, 0.18, 0.14), seam, rot=(0, 0, 45 * D2R))
    for az in (-90, 30, 150):
        u = az * D2R * RB
        hint = lambda p: V((p.x, p.y, 0))
        b.disc(CY, u, 7.55, 0, 0.3, glass, 0.006, hint, seg=40, nr=3)
        b.ring_on(CY, u, 7.55, 0.345, 0.345, 0.03, 0.065, rim, seg=10, n=44)
        b.ring_on(CY, u, 7.55, 0.3, 0.3, 0.012, 0.022, rim, seg=8, n=40)
        for k in range(10):
            a = TAU * (k + 0.5) / 10
            p = CY(u + 0.345 * math.cos(a), 7.55 + 0.345 * math.sin(a), 0.085)
            b.bolt(p, V((p.x, p.y, 0)), 0.018, steel)
    # raised bevelled hatch (camera side, on white between the seams): chamfered pillow panel, shut line, hinges, handle
    u = -90 * D2R * RB
    hu, v0, v1 = 0.4, 4.42, 5.62

    def rect_ring(du, dv, off, n=10):
        a0, a1, b0, b1 = u - hu - du, u + hu + du, v0 - dv, v1 + dv
        pts = [(a0 + (a1 - a0) * k / n, b0) for k in range(n)] + [(a1, b0 + (b1 - b0) * k / n) for k in range(n)]
        pts += [(a1 - (a1 - a0) * k / n, b1) for k in range(n)] + [(a0, b1 - (b1 - b0) * k / n) for k in range(n)]
        return [CY(p, q, off) for p, q in pts]

    b.decal(
        CY,
        [((u - hu + 0.03, v0 + 0.03), (u + hu - 0.03, v0 + 0.03), (u + hu - 0.03, v1 - 0.03), (u - hu + 0.03, v1 - 0.03))],
        dark,
        0.002,
        lambda p: V((p.x, p.y, 0)),
        6,
        6,
    )
    hz = (v0 + v1) / 2
    hpiv = CY(u - hu - 0.02, hz, 0.06)
    hatch = lib.part("hatch", pivot=tuple(hpiv), axis=axis_for((0, 0, 1), hpiv, CY(u, hz, 0.06), V((hpiv.x, hpiv.y, 0))), lo=0, hi=105)
    hatch.__enter__()  # 0 shut .. 1 swung open on its two hinge pins (the panel, its plates and the handle)
    b._orient(b.loft([rect_ring(0.04, 0.04, 0.003), rect_ring(0.0, 0.0, 0.045)], w, cap=False), lambda p: V((p.x, p.y, 0)))
    b.decal(CY, [((u - hu, v0), (u + hu, v0), (u + hu, v1), (u - hu, v1))], w, 0.045, lambda p: V((p.x, p.y, 0)), 10, 10)
    b.path_on(
        CY,
        [(u - hu - 0.07, v0 - 0.07), (u + hu + 0.07, v0 - 0.07), (u + hu + 0.07, v1 + 0.07), (u - hu - 0.07, v1 + 0.07)],
        0.0,
        0.012,
        dark,
        seg=5,
        loop=True,
        step=0.08,
    )
    for z in (v0 + 0.2, v1 - 0.2):
        p = CY(u - hu - 0.02, z, 0.06)
        b.plate(CY(u - hu + 0.08, z, 0.05), V((p.x, p.y, 0)), (0.06, 0.22, 0.02), steel)
    b.tube(
        [CY(u + hu - 0.12, hz - 0.14, 0.045), CY(u + hu - 0.12, hz - 0.14, 0.12), CY(u + hu - 0.12, hz + 0.14, 0.12), CY(u + hu - 0.12, hz + 0.14, 0.045)],
        0.022,
        steel,
        seg=8,
    )
    hatch.__exit__(None, None, None)
    for z in (v0 + 0.2, v1 - 0.2):  # hinge pins stay on the hull
        b.lathe([(0, -0.1), (0.035, -0.1), (0.035, 0.1), (0, 0.1)], CY(u - hu - 0.02, z, 0.06), Z, steel, seg=12)
    for az in (135, -135):
        d = dirv(az, 0)
        b.tube([d * 1.06 + Z * 8.9, d * 1.32 + Z * 9.45], 0.012, steel, seg=4)
        b.uvs(tuple(d * 1.32 + Z * 9.45), 0.025, steel, seg=6, rings=4)
    b.tube([V((0, 0, 10.97)), V((0, 0, 11.22))], 0.014, steel, seg=6)
    b.uvs((0, 0, 11.22), 0.024, red, seg=6, rings=4)
    d = dirv(180, 0)
    b.plate(d * (Rz(2.2) + 0.012) + Z * 2.2, d, (0.36, 0.48, 0.06), dark)
    return lib.join(P + [b.obj("rocket_parts")], "rocket")


AIR = {
    "plane_triplane_red": (
        biplane,
        dict(
            body="#b8211d",
            wing="#c4241f",
            cowl="#a51c18",
            cowl_metal=False,
            strut="#2a2a2c",
            wings=3,
            wheel_cover="#b8211d",
            roundel=("#000000", "#ffffff"),
            tags=["day", "sky", "golden"],
            what="red WW1 triplane (the Red Baron's), three red wings",
        ),
    ),
    "plane_biplane_green": (
        biplane,
        dict(
            body="#5a6534",
            wing="#6c7640",
            under="#d8cfa4",
            under_body=True,
            cowl="#c8cbd0",
            panel="#c3c7cc",
            rings=["#1d3f8c", "#ffffff", "#c8202a"],
            rudder=["#1d3f8c", "#ffffff", "#c8202a"],
            letter=("B", "#f1efe8"),
            wheel_cover="#e8e2cf",
            roundel=("#c8202a", "#1d3f8c"),
            tags=["day", "sky", "airfield"],
            what="olive British biplane with red-white-blue roundels",
        ),
    ),
    "plane_biplane_tan": (
        biplane,
        dict(
            body="#b59f6e",
            wing="#c4b07c",
            under="#ddd2ae",
            cowl="#b59f6e",
            cowl_metal=False,
            wheel_cover="#e8dfc6",
            rings=["#c8202a", "#ffffff", "#1d3f8c"],
            rudder=["#1d3f8c", "#ffffff", "#c8202a"],
            letter=("7", "#1c1c1e"),
            roundel=("#c8202a", "#1d3f8c"),
            tail="#1d3f8c",
            tags=["day", "sky", "sunset"],
            what="tan French biplane, tricolour roundels",
        ),
    ),
    "plane_biplane_blue": (
        biplane,
        dict(
            body="#2d4f86",
            wing="#e7d9a8",
            under="#e7d9a8",
            cowl="#c8cbd0",
            panel="#c3c7cc",
            strut="#d9cba0",
            rings=["#c8202a", "#1d3f8c", "#ffffff"],
            rudder=["#c8202a", "#ffffff", "#1d3f8c"],
            letter=("3", "#f1efe8"),
            wheel_cover="#e7d9a8",
            roundel=("#ffffff", "#c8202a"),
            tags=["day", "sky", "airshow"],
            what="blue and cream biplane",
        ),
    ),
    "capsule_vostok": (capsule, dict(body="#3e5838", tags=["space", "snow", "orbit"], what="round green space capsule with a porthole")),
    "capsule_scorched": (capsule, dict(body="#5a5f60", scorched=True, tags=["snow", "landing", "field"], what="landed capsule, scorched heat shield")),
    "rocket_white_red": (rocket, dict(body="#eef0f2", trim="#c42a22", tags=["launch", "space", "day"], what="white and red space rocket with fins")),
    "heli_red_white": (heli, dict(body="#d3352b", tags=["snow", "rescue", "day"], what="red rescue helicopter")),
    "bomber_silver": (bomber, dict(body="#c9cdd2", tags=["sky", "day", "airfield"], what="big silver four-engine bomber, US AIR FORCE")),
}


FAMILIES = {"air": AIR}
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
            print("OK", lib.LOG[-1])
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
