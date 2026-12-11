"""THINGS: a Blender model for EVERY parametric thing of library/environments/things.json, 3-4 variants each
(id blend/<kind>__<variant>). Engine: in the 'reel' look (look/style.ts) a thing of that kind is drawn with its Blender
model (variant picked by colour name / beat light), else the old procedural build.

Spec language v2 (2026-12 reel pass). A kind = a function returning a list of parts (nested lists are flattened); every
part is made by a constructor below and built into ONE fast bmesh (no operators), so a model carries hundreds of real
secondary parts and the whole family builds in under a minute:
  B(size, loc, role, b=bevel, s=segments, rot)      bevelled box (bmesh bevel; rounded smooth edges when s > 1)
  C(r, h, loc, role, ax, r2, seg, b)                 cylinder / frustum along ax ('z' 'x' '-x' 'y' '-y' or an euler), b = rim bevel
  L(profile, loc, role, ax, seg, sc, closed)         lathe [(r, z), ...]: turned legs, knobs, bottles, domes, bells (closed = ring)
  T(R, r, loc, role, ax, arc, sc)                    torus / ring / arc (handles, hoops, rims; sc flattens it into a band)
  Sp(r, loc, role, sc) / Ico(r, loc, role, sc)       uv sphere / faceted icosphere (lumps, coal, fruit)
  Rd(p1, p2, r, role, sq)                            round or square rod between two points
  Tu(points, r, role, n)                             swept tube along a Catmull-Rom curve (ropes, hoses, cords, wire)
  Poly(points2d, depth, loc, role, plane, b)         extruded outline ('xz' faces -Y, 'xy' lies flat, 'yz' side frame)
  Fan(R, h, loc, roles, n)                           umbrella / parasol canopy, panels alternating roles
  Sheet(w, d, nx, ny, fz, loc, role)                 cloth / tarp on the ground (height field)
  Dots(p1, p2, n, r, role, nrm) / Ring(c, ax, R, n)  rivet / screw / bolt-head rows and rings
  Tx(text, loc, size, role)                          raised text on the -Y face (only where the word is the point)
  G(parts, loc, rot, sc)                             group transform (rotate / move / scale a sub-assembly)
Macros (functions returning parts): handle, knob, screws, plate, drawer, door, hinge, turned_leg, legs4, planks, tyre,
spoked, bottle, can, bracket_corners, lumps_on, crate, sack, pot.
v3 (2026-12 reel pass 2) adds repeats and face-mounted detail: Arr (linear repeat), Rad (radial repeat), On (mount a -Y-face
sub-assembly on any face: '-y' '+x' '-x' '+y' '+z'), hexbolt / hexbolts, louvre (vent), fpanel (frame-and-panel side),
seam, outline (pressed-panel bead), badge (maker's plate). Carcass furniture gets panelled / pressed SIDES, because the
kit's camera sits at 3/4 and sees the +X face.
Roles: a b c x y z (e e.g.) = the variant palette; a finish per kind (FIN keys) or a full (hex, rough, metal[, emit, strength])
tuple; 'a2' / 'a3' = darker / lighter shade of 'a'; fixed roles in FIXED (w wood, m steel, ch chrome, k rubber, g dark glass,
gc pale glass, l lamp, ly soft glow, s screen, gd gold, pp paper ...). Geometry is built ONCE per kind and every variant
re-points the role materials. Front faces -Y (the kit camera). Model fitted to the things.json height.
  blender -b -P blender/gen_things.py -- [--only kinds] [--preview DIR] [--probe kind]   (--probe: which parts set the extents)
"""

import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bmesh
import bpy
import lib
from mathutils import Euler, Matrix, Vector

PI = math.pi

# ---------- materials ----------
FIN = {
    "paint": (0.38, 0.0),
    "gloss": (0.26, 0.0),
    "satin": (0.5, 0.0),
    "plastic": (0.42, 0.0),
    "fabric": (0.86, 0.0),
    "wood": (0.7, 0.0),
    "clay": (0.86, 0.0),
    "paper": (0.78, 0.0),
    "metal": (0.3, 0.9),
    "brass": (0.27, 0.95),
    "rubber": (0.86, 0.0),
    "glass": (0.07, 0.1),
    "steel": (0.4, 0.75),
    "powder": (0.9, 0.0),
    "foil": (0.3, 0.6),
}
FIXED = {
    "w": ("#8a5a34", 0.72),
    "wl": ("#b98a52", 0.7),
    "wd": ("#5a3a22", 0.7),
    "m": ("#b9bcc0", 0.28, 0.9),
    "ms": ("#62666d", 0.36, 0.85),
    "ch": ("#e4e6ea", 0.14, 1.0),
    "d": ("#26292d", 0.45, 0.15),
    "k": ("#161618", 0.86),
    "g": ("#1c2a38", 0.06, 0.3),
    "gc": ("#c4dde6", 0.06, 0.1),
    "l": ("#fff1c4", 0.3, 0.0, "#ffd27a", 3.0),
    "s": ("#bfe9f7", 0.3, 0.0, "#7fd6f0", 1.1),
    "wh": ("#f2f0ea", 0.45),
    "pp": ("#f3eee0", 0.8),
    "cash": ("#86a97c", 0.82),
    "gd": ("#d9a441", 0.26, 0.95),
    "br": ("#c9a44a", 0.3, 0.9),
    "cu": ("#c4683c", 0.3, 0.9),
    "cl": ("#b5673a", 0.88),
    "rp": ("#c9a46a", 0.9),
    "gr": ("#4f8a34", 0.72),
    "gr2": ("#36692a", 0.75),
    "rd": ("#c8302a", 0.38),
    "yl": ("#f1c232", 0.38),
    "yl2": ("#c99a22", 0.42),
    "bl": ("#2c5ea8", 0.38),
    "fi": ("#ffb050", 0.4, 0.0, "#ff7a1a", 4.0),
    "ash": ("#3a3634", 0.92),
    "soil": ("#5a3a24", 0.92),
    "pk": ("#f2a0a8", 0.45),
    "gy": ("#8a8d92", 0.6),
    "ink": ("#2a3040", 0.55),
    "ly": ("#fff6d8", 0.3, 0.0, "#ffe7a0", 1.4),
}


def role_mat(role, pal, fin):
    """palette role (hex -> finish of the kind, or a full (hex, rough, metal[, emit, strength]) tuple); derived roles
    'a2' / 'a3' = darker / lighter shade of palette role 'a' with its finish; anything else = FIXED"""
    v = pal.get(role)
    if v is None and role not in FIXED and len(role) >= 2 and role[-1] in "23" and (role[:-1] in pal or role[:-1] in FIXED):
        base, k = pal.get(role[:-1], FIXED.get(role[:-1])), (0.62 if role[-1] == "2" else 1.2)
        if isinstance(base, (tuple, list)):
            v = (shade(base[0], k),) + tuple(base[1:])
        else:
            v = shade(base, k)
            fin = dict(fin)
            fin.setdefault(role, fin.get(role[:-1], "paint"))
    if v is not None:
        if isinstance(v, (tuple, list)):
            return lib.mat(*matte(v))
        r, m = FIN[fin.get(role, "paint")]
        return lib.mat(*matte((v, r, m)))
    return lib.mat(*matte(FIXED[role]))


def matte(v):
    """reel pass 3 finish (art director: r8 / r4 props are matte toon with soft gradients): the kit gives every non-metal
    under roughness 0.6 a clear coat (code Model.tsx) = hard white hot spots on painted props. So paint / plastic / lamps
    go to >= 0.6 (no clear coat, soft broad sheen); real metal keeps its gloss but is clamped to >= 0.3 (blurred sky,
    no mirror flare); real glass (rough <= 0.12) stays the one shiny thing, clamped to >= 0.14"""
    v = tuple(v)
    hexc, r = v[0], v[1] if len(v) > 1 else 0.55
    m = v[2] if len(v) > 2 else 0.0
    if len(v) > 3 and v[3]:
        r = max(r, 0.6)
    elif r <= 0.12:
        r = max(r, 0.14)
    elif m >= 0.5:
        r = max(r, 0.3)
    else:
        r = max(r, 0.6)
    return (hexc, round(r, 3), m) + v[3:]


def shade(h, k):
    h = h.lstrip("#")
    return "#" + "".join(f"{max(0, min(255, int(int(h[i : i + 2], 16) * k))):02x}" for i in (0, 2, 4))


# ---------- spec language: constructors ----------
def B(size, loc, r, b=0.012, s=1, rot=(0, 0, 0)):
    return ("box", dict(size=size, loc=loc, r=r, b=b, s=s, rot=rot))


def HB(size, loc, r, b=0.012, s=1, t=0.02, ri="k"):
    """rounded box open at its front (-Y): the bevelled box keeps its rounded edges and lip, loses its flat front face and
    is made t thick inward (inner faces role ri) - a carcass you can put contents in"""
    return ("hbox", dict(size=size, loc=loc, r=r, b=b, s=s, t=t, ri=ri))


def C(rad, h, loc, r, ax="z", r2=None, seg=None, b=0.0):
    return ("cyl", dict(rad=rad, h=h, loc=loc, r=r, ax=ax, r2=r2, seg=seg, b=b))


def L(prof, loc, r, ax="z", seg=None, sc=(1, 1, 1), smooth=True, rot=None, closed=False, rf=None):
    """rf(j, k) -> role per side face (segment j, ring band k): mottled clay, soot streaks, painted bands on one lathe"""
    return ("lathe", dict(prof=prof, loc=loc, r=r, ax=ax, seg=seg, sc=sc, smooth=smooth, rot=rot, closed=closed, rf=rf))


def T(R, rr, loc, r, ax="z", seg=None, mseg=8, arc=None, sc=(1, 1, 1), rot=None):
    return ("tor", dict(R=R, rr=rr, loc=loc, r=r, ax=ax, seg=seg, mseg=mseg, arc=arc, sc=sc, rot=rot))


def Sp(rad, loc, r, sc=(1, 1, 1), seg=None, rings=None, rot=(0, 0, 0)):
    return ("sph", dict(rad=rad, loc=loc, r=r, sc=sc, seg=seg, rings=rings, rot=rot))


def Ico(rad, loc, r, sc=(1, 1, 1), sub=1, rot=(0, 0, 0), smooth=False):
    return ("ico", dict(rad=rad, loc=loc, r=r, sc=sc, sub=sub, rot=rot, smooth=smooth))


def Rd(p1, p2, rad, r, seg=8, sq=False):
    return ("rod", dict(p1=p1, p2=p2, rad=rad, r=r, seg=seg, sq=sq))


def Tu(pts, rad, r, n=4, mseg=8, closed=False):
    return ("tube", dict(pts=pts, rad=rad, r=r, n=n, mseg=mseg, closed=closed))


def Poly(pts, depth, loc, r, plane="xz", b=0.0):
    return ("poly", dict(pts=pts, depth=depth, loc=loc, r=r, plane=plane, b=b))


def Fan(R, h, loc, roles, n=8, sc=(1, 1, 1), droop=0.05, thick=0.02):
    return ("fan", dict(R=R, h=h, loc=loc, roles=roles, n=n, sc=sc, droop=droop, thick=thick))


def Sheet(w, d, nx, ny, fz, loc, r, thick=0.01):
    return ("sheet", dict(w=w, d=d, nx=nx, ny=ny, fz=fz, loc=loc, r=r, thick=thick))


def Dots(p1, p2, n, rad, r, nrm=(0, -1, 0)):
    return ("dots", dict(p1=p1, p2=p2, n=n, rad=rad, r=r, nrm=nrm))


def Ring(c, ax, R, n, rad, r, a0=0.0, a1=2 * PI):
    return ("ring", dict(c=c, ax=ax, R=R, n=n, rad=rad, r=r, a0=a0, a1=a1))


def Tx(text, loc, size, r, depth=0.006, rot=(PI / 2, 0, 0), res=None):
    return ("txt", dict(text=text, loc=loc, size=size, r=r, depth=depth, rot=rot, res=res))


def G(parts, loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    return ("grp", dict(parts=parts, loc=loc, rot=rot, sc=sc))


def Part(name, parts, pivot=(0, 0, 0), axis=(0, 0, 1), kind="hinge", lo=0.0, hi=90.0, group=None, radius=None):
    """a movable part (blender/PARTS.md): everything built inside is its own node. pivot/axis are in the current frame
    (a G() around it moves them too); a repeated name gets _2, _3 ..; hinge 0 = as built .. 1 = hi deg, turn = deg,
    slide = 0..1 x hi metres, spin = turns"""
    return ("part", dict(name=name, parts=parts, pivot=pivot, axis=axis, kind=kind, lo=lo, hi=hi, group=group, radius=radius))


def mx(loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1)):
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*sc, 1))


AXR = {"z": (0, 0, 0), "-z": (PI, 0, 0), "x": (0, PI / 2, 0), "-x": (0, -PI / 2, 0), "y": (-PI / 2, 0, 0), "-y": (PI / 2, 0, 0)}


def nseg(r):
    return max(8, min(40, int(8 + r * 90)))


def catmull(pts, n=4, closed=False):
    P = [Vector(p) for p in pts]
    if len(P) < 3 or n <= 1:
        return P
    out = []
    m = len(P)
    rng = range(m) if closed else range(m - 1)
    for i in rng:
        p0 = P[(i - 1) % m] if closed else P[max(i - 1, 0)]
        p1, p2 = P[i], P[(i + 1) % m]
        p3 = P[(i + 2) % m] if closed else P[min(i + 2, m - 1)]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not closed:
        out.append(P[-1])
    return out


# ---------- builder: everything into one bmesh ----------
class Build:
    def __init__(self):
        self.b = lib.Bm()
        self.M = Matrix.Identity(4)
        self.k = 1.0
        self.extra = []
        self.ph = {}

    @property
    def bm(self):  # inside a lib.part block this is that part's own bmesh (lib.Bm routes it)
        return self.b.bm

    def op_part(self, name, parts, pivot, axis, kind, lo, hi, group, radius):
        base = lib._pname(name)
        used = {q["name"] for q in lib.PARTS}
        nm, n = base, 2
        while nm in used:
            nm, n = f"{base}_{n}", n + 1
        m3 = self.M.to_3x3()
        ax = m3 @ Vector(axis)
        if kind != "slide" and m3.determinant() < 0:  # a mirrored frame turns the other way about the mapped axis
            ax = -ax
        with lib.part(
            nm,
            kind=kind,
            pivot=tuple(self.M @ Vector(pivot)),
            axis=tuple(ax),
            lo=lo,
            hi=hi * self.k if kind == "slide" else hi,
            group=group or base.split("_")[0],
            radius=radius * self.k if radius else None,
        ):
            self.run(parts)

    def mat(self, role):
        if role not in self.ph:
            self.ph[role] = bpy.data.materials.new("R_" + role)
        return self.ph[role]

    def mi(self, role):
        return self.b._mi(self.mat(role))

    def run(self, parts):
        for p in parts:
            if p is None:
                continue
            if isinstance(p, list):
                self.run(p)
                continue
            op, kw = p
            getattr(self, "op_" + op)(**kw)

    def _paint(self, fs, role, smooth):
        i = self.mi(role)
        for f in fs:
            f.material_index = i
            f.smooth = smooth

    def _faces(self, vs):
        return {f for v in vs for f in v.link_faces}

    # -- primitives --
    def op_box(self, size, loc, r, b, s, rot):
        M = self.M @ mx(loc, rot, size)
        vs = bmesh.ops.create_cube(self.bm, size=1.0, matrix=M)["verts"]
        fs = self._faces(vs)
        self._paint(fs, r, False)
        for f in fs:
            f.normal_update()
        b = min(b, 0.42 * min(size)) * self.k
        if b > 2e-4:
            es = list({e for v in vs for e in v.link_edges})
            out = bmesh.ops.bevel(self.bm, geom=es, offset=b, offset_type="OFFSET", segments=s, profile=0.5, affect="EDGES", clamp_overlap=True)
            self._paint(out["faces"], r, s > 1)

    def op_hbox(self, size, loc, r, b, s, t, ri):
        bm = self.bm
        M = self.M @ mx(loc, (0, 0, 0), size)
        vs = bmesh.ops.create_cube(bm, size=1.0, matrix=M)["verts"]
        fs = self._faces(vs)
        self._paint(fs, r, False)
        es = list({e for v in vs for e in v.link_edges})
        out = bmesh.ops.bevel(
            bm, geom=es, offset=min(b, 0.42 * min(size)) * self.k, offset_type="OFFSET", segments=s, profile=0.5, affect="EDGES", clamp_overlap=True
        )
        self._paint(out["faces"], r, s > 1)
        comp, stack = {out["faces"][0]}, [out["faces"][0]]  # this box's faces (connected component)
        while stack:
            f = stack.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g not in comp:
                        comp.add(g)
                        stack.append(g)
        fwd = self.M.to_3x3() @ Vector((0, -1, 0))
        fwd.normalize()
        for f in comp:
            f.normal_update()
        bmesh.ops.delete(bm, geom=[f for f in comp if f.normal.dot(fwd) > 0.999], context="FACES_ONLY")
        rest = [f for f in comp if f.is_valid]
        new = [g for g in bmesh.ops.solidify(bm, geom=rest, thickness=t * self.k)["geom"] if isinstance(g, bmesh.types.BMFace)]
        self._paint(new, ri, s > 1)

    def op_cyl(self, rad, h, loc, r, ax, r2, seg, b):
        seg = seg or nseg(max(rad, r2 or 0))
        rot = AXR[ax] if isinstance(ax, str) else ax
        M = self.M @ mx(loc, rot)
        vs = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=rad, radius2=rad if r2 is None else r2, depth=h, matrix=M)[
            "verts"
        ]
        fs = self._faces(vs)
        i = self.mi(r)
        for f in fs:
            f.material_index = i
            f.smooth = len(f.verts) == 4
            f.normal_update()
        b = min(b, 0.45 * h, 0.45 * min(rad, r2 if r2 else rad)) * self.k
        if b > 2e-4:
            es = [e for e in {e for v in vs for e in v.link_edges} if any(len(f.verts) > 4 for f in e.link_faces)]
            out = bmesh.ops.bevel(self.bm, geom=es, offset=b, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
            self._paint(out["faces"], r, True)

    def op_lathe(self, prof, loc, r, ax, seg, sc, smooth, rot, closed, rf=None):
        seg = seg or nseg(max(p[0] for p in prof))
        M = self.M @ mx(loc, rot if rot is not None else (AXR[ax] if isinstance(ax, str) else ax), sc)
        bm = self.bm
        rings = []
        for rr, z in prof:
            if rr <= 1e-6:
                rings.append([bm.verts.new(M @ Vector((0, 0, z)))])
            else:
                rings.append([bm.verts.new(M @ Vector((rr * math.cos(2 * PI * j / seg), rr * math.sin(2 * PI * j / seg), z))) for j in range(seg)])
        i = self.mi(r)
        for kb, (a, c) in enumerate(zip(rings, rings[1:] + ([rings[0]] if closed else []))):
            if len(a) == 1 and len(c) == 1:
                continue
            for j in range(seg):
                jn = (j + 1) % seg
                if rf:
                    i = self.mi(rf(j, kb))
                if len(a) == 1:
                    f = bm.faces.new((a[0], c[j], c[jn]))
                elif len(c) == 1:
                    f = bm.faces.new((a[j], a[jn], c[0]))
                else:
                    f = bm.faces.new((a[j], a[jn], c[jn], c[j]))
                f.material_index = i
                f.smooth = smooth
        i = self.mi(r)
        for ring in (rings[0], rings[-1]) if not closed else ():
            if len(ring) > 2:
                f = bm.faces.new(ring)
                f.material_index = i
                f.smooth = False
        # crisp creases where the profile turns hard (lips, steps)
        for kq in range(1, len(prof) - 1):
            if len(rings[kq]) < 3:
                continue
            d1 = Vector((prof[kq][0] - prof[kq - 1][0], prof[kq][1] - prof[kq - 1][1]))
            d2 = Vector((prof[kq + 1][0] - prof[kq][0], prof[kq + 1][1] - prof[kq][1]))
            if d1.length > 1e-6 and d2.length > 1e-6 and d1.angle(d2) > math.radians(50):
                ring = rings[kq]
                for j in range(seg):
                    e = bm.edges.get((ring[j], ring[(j + 1) % seg]))
                    if e:
                        e.smooth = False

    def op_tor(self, R, rr, loc, r, ax, seg, mseg, arc, sc, rot):
        seg = seg or max(12, min(48, int(12 + R * 60)))
        M = self.M @ mx(loc, rot if rot is not None else (AXR[ax] if isinstance(ax, str) else ax), sc)
        bm = self.bm
        a0, a1 = arc if arc else (0.0, 2 * PI)
        closed = arc is None
        n = seg if closed else max(3, int(seg * (a1 - a0) / (2 * PI)) + 1)
        rows = []
        for j in range(n):
            a = a0 + (a1 - a0) * j / (n if closed else n - 1)
            ca, sa = math.cos(a), math.sin(a)
            rows.append(
                [
                    bm.verts.new(
                        M @ Vector(((R + rr * math.cos(2 * PI * q / mseg)) * ca, (R + rr * math.cos(2 * PI * q / mseg)) * sa, rr * math.sin(2 * PI * q / mseg)))
                    )
                    for q in range(mseg)
                ]
            )
        i = self.mi(r)
        pairs = list(zip(rows, rows[1:] + ([rows[0]] if closed else [])))
        for ra, rb_ in pairs:
            for q in range(mseg):
                f = bm.faces.new((ra[q], ra[(q + 1) % mseg], rb_[(q + 1) % mseg], rb_[q]))
                f.material_index = i
                f.smooth = True
        if not closed:
            for ring in (rows[0], rows[-1]):
                f = bm.faces.new(ring)
                f.material_index = i
                f.smooth = False

    def op_sph(self, rad, loc, r, sc, seg, rings, rot):
        seg = seg or max(8, min(32, int(8 + rad * 60)))
        rings = rings or max(5, seg // 2)
        vs = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=self.M @ mx(loc, rot, [rad * s for s in sc]))["verts"]
        self._paint(self._faces(vs), r, True)

    def op_ico(self, rad, loc, r, sc, sub, rot, smooth):
        vs = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0, matrix=self.M @ mx(loc, rot, [rad * s for s in sc]))["verts"]
        self._paint(self._faces(vs), r, smooth)

    def op_rod(self, p1, p2, rad, r, seg, sq):
        a, c = self.M @ Vector(p1), self.M @ Vector(p2)
        d = c - a
        if d.length < 1e-6:
            return
        q = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        rr = rad * self.k
        if sq:
            vs = bmesh.ops.create_cube(self.bm, size=1.0, matrix=Matrix.Translation((a + c) / 2) @ q @ Matrix.Diagonal((rr * 2, rr * 2, d.length, 1)))["verts"]
            self._paint(self._faces(vs), r, False)
        else:
            vs = bmesh.ops.create_cone(
                self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=rr, radius2=rr, depth=d.length, matrix=Matrix.Translation((a + c) / 2) @ q
            )["verts"]
            fs = self._faces(vs)
            i = self.mi(r)
            for f in fs:
                f.material_index = i
                f.smooth = len(f.verts) == 4

    def op_tube(self, pts, rad, r, n, mseg, closed):
        P = [self.M @ p for p in catmull(pts, n, closed)]
        if closed:
            P = P + [P[0]]
        if len(P) < 2:
            return
        rr = rad * self.k
        bm = self.bm
        tans = []
        for j in range(len(P)):
            t = P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)]
            tans.append(t.normalized() if t.length > 1e-9 else Vector((0, 0, 1)))
        nrm = tans[0].orthogonal().normalized()
        rings = []
        for j, p in enumerate(P):
            if j:
                rq = tans[j - 1].rotation_difference(tans[j])
                nrm = (rq @ nrm).normalized()
            bnm = tans[j].cross(nrm).normalized()
            rings.append([bm.verts.new(p + (nrm * math.cos(2 * PI * q / mseg) + bnm * math.sin(2 * PI * q / mseg)) * rr) for q in range(mseg)])
        i = self.mi(r)
        for ra, rb_ in zip(rings, rings[1:]):
            for q in range(mseg):
                f = bm.faces.new((ra[q], ra[(q + 1) % mseg], rb_[(q + 1) % mseg], rb_[q]))
                f.material_index = i
                f.smooth = True
        if not closed:
            for ring in (rings[0], rings[-1]):
                f = bm.faces.new(ring)
                f.material_index = i
                f.smooth = False

    def op_poly(self, pts, depth, loc, r, plane, b):
        if plane == "xz":
            to3 = lambda u, v, w: Vector((u, w, v))
        elif plane == "xy":
            to3 = lambda u, v, w: Vector((u, v, w))
        else:  # 'yz': outline in the side plane, extruded along X
            to3 = lambda u, v, w: Vector((w, u, v))
        M = self.M @ mx(loc)
        bm = self.bm
        fr = [bm.verts.new(M @ to3(u, v, -depth / 2)) for u, v in pts]
        bk = [bm.verts.new(M @ to3(u, v, depth / 2)) for u, v in pts]
        fs = [bm.faces.new(fr), bm.faces.new(list(reversed(bk)))]
        n = len(pts)
        for j in range(n):
            fs.append(bm.faces.new((fr[j], bk[j], bk[(j + 1) % n], fr[(j + 1) % n])))
        self._paint(fs, r, False)
        for f in fs:
            f.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=fs)
        b = min(b, depth * 0.45) * self.k
        if b > 2e-4:
            es = list({e for f in fs for e in f.edges})
            out = bmesh.ops.bevel(bm, geom=es, offset=b, offset_type="OFFSET", segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
            self._paint(out["faces"], r, False)

    def op_fan(self, R, h, loc, roles, n, sc, droop, thick):
        """umbrella / parasol canopy: n panels alternating roles, apex at loc + h, rim radius R (scaled sc), closed shell"""
        bm = self.bm
        M = self.M @ mx(loc, (0, 0, 0), sc)
        k = 3
        prof = [(R * t, h * (1 - t**1.6) - droop * t**4) for t in (0.0, 0.35, 0.7, 1.0)]
        for j in range(n):
            role = roles[j % len(roles)]
            i = self.mi(role)
            angs = [2 * PI * (j + q / k) / n for q in range(k + 1)]
            top = [[bm.verts.new(M @ Vector((rr * math.cos(a), rr * math.sin(a), z))) for a in angs] for rr, z in prof]
            bot = [[bm.verts.new(M @ Vector((rr * math.cos(a), rr * math.sin(a), z - thick))) for a in angs] for rr, z in prof]
            fs = []
            for layer, rev in ((top, False), (bot, True)):
                for ra, rb_ in zip(layer, layer[1:]):
                    for q in range(k):
                        quad = (ra[q], ra[q + 1], rb_[q + 1], rb_[q])
                        fs.append(bm.faces.new(tuple(reversed(quad)) if rev else quad))
            for q in range(k):  # rim strip
                fs.append(bm.faces.new((top[-1][q], top[-1][q + 1], bot[-1][q + 1], bot[-1][q])))
            for side in (0, k):  # panel side walls
                for ra, rb_ in zip(range(len(prof)), range(1, len(prof))):
                    fs.append(bm.faces.new((top[ra][side], bot[ra][side], bot[rb_][side], top[rb_][side])))
            for f in fs:
                f.material_index = i
                f.smooth = True
            bmesh.ops.remove_doubles(bm, verts=[v for row in top + bot for v in row], dist=1e-6)

    def op_sheet(self, w, d, nx, ny, fz, loc, r, thick):
        """cloth / tarp lying on the ground: height field fz(u, v) (u, v in -1..1), closed underneath by one flat face"""
        bm = self.bm
        M = self.M @ mx(loc)
        z0 = (M @ Vector((0, 0, 0))).z
        top = [
            [bm.verts.new(M @ Vector((w / 2 * (2 * i / nx - 1), d / 2 * (2 * j / ny - 1), thick + fz(2 * i / nx - 1, 2 * j / ny - 1)))) for i in range(nx + 1)]
            for j in range(ny + 1)
        ]
        fs = []
        for j in range(ny):
            for i in range(nx):
                fs.append(bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i])))
        edge = (
            [(0, i) for i in range(nx + 1)]
            + [(j, nx) for j in range(1, ny + 1)]
            + [(ny, i) for i in range(nx - 1, -1, -1)]
            + [(j, 0) for j in range(ny - 1, 0, -1)]
        )
        bot = [bm.verts.new((top[j][i].co.x, top[j][i].co.y, z0)) for j, i in edge]
        n = len(edge)
        for q in range(n):
            (j0, i0), (j1, i1) = edge[q], edge[(q + 1) % n]
            fs.append(bm.faces.new((top[j0][i0], bot[q], bot[(q + 1) % n], top[j1][i1])))
        self._paint(fs, r, True)
        f = bm.faces.new(list(reversed(bot)))
        self._paint([f], r, False)

    def op_dots(self, p1, p2, n, rad, r, nrm):
        rot = Vector(nrm).to_track_quat("Z", "Y").to_euler()
        for j in range(n):
            t = (j + 0.5) / n
            p = Vector(p1).lerp(Vector(p2), t)
            vs = bmesh.ops.create_uvsphere(self.bm, u_segments=6, v_segments=3, radius=1.0, matrix=self.M @ mx(p, rot, (rad, rad, rad * 0.55)))["verts"]
            self._paint(self._faces(vs), r, True)

    def op_ring(self, c, ax, R, n, rad, r, a0, a1):
        R0 = mx(c, AXR[ax])
        full = abs(a1 - a0 - 2 * PI) < 1e-6
        for j in range(n):
            a = a0 + (a1 - a0) * ((j / n) if full else (j / max(n - 1, 1)))
            p = R0 @ Vector((R * math.cos(a), R * math.sin(a), 0))
            nrm = R0.to_3x3() @ Vector((0, 0, 1))
            vs = bmesh.ops.create_uvsphere(
                self.bm, u_segments=6, v_segments=3, radius=1.0, matrix=self.M @ mx(p, nrm.to_track_quat("Z", "Y").to_euler(), (rad, rad, rad * 0.55))
            )["verts"]
            self._paint(self._faces(vs), r, True)

    def op_txt(self, text, loc, size, r, depth, rot, res=None):
        bpy.ops.object.text_add(location=loc, rotation=rot)
        t = bpy.context.object
        t.data.body, t.data.size, t.data.extrude = text, size, depth
        if res:
            t.data.resolution_u = res
        t.data.align_x, t.data.align_y = "CENTER", "CENTER"
        bpy.ops.object.convert(target="MESH")
        t = bpy.context.object
        t.data.materials.append(self.mat(r))
        t.matrix_world = self.M @ t.matrix_world
        self.extra.append(t)

    def op_grp(self, parts, loc, rot, sc):
        M0, k0 = self.M, self.k
        self.M = self.M @ mx(loc, rot, (sc, sc, sc))
        self.k = k0 * sc
        self.run(parts)
        self.M, self.k = M0, k0

    def finish(self):
        o = self.b.obj("thing")
        objs = [o] + self.extra
        if len(objs) > 1:
            o = lib.join(objs, "thing")
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        return o


# ---------- macros (functions returning parts) ----------
def handle(x, y, z, w, r="m", vertical=False, stand=0.035, rad=0.012):
    """pull handle on a face at plane y (front = -Y): bar + two stand-offs"""
    if vertical:
        p1, p2 = (x, y - stand, z - w / 2), (x, y - stand, z + w / 2)
    else:
        p1, p2 = (x - w / 2, y - stand, z), (x + w / 2, y - stand, z)
    return [Rd(p1, p2, rad, r, seg=8), Rd((p1[0], y, p1[2]), p1, rad * 0.9, r, seg=6), Rd((p2[0], y, p2[2]), p2, rad * 0.9, r, seg=6)]


def knob(x, y, z, rad, r="m", ax="-y"):
    return L(
        [(rad * 0.45, 0), (rad * 0.5, rad * 0.35), (rad * 0.95, rad * 0.6), (rad, rad * 0.85), (rad * 0.75, rad * 1.15), (0, rad * 1.22)],
        (x, y, z),
        r,
        ax=ax,
        seg=10,
    )


def screws(x, y, z, w, h, rad=0.008, r="m", inset=0.022):
    return [Dots((xx, y, zz), (xx, y, zz), 1, rad, r) for xx in (x - w / 2 + inset, x + w / 2 - inset) for zz in (z - h / 2 + inset, z + h / 2 - inset)]


def plate(x, y, z, w, h, r="wh", rb="gd", t=0.008, scr="m", text=None, tr="k", ts=None):
    """raised label plate on the face at plane y: border plate, inner plate, four screws, optional text"""
    P = [B((w, t, h), (x, y - t / 2, z), rb, b=t * 0.4, s=1)]
    P.append(B((w * 0.86, t, h * 0.76 if h > 0.06 else h * 0.6), (x, y - t * 0.9, z), r, b=t * 0.3, s=1))
    if scr and w > 0.08:
        P += screws(x, y - t, z, w, h, rad=min(w, h) * 0.07, r=scr, inset=min(w, h) * 0.12)
    if text:
        P.append(Tx(text, (x, y - t * 1.6, z), ts or h * 0.45, tr, depth=t * 0.4))
    return P


def drawer(x, y, z, w, h, r, hr="m", t=0.024, card=None, hw=None, out=0.28, part=True, fill="pp", recess=True):
    """drawer front proud of a carcass face at plane y: rounded front + pull handle (+ brass card holder). part: the
    front and a drawer box behind it (light wood sides, back and bottom, papers inside) are slide part 'drawer' (0 shut
    .. 1 = out m pulled toward -Y); a dark opening plate on the carcass face shows behind it"""
    P = [B((w - 0.016, t, h - 0.016), (x, y - t / 2, z), r, b=min(0.012, t * 0.4), s=2)]
    P += handle(x, y - t, z + (h * 0.12 if card else 0), hw or min(w * 0.42, 0.16), hr, rad=0.009, stand=0.028)
    if card:
        P.append(B((min(w * 0.3, 0.09), 0.006, h * 0.22), (x, y - t - 0.003, z - h * 0.22), card, b=0.002))
    if not part:
        return P
    dd, bh = out + 0.02, max(0.025, h * 0.5)
    z0 = z - h / 2 + 0.02
    zb = z0 + bh / 2
    P += [
        B((w - 0.07, dd, 0.01), (x, y + dd / 2, z0 + 0.005), "wl", b=0),
        B((0.012, dd, bh), (x - w / 2 + 0.041, y + dd / 2, zb), "wl", b=0.002),
        B((0.012, dd, bh), (x + w / 2 - 0.041, y + dd / 2, zb), "wl", b=0.002),
        B((w - 0.094, 0.012, bh), (x, y + dd - 0.006, zb), "wl", b=0.002),
    ]
    if fill and bh > 0.05:
        P.append(B((min(w * 0.55, 0.3), dd * 0.7, 0.012), (x + w * 0.06, y + dd * 0.5, z0 + 0.016), fill, b=0.002, rot=(0, 0, 0.06)))
    rc = [B((w - 0.03, 0.003, h - 0.03), (x, y - 0.0015, z), "k", b=0)] if recess else []
    return rc + [Part("drawer", P, pivot=(x, y, z), axis=(0, -1, 0), kind="slide", hi=out)]


def hinge(x, y, z, h, r="m", rad=0.014):
    return [
        C(rad, h, (x, y - rad * 0.6, z), r, seg=10, b=0.003),
        C(rad * 0.55, h * 0.12, (x, y - rad * 0.6, z + h / 2 + h * 0.06), r, seg=8),
        B((rad * 1.6, 0.004, h * 0.9), (x + rad * 1.4, y - 0.002, z), r, b=0.001),
    ]


def door(x, y, z, w, h, r, hr="m", side=1, t=0.024, panel=True, rp=None, hinges="m", hand="bar", part=True, recess=True, extra=(), open_=100):
    """cabinet door proud of a carcass face: slab + raised inner panel + handle at the free edge + two hinges at the other.
    part: hinge part 'door' about its hinge edge on the front face (0 shut .. 1 open 'open_' deg, swings out); extra =
    more geometry that rides on the door; recess = a dark opening plate on the carcass face behind it (solid carcass)"""
    P = [B((w - 0.014, t, h - 0.014), (x, y - t / 2, z), r, b=min(0.01, t * 0.4), s=2)]
    if panel and w > 0.18 and h > 0.18:
        P.append(B((w - 0.1, 0.012, h - 0.1), (x, y - t - 0.004, z), rp or r, b=0.008, s=2))
    hx = x + side * (w / 2 - 0.05)
    if hand == "bar":
        P += handle(hx, y - t, z, min(h * 0.3, 0.2), hr, vertical=True, rad=0.009, stand=0.028)
    elif hand == "knob":
        P.append(knob(hx, y - t, z, 0.022, hr))
    H = []
    if hinges:
        for zz in (z - h * 0.36, z + h * 0.36):
            H += hinge(x - side * (w / 2 - 0.004), y - t * 0.2, zz, min(0.08, h * 0.12), hinges)
    P += list(extra)
    if not part:
        return P + H
    pv = (x - side * (w / 2 - 0.007), y - t, z)
    rc = [B((w - 0.03, 0.003, h - 0.03), (x, y - 0.0015, z), "k", b=0)] if recess else []
    return rc + [Part("door", P + H, pivot=pv, axis=(0, 0, -side), hi=open_)]


def shell(w, d, h, loc, r, t=0.02, ri="k", b=0.008):
    """open-fronted carcass (front = -Y): back, sides, top and bottom walls t thick + a lining on the inside of the back"""
    x, y, z = loc
    return [
        B((w, t, h), (x, y + d / 2 - t / 2, z), r, b=b),
        B((t, d, h), (x - w / 2 + t / 2, y, z), r, b=b),
        B((t, d, h), (x + w / 2 - t / 2, y, z), r, b=b),
        B((w - 2 * t, d - t, t), (x, y - t / 2, z - h / 2 + t / 2), r, b=b / 2),
        B((w - 2 * t, d - t, t), (x, y - t / 2, z + h / 2 - t / 2), r, b=b / 2),
        B((w - 2 * t, 0.004, h - 2 * t), (x, y + d / 2 - t - 0.002, z), ri, b=0),
    ]


def turned_leg(x, y, z0, z1, rad, r, foot=None):
    """lathe-turned leg from z0 up to z1"""
    h = z1 - z0
    prof = [
        (rad * 0.7, 0),
        (rad * 0.85, h * 0.03),
        (rad * 0.8, h * 0.08),
        (rad * 0.55, h * 0.18),
        (rad * 0.7, h * 0.42),
        (rad * 0.95, h * 0.5),
        (rad * 0.7, h * 0.58),
        (rad * 0.62, h * 0.8),
        (rad * 0.9, h * 0.84),
        (rad, h * 0.88),
        (rad, h),
    ]
    P = [L(prof, (x, y, z0), r, seg=12)]
    if foot:
        P.append(C(rad * 0.95, 0.02, (x, y, z0 + 0.01), foot, seg=12, b=0.004))
    return P


def legs4(w, d, z0, z1, rad, r, turned=True, foot=None, sq=False):
    P = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            if turned:
                P += turned_leg(sx * w / 2, sy * d / 2, z0, z1, rad, r, foot)
            else:
                P.append(
                    B((rad * 2, rad * 2, z1 - z0), (sx * w / 2, sy * d / 2, (z0 + z1) / 2), r, b=rad * 0.25, s=1)
                    if sq
                    else C(rad, z1 - z0, (sx * w / 2, sy * d / 2, (z0 + z1) / 2), r, seg=12, b=0.004)
                )
    return P


def planks(w, d, z, t, r, n, along="x", gap=0.008, x0=0.0, y0=0.0, b=0.006, r2=None):
    """n boards with gaps making a w x d top (boards run along X, or along Y)"""
    P = []
    if along == "x":
        pw = (d - gap * (n - 1)) / n
        for j in range(n):
            P.append(B((w, pw, t), (x0, y0 - d / 2 + pw / 2 + j * (pw + gap), z), r2 if (r2 and j % 2) else r, b=b, s=1))
    else:
        pw = (w - gap * (n - 1)) / n
        for j in range(n):
            P.append(B((pw, d, t), (x0 - w / 2 + pw / 2 + j * (pw + gap), y0, z), r2 if (r2 and j % 2) else r, b=b, s=1))
    return P


def tyre(rad, w, loc, ax="y", rub="k", rim="m", hub="ch", bolts=5, rimc=None, seg=24):
    """car-style wheel, axle along ax (y = sides): rounded rubber tyre, painted rim dish, hub cap, bolt ring"""
    _x, y, _z = loc
    _rot = AXR[ax]
    out = 1 if (ax == "y" and y >= 0) or ax == "-y" else -1
    prof = [
        (rad * 0.62, -w / 2),
        (rad * 0.86, -w / 2),
        (rad * 0.97, -w * 0.42),
        (rad, -w * 0.2),
        (rad, w * 0.2),
        (rad * 0.97, w * 0.42),
        (rad * 0.86, w / 2),
        (rad * 0.62, w / 2),
    ]
    P = [L(prof, loc, rub, ax=ax, seg=seg)]
    # tread band
    P.append(T(rad * 0.995, w * 0.08, loc, rub, ax=ax, seg=seg, mseg=4))
    P.append(C(rad * 0.64, w * 0.82, loc, rimc or rim, ax=ax, seg=max(12, seg - 4), b=0.01))
    off = Vector((0, out * w * 0.43, 0)) if ax in ("y", "-y") else Vector((out * w * 0.43, 0, 0))
    hl = Vector(loc) + off
    P.append(
        L(
            [(rad * 0.3, 0), (rad * 0.28, rad * 0.06), (rad * 0.18, rad * 0.12), (0, rad * 0.14)],
            tuple(hl),
            hub,
            ax=("y" if out > 0 else "-y") if ax in ("y", "-y") else ax,
            seg=14,
        )
    )
    if bolts:
        P.append(Ring(tuple(hl), "y" if out > 0 else "-y", rad * 0.38, bolts, rad * 0.04, hub))
    return [
        Part(
            "wheel",
            P,
            pivot=loc,
            axis={"y": (0, 1, 0), "-y": (0, 1, 0), "x": (1, 0, 0), "-x": (1, 0, 0)}.get(ax, (0, 0, 1)),
            kind="spin",
            group="wheel",
            radius=rad,
        )
    ]


def bottle(x, y, z, h, rad, rg, rl=None, rc="m", kind="wine"):
    """glass bottle standing at (x, y, z): lathe body, label band, cap"""
    if kind == "wine":
        prof = [
            (0, 0),
            (rad * 0.9, 0),
            (rad, h * 0.04),
            (rad, h * 0.6),
            (rad * 0.85, h * 0.7),
            (rad * 0.4, h * 0.8),
            (rad * 0.36, h * 0.93),
            (rad * 0.42, h * 0.95),
            (0.0, h * 0.95),
        ]
    elif kind == "jar":
        prof = [(0, 0), (rad * 0.92, 0), (rad, h * 0.06), (rad, h * 0.78), (rad * 0.82, h * 0.86), (rad * 0.78, h * 0.92), (0, h * 0.92)]
    else:  # apothecary / squat
        prof = [(0, 0), (rad * 0.92, 0), (rad, h * 0.05), (rad, h * 0.55), (rad * 0.7, h * 0.68), (rad * 0.45, h * 0.74), (rad * 0.45, h * 0.9), (0, h * 0.9)]
    P = [L(prof, (x, y, z), rg, seg=12)]
    if rl:
        P.append(C(rad * 1.02, h * 0.3, (x, y, z + h * (0.32 if kind == "wine" else 0.42)), rl, seg=12))
    if kind == "jar":
        P.append(C(rad * 0.86, h * 0.1, (x, y, z + h * 0.95), rc, seg=12, b=0.004))
    else:
        P.append(C(rad * 0.47, h * 0.08, (x, y, z + h * 0.95), rc, seg=10, b=0.003))
    return P


def can(x, y, z, h, rad, r, rt="m"):
    return [
        L([(0, 0), (rad * 0.88, 0), (rad, h * 0.06), (rad, h * 0.9), (rad * 0.85, h * 0.98), (0, h * 0.98)], (x, y, z), r, seg=12),
        T(rad * 0.84, rad * 0.06, (x, y, z + h * 0.98), rt, seg=12, mseg=4),
    ]


def bracket_corners(w, d, z0, z1, r, sz=0.07, t=0.008, rv="m"):
    """L-shaped metal corner straps on the 4 vertical edges, top and bottom, with rivets"""
    P = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for zz in (z0 + sz / 2, z1 - sz / 2):
                cx, cy = sx * (w / 2 + t / 2), sy * (d / 2 + t / 2)
                P.append(B((t, sz, sz), (cx, sy * (d / 2 - sz / 2 + t), zz), r, b=0.002))
                P.append(B((sz, t, sz), (sx * (w / 2 - sz / 2 + t), cy, zz), r, b=0.002))
                P.append(
                    Dots((cx + sx * t * 0.4, sy * (d / 2 - sz * 0.45), zz), (cx + sx * t * 0.4, sy * (d / 2 - sz * 0.45), zz), 1, 0.008, rv, nrm=(sx, 0, 0))
                )
                P.append(
                    Dots((sx * (w / 2 - sz * 0.45), cy + sy * t * 0.4, zz), (sx * (w / 2 - sz * 0.45), cy + sy * t * 0.4, zz), 1, 0.008, rv, nrm=(0, sy, 0))
                )
    return P


def lumps_on(n, w, d, hgt, base_z, rads, roles, seed=1, sm=False, sub=1, flat=0.75, k=0.85):
    """n lumps scattered over an elliptic mound (w x d, peak hgt above base_z)"""
    rnd = random.Random(seed)
    P = []
    for j in range(n):
        u = math.sqrt(rnd.random()) * k
        a = rnd.random() * 2 * PI
        x, y = math.cos(a) * u * w / 2, math.sin(a) * u * d / 2
        zz = base_z + hgt * max(0.0, 1 - u * u) ** 0.8
        rr = rnd.uniform(*rads)
        P.append(Ico(rr, (x, y, zz - rr * 0.25), roles[j % len(roles)], sc=(1, 1, flat), sub=sub, rot=(rnd.random(), rnd.random(), rnd.random()), smooth=sm))
    return P


def dome_prof(rx, h, n=7, base=0.0):
    return [(rx, base)] + [(rx * math.cos(PI / 2 * k / n), base + h * math.sin(PI / 2 * k / n)) for k in range(1, n)] + [(0, base + h)]


# ---------- spec language v3 (2026-12 reel pass 2): repeats + face-mounted detail macros ----------
# Arr(parts, n, step[, start])          n copies of a sub-assembly stepped along a vector (slats, rungs, tiles, shelves)
# Rad(parts, n, ax, c[, a0, a1])        n copies rotated about an axis through c (blades, petals, bolt circles, spokes)
# On(face, loc, parts)                  a sub-assembly modelled on the -Y face (front = -Y, face plane y = 0) mounted on any
#                                       face '-y' '+x' '-x' '+y' '+z' at loc (side panels, vents, badges on the sides)
# hexbolt / hexbolts                    hex bolt head + washer (rows), on a -Y face (use On for other faces)
# louvre(w, h, n, r, rf)                vent: frame + n slanted slats, on a -Y face
# fpanel(w, h, r, rp, rail)             frame-and-panel side: stiles + rails proud of the face + raised fielded panel
# seam(w, h, r, t)                      thin dark groove strip (panel seams, door gaps, gaskets)
# badge(w, h, r, rb, text)              chrome / brass maker's badge: rounded plate, rim, optional raised word
FACE_ROT = {"-y": (0, 0, 0), "+x": (0, 0, PI / 2), "-x": (0, 0, -PI / 2), "+y": (0, 0, PI), "+z": (-PI / 2, 0, 0)}


def Arr(parts, n, step, start=(0, 0, 0)):
    return [G(parts, loc=tuple(start[i] + step[i] * j for i in range(3))) for j in range(n)]


def Rad(parts, n, ax="z", c=(0, 0, 0), a0=0.0, a1=2 * PI):
    full = abs(a1 - a0 - 2 * PI) < 1e-6
    out = []
    for j in range(n):
        a = a0 + (a1 - a0) * (j / n if full else j / max(n - 1, 1))
        rot = {"z": (0, 0, a), "y": (0, a, 0), "x": (a, 0, 0)}[ax]
        out.append(G(parts, loc=c, rot=rot))
    return out


def On(face, loc, parts):
    return G(parts, loc=loc, rot=FACE_ROT[face])


def hexbolt(x, y, z, rad, r="m", washer=True):
    P = [C(rad, rad * 0.7, (x, y - rad * 0.35 - (0.003 if washer else 0), z), r, ax="-y", seg=6, b=rad * 0.12)]
    if washer:
        P.append(C(rad * 1.35, 0.004, (x, y - 0.002, z), r, ax="-y", seg=12))
    return P


def hexbolts(p1, p2, n, rad, r="m", washer=True):
    out = []
    for j in range(n):
        t = (j + 0.5) / n
        out += hexbolt(p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t, p1[2] + (p2[2] - p1[2]) * t, rad, r, washer)
    return out


def louvre(w, h, n, r, rf=None, t=0.012, depth=0.02):
    """vent on a -Y face centred at the origin: frame + n slanted slats (a dark recess behind them)"""
    rf = rf or r
    P = [B((w, 0.004, h), (0, -0.001, 0), "d", b=0)]
    fw = min(w, h) * 0.08
    P += [
        B((w, t, fw), (0, -t / 2, h / 2 - fw / 2), rf, b=t * 0.3),
        B((w, t, fw), (0, -t / 2, -h / 2 + fw / 2), rf, b=t * 0.3),
        B((fw, t, h), (-w / 2 + fw / 2, -t / 2, 0), rf, b=t * 0.3),
        B((fw, t, h), (w / 2 - fw / 2, -t / 2, 0), rf, b=t * 0.3),
    ]
    sh = (h - 2 * fw) / n
    for j in range(n):
        P.append(B((w - 2 * fw, 0.006, sh * 0.95), (0, -depth * 0.5, -h / 2 + fw + sh * (j + 0.5)), r, b=0.002, rot=(-0.6, 0, 0)))
    return P


def fpanel(w, h, r, rp=None, rail=None, t=0.016):
    """frame-and-panel on a -Y face centred at the origin (cabinet sides, wainscot): stiles + rails + fielded panel"""
    rail = rail or min(0.08, min(w, h) * 0.16)
    P = [B((rail, t, h), (sx * (w / 2 - rail / 2), -t / 2, 0), r, b=t * 0.35, s=2) for sx in (-1, 1)]
    P += [B((w - 2 * rail, t, rail), (0, -t / 2, sz * (h / 2 - rail / 2)), r, b=t * 0.35, s=2) for sz in (-1, 1)]
    P.append(B((w - 2 * rail - 0.02, t * 0.7, h - 2 * rail - 0.02), (0, -t * 0.35, 0), rp or r, b=t * 0.3, s=2))
    return P


def seam(w, h, r="d", t=0.003):
    return B((w, t, h), (0, -t / 2, 0), r, b=0)


def outline(W, H, r="d", w=0.008, t=0.003):
    """rectangular seam / bead outline W x H on a -Y face centred at the origin (pressed panels, door gaps)"""
    return [B((W, t, w), (0, -t / 2, sz * H / 2), r, b=min(w, t) * 0.4) for sz in (-1, 1)] + [
        B((w, t, H + w), (sx * W / 2, -t / 2, 0), r, b=min(w, t) * 0.4) for sx in (-1, 1)
    ]


def badge(w, h, r="ch", rb=None, text=None, tr="k"):
    P = [B((w, 0.006, h), (0, -0.003, 0), rb or r, b=min(w, h) * 0.3, s=2), B((w * 0.86, 0.008, h * 0.6), (0, -0.005, 0), r, b=min(w, h) * 0.2, s=2)]
    if text:
        P.append(Tx(text, (0, -0.0095, 0), h * 0.42, tr, depth=0.003))
    return P


S = {}  # kind -> (parts function, {variant: {role: colour}}[, {role: finish}])

# ===================================================================================================================
# KINDS
# ===================================================================================================================


# ---------- bank / money ----------
def k_safe():
    fy = 0.02 - 0.33  # body front face
    P = shell(0.74, 0.66, 0.86, (0, 0.02, 0.52), "a", t=0.07, ri="k", b=0.03)
    P += [
        B((0.6, 0.07, 0.04), (0, fy + 0.035, 0.86), "a", b=0.006),  # strip over the door opening
        B((0.78, 0.7, 0.08), (0, 0.02, 0.05), "d", b=0.014, s=2),
        B((0.76, 0.68, 0.035), (0, 0.02, 0.965), "b", b=0.012, s=2),
    ]
    P += [C(0.035, 0.02, (sx * 0.31, sy * 0.27, 0.005), "k", seg=10) for sx in (-1, 1) for sy in (-1, 1)]
    # inside: steel shelf, banknote bundles with paper bands, gold bars
    P.append(B((0.58, 0.5, 0.014), (0, 0.05, 0.5), "ms", b=0.003))
    for x, y, zb, n in ((-0.15, 0.08, 0.16, 3), (0.12, 0.12, 0.16, 2), (-0.1, 0.1, 0.507, 2)):
        for k in range(n):
            P += [
                B((0.17, 0.08, 0.045), (x, y, zb + 0.0225 + k * 0.046), "cash", b=0.004),
                B((0.03, 0.082, 0.047), (x, y, zb + 0.0225 + k * 0.046), "wh", b=0.002),
            ]
    for k, (x, z) in enumerate(((0.12, 0.525), (0.2, 0.525), (0.16, 0.56))):
        P.append(L([(0.0, 0.0), (0.035, 0.0), (0.028, 0.035), (0.0, 0.035)], (x, 0.12, z - 0.018), "gd", seg=4, sc=(1.0, 2.0, 1.0), rot=(0, 0, PI / 4)))
    # the door (hinge part, barrels on its left edge): slab, gold pinstripes, combination dial (spin part 'dial'),
    # three-spoke handle (turn part 'handle'), keyhole
    dx, dz = 0.08, 0.6
    dial = [L([(0.1, 0), (0.112, 0.008), (0.112, 0.022), (0.1, 0.03), (0.09, 0.03)], (dx, fy - 0.025, dz), "gd", ax="-y", seg=32, closed=True)]
    dial.append(C(0.092, 0.012, (dx, fy - 0.034, dz), "wh", ax="-y", seg=32))
    for j in range(20):
        a = 2 * PI * j / 20
        dial.append(
            B(
                (0.006, 0.006, 0.022 if j % 5 == 0 else 0.012),
                (dx + 0.075 * math.cos(a), fy - 0.041, dz + 0.075 * math.sin(a)),
                "k",
                b=0,
                rot=(0, PI / 2 - a, 0),
            )
        )
    dial.append(knob(dx, fy - 0.04, dz, 0.042, "gd"))
    hx, hz = 0.08, 0.36
    wheel = [C(0.035, 0.05, (hx, fy - 0.05, hz), "gd", ax="-y", seg=16, b=0.008)]
    for j in range(3):
        a = PI / 2 + 2 * PI * j / 3
        e = (hx + 0.12 * math.cos(a), fy - 0.07, hz + 0.12 * math.sin(a))
        wheel += [Rd((hx, fy - 0.07, hz), e, 0.013, "gd"), Sp(0.026, e, "gd")]
    dr = [B((0.6, 0.04, 0.68), (0, fy - 0.01, 0.5), "b", b=0.022, s=2)]
    for zz in (0.18, 0.82):
        dr.append(B((0.5, 0.006, 0.008), (0, fy - 0.032, zz), "gd", b=0.001))
    for xx in (-0.25, 0.25):
        dr.append(B((0.008, 0.006, 0.64), (xx, fy - 0.032, 0.5), "gd", b=0.001))
    for zz in (0.3, 0.7):
        dr += [C(0.026, 0.13, (-0.305, fy - 0.03, zz), "m", seg=12, b=0.004), C(0.012, 0.03, (-0.305, fy - 0.03, zz + 0.08), "m", seg=8)]
    dr += [
        L([(0.035, 0), (0.035, 0.006), (0.028, 0.01), (0, 0.011)], (-0.15, fy - 0.03, 0.6), "gd", ax="-y", seg=16),
        Poly([(-0.007, -0.022), (0.007, -0.022), (0.004, 0.0), (-0.004, 0.0)], 0.004, (-0.15, fy - 0.042, 0.6), "k"),
        C(0.009, 0.004, (-0.15, fy - 0.042, 0.603), "k", ax="-y", seg=10),
        Part("dial", dial, pivot=(dx, fy, dz), axis=(0, 1, 0), kind="spin"),
        Part("handle", wheel, pivot=(hx, fy, hz), axis=(0, 1, 0), kind="turn", lo=-90, hi=90),
    ]
    P.append(Part("door", dr, pivot=(-0.305, fy - 0.03, 0.5), axis=(0, 0, -1), hi=100))
    P += plate(0, fy, 0.9, 0.3, 0.06, r="gd", rb="d", scr=None)
    for zz in (0.13, 0.87):  # rivets round the door
        P.append(Dots((-0.34, fy - 0.003, zz), (0.34, fy - 0.003, zz), 12, 0.012, "b"))
    for xx in (-0.34, 0.34):
        P.append(Dots((xx, fy - 0.003, 0.16), (xx, fy - 0.003, 0.84), 10, 0.012, "b"))
    for sx in (-1, 1):  # carry handles on the sides
        P.append(G(handle(0, 0, 0, 0.22, "m", rad=0.014, stand=0.045), loc=(sx * 0.37, 0.02, 0.62), rot=(0, 0, -sx * PI / 2)))
        P.append(On("+x" if sx > 0 else "-x", (sx * 0.37, 0.02, 0.52), outline(0.48, 0.62, "b", w=0.024, t=0.008)))  # riveted side plate
        for yy in (-0.27, 0.31):
            P.append(Dots((sx * 0.372, yy, 0.16), (sx * 0.372, yy, 0.88), 9, 0.011, "b", nrm=(sx, 0, 0)))
    return P


S["safe"] = (k_safe, {"green": dict(a="#3a5a44", b="#2f4a38"), "black": dict(a="#26292d", b="#1d1f22"), "red": dict(a="#7a2a24", b="#5a1e1a")})


def k_vault_door():
    P = [B((2.6, 0.4, 2.8), (0, 0.13, 1.4), "a", b=0.03, s=2)]
    fy = -0.07
    for zz in (0.08, 2.72):  # wall bands
        P.append(B((2.62, 0.04, 0.12), (0, fy - 0.012, zz), "b", b=0.012, s=2))
    P.append(L([(1.12, 0), (1.26, 0), (1.3, 0.04), (1.26, 0.08), (1.12, 0.08)], (0, fy, 1.4), "b", ax="-y", seg=48, closed=True))  # frame ring
    P.append(Ring((0, fy - 0.08, 1.4), "-y", 1.2, 28, 0.026, "m"))
    i0 = len(P)
    door = [(0, 0), (1.04, 0), (1.08, 0.04), (1.08, 0.22), (1.03, 0.28), (0.92, 0.3), (0.9, 0.33), (0.0, 0.33)]
    P.append(L(door, (0, fy - 0.02, 1.4), "b", ax="-y", seg=56))
    for R, rr in ((0.97, 0.018), (0.74, 0.022), (0.32, 0.03)):
        P.append(T(R, rr, (0, fy - 0.35, 1.4), "a", ax="-y", seg=48, mseg=8))
    P.append(Ring((0, fy - 0.355, 1.4), "-y", 0.85, 20, 0.03, "m"))
    for j in range(8):  # locking bolts in the door edge
        a = 2 * PI * j / 8 + PI / 8
        P.append(Rd((1.02 * math.cos(a), fy - 0.15, 1.4 + 1.02 * math.sin(a)), (1.2 * math.cos(a), fy - 0.15, 1.4 + 1.2 * math.sin(a)), 0.05, "ch", seg=16))
    # spoked wheel handle
    hz = 1.4
    i1 = len(P)
    P.append(L([(0.16, 0), (0.17, 0.05), (0.14, 0.12), (0.1, 0.16), (0, 0.18)], (0, fy - 0.35, hz), "gd", ax="-y", seg=24))
    P.append(T(0.46, 0.03, (0, fy - 0.41, hz), "gd", ax="-y", seg=40, mseg=10))
    for j in range(4):
        a = PI / 4 + j * PI / 2
        e = (0.56 * math.cos(a), fy - 0.41, hz + 0.56 * math.sin(a))
        P += [Rd((0, fy - 0.41, hz), e, 0.026, "gd", seg=12), Sp(0.05, e, "gd")]
    whl = P[i1:]
    del P[i1:]
    P.append(Part("handle", whl, pivot=(0, fy - 0.35, hz), axis=(0, 1, 0), kind="spin"))
    # combination dial
    P += [
        L([(0.18, 0), (0.19, 0.03), (0.17, 0.05), (0, 0.05)], (0.0, fy - 0.35, 2.06), "gd", ax="-y", seg=32),
        C(0.15, 0.02, (0, fy - 0.405, 2.06), "wh", ax="-y", seg=32),
    ]
    for j in range(24):
        a = 2 * PI * j / 24
        P.append(B((0.01, 0.01, 0.04 if j % 6 == 0 else 0.02), (0.125 * math.cos(a), fy - 0.415, 2.06 + 0.125 * math.sin(a)), "k", b=0, rot=(0, PI / 2 - a, 0)))
    P.append(knob(0, fy - 0.415, 2.06, 0.06, "gd"))
    # massive hinge: barrels on the wall, arms on the door; the door (hinge part) swings out about the barrels onto a
    # dark round opening
    dr = P[i0:]
    del P[i0:]
    for zz in (0.95, 1.85):
        P += [C(0.11, 0.34, (1.18, fy - 0.22, zz), "m", seg=24, b=0.02), C(0.05, 0.08, (1.18, fy - 0.22, zz + 0.21), "ch", seg=12)]
        dr += [B((0.42, 0.12, 0.2), (0.98, fy - 0.24, zz), "b", b=0.02, s=2), Dots((0.84, fy - 0.3, zz), (1.06, fy - 0.3, zz), 3, 0.022, "m")]
    P.append(C(1.1, 0.006, (0, fy - 0.004, 1.4), "k", ax="-y", seg=48))
    P.append(Part("door", dr, pivot=(1.18, fy - 0.22, 1.4), axis=(0, 0, 1), hi=100))
    P += plate(-0.75, fy, 0.42, 0.5, 0.14, r="gd", rb="d", scr="m")
    return P


S["vault_door"] = (
    k_vault_door,
    {"steel": dict(a="#8d9196", b="#a8acb0"), "gold": dict(a="#8e7a4a", b="#c9a44a"), "dark": dict(a="#3a3e44", b="#55595e")},
    {"a": "steel", "b": "metal"},
)


def k_deposit_wall():
    P = [
        B((3.0, 0.3, 2.3), (0, 0.15, 1.2), "a", b=0.02, s=2),
        B((3.06, 0.36, 0.09), (0, 0.13, 2.355), "a", b=0.025, s=2),
        B((3.02, 0.33, 0.04), (0, 0.13, 2.29), "b", b=0.01),
        B((3.04, 0.34, 0.12), (0, 0.14, 0.06), "d", b=0.015, s=2),
    ]
    for xx in (-1.47, 1.47):
        P.append(B((0.06, 0.04, 2.1), (xx, -0.01, 1.2), "b", b=0.012, s=2))
    for i in range(8):
        for j in range(7):
            x, z = -1.2425 + i * 0.355, 0.32 + j * 0.3
            lk = [B((0.33, 0.026, 0.27), (x, -0.013, z), "b", b=0.008, s=1), B((0.07, 0.005, 0.03), (x - 0.11, -0.028, z + 0.09), "pp", b=0.001)]
            lk += [C(0.013, 0.012, (x + dx, -0.03, z - 0.02), "gd", ax="-y", seg=8) for dx in (0.07, 0.11)]
            lk.append(B((0.004, 0.006, 0.18), (x - 0.155, -0.028, z), "m", b=0))
            if (i, j) in ((1, 2), (3, 5), (5, 1), (6, 4)):  # these open: a dark slot with the steel deposit box's end
                P += [
                    B((0.31, 0.003, 0.25), (x, -0.0015, z), "k", b=0),
                    B((0.24, 0.004, 0.13), (x, -0.004, z - 0.03), "ms", b=0.002),
                    Rd((x - 0.04, -0.008, z - 0.03), (x + 0.04, -0.008, z - 0.03), 0.004, "m", seg=6),
                ]
                P.append(Part("door", lk, pivot=(x - 0.165, -0.026, z), axis=(0, 0, -1), hi=90))
            else:
                P += lk
    P += plate(0, 0.0, 2.24, 0.7, 0.07, r="gd", rb="d", scr=None)
    return P


S["deposit_wall"] = (
    k_deposit_wall,
    {"steel": dict(a="#7d8288", b="#a8acb0"), "brass": dict(a="#6a5a3a", b="#c9a44a"), "dark": dict(a="#3a3e44", b="#5d6168")},
    {"a": "steel", "b": "metal"},
)


def k_teller_counter():
    P = [
        B((2.9, 0.62, 1.0), (0, 0.05, 0.56), "a", b=0.02, s=2),
        B((2.94, 0.66, 0.08), (0, 0.05, 0.04), "d", b=0.012, s=2),
        B((3.0, 0.82, 0.06), (0, -0.02, 1.09), "b", b=0.02, s=2),
        B((2.96, 0.05, 0.05), (0, -0.27, 0.98), "a2", b=0.012, s=2),
    ]
    fy = 0.05 - 0.31
    for k in range(4):
        x = -1.08 + k * 0.72
        P += [B((0.6, 0.02, 0.68), (x, fy - 0.01, 0.54), "a", b=0.008, s=2), B((0.48, 0.016, 0.56), (x, fy - 0.026, 0.54), "a3", b=0.012, s=2)]
    for k in range(5):
        P.append(B((0.08, 0.04, 0.86), (-1.44 + k * 0.72, fy - 0.02, 0.54), "a2", b=0.01, s=2))
    for sx in (-1, 1):
        P.append(On("+x" if sx > 0 else "-x", (sx * 1.45, 0.05, 0.55), fpanel(0.56, 0.84, "a", rp="a3", rail=0.07, t=0.014)))
    # brass grille with a little arched window in the middle
    gy = 0.12
    P += [B((2.92, 0.06, 0.05), (0, gy, 1.145), "gd", b=0.012, s=2), B((2.96, 0.08, 0.06), (0, gy, 1.86), "gd", b=0.015, s=2)]
    for k in range(29):
        x = -1.4 + k * 0.1
        top = 1.83
        if abs(x) < 0.27:
            if abs(x) > 0.24:
                pass
            top = 1.83
            P.append(Rd((x, gy, 1.55 + math.sqrt(max(0, 0.27**2 - x * x))), (x, gy, top), 0.011, "gd"))
            continue
        P.append(Rd((x, gy, 1.17), (x, gy, top), 0.011, "gd"))
    P.append(T(0.27, 0.02, (0, gy, 1.55), "gd", ax="-y", arc=(0, PI), mseg=8))
    for xx in (-0.27, 0.27):
        P.append(Rd((xx, gy, 1.17), (xx, gy, 1.55), 0.02, "gd"))
    P.append(B((0.56, 0.2, 0.03), (0, gy - 0.06, 1.18), "b", b=0.008))
    P += plate(0, gy - 0.03, 1.72, 0.3, 0.09, r="wh", rb="gd", scr=None)
    P.append(Tx("CASH", (0, gy - 0.045, 1.72), 0.055, "k", depth=0.004))
    # brass bell and papers on the counter
    P += [
        C(0.05, 0.012, (0.9, -0.22, 1.126), "d", seg=16),
        L([(0.045, 0), (0.042, 0.02), (0.03, 0.04), (0, 0.048)], (0.9, -0.22, 1.13), "gd", seg=16),
        C(0.006, 0.02, (0.9, -0.22, 1.18), "gd", seg=6),
    ]
    for j in range(5):
        P.append(B((0.21, 0.29, 0.006), (-0.85, -0.2, 1.124 + j * 0.007), "pp", b=0.001, rot=(0, 0, 0.05 * (j % 3 - 1))))
    return P


S["teller_counter"] = (
    k_teller_counter,
    {"wood": dict(a="#6a4428", b="#e8e0d0"), "marble": dict(a="#e8e4dc", b="#c9a44a"), "modern": dict(a="#2c5ea8", b="#f2f0ea")},
    {"a": "wood"},
)


def k_money_bag():
    prof = [
        (0, 0),
        (0.2, 0),
        (0.28, 0.03),
        (0.315, 0.12),
        (0.31, 0.27),
        (0.26, 0.39),
        (0.17, 0.47),
        (0.1, 0.52),
        (0.085, 0.55),
        (0.1, 0.58),
        (0.15, 0.62),
        (0.17, 0.655),
        (0.13, 0.67),
        (0, 0.66),
    ]
    P = [L(prof, (0, 0, 0), "a", seg=24)]
    for j in range(8):  # gathered folds at the neck
        a = 2 * PI * j / 8
        P.append(Sp(0.05, (0.12 * math.cos(a), 0.12 * math.sin(a), 0.63), "a", sc=(1, 1, 0.8), seg=8))
    P += [
        T(0.09, 0.022, (0, 0, 0.552), "rp", seg=20, mseg=8),
        Sp(0.035, (0.0, -0.1, 0.55), "rp", seg=8),
        Tu([(0.0, -0.11, 0.54), (0.03, -0.14, 0.46), (0.02, -0.17, 0.38)], 0.014, "rp"),
        Tu([(0.0, -0.11, 0.54), (-0.04, -0.13, 0.47), (-0.07, -0.16, 0.41)], 0.014, "rp"),
    ]
    P += [
        L([(0, 0), (0.12, 0), (0.125, 0.01), (0, 0.012)], (0, -0.3, 0.26), "c", ax="-y", seg=24, sc=(1, 1, 1)),
        Tx("$", (0, -0.318, 0.255), 0.17, "b", depth=0.008),
    ]
    for j in range(6):  # stitch dots of a seam
        P.append(Dots((0.2, 0.0, 0.08 + j * 0.06), (0.2, 0.0, 0.08 + j * 0.06), 1, 0.008, "a2", nrm=(1, 0, 0)))
    P += [
        C(0.05, 0.012, (0.25, -0.22, 0.006), "gd", seg=16, b=0.003),
        C(0.05, 0.012, (0.31, -0.13, 0.006), "gd", seg=16, b=0.003),
        C(0.05, 0.012, (0.27, -0.18, 0.018), "gd", seg=16, b=0.003),
        C(0.05, 0.012, (-0.27, -0.2, 0.05), "gd", ax=(0.0, 1.2, 0.3), seg=16, b=0.003),
    ]
    return P


S["money_bag"] = (
    k_money_bag,
    {
        "jute": dict(a="#c9a46a", b="#2f7a45", c="#efe4c8"),
        "rupee": dict(a="#d9c08a", b="#2a2a2a", c="#f4ecd4"),
        "gold": dict(a="#d9a441", b="#8a6a2a", c="#f2dc9a"),
    },
    {"a": "fabric"},
)


def k_padlock():
    P = [B((0.42, 0.16, 0.34), (0, 0, 0.19), "a", b=0.05, s=3)]
    for zz in (0.07, 0.13, 0.25, 0.31):  # laminated plates
        P.append(B((0.425, 0.165, 0.008), (0, 0, zz), "a2", b=0.003))
    P += [
        B((0.32, 0.012, 0.24), (0, -0.082, 0.19), "a3", b=0.01, s=2),
        Part(
            "shackle",
            [
                T(0.13, 0.034, (0, 0, 0.44), "m", ax="-y", arc=(0, PI), seg=24, mseg=10),
                Rd((-0.13, 0, 0.44), (-0.13, 0, 0.33), 0.034, "m", seg=12),
                Rd((0.13, 0, 0.44), (0.13, 0, 0.33), 0.034, "m", seg=12),
            ],
            pivot=(0, 0, 0.44),
            axis=(0, 0, 1),
            kind="slide",
            hi=0.07,
        ),
        T(0.048, 0.01, (-0.13, 0, 0.36), "a2", seg=16, mseg=6),
        T(0.048, 0.01, (0.13, 0, 0.36), "a2", seg=16, mseg=6),
    ]
    P += [
        T(0.035, 0.008, (0, -0.09, 0.17), "gd", ax="-y", seg=16, mseg=6),
        C(0.028, 0.006, (0, -0.09, 0.17), "gd", ax="-y", seg=16),
        C(0.012, 0.006, (0, -0.094, 0.177), "k", ax="-y", seg=10),
        Poly([(-0.007, -0.025), (0.007, -0.025), (0.004, 0.0), (-0.004, 0.0)], 0.006, (0, -0.094, 0.177), "k"),
    ]
    P += screws(0, -0.09, 0.19, 0.3, 0.22, rad=0.012, r="m", inset=0.025)
    P.append(B((0.2, 0.006, 0.03), (0, -0.09, 0.28), "gd", b=0.002))
    return P


S["padlock"] = (
    k_padlock,
    {
        "brass": dict(a=("#c9a44a", 0.3, 0.9), a2=("#9a7a32", 0.4, 0.85), a3=("#d9b45a", 0.24, 0.95)),
        "steel": dict(a=("#9a9da2", 0.32, 0.85), a2=("#6d7076", 0.4, 0.8), a3=("#b9bcc0", 0.26, 0.9)),
        "red": dict(a="#c8302a"),
    },
)


def k_bolt():
    P = [B((1.18, 0.07, 0.3), (0, 0.105, 0.15), "w", b=0.012, s=2), B((1.18, 0.074, 0.006), (0, 0.105, 0.15), "wd", b=0)]  # door boards
    P.append(B((1.0, 0.016, 0.2), (0.02, 0.062, 0.15), "b", b=0.006, s=1))  # back plate
    P.append(Dots((-0.45, 0.052, 0.07), (0.5, 0.052, 0.07), 8, 0.012, "m"))
    P.append(Dots((-0.45, 0.052, 0.23), (0.5, 0.052, 0.23), 8, 0.012, "m"))
    P.append(L([(0.058, -0.52), (0.062, -0.5), (0.062, 0.44), (0.058, 0.46), (0, 0.47)][::1], (0, -0.0, 0.15), "a", ax="x", seg=20))
    P += [L([(0, 0), (0.06, 0), (0.07, 0.015), (0.07, 0.03), (0.05, 0.045), (0, 0.05)], (-0.52, 0, 0.15), "a", ax="-x", seg=20)]
    for xx in (-0.3, 0.05, 0.32):
        P.append(T(0.064, 0.008, (xx, 0, 0.15), "a2", ax="x", seg=20, mseg=6))
    for xx in (-0.38, 0.18):  # keepers bolted to the plate
        P += [
            B((0.12, 0.13, 0.2), (xx, 0.005, 0.15), "b", b=0.02, s=2),
            C(0.018, 0.012, (xx - 0.035, -0.065, 0.1), "m", ax="-y", seg=6),
            C(0.018, 0.012, (xx + 0.035, -0.065, 0.2), "m", ax="-y", seg=6),
            C(0.018, 0.012, (xx - 0.035, -0.065, 0.2), "m", ax="-y", seg=6),
            C(0.018, 0.012, (xx + 0.035, -0.065, 0.1), "m", ax="-y", seg=6),
        ]
    P += [Rd((-0.08, 0, 0.15), (-0.08, -0.1, 0.15), 0.02, "a", seg=10), Sp(0.034, (-0.08, -0.105, 0.15), "a")]
    P += [B((0.1, 0.11, 0.24), (0.55, 0.01, 0.15), "b", b=0.015, s=2), Dots((0.55, -0.047, 0.08), (0.55, -0.047, 0.22), 2, 0.014, "m")]
    return P


S["bolt"] = (
    k_bolt,
    {
        "iron": dict(a=("#5d6168", 0.35, 0.85), a2=("#45484e", 0.4, 0.8), b=("#3a3e44", 0.45, 0.7)),
        "brass": dict(a=("#c9a44a", 0.28, 0.95), a2=("#9a7a32", 0.35, 0.9), b=("#8a6a2a", 0.4, 0.8)),
        "rust": dict(a=("#8a4a2e", 0.82, 0.3), a2=("#6a3a22", 0.85, 0.25), b=("#5a3020", 0.88, 0.2)),
    },
)


def k_cash():
    P = []
    rnd = random.Random(4)
    layers = [(3, 3), (3, 3), (3, 2), (2, 1)]
    for li, (nx, ny) in enumerate(layers):
        for i in range(nx):
            for j in range(ny):
                x = (i - (nx - 1) / 2) * 0.3 + rnd.uniform(-0.012, 0.012)
                y = (j - (ny - 1) / 2) * 0.13 + rnd.uniform(-0.008, 0.008)
                z = 0.028 + li * 0.056
                rz = rnd.uniform(-0.06, 0.06)
                P.append(
                    G(
                        [
                            B((0.29, 0.125, 0.054), (0, 0, 0), "a", b=0.006, s=2),
                            B((0.05, 0.129, 0.058), (0, 0, 0), "b", b=0.003, s=1),
                            B((0.012, 0.13, 0.01), (0, 0, 0.026), "c", b=0),
                        ],
                        loc=(x, y, z),
                        rot=(0, 0, rz),
                    )
                )
    for j in range(4):  # loose fanned notes on top
        P.append(
            G(
                [B((0.27, 0.12, 0.003), (0.08, 0, 0), "a3", b=0.001), B((0.04, 0.04, 0.0035), (0.12, 0, 0), "b", b=0)],
                loc=(-0.05, -0.02, 0.226 + j * 0.004),
                rot=(0, 0, -0.3 + j * 0.22),
            )
        )
    P += [L([(0.035, -0.1), (0.035, 0.1)], (0.18, 0.04, 0.262), "a", ax="x", seg=14), T(0.037, 0.006, (0.18, 0.04, 0.262), "k", ax="x", seg=14, mseg=4)]
    for j in range(6):  # a stack of coins
        P.append(C(0.045, 0.012, (0.41, -0.15, 0.006 + j * 0.0125), "gd", seg=20, b=0.002))
    return P


S["cash"] = (
    k_cash,
    {
        "rupee": dict(a="#b5a36a", b="#e8e0c4", c="#7a3a6a", a3="#c4b27a"),
        "dollar": dict(a="#7fa36a", b="#e8eedc", c="#2a4a2a", a3="#8fb37a"),
        "gold": dict(a="#d9a441", b="#f2d27a", c="#8a5a1a", a3="#e8b85a"),
    },
    {"a": "paper", "b": "paper", "a3": "paper"},
)


def k_coin():
    prof = [(0, 0), (0.055, 0), (0.06, 0.003), (0.06, 0.017), (0.056, 0.02), (0.05, 0.02), (0.047, 0.016), (0.0, 0.016)]
    P = [L(prof, (0, 0.01, 0.06), "a", ax="-y", seg=48)]
    P.append(C(0.047, 0.004, (0, -0.005, 0.06), "b", ax="-y", seg=40))
    P.append(Ring((0, -0.007, 0.06), "-y", 0.041, 28, 0.0024, "a"))
    star = []
    for j in range(10):
        a = PI / 2 + PI * j / 5
        rr = 0.026 if j % 2 == 0 else 0.011
        star.append((rr * math.cos(a), rr * math.sin(a)))
    P.append(Poly(star, 0.005, (0, -0.008, 0.06), "c", b=0.0012))
    for j in range(64):  # reeded edge
        a = 2 * PI * j / 64
        P.append(B((0.0026, 0.014, 0.0035), (0.0605 * math.cos(a), 0.0, 0.06 + 0.0605 * math.sin(a)), "a", b=0, rot=(0, -a, 0)))
    return P


S["coin"] = (
    k_coin,
    {
        "gold": dict(a=("#e0b04a", 0.22, 1.0), b=("#b9893a", 0.58, 0.85), c=("#f2cf6a", 0.3, 0.95)),
        "silver": dict(a=("#d6d8dc", 0.2, 1.0), b=("#9a9da2", 0.58, 0.85), c=("#eceef0", 0.3, 0.95)),
        "copper": dict(a=("#c47a48", 0.24, 1.0), b=("#8e5230", 0.6, 0.85), c=("#d8925e", 0.32, 0.95)),
    },
)


def k_key():
    P = [T(0.034, 0.0085, (0, 0, 0.198), "a", ax="-y", seg=24, mseg=8), T(0.014, 0.005, (0, 0, 0.198), "a", ax="-y", seg=16, mseg=6)]
    for j in range(4):
        a = PI / 4 + j * PI / 2
        P.append(Rd((0.014 * math.cos(a), 0, 0.198 + 0.014 * math.sin(a)), (0.03 * math.cos(a), 0, 0.198 + 0.03 * math.sin(a)), 0.004, "a", seg=6))
    P += [
        Rd((0, 0, 0.164), (0, 0, 0.03), 0.0068, "a", seg=10),
        T(0.009, 0.003, (0, 0, 0.158), "a", seg=12, mseg=5),
        T(0.009, 0.003, (0, 0, 0.148), "a", seg=12, mseg=5),
        C(0.008, 0.006, (0, 0, 0.028), "a", seg=10),
        B((0.03, 0.007, 0.034), (0.019, 0, 0.044), "a", b=0.0015),
        B((0.012, 0.007, 0.012), (0.04, 0, 0.033), "a", b=0.001),
        B((0.012, 0.007, 0.01), (0.04, 0, 0.055), "a", b=0.001),
    ]
    P += [
        Tu([(-0.028, 0, 0.215), (-0.04, -0.002, 0.2), (-0.042, -0.002, 0.17)], 0.0015, "rd", n=4, mseg=5),
        G(
            [B((0.026, 0.002, 0.044), (0, 0, 0), "pp", b=0.0006), C(0.003, 0.0026, (0, 0, 0.016), "rd", ax="-y", seg=8)],
            loc=(-0.042, -0.002, 0.148),
            rot=(0, 0.25, 0),
        ),
        T(0.016, 0.0022, (-0.03, 0, 0.214), "m", ax="x", seg=16, mseg=5),  # steel split ring through the bow
    ]
    return P


S["key"] = (k_key, {"gold": dict(a=("#d9a441", 0.26, 0.95)), "steel": dict(a=("#b9bcc0", 0.28, 0.9)), "rust": dict(a=("#8a4a2e", 0.8, 0.3))})


def k_banknote():
    def note(dy):
        N = [B((0.26, 0.0016, 0.12), (0, dy, 0), "a", b=0.0006)]
        for zz in (-0.052, 0.052):
            N.append(B((0.24, 0.0018, 0.004), (0, dy - 0.0003, zz), "b2", b=0))
        for xx in (-0.122, 0.122):
            N.append(B((0.004, 0.0018, 0.104), (xx, dy - 0.0003, 0), "b2", b=0))
        N += [
            C(0.03, 0.0019, (0.055, dy - 0.0004, 0.0), "b", ax="-y", seg=20),
            L([(0, 0), (0.022, 0), (0.022, 0.001), (0, 0.001)], (0.055, dy - 0.0012, 0.0), "a2", ax="-y", seg=16, sc=(0.8, 1, 1)),
            B((0.035, 0.0019, 0.02), (-0.09, dy - 0.0004, 0.032), "b", b=0),
            B((0.035, 0.0019, 0.02), (-0.09, dy - 0.0004, -0.032), "b", b=0),
            B((0.06, 0.0019, 0.008), (-0.03, dy - 0.0004, -0.03), "a2", b=0),
            B((0.004, 0.0022, 0.12), (0.0, dy, 0), "m", b=0),
        ]
        return N

    P = []
    for j, ang in enumerate((0.16, 0.02, -0.12)):
        P.append(G(note(0.0), loc=(0.0, -0.002 * j, 0.0), rot=(0, ang, 0)))
    return [G(P, loc=(0, 0, 0.08))]


S["banknote"] = (
    k_banknote,
    {
        "green": dict(a="#7fa36a", b="#e8eedc", a2="#4e7a4a", b2="#557a46"),
        "pink": dict(a="#d8a0b0", b="#f2e6ea", a2="#a8607a", b2="#a8687e"),
        "blue": dict(a="#7fa0c8", b="#e8eef4", a2="#4a6a98", b2="#4a6a9a"),
    },
    {"a": "paper", "b": "paper", "a2": "paper", "b2": "paper"},
)


def k_bank_card():
    P = [
        B((0.17, 0.003, 0.108), (0, 0, 0.054), "a", b=0.004, s=2),
        B((0.17, 0.0032, 0.022), (0, 0, 0.086), "a2", b=0.001),
        B((0.026, 0.002, 0.02), (-0.05, -0.0018, 0.058), "gd", b=0.0015),
    ]
    for zz in (0.054, 0.058, 0.062):
        P.append(B((0.026, 0.0021, 0.0008), (-0.05, -0.0026, zz), "k", b=0))
    P.append(B((0.0008, 0.0021, 0.02), (-0.05, -0.0026, 0.058), "k", b=0))
    P.append(Dots((-0.07, -0.0016, 0.032), (0.03, -0.0016, 0.032), 16, 0.0022, "m"))
    P.append(Dots((-0.07, -0.0016, 0.018), (-0.02, -0.0016, 0.018), 9, 0.0016, "m"))
    P += [C(0.012, 0.0012, (0.05, -0.0017, 0.022), "rd", ax="-y", seg=16), C(0.012, 0.0012, (0.064, -0.0019, 0.022), "yl", ax="-y", seg=16)]
    for j, R in enumerate((0.005, 0.009, 0.013)):
        P.append(T(R, 0.0009, (0.045, -0.0016, 0.062), "wh", ax="-y", arc=(-0.6, 0.6), seg=12, mseg=4))
    return P


S["bank_card"] = (
    k_bank_card,
    {"blue": dict(a="#2c5ea8", a2="#3c74c4"), "black": dict(a="#1d1f22", a2="#34373c"), "gold": dict(a=("#c9a44a", 0.3, 0.7), a2=("#dcb85a", 0.3, 0.7))},
    {"a": "gloss", "a2": "gloss"},
)


# ---------- containers ----------
def crate(w, d, h, lid=True, txt=None, lid_part=False, hollow=False):
    """slatted crate; hollow = a floor instead of the solid core (seen through the slat gaps); lid_part = the lid is
    hinge part 'lid' on its back edge (0 shut .. 1 open 110 deg)"""
    P = [B((w - 0.05, d - 0.05, 0.02), (0, 0, 0.02), "a2", b=0) if hollow else B((w - 0.05, d - 0.05, h - 0.04), (0, 0, h / 2), "a2", b=0)]
    n, gap = 3, 0.014
    sh = (h - 0.02 - gap * (n - 1)) / n
    for j in range(n):
        z = 0.01 + sh / 2 + j * (sh + gap)
        for sy in (-1, 1):
            P.append(B((w - 0.02, 0.024, sh), (0, sy * (d / 2 - 0.012), z), "a", b=0.006, s=1))
        for sx in (-1, 1):
            P.append(B((0.024, d - 0.05, sh), (sx * (w / 2 - 0.012), 0, z), "a", b=0.006, s=1))
    if lid:
        lp = planks(w - 0.01, d - 0.01, h - 0.012, 0.024, "a", 3, along="x", gap=0.01, b=0.006)
        P += [Part("lid", lp, pivot=(0, d / 2 + 0.018, h), axis=(-1, 0, 0), hi=110)] if lid_part else lp
    for sy in (-1, 1):  # frame battens + diagonal brace
        for sx in (-1, 1):
            P.append(B((0.07, 0.028, h), (sx * (w / 2 - 0.035), sy * (d / 2 + 0.002), h / 2), "b", b=0.008, s=1))
        for zz in (0.035, h - 0.035):
            P.append(B((w - 0.14, 0.028, 0.06), (0, sy * (d / 2 + 0.002), zz), "b", b=0.008, s=1))
        dl = math.hypot(w - 0.16, h - 0.1)
        P.append(B((dl, 0.026, 0.06), (0, sy * (d / 2 + 0.004), h / 2), "b", b=0.008, rot=(0, -math.atan2(h - 0.1, w - 0.16), 0)))
    for sx in (-1, 1):  # rope handles on the ends
        P += [
            T(0.07, 0.014, (sx * (w / 2 + 0.03), 0, h * 0.62), "rp", ax="x", arc=(-PI / 2, PI / 2), seg=16, mseg=6),
            B((0.03, 0.05, 0.04), (sx * (w / 2 + 0.012), -0.07, h * 0.62), "b", b=0.006),
            B((0.03, 0.05, 0.04), (sx * (w / 2 + 0.012), 0.07, h * 0.62), "b", b=0.006),
        ]
    P += bracket_corners(w + 0.004, d + 0.004, 0, h, "m", sz=0.06, t=0.006)
    if txt:
        P.append(Tx(txt, (0, -d / 2 - 0.022, h * 0.5), 0.085, "c", depth=0.004))
    return P


def k_crates():
    P = [crate(0.78, 0.66, 0.52, lid=True, txt="FRAGILE")]
    top = crate(0.6, 0.5, 0.38, lid=True, lid_part=True, hollow=True)
    top += lumps_on(26, 0.48, 0.4, 0.12, 0.1, (0.04, 0.06), ["x", "x2", "x"], seed=3, sm=True, flat=0.9)
    P.append(G(top, loc=(0.03, 0.02, 0.52), rot=(0, 0, 0.12)))
    return P


S["crates"] = (
    k_crates,
    {
        "wood": dict(a="#a87a48", b="#7a5430", c="#2a2a2a", x="#d9b25a"),
        "parcel": dict(a="#c99a5a", b="#8a6238", c="#3a2a20", x="#c9a46a"),
        "army": dict(a="#4f5b34", b="#3a4426", c="#f1c232", x="#8a8a6a"),
        "fruit": dict(a="#b5874a", b="#e8603a", c="#2a2a2a", x="#e8603a"),
    },
    {"a": "wood", "b": "wood", "a2": "wood"},
)


def k_drum(r=0.3, h=0.88):
    prof = [
        (0, 0),
        (r * 0.94, 0),
        (r * 1.03, 0.012),
        (r * 1.03, 0.03),
        (r, 0.04),
        (r, h * 0.3),
        (r * 1.04, h * 0.32),
        (r, h * 0.34),
        (r, h * 0.64),
        (r * 1.04, h * 0.66),
        (r, h * 0.68),
        (r, h - 0.04),
        (r * 1.03, h - 0.03),
        (r * 1.03, h - 0.012),
        (r * 0.94, h),
        (r * 0.92, h - 0.012),
        (0, h - 0.012),
    ]
    P = [L(prof, (0, 0, 0), "a", seg=40)]
    for zz in (h * 0.32, h * 0.66):
        P.append(T(r * 1.045, 0.012, (0, 0, zz), "b", seg=40, mseg=6))
    P += [T(r * 1.03, 0.012, (0, 0, h - 0.02), "b", seg=40, mseg=6), T(r * 1.03, 0.012, (0, 0, 0.02), "b", seg=40, mseg=6)]
    for bx, by, br in ((r * 0.55, r * 0.2, 0.04), (-r * 0.5, -r * 0.35, 0.028)):  # bungs: threaded collar + hex plug + cap chain
        P += [
            T(br * 1.05, 0.006, (bx, by, h - 0.01), "b", seg=14, mseg=4),
            C(br, 0.016, (bx, by, h - 0.004), "m", seg=6, b=0.003),
            C(br * 0.45, 0.012, (bx, by, h + 0.01), "m", seg=6, b=0.002),
        ]
    P += [Tu([(r * 0.55 + 0.04, r * 0.2, h + 0.002), (r * 0.45, r * 0.02, h + 0.004), (r * 0.3, -r * 0.1, h - 0.004)], 0.003, "m", n=3, mseg=4)]
    for zz in (h * 0.16, h * 0.84):
        P.append(T(r * 1.004, 0.006, (0, 0, zz), "a", seg=40, mseg=4))
    hz = [
        G(
            [
                B((0.13, 0.008, 0.13), (0, 0, 0), "wh", b=0.002, rot=(0, PI / 4, 0)),
                B((0.11, 0.009, 0.11), (0, 0, 0), "yl", b=0.002, rot=(0, PI / 4, 0)),
                Poly([(0, 0.03), (0.026, -0.018), (-0.026, -0.018)], 0.004, (0, -0.006, 0.0), "k"),
                B((0.006, 0.006, 0.018), (0, -0.009, -0.002), "yl", b=0),
            ],
            loc=(0, -r - 0.003, h * 0.49),
        )
    ]
    P.append(G(hz, rot=(0, 0, PI / 2 + 0.25)))
    P.append(
        G(
            [
                B((0.2, 0.006, 0.17), (0, 0, 0), "pp", b=0.002),
                B((0.16, 0.007, 0.05), (0, 0, 0.04), "b", b=0.001),
                B((0.12, 0.007, 0.012), (0, 0, -0.02), "k", b=0),
                B((0.09, 0.007, 0.012), (0, 0, -0.045), "k", b=0),
            ],
            loc=(0, -r - 0.001, h * 0.49),
        )
    )
    P.append(B((0.012, 0.01, h - 0.1), (r * 0.98 * math.cos(0.9), r * 0.98 * math.sin(0.9), h / 2), "b", b=0.003))
    return P


S["drum"] = (
    k_drum,
    {
        "red": dict(a="#c8302a", b="#8e1f1a"),
        "blue": dict(a="#2c5ea8", b="#1d3f6a"),
        "rust": dict(a=("#9a5a3a", 0.8, 0.3), b=("#6a3a22", 0.85, 0.25)),
        "green": dict(a="#3a6a3a", b="#24452a"),
    },
)
S["barrel_oil"] = S["drum"]


# ---------- market ----------
def k_pile():
    ax, ay, az = 0.92 * 0.64, 0.92 * 0.48, 0.7 * 0.8
    P = [L([(r * 0.92, z * 0.8) for r, z in dome_prof(1.0, 0.7, 8)], (0, 0, 0), "a2", seg=28, sc=(0.64, 0.48, 1))]
    rnd = random.Random(5)
    for j in range(390):  # pieces sitting ON the mound surface (ellipsoid)
        t = rnd.uniform(0.04, 0.96)  # uniform over the dome AREA (Archimedes)
        u = math.sqrt(1 - t * t)
        a = rnd.random() * 2 * PI
        big = j < 34
        rr = rnd.uniform(0.05, 0.075) if big else rnd.uniform(0.026, 0.04)
        x, y = math.cos(a) * u * ax, math.sin(a) * u * ay
        z = az * math.sqrt(max(0.0, 1 - u * u))
        P.append(
            Ico(
                rr,
                (x, y, z - rr * 0.35),
                ("a", "b", "c", "a", "b")[j % 5],
                sc=(1, 1, 0.75),
                sub=2 if big else 1,
                rot=(rnd.random() * 3, rnd.random() * 3, rnd.random() * 3),
                smooth=not big,
            )
        )
    rnd = random.Random(7)
    for j in range(16):
        a = rnd.random() * 2 * PI
        u = rnd.uniform(0.92, 1.08)
        rr = rnd.uniform(0.035, 0.06)
        P.append(Ico(rr, (math.cos(a) * 0.68 * u, math.sin(a) * 0.53 * u, rr * 0.6), ("a", "b", "c")[j % 3], sc=(1, 1, 0.7), rot=(a, a * 2, 0)))
    spade = [
        Rd((0, 0, 0), (0, 0, 0.5), 0.017, "w", seg=8),
        B((0.12, 0.03, 0.03), (0, 0, 0.52), "w", b=0.008),
        Rd((-0.05, 0, 0.5), (-0.05, 0, 0.53), 0.012, "w"),
        Rd((0.05, 0, 0.5), (0.05, 0, 0.53), 0.012, "w"),
        C(0.022, 0.06, (0, 0, -0.02), "m", seg=10),
        Poly([(-0.1, -0.05), (0.1, -0.05), (0.09, -0.22), (0.0, -0.29), (-0.09, -0.22)], 0.012, (0, 0, 0), "m", b=0.003),
    ]
    P.append(G(spade, loc=(0.42, -0.2, 0.36), rot=(0.25, -0.3, 0.2)))
    scoop = [
        L([(0.0, 0), (0.07, 0), (0.08, 0.01), (0.085, 0.07), (0.075, 0.072), (0.07, 0.012), (0, 0.012)], (0, 0, 0), "w", seg=16),
        T(0.082, 0.006, (0, 0, 0.07), "wd", seg=16, mseg=4),
        Rd((0.08, 0, 0.04), (0.2, 0, 0.07), 0.012, "w", seg=8),
        Sp(0.016, (0.2, 0, 0.07), "wd", seg=8),
    ]
    P.append(G(scoop, loc=(-0.5, -0.32, 0.03), rot=(0.1, 0.2, 2.4)))
    return P


S["pile"] = (
    k_pile,
    {
        "grain": dict(a="#d9b25a", b="#c99a3a", c="#e8c873"),
        "coal": dict(a=("#1d1d1f", 0.35), b=("#2b2b2e", 0.45), c=("#3a3a3e", 0.3), a2=("#202022", 0.9)),
        "flowers": dict(a="#f2a83a", b="#e8475a", c="#f4f1e8"),
        "scrap": dict(a=("#7d7a74", 0.4, 0.7), b=("#9a5a3a", 0.8, 0.3), c=("#5a6a7a", 0.35, 0.6), a2=("#5a564e", 0.9)),
    },
    {"a": "satin", "b": "satin", "c": "satin", "a2": "fabric"},
)


def sack(Ln=0.62, R=0.3, fl=0.72, ra="a", rb="b", rc="c", word=None):
    """a filled jute sack lying along X: soft pillow body, gathered + tied ear, thin printed stripes, stitched seam, label"""
    prof = [
        (0, -Ln / 2),
        (R * 0.5, -Ln / 2 + 0.015),
        (R * 0.8, -Ln / 2 + 0.06),
        (R * 0.95, -Ln / 2 + 0.13),
        (R, -Ln / 2 + 0.22),
        (R * 0.98, 0.0),
        (R, Ln / 2 - 0.22),
        (R * 0.95, Ln / 2 - 0.13),
        (R * 0.8, Ln / 2 - 0.06),
        (R * 0.5, Ln / 2 - 0.015),
        (0, Ln / 2),
    ]
    P = [L(prof, (0, 0, 0), ra, ax="x", seg=20, sc=(fl, 1, 1))]
    for xx in (-Ln * 0.3, -Ln * 0.25, Ln * 0.25, Ln * 0.3):
        rr = R * 0.99 * (1.0 if abs(xx) < Ln / 2 - 0.22 else 0.97)
        P.append(L([(0, -0.008), (rr * 1.012, -0.008), (rr * 1.012, 0.008), (0, 0.008)], (xx, 0, 0), rb, ax="x", seg=20, sc=(fl, 1, 1)))
    ear = [(0.0, 0), (0.09, 0.0), (0.06, 0.03), (0.04, 0.05), (0.075, 0.085), (0.08, 0.11), (0.05, 0.125), (0, 0.13)]
    P += [L(ear, (Ln / 2 - 0.02, 0, 0), ra, ax="x", seg=10, sc=(0.85, 1, 1)), T(0.045, 0.014, (Ln / 2 + 0.04, 0, 0), "rp", ax="x", seg=12, mseg=6)]
    P.append(Dots((-Ln / 2 + 0.12, 0, R * fl - 0.004), (Ln / 2 - 0.12, 0, R * fl - 0.004), 10, 0.008, ra + "2", nrm=(0, 0, 1)))
    P.append(B((0.17, 0.02, 0.11), (0, -R + 0.006, 0.0), rc, b=0.004))
    P.append(B((0.13, 0.022, 0.022), (0, -R + 0.006, 0.022), ra + "2", b=0.002))
    for sy in (-1, 1):  # sewn corners poke out as little ears
        P.append(
            L(
                [(0.03, 0), (0.026, 0.026), (0.014, 0.042), (0, 0.048)],
                (-Ln / 2 + 0.035, sy * R * 0.62, 0),
                ra,
                seg=8,
                rot=(0, -PI / 2, -sy * 0.5),
                sc=(0.6, 1, 1),
            )
        )
    if word:
        P.append(Tx(word, (0, -R - 0.006, -0.07), 0.07, rb, depth=0.004))
    return P


def k_sacks():
    R, fl = 0.3, 0.8
    hz = R * fl
    return [
        G(sack(fl=fl, word="50 KG"), loc=(-0.31, 0.0, hz), rot=(0, 0, 0.03)),
        G(sack(fl=fl), loc=(0.31, 0.02, hz), rot=(0, 0, PI - 0.04)),
        G(sack(fl=fl), loc=(0.0, 0.03, hz + 2 * hz * 0.78), rot=(0.06, 0.0, 0.08)),
    ]


S["sacks"] = (
    k_sacks,
    {
        "jute": dict(a="#c9a46a", b="#2f7a45", c="#efe4c8"),
        "white": dict(a="#ece6d8", b="#c8302a", c="#f8f4ea"),
        "green": dict(a="#7a8a4a", b="#e8dcc0", c="#f2ecd8"),
        "flour": dict(a="#f4efe2", b="#2c5ea8", c="#e8dcc0"),
    },
    {"a": "fabric", "b": "fabric", "c": "gloss", "a2": "fabric"},
)


def k_basket():
    prof = [(0, 0), (0.19, 0)]
    for j in range(12):
        z = 0.03 + j * 0.022
        t = z / 0.3
        prof.append((0.2 + 0.075 * t + (0.006 if j % 2 else 0.0), z))
    prof += [(0.27, 0.3), (0, 0.3)]
    P = [L(prof, (0, 0, 0), "a", seg=28)]
    for j in range(16):
        a = 2 * PI * j / 16
        P.append(Rd((0.205 * math.cos(a), 0.205 * math.sin(a), 0.01), (0.282 * math.cos(a), 0.282 * math.sin(a), 0.3), 0.007, "b", seg=6))
    P += [T(0.282, 0.02, (0, 0, 0.305), "b", seg=32, mseg=8), T(0.2, 0.013, (0, 0, 0.012), "b", seg=24, mseg=6)]
    for sx in (-1, 1):
        P += [T(0.075, 0.013, (sx * 0.285, 0, 0.3), "b", ax=(0, 0, PI / 2), arc=(0, PI), seg=14, mseg=6, rot=(PI / 2, 0, PI / 2))]
    P += lumps_on(22, 0.46, 0.46, 0.11, 0.29, (0.045, 0.065), ["c", "c", "c2"], seed=5, sm=True, flat=0.95, k=0.85)
    for j in range(4):
        a = j * PI / 2 + 0.4
        P.append(Sp(0.05, (0.15 * math.cos(a), 0.15 * math.sin(a), 0.36), "gr", sc=(1.4, 0.6, 0.18), rot=(0, 0.3, a)))
    P += [B((0.06, 0.002, 0.04), (0.0, -0.296, 0.255), "m", b=0.001), Rd((0.0, -0.288, 0.302), (0.0, -0.296, 0.276), 0.0015, "m", seg=4)]  # tin price tag
    return P


S["basket"] = (
    k_basket,
    {
        "fruit": dict(a="#b5874a", b="#8a6238", c="#e8603a"),
        "veg": dict(a="#b5874a", b="#8a6238", c="#5a9a3a"),
        "flowers": dict(a="#c9a46a", b="#8a6238", c="#f2a83a"),
    },
    {"a": "wood", "b": "wood", "c": "gloss"},
)


def spoked(r, w, loc, rub="k", rim="m", n=12, ax="y"):
    """thin bicycle / cart wheel, axle along ax"""
    x, y, z = loc
    P = [T(r, 0.024, loc, rub, ax=ax, seg=32, mseg=8), T(r - 0.03, 0.012, loc, rim, ax=ax, seg=32, mseg=6), C(0.04, w, loc, rim, ax=ax, seg=12, b=0.006)]
    for j in range(n):
        a = 2 * PI * j / n
        if ax in ("y", "-y"):
            e = (x + (r - 0.03) * math.cos(a), y, z + (r - 0.03) * math.sin(a))
        else:
            e = (x, y + (r - 0.03) * math.cos(a), z + (r - 0.03) * math.sin(a))
        P.append(Rd(loc, e, 0.005, rim, seg=5))
    return [
        Part(
            "wheel",
            P,
            pivot=loc,
            axis={"y": (0, 1, 0), "-y": (0, 1, 0), "x": (1, 0, 0), "-x": (1, 0, 0)}.get(ax, (0, 0, 1)),
            kind="spin",
            group="wheel",
            radius=r,
        )
    ]


def k_thela():
    P = [B((1.7, 0.86, 0.06), (0, 0, 0.72), "b", b=0.012)]
    P += planks(1.68, 0.84, 0.765, 0.03, "b", 5, along="x", gap=0.008, b=0.005, r2="b2")
    for sy in (-1, 1):
        P += [
            B((1.74, 0.04, 0.12), (0, sy * 0.44, 0.82), "a", b=0.012, s=2),
            B((1.95, 0.07, 0.08), (-0.12, sy * 0.3, 0.65), "a", b=0.012, s=2),
            Rd((-1.08, sy * 0.3, 0.65), (-1.12, sy * 0.33, 0.95), 0.028, "a"),
            Rd((-1.12, sy * 0.33, 0.95), (-1.12, sy * 0.33, 1.05), 0.034, "k", seg=10),
            Rd((-0.95, sy * 0.3, 0.62), (-0.95, sy * 0.3, 0.0), 0.022, "a"),
        ]
    for sx in (-1, 1):
        P.append(B((0.04, 0.84, 0.12), (sx * 0.87, 0, 0.82), "a", b=0.012, s=2))
    for sx in (-0.45, 0.45):
        P.append(Rd((sx, -0.5, 0.33), (sx, 0.5, 0.33), 0.02, "ms"))
        for sy in (-1, 1):
            P += spoked(0.31, 0.06, (sx, sy * 0.5, 0.33))
            P.append(T(0.35, 0.02, (sx, sy * 0.5, 0.33), "a", ax="-y", arc=(0.3, PI - 0.3), seg=20, mseg=6, sc=(1, 1, 2.2)))
    rows = [(7, 4), (6, 3), (5, 2), (3, 1)]
    for k, (nx, ny) in enumerate(rows):
        for i in range(nx):
            for j in range(ny):
                P.append(
                    Sp(
                        0.075,
                        ((i - (nx - 1) / 2) * 0.15 - 0.15, (j - (ny - 1) / 2) * 0.15, 0.855 + k * 0.115),
                        "x" if (i + j + k) % 4 else "x2",
                        seg=8,
                        rings=5,
                    )
                )
    P += [
        Rd((0.32, 0.26, 0.78), (0.32, 0.26, 1.95), 0.022, "m"),
        C(0.035, 0.08, (0.32, 0.26, 0.9), "ms", seg=10),
        Fan(0.74, 0.3, (0.32, 0.12, 1.88), ["c", "wh"], n=8, sc=(1, 0.66, 1), droop=0.05, thick=0.02),
        Sp(0.03, (0.32, 0.12, 2.2), "c"),
    ]
    P += [
        C(0.12, 0.012, (0.62, -0.25, 0.79), "m", seg=18),
        Rd((0.62, -0.25, 0.79), (0.62, -0.25, 0.86), 0.006, "m"),
        L([(0.1, 0), (0.12, 0.03), (0, 0.035)], (0.62, -0.25, 0.86), "m", seg=16),
    ]
    return P


S["thela"] = (
    k_thela,
    {
        "fruit": dict(a="#3a6ab0", b="#8a6238", c="#d84a2a", x="#f1c232"),
        "veg": dict(a="#2f7a45", b="#8a6238", c="#f1c232", x="#5a9a3a"),
        "chaat": dict(a="#c8302a", b="#d9b25a", c="#2c5ea8", x="#e8c873"),
    },
    {"b": "wood", "c": "fabric", "x": "gloss"},
)


def k_stall():
    P = [B((2.0, 0.86, 0.92), (0, 0.02, 0.5), "a2", b=0.01), B((2.06, 0.92, 0.06), (0, 0.02, 0.03), "d", b=0.01)]
    for j in range(10):
        P.append(B((0.19, 0.03, 0.86), (-0.9 + j * 0.2, -0.42, 0.5), "a" if j % 2 else "a3", b=0.006, s=1))
    P += [B((2.1, 1.0, 0.06), (0, 0.0, 0.98), "b", b=0.015, s=2), B((2.02, 0.04, 0.08), (0, -0.44, 0.9), "a2", b=0.01)]
    P += plate(0, -0.44, 0.55, 0.9, 0.24, r="wh", rb="c", scr="m")
    for sx in (-0.97, 0.97):
        for sy in (-0.42, 0.42):
            P += [Rd((sx, sy, 1.0), (sx, sy, 2.2 - (0.12 if sy < 0 else 0)), 0.035, "w"), C(0.05, 0.06, (sx, sy, 1.04), "ms", seg=10)]
    n = 8
    for j in range(n):
        x = -1.05 + 2.1 * (j + 0.5) / n
        P.append(B((2.1 / n + 0.004, 1.2, 0.03), (x, -0.06, 2.16), "c" if j % 2 == 0 else "wh", b=0.008, rot=(-0.2, 0, 0)))
    for j in range(12):
        x = -1.05 + 2.1 * (j + 0.5) / 12
        semi = [(0.0875 * math.cos(a), -0.0875 * math.sin(a)) for a in [PI * q / 8 for q in range(9)]]
        P.append(Poly(semi, 0.02, (x, -0.66, 2.04), "c" if j % 2 else "wh", b=0.004))
    P.append(B((2.12, 0.03, 0.06), (0, -0.66, 2.05), "c2", b=0.01))
    for k, x in enumerate((-0.65, 0.0, 0.65)):
        P += [B((0.5, 0.42, 0.14), (x, -0.05, 1.08), "w", b=0.012, s=2), B((0.46, 0.38, 0.02), (x, -0.05, 1.15), "wd", b=0)]
        P += lumps_on(14, 0.42, 0.34, 0.1, 1.13, (0.045, 0.06), ["x", "x2", "x"], seed=11 + k, sm=True, flat=0.95)
    P += [Rd((0, -0.2, 2.06), (0, -0.2, 1.8), 0.004, "k"), C(0.025, 0.04, (0, -0.2, 1.79), "k", seg=8), Sp(0.045, (0, -0.2, 1.73), "l")]
    P += [C(0.11, 0.012, (0.8, 0.25, 1.02), "m", seg=18), L([(0.09, 0), (0.11, 0.025), (0, 0.03)], (0.8, 0.25, 1.03), "m", seg=16)]
    return P


S["stall"] = (
    k_stall,
    {
        "red": dict(a="#a87a48", b="#e8dcc0", c="#c8302a", x="#f1c232"),
        "blue": dict(a="#8a6238", b="#e8dcc0", c="#2c5ea8", x="#e8603a"),
        "green": dict(a="#a87a48", b="#e8dcc0", c="#2f7a45", x="#e8475a"),
        "yellow": dict(a="#8a6238", b="#e8dcc0", c="#f1b632", x="#5a9a3a"),
    },
    {"a": "wood", "a3": "wood", "a2": "wood", "b": "wood", "c": "fabric", "c2": "fabric", "x": "gloss"},
)


def k_machine():
    P = [B((1.06, 0.8, 0.12), (0, 0, 0.07), "d", b=0.02, s=2)]
    P += [C(0.05, 0.03, (sx * 0.45, sy * 0.33, 0.015), "k", seg=10) for sx in (-1, 1) for sy in (-1, 1)]
    P += [Dots((-0.46, -0.401, 0.07), (0.46, -0.401, 0.07), 6, 0.014, "m")]
    P.append(B((0.88, 0.64, 0.72), (0, 0, 0.5), "a", b=0.05, s=3))
    P += [B((0.56, 0.014, 0.42), (-0.1, -0.325, 0.47), "a2", b=0.01, s=2)] + screws(-0.1, -0.332, 0.47, 0.56, 0.42, rad=0.012, inset=0.03)
    P += plate(-0.1, -0.333, 0.78, 0.3, 0.07, r="wh", rb="gd", scr=None)
    for j in range(6):
        P.append(B((0.012, 0.36, 0.03), (0.445, 0, 0.32 + j * 0.06), "d", b=0.004))
    prof = [(0.1, 0), (0.12, 0.03), (0.3, 0.3), (0.33, 0.32), (0.33, 0.35), (0.29, 0.35), (0.27, 0.33), (0, 0.33)]
    P += [L(prof, (0.08, 0.02, 0.86), "m", seg=28), C(0.26, 0.01, (0.08, 0.02, 1.18), "d", seg=24)]
    P += lumps_on(10, 0.42, 0.42, 0.05, 1.18, (0.035, 0.05), ["x"], seed=9, flat=0.8)
    P += [
        Rd((-0.33, 0.24, 0.86), (-0.33, 0.24, 1.32), 0.05, "ms", seg=12),
        L([(0.07, 0), (0.07, 0.05), (0.03, 0.08), (0, 0.08)], (-0.33, 0.24, 1.32), "ms", seg=12),
    ]
    hx = 0.47
    P += [
        Rd((0.44, 0.1, 0.6), (hx, 0.1, 0.6), 0.03, "ms"),
        T(0.2, 0.022, (hx, 0.1, 0.6), "m", ax="x", seg=28, mseg=8),
        C(0.05, 0.06, (hx, 0.1, 0.6), "m", ax="x", seg=14),
    ]
    for j in range(5):
        a = 2 * PI * j / 5
        P.append(Rd((hx, 0.1, 0.6), (hx, 0.1 + 0.19 * math.cos(a), 0.6 + 0.19 * math.sin(a)), 0.012, "m", seg=6))
    P += [Rd((hx, 0.1, 0.79), (hx + 0.04, 0.1, 0.79), 0.012, "m"), C(0.02, 0.06, (hx + 0.06, 0.1, 0.79), "k", ax="x", seg=10)]
    P += [B((0.28, 0.16, 0.05), (0.2, -0.38, 0.36), "m", b=0.01, rot=(-0.35, 0, 0)), B((0.3, 0.16, 0.04), (0.2, -0.43, 0.16), "ms", b=0.01)]
    P += [
        B((0.07, 0.2, 0.28), (-0.47, -0.05, 0.62), "d", b=0.015, s=2),
        C(0.025, 0.02, (-0.51, -0.1, 0.68), "rd", ax="-x", seg=12),
        C(0.025, 0.02, (-0.51, 0.0, 0.68), "gr", ax="-x", seg=12),
        Rd((-0.505, -0.05, 0.56), (-0.53, -0.05, 0.6), 0.008, "m"),
    ]
    return P


S["machine"] = (
    k_machine,
    {
        "green": dict(a="#4f7a5a", x="#c9a46a"),
        "blue": dict(a="#3c5f8a", x="#c9a46a"),
        "orange": dict(a="#d07a2a", x="#8a6a4a"),
        "grey": dict(a="#7d8288", x="#c9a46a"),
    },
    {"x": "fabric"},
)


def k_press():
    P = [
        B((0.85, 0.6, 0.22), (0, 0, 0.11), "d", b=0.03, s=2),
        B((0.6, 0.45, 0.05), (0, 0, 0.245), "m", b=0.01),
        B((0.34, 0.28, 0.18), (0, 0, 0.36), "yl", b=0.02, s=2),
        B((0.345, 0.285, 0.012), (0, 0, 0.36), "yl2", b=0),
    ]
    for j in range(5):
        P.append(B((0.03, 0.01, 0.1), (-0.24 + j * 0.12, -0.305, 0.11), "k", b=0, rot=(0, 0.6, 0)))
    P.append(B((0.62, 0.008, 0.11), (0, -0.302, 0.11), "yl", b=0.002))
    for sx in (-0.33, 0.33):
        P += [
            C(0.05, 1.42, (sx, 0, 0.93), "a", seg=20),
            C(0.075, 0.05, (sx, 0, 0.245), "m", seg=6, b=0.006),
            C(0.075, 0.05, (sx, 0, 1.56), "m", seg=6, b=0.006),
            C(0.07, 0.05, (sx, 0, 1.745), "m", seg=6, b=0.006),
            C(0.03, 0.04, (sx, 0, 1.785), "m", seg=10),
        ]
    P += [
        B((0.86, 0.36, 0.24), (0, 0, 1.6), "a", b=0.04, s=2),
        C(0.13, 0.32, (0, 0, 1.34), "a", seg=24, b=0.02),
        T(0.135, 0.012, (0, 0, 1.22), "m", seg=24, mseg=6),
        C(0.07, 0.3, (0, 0, 1.04), "ch", seg=20),
        B((0.68, 0.34, 0.08), (0, 0, 0.86), "a", b=0.02, s=2),
    ]
    for sx in (-0.33, 0.33):
        P.append(C(0.07, 0.1, (sx, 0, 0.86), "m", seg=16, b=0.008))
    P += [
        C(0.075, 0.03, (0.22, -0.19, 1.6), "m", ax="-y", seg=20),
        C(0.062, 0.032, (0.22, -0.192, 1.6), "wh", ax="-y", seg=20),
        B((0.006, 0.006, 0.05), (0.23, -0.21, 1.61), "rd", b=0, rot=(0, -0.6, 0)),
    ]
    P += [Tu([(0.4, 0.05, 1.52), (0.43, 0.05, 1.3), (0.42, 0.1, 0.7), (0.38, 0.15, 0.25)], 0.018, "k", n=4)]
    P.append(
        Part(
            "lever",
            [Rd((-0.35, -0.2, 0.22), (-0.4, -0.22, 0.7), 0.02, "m"), Sp(0.04, (-0.4, -0.22, 0.72), "rd")],
            pivot=(-0.35, -0.2, 0.22),
            axis=(1, 0, 0),
            kind="turn",
            lo=-20,
            hi=40,
        )
    )
    return P


S["press"] = (k_press, {"cast": dict(a="#3a3e44"), "green": dict(a="#4f6a4e"), "red": dict(a="#8e2a24")}, {"a": "paint"})


def pot(r, h, plant, roles):
    prof = [
        (0, 0),
        (r * 0.66, 0),
        (r * 0.7, 0.015),
        (r * 0.96, h * 0.82),
        (r * 1.06, h * 0.83),
        (r * 1.08, h * 0.88),
        (r * 1.08, h),
        (r * 0.94, h),
        (r * 0.92, h * 0.95),
        (0, h * 0.95),
    ]
    P = [
        L(prof, (0, 0, 0), roles[0], seg=24),
        C(r * 0.9, 0.012, (0, 0, h * 0.95), "soil", seg=20),
        C(r * 0.82, 0.02, (0, 0, -0.005), roles[1], seg=20, b=0.005),
    ]
    P.append(T(r * 0.88, 0.008, (0, 0, h * 0.45), roles[1], seg=24, mseg=4))
    if plant == "bush":
        rnd = random.Random(3)
        for j in range(9):
            a = rnd.random() * 2 * PI
            u = rnd.uniform(0, 0.6)
            P.append(
                Ico(
                    r * rnd.uniform(0.45, 0.62),
                    (math.cos(a) * r * u, math.sin(a) * r * u, h + r * rnd.uniform(0.3, 0.75)),
                    "gr" if j % 3 else "gr2",
                    sc=(1, 1, 0.85),
                    sub=2,
                    smooth=True,
                )
            )
    elif plant == "spiky":
        for j in range(10):
            a = 2 * PI * j / 10
            tilt = 0.35 + 0.25 * (j % 2)
            P.append(
                Sp(0.2, (math.cos(a) * 0.08, math.sin(a) * 0.08, h + 0.16), "gr" if j % 2 else "gr2", sc=(0.18, 0.06, 1.0), seg=8, rings=6, rot=(0, tilt, a))
            )
    else:
        for j, (dx, dy, hh) in enumerate(((0.0, 0.0, 0.3), (0.06, 0.04, 0.24), (-0.06, 0.03, 0.22))):
            top = (dx, dy, h + hh)
            P += [Rd((0, 0, h), top, 0.008, "gr2", seg=5), Sp(0.045, top, roles[2], sc=(1, 1, 0.6), seg=10), Sp(0.02, (dx, dy, h + hh + 0.022), "yl", seg=6)]
            P.append(Sp(0.05, (dx * 0.5 + 0.03, dy * 0.5, h + hh * 0.45), "gr", sc=(1.2, 0.5, 0.15), seg=8, rings=5, rot=(0, 0.4, j * 2)))
    return P


def k_pots():
    return [
        G(pot(0.3, 0.42, "bush", ("a", "b", "c")), loc=(-0.52, 0.18, 0)),
        G(pot(0.24, 0.34, "spiky", ("a", "b", "c")), loc=(0.52, 0.22, 0)),
        G(pot(0.18, 0.26, "flower", ("b", "a", "c")), loc=(0.0, -0.36, 0)),
    ]


S["pots"] = (
    k_pots,
    {
        "clay": dict(a="#b5673a", b="#9a5230", c="#e8475a"),
        "brass": dict(a=("#c9a44a", 0.3, 0.9), b=("#b08a3a", 0.35, 0.85), c="#f2a83a"),
        "steel": dict(a=("#b9bcc0", 0.26, 0.9), b=("#9a9da2", 0.3, 0.85), c="#c83a8a"),
    },
    {"a": "clay", "b": "clay", "c": "satin"},
)


def k_tarp():
    fz = lambda u, v: 0.012 * math.sin(u * 7.0 + v * 2.0) + 0.008 * math.sin(v * 9.0 - u * 3) + 0.02 * max(abs(u), abs(v)) ** 6
    P = [Sheet(2.6, 1.72, 36, 24, fz, (0, 0, 0), "a", thick=0.008)]
    for j in range(9):
        x = -1.3 + j * 2.6 / 8
        for y in (-0.85, 0.85):
            P.append(T(0.018, 0.006, (x, y, 0.03), "m", seg=10, mseg=4))
    for y in (-0.55, 0.0, 0.55):
        for x in (-1.33, 1.33):
            P.append(T(0.018, 0.006, (x, y, 0.03), "m", seg=10, mseg=4))
    for k, (x, y) in enumerate(((-1.38, -0.9), (1.4, -0.88), (1.38, 0.9), (-1.4, 0.88))):
        P.append(Ico(0.09, (x * 0.94, y * 0.96, 0.059), "gy", sc=(1.2, 1, 0.65), sub=1, rot=(0, 0, k * 2)))
    rnd = random.Random(12)
    for j in range(54):
        x, y = rnd.uniform(-1.15, -0.1), rnd.uniform(-0.7, 0.7)
        P.append(Sp(0.032, (x, y, 0.035), "x", sc=(1.9, 0.6, 0.6), seg=6, rings=4, rot=(0, 0, rnd.random() * PI)))
    for j in range(5):
        x, y = 0.35 + (j % 3) * 0.32, -0.4 + (j // 3) * 0.7
        P.append(L(dome_prof(0.24, 0.1, 5), (x, y, 0.02), "y", seg=16, sc=(1, 0.8, 1)))
        P.append(G(lumps_on(7, 0.36, 0.3, 0.09, 0.02, (0.022, 0.03), ["y", "y2"], seed=20 + j, flat=0.7, k=0.7), loc=(x, y, 0)))
    bprof = [(0, 0), (0.1, 0)] + [(0.1 + 0.035 * j / 6 + (0.004 if j % 2 else 0), 0.01 + j * 0.018) for j in range(7)] + [(0.14, 0.12), (0, 0.12)]
    P += [L(bprof, (-0.75, 0.62, 0.0), "wl", seg=20), T(0.142, 0.012, (-0.75, 0.62, 0.122), "w", seg=20, mseg=6)]
    P.append(G(lumps_on(12, 0.24, 0.24, 0.025, 0.1, (0.022, 0.03), ["x"], seed=31, flat=0.8, k=0.8), loc=(-0.75, 0.62, 0)))
    P += [Rd((0.95, 0.55, 0.03), (1.25, 0.45, 0.09), 0.015, "w"), B((0.25, 0.012, 0.07), (0.92, 0.6, 0.035), "w", b=0.004, rot=(0, 0, -0.3))]
    return P


S["tarp"] = (
    k_tarp,
    {
        "blue": dict(a="#2c6ab0", x="#c8302a", y="#e8c873"),
        "green": dict(a="#3f6b3a", x="#c8302a", y="#e8c873"),
        "orange": dict(a="#e07a2a", x="#7a2a24", y="#f4ecd4"),
    },
    {"a": "plastic", "x": "gloss", "y": "fabric"},
)


def k_table():
    P = planks(1.4, 0.8, 0.765, 0.05, "a", 4, along="x", gap=0.006, b=0.012)
    P += [
        B((0.41, 0.03, 0.1), (-0.425, -0.345, 0.69), "a2", b=0.008),  # front apron, open for the drawer
        B((0.41, 0.03, 0.1), (0.425, -0.345, 0.69), "a2", b=0.008),
        B((1.26, 0.03, 0.1), (0, 0.345, 0.69), "a2", b=0.008),
        B((0.03, 0.66, 0.1), (-0.63, 0, 0.69), "a2", b=0.008),
        B((0.03, 0.66, 0.1), (0.63, 0, 0.69), "a2", b=0.008),
    ]
    P += legs4(1.24, 0.66, 0.0, 0.74, 0.042, "a")
    P += [
        B((1.2, 0.035, 0.035), (0, 0, 0.16), "a2", b=0.008),
        B((0.035, 0.66, 0.035), (-0.62, 0, 0.16), "a2", b=0.008),
        B((0.035, 0.66, 0.035), (0.62, 0, 0.16), "a2", b=0.008),
    ]
    P += drawer(0, -0.36, 0.69, 0.44, 0.085, "a", "gd", t=0.018, hw=0.08, out=0.24, recess=False)
    for j in range(6):
        P.append(B((0.21, 0.29, 0.004), (-0.35 + 0.01 * (j % 2), -0.05, 0.792 + j * 0.005), "pp", b=0.001, rot=(0, 0, 0.12 * ((j * 7) % 3 - 1))))
    for j, (c, t) in enumerate((("rd", 0.045), ("bl", 0.04), ("gr", 0.038))):
        P.append(
            G(
                [B((0.24, 0.17, t), (0, 0, 0), c, b=0.006, s=1), B((0.226, 0.162, t * 0.8), (0.008, 0, 0), "pp", b=0.002)],
                loc=(0.3, 0.05, 0.79 + t / 2 + sum((0.045, 0.04, 0.038)[:j])),
                rot=(0, 0, 0.1 * (j - 1)),
            )
        )
    P += [
        L([(0, 0), (0.035, 0), (0.038, 0.04), (0.02, 0.055), (0.018, 0.07), (0, 0.07)], (-0.05, 0.2, 0.79), "g", seg=12),
        C(0.012, 0.012, (-0.05, 0.2, 0.866), "k", seg=8),
        Rd((-0.08, 0.15, 0.795), (0.05, 0.12, 0.795), 0.006, "k", seg=6),
    ]
    return P


S["table"] = (
    k_table,
    {"wood": dict(a="#8a5a34"), "light": dict(a="#c99a5a"), "white": dict(a="#e8e4dc"), "dark": dict(a="#4a3020")},
    {"a": "wood", "a2": "wood"},
)


def k_tempo():
    P = [B((2.8, 0.8, 0.1), (-0.05, 0, 0.5), "d", b=0.02)]
    P += tyre(0.28, 0.18, (1.1, 0, 0.28)) + [T(0.33, 0.03, (1.1, 0, 0.28), "a", ax="-y", arc=(0.25, PI - 0.25), sc=(1, 1, 3.4), mseg=8)]
    P += [Rd((1.1, -0.11, 0.28), (1.0, -0.1, 0.75), 0.025, "ms"), Rd((1.1, 0.11, 0.28), (1.0, 0.1, 0.75), 0.025, "ms")]
    P += [
        B((0.85, 1.3, 0.95), (0.95, 0, 1.08), "a", b=0.14, s=3),
        B((0.42, 0.62, 0.36), (1.26, 0, 0.64), "a", b=0.1, s=3),
        B((0.95, 1.38, 0.06), (0.95, 0, 1.58), "a2", b=0.03, s=2),
        B((0.2, 1.3, 0.035), (1.44, 0, 1.53), "a2", b=0.01, rot=(0, 0.25, 0)),
    ]
    P += [
        B((0.04, 1.06, 0.46), (1.375, 0, 1.24), "g", b=0.02),
        B((0.05, 1.12, 0.04), (1.38, 0, 1.48), "d", b=0.01),
        B((0.05, 1.12, 0.04), (1.38, 0, 1.0), "d", b=0.01),
        Rd((1.405, -0.25, 1.04), (1.405, -0.05, 1.3), 0.008, "k"),
    ]
    for sy in (-1, 1):
        P += [
            C(0.065, 0.04, (1.47, sy * 0.2, 0.74), "l", ax="x", seg=16),
            T(0.068, 0.012, (1.49, sy * 0.2, 0.74), "ch", ax="x", seg=16, mseg=6),
            B((0.03, 0.07, 0.04), (1.47, sy * 0.24, 0.86), "yl", b=0.008),
            B((0.5, 0.02, 0.6), (0.95, sy * 0.655, 1.1), "d", b=0.01),
            Rd((0.68, sy * 0.67, 0.85), (0.68, sy * 0.67, 1.3), 0.012, "ch"),
            Rd((1.35, sy * 0.6, 1.35), (1.45, sy * 0.68, 1.42), 0.01, "ch"),
            B((0.03, 0.1, 0.16), (1.46, sy * 0.68, 1.42), "d", b=0.01),
        ]
    for j in range(4):
        P.append(B((0.03, 0.4, 0.025), (1.475, 0, 0.56 + j * 0.05), "ch", b=0.006))
    P += [B((0.08, 0.72, 0.07), (1.49, 0, 0.46), "ch", b=0.02, s=2), B((0.02, 0.26, 0.09), (1.5, 0, 0.62), "yl", b=0.005)]
    P += [B((1.75, 1.36, 0.08), (-0.4, 0, 0.6), "b", b=0.01), B((0.04, 1.36, 0.45), (0.47, 0, 0.86), "b", b=0.01)]
    for k in range(3):
        for sy in (-1, 1):
            P.append(B((1.75, 0.04, 0.12), (-0.4, sy * 0.66, 0.71 + k * 0.135), "b" if k % 2 else "b2", b=0.008))
        P.append(B((0.04, 1.36, 0.12), (-1.275, 0, 0.71 + k * 0.135), "b" if k % 2 else "b2", b=0.008))
    for x in (-1.25, -0.4, 0.44):
        for sy in (-1, 1):
            P.append(B((0.06, 0.04, 0.5), (x, sy * 0.7, 0.86), "a", b=0.01))
    for sy in (-1, 1):
        P += [
            C(0.02, 0.1, (-1.29, sy * 0.5, 0.62), "ms", ax="y", seg=8),
            Tu([(-1.3, sy * 0.66, 1.02), (-1.45, sy * 0.67, 0.85), (-1.33, sy * 0.67, 0.68)], 0.008, "ms", mseg=5),
            B((0.03, 0.12, 0.08), (-1.31, sy * 0.62, 0.95), "rd", b=0.01),
        ]
    for x, y, sz, r in ((-0.95, -0.35, 0.36, "x"), (-0.95, 0.35, 0.36, "x2"), (-0.55, -0.35, 0.32, "x2"), (-0.95, 0.0, 0.3, "x")):
        P += [B((sz, 0.34, sz), (x, y, 0.64 + sz / 2), r, b=0.012), B((sz + 0.006, 0.05, sz + 0.006), (x, y, 0.64 + sz / 2), "w", b=0.004)]
    P.append(G(sack(0.5, 0.2, 0.85, "y", "x", "pp"), loc=(-0.2, 0.2, 0.81), rot=(0, 0, 1.5)))
    P.append(G(sack(0.5, 0.2, 0.85, "y", "x", "pp"), loc=(-0.95, 0.15, 1.13), rot=(0, 0, 0.2)))
    for sy in (-1, 1):
        P += tyre(0.28, 0.18, (-0.75, sy * 0.58, 0.28)) + [T(0.33, 0.03, (-0.75, sy * 0.58, 0.28), "a", ax="-y", arc=(0.2, PI - 0.2), sc=(1, 1, 3.0), mseg=8)]
    for sy in (-0.45, 0.45):
        P.append(Rd((0.6, sy, 1.62), (1.3, sy, 1.62), 0.016, "ms"))
    return P


S["tempo"] = (
    k_tempo,
    {
        "yellow": dict(a="#f1c232", b="#2f7a45", x="#c99a5a", y="#e8dcc0"),
        "blue": dict(a="#2c6ab0", b="#c99a5a", x="#c8302a", y="#e8dcc0"),
        "green": dict(a="#2f7a45", b="#f1c232", x="#c99a5a", y="#d9c08a"),
    },
    {"a": "gloss", "b": "wood", "b2": "wood", "x": "wood", "x2": "wood", "y": "fabric"},
)


def k_bricks():
    P = [B((1.7, 0.1, 0.08), (0, y, 0.04), "w", b=0.008) for y in (-0.3, 0.0, 0.3)]
    P += planks(1.72, 0.74, 0.105, 0.03, "w", 9, along="y", gap=0.012, b=0.005)
    P.append(B((1.58, 0.56, 0.6), (0, 0, 0.42), "a2", b=0))
    z0, Lb, Wb, Hb = 0.12, 0.32, 0.15, 0.095
    rnd = random.Random(5)
    for rr in range(6):
        z = z0 + 0.05 + rr * 0.1
        odd = rr % 2
        xs = [(-0.66 + i * 0.33, Lb) for i in range(5)] if not odd else [(-0.495 + i * 0.33, Lb) for i in range(4)] + [(-0.7475, 0.155), (0.7475, 0.155)]
        for j in range(4):
            y = -0.2325 + j * 0.155
            for x, ln in xs:
                if rr < 5 and 0 < j < 3 and abs(x) < 0.6:
                    continue
                P.append(B((ln, Wb, Hb), (x, y, z), "a" if rnd.random() < 0.6 else "b", b=0.012, s=1))
    for x, y, rz in ((-0.33, -0.08, 0.05), (0.0, 0.08, -0.04), (0.33, -0.05, 0.08)):
        P.append(B((Lb, Wb, Hb), (x, y, z0 + 0.65), "a", b=0.012, s=1, rot=(0, 0, rz)))
    for x in (-0.48, 0.48):
        P += [
            B((0.035, 0.006, 0.62), (x, -0.314, 0.43), "m", b=0.002),
            B((0.035, 0.006, 0.62), (x, 0.314, 0.43), "m", b=0.002),
            B((0.035, 0.64, 0.006), (x, 0, 0.721), "m", b=0.002),
            B((0.05, 0.012, 0.04), (x, -0.32, 0.3), "m", b=0.004),
        ]
    P.append(
        G(
            [
                Poly([(0, 0.0), (0.16, -0.06), (0.2, 0.0), (0.16, 0.06)], 0.006, (0, 0, 0), "m", plane="xy"),
                Rd((0.0, 0, 0.0), (-0.05, 0, 0.05), 0.008, "m"),
                Rd((-0.05, 0, 0.05), (-0.16, 0, 0.05), 0.016, "w"),
            ],
            loc=(0.45, 0.1, 0.725),
            rot=(0, 0, 0.6),
        )
    )
    return P


S["bricks"] = (
    k_bricks,
    {"red": dict(a="#a5482f", b="#8e3a24"), "yellow": dict(a="#d9a65a", b="#c4904a"), "grey": dict(a="#8a8a86", b="#6e6e6a")},
    {"a": "clay", "b": "clay", "a2": "clay"},
)


def k_board():
    P = [B((1.06, 0.03, 0.74), (0, 0, 1.13), "a", b=0.004)]
    for zz in (0.745, 1.515):
        P.append(B((1.16, 0.06, 0.06), (0, 0.0, zz), "b", b=0.012, s=2))
    for xx in (-0.55, 0.55):
        P.append(B((0.06, 0.06, 0.83), (xx, 0, 1.13), "b", b=0.012, s=2))
    P += screws(0, -0.031, 1.13, 1.16, 0.83, rad=0.012, r="m", inset=0.03)
    P += [B((1.04, 0.06, 0.02), (0, -0.035, 0.775), "b", b=0.006), B((1.04, 0.01, 0.025), (0, -0.062, 0.785), "b", b=0.003)]
    P += [C(0.008, 0.07, (-0.3 + j * 0.09, -0.04, 0.795), "wh", ax="x", seg=6) for j in range(3)]
    P += [B((0.12, 0.045, 0.03), (0.3, -0.035, 0.8), "w", b=0.008), B((0.12, 0.045, 0.012), (0.3, -0.035, 0.782), "k", b=0.003)]
    for xx in (-0.42, 0.42):
        P += [B((0.05, 0.04, 1.48), (xx, 0.035, 0.74), "b", b=0.008), B((0.08, 0.09, 0.04), (xx, 0.01, 0.02), "b", b=0.008)]
    P += [
        B((0.42, 0.05, 0.06), (0, 0.0, 1.575), "b", b=0.012, s=2),
        Sp(0.022, (-0.23, -0.01, 1.575), "gd", seg=8),
        Sp(0.022, (0.23, -0.01, 1.575), "gd", seg=8),
    ]
    for j, (x, ln) in enumerate(((-0.18, 0.5), (-0.12, 0.62), (-0.2, 0.46), (-0.08, 0.7))):
        P.append(B((ln, 0.004, 0.018), (x, -0.016, 1.38 - j * 0.1), "c", b=0))
    P += [
        B((0.4, 0.004, 0.008), (-0.18, -0.016, 1.43), "c", b=0),
        T(0.07, 0.006, (0.33, -0.016, 1.2), "c", ax="-y", seg=16, mseg=4),
        Rd((0.29, -0.016, 1.06), (0.33, -0.016, 1.02), 0.006, "c", seg=5),
        Rd((0.33, -0.016, 1.02), (0.42, -0.016, 1.12), 0.006, "c", seg=5),
    ]
    return P


S["board"] = (
    k_board,
    {
        "white": dict(a=("#f2f0ea", 0.25), b="#8a6238", c="#2a3a8a"),
        "green": dict(a=("#2f5a3a", 0.85), b="#8a6238", c="#e8e4d8"),
        "black": dict(a=("#1d1f22", 0.85), b="#8a6238", c="#e8e4d8"),
    },
    {"b": "wood", "c": "powder"},
)


def k_sign():
    P = [B((1.5, 0.05, 0.58), (0, 0, 1.62), "a", b=0.02, s=2), B((1.54, 0.03, 0.62), (0, 0.022, 1.62), "ms", b=0.012, s=2)]  # face + pressed steel tray
    for zz in (1.35, 1.89):
        P.append(B((1.44, 0.012, 0.03), (0, -0.03, zz), "b", b=0.004))
    for xx in (-0.705, 0.705):
        P.append(B((0.03, 0.012, 0.51), (xx, -0.03, 1.62), "b", b=0.004))
    P.append(Poly([(-0.42, -0.06), (0.16, -0.06), (0.16, -0.15), (0.42, 0), (0.16, 0.15), (0.16, 0.06), (-0.42, 0.06)], 0.012, (0, -0.032, 1.62), "b", b=0.003))
    for xx in (-0.6, 0.6):
        P += [
            C(0.035, 1.95, (xx, 0.05, 0.975), "d", seg=14, b=0.006),
            L([(0.04, 0), (0.045, 0.02), (0.035, 0.045), (0, 0.05)], (xx, 0.05, 1.95), "d", seg=14),
            C(0.05, 0.08, (xx, 0.05, 0.04), "ash", seg=14, b=0.01),
            B((0.14, 0.09, 0.012), (xx, 0.05, 0.006), "ms", b=0.004),
        ]
        P += [C(0.011, 0.012, (xx + dx, 0.05 + dy, 0.016), "m", seg=6, b=0.002) for dx in (-0.05, 0.05) for dy in (-0.028, 0.028)]  # anchor nuts
        for zz in (1.42, 1.82):  # U-bolt clamps round the posts, nuts on the face
            P += [
                B((0.12, 0.03, 0.05), (xx, 0.032, zz), "ms", b=0.006),
                T(0.042, 0.008, (xx, 0.05, zz), "m", arc=(0.0, PI), seg=14, mseg=6),
                Rd((xx - 0.042, 0.05, zz), (xx - 0.042, 0.0, zz), 0.008, "m", seg=6),
                Rd((xx + 0.042, 0.05, zz), (xx + 0.042, 0.0, zz), 0.008, "m", seg=6),
            ]
            P += hexbolt(xx - 0.042, -0.025, zz, 0.014, "m") + hexbolt(xx + 0.042, -0.025, zz, 0.014, "m")
        P += [B((0.07, 0.04, 0.1), (xx, 0.032, 1.17), "ms", b=0.008)]
    # a smaller distance plate hung under the main board
    P += [
        B((0.62, 0.035, 0.2), (0, 0.0, 1.19), "wh", b=0.014, s=2),
        B((0.58, 0.012, 0.016), (0, -0.02, 1.27), "a", b=0.003),
        B((0.58, 0.012, 0.016), (0, -0.02, 1.11), "a", b=0.003),
        Tx("1 KM", (0, -0.02, 1.19), 0.1, "ink", depth=0.005),
    ]
    P += hexbolts((-0.28, -0.018, 1.19), (0.28, -0.018, 1.19), 2, 0.012, "m", washer=False)
    P += [B((1.16, 0.03, 0.05), (0, 0.032, 1.19), "ms", b=0.008)]
    for xx in (-0.48, 0.48):
        P += hexbolt(xx, -0.025, 1.84, 0.013, "m") + hexbolt(xx, -0.025, 1.4, 0.013, "m")
    P.append(B((0.3, 0.008, 0.07), (-0.5, -0.03, 1.4), "wh", b=0.003))  # reflector strip / route number
    return P


S["sign"] = (
    k_sign,
    {
        "yellow": dict(a="#f1c232", b="#2a2a2a"),
        "blue": dict(a="#2c5ea8", b="#f2f0ea"),
        "green": dict(a="#2f7a45", b="#f2f0ea"),
        "red": dict(a="#c8302a", b="#f2f0ea"),
    },
    {"a": "gloss"},
)


def k_scale():
    P = [
        B((0.42, 0.36, 0.05), (0, 0, 0.025), "a", b=0.012, s=2),
        B((0.3, 0.26, 0.06), (0, 0, 0.08), "a2", b=0.01, s=2),
        L(
            [(0.035, 0), (0.04, 0.03), (0.028, 0.08), (0.022, 0.5), (0.03, 0.55), (0.022, 0.6), (0.02, 0.73), (0.03, 0.75), (0, 0.76)],
            (0, 0, 0.11),
            "a",
            seg=14,
        ),
        B((0.84, 0.03, 0.035), (0, 0, 0.86), "a", b=0.008, s=2),
        C(0.032, 0.05, (0, 0, 0.86), "gd", ax="-y", seg=14),
        Rd((0, -0.02, 0.86), (0, -0.02, 0.99), 0.006, "k"),
        T(0.12, 0.008, (0, 0.0, 0.86), "a", ax="-y", arc=(PI / 2 - 0.45, PI / 2 + 0.45), seg=16, mseg=5),
    ]
    for j in range(5):
        a = PI / 2 - 0.36 + 0.18 * j
        P.append(B((0.004, 0.006, 0.02), (0.125 * math.cos(a), -0.004, 0.86 + 0.125 * math.sin(a)), "k", b=0, rot=(0, PI / 2 - a, 0)))
    dish = [(0, 0), (0.09, 0), (0.115, 0.022), (0.12, 0.038), (0.112, 0.04), (0.086, 0.012), (0, 0.012)]
    for sx in (-1, 1):
        cx = sx * 0.4
        P += [T(0.018, 0.005, (cx, 0, 0.84), "a", ax="-y", seg=10, mseg=4), L(dish, (cx, 0, 0.42), "b", seg=24)]
        for j in range(3):
            a = PI / 2 + 2 * PI * j / 3
            P.append(Rd((cx, 0, 0.84), (cx + 0.11 * math.cos(a), 0.11 * math.sin(a), 0.458), 0.0035, "b", seg=5))
    P += [Sp(0.038, (-0.42, 0.02, 0.475), "gr", seg=10), Sp(0.034, (-0.37, -0.03, 0.47), "gr", seg=10), Sp(0.03, (-0.41, -0.05, 0.49), "rd", seg=10)]
    wt = [(0, 0), (0.032, 0), (0.032, 0.028), (0.018, 0.034), (0.011, 0.048), (0.017, 0.056), (0, 0.06)]
    for x, k in ((0.1, 1.0), (0.17, 0.8), (0.22, 0.65)):
        P.append(L([(r * k, z * k) for r, z in wt], (x - 0.1, -0.1, 0.05), "b", seg=12))
    return P


S["scale"] = (
    k_scale,
    {
        "brass": dict(a=("#c9a44a", 0.3, 0.9), b=("#d9b45a", 0.26, 0.95)),
        "steel": dict(a=("#9a9da2", 0.32, 0.85), b=("#c9ccd0", 0.26, 0.9)),
        "black": dict(a="#26292d", b=("#c9a44a", 0.28, 0.9)),
    },
)


def k_tandoor():
    """clay tandoor: ONE lathe from the foot up over a rolled lip and down the charred inner wall to a glowing ember bed,
    so the mouth is open and hot; mottled clay faces, soot streaks running down from the lip, hairline cracks, iron
    bands with clamps, ash door with embers, seekh skewers, wooden lid leaning on the side"""
    prof = [
        (0, 0),
        (0.38, 0),
        (0.41, 0.04),
        (0.42, 0.12),
        (0.42, 0.2),
        (0.413, 0.29),
        (0.4, 0.38),
        (0.385, 0.46),
        (0.368, 0.53),
        (0.35, 0.6),
        (0.326, 0.66),
        (0.302, 0.71),
        (0.282, 0.75),
        (0.266, 0.785),
        (0.258, 0.81),
        (0.262, 0.828),
        (0.252, 0.846),
        (0.232, 0.854),
        (0.212, 0.848),
        (0.203, 0.832),
        (0.205, 0.8),
        (0.218, 0.74),
        (0.235, 0.68),
        (0.245, 0.63),
        (0, 0.63),
    ]
    seg = 40
    rnd = random.Random(11)
    soot = [0] * seg  # how many bands each column is sooted down from the lip
    for j in range(seg):
        soot[j] = max(soot[j], rnd.choice((1, 1, 2, 2, 2, 3)))
    for c0 in (2, 8, 13, 19, 26, 31, 36):  # streaks running down from the rim
        ln = rnd.choice((4, 5, 6, 7))
        for d in (0, 1):
            soot[(c0 + d) % seg] = max(soot[(c0 + d) % seg], ln - d * 2)
    mott = {(j, k) for j in range(seg) for k in range(1, 14) if rnd.random() < 0.28}

    def rf(j, k):
        if k <= 13:
            if k >= 14 - soot[j]:
                return "z"
            return "c" if (j, k) in mott else "a"
        if k <= 16:
            return "z" if k == 16 and j % 3 else "a2"  # rolled lip, blackened on its inner edge
        if k <= 21:
            return "z"  # charred inner wall
        if k == 22:
            return "y"  # wall glowing above the coals
        return "x"  # ember bed

    def r_at(z):
        for (r0, z0), (r1, z1) in zip(prof[1:14], prof[2:15]):
            if z0 <= z <= z1:
                return r0 + (r1 - r0) * (z - z0) / max(z1 - z0, 1e-6)
        return prof[14][0]

    P = [L([(0, 0), (0.43, 0), (0.43, 0.02), (0.42, 0.035), (0, 0.035)], (0, 0, 0), "a2", seg=28), L(prof, (0, 0, 0.03), "a", seg=seg, rf=rf)]
    rnd = random.Random(3)
    for j in range(14):  # glowing coals + ash lumps on the bed
        a, u = rnd.random() * 2 * PI, rnd.uniform(0.0, 0.17)
        P.append(Ico(rnd.uniform(0.022, 0.036), (u * math.cos(a), u * math.sin(a), 0.665), "fi" if j % 3 else "ash", sc=(1, 1, 0.6), rot=(a, j, 0)))
    for zz in (0.2, 0.57):  # iron bands with bolted clamps
        rr = r_at(zz) + 0.004
        P.append(T(rr, 0.013, (0, 0, zz + 0.03), "ms", seg=40, mseg=6))
        a = -0.95
        P += [
            B((0.05, 0.04, 0.045), (rr * math.cos(a) * 1.02, rr * math.sin(a) * 1.02, zz + 0.03), "ms", b=0.006, rot=(0, 0, a)),
            C(0.008, 0.07, (rr * math.cos(a) * 1.05, rr * math.sin(a) * 1.05, zz + 0.03), "m", ax=(0, PI / 2, a + PI / 2), seg=6),
        ]
    for pts in (
        ((-0.62, 0.8), (-0.58, 0.74), (-0.64, 0.68), (-0.6, 0.6), (-0.66, 0.53)),  # hairline cracks down from the lip
        ((-1.32, 0.79), (-1.36, 0.72), (-1.3, 0.66)),
        ((-0.2, 0.45), (-0.16, 0.39), (-0.22, 0.33), (-0.18, 0.27)),
    ):
        P.append(Tu([((r_at(z) + 0.0015) * math.cos(a), (r_at(z) + 0.0015) * math.sin(a), z + 0.03) for a, z in pts], 0.0035, "z", n=1, mseg=4))
    P += [
        B((0.16, 0.06, 0.11), (0, -0.395, 0.17), "x", b=0.01),
        B((0.2, 0.04, 0.02), (0, -0.41, 0.235), "ms", b=0.005),
        B((0.2, 0.04, 0.02), (0, -0.41, 0.105), "ms", b=0.005),
    ]
    P += [Ico(0.03, (-0.12 + j * 0.05, -0.47 - 0.02 * (j % 2), 0.018), "ash", sc=(1.2, 1, 0.7), rot=(j, j, j)) for j in range(5)]
    for j, (dx, dy) in enumerate(((0.1, -0.05), (-0.08, 0.08), (0.02, 0.12))):  # seekh skewers standing in the coals
        P += [Rd((dx * 0.4, dy * 0.4, 0.66), (dx, dy, 0.9), 0.006, "m"), T(0.015, 0.004, (dx * 1.03, dy * 1.03, 0.915), "m", ax="x", seg=8, mseg=4)]
    for sx in (-1, 1):  # carry handles
        P += [
            T(0.05, 0.009, (sx * 0.44, 0, 0.21), "ms", ax="x", arc=(-PI / 2, PI / 2), seg=12, mseg=5),
            B((0.03, 0.05, 0.04), (sx * 0.425, 0, 0.23), "ms", b=0.006),
        ]
    lid = [
        C(0.2, 0.03, (0, 0, 0), "wl", seg=24, b=0.008),
        T(0.2, 0.01, (0, 0, 0), "wd", seg=24, mseg=4),
        B((0.36, 0.035, 0.012), (0, -0.02, 0.018), "wd", b=0.004),
        B((0.36, 0.035, 0.012), (0, 0.06, 0.018), "wd", b=0.004),
        T(0.04, 0.012, (0, 0, 0.02), "m", ax="x", arc=(0, PI), seg=10, mseg=5),
    ]
    a = 0.75
    P.append(G(lid, loc=(0.47 * math.cos(a), 0.47 * math.sin(a), 0.21), rot=(0, -1.25, a)))
    P += [
        C(0.01, 0.12, (-0.09, -0.415, 0.17), "ms", seg=8),
        Rd((0.06, -0.43, 0.17), (0.1, -0.45, 0.17), 0.008, "ms", seg=6),
        Sp(0.014, (0.1, -0.455, 0.17), "wd", seg=8),
    ]
    return P


GLOW = ("#ffb060", 0.4, 0.0, "#ff6a1a", 4.0)
WALLGLOW = ("#c8522a", 0.8, 0.0, "#ff4a10", 1.3)
S["tandoor"] = (
    k_tandoor,
    {
        "clay": dict(a="#b5673a", c="#a65c33", z="#3a2a22", x=GLOW, y=WALLGLOW),
        "white": dict(a="#e8e0d0", c="#dcd2c0", z="#4a3e36", x=GLOW, y=WALLGLOW),
        "drum": dict(a=("#3a3a3c", 0.4, 0.7), c=("#333335", 0.45, 0.7), z=("#1c1c1d", 0.85, 0.2), x=GLOW, y=WALLGLOW),
    },
    {"a": "clay", "a2": "clay", "c": "clay", "z": "clay"},
)


def k_charpai():
    leg = [
        (0.05, 0),
        (0.062, 0.03),
        (0.056, 0.08),
        (0.072, 0.18),
        (0.076, 0.3),
        (0.06, 0.37),
        (0.05, 0.39),
        (0.056, 0.43),
        (0.042, 0.47),
        (0.026, 0.495),
        (0, 0.505),
    ]
    P = [L(leg, (sx * 0.88, sy * 0.42, 0), "a", seg=12) for sx in (-1, 1) for sy in (-1, 1)]
    for sy in (-1, 1):
        P.append(Rd((-0.86, sy * 0.42, 0.4), (0.86, sy * 0.42, 0.4), 0.036, "a", seg=10))
    for sx in (-1, 1):
        P.append(Rd((sx * 0.88, -0.4, 0.4), (sx * 0.88, 0.4, 0.4), 0.033, "a", seg=10))
    X0, X1, Y0, Y1, sp = -0.84, 0.84, -0.385, 0.385, 0.1
    for dirn in (1, -1):
        for c in range(-26, 27):
            pts = []
            x0 = c * sp
            for x in (X0, X1):
                y = dirn * (x - x0)
                if Y0 <= y <= Y1:
                    pts.append((x, y))
            for y in (Y0, Y1):
                x = x0 + dirn * y
                if X0 <= x <= X1:
                    pts.append((x, y))
            if len(pts) >= 2:
                pts = sorted(set(pts))
                p1, p2 = pts[0], pts[-1]
                if math.dist(p1, p2) > 0.05:
                    P.append(Rd((p1[0], p1[1], 0.405 + 0.004 * dirn), (p2[0], p2[1], 0.405 + 0.004 * dirn), 0.009, "b", seg=5))
    for j in range(14):
        x = -0.78 + j * 0.12
        P.append(T(0.04, 0.008, (x, -0.42, 0.4), "b", ax="x", seg=8, mseg=4))
    P += [B((0.34, 0.52, 0.11), (0.62, 0, 0.47), "wh", b=0.05, s=3), B((0.46, 0.7, 0.05), (-0.52, 0.02, 0.44), "c", b=0.02, s=2)]
    for j in range(3):
        P.append(B((0.47, 0.03, 0.052), (-0.52, -0.2 + j * 0.2, 0.44), "c2", b=0.01))
    return P


S["charpai"] = (
    k_charpai,
    {
        "rope": dict(a="#8a5a34", b="#d9c08a", c="#c8504a"),
        "blue": dict(a="#6a4428", b="#5a8ac8", c="#e8dcc0"),
        "red": dict(a="#6a4428", b="#c8504a", c="#2c5ea8"),
    },
    {"a": "wood", "b": "fabric", "c": "fabric", "c2": "fabric"},
)


def k_bucket():
    prof = [(0, 0), (0.1, 0), (0.104, 0.008), (0.13, 0.27), (0.132, 0.28), (0.124, 0.28), (0, 0.262)]
    P = [L(prof, (0, 0, 0), "a", seg=28), T(0.132, 0.008, (0, 0, 0.282), "a", seg=28, mseg=6), C(0.12, 0.004, (0, 0, 0.262), "bl", seg=24)]
    for zz in (0.08, 0.19):
        r = 0.104 + (0.13 - 0.104) * (zz - 0.008) / 0.262
        P.append(T(r + 0.002, 0.005, (0, 0, zz), "a2", seg=28, mseg=4))
    for sx in (-1, 1):
        P += [B((0.012, 0.04, 0.05), (sx * 0.135, 0, 0.255), "a2", b=0.004), Sp(0.01, (sx * 0.142, 0, 0.265), "m", seg=6)]
    P += [T(0.142, 0.0045, (0, 0, 0.265), "m", ax="-y", arc=(0.15, PI - 0.15), seg=24, mseg=5), C(0.016, 0.08, (0, 0, 0.405), "w", ax="x", seg=10, b=0.004)]
    for sx in (-1, 1):
        P.append(Dots((sx * 0.141, -0.012, 0.243), (sx * 0.141, 0.012, 0.243), 2, 0.005, "m", nrm=(sx, 0, 0)))
    P += [T(0.1, 0.006, (0, 0, 0.004), "a2", seg=28, mseg=4), Rd((0.0, -0.104, 0.03), (0.0, -0.128, 0.26), 0.003, "a2", seg=4)]  # foot ring + side seam
    P += [
        L([(0, 0), (0.026, 0), (0.028, 0.004), (0.03, 0.06), (0.026, 0.06), (0.024, 0.006), (0, 0.006)], (0.06, 0.03, 0.235), "m", seg=12),
        T(0.016, 0.004, (0.095, 0.03, 0.265), "m", ax="y", arc=(-PI / 2, PI / 2), seg=10, mseg=4),
    ]  # dipping mug inside
    return P


S["bucket"] = (
    k_bucket,
    {"steel": dict(a=("#b9bcc0", 0.3, 0.9)), "red": dict(a="#c8302a"), "blue": dict(a="#2c6ab0"), "wood": dict(a=("#8a5a34", 0.72))},
    {"a": "plastic"},
)


def k_shelf():
    P = [B((0.04, 0.42, 2.0), (sx * 0.735, 0, 1.0), "a", b=0.01, s=2) for sx in (-1, 1)]
    P += [
        B((1.48, 0.02, 1.95), (0, 0.2, 0.99), "a2", b=0),
        B((1.56, 0.46, 0.05), (0, 0, 1.975), "a", b=0.015, s=2),
        B((1.5, 0.04, 0.08), (0, -0.21, 0.04), "a2", b=0.008),
    ]
    P += Arr([seam(0.006, 1.9, "a2", t=0.004)], 7, (0.2, 0, 0), start=(-0.6, 0.19, 0.99))  # back boards
    for sx in (-1, 1):  # panelled sides + top cove
        P.append(On("+x" if sx > 0 else "-x", (sx * 0.755, 0, 1.0), fpanel(0.42, 1.88, "a", rp="a3", rail=0.075, t=0.012)))
    P += [B((1.5, 0.035, 0.045), (0, -0.215, 1.93), "a2", b=0.012, s=2), B((1.5, 0.02, 0.015), (0, -0.226, 1.9), "a", b=0.005)]
    zs = (0.1, 0.58, 1.06, 1.54)
    for z in zs:
        P += [B((1.43, 0.42, 0.035), (0, 0, z), "a", b=0.008), B((1.43, 0.025, 0.05), (0, -0.21, z + 0.01), "a2", b=0.006)]
        P += [B((1.36, 0.004, 0.024), (0, -0.224, z + 0.012), "pp", b=0)]  # paper price strip
        P += Arr([B((0.006, 0.006, 0.02), (0, -0.227, z + 0.012), "ink", b=0)], 8, (0.17, 0, 0), start=(-0.6, 0, 0))
        P += [C(0.008, 0.02, (sx * 0.71, sy * 0.15, z - 0.026), "m", ax="x", seg=6) for sx in (-1, 1) for sy in (-1, 1)]  # shelf pins
    s0, s1, s2, s3 = [z + 0.0175 for z in zs]
    for j, (x, r) in enumerate(((-0.55, "x"), (-0.3, "y"), (-0.05, "z"))):
        P += can(x, -0.04, s0, 0.26, 0.095, r) + [C(0.096, 0.08, (x, -0.04, s0 + 0.13), "pp", seg=12)]
    for x, r in ((0.28, "z"), (0.55, "x")):
        P += [B((0.24, 0.3, 0.28), (x, 0, s0 + 0.14), r, b=0.01), B((0.12, 0.004, 0.1), (x, -0.152, s0 + 0.16), "pp", b=0.001)]
    for j in range(8):
        P += bottle(-0.6 + j * 0.17, -0.05, s1, 0.3, 0.048, ("x", "y", "z")[j % 3], rl="pp", rc=("k", "m")[j % 2], kind=("wine", "squat")[j % 2])
    for j in range(6):
        P += bottle(-0.56 + j * 0.225, -0.04, s2, 0.22, 0.07, ("y", "z", "x")[j % 3], rl="pp", rc="m", kind="jar")
    for j in range(9):
        x = -0.6 + j * 0.15
        P += [
            B((0.11, 0.16, 0.24 - (j % 3) * 0.03), (x, -0.03, s3 + (0.24 - (j % 3) * 0.03) / 2), ("z", "x", "y")[j % 3], b=0.008),
            B((0.112, 0.005, 0.04), (x, -0.111, s3 + 0.1), "wh", b=0.001),
        ]
    return P


S["shelf"] = (
    k_shelf,
    {
        "shop": dict(a="#8a5a34", x="#c8302a", y="#f1c232", z="#2c6ab0"),
        "pantry": dict(a="#c99a5a", x="#e8e0d0", y="#d9b25a", z="#9a5a3a"),
        "steel": dict(a=("#9a9da2", 0.32, 0.85), x="#2f7a45", y="#e8603a", z="#f2f0ea"),
    },
    {"a": "wood", "a2": "wood", "x": "gloss", "y": "gloss", "z": "gloss"},
)


def k_truck():
    P = [B((4.9, 0.14, 0.22), (0.0, sy * 0.42, 0.72), "d", b=0.02) for sy in (-1, 1)]
    P += [
        B((1.45, 2.3, 1.5), (1.95, 0, 1.6), "a", b=0.16, s=3),
        B((0.3, 2.2, 0.5), (2.55, 0, 0.98), "a", b=0.06, s=2),
        B((0.03, 1.1, 0.5), (2.68, 0, 1.02), "d", b=0.01),
    ]
    P += [B((0.04, 1.0, 0.05), (2.7, 0, 0.84 + k * 0.09), "ch", b=0.01) for k in range(5)]
    for sy in (-1, 1):
        P += [
            C(0.13, 0.05, (2.69, sy * 0.8, 1.12), "l", ax="x", seg=20),
            T(0.135, 0.02, (2.71, sy * 0.8, 1.12), "ch", ax="x", seg=20, mseg=6),
            B((0.03, 0.14, 0.07), (2.69, sy * 0.8, 1.34), "yl", b=0.01),
            B((0.05, 1.0, 0.62), (2.665, sy * 0.53, 1.95), "g", b=0.02),
            B((0.02, 0.012, 0.9), (1.5, sy * 1.152, 1.35), "a2", b=0),
            B((0.02, 0.012, 0.9), (2.42, sy * 1.152, 1.35), "a2", b=0),
            B((0.86, 0.006, 1.2), (1.96, sy * 1.153, 1.58), "k", b=0),  # dark cab opening behind the door
            Part(  # cab door: panel, window, handle; hinged on its front edge, swings out (0 shut .. 1 open 70 deg)
                "door",
                [
                    B((0.9, 0.03, 0.74), (1.96, sy * 1.168, 1.33), "a", b=0.012),
                    B((0.9, 0.03, 0.06), (1.96, sy * 1.168, 2.2), "a", b=0.01),
                    B((0.12, 0.03, 0.47), (1.57, sy * 1.168, 1.935), "a", b=0.008),
                    B((0.14, 0.03, 0.47), (2.34, sy * 1.168, 1.935), "a", b=0.008),
                    B((0.6, 0.02, 0.48), (1.95, sy * 1.168, 1.935), "g", b=0.01),
                    Rd((2.3, sy * 1.19, 1.5), (2.3, sy * 1.19, 1.6), 0.015, "ch"),
                ],
                pivot=(2.41, sy * 1.183, 1.6),
                axis=(0, 0, -sy),
                hi=70,
            ),
            Rd((2.55, sy * 1.12, 2.0), (2.72, sy * 1.28, 2.0), 0.02, "ch"),
            B((0.05, 0.14, 0.34), (2.72, sy * 1.28, 1.9), "d", b=0.02),
            B((0.4, 0.15, 0.04), (1.95, sy * 1.12, 0.78), "ms", b=0.01),
        ]
    P += [
        B((0.18, 2.4, 0.25), (2.72, 0, 0.78), "d", b=0.04, s=2),
        B((0.02, 2.3, 0.04), (2.815, 0, 0.82), "ch", b=0.006),
        B((0.02, 0.4, 0.14), (2.82, 0, 0.7), "yl", b=0.005),
        B((0.32, 2.3, 0.05), (2.78, 0, 2.33), "a2", b=0.015, rot=(0, 0.2, 0)),
        B((0.05, 0.08, 0.62), (2.67, 0, 1.95), "a", b=0.01),
    ]
    P += [B((0.08, 0.14, 0.05), (2.2, -0.5 + j * 0.5, 2.37), "yl", b=0.01) for j in range(3)]
    P += [Rd((1.2, 0.95, 1.0), (1.2, 0.95, 2.48), 0.05, "ms", seg=12), C(0.065, 0.05, (1.2, 0.95, 2.47), "ms", seg=12)]
    P += [B((3.3, 2.36, 0.12), (-0.6, 0, 1.0), "b", b=0.015), B((0.08, 2.36, 1.2), (1.08, 0, 1.6), "b", b=0.015)]
    for k in range(4):
        for sy in (-1, 1):
            P.append(B((3.3, 0.06, 0.2), (-0.6, sy * 1.15, 1.17 + k * 0.215), "b" if k % 2 else "b2", b=0.012))
        P.append(B((0.06, 2.36, 0.2), (-2.25, 0, 1.17 + k * 0.215), "b" if k % 2 else "b2", b=0.012))
    for x in (-2.2, -1.4, -0.6, 0.2, 1.0):
        for sy in (-1, 1):
            P.append(B((0.08, 0.05, 0.9), (x, sy * 1.2, 1.5), "a", b=0.012))
    for sy in (-1, 1):
        P += [
            C(0.03, 0.16, (-2.29, sy * 0.7, 1.08), "ms", ax="y", seg=8),
            Tu([(-2.29, sy * 1.12, 1.92), (-2.45, sy * 1.14, 1.5), (-2.29, sy * 1.14, 1.1)], 0.012, "ms", mseg=5),
            B((0.04, 0.22, 0.12), (-2.3, sy * 0.98, 1.05), "rd", b=0.02),
            B((0.02, 0.42, 0.42), (-2.05, sy * 1.0, 0.42), "k", b=0.01),
        ]
    P.append(Tx("HORN OK PLEASE", (-2.29, 0, 1.6), 0.17, "yl", depth=0.008, rot=(PI / 2, 0, -PI / 2)))
    P.append(B((3.0, 2.12, 0.62), (-0.6, 0, 1.98), "c", b=0.28, s=4))
    for x in (-1.75, -0.6, 0.55):
        P.append(Tu([(x, -1.17, 1.85), (x, -1.02, 2.18), (x, 0, 2.3), (x, 1.02, 2.18), (x, 1.17, 1.85)], 0.016, "rp", mseg=6))
    for x in (1.95, -1.0, -1.75):
        for sy in (-1, 1):
            P += tyre(0.5, 0.32, (x, sy * 0.9, 0.5), seg=20) + [T(0.58, 0.03, (x, sy * 0.9, 0.5), "d", ax="-y", arc=(0.3, PI - 0.3), sc=(1, 1, 5.5), mseg=6)]
    P += [
        C(0.25, 0.9, (0.3, -0.75, 0.72), "m", ax="x", seg=20, b=0.03),
        B((0.04, 0.52, 0.04), (0.05, -0.75, 0.98), "d", b=0.008),
        B((0.04, 0.52, 0.04), (0.55, -0.75, 0.98), "d", b=0.008),
        B((0.5, 0.4, 0.35), (0.3, 0.75, 0.75), "d", b=0.03, s=2),
    ]
    return P


S["truck"] = (
    k_truck,
    {
        "orange": dict(a="#e07a2a", b="#2c5ea8", c="#3f6b3a"),
        "army": dict(a="#4f5b34", b="#5d6a3a", c="#6a6a4a"),
        "blue": dict(a="#2c5ea8", b="#d9b25a", c="#3f6b3a"),
        "red": dict(a="#c8302a", b="#e8dcc0", c="#2c5ea8"),
    },
    {"a": "gloss", "b": "paint", "b2": "paint", "c": "fabric"},
)


# ---------- home / office ----------
def k_desk():
    P = [
        B((1.56, 0.74, 0.05), (0, 0, 0.75), "a", b=0.015, s=2),
        B((1.5, 0.7, 0.02), (0, 0, 0.716), "a2", b=0.004),
        *shell(0.46, 0.66, 0.7, (-0.53, 0.02, 0.36), "a", t=0.02, ri="k", b=0.008),
        B((0.47, 0.64, 0.05), (-0.53, 0.02, 0.025), "a2", b=0.008),
        B((0.04, 0.66, 0.72), (0.74, 0.02, 0.36), "a", b=0.01, s=2),
        B((0.07, 0.66, 0.05), (0.74, 0.02, 0.025), "a2", b=0.008),
        B((1.04, 0.03, 0.45), (0.2, 0.32, 0.48), "a2", b=0.008),
    ]
    for j in range(3):
        P += drawer(-0.53, -0.31, 0.135 + j * 0.215, 0.42, 0.2, "a", "b", card="b", recess=False)
    P += drawer(0.2, -0.36, 0.68, 0.56, 0.06, "a", "b", t=0.016, hw=0.12, out=0.26, recess=False)
    P.append(On("+x", (0.76, 0.02, 0.38), fpanel(0.6, 0.6, "a", rp="a3", rail=0.07, t=0.012)))
    P.append(On("-x", (-0.76, 0.02, 0.38), fpanel(0.6, 0.6, "a", rp="a3", rail=0.07, t=0.012)))
    P.append(On("-y", (0.2, 0.305, 0.48), fpanel(1.0, 0.43, "a", rp="a3", rail=0.06, t=0.01)))
    P += [B((0.44, 0.012, 0.05), (-0.53, -0.315, 0.73), "a2", b=0.004)]  # pedestal top rail
    P += [B((1.56, 0.02, 0.022), (0, -0.375, 0.735), "a2", b=0.008, s=2)]  # edge bead under the top
    for x, y in ((-0.75, -0.3), (-0.31, -0.3), (-0.75, 0.33), (-0.31, 0.33), (0.74, -0.3), (0.74, 0.33)):
        P.append(C(0.022, 0.012, (x, y, 0.006), "b", seg=10, b=0.003))
    P.append(B((0.62, 0.42, 0.008), (0.12, -0.06, 0.779), "gr2", b=0.002))
    P += [
        B((0.6, 0.006, 0.008), (0.12, -0.27, 0.783), "gd", b=0),
        B((0.6, 0.006, 0.008), (0.12, 0.15, 0.783), "gd", b=0),
        B((0.006, 0.42, 0.008), (-0.18, -0.06, 0.783), "gd", b=0),
        B((0.006, 0.42, 0.008), (0.42, -0.06, 0.783), "gd", b=0),
    ]  # tooled border
    for j in range(5):
        P.append(B((0.21, 0.29, 0.004), (0.12 + 0.01 * (j % 2), -0.07, 0.785 + j * 0.005), "pp", b=0.001, rot=(0, 0, 0.1 * ((j * 3) % 3 - 1))))
    ph = [
        B((0.18, 0.2, 0.07), (0, 0, 0.035), "k", b=0.03, s=2),
        C(0.055, 0.012, (0, -0.06, 0.07), "wh", ax=(0.6, 0, 0), seg=16),
        B((0.035, 0.06, 0.05), (-0.06, 0.03, 0.08), "k", b=0.01),
        B((0.035, 0.06, 0.05), (0.06, 0.03, 0.08), "k", b=0.01),
        Rd((-0.09, 0.03, 0.11), (0.09, 0.03, 0.11), 0.016, "k", seg=10),
        Sp(0.03, (-0.1, 0.03, 0.1), "k", sc=(0.8, 1, 0.7)),
        Sp(0.03, (0.1, 0.03, 0.1), "k", sc=(0.8, 1, 0.7)),
        Tu([(0.09, 0.1, 0.03), (0.15, 0.16, 0.01), (0.2, 0.12, 0.005)], 0.005, "k", mseg=5),
    ]
    P.append(G(ph, loc=(-0.48, 0.05, 0.775), rot=(0, 0, 0.3)))
    P += [
        L([(0, 0), (0.08, 0), (0.08, 0.015), (0.05, 0.03), (0, 0.032)], (0.55, 0.12, 0.775), "b", seg=18),
        Rd((0.55, 0.12, 0.8), (0.55, 0.12, 1.06), 0.01, "b"),
        B((0.32, 0.14, 0.07), (0.55, 0.1, 1.11), "gr2", b=0.032, s=3),
        Sp(0.03, (0.55, 0.1, 1.07), "l", seg=8),
        Rd((0.62, 0.1, 1.04), (0.62, 0.1, 0.96), 0.004, "b"),
        Sp(0.008, (0.62, 0.1, 0.955), "b", seg=6),
    ]
    P += [
        L([(0, 0), (0.04, 0), (0.04, 0.1), (0.036, 0.1), (0.036, 0.012), (0, 0.012)], (0.3, 0.2, 0.775), "k", seg=12),
        Rd((0.3, 0.2, 0.8), (0.31, 0.21, 0.92), 0.006, "rd", seg=5),
        Rd((0.29, 0.2, 0.8), (0.28, 0.19, 0.9), 0.006, "bl", seg=5),
    ]
    return P


S["desk"] = (
    k_desk,
    {"wood": dict(a="#8a5a34", b=("#c9a44a", 0.3, 0.9)), "office": dict(a="#9a9da2", b="#26292d"), "dark": dict(a="#4a3020", b=("#c9a44a", 0.3, 0.9))},
    {"a": "wood", "a2": "wood"},
)


def k_lamp():
    px = -0.07
    P = [
        B((0.4, 0.4, 0.04), (px, 0, -0.02), "ash", b=0.012, s=2),
        L([(0, 0), (0.2, 0), (0.21, 0.02), (0.19, 0.05), (0.12, 0.08), (0.08, 0.14), (0.055, 0.16), (0, 0.16)], (px, 0, 0), "a", seg=24),
        C(0.03, 1.46, (px, 0, 0.88), "a", seg=14),
        T(0.04, 0.012, (px, 0, 0.42), "a2", seg=14, mseg=6),
        T(0.038, 0.01, (px, 0, 1.0), "a2", seg=14, mseg=6),
        L([(0.04, 0), (0.045, 0.03), (0.02, 0.06), (0.028, 0.08), (0, 0.11)], (px, 0, 1.6), "a", seg=14),
        Tu([(px + 0.02, 0, 1.6), (-0.02, 0, 1.68), (0.07, 0, 1.66), (0.1, 0, 1.6)], 0.012, "a", mseg=6),
        T(0.035, 0.008, (-0.03, 0, 1.6), "a", ax="-y", seg=14, mseg=5),
        T(0.018, 0.005, (0.1, 0, 1.575), "a", ax="-y", seg=10, mseg=4),
    ]
    lx, lz = 0.1, 1.3
    P += [
        L([(0.0, 0.0), (0.075, 0.0), (0.08, 0.015), (0.06, 0.03), (0, 0.03)], (lx, 0, lz - 0.03), "a", seg=16),
        L([(0.08, 0), (0.085, 0.01), (0.06, 0.06), (0.03, 0.09), (0.035, 0.11), (0.0, 0.12)], (lx, 0, lz + 0.2), "a", seg=16),
        C(0.05, 0.2, (lx, 0, lz + 0.1), "ly", seg=14),
        Sp(0.03, (lx, 0, lz + 0.1), "l", seg=10),
    ]
    for j in range(4):
        a = PI / 4 + j * PI / 2
        P.append(Rd((lx + 0.068 * math.cos(a), 0.068 * math.sin(a), lz), (lx + 0.068 * math.cos(a), 0.068 * math.sin(a), lz + 0.2), 0.007, "a", seg=6))
    P += [
        T(0.06, 0.006, (lx, 0, lz + 0.2), "a2", seg=16, mseg=4),
        T(0.07, 0.006, (lx, 0, lz + 0.005), "a2", seg=16, mseg=4),
        C(0.012, 0.04, (lx, 0, lz + 0.34), "a", seg=8),
        Sp(0.016, (lx, 0, lz + 0.37), "a", seg=8),
    ]
    P += [C(0.008, 0.008, (px + sx * 0.16, sy * 0.16, 0.002), "m", seg=6) for sx in (-1, 1) for sy in (-1, 1)]  # base screws
    P += [T(0.032, 0.008, (px, 0, z), "a2", seg=12, mseg=5) for z in (0.2, 1.3, 1.55)]
    return P


S["lamp"] = (k_lamp, {"brass": dict(a=("#c9a44a", 0.3, 0.9)), "black": dict(a="#26292d"), "green": dict(a="#2f4a38")})


def k_bell():
    P = []
    for sx in (-1, 1):
        P += [
            B((0.1, 0.1, 1.82), (sx * 0.36, 0, 0.94), "a", b=0.015, s=2),
            B((0.18, 0.5, 0.08), (sx * 0.36, 0, 0.04), "a2", b=0.012, s=2),
            Rd((sx * 0.36, -0.2, 0.08), (sx * 0.36, -0.04, 0.5), 0.022, "a2", sq=True),
            Rd((sx * 0.36, 0.2, 0.08), (sx * 0.36, 0.04, 0.5), 0.022, "a2", sq=True),
            B((0.14, 0.012, 0.16), (sx * 0.33, -0.056, 1.77), "ms", b=0.003),
            Dots((sx * 0.33, -0.063, 1.72), (sx * 0.33, -0.063, 1.82), 2, 0.012, "m"),
        ]
    P += [B((0.86, 0.12, 0.12), (0, 0, 1.86), "a", b=0.015, s=2)]
    for sy in (-1, 1):
        P.append(B((0.96, 0.34, 0.03), (0, sy * 0.13, 1.99), "a2", b=0.008, rot=(sy * 0.6, 0, 0)))
    P += [B((0.98, 0.04, 0.04), (0, 0, 2.08), "a2", b=0.01), B((0.16, 0.1, 0.08), (0, 0, 1.76), "a2", b=0.015)]
    bell = [(0, 0.36), (0.06, 0.355), (0.1, 0.32), (0.12, 0.24), (0.135, 0.14), (0.17, 0.05), (0.19, 0.012), (0.19, 0.0), (0.15, 0.0), (0, 0.03)]
    clapper = [
        Rd((0, 0, 1.38), (0, 0, 1.25), 0.008, "d"),
        Sp(0.03, (0, 0, 1.24), "d", seg=10),
        Tu([(0, 0, 1.22), (0.02, -0.02, 1.05), (-0.01, -0.03, 0.9)], 0.012, "rp", mseg=6),
        Sp(0.025, (-0.01, -0.03, 0.88), "rp", seg=8),
    ]
    P.append(
        Part(
            "bell",
            [
                L(bell, (0, 0, 1.36), "b", seg=32),
                T(0.19, 0.012, (0, 0, 1.365), "b", seg=32, mseg=6),
                T(0.13, 0.006, (0, 0, 1.52), "b2", seg=28, mseg=4),
                Part("clapper", clapper, pivot=(0, 0, 1.38), axis=(1, 0, 0), kind="turn", lo=-25, hi=25),
            ],
            pivot=(0, 0, 1.76),
            axis=(1, 0, 0),
            kind="turn",
            lo=-30,
            hi=30,
        )
    )
    return P


S["bell"] = (
    k_bell,
    {
        "brass": dict(a="#6a4a2e", b=("#c9a44a", 0.26, 0.95)),
        "iron": dict(a="#26292d", b=("#7d8288", 0.4, 0.8)),
        "temple": dict(a="#8e2a24", b=("#d9b45a", 0.26, 0.95)),
    },
    {"a": "wood", "a2": "wood"},
)


def k_rope():
    pts = []
    turns, n = 3.8, 12
    for k in range(int(turns * n) + 1):
        t = k / n
        a = 2 * PI * t
        R = 0.3 - 0.012 * t
        pts.append((R * math.cos(a), R * math.sin(a), 0.036 + t * 0.06))
    P = [Tu(pts, 0.036, "a", n=1, mseg=8)]
    P.append(Tu([(0.3, 0.0, 0.036), (0.34, -0.12, 0.03), (0.3, -0.3, 0.03), (0.15, -0.38, 0.03)], 0.034, "a", n=4, mseg=8))
    P += [
        C(0.038, 0.05, (0.15, -0.38, 0.03), "k", ax="x", seg=10),
        T(0.039, 0.006, (0.12, -0.38, 0.03), "a2", ax="x", seg=10, mseg=4),
        T(0.06, 0.014, (0.04, -0.38, 0.016), "m", ax="z", arc=(0.6, 2 * PI - 0.6), seg=18, mseg=6),
        Rd((0.1, -0.38, 0.016), (0.13, -0.38, 0.02), 0.014, "m"),
    ]
    for j in range(5):
        a = 2 * PI * j / 5 + 0.3
        P.append(T(0.037, 0.005, (0.3 * math.cos(a), 0.3 * math.sin(a), 0.036), "a2", rot=(PI / 2, 0, a), seg=10, mseg=4))
    return P


S["rope"] = (k_rope, {"jute": dict(a="#c9a46a"), "blue": dict(a="#2c6ab0"), "red": dict(a="#c8302a")}, {"a": "fabric", "a2": "fabric"})


def k_clock():
    cz = 0.27
    P = [
        C(0.21, 0.12, (0, 0, cz), "a", ax="-y", seg=36, b=0.03),
        T(0.2, 0.016, (0, -0.062, cz), "gd", ax="-y", seg=36, mseg=8),
        C(0.186, 0.01, (0, -0.06, cz), "wh", ax="-y", seg=36),
    ]
    for j in range(12):
        a = 2 * PI * j / 12
        P.append(B((0.008, 0.006, 0.028 if j % 3 == 0 else 0.016), (0.16 * math.cos(a), -0.067, cz + 0.16 * math.sin(a)), "k", b=0, rot=(0, PI / 2 - a, 0)))
    hp = (0, -0.07, cz)
    P += [
        Part("hand_hour", [B((0.012, 0.006, 0.1), (0.0, -0.07, cz + 0.045), "k", b=0.002)], pivot=hp, axis=(0, 1, 0), kind="spin", group="hand"),
        Part(
            "hand_minute",
            [B((0.13, 0.006, 0.01), (0.055, -0.071, cz - 0.02), "k", b=0.002, rot=(0, 0.35, 0))],
            pivot=hp,
            axis=(0, 1, 0),
            kind="spin",
            group="hand",
        ),
        Part("hand_second", [Rd((0, -0.073, cz), (-0.03, -0.073, cz - 0.13), 0.002, "rd", seg=4)], pivot=hp, axis=(0, 1, 0), kind="spin", group="hand"),
        C(0.014, 0.012, (0, -0.075, cz), "gd", ax="-y", seg=12),
    ]
    dome = [(0.0, 0.0), (0.075, 0.0), (0.072, 0.03), (0.06, 0.055), (0.035, 0.072), (0, 0.078)]
    for sx in (-1, 1):
        P += [
            L(dome, (sx * 0.13, 0, cz + 0.19), "gd", seg=20, rot=(0, sx * 0.45, 0)),
            Rd((sx * 0.06, 0, cz + 0.19), (sx * 0.13, 0, cz + 0.21), 0.008, "gd"),
            Rd((sx * 0.13, 0, cz - 0.17), (sx * 0.19, 0, 0.012), 0.012, "gd"),
            Sp(0.022, (sx * 0.19, 0, 0.018), "gd", seg=10),
        ]
    P += [
        Rd((0, 0, cz + 0.21), (0, 0, cz + 0.26), 0.01, "gd"),
        Sp(0.02, (0, 0, cz + 0.26), "gd", seg=8),
        T(0.11, 0.012, (0, 0, cz + 0.19), "gd", ax="-y", arc=(0.35, PI - 0.35), seg=20, mseg=6),
        Rd((0.05, 0.06, cz - 0.05), (0.05, 0.1, cz - 0.05), 0.008, "gd"),
        B((0.05, 0.008, 0.03), (0.05, 0.105, cz - 0.05), "gd", b=0.003),
    ]
    return P


S["clock"] = (k_clock, {"wood": dict(a="#6a4428"), "red": dict(a="#c8302a"), "gold": dict(a=("#c9a44a", 0.3, 0.9))}, {"a": "gloss"})


def k_wheel():
    cy, cz = -0.05, 0.9
    P = [
        B((0.4, 0.4, 0.06), (0, 0.08, 0.03), "b", b=0.015, s=2),
        L(
            [(0.09, 0), (0.1, 0.03), (0.07, 0.08), (0.05, 0.3), (0.065, 0.36), (0.05, 0.42), (0.045, 0.7), (0.06, 0.74), (0.07, 0.77)],
            (0, 0.08, 0.06),
            "b",
            seg=16,
        ),
        B((0.16, 0.2, 0.14), (0, 0.06, 0.88), "b", b=0.02, s=2),
        C(0.035, 0.18, (0, -0.02, cz), "gd", ax="-y", seg=14),
        T(0.36, 0.034, (0, cy, cz), "a", ax="-y", seg=40, mseg=8),
        T(0.27, 0.02, (0, cy, cz), "a", ax="-y", seg=36, mseg=6),
        C(0.085, 0.1, (0, cy, cz), "a", ax="-y", seg=20, b=0.015),
        C(0.06, 0.03, (0, cy - 0.06, cz), "gd", ax="-y", seg=16),
        T(0.07, 0.008, (0, cy - 0.052, cz), "gd", ax="-y", seg=16, mseg=4),
    ]
    spoke = [
        (0.022, 0),
        (0.026, 0.05),
        (0.02, 0.1),
        (0.018, 0.2),
        (0.024, 0.27),
        (0.03, 0.3),
        (0.024, 0.32),
        (0.029, 0.35),
        (0.032, 0.38),
        (0.012, 0.415),
        (0, 0.42),
    ]
    for j in range(8):
        a = 2 * PI * j / 8
        P.append(L(spoke, (0.08 * math.sin(a), cy, cz + 0.08 * math.cos(a)), "a", seg=10, rot=(0, a, 0)))
    P.append(Ring((0, cy - 0.036, cz), "-y", 0.36, 16, 0.009, "gd"))
    return P[:4] + [Part("wheel", P[4:], pivot=(0, cy, cz), axis=(0, 1, 0), kind="spin", group="wheel", radius=0.42)]


S["wheel"] = (
    k_wheel,
    {"wood": dict(a="#6a4428", b="#8a6238"), "red": dict(a="#a5302a", b="#2a2a2a"), "iron": dict(a=("#3a3e44", 0.4, 0.75), b=("#5d6168", 0.72, 0.4))},
    {"a": "wood", "b": "wood"},
)


def k_coffin():
    pts = [(-0.9, 0.0), (-0.76, -0.18), (0.32, -0.26), (0.9, -0.17), (0.9, 0.17), (0.32, 0.26), (-0.76, 0.18)]
    sc = lambda k: [(x * k, y * k) for x, y in pts]
    P = [
        Poly(sc(1.02), 0.05, (0, 0, 0.025), "b", plane="xy", b=0.012),
        Poly(pts, 0.4, (0, 0, 0.25), "a", plane="xy", b=0.012),
    ]
    lid = [
        Poly(sc(1.04), 0.07, (0, 0, 0.485), "b", plane="xy", b=0.015),
        Poly(sc(0.86), 0.04, (0, 0, 0.54), "b2", plane="xy", b=0.01),
        B((0.32, 0.045, 0.02), (0.3, 0, 0.57), "c", b=0.006),
        B((0.045, 0.17, 0.02), (0.38, 0, 0.57), "c", b=0.006),
    ]
    for (x0, y0), (x1, y1) in ((pts[1], pts[2]), (pts[5], pts[6])):
        ln = math.hypot(x1 - x0, y1 - y0)
        dx, dy = (x1 - x0) / ln, (y1 - y0) / ln
        nx, ny = dy, -dx
        if (x0 + x1) * nx + (y0 + y1) * ny < 0:
            nx, ny = -nx, -ny
        for t in (0.2, 0.5, 0.8):
            cx, cy_ = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            a = (cx - dx * 0.08 + nx * 0.045, cy_ - dy * 0.08 + ny * 0.045, 0.28)
            b_ = (cx + dx * 0.08 + nx * 0.045, cy_ + dy * 0.08 + ny * 0.045, 0.28)
            P += [
                Rd(a, b_, 0.012, "c"),
                Rd((a[0] - nx * 0.04, a[1] - ny * 0.04, 0.28), a, 0.01, "c"),
                Rd((b_[0] - nx * 0.04, b_[1] - ny * 0.04, 0.28), b_, 0.01, "c"),
            ]
    for x, y in pts:
        lid.append(Dots((x * 0.95, y * 0.95, 0.522), (x * 0.95, y * 0.95, 0.522), 1, 0.012, "c", nrm=(0, 0, 1)))
    lid += [Poly(sc(0.74), 0.02, (0, 0, 0.565), "b", plane="xy", b=0.008), Poly(sc(0.66), 0.012, (0, 0, 0.578), "b2", plane="xy", b=0.005)]  # raised lid panel
    lid += [B((0.16, 0.06, 0.01), (-0.45, 0, 0.588), "c", b=0.003), B((0.13, 0.04, 0.012), (-0.45, 0, 0.59), "b", b=0.002)]  # name plate
    for x, y in pts[1:]:
        P.append(C(0.03, 0.4, (x * 1.0, y * 1.0, 0.248), "c", seg=8, b=0.004))  # brass corner posts (stop under the lid)
    P.append(Poly(sc(0.9), 0.003, (0, 0, 0.4535), "wh", plane="xy", b=0.0))  # satin lining
    P.append(Part("lid", lid, pivot=(0, 0.275, 0.45), axis=(-1, 0, 0), hi=100))
    return P


S["coffin"] = (
    k_coffin,
    {
        "dark": dict(a="#4a3020", b="#3a2418", c=("#c9a44a", 0.3, 0.9)),
        "black": dict(a="#1d1d1f", b="#26292d", c=("#c9a44a", 0.3, 0.9)),
        "pine": dict(a="#b5874a", b="#9a6e3a", c=("#3a3e44", 0.4, 0.75)),
    },
    {"a": "wood", "b": "wood", "b2": "wood"},
)


def k_phone():
    P = [
        L([(0, 0), (0.072, 0), (0.076, 0.01), (0.07, 0.025), (0.045, 0.04), (0.03, 0.06), (0, 0.062)], (0, 0, 0), "a", seg=24),
        C(0.014, 0.25, (0, 0, 0.18), "a", seg=12),
        T(0.017, 0.005, (0, 0, 0.08), "gd", seg=12, mseg=4),
        T(0.017, 0.005, (0, 0, 0.29), "gd", seg=12, mseg=4),
        C(0.022, 0.03, (0, 0, 0.315), "a", seg=12, b=0.005),
    ]
    P += [
        L([(0.012, 0), (0.016, 0.02), (0.03, 0.045), (0.036, 0.055), (0.03, 0.06), (0, 0.058)], (0, -0.015, 0.315), "a", seg=16, rot=(PI / 2 - 0.5, 0, 0)),
        C(0.022, 0.004, (0, -0.064, 0.345), "k", ax=(PI / 2 - 0.5, 0, 0), seg=14),
    ]
    P += [Rd((0.012, 0, 0.27), (0.06, 0, 0.29), 0.006, "gd"), Rd((0.06, -0.012, 0.29), (0.06, 0.012, 0.29), 0.005, "gd")]
    recv = [(0, 0), (0.03, 0.0), (0.034, 0.012), (0.03, 0.025), (0.014, 0.05), (0.01, 0.1), (0.012, 0.11), (0, 0.112)]
    P += [
        L(recv, (0.08, 0, 0.17), "a", seg=16),
        C(0.026, 0.003, (0.08, 0, 0.169), "k", seg=14),
        Tu([(0.08, 0, 0.17), (0.11, -0.02, 0.1), (0.09, -0.05, 0.03), (0.04, -0.06, 0.02)], 0.004, "k", mseg=5),
    ]
    P += [
        C(0.045, 0.008, (0, -0.032, 0.11), "wh", ax="-y", seg=20),
        Ring((0, -0.037, 0.11), "-y", 0.03, 10, 0.006, "k"),
        C(0.012, 0.01, (0, -0.037, 0.11), "gd", ax="-y", seg=10),
    ]
    return P


S["phone"] = (k_phone, {"black": dict(a="#1d1f22"), "white": dict(a="#e8e8ea"), "gold": dict(a=("#c9a44a", 0.28, 0.9))}, {"a": "gloss"})


def k_auto_rickshaw():
    P = [
        B((1.5, 1.2, 0.5), (-0.15, 0, 0.62), "a", b=0.16, s=3),
        B((0.5, 1.0, 0.7), (0.78, 0, 0.72), "a", b=0.2, s=3),
        B((0.36, 0.72, 0.95), (1.08, 0, 0.88), "a", b=0.16, s=4),
        B((1.52, 1.22, 0.04), (-0.15, 0, 0.74), "k", b=0.01),
        B((0.6, 1.1, 0.04), (0.35, 0, 0.42), "d", b=0.01),
    ]
    P += [
        C(0.075, 0.05, (1.27, 0, 1.1), "l", ax="x", seg=16),
        T(0.08, 0.016, (1.285, 0, 1.1), "ch", ax="x", seg=16, mseg=6),
        B((0.08, 0.22, 0.04), (1.26, 0, 1.2), "a2", b=0.012),
        B((0.02, 0.24, 0.09), (1.265, 0, 0.62), "wh", b=0.004),
        B((0.03, 0.07, 0.04), (1.255, -0.28, 0.95), "yl", b=0.008),
        B((0.03, 0.07, 0.04), (1.255, 0.28, 0.95), "yl", b=0.008),
        B((0.02, 0.5, 0.012), (1.262, 0, 0.82), "k", b=0.002),
        B((0.02, 0.5, 0.012), (1.262, 0, 0.78), "k", b=0.002),
    ]
    P += [
        B((0.04, 0.95, 0.5), (1.04, 0, 1.38), "g", b=0.02, rot=(0, -0.2, 0)),
        B((0.05, 1.0, 0.04), (1.0, 0, 1.62), "k", b=0.01),
        Rd((1.1, -0.2, 1.17), (1.06, 0.05, 1.42), 0.008, "k"),
    ]
    P += [
        B((2.0, 1.3, 0.1), (-0.02, 0, 1.73), "b", b=0.05, s=3),
        Sp(0.7, (-0.02, 0, 1.73), "b", sc=(1.4, 0.9, 0.08), seg=20, rings=8),
        B((0.5, 1.28, 0.6), (-0.72, 0, 1.42), "b", b=0.1, s=3),
        B((0.03, 0.5, 0.2), (-0.97, 0, 1.5), "g", b=0.01),
        B((1.5, 0.03, 0.2), (0.15, -0.635, 1.6), "b", b=0.012),
        B((1.5, 0.03, 0.2), (0.15, 0.635, 1.6), "b", b=0.012),
        B((1.5, 0.036, 0.02), (0.15, -0.64, 1.51), "b2", b=0.004),
        B((1.5, 0.036, 0.02), (0.15, 0.64, 1.51), "b2", b=0.004),
    ]
    for x in (0.98, 0.2):
        for sy in (-1, 1):
            P.append(Rd((x, sy * 0.56, 0.95 if x > 0.5 else 0.85), (x - 0.02, sy * 0.6, 1.68), 0.018, "ch"))
    for sy in (-1, 1):
        P += [
            Tu([(0.95, sy * 0.64, 1.67), (0.3, sy * 0.65, 1.68), (-0.4, sy * 0.65, 1.66)], 0.012, "ch", mseg=6),
            Rd((0.9, sy * 0.25, 1.18), (0.9, sy * 0.42, 1.2), 0.016, "ch"),
            C(0.022, 0.1, (0.9, sy * 0.47, 1.2), "k", ax="y", seg=10),
            B((0.04, 0.1, 0.07), (-0.9, sy * 0.48, 0.62), "rd", b=0.01),
        ]
    P += [
        Rd((0.9, -0.25, 1.18), (0.9, 0.25, 1.18), 0.016, "ch"),
        B((0.3, 0.5, 0.1), (0.55, 0, 0.95), "k", b=0.03, s=2),
        B((0.5, 1.0, 0.14), (-0.42, 0, 0.94), "k", b=0.04, s=2),
        B((0.12, 1.0, 0.42), (-0.68, 0, 1.15), "k", b=0.04, s=2),
        Rd((1.0, -0.45, 1.25), (1.12, -0.6, 1.4), 0.008, "ch"),
        B((0.03, 0.08, 0.1), (1.12, -0.6, 1.42), "d", b=0.01),
    ]
    P += tyre(0.24, 0.14, (1.05, 0, 0.24), seg=18) + [
        T(0.29, 0.025, (1.05, 0, 0.24), "a", ax="-y", arc=(0.3, PI - 0.3), sc=(1, 1, 3.2), mseg=6),
        Rd((1.05, -0.09, 0.24), (0.98, -0.08, 0.6), 0.02, "ms"),
        Rd((1.05, 0.09, 0.24), (0.98, 0.08, 0.6), 0.02, "ms"),
    ]
    for sy in (-1, 1):
        P += tyre(0.24, 0.14, (-0.5, sy * 0.56, 0.24), seg=18)
    P += [B((0.02, 0.28, 0.09), (-0.92, 0, 0.5), "yl", b=0.004), B((0.02, 0.6, 0.06), (-0.9, 0, 0.88), "wh", b=0.004)]
    # canvas roof: piping round the edge, stitched seams, side curtains rolled up and strapped under the valance
    P.append(Tu([(0.98, -0.64, 1.73), (0.98, 0.64, 1.73), (-1.0, 0.64, 1.73), (-1.0, -0.64, 1.73)], 0.018, "b2", n=1, mseg=6, closed=True))
    P += Arr([B((0.045, 1.3, 0.03), (0, 0, 0), "b2", b=0.012, s=2)], 4, (0.5, 0, 0), start=(-0.72, 0, 1.79))  # roof hoops showing through
    for sy in (-1, 1):
        P += [C(0.05, 1.42, (0.15, sy * 0.64, 1.46), "b", ax="x", seg=14, b=0.02), B((1.4, 0.006, 0.008), (0.15, sy * 0.652, 1.62), "b2", b=0)]
        P += [T(0.054, 0.009, (x, sy * 0.64, 1.46), "k", ax="x", seg=12, mseg=4) for x in (-0.4, 0.15, 0.7)]
        P += [
            B((1.3, 0.02, 0.028), (-0.2, sy * 0.6, 0.6), "ch", b=0.008, s=2),  # chrome body strip, mirror on each side
            Rd((1.0, sy * 0.45, 1.25), (1.12, sy * 0.6, 1.4), 0.008, "ch"),
            C(0.05, 0.016, (1.12, sy * 0.6, 1.44), "ch", ax="x", seg=14, b=0.004),
            C(0.042, 0.004, (1.13, sy * 0.6, 1.44), "gc", ax="x", seg=14),
        ]
        P.append(On("-y" if sy < 0 else "+y", (-0.62, sy * 0.6, 0.6), louvre(0.28, 0.13, 4, "d", rf="ch")))
    P.append(
        G(
            [B((0.05, 0.98, 0.03), (0, 0, -0.25), "ch", b=0.008)] + [B((0.05, 0.03, 0.5), (0, sy * 0.485, 0), "ch", b=0.008) for sy in (-1, 1)],
            loc=(1.04, 0, 1.38),
            rot=(0, -0.2, 0),
        )
    )  # chrome windscreen frame
    P += [
        B((0.1, 0.14, 0.17), (0.92, -0.33, 1.32), "k", b=0.025, s=2),
        B((0.012, 0.1, 0.06), (0.973, -0.33, 1.35), "s", b=0.003),  # fare meter + flag
        B((0.012, 0.1, 0.03), (0.973, -0.33, 1.28), "wh", b=0.002),
        Rd((0.92, -0.41, 1.32), (0.92, -0.46, 1.48), 0.006, "ch"),
        Poly([(0, 0), (0.1, 0.0), (0.1, 0.06), (0.0, 0.06)], 0.006, (0.92, -0.46, 1.45), "rd", plane="yz", b=0.002),
    ]
    P += [L([(0.012, 0), (0.016, 0.02), (0.04, 0.06), (0.042, 0.065), (0, 0.065)], (1.2, 0.18, 1.0), "ch", ax="x", seg=12)]  # bulb horn
    for sy in (-1, 1):
        P += [T(0.03, 0.008, (1.02, sy * 0.085, 0.36 + k * 0.05), "ms", seg=10, mseg=4) for k in range(4)]  # fork springs
    P.append(Dots((-0.615, -0.36, 1.25), (-0.615, 0.36, 1.25), 4, 0.016, "d", nrm=(1, 0, 0)))  # tufted seat back
    P.append(Dots((-0.615, -0.36, 1.08), (-0.615, 0.36, 1.08), 4, 0.016, "d", nrm=(1, 0, 0)))
    P += Arr([B((0.5, 0.025, 0.006), (0, 0, 0), "k", b=0)], 8, (0, 0.13, 0), start=(0.35, -0.455, 0.443))  # rubber floor mat
    P += [Rd((-0.96, -0.5, 0.36), (-0.96, 0.5, 0.36), 0.02, "ch", seg=10)] + [
        Rd((-0.9, sy * 0.4, 0.36), (-0.96, sy * 0.4, 0.36), 0.015, "ch") for sy in (-1, 1)
    ]
    return P


S["auto_rickshaw"] = (
    k_auto_rickshaw,
    {"green": dict(a="#2f8a45", b="#f1c232"), "yellow": dict(a="#f1c232", b="#2f7a45"), "black": dict(a="#26292d", b="#f1c232")},
    {"a": "gloss", "b": "fabric"},
)


def k_platform_bench():
    P = []
    for x in (-0.95, 0.0, 0.95):
        P += [
            B((0.05, 0.06, 0.42), (x, -0.22, 0.21), "b", b=0.012, s=2),
            Rd((x, 0.18, 0.0), (x, 0.26, 0.9), 0.03, "b", sq=True),
            B((0.05, 0.5, 0.06), (x, -0.02, 0.4), "b", b=0.012, s=2),
            B((0.14, 0.12, 0.03), (x, -0.22, 0.015), "k", b=0.008),
            B((0.14, 0.12, 0.03), (x, 0.18, 0.015), "k", b=0.008),
        ]
        if x != 0.0:
            P += [
                Tu([(x, -0.3, 0.6), (x, -0.22, 0.65), (x, 0.0, 0.64), (x, 0.2, 0.6)], 0.022, "b", mseg=6),
                Rd((x, -0.22, 0.42), (x, -0.26, 0.62), 0.016, "b"),
                T(0.035, 0.01, (x, -0.31, 0.58), "b", ax="x", seg=12, mseg=5),
            ]
    for j in range(4):
        P.append(B((2.05, 0.09, 0.035), (0, -0.21 + j * 0.105, 0.448), "a", b=0.008, s=1))
    for j in range(3):
        P.append(B((2.05, 0.035, 0.09), (0, 0.215 + j * 0.018, 0.58 + j * 0.11), "a", b=0.008, s=1, rot=(-0.16, 0, 0)))
    for x in (-0.95, 0.0, 0.95):
        for j in range(4):
            P.append(Dots((x, -0.21 + j * 0.105, 0.467), (x, -0.21 + j * 0.105, 0.467), 1, 0.009, "m", nrm=(0, 0, 1)))
    return P


S["platform_bench"] = (
    k_platform_bench,
    {"green": dict(a="#3f6b4a", b="#26292d"), "wood": dict(a="#8a5a34", b="#26292d"), "steel": dict(a=("#9a9da2", 0.32, 0.85), b="#3a3e44")},
    {"a": "paint", "b": "satin"},
)


def k_plastic_chair():
    P = [
        B((0.46, 0.44, 0.04), (0, 0, 0.44), "a", b=0.018, s=2),
        Rd((-0.23, -0.22, 0.44), (0.23, -0.22, 0.44), 0.022, "a", seg=10),
        B((0.36, 0.03, 0.04), (0, 0.05, 0.405), "a2", b=0.008),
        B((0.03, 0.36, 0.04), (0, 0.0, 0.405), "a2", b=0.008),
    ]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += [
                Rd((sx * 0.2, sy * 0.18, 0.43), (sx * 0.245, sy * 0.225, 0.02), 0.026, "a", seg=10),
                C(0.026, 0.02, (sx * 0.245, sy * 0.225, 0.01), "k", seg=10),
            ]
        P += [
            Rd((sx * 0.2, 0.2, 0.44), (sx * 0.21, 0.27, 0.86), 0.024, "a", seg=10),
            Tu([(sx * 0.215, 0.22, 0.66), (sx * 0.23, 0.0, 0.645), (sx * 0.225, -0.17, 0.6), (sx * 0.215, -0.2, 0.47)], 0.022, "a", mseg=8),
        ]
    for j in range(4):
        P.append(B((0.4, 0.022, 0.05), (0, 0.24 + j * 0.008, 0.56 + j * 0.075), "a", b=0.01, rot=(-0.15, 0, 0)))
    P += [B((0.48, 0.035, 0.065), (0, 0.275, 0.865), "a", b=0.025, s=2), B((0.07, 0.004, 0.03), (0, 0.255, 0.865), "wh", b=0.001)]
    P += Arr([B((0.012, 0.36, 0.006), (0, 0, 0), "a2", b=0.002)], 7, (0.055, 0, 0), start=(-0.165, 0.0, 0.461))  # moulded seat ribs
    P += [C(0.006, 0.006, (sx * 0.06, sy * 0.06, 0.461), "a2", seg=8) for sx in (-1, 1) for sy in (-1, 1)]  # drain holes
    for sx in (-1, 1):
        P += [Sp(0.028, (sx * 0.215, -0.2, 0.47), "a", sc=(1, 1.3, 0.8), seg=10), B((0.03, 0.05, 0.02), (sx * 0.24, -0.15, 0.414), "a2", b=0.006)]
    return P


S["plastic_chair"] = (
    k_plastic_chair,
    {"white": dict(a="#f2f0ea"), "red": dict(a="#c8302a"), "blue": dict(a="#2c6ab0"), "green": dict(a="#3f7a4a")},
    {"a": "plastic", "a2": "plastic"},
)


def k_water_tank():
    P = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += [B((0.05, 0.05, 0.5), (sx * 0.48, sy * 0.48, 0.25), "ms", b=0.006), B((0.16, 0.16, 0.05), (sx * 0.48, sy * 0.48, 0.025), "ash", b=0.01)]
    for k in range(4):
        a = k * PI / 2
        c, s_ = math.cos(a), math.sin(a)
        P.append(B((0.04, 1.0, 0.05) if k % 2 == 0 else (1.0, 0.04, 0.05), (c * 0.48, s_ * 0.48, 0.495), "ms", b=0.006))
        p1 = (c * 0.48 - s_ * 0.46, s_ * 0.48 + c * 0.46, 0.05)
        p2 = (c * 0.48 + s_ * 0.46, s_ * 0.48 - c * 0.46, 0.46)
        P += [Rd(p1, p2, 0.014, "ms", sq=True), Rd((p1[0], p1[1], 0.46), (p2[0], p2[1], 0.05), 0.014, "ms", sq=True)]
    prof = [(0, 0.52), (0.62, 0.52), (0.66, 0.54), (0.68, 0.58)]
    z = 0.62
    while z < 1.5:
        prof += [(0.68, z), (0.705, z + 0.03), (0.705, z + 0.07), (0.68, z + 0.1)]
        z += 0.16
    prof += [(0.68, 1.6), (0.62, 1.67), (0.48, 1.72), (0.3, 1.745), (0, 1.75)]
    P += [L(prof, (0, 0, 0), "a", seg=36), C(0.2, 0.05, (0, 0, 1.765), "a2", seg=24, b=0.01)]
    for zz in (1.75, 1.765, 1.78):
        P.append(T(0.2, 0.006, (0, 0, zz), "a2", seg=24, mseg=4))
    P += [Rd((-0.08, 0, 1.795), (0.08, 0, 1.795), 0.012, "a2")]
    P += [
        Tu([(0.3, 0.3, 1.73), (0.34, 0.34, 1.78), (0.5, 0.5, 1.78), (0.62, 0.55, 1.6)], 0.03, "wh", mseg=8),
        Tu([(0.55, -0.4, 0.62), (0.62, -0.45, 0.55), (0.62, -0.5, 0.3), (0.62, -0.5, 0.05)], 0.03, "wh", mseg=8),
        T(0.05, 0.01, (0.62, -0.5, 0.36), "rd", ax="-y", seg=12, mseg=5),
        C(0.04, 0.06, (0.62, -0.5, 0.36), "ms", ax="-y", seg=10),
        Tu([(-0.6, 0.35, 1.5), (-0.66, 0.38, 1.4), (-0.7, 0.4, 0.6)], 0.022, "wh", mseg=6),
    ]
    P += [B((0.4, 0.02, 0.2), (0, -0.695, 1.05), "wh", b=0.004), B((0.4, 0.022, 0.05), (0, -0.697, 1.12), "bl", b=0.002)]
    return P


S["water_tank"] = (
    k_water_tank,
    {"black": dict(a="#1d1f22", a2="#2f3236"), "blue": dict(a="#2c6ab0", a2="#1d4a8a"), "white": dict(a="#e8e8e6", a2="#c9c9c6")},
    {"a": "plastic", "a2": "plastic"},
)


def k_clothesline():
    lz = lambda x: 1.72 + 0.06 * (x / 1.86) ** 2
    P = []
    for sx in (-1, 1):
        P += [
            C(0.027, 1.85, (sx * 1.88, 0, 0.925), "w", seg=12),
            B((0.2, 0.04, 0.04), (sx * 1.88, 0, 1.8), "w", b=0.01),
            Sp(0.03, (sx * 1.88, 0, 1.85), "w", seg=8),
        ]
    P.append(Tu([(x, 0, lz(x)) for x in (-1.86, -1.2, -0.6, 0.0, 0.6, 1.2, 1.86)], 0.006, "rp", n=3, mseg=5))
    for sx in (-1, 1):
        P += [T(0.026, 0.005, (sx * 1.88, 0, 1.76 + k * 0.011), "rp", seg=10, mseg=4) for k in range(3)]
        P += [C(0.03, 0.1, (sx * 1.88, 0, 0.05), "gy", seg=12, b=0.008), T(0.027, 0.003, (sx * 1.88, 0, 0.4), "m", seg=10, mseg=4)]
    shirt = [
        (-0.2, 0),
        (0.2, 0),
        (0.2, 0.42),
        (0.32, 0.36),
        (0.38, 0.46),
        (0.22, 0.6),
        (0.08, 0.62),
        (0, 0.56),
        (-0.08, 0.62),
        (-0.22, 0.6),
        (-0.38, 0.46),
        (-0.32, 0.36),
        (-0.2, 0.42),
    ]
    pants = [(-0.18, 0.74), (0.18, 0.74), (0.2, 0.0), (0.05, 0.0), (0.0, 0.5), (-0.05, 0.0), (-0.2, 0.0)]
    for x, kind, r in ((-1.2, "shirt", "a"), (-0.45, "pants", "b"), (0.3, "towel", "c"), (1.05, "sari", "a2")):
        top = lz(x) - 0.006
        if kind == "shirt":
            g = [
                Poly(shirt, 0.012, (0, 0, -0.62), r, b=0.003),
                Poly([(-0.08, 0.62), (0, 0.5), (0.08, 0.62)], 0.016, (0, 0, -0.62), r + "2"),
                Dots((0, -0.01, -0.2), (0, -0.01, -0.5), 4, 0.008, "wh"),
                B((0.1, 0.014, 0.08), (0.1, -0.003, -0.3), r + "2", b=0.002),
            ]
        elif kind == "pants":
            g = [Poly(pants, 0.012, (0, 0, -0.74), r, b=0.003), B((0.38, 0.016, 0.05), (0, 0, -0.025), r + "2", b=0.004)]
        elif kind == "towel":
            g = [
                B((0.42, 0.01, 0.6), (0, 0, -0.3), r, b=0.003),
                B((0.422, 0.012, 0.04), (0, 0, -0.5), "wh", b=0.001),
                B((0.422, 0.012, 0.04), (0, 0, -0.42), "wh", b=0.001),
            ]
        else:
            g = [
                B((0.5, 0.01, 0.95), (0, 0, -0.475), r, b=0.003),
                B((0.502, 0.012, 0.08), (0, 0, -0.9), "gd", b=0.001),
                B((0.04, 0.012, 0.95), (0.23, 0, -0.475), "gd", b=0.001),
            ]
        g += [B((0.025, 0.022, 0.06), (-0.15, 0, -0.01), "w", b=0.004), B((0.025, 0.022, 0.06), (0.15, 0, -0.01), "w", b=0.004)]
        P.append(G(g, loc=(x, 0, top)))
    return P


S["clothesline"] = (
    k_clothesline,
    {
        "colour": dict(a="#c8302a", b="#2c6ab0", c="#f1c232"),
        "white": dict(a="#f2f0ea", b="#e8e0d0", c="#d8e4f0"),
        "saree": dict(a="#e8475a", b="#ff9933", c="#2f7a45"),
    },
    {"a": "fabric", "b": "fabric", "c": "fabric", "a2": "fabric", "b2": "fabric"},
)


def k_rangoli():
    P = [
        C(0.54, 0.004, (0, 0, 0.002), "wh", seg=48),
        C(0.5, 0.008, (0, 0, 0.004), "a", seg=48),
        C(0.42, 0.01, (0, 0, 0.005), "b", seg=48),
        C(0.3, 0.012, (0, 0, 0.006), "c", seg=40),
        C(0.13, 0.016, (0, 0, 0.008), "a", seg=32),
        C(0.06, 0.02, (0, 0, 0.01), "gd", seg=20),
    ]
    petal = [(0.0, -0.05), (0.04, -0.02), (0.05, 0.03), (0.0, 0.1), (-0.05, 0.03), (-0.04, -0.02)]
    for j in range(8):
        a = 2 * PI * j / 8
        P.append(G([Poly(petal, 0.006, (0, 0, 0), "a", plane="xy")], loc=(0.36 * math.cos(a), 0.36 * math.sin(a), 0.011), rot=(0, 0, a - PI / 2)))
        P.append(
            G(
                [Poly([(x * 0.7, y * 0.7) for x, y in petal], 0.006, (0, 0, 0), "b", plane="xy")],
                loc=(0.2 * math.cos(a + PI / 8), 0.2 * math.sin(a + PI / 8), 0.013),
                rot=(0, 0, a + PI / 8 - PI / 2),
            )
        )
    for j in range(16):
        a = 2 * PI * j / 16
        semi = [(0.06 * math.cos(q), 0.06 * math.sin(q)) for q in [PI * k / 6 for k in range(7)]]
        P.append(G([Poly(semi, 0.006, (0, 0, 0), "c", plane="xy")], loc=(0.5 * math.cos(a), 0.5 * math.sin(a), 0.006), rot=(0, 0, a - PI / 2)))
    P.append(Ring((0, 0, 0.012), "z", 0.46, 24, 0.012, "gd"))
    return P


S["rangoli"] = (
    k_rangoli,
    {
        "diwali": dict(a="#e8475a", b="#f1c232", c="#2c5ea8"),
        "green": dict(a="#2f7a45", b="#ff9933", c="#f2f0ea"),
        "pink": dict(a="#c83a8a", b="#ffffff", c="#ff9933"),
    },
    {"a": "powder", "b": "powder", "c": "powder"},
)


def k_sofa():
    P = [B((2.3, 0.9, 0.3), (0, 0, 0.3), "a", b=0.06, s=3), B((2.32, 0.92, 0.05), (0, 0, 0.17), "a2", b=0.02, s=2)]
    P += [L([(0.035, 0), (0.045, 0.06), (0.03, 0.13), (0.05, 0.15)], (sx * 1.05, sy * 0.38, 0.0), "w", seg=10) for sx in (-1, 1) for sy in (-1, 1)]
    for x in (-0.69, 0.0, 0.69):
        P += [B((0.68, 0.72, 0.18), (x, -0.06, 0.54), "b", b=0.07, s=3), B((0.68, 0.2, 0.46), (x, 0.22, 0.78), "b", b=0.08, s=3, rot=(-0.12, 0, 0))]
        for dx in (-0.18, 0.18):
            for dz in (0.7, 0.86):
                P.append(Dots((x + dx, 0.115 + (dz - 0.78) * 0.12, dz), (x + dx, 0.115 + (dz - 0.78) * 0.12, dz), 1, 0.014, "gd", nrm=(0, -1, -0.12)))
    P.append(B((2.3, 0.24, 0.55), (0, 0.34, 0.68), "a", b=0.1, s=3))
    for sx in (-1, 1):
        P += [
            B((0.24, 0.9, 0.42), (sx * 1.03, 0, 0.5), "a", b=0.08, s=3),
            C(0.13, 0.92, (sx * 1.03, 0, 0.72), "a", ax="y", seg=20, b=0.04),
            C(0.1, 0.02, (sx * 1.03, -0.462, 0.72), "a2", ax="-y", seg=18),
            Sp(0.022, (sx * 1.03, -0.475, 0.72), "gd", seg=8),
            B((0.42, 0.14, 0.42), (sx * 0.74, 0.08, 0.78), "c", b=0.07, s=3, rot=(-0.3, 0, -sx * 0.35)),
        ]
    return P


S["sofa"] = (
    k_sofa,
    {
        "blue": dict(a="#3c5f8a", b="#4a6f9a", c="#f1c232"),
        "red": dict(a="#8e2a24", b="#a5352e", c="#e8dcc0"),
        "green": dict(a="#3f6b4a", b="#4a7a56", c="#e8a84a"),
        "brown": dict(a="#6a4428", b="#7a5232", c="#c8504a"),
    },
    {"a": "fabric", "b": "fabric", "c": "fabric", "a2": "fabric"},
)


def k_tv():
    P = [B((0.74, 0.4, 0.04), (0, 0, 0.6), "b", b=0.012, s=2), B((0.64, 0.34, 0.03), (0, 0, 0.2), "b", b=0.008)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(Rd((sx * 0.31, sy * 0.15, 0.585), (sx * 0.34, sy * 0.17, 0.0), 0.02, "b", seg=8))
    P += [
        B((0.42, 0.26, 0.09), (0, 0, 0.26), "d", b=0.012),
        B((0.2, 0.005, 0.015), (-0.06, -0.131, 0.27), "k", b=0),
        Dots((0.1, -0.131, 0.27), (0.17, -0.131, 0.27), 3, 0.008, "ch"),
    ]
    P += [
        B((0.66, 0.4, 0.55), (0, 0, 0.9), "a", b=0.07, s=3),
        B((0.48, 0.03, 0.42), (-0.06, -0.195, 0.9), "d", b=0.05, s=2),
        B((0.42, 0.03, 0.34), (-0.06, -0.205, 0.9), "g", b=0.07, s=4),
        Sp(1.0, (-0.06, -0.215, 0.9), "g", sc=(0.17, 0.012, 0.13), seg=20, rings=10),
        B((0.12, 0.006, 0.05), (-0.16, -0.234, 0.99), "wh", b=0.003, rot=(0, -0.5, 0)),
    ]
    for sx in (-1, 1):
        for j in range(6):
            P.append(B((0.006, 0.2, 0.012), (sx * 0.331, 0.02, 0.78 + j * 0.035), "d", b=0))
    P += [knob(0.25, -0.2, 1.02, 0.03, "ch"), knob(0.25, -0.2, 0.92, 0.026, "ch")]
    for j in range(5):
        P.append(B((0.08, 0.006, 0.01), (0.25, -0.2, 0.84 - j * 0.022), "d", b=0))
    P += [
        B((0.07, 0.006, 0.02), (0.25, -0.201, 0.7), "ch", b=0.002),
        L(dome_prof(0.07, 0.04, 4), (0.0, 0.05, 1.175), "d", seg=14),
        Rd((0.0, 0.05, 1.2), (-0.18, 0.08, 1.43), 0.005, "ch"),
        Rd((0.0, 0.05, 1.2), (0.18, 0.08, 1.43), 0.005, "ch"),
        Sp(0.012, (-0.18, 0.08, 1.435), "ch", seg=6),
        Sp(0.012, (0.18, 0.08, 1.435), "ch", seg=6),
    ]
    return P


S["tv"] = (
    k_tv,
    {"retro": dict(a="#6a4428", b="#8a5a34"), "grey": dict(a="#7d8288", b="#5d6168"), "red": dict(a="#a5302a", b="#6a4428")},
    {"a": "gloss", "b": "wood"},
)


def k_ceiling_fan():
    P = [
        L([(0, 0), (0.09, 0), (0.092, 0.008), (0.08, 0.03), (0.04, 0.05), (0, 0.05)], (0, 0, 0.35), "a", seg=24),
        T(0.09, 0.006, (0, 0, 0.352), "c", seg=24, mseg=5),
        C(0.03, 0.04, (0, 0, 0.33), "a", seg=14, b=0.006),
        Rd((0, 0, 0.18), (0, 0, 0.34), 0.015, "a", seg=10),
        Rd((-0.025, 0, 0.32), (0.025, 0, 0.32), 0.004, "c", seg=6),
        C(0.024, 0.035, (0, 0, 0.2), "a", seg=12, b=0.005),
    ]
    P += [C(0.006, 0.006, (0.07 * math.cos(a), 0.07 * math.sin(a), 0.351), "c", seg=6) for a in (0.0, PI)]
    # motor housing: domed top + skirt band + vent slots, cap below
    P += [
        L([(0, 0), (0.06, 0.0), (0.13, 0.03), (0.15, 0.07), (0.13, 0.11), (0.06, 0.14), (0, 0.15)], (0, 0, 0.05), "a", seg=28),
        T(0.15, 0.008, (0, 0, 0.12), "c", seg=28, mseg=5),
        T(0.14, 0.006, (0, 0, 0.08), "c", seg=28, mseg=5),
    ]
    P += Rad([B((0.012, 0.03, 0.022), (0.137, 0, 0.165), "d", b=0.002)], 16, "z")
    P += [
        L([(0, 0), (0.05, 0.0), (0.06, 0.03), (0, 0.05)], (0, 0, 0.05), "a", seg=16, rot=(PI, 0, 0)),
        Sp(0.03, (0, 0, 0.012), "ly", seg=10),
        T(0.03, 0.004, (0, 0, 0.02), "c", seg=12, mseg=4),
        Tu([(0.045, 0, 0.035), (0.05, 0, 0.015), (0.052, 0, 0.004)], 0.002, "c", n=2, mseg=4),
        L([(0, 0), (0.008, 0.004), (0.006, 0.016), (0, 0.02)], (0.052, 0, -0.016), "c", seg=8),
    ]
    blade = [(0.0, -0.05), (0.42, -0.06), (0.52, -0.055), (0.58, -0.035), (0.6, 0.0), (0.58, 0.04), (0.52, 0.065), (0.42, 0.07), (0.0, 0.06)]
    iron = [
        B((0.2, 0.035, 0.012), (0.2, 0, 0.098), "c", b=0.004),
        Rd((0.1, 0, 0.098), (0.13, 0, 0.11), 0.012, "c", seg=8),
        B((0.12, 0.06, 0.01), (0.27, 0, 0.1), "c", b=0.004),
    ]
    iron += [Dots((0.24 + k * 0.05, -0.015, 0.106), (0.24 + k * 0.05, 0.015, 0.106), 2, 0.007, "c", nrm=(0, 0, 1)) for k in range(2)]
    fan = Rad(
        iron + [G([Poly(blade, 0.012, (0, 0, 0), "b", plane="xy", b=0.004)], loc=(0.2, 0, 0.085), rot=(0.12, 0, 0))], 3, "z", a0=PI / 2, a1=PI / 2 + 2 * PI
    )
    P.append(Part("fan", fan, pivot=(0, 0, 0.1), axis=(0, 0, -1), kind="spin", group="fan"))
    return P


S["ceiling_fan"] = (
    k_ceiling_fan,
    {
        "white": dict(a="#e8e8e6", b="#e8e8e6", c=("#c9ccd0", 0.25, 0.9)),
        "brown": dict(a="#6a4428", b="#8a5a34", c=("#c9a44a", 0.28, 0.9)),
        "steel": dict(a=("#9a9da2", 0.3, 0.85), b="#c9ccd0", c=("#5d6168", 0.35, 0.85)),
    },
    {"a": "satin", "b": "wood"},
)


def k_calendar():
    """wall tear-off calendar after the r8 reference ('APRIL / 1940'): red month header, a big printed year, a weekday row
    and a day grid of real numerals (April 1940 began on a Monday; Sundays in red), spiral binding, hanging cord"""
    P = [
        B((0.44, 0.012, 0.62), (0, 0, 0.31), "pp", b=0.002),
        B((0.44, 0.014, 0.12), (0, -0.001, 0.55), "a", b=0.002),
        B((0.4, 0.004, 0.2), (0, -0.007, 0.39), "b", b=0.001),
    ]
    for j in range(10):
        P.append(T(0.012, 0.0025, (-0.18 + j * 0.04, 0.0, 0.615), "m", ax="x", seg=8, mseg=4))
    P += [
        Tu([(-0.16, 0.003, 0.61), (0, 0.003, 0.66), (0.16, 0.003, 0.61)], 0.002, "rp", mseg=4),
        C(0.006, 0.02, (0, 0.0, 0.66), "m", ax="-y", seg=6),
        L([(0.0, 0), (0.012, 0), (0.012, 0.004), (0, 0.005)], (0, -0.01, 0.66), "m", ax="-y", seg=8),
    ]
    P.append(Tx("APRIL", (0, -0.009, 0.552), 0.075, "wh", depth=0.003, res=4))
    P.append(Tx("1940", (0, -0.01, 0.395), 0.15, "ink", depth=0.004, res=4))  # the big printed year
    P += [B((0.3, 0.004, 0.006), (0, -0.0095, 0.305), "a", b=0), B((0.43, 0.004, 0.006), (0, -0.007, 0.495), "a", b=0)]
    cw, rz = 0.058, 0.044
    for c, d in enumerate("MTWTFSS"):  # weekday initials
        P.append(Tx(d, (-0.174 + c * cw, -0.009, 0.272), 0.03, "rd" if c == 6 else "a", depth=0.002, res=2))
    for day in range(1, 31):  # day numerals: 1 April 1940 = Monday
        c, r = (day - 1) % 7, (day - 1) // 7
        P.append(Tx(str(day), (-0.174 + c * cw, -0.009, 0.228 - r * rz), 0.032, "rd" if c == 6 else "ink", depth=0.002, res=2))
    P += [B((0.41, 0.004, 0.003), (0, -0.0075, 0.25 - r * rz), "gy", b=0) for r in range(5)]  # ruled lines between the weeks
    P += Arr([B((0.03, 0.004, 0.012), (0, 0, 0), "pp", b=0, rot=(0, 0.3, 0))], 6, (0.07, 0, 0), start=(-0.18, -0.008, 0.6))  # torn-off stubs
    P += [
        Poly([(0.22, 0.0), (0.22, 0.07), (0.15, 0.0)], 0.003, (0, -0.01, 0.0), "pp2"),
        B((0.44, 0.003, 0.004), (0, -0.0075, 0.012), "pp2", b=0),
    ]  # page curl + edges
    return P


S["calendar"] = (
    k_calendar,
    {"red": dict(a="#c8302a", b="#e8e0d0"), "god": dict(a="#ff9933", b="#f2e6c8"), "blue": dict(a="#2c5ea8", b="#e8e8e6")},
    {"b": "paper"},
)


def k_pooja_shelf():
    P = [
        B((0.8, 0.35, 0.05), (0, 0, 0.5), "a", b=0.012, s=2),
        B((0.8, 0.04, 0.9), (0, 0.16, 0.55), "a", b=0.01),
        B((0.84, 0.36, 0.1), (0, 0, 0.95), "c", b=0.02, s=2),
        B((0.86, 0.38, 0.02), (0, 0, 0.895), "gd", b=0.005),
    ]
    for x in (-0.3, 0.0, 0.3):
        P.append(
            L(
                [(0.06, 0), (0.065, 0.02), (0.05, 0.05), (0.02, 0.08), (0, 0.1)]
                if x
                else [(0.08, 0), (0.085, 0.02), (0.06, 0.06), (0.02, 0.1), (0.008, 0.13), (0, 0.15)],
                (x, 0, 1.0),
                "gd",
                seg=14,
            )
        )
    for sx in (-1, 1):
        P += [
            Poly([(0.15, 0.0), (0.15, -0.16), (-0.15, 0.0)], 0.04, (sx * 0.32, 0, 0.475), "a", plane="yz"),
            B((0.04, 0.04, 0.4), (sx * 0.38, -0.15, 0.7), "c", b=0.008),
        ]
    P += [
        L([(0, 0), (0.06, 0), (0.05, 0.05), (0.04, 0.1), (0.05, 0.14), (0.035, 0.18), (0, 0.19)], (0, 0.02, 0.525), "gd", seg=16),
        Sp(0.035, (0, 0.02, 0.74), "gd", seg=12),
        L(dome_prof(0.08, 0.14, 4), (0, 0.06, 0.525), "rd", seg=16, sc=(1, 0.4, 1)),
    ]
    for sx in (-1, 1):
        P += [
            L([(0, 0), (0.04, 0.0), (0.05, 0.02), (0.045, 0.025), (0, 0.015)], (sx * 0.2, -0.08, 0.525), "cl", seg=12),
            Sp(0.012, (sx * 0.2, -0.08, 0.555), "fi", sc=(1, 1, 1.8), seg=6),
            B((0.18, 0.02, 0.24), (sx * 0.22, 0.13, 0.72), "gd", b=0.005),
            B((0.15, 0.022, 0.21), (sx * 0.22, 0.13, 0.72), "b", b=0.002),
        ]
    for j in range(15):
        a = PI * j / 14
        P.append(Sp(0.022, (0.36 * math.cos(a), -0.17, 0.89 - 0.12 * math.sin(a)), "b" if j % 2 else "yl", seg=8))
    for sx in (-1, 1):  # little brass bells on chains under the canopy
        x = sx * 0.3
        P += [
            Rd((x, -0.12, 0.9), (x, -0.12, 0.8), 0.003, "gd", seg=4),
            L([(0, 0.06), (0.012, 0.058), (0.02, 0.04), (0.026, 0.005), (0.03, 0.0), (0.022, 0.0), (0, 0.01)], (x, -0.12, 0.74), "gd", seg=12),
            Sp(0.006, (x, -0.12, 0.735), "gd", seg=6),
        ]
    P += shell(0.5, 0.3, 0.1, (0, -0.01, 0.425), "a", t=0.012, ri="k", b=0.004)  # cupboard under the shelf
    P += [B((0.1, 0.05, 0.018), (-0.12, 0.0, 0.392), "rd", b=0.003), B((0.16, 0.04, 0.03), (0.06, 0.02, 0.398), "yl", b=0.004)]
    P += [L([(0, 0), (0.03, 0), (0.035, 0.012), (0.0, 0.008)], (0.17, -0.05, 0.383), "cl", seg=10)]
    P.append(
        Part(
            "door",
            [
                B((0.48, 0.012, 0.09), (0, -0.166, 0.425), "c", b=0.004),
                B((0.44, 0.004, 0.06), (0, -0.173, 0.425), "gd", b=0.002),
                Sp(0.012, (0, -0.178, 0.44), "gd", seg=8),
            ],
            pivot=(0, -0.172, 0.38),
            axis=(1, 0, 0),
            hi=95,
        )
    )
    P += [L([(0, 0), (0.025, 0), (0.03, 0.015), (0.02, 0.03), (0, 0.03)], (0.12, -0.1, 0.525), "gd", seg=10)]  # incense stand + glowing sticks
    for j, a in enumerate((-0.15, 0.0, 0.18)):
        P += [
            Rd((0.12, -0.1, 0.55), (0.12 + 0.18 * math.sin(a), -0.1, 0.55 + 0.18 * math.cos(a)), 0.002, "wd", seg=4),
            Sp(0.004, (0.12 + 0.18 * math.sin(a), -0.1, 0.55 + 0.18 * math.cos(a)), "fi", seg=6),
        ]
    P += [
        L([(0, 0), (0.03, 0), (0.045, 0.03), (0.04, 0.06), (0.02, 0.075), (0.025, 0.085), (0, 0.085)], (-0.12, -0.08, 0.525), "cu", seg=14),  # kalash + coconut
        Sp(0.03, (-0.12, -0.08, 0.63), "wd", sc=(1, 1, 1.2), seg=10),
        Tu([(-0.15, -0.08, 0.61), (-0.17, -0.08, 0.66), (-0.16, -0.08, 0.7)], 0.008, "gr", mseg=4),
    ]
    return P


S["pooja_shelf"] = (k_pooja_shelf, {"wood": dict(a="#8a5a34", b="#ff9933", c="#c8302a"), "white": dict(a="#e8e0d0", b="#e8475a", c="#c9a44a")}, {"a": "wood"})


def k_almirah():
    P = [HB((0.98, 0.58, 1.78), (0, 0.02, 0.97), "a", b=0.04, s=3, t=0.02, ri="a2")]
    P += [
        B((1.0, 0.6, 0.08), (0, 0.02, 0.04), "d", b=0.012, s=2),
        B((1.02, 0.62, 0.04), (0, 0.02, 1.88), "a2", b=0.012, s=2),
    ]
    rnd = random.Random(11)
    for zs in (0.62, 1.06, 1.5):  # shelves with stacks of folded clothes
        P.append(B((0.94, 0.52, 0.018), (0, 0.04, zs), "a3", b=0.004))
        for sx in (-1, 1):
            zc = zs + 0.009
            for j in range(rnd.randint(3, 5)):
                hh = rnd.uniform(0.04, 0.06)
                P.append(
                    B(
                        (0.32, 0.3, hh),
                        (sx * 0.22 + rnd.uniform(-0.02, 0.02), 0.02, zc + hh / 2),
                        ("rd", "bl", "yl", "gr", "wh")[rnd.randrange(5)],
                        b=0.015,
                        s=2,
                    )
                )
                zc += hh
    P += [B((0.62, 0.4, 0.26), (0, 0.05, 0.22), "d", b=0.02, s=2), B((0.64, 0.42, 0.02), (0, 0.05, 0.3), "ms", b=0.006)]  # steel trunk
    for sx in (-1, 1):
        x = sx * 0.245
        trim = [B((0.3, 0.012, 0.012), (x, -0.312, zz + j * 0.03), "d", b=0.002) for zz in (1.65, 0.3) for j in range(4)]
        if sx > 0:  # the lock bar on the right door's free edge
            trim += [B((0.05, 0.03, 0.36), (0.0, -0.31, 1.0), "ch", b=0.012, s=2), C(0.018, 0.01, (0.0, -0.328, 1.1), "k", ax="-y", seg=10)]
        P += door(x, -0.27, 0.97, 0.48, 1.7, "a", hr="ch", side=-sx, panel=True, rp="a3", hinges="ch", hand=None, recess=False, extra=trim, open_=105)
    P += [B((0.12, 0.006, 0.03), (0, -0.282, 1.82), "gd", b=0.002)]
    for sx in (-1, 1):
        f = "+x" if sx > 0 else "-x"
        P += [
            On(f, (sx * 0.49, 0.02, 1.08), outline(0.42, 1.2, "a2", w=0.014, t=0.006)),
            On(f, (sx * 0.49, 0.02, 0.28), louvre(0.3, 0.16, 5, "a", rf="a2", t=0.008)),
            On(f, (sx * 0.49, 0.02, 1.08), [B((0.3, 0.004, 1.05), (0, -0.002, 0), "a3", b=0)]),
        ]
        P += [C(0.035, 0.03, (sx * 0.42, sy * 0.22, 0.015), "k", seg=10) for sy in (-1, 1)]
    P += [B((0.96, 0.012, 0.02), (0, -0.276, 1.86), "a2", b=0.004)]
    return P


S["almirah"] = (
    k_almirah,
    {"steel": dict(a=("#7d8a96", 0.35, 0.7)), "green": dict(a="#4f7a6a"), "wood": dict(a=("#6a4428", 0.6)), "cream": dict(a="#e2d6b8")},
    {"a": "paint"},
)


def k_gas_stove():
    P = [
        B((1.2, 0.62, 0.82), (-0.1, 0.04, 0.41), "b", b=0.012, s=2),
        B((1.24, 0.66, 0.05), (-0.1, 0.04, 0.845), "gy", b=0.012, s=2),
        B((1.2, 0.6, 0.06), (-0.1, 0.06, 0.03), "d", b=0.01),
    ]
    for x in (-0.4, 0.2):
        P += door(x, -0.27, 0.44, 0.58, 0.7, "b", hr="m", side=1 if x < 0 else -1, panel=True, hinges="m", hand="knob")
    for sx in (-1, 1):
        P.append(On("+x" if sx > 0 else "-x", (-0.1 + sx * 0.6, 0.04, 0.44), fpanel(0.56, 0.74, "b", rail=0.07, t=0.012)))
    # tiled backsplash: ONE wall panel seated on the worktop's back edge (grout-coloured backing), 4 rows of glazed tiles
    # proud of it, a straight steel cap along the top and a closing strip down the open end
    P += [B((1.24, 0.03, 0.47), (-0.1, 0.385, 1.1), "gy3", b=0.004), B((1.24, 0.02, 0.03), (-0.1, 0.36, 0.885), "gy", b=0.006)]
    tw = 1.2 / 12
    for i in range(12):
        for j in range(4):
            P.append(B((tw - 0.008, 0.008, tw - 0.008), (-0.7 + tw / 2 + i * tw, 0.367, 0.912 + tw / 2 + j * tw), "wh" if (i + j) % 2 else "c", b=0.004))
    P += [
        B((1.27, 0.06, 0.03), (-0.1, 0.375, 1.348), "a", b=0.01, s=2),
        B((0.03, 0.05, 0.47), (0.525, 0.38, 1.1), "a", b=0.008),
        B((0.03, 0.05, 0.47), (-0.725, 0.38, 1.1), "a", b=0.008),
    ]
    P += [
        B((0.07, 0.008, 0.11), (0.38, 0.358, 1.16), "wh", b=0.006, s=2),
        B((0.03, 0.01, 0.05), (0.38, 0.352, 1.17), "gy", b=0.004),  # wall socket
        C(0.006, 0.006, (0.37, 0.353, 1.14), "k", ax="-y", seg=6),
        C(0.006, 0.006, (0.39, 0.353, 1.14), "k", ax="-y", seg=6),
    ]
    sx0 = -0.15
    P += [B((0.72, 0.4, 0.08), (sx0, -0.02, 0.91), "a", b=0.02, s=2), B((0.72, 0.03, 0.06), (sx0, -0.22, 0.89), "a2", b=0.01)]
    P += [knob(sx0 - 0.15, -0.235, 0.89, 0.022, "k"), knob(sx0 + 0.15, -0.235, 0.89, 0.022, "k"), C(0.01, 0.01, (sx0, -0.24, 0.89), "rd", ax="-y", seg=8)]
    for bx in (sx0 - 0.18, sx0 + 0.18):
        P += [T(0.08, 0.012, (bx, -0.02, 0.955), "k", seg=20, mseg=6), C(0.045, 0.02, (bx, -0.02, 0.96), "ms", seg=14)]
        for j in range(4):
            a = PI / 4 + j * PI / 2
            P.append(B((0.07, 0.012, 0.02), (bx + 0.08 * math.cos(a), -0.02 + 0.08 * math.sin(a), 0.965), "k", b=0.003, rot=(0, 0, a)))
    cx, cz = sx0 - 0.18, 0.975
    P += [
        L([(0, 0), (0.1, 0.0), (0.11, 0.01), (0.11, 0.17), (0.1, 0.18), (0, 0.18)], (cx, -0.02, cz), "m", seg=20),
        L([(0.115, 0), (0.115, 0.02), (0.08, 0.04), (0.03, 0.05), (0, 0.05)], (cx, -0.02, cz + 0.18), "m", seg=20),
        C(0.02, 0.05, (cx, -0.02, cz + 0.25), "k", seg=8),
        Sp(0.018, (cx, -0.02, cz + 0.28), "k", seg=8),
        B((0.24, 0.035, 0.03), (cx - 0.2, -0.02, cz + 0.2), "k", b=0.01),
        B((0.24, 0.035, 0.03), (cx - 0.2, -0.02, cz + 0.16), "k", b=0.01),
    ]
    kx = sx0 + 0.18
    P += [
        L([(0, 0), (0.06, 0.0), (0.13, 0.04), (0.17, 0.1), (0.18, 0.12), (0.17, 0.12), (0.12, 0.07), (0, 0.06)], (kx, -0.02, cz), "ms", seg=24),
        T(0.03, 0.008, (kx + 0.19, -0.02, cz + 0.1), "ms", ax="-y", seg=10, mseg=4),
        T(0.03, 0.008, (kx - 0.19, -0.02, cz + 0.1), "ms", ax="-y", seg=10, mseg=4),
        C(0.15, 0.01, (kx, -0.02, cz + 0.08), "yl", seg=20),
    ]
    gx = 0.68
    P += [
        L([(0, 0), (0.12, 0), (0.15, 0.04), (0.15, 0.48), (0.13, 0.54), (0.07, 0.58), (0, 0.59)], (gx, 0.0, 0.02), "rd", seg=24),
        L([(0.13, 0), (0.15, 0.0), (0.15, 0.03), (0.13, 0.03)], (gx, 0.0, 0.0), "rd2", seg=24, closed=True),
        T(0.09, 0.012, (gx, 0.0, 0.67), "rd2", ax="-y", arc=(0, PI), seg=16, mseg=6),
        C(0.03, 0.06, (gx, 0.0, 0.62), "br", seg=10),
        B((0.06, 0.06, 0.04), (gx, -0.03, 0.66), "k", b=0.01),
        Tu([(gx, -0.06, 0.66), (gx - 0.15, -0.3, 0.6), (gx - 0.4, -0.3, 0.9), (sx0 + 0.36, -0.1, 0.9)], 0.01, "k", mseg=5),
    ]
    return P


S["gas_stove"] = (
    k_gas_stove,
    {
        "steel": dict(a=("#b9bcc0", 0.28, 0.9), b="#8a6238", c="#7fb0d8"),
        "black": dict(a="#26292d", b="#e8e0d0", c="#c8302a"),
        "glass": dict(a=("#1d1f22", 0.1, 0.2), b="#c99a5a", c="#2f7a45"),
    },
    {"b": "wood", "c": "gloss"},
)


def k_steel_rack():
    P = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += [C(0.016, 1.78, (sx * 0.58, sy * 0.17, 0.91), "a", seg=10), C(0.022, 0.03, (sx * 0.58, sy * 0.17, 0.015), "k", seg=10)]
    for z in (0.3, 0.7, 1.1, 1.5):
        for j in range(6):
            P.append(Rd((-0.58, -0.17 + j * 0.068, z), (0.58, -0.17 + j * 0.068, z), 0.007, "a", seg=6))
        P.append(Rd((-0.58, -0.17, z + 0.05), (0.58, -0.17, z + 0.05), 0.009, "a", seg=6))
    P += [
        Rd((-0.58, -0.17, 1.78), (0.58, -0.17, 1.78), 0.012, "a"),
        Rd((-0.58, 0.17, 1.78), (0.58, 0.17, 1.78), 0.012, "a"),
        Rd((-0.58, -0.17, 0.08), (0.58, -0.17, 0.08), 0.012, "a"),
    ]
    pot = [(0, 0), (0.11, 0), (0.12, 0.02), (0.12, 0.17), (0.125, 0.18), (0.11, 0.18), (0, 0.17)]
    for j, x in enumerate((-0.38, 0.0, 0.38)):
        k = (1.0, 0.85, 0.75)[j]
        P += [
            L([(r * k, z * k) for r, z in pot], (x, 0, 0.31), "x", seg=20),
            L(dome_prof(0.12 * k, 0.03, 3), (x, 0, 0.31 + 0.18 * k), "y", seg=20),
            Sp(0.015, (x, 0, 0.31 + 0.18 * k + 0.035), "y", seg=6),
        ]
        for sx in (-1, 1):
            P.append(T(0.022, 0.006, (x + sx * 0.125 * k, 0, 0.31 + 0.15 * k), "y", ax="-y", seg=8, mseg=4))
    for j in range(9):
        P.append(
            L(
                [(0, 0), (0.13, 0), (0.14, 0.006), (0.14, 0.014), (0.13, 0.016), (0, 0.01)],
                (-0.45 + j * 0.032, 0.02, 0.85),
                "x" if j % 2 else "y",
                ax="-y",
                seg=24,
            )
        )
    for j in range(4):
        P.append(Rd((0.05 + j * 0.032 - 0.5, -0.13, 0.71), (0.05 + j * 0.032 - 0.5, -0.13, 0.95), 0.004, "a", seg=4))
    for j in range(5):
        P.append(
            L(
                [(0, 0), (0.04, 0), (0.05, 0.12), (0.052, 0.13), (0, 0.125)],
                (0.25 + (j % 3) * 0.11, -0.05 + (j // 3) * 0.12, 0.71),
                "y" if j % 2 else "x",
                seg=14,
            )
        )
    lota = [(0, 0), (0.05, 0), (0.08, 0.05), (0.085, 0.08), (0.06, 0.13), (0.04, 0.15), (0.05, 0.17), (0.045, 0.175), (0, 0.17)]
    for j, x in enumerate((-0.45, -0.25, -0.05)):
        P.append(L(lota, (x, 0, 1.11), "x" if j % 2 else "y", seg=18))
    for j, x in enumerate((0.2, 0.42)):
        for k in range(3):
            P.append(L([(0, 0), (0.06, 0), (0.1, 0.04), (0.12, 0.07), (0.115, 0.07), (0, 0.02)], (x, 0, 1.11 + k * 0.03), "x" if k % 2 else "y", seg=20))
    P += [
        L([(0, 0), (0.07, 0), (0.09, 0.08), (0.08, 0.16), (0.05, 0.2), (0, 0.21)], (-0.3, 0, 1.51), "x", seg=18),
        Tu([(-0.22, 0, 1.62), (-0.15, 0, 1.68), (-0.12, 0, 1.6)], 0.008, "x", mseg=5),
        L([(0, 0), (0.1, 0), (0.12, 0.1), (0.125, 0.11), (0, 0.105)], (0.2, 0, 1.51), "y", seg=20),
    ]
    for j in range(5):
        x = -0.4 + j * 0.2
        P += [
            Rd((x, -0.17, 0.3), (x, -0.2, 0.27), 0.005, "a", seg=4),
            Rd((x, -0.2, 0.28), (x, -0.2, 0.16), 0.006, "y" if j % 2 else "x", seg=6),
            L([(0, 0), (0.035, 0.0), (0.04, 0.02), (0, 0.03)], (x, -0.2, 0.12), "y" if j % 2 else "x", seg=10),
        ]
    return P


S["steel_rack"] = (
    k_steel_rack,
    {
        "kitchen": dict(a="#c9ccd0", x="#b9bcc0", y="#c9a44a"),
        "shop": dict(a="#9a9da2", x="#c8302a", y="#f1c232"),
        "lab": dict(a="#e8e8e6", x="#2c6ab0", y="#2f7a45"),
    },
    {"a": "metal", "x": "metal", "y": "metal"},
)


def k_matka():
    P = []
    for j in range(3):
        a = 2 * PI * j / 3 + PI / 6
        c, s_ = math.cos(a), math.sin(a)
        P += [
            Rd((0.2 * c, 0.2 * s_, 0.42), (0.42 * c, 0.42 * s_, 0.02), 0.016, "ms"),
            B((0.08, 0.08, 0.02), (0.42 * c, 0.42 * s_, 0.01), "ms", b=0.004, rot=(0, 0, a)),
        ]
    P += [T(0.2, 0.016, (0, 0, 0.42), "ms", seg=24, mseg=6), T(0.29, 0.012, (0, 0, 0.17), "ms", seg=28, mseg=6)]
    prof = [
        (0, 0.34),
        (0.1, 0.34),
        (0.2, 0.38),
        (0.3, 0.5),
        (0.33, 0.62),
        (0.3, 0.76),
        (0.2, 0.86),
        (0.13, 0.9),
        (0.12, 0.94),
        (0.15, 0.965),
        (0.155, 0.985),
        (0.12, 0.985),
        (0, 0.97),
    ]
    P += [
        L(prof, (0, 0, 0), "a", seg=28),
        L([(0, -0.02), (0.3315, -0.02), (0.3315, 0.02), (0, 0.02)], (0, 0, 0.66), "b", seg=28),
        L([(0, -0.008), (0.3215, -0.008), (0.3215, 0.008), (0, 0.008)], (0, 0, 0.56), "b", seg=28),
    ]
    for j in range(12):
        a = 2 * PI * j / 12
        P.append(
            Dots(
                (0.318 * math.cos(a), 0.318 * math.sin(a), 0.61),
                (0.318 * math.cos(a), 0.318 * math.sin(a), 0.61),
                1,
                0.014,
                "b",
                nrm=(math.cos(a), math.sin(a), 0),
            )
        )
    P += [
        C(0.17, 0.02, (0, 0, 0.995), "a2", seg=24, b=0.006),
        L([(0, 0), (0.035, 0), (0.045, 0.06), (0.048, 0.065), (0, 0.06)], (0.03, 0.02, 1.005), "m", seg=14),
        Rd((0.075, 0.02, 1.05), (0.12, 0.02, 1.04), 0.006, "m"),
    ]
    return P


S["matka"] = (
    k_matka,
    {"clay": dict(a="#b5673a", b="#e8e0d0"), "black": dict(a="#3a2a22", b=("#c9a44a", 0.3, 0.9)), "painted": dict(a="#c4603a", b="#f1c232")},
    {"a": "clay", "b": "paint", "a2": "clay"},
)


def k_sweets_counter():
    P = [B((2.1, 0.7, 0.78), (0, 0.02, 0.43), "a", b=0.015, s=2), B((2.12, 0.72, 0.06), (0, 0.02, 0.03), "a2", b=0.01)]
    for k in range(3):  # pairs of panelled doors: knobs, hinges, keyhole
        x = -0.7 + k * 0.7
        for sx in (-1, 1):
            P += [
                B((0.29, 0.02, 0.6), (x + sx * 0.15, -0.335, 0.43), "a", b=0.008, s=2),
                B((0.21, 0.016, 0.5), (x + sx * 0.15, -0.35, 0.43), "a3", b=0.012, s=2),
                knob(x + sx * 0.04, -0.358, 0.5, 0.018, "gd"),
            ]
            P += hinge(x + sx * 0.29, -0.345, 0.65, 0.06, "gd", rad=0.009) + hinge(x + sx * 0.29, -0.345, 0.21, 0.06, "gd", rad=0.009)
        P += [
            L([(0.016, 0), (0.016, 0.004), (0.012, 0.006), (0, 0.006)], (x + 0.04, -0.358, 0.42), "gd", ax="-y", seg=10),
            C(0.004, 0.004, (x + 0.04, -0.364, 0.42), "k", ax="-y", seg=6),
        ]
    for k in range(4):
        P.append(B((0.07, 0.04, 0.72), (-1.05 + k * 0.7, -0.34, 0.43), "a2", b=0.01, s=2))
    P += [B((2.08, 0.03, 0.05), (0, -0.345, 0.79), "a2", b=0.01, s=2), B((2.08, 0.04, 0.04), (0, -0.33, 0.08), "a2", b=0.01, s=2)]  # rails
    for sx in (-1, 1):  # panelled ends
        P.append(On("+x" if sx > 0 else "-x", (sx * 1.05, 0.02, 0.43), fpanel(0.66, 0.7, "a", rp="a3", rail=0.07, t=0.012)))
    P += [B((2.16, 0.76, 0.03), (0, 0.0, 0.835), "m", b=0.008)]
    P += [B((2.0, 0.3, 0.008), (0, 0.12, 1.0), "gc", b=0.002)] + [C(0.01, 0.15, (sx * 0.98, 0.25, 0.925), "ch", seg=8) for sx in (-1, 1)]  # glass back shelf
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(C(0.012, 0.29, (sx * 1.04, sy * 0.33, 0.995), "ch", seg=8))
    P += [
        B((2.1, 0.66, 0.012), (0, 0.0, 1.14), "gc", b=0.003),
        B((2.12, 0.02, 0.02), (0, -0.335, 1.14), "ch", b=0.004),
        B((2.12, 0.02, 0.02), (0, 0.335, 1.14), "ch", b=0.004),
        B((0.02, 0.68, 0.02), (-1.05, 0, 1.14), "ch", b=0.004),
        B((0.02, 0.68, 0.02), (1.05, 0, 1.14), "ch", b=0.004),
        B((2.1, 0.02, 0.02), (0, -0.335, 0.86), "ch", b=0.004),
        B((2.06, 0.02, 0.27), (0, 0.32, 0.985), "a", b=0.006),
        B((2.06, 0.006, 0.012), (0, -0.33, 1.0), "gc", b=0),
    ]
    trays = ((-0.78, "laddoo"), (-0.26, "barfi"), (0.26, "jalebi"), (0.78, "rasgulla"))
    for x, kind in trays:
        P += [
            B((0.46, 0.5, 0.015), (x, 0.0, 0.858), "m", b=0.004),
            B((0.46, 0.012, 0.03), (x, -0.25, 0.87), "m", b=0.003),
            B((0.46, 0.012, 0.03), (x, 0.25, 0.87), "m", b=0.003),
        ]
        P += [
            Rd((x + 0.17, -0.2, 0.86), (x + 0.17, -0.2, 0.99), 0.003, "w", seg=4),  # price flag on a stick
            B((0.08, 0.004, 0.05), (x + 0.13, -0.2, 0.97), "pp", b=0.001),
            B((0.05, 0.005, 0.008), (x + 0.13, -0.202, 0.975), "rd", b=0),
            B((0.04, 0.005, 0.006), (x + 0.13, -0.202, 0.96), "ink", b=0),
        ]
        P += [
            Sp(0.03, (x - 0.08 + j * 0.08, 0.12, 1.025), ("x", "y", "z")[j % 3], sc=(1, 1, 0.7), seg=8, rings=5) for j in range(3)
        ]  # boxed sweets on the back shelf
        if kind == "laddoo":
            for i in range(4):
                for j in range(4):
                    P.append(Sp(0.042, (x - 0.15 + i * 0.1, -0.15 + j * 0.1, 0.905), "x", seg=10, rings=6))
            for i in range(3):
                for j in range(2):
                    P.append(Sp(0.042, (x - 0.1 + i * 0.1, -0.05 + j * 0.1, 0.975), "x", seg=10, rings=6))
        elif kind == "barfi":
            for i in range(4):
                for j in range(4):
                    P += [
                        B((0.08, 0.08, 0.03), (x - 0.15 + i * 0.1, -0.15 + j * 0.1, 0.88), "y", b=0.006),
                        B((0.072, 0.072, 0.004), (x - 0.15 + i * 0.1, -0.15 + j * 0.1, 0.897), "m", b=0),
                    ]
        elif kind == "jalebi":
            for i in range(3):
                for j in range(3):
                    cx, cy_ = x - 0.13 + i * 0.13, -0.13 + j * 0.13
                    pts = [
                        (cx + (0.012 + 0.018 * t / 2.0) * math.cos(t * 2 * PI), cy_ + (0.012 + 0.018 * t / 2.0) * math.sin(t * 2 * PI), 0.88)
                        for t in [q / 8 for q in range(17)]
                    ]
                    P.append(Tu(pts, 0.009, "z", n=1, mseg=5))
        else:
            for i in range(3):
                for j in range(3):
                    P.append(Sp(0.05, (x - 0.13 + i * 0.13, -0.13 + j * 0.13, 0.9), "wh", sc=(1, 1, 0.85), seg=10, rings=6))
    return P


S["sweets_counter"] = (
    k_sweets_counter,
    {
        "pink": dict(a="#e8a8b8", x="#f1c232", y="#f2f0ea", z="#e8603a"),
        "glass": dict(a="#c9ccd0", x="#d9b25a", y="#8a5a34", z="#f2f0ea"),
        "wood": dict(a="#8a5a34", x="#f1c232", y="#e8475a", z="#2f7a45"),
    },
    {"x": "gloss", "y": "satin", "z": "gloss"},
)


def k_kadhai():
    P = [T(0.33, 0.02, (0, 0, 0.5), "ms", seg=28, mseg=6), T(0.38, 0.014, (0, 0, 0.16), "ms", seg=28, mseg=6)]
    for j in range(4):
        a = PI / 4 + j * PI / 2
        c, s_ = math.cos(a), math.sin(a)
        P += [
            Rd((0.33 * c, 0.33 * s_, 0.5), (0.44 * c, 0.44 * s_, 0.02), 0.018, "ms"),
            B((0.07, 0.07, 0.02), (0.44 * c, 0.44 * s_, 0.01), "ms", b=0.004, rot=(0, 0, a)),
        ]
    P += [C(0.11, 0.06, (0, 0, 0.36), "k", seg=16, b=0.01), C(0.09, 0.01, (0, 0, 0.395), "fi", seg=16)]
    for j in range(12):
        a = 2 * PI * j / 12
        P.append(L([(0.012, 0), (0.008, 0.03), (0, 0.06)], (0.085 * math.cos(a), 0.085 * math.sin(a), 0.39), "fi", seg=6))
    P.append(Tu([(0.1, 0.05, 0.36), (0.3, 0.2, 0.25), (0.42, 0.35, 0.05), (0.48, 0.45, 0.01)], 0.012, "k", mseg=5))
    prof = [(0, 0.44), (0.12, 0.445), (0.28, 0.5), (0.4, 0.62), (0.45, 0.72), (0.47, 0.765), (0.45, 0.772), (0.43, 0.745), (0, 0.745)]
    P += [L(prof, (0, 0, 0), "a", seg=36), C(0.43, 0.006, (0, 0, 0.747), "c", seg=32)]
    for sx in (-1, 1):
        P.append(T(0.035, 0.013, (sx * 0.495, 0, 0.765), "a", seg=14, mseg=6))
    rnd = random.Random(8)
    for j in range(6):
        cx, cy_ = rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25)
        pts = [
            (cx + (0.01 + 0.022 * t / 2.5) * math.cos(t * 2 * PI), cy_ + (0.01 + 0.022 * t / 2.5) * math.sin(t * 2 * PI), 0.752)
            for t in [q / 8 for q in range(21)]
        ]
        P.append(Tu(pts, 0.01, "x", n=1, mseg=5))
    for j in range(3):
        P.append(Ico(0.045, (-0.2 + j * 0.15, 0.25, 0.755), "x2", sc=(1.2, 1, 0.5), sub=1, rot=(0, 0, j)))
    P += [
        Rd((0.1, -0.05, 0.75), (0.42, -0.32, 0.98), 0.009, "m"),
        C(0.07, 0.008, (0.08, -0.04, 0.752), "m", seg=16),
        Ring((0.08, -0.04, 0.757), "z", 0.04, 8, 0.008, "k"),
    ]
    return P


S["kadhai"] = (
    k_kadhai,
    {
        "iron": dict(a=("#2a2c2f", 0.4, 0.7), c=("#e8b03a", 0.15, 0.0, "#ffaa33", 0.8), x="#f29a1a"),
        "brass": dict(a=("#c9a44a", 0.3, 0.9), c=("#d9a65a", 0.15, 0.0, "#ffaa33", 0.8), x="#f29a1a"),
    },
    {"x": "gloss", "x2": "satin"},
)


def k_file_stack():
    P = []
    rnd = random.Random(6)
    z = 0.0
    for j in range(11):
        t = 0.068 + rnd.uniform(-0.008, 0.01)
        r = ("a", "b", "c")[j % 3]
        dx, dy, rz = rnd.uniform(-0.02, 0.02), rnd.uniform(-0.015, 0.015), rnd.uniform(-0.07, 0.07)
        g = [B((0.5, 0.33, t), (0, 0, t / 2), r, b=0.006, s=1), B((0.48, 0.31, t * 0.6), (0.012, -0.012, t / 2), "pp", b=0.002)]
        if j % 2 == 0:
            g.append(B((0.1, 0.004, t * 0.45), (-0.12, -0.166, t / 2), "wh", b=0.001))
        P.append(G(g, loc=(dx, dy, z), rot=(0, 0, rz)))
        z += t
    for zz0, zz1 in ((0.0, 0.42), (0.42, z)):
        for x in (-0.12, 0.12):
            P += [B((0.025, 0.006, zz1 - zz0), (x, -0.172, (zz0 + zz1) / 2), "rd", b=0.001), B((0.025, 0.344, 0.006), (x, 0, zz1 + 0.002), "rd", b=0.001)]
    P += [
        T(0.03, 0.007, (-0.02, -0.06, z + 0.01), "rd", rot=(0, 0.3, 0.6), seg=12, mseg=4),
        T(0.03, 0.007, (0.04, -0.06, z + 0.01), "rd", rot=(0, -0.3, -0.6), seg=12, mseg=4),
        B((0.21, 0.29, 0.004), (0.05, 0.0, z + 0.004), "pp", b=0.001, rot=(0, 0, 0.25)),
        B((0.08, 0.04, 0.03), (0.15, 0.1, z + 0.02), "w", b=0.008),
        C(0.02, 0.06, (0.15, 0.1, z + 0.065), "w", seg=10),
        B((0.05, 0.03, 0.02), (-0.18, -0.16, z - 0.008), "ms", b=0.004),  # steel binder clip on the top file
        Rd((-0.195, -0.175, z + 0.002), (-0.195, -0.19, z + 0.03), 0.0018, "m", seg=4),
        Rd((-0.165, -0.175, z + 0.002), (-0.165, -0.19, z + 0.03), 0.0018, "m", seg=4),
    ]
    return P


S["file_stack"] = (
    k_file_stack,
    {
        "office": dict(a="#c9a46a", b="#e8e0d0", c="#d8c080"),
        "red": dict(a="#c8302a", b="#e8e0d0", c="#a5302a"),
        "blue": dict(a="#2c5ea8", b="#e8e0d0", c="#3c6eb8"),
    },
    {"a": "paper", "b": "paper", "c": "paper"},
)


def k_blackboard():
    P = [
        B((2.6, 0.04, 1.35), (0, 0, 0.75), "a", b=0.006),
        B((2.72, 0.07, 0.07), (0, 0.0, 1.43), "b", b=0.015, s=2),
        B((2.72, 0.07, 0.07), (0, 0.0, 0.07), "b", b=0.015, s=2),
        B((0.07, 0.07, 1.36), (-1.325, 0, 0.75), "b", b=0.015, s=2),
        B((0.07, 0.07, 1.36), (1.325, 0, 0.75), "b", b=0.015, s=2),
        B((2.6, 0.14, 0.025), (0, -0.07, 0.1), "b", b=0.008),
        B((2.6, 0.012, 0.03), (0, -0.135, 0.115), "b", b=0.004),
    ]
    P += [C(0.008, 0.07, (-0.6 + j * 0.1, -0.06, 0.12), "wh", ax="x", seg=6) for j in range(3)]
    P += [
        B((0.14, 0.05, 0.035), (0.8, -0.06, 0.13), "w", b=0.01),
        B((0.14, 0.05, 0.012), (0.8, -0.06, 0.11), "k", b=0.003),
        Tx("a² + b² = c²", (-0.25, -0.024, 0.95), 0.2, "wh", depth=0.004),
        Tx("Au + HNO3", (-0.5, -0.024, 0.55), 0.16, "wh", depth=0.004),
    ]
    for sx in (-1, 1):  # steel corner brackets with screws
        for sz in (-1, 1):
            P.append(
                G(
                    [
                        B((0.16, 0.01, 0.04), (sx * -0.06, 0, 0), "ms", b=0.003),
                        B((0.04, 0.01, 0.16), (0, 0, sz * -0.06), "ms", b=0.003),
                        Dots((sx * -0.1, -0.006, 0), (sx * -0.1, -0.006, 0), 1, 0.008, "m"),
                        Dots((0, -0.006, sz * -0.1), (0, -0.006, sz * -0.1), 1, 0.008, "m"),
                        Dots((0, -0.006, 0), (0, -0.006, 0), 1, 0.008, "m"),
                    ],
                    loc=(sx * 1.325, -0.04, 0.75 + sz * 0.68),
                )
            )
    P += [
        T(0.17, 0.008, (0.75, -0.022, 0.85), "wh", ax="-y", seg=28, mseg=4),  # chalk diagram: circle + triangle + radius
        Rd((0.75, -0.022, 0.85), (0.92, -0.022, 0.85), 0.006, "wh", seg=4),
        Sp(0.012, (0.75, -0.022, 0.85), "wh", sc=(1, 0.4, 1), seg=6),
    ]
    tri = [(0.55, 0.42), (0.98, 0.42), (0.55, 0.62)]
    for (x0, z0), (x1, z1) in zip(tri, tri[1:] + tri[:1]):
        P.append(Rd((x0, -0.022, z0), (x1, -0.022, z1), 0.006, "wh", seg=4))
    P += [
        Tx("12-IV", (1.05, -0.024, 1.25), 0.09, "wh", depth=0.003),
        B((0.5, 0.003, 0.14), (-0.85, -0.021, 0.3), "a3", b=0, rot=(0, 0.1, 0)),
        B((0.3, 0.003, 0.08), (-0.8, -0.0215, 0.36), "a3", b=0, rot=(0, -0.2, 0)),
        B((0.6, 0.03, 0.008), (0.25, -0.09, 0.128), "wl", b=0.002),
    ]
    P += Arr([B((0.002, 0.031, 0.009), (0, 0, 0), "k", b=0)], 12, (0.05, 0, 0), start=(-0.025, -0.09, 0.129))
    return P


S["blackboard"] = (
    k_blackboard,
    {"green": dict(a=("#2f5a3a", 0.85), b="#8a5a34"), "black": dict(a=("#1d1f22", 0.85), b="#6a4428"), "blue": dict(a=("#1d3a5a", 0.85), b="#9a9da2")},
    {"b": "wood"},
)


def k_school_bench():
    P = [
        B((1.35, 0.4, 0.035), (0, -0.15, 0.74), "a", b=0.01, s=2, rot=(-0.12, 0, 0)),
        B((1.35, 0.1, 0.04), (0, -0.37, 0.765), "a", b=0.01, s=2),
        B((1.1, 0.012, 0.008), (0, -0.38, 0.787), "a2", b=0),
        C(0.02, 0.012, (0.55, -0.37, 0.785), "k", seg=10),
        B((1.3, 0.34, 0.02), (0, -0.15, 0.58), "a", b=0.006),
        B((1.35, 0.025, 0.24), (0, -0.4, 0.62), "a", b=0.008, s=2),
        B((1.35, 0.3, 0.04), (0, 0.26, 0.44), "a", b=0.01, s=2),
    ]
    P += [B((1.3, 0.12, 0.03), (0, 0.4, 0.62), "a", b=0.008, s=2, rot=(0.2, 0, 0))]
    for sx in (-1, 1):
        x = sx * 0.64
        P += [
            Rd((x, -0.36, 0.0), (x, -0.36, 0.72), 0.02, "b", sq=True),
            Rd((x, 0.02, 0.0), (x, 0.02, 0.7), 0.02, "b", sq=True),
            Rd((x, 0.38, 0.0), (x, 0.38, 0.62), 0.02, "b", sq=True),
            Rd((x, -0.36, 0.06), (x, 0.38, 0.06), 0.018, "b", sq=True),
            Rd((x, 0.02, 0.42), (x, 0.4, 0.42), 0.018, "b", sq=True),
            Rd((x, -0.38, 0.69), (x, 0.04, 0.69), 0.018, "b", sq=True),
            B((0.06, 0.08, 0.02), (x, -0.36, 0.01), "b", b=0.005),
            B((0.06, 0.08, 0.02), (x, 0.38, 0.01), "b", b=0.005),
        ]
    for sx in (-1, 1):
        x = sx * 0.66
        for y, z in ((-0.36, 0.69), (0.02, 0.69), (0.02, 0.42), (0.38, 0.42), (-0.36, 0.06), (0.38, 0.06)):
            P.append(On("+x" if sx > 0 else "-x", (x, y, z), hexbolt(0, 0, 0, 0.011, "m")))
    P += [B((0.3, 0.02, 0.006), (-0.35, -0.335, 0.787), "a2", b=0.002)]  # pen groove
    bag = [
        Tu([(-0.06, -0.05, -0.03), (0, -0.06, 0.03), (0.06, -0.05, -0.03)], 0.008, "bl2", n=3, mseg=5),
        B((0.24, 0.09, 0.3), (0, -0.09, -0.2), "bl", b=0.04, s=3),
        B((0.24, 0.02, 0.15), (0, -0.14, -0.1), "bl2", b=0.015, s=2),
        B((0.14, 0.03, 0.1), (0, -0.14, -0.28), "bl2", b=0.02, s=2),
        B((0.03, 0.006, 0.035), (0, -0.153, -0.17), "m", b=0.003),
        Rd((-0.11, -0.13, -0.33), (0.11, -0.13, -0.33), 0.004, "yl", seg=5),
    ]
    P.append(G(bag, loc=(0.42, 0.34, 0.66), rot=(0.25, 0, 0.1)))  # school bag leaning on the seat back
    P += [
        G(
            [B((0.22, 0.29, 0.03), (0, 0, 0), "rd", b=0.006), B((0.21, 0.28, 0.024), (0.006, 0, 0), "pp", b=0.002)],
            loc=(-0.25, -0.15, 0.775),
            rot=(-0.12, 0, 0.15),
        ),
        G(
            [
                B((0.22, 0.07, 0.04), (0, 0, 0), "bl", b=0.01, s=2),
                B((0.222, 0.072, 0.008), (0, 0, 0.012), "bl2", b=0.002),
                Rd((-0.12, 0.05, -0.005), (0.08, 0.06, -0.005), 0.005, "yl", seg=6),
            ],
            loc=(0.3, -0.2, 0.78),
            rot=(-0.12, 0, -0.1),
        ),
    ]
    return P


S["school_bench"] = (
    k_school_bench,
    {"wood": dict(a="#a87a48", b="#3a3e44"), "green": dict(a="#3f6b4a", b="#26292d"), "blue": dict(a="#3c5f8a", b="#26292d")},
    {"a": "wood", "b": "satin"},
)


def k_hospital_bed():
    P = []
    for sx in (-1, 1):
        P += [B((0.05, 1.92, 0.08), (sx * 0.45, 0, 0.5), "a", b=0.012, s=2)]
        for sy in (-1, 1):
            P += [
                C(0.022, 0.42, (sx * 0.43, sy * 0.88, 0.29), "m", seg=10),
                C(0.03, 0.03, (sx * 0.43, sy * 0.88, 0.075), "m", seg=10),
                Part(
                    "wheel",
                    [C(0.05, 0.03, (sx * 0.43, sy * 0.88, 0.05), "k", ax="x", seg=14)],
                    pivot=(sx * 0.43, sy * 0.88, 0.05),
                    axis=(1, 0, 0),
                    kind="spin",
                    radius=0.05,
                ),
                B((0.05, 0.05, 0.02), (sx * 0.43, sy * 0.88, 0.1), "m", b=0.004),
            ]
        P += [
            Rd((sx * 0.48, -0.3, 0.6), (sx * 0.48, -0.3, 0.9), 0.012, "m"),
            Rd((sx * 0.48, 0.55, 0.6), (sx * 0.48, 0.55, 0.9), 0.012, "m"),
            Rd((sx * 0.48, -0.35, 0.8), (sx * 0.48, 0.6, 0.8), 0.012, "m"),
            Rd((sx * 0.48, -0.35, 0.9), (sx * 0.48, 0.6, 0.9), 0.012, "m"),
            Rd((sx * 0.48, 0.12, 0.6), (sx * 0.48, 0.12, 0.9), 0.012, "m"),
        ]
    for sy in (-0.6, 0.0, 0.6):
        P.append(B((0.9, 0.05, 0.05), (0, sy, 0.5), "a", b=0.01))
    P += [
        B((0.86, 1.86, 0.14), (0, 0, 0.61), "wh", b=0.06, s=3),
        B((0.9, 1.1, 0.05), (0, -0.33, 0.69), "b", b=0.025, s=2),
        B((0.9, 0.14, 0.06), (0, 0.27, 0.7), "wh", b=0.025, s=2),
        B((0.6, 0.32, 0.12), (0, 0.7, 0.73), "wh", b=0.055, s=3, rot=(0.15, 0, 0)),
    ]
    for sx in (-1, 1):
        P.append(B((0.02, 1.1, 0.16), (sx * 0.455, -0.33, 0.62), "b", b=0.008))
    P += [
        B((0.9, 0.04, 0.42), (0, 0.97, 0.86), "b", b=0.02, s=2),
        T(0.45, 0.02, (0, 0.97, 1.0), "m", ax="-y", arc=(0, PI), seg=24, mseg=6, sc=(1, 0.35, 1)),
        B((0.9, 0.04, 0.3), (0, -0.97, 0.72), "b", b=0.02, s=2),
        Rd((-0.45, -0.97, 0.55), (-0.45, -0.97, 0.9), 0.018, "m"),
        Rd((0.45, -0.97, 0.55), (0.45, -0.97, 0.9), 0.018, "m"),
        Rd((-0.45, -0.97, 0.9), (0.45, -0.97, 0.9), 0.018, "m"),
        Rd((-0.45, 0.97, 0.55), (-0.45, 0.97, 1.0), 0.018, "m"),
        Rd((0.45, 0.97, 0.55), (0.45, 0.97, 1.0), 0.018, "m"),
        G(
            [
                B((0.2, 0.01, 0.27), (0, 0, 0), "w", b=0.003),
                B((0.18, 0.004, 0.22), (0, -0.007, -0.01), "pp", b=0.001),
                B((0.08, 0.01, 0.025), (0, -0.008, 0.125), "m", b=0.003),
            ],
            loc=(0.2, -1.0, 0.72),
        ),
        Rd((0.0, -0.99, 0.5), (0.0, -1.06, 0.5), 0.012, "m"),
        Rd((0.0, -1.06, 0.5), (0.07, -1.06, 0.46), 0.01, "m"),
        C(0.012, 0.04, (0.07, -1.06, 0.44), "k", seg=8),
    ]
    dx, dy = -0.55, 0.82
    for j in range(5):
        a = 2 * PI * j / 5
        P += [
            Rd((dx, dy, 0.06), (dx + 0.17 * math.cos(a), dy + 0.17 * math.sin(a), 0.04), 0.012, "m"),
            Sp(0.022, (dx + 0.17 * math.cos(a), dy + 0.17 * math.sin(a), 0.022), "k", seg=8),
        ]
    P += [
        C(0.014, 1.74, (dx, dy, 0.93), "m", seg=10),
        T(0.03, 0.005, (dx + 0.05, dy, 1.78), "m", ax="-y", arc=(PI, 2 * PI), seg=10, mseg=4),
        T(0.03, 0.005, (dx - 0.05, dy, 1.78), "m", ax="-y", arc=(PI, 2 * PI), seg=10, mseg=4),
        Rd((dx - 0.06, dy, 1.8), (dx + 0.06, dy, 1.8), 0.006, "m"),
        B((0.1, 0.03, 0.16), (dx + 0.06, dy, 1.65), "gc", b=0.014, s=2),
        B((0.06, 0.032, 0.06), (dx + 0.06, dy, 1.62), "ly", b=0.006),
        Tu([(dx + 0.06, dy, 1.57), (dx + 0.1, dy - 0.05, 1.3), (-0.2, 0.6, 0.85), (-0.1, 0.4, 0.72)], 0.004, "gc", mseg=4),
    ]
    return P


S["hospital_bed"] = (
    k_hospital_bed,
    {"white": dict(a="#c9ccd0", b="#7fb0d8"), "green": dict(a="#c9ccd0", b="#7fbf9a"), "blue": dict(a="#c9ccd0", b="#2c5ea8")},
    {"a": "satin", "b": "fabric"},
)


def k_fridge():
    P = [HB((0.74, 0.62, 1.72), (0, 0.04, 0.9), "a", b=0.09, s=3, t=0.04, ri="wh")]  # white-lined cabinet
    P += [B((0.68, 0.56, 0.06), (0, 0.05, 0.03), "d", b=0.01)]
    # inside: freezer floor at the belt, glass shelves, milk, jars, a box of eggs, fruit, ice trays, the light
    P += [B((0.66, 0.56, 0.03), (0, 0.06, 1.285), "wh", b=0.006)] + [B((0.64, 0.5, 0.008), (0, 0.07, z), "gc", b=0.002) for z in (0.45, 0.78, 1.05)]
    P += [C(0.045, 0.2, (-0.2, 0.12, 0.555), "wh", seg=14, b=0.01), C(0.03, 0.03, (-0.2, 0.12, 0.67), "bl", seg=12)]
    P += [C(0.05, 0.1, (x, 0.1, 0.835), c, seg=14, b=0.008) for x, c in ((0.0, "rd"), (0.14, "yl"))]
    P += [B((0.22, 0.12, 0.06), (0.15, 0.05, 1.085), "wh", b=0.012)] + [Sp(0.022, (0.07 + k * 0.05, 0.05, 1.12), "pp", sc=(1, 1, 1.3), seg=8) for k in range(4)]
    P += [Sp(0.04, (-0.18 + k * 0.08, 0.15, 0.08 + 0.038), "rd" if k % 2 else "gr", seg=10) for k in range(4)]
    P += [B((0.26, 0.12, 0.035), (-0.1 + k * 0.05, 0.1, 1.32 + k * 0.036), "gc", b=0.008) for k in range(2)]
    P.append(Sp(0.022, (0.0, 0.25, 1.22), "l", seg=10))
    P += [C(0.03, 0.04, (sx * 0.3, sy * 0.24, 0.02), "k", seg=10) for sx in (-1, 1) for sy in (-1, 1)]
    P.append(On("-y", (0, -0.27, 0.09), louvre(0.56, 0.09, 4, "ch", rf="d2")))  # kick-plate grille
    # doors: rubber gasket outline behind each, rounded slab, raised inner panel line, chrome belt between them
    DR = {}
    for nm, zc, h in (("top", 1.5, 0.42), ("main", 0.71, 1.14)):
        DR[nm] = [
            B((0.712, 0.008, 0.02), (0, -0.273, zc + h / 2 - 0.004), "k", b=0.003),  # rubber gasket frame
            B((0.712, 0.008, 0.02), (0, -0.273, zc - h / 2 + 0.004), "k", b=0.003),
            B((0.02, 0.008, h + 0.012), (-0.346, -0.273, zc), "k", b=0.003),
            B((0.02, 0.008, h + 0.012), (0.346, -0.273, zc), "k", b=0.003),
            B((0.64, 0.006, h - 0.06), (0, -0.268, zc), "wh", b=0.004),  # white inner liner of the door
            B((0.7, 0.04, h), (0, -0.29, zc), "a", b=0.045, s=3),
            B((0.6, 0.006, h - 0.1), (0, -0.311, zc), "a3", b=0.02, s=2),
        ]
    DR["main"] += [B((0.48, 0.05, 0.07), (0, -0.244, z), "gc", b=0.006) for z in (0.55, 0.95)]  # door bins + bottles
    DR["main"] += [C(0.022, 0.2, (x, -0.244, 1.07), "gr", seg=10, b=0.006) for x in (-0.15, -0.09)]
    P += [B((0.74, 0.012, 0.03), (0, -0.276, 1.285), "ch", b=0.006, s=2)]
    for sx in (-1, 1):  # the belt runs round the sides
        P.append(B((0.012, 0.6, 0.03), (sx * 0.372, 0.04, 1.285), "ch", b=0.005, s=2))
        P.append(On("+x" if sx > 0 else "-x", (sx * 0.37, 0.04, 0.68), outline(0.42, 1.0, "a2", w=0.016, t=0.006)))  # pressed side panel
    for nm, z0, z1 in (("top", 1.38, 1.62), ("main", 0.86, 1.2)):  # chrome pull handles with back plates
        DR[nm] += [
            B((0.05, 0.008, z1 - z0 + 0.06), (0.29, -0.314, (z0 + z1) / 2), "ch", b=0.004, s=2),
            Rd((0.29, -0.35, z0), (0.29, -0.35, z1), 0.016, "ch", seg=10),
            Rd((0.29, -0.31, z0 + 0.02), (0.29, -0.35, z0 + 0.02), 0.012, "ch"),
            Rd((0.29, -0.31, z1 - 0.02), (0.29, -0.35, z1 - 0.02), 0.012, "ch"),
            Sp(0.02, (0.29, -0.35, z0), "ch", seg=8),
            Sp(0.02, (0.29, -0.35, z1), "ch", seg=8),
        ]
    for zz, hh in ((0.115, 0.025), (1.285, 0.008), (1.725, 0.025)):  # hinge covers + pins in the gaps between the doors
        P += [B((0.05, 0.05, hh), (-0.33, -0.3, zz), "ch", b=min(0.01, hh * 0.4), s=2), C(0.01, hh, (-0.35, -0.322, zz), "ch", seg=8)]
    DR["top"].append(On("-y", (-0.1, -0.314, 1.6), badge(0.22, 0.06, "ch", rb="d")))  # maker's script badge
    DR["main"].append(On("-y", (0.1, -0.314, 1.13), badge(0.16, 0.035, "ch")))
    DR["main"] += [
        G(
            [
                B((0.1, 0.004, 0.13), (0, 0, 0), "pp", b=0.001),
                B((0.06, 0.005, 0.004), (0, -0.002, 0.03), "ink", b=0),
                B((0.07, 0.005, 0.004), (0, -0.002, 0.0), "ink", b=0),
                C(0.012, 0.012, (0, -0.004, 0.06), "rd", ax="-y", seg=10),
            ],
            loc=(-0.08, -0.316, 0.98),
            rot=(0, 0.12, 0),
        )
    ]
    for x, z, r, sh in ((0.1, 0.85, "yl", "c"), (-0.2, 0.7, "bl", "b"), (0.05, 0.55, "rd", "s"), (-0.15, 1.05, "gr", "c")):  # fridge magnets
        if sh == "c":
            DR["main"].append(C(0.022, 0.012, (x, -0.316, z), r, ax="-y", seg=12, b=0.004))
        elif sh == "b":
            DR["main"].append(B((0.05, 0.012, 0.035), (x, -0.317, z), r, b=0.006, s=2))
        else:
            DR["main"].append(
                Poly(
                    [
                        (0.0, 0.03),
                        (0.009, 0.01),
                        (0.03, 0.01),
                        (0.013, -0.004),
                        (0.02, -0.026),
                        (0, -0.012),
                        (-0.02, -0.026),
                        (-0.013, -0.004),
                        (-0.03, 0.01),
                        (-0.009, 0.01),
                    ],
                    0.01,
                    (x, -0.317, z),
                    r,
                    b=0.002,
                )
            )
    for nm, zc in (("top", 1.5), ("main", 0.71)):  # both doors hinge on the left (0 shut .. 1 open 110 deg)
        P.append(Part(f"door_{nm}", DR[nm], pivot=(-0.35, -0.31, zc), axis=(0, 0, -1), hi=110, group="door"))
    P += [B((0.6, 0.03, 0.018), (0, -0.27, 1.745), "ch", b=0.006, s=2)]  # top front chrome cap
    for k in range(7):  # condenser coil on the back
        P.append(Rd((-0.28, 0.36, 0.3 + k * 0.18), (0.28, 0.36, 0.3 + k * 0.18), 0.008, "ms", seg=6))
    for x in (-0.28, 0.0, 0.28):
        P.append(Rd((x, 0.37, 0.25), (x, 0.37, 1.45), 0.006, "ms", seg=6))
    return P


S["fridge"] = (
    k_fridge,
    {"retro_mint": dict(a="#93cdb9"), "white": dict(a="#eeeeec"), "red": dict(a="#c8302a"), "steel": dict(a=("#b9bcc0", 0.3, 0.8))},
    {"a": "gloss"},
)


def k_kitchen_counter():
    P = shell(2.4, 0.6, 0.82, (0, 0.03, 0.47), "a", t=0.02, ri="k", b=0.008) + [B((2.36, 0.56, 0.06), (0, 0.06, 0.03), "d", b=0.008)]
    P += [B((0.02, 0.56, 0.78), (x, 0.05, 0.47), "a", b=0.003) for x in (-0.6, 0.0, 0.6)]  # bay dividers
    P += [B((2.36, 0.56, 0.02), (0, 0.05, 0.69), "a", b=0.003), B((2.36, 0.5, 0.015), (0, 0.08, 0.37), "a", b=0.003)]  # drawer rail, shelf
    for k in range(4):  # a pot and a stack of plates on the shelf, a tin on the floor, per bay
        x = -0.9 + k * 0.6
        P += [C(0.09, 0.12, (x - 0.1, 0.1, 0.4375), "m", seg=16, b=0.01), C(0.1, 0.05, (x + 0.12, 0.12, 0.4025), "wh", seg=16, b=0.006)]
        P.append(C(0.07, 0.14, (x, 0.12, 0.15), "rd" if k % 2 else "yl", seg=14, b=0.008))
    for k in range(4):
        x = -0.9 + k * 0.6
        P += drawer(x, -0.27, 0.77, 0.58, 0.14, "c", "m", hw=0.14, recess=False)
        P += door(x, -0.27, 0.36, 0.58, 0.62, "c", hr="m", side=1 if k % 2 else -1, panel=True, rp="c3", hinges="m", hand="knob", recess=False)
    P += [B((2.46, 0.66, 0.05), (0, 0.0, 0.905), "b", b=0.012, s=2)]
    sx0 = 0.5
    P += [
        B((0.62, 0.44, 0.02), (sx0, -0.02, 0.935), "m", b=0.008),
        B((0.52, 0.34, 0.006), (sx0, -0.02, 0.946), "ms", b=0.002),
        C(0.025, 0.004, (sx0, -0.02, 0.95), "k", seg=10),
        L([(0, 0), (0.035, 0), (0.035, 0.02), (0.02, 0.05), (0, 0.05)], (sx0, 0.2, 0.93), "ch", seg=12),
        Tu([(sx0, 0.2, 0.96), (sx0, 0.2, 1.18), (sx0, 0.1, 1.22), (sx0, 0.03, 1.12)], 0.014, "ch", mseg=8),
    ]
    for sx in (-1, 1):
        P += [C(0.018, 0.04, (sx0 + sx * 0.09, 0.2, 0.95), "ch", seg=8), B((0.05, 0.012, 0.012), (sx0 + sx * 0.09, 0.2, 0.975), "ch", b=0.003)]
    for i in range(16):
        for j in range(3):
            P.append(B((0.145, 0.012, 0.145), (-1.125 + i * 0.15, 0.315, 1.005 + j * 0.15), "wh" if (i + j) % 2 else "c3", b=0.006))
    P += [B((2.4, 0.35, 0.68), (0, 0.16, 1.84), "a", b=0.012, s=2), B((2.46, 0.38, 0.04), (0, 0.15, 2.18), "a2", b=0.01, s=2)]
    for k in range(4):
        P += door(-0.9 + k * 0.6, -0.015, 1.84, 0.58, 0.64, "c", hr="m", side=1 if k % 2 else -1, panel=True, rp="c3", hinges=None, hand="knob")
    for j in range(5):
        P.append(C(0.1, 0.012, (-0.75 + j * 0.035, 0.05, 1.03), "wh", ax="x", seg=18))
    P += [
        B((0.22, 0.24, 0.02), (-0.68, 0.05, 0.945), "m", b=0.004),
        B((0.38, 0.24, 0.02), (-0.2, -0.05, 0.94), "w", b=0.006),
        L([(0, 0), (0.06, 0), (0.07, 0.05), (0.06, 0.12), (0.03, 0.15), (0, 0.155)], (-0.2, 0.15, 0.93), "m", seg=16),
        Tu([(-0.14, 0.15, 1.02), (-0.09, 0.15, 1.08)], 0.01, "m", mseg=5),
    ]
    for j in range(3):
        P += bottle(0.95 + j * 0.1, 0.1, 0.93, 0.16, 0.04, "gc", rl="c", rc="m", kind="jar")
    for sx in (-1, 1):
        f = "+x" if sx > 0 else "-x"
        P += [
            On(f, (sx * 1.2, 0.03, 0.47), fpanel(0.56, 0.76, "c", rp="c3", rail=0.07, t=0.012)),
            On(f, (sx * 1.2, 0.16, 1.84), fpanel(0.32, 0.62, "c", rp="c3", rail=0.06, t=0.012)),
        ]
    P += [B((2.36, 0.012, 0.02), (0, -0.276, 0.075), "m", b=0.004)]  # steel kick strip
    return P


S["kitchen_counter"] = (
    k_kitchen_counter,
    {
        "cream": dict(a="#ece4d0", b="#9a9da2", c="#e2d6b8"),
        "mint": dict(a="#a8d8c8", b="#e8e8e6", c="#98c8b8"),
        "wood": dict(a="#8a5a34", b="#2a2a2a", c="#7a4a2a"),
    },
    {"a": "wood", "c": "paint", "b": "gloss"},
)


def k_bookshelf():
    P = [B((0.04, 0.36, 1.92), (sx * 0.68, 0.01, 1.0), "a", b=0.01, s=2) for sx in (-1, 1)]
    P += [
        B((1.36, 0.02, 1.88), (0, 0.18, 1.0), "a2", b=0),
        B((1.46, 0.4, 0.06), (0, 0.0, 1.97), "a", b=0.015, s=2),
        B((1.42, 0.38, 0.03), (0, 0.0, 1.925), "a2", b=0.008),
        B((1.4, 0.36, 0.1), (0, 0.01, 0.05), "a2", b=0.012, s=2),
    ]
    for sx in (-1, 1):
        P.append(On("+x" if sx > 0 else "-x", (sx * 0.7, 0.01, 1.0), fpanel(0.36, 1.8, "a", rp="a3", rail=0.065, t=0.012)))
    P += Arr([B((0.05, 0.025, 0.03), (0, 0, 0), "a2", b=0.006)], 14, (0.1, 0, 0), start=(-0.65, -0.19, 1.9))  # dentils under the crown
    P += [B((1.42, 0.02, 0.025), (0, -0.175, 0.105), "a3", b=0.006, s=2)]
    zs = (0.1, 0.47, 0.84, 1.21, 1.58)
    for z in zs:
        P.append(B((1.32, 0.34, 0.03), (0, 0.01, z + 0.015), "a", b=0.006))
        P.append(B((1.32, 0.014, 0.036), (0, -0.162, z + 0.015), "a2", b=0.005, s=2))  # shelf nosing
    rnd = random.Random(21)
    roles = ("x", "y", "z", "c")
    for si, z in enumerate(zs[:4] + (1.58,)):
        x = -0.63
        while x < 0.55:
            t = rnd.uniform(0.035, 0.07)
            h = rnd.uniform(0.22, 0.31)
            r = roles[rnd.randrange(4)]
            lean = 0.0
            if x > 0.4 and rnd.random() < 0.6:
                lean = -0.18
            g = [
                B((t, 0.25, h), (0, 0, h / 2), r, b=0.005, s=1),
                B((t + 0.002, 0.004, 0.012), (0, -0.126, h * 0.8), "gd", b=0),
                B((t + 0.002, 0.004, 0.012), (0, -0.126, h * 0.2), "gd", b=0),
            ]
            if rnd.random() < 0.4:
                g.append(B((t * 0.7, 0.005, h * 0.22), (0, -0.126, h * 0.5), "wh", b=0.001))
            P.append(G(g, loc=(x + t / 2, -0.03, z + 0.03), rot=(0, lean, 0)))
            x += t + 0.004 + (0.05 if lean else 0)
            if lean:
                break
        P += [B((0.012, 0.12, 0.14), (0.6, -0.03, z + 0.1), "gd", b=0.003), B((0.08, 0.12, 0.012), (0.56, -0.03, z + 0.036), "gd", b=0.003)]
    return P


S["bookshelf"] = (
    k_bookshelf,
    {
        "wood": dict(a="#6a4428", x="#8e2a24", y="#2c5ea8", z="#2f7a45", c="#d9b25a"),
        "white": dict(a="#e8e4dc", x="#c8302a", y="#3c6eb8", z="#f1c232", c="#8a5a34"),
    },
    {"a": "wood", "a2": "wood", "x": "satin", "y": "satin", "z": "satin", "c": "satin"},
)


def k_bar_counter():
    P = [B((2.8, 0.5, 0.86), (0, 0.08, 0.45), "a", b=0.02, s=2), B((2.82, 0.52, 0.04), (0, 0.08, 0.02), "k", b=0.008)]
    for j in range(14):
        P.append(B((0.16, 0.02, 0.7), (-1.3 + j * 0.2, -0.18, 0.47), "a2" if j % 2 else "a", b=0.006, s=1))
    P += [
        B((2.8, 0.025, 0.06), (0, -0.19, 0.07), "ch", b=0.006),
        B((2.86, 0.64, 0.05), (0, 0.03, 0.905), "b", b=0.012, s=2),
        B((2.86, 0.02, 0.05), (0, -0.29, 0.905), "ch", b=0.006),
        Rd((-1.35, -0.25, 0.22), (1.35, -0.25, 0.22), 0.018, "ch"),
    ]
    for x in (-1.2, -0.4, 0.4, 1.2):
        P.append(Rd((x, -0.18, 0.22), (x, -0.25, 0.22), 0.012, "ch"))
    for x in (-0.95, 0.0, 0.95):
        P += [
            C(0.16, 0.025, (x, -0.33, 0.0125), "ch", seg=20, b=0.006),
            C(0.025, 0.6, (x, -0.33, 0.32), "ch", seg=10),
            T(0.12, 0.01, (x, -0.33, 0.3), "ch", seg=18, mseg=5),
            L([(0, 0), (0.17, 0), (0.18, 0.03), (0.17, 0.07), (0.12, 0.09), (0, 0.095)], (x, -0.33, 0.62), "x", seg=20),
            T(0.172, 0.012, (x, -0.33, 0.635), "ch", seg=20, mseg=5),
        ]
    px = -0.8
    P += [
        L([(0.03, 0), (0.08, 0), (0.08, 0.01), (0.02, 0.02), (0.02, 0.08), (0.15, 0.09), (0.15, 0.1), (0, 0.1)], (px, 0.1, 0.93), "ch", seg=20),
        L([(0, 0), (0.12, 0), (0.13, 0.03), (0.11, 0.05), (0, 0.05)], (px, 0.1, 1.03), "yl", seg=18),
        L(dome_prof(0.14, 0.13, 6), (px, 0.1, 1.03), "gc", seg=20),
        Sp(0.015, (px, 0.1, 1.17), "ch", seg=8),
    ]
    for j in range(6):
        P += bottle(0.5 + j * 0.13, 0.2, 0.93, 0.2, 0.035, ("y", "x2", "y2")[j % 3], rl="pp", rc="m")
    for sx in (-1, 1):
        P.append(On("+x" if sx > 0 else "-x", (sx * 1.4, 0.08, 0.47), fpanel(0.48, 0.8, "a", rp="a2", rail=0.07, t=0.014)))
    P += [
        L([(0.03, 0), (0.035, 0.02), (0.02, 0.04), (0.02, 0.13), (0.03, 0.14), (0.03, 0.16), (0, 0.17)], (0.45, 0.2, 0.93), "ch", seg=12),
        Rd((0.45, 0.2, 1.07), (0.45, 0.12, 1.07), 0.012, "ch"),
        Rd((0.45, 0.12, 1.07), (0.45, 0.12, 1.03), 0.009, "ch"),
        L([(0.012, 0), (0.014, 0.045), (0.01, 0.06), (0, 0.065)], (0.45, 0.2, 1.1), "k", seg=10),
    ]
    P += [
        B((0.12, 0.08, 0.1), (0.0, 0.1, 0.98), "ch", b=0.012, s=2),
        B((0.1, 0.004, 0.08), (0.0, 0.058, 0.98), "wh", b=0.001),
        L([(0, 0), (0.025, 0), (0.025, 0.11), (0.012, 0.14), (0, 0.15)], (0.15, 0.05, 0.93), "rd", seg=10),
        L([(0, 0), (0.025, 0), (0.025, 0.11), (0.012, 0.14), (0, 0.15)], (0.21, 0.05, 0.93), "yl", seg=10),
    ]
    return P


S["bar_counter"] = (
    k_bar_counter,
    {"wood": dict(a="#5a3420", b="#3a2418", x="#c8302a", y="#2f7a45"), "neon": dict(a="#2a2a3a", b="#1d1d24", x="#e8475a", y="#2c9ab0")},
    {"a": "wood", "a2": "wood", "b": "gloss", "x": "gloss", "y": "glass", "x2": "glass", "y2": "glass"},
)


def k_diner_booth():
    P = []
    for sy in (-1, 1):
        P += [
            B((1.7, 0.5, 0.4), (0, sy * 0.7, 0.22), "a2", b=0.03, s=2),
            B((1.7, 0.52, 0.04), (0, sy * 0.7, 0.02), "k", b=0.008),
            B((1.68, 0.5, 0.12), (0, sy * 0.7, 0.47), "a", b=0.05, s=3),
            B((1.7, 0.18, 1.0), (0, sy * 0.95, 0.7), "a2", b=0.05, s=3),
            C(0.07, 1.7, (0, sy * 0.95, 1.2), "a", ax="x", seg=16, b=0.03),  # rolled vinyl top of the backrest
            B((1.7, 0.012, 0.016), (0, sy * 0.455, 0.42), "ch", b=0.005),
        ]
        for k in range(7):
            P.append(C(0.065, 0.62, (-0.72 + k * 0.24, sy * 0.85, 0.85), "a", seg=16, b=0.03))
        P += [
            On("-y" if sy < 0 else "+y", (0, sy * 1.04, 0.66), fpanel(1.6, 0.86, "a2", rp="a", rail=0.08, t=0.014)),
            B((1.7, 0.01, 0.03), (0, sy * 1.05, 0.08), "ch", b=0.004, s=2),
        ]
        for sx in (-1, 1):  # vinyl end panels, a thin chrome edge strip
            P += [
                B((0.03, 0.18, 0.98), (sx * 0.855, sy * 0.95, 0.7), "a2", b=0.012, s=2),
                B((0.03, 0.52, 0.42), (sx * 0.86, sy * 0.7, 0.24), "a2", b=0.012, s=2),
                B((0.014, 0.012, 0.96), (sx * 0.872, sy * 1.035, 0.68), "ms", b=0.004),
                B((0.014, 0.012, 0.36), (sx * 0.876, sy * 0.45, 0.22), "ms", b=0.004),
            ]
        P.append(B((1.68, 0.03, 0.03), (0, sy * 0.455, 0.53), "a2", b=0.012, s=2))  # seat piping
    P += [
        B((1.3, 0.75, 0.04), (0, 0, 0.76), "b", b=0.012, s=2),
        B((1.32, 0.77, 0.025), (0, 0, 0.735), "ch", b=0.006),
        C(0.05, 0.7, (0, 0, 0.38), "ch", seg=14),
        C(0.25, 0.03, (0, 0, 0.015), "ch", seg=24, b=0.008),
    ]
    P += [
        B((0.1, 0.07, 0.1), (0.0, 0.05, 0.83), "ch", b=0.012, s=2),
        B((0.08, 0.072, 0.05), (0.0, 0.05, 0.84), "wh", b=0.004),
        L([(0, 0), (0.025, 0), (0.025, 0.11), (0.012, 0.14), (0, 0.15)], (0.12, 0.08, 0.78), "rd", seg=10),
        L([(0, 0), (0.025, 0), (0.025, 0.11), (0.012, 0.14), (0, 0.15)], (0.18, 0.04, 0.78), "yl", seg=10),
        L([(0, 0), (0.04, 0), (0.045, 0.08), (0.04, 0.1), (0, 0.1)], (-0.14, 0.06, 0.78), "gc", seg=12),
        C(0.042, 0.03, (-0.14, 0.06, 0.895), "ch", seg=12),
    ]
    for sx, sy in ((-0.4, -0.2), (0.4, 0.2)):
        P += [
            C(0.12, 0.012, (sx, sy, 0.786), "wh", seg=20, b=0.003),
            L([(0, 0), (0.035, 0), (0.042, 0.08), (0, 0.075)], (sx + 0.17, sy, 0.78), "wh", seg=12),
            T(0.02, 0.006, (sx + 0.215, sy, 0.82), "wh", ax="-y", seg=10, mseg=4),
        ]
    return P


S["diner_booth"] = (
    k_diner_booth,
    {"red": dict(a="#c8302a", b="#e8e4dc"), "teal": dict(a="#2a8ea4", b="#f2f0ea"), "mustard": dict(a="#d9a632", b="#e8e4dc")},
    {"a": "satin", "a2": "satin", "a3": "satin", "b": "paint"},
)


def k_envelope():
    P = [
        B((0.26, 0.004, 0.17), (0, 0, 0.085), "a", b=0.001),
        Poly([(-0.13, 0.0), (-0.13, 0.17), (-0.02, 0.085)], 0.0015, (0, -0.0022, 0), "a3"),
        Poly([(0.13, 0.0), (0.13, 0.17), (0.02, 0.085)], 0.0015, (0, -0.0022, 0), "a3"),
    ]
    flap = [
        Poly([(-0.13, 0.17), (0.13, 0.17), (0.0, 0.06)], 0.002, (0, -0.0025, 0), "a2"),
        L([(0, 0), (0.024, 0), (0.026, 0.002), (0.022, 0.004), (0, 0.0045)], (0, -0.0035, 0.07), "b", ax="-y", seg=16),
        T(0.014, 0.0015, (0, -0.0075, 0.07), "b2", ax="-y", seg=12, mseg=4),
    ]
    for j in range(5):
        a = 2 * PI * j / 5
        flap.append(Sp(0.006, (0.026 * math.cos(a), -0.004, 0.07 + 0.026 * math.sin(a)), "b", sc=(1, 0.5, 1), seg=6))
    P.append(Part("flap", flap, pivot=(0, -0.0025, 0.17), axis=(-1, 0, 0), hi=170))
    return P


S["envelope"] = (
    k_envelope,
    {"white": dict(a="#f2f0ea", b="#c8302a"), "brown": dict(a="#c9a46a", b="#8a5a34"), "red": dict(a="#c8302a", b="#d9a441")},
    {"a": "paper", "a2": "paper", "a3": "paper", "b": "brass"},
)


def k_gift_box():
    P = [B((0.28, 0.24, 0.012), (0, 0, 0.006), "a", b=0.003)]  # hollow box: floor + four walls
    P += [B((0.28, 0.012, 0.184), (0, sy * 0.114, 0.092), "a", b=0.003) for sy in (-1, 1)]
    P += [B((0.012, 0.216, 0.184), (sx * 0.134, 0, 0.092), "a", b=0.003) for sx in (-1, 1)]
    P += [B((0.282, 0.012, 0.006), (0, sy * 0.115, 0.183), "a2", b=0) for sy in (-1, 1)]  # dark joint line under the lid
    P += [B((0.012, 0.242, 0.006), (sx * 0.135, 0, 0.183), "a2", b=0) for sx in (-1, 1)]
    P += [B((0.04, 0.004, 0.185), (0, sy * 0.122, 0.0925), "b", b=0.001) for sy in (-1, 1)]  # ribbon round the outside
    P += [B((0.004, 0.04, 0.185), (sx * 0.142, 0, 0.0925), "b", b=0.001) for sx in (-1, 1)]
    P += [B((0.04, 0.244, 0.004), (0, 0, 0.002), "b", b=0.001), B((0.284, 0.04, 0.004), (0, 0, 0.0025), "b", b=0.001)]
    P += [Ico(0.05, (x, y, 0.15), "pp", sc=(1.2, 1.0, 0.6), sub=1) for x, y in ((-0.07, -0.05), (0.07, 0.05), (-0.06, 0.06), (0.07, -0.06))]  # tissue
    P += [B((0.09, 0.07, 0.05), (0.0, 0.0, 0.14), "k", b=0.012, s=2), B((0.06, 0.002, 0.02), (0.0, -0.036, 0.15), "gd", b=0.0)]  # jewel box
    lid = [B((0.3, 0.26, 0.05), (0, 0, 0.21), "a", b=0.008, s=2)]
    lid += [B((0.04, 0.264, 0.052), (0, 0, 0.211), "b", b=0.003), B((0.304, 0.04, 0.052), (0, 0, 0.211), "b", b=0.003)]
    for sx in (-1, 1):
        lid.append(T(0.05, 0.014, (sx * 0.045, 0, 0.27), "b", rot=(PI / 2, sx * 0.5, 0), seg=16, mseg=6, sc=(1, 1.4, 1)))
    lid += [
        Sp(0.02, (0, 0, 0.245), "b", seg=10),
        Poly([(0, 0), (0.025, -0.08), (0.045, -0.07), (0.02, 0)], 0.004, (0.0, -0.02, 0.24), "b", plane="xy"),
        Poly([(0, 0), (-0.035, -0.07), (-0.015, -0.085), (0.01, 0)], 0.004, (0.0, -0.02, 0.24), "b", plane="xy"),
    ]
    P.append(Part("lid", lid, pivot=(0, 0.13, 0.185), axis=(-1, 0, 0), hi=110))
    P.append(
        G([B((0.05, 0.003, 0.035), (0, 0, 0), "pp", b=0.001), C(0.005, 0.004, (0.0, 0, 0.012), "gd", ax="-y", seg=8)], loc=(0.1, -0.132, 0.16), rot=(0, 0.3, 0))
    )
    return P


S["gift_box"] = (
    k_gift_box,
    {
        "red": dict(a="#c8302a", b="#d9a441"),
        "blue": dict(a="#2c5ea8", b="#f2f0ea"),
        "green": dict(a="#2f7a45", b="#c8302a"),
        "gold": dict(a="#d9a441", b="#c8302a"),
    },
    {"a": "satin", "b": "gloss"},
)


def k_packet():
    P = [B((0.16, 0.042, 0.205), (0, 0, 0.13), "a", b=0.02, s=3), Sp(1.0, (0, 0, 0.13), "a", sc=(0.07, 0.031, 0.085), seg=16, rings=10)]
    for zz in (0.0135, 0.2465):
        P.append(B((0.17, 0.012, 0.027), (0, 0, zz), "a2", b=0.002))
        for j in range(9):
            P.append(B((0.012, 0.013, 0.012), (-0.08 + j * 0.02, 0, zz + (0.0135 if zz > 0.1 else -0.0135)), "a2", b=0, rot=(0, PI / 4, 0)))
    P += [
        L([(0, 0), (0.048, 0), (0.048, 0.004), (0, 0.004)], (0, -0.028, 0.14), "b", ax="-y", seg=20, sc=(1.25, 1, 1)),
        L([(0, 0), (0.03, 0), (0.03, 0.002), (0, 0.002)], (0, -0.032, 0.14), "pp", ax="-y", seg=16, sc=(1.3, 1, 1)),
        B((0.12, 0.004, 0.024), (0, -0.024, 0.065), "wh", b=0.001),
        B((0.12, 0.004, 0.012), (0, -0.024, 0.205), "b", b=0.001),
    ]
    return P


S["packet"] = (
    k_packet,
    {"red": dict(a="#c8302a", b="#f1c232"), "blue": dict(a="#2c5ea8", b="#f2f0ea"), "yellow": dict(a="#f1c232", b="#c8302a")},
    {"a": "foil", "a2": "foil"},
)


def k_ticket():
    P = [B((0.2, 0.002, 0.09), (0, 0, 0.045), "a", b=0.0005)]
    for zz in (0.006, 0.084):
        P.append(B((0.19, 0.0024, 0.002), (0, -0.0003, zz), "b", b=0))
    for xx in (-0.095, 0.095):
        P.append(B((0.002, 0.0024, 0.08), (xx, -0.0003, 0.045), "b", b=0))
    P.append(Dots((0.05, -0.001, 0.008), (0.05, -0.001, 0.082), 10, 0.0018, "b"))
    star = [
        (0.012 * math.cos(PI / 2 + PI * j / 5) * (1 if j % 2 == 0 else 0.45), 0.012 * math.sin(PI / 2 + PI * j / 5) * (1 if j % 2 == 0 else 0.45))
        for j in range(10)
    ]
    P += [Poly(star, 0.0015, (0.073, -0.0012, 0.045), "gd")]
    for j in range(3):
        P.append(B((0.09 - j * 0.02, 0.0022, 0.006), (-0.035, -0.0006, 0.062 - j * 0.016), "ink", b=0))
    return P


S["ticket"] = (
    k_ticket,
    {"pink": dict(a="#f0b8c8", b="#8a2a4a"), "yellow": dict(a="#f1d27a", b="#8a5a2a"), "blue": dict(a="#a8c8e8", b="#2c5ea8")},
    {"a": "paper", "b": "satin"},
)


def k_garland():
    P = []
    for i, a in enumerate([j * 0.205 for j in range(31)]):
        x, z = 0.15 * math.sin(a), 0.4 - 0.36 * (1 - math.cos(a)) / 2
        r = ("a", "b")[i % 2]
        P += [
            Ico(0.027, (x, 0, z), r, sc=(1, 1.22, 1), sub=2, rot=(i, i * 0.7, 0)),  # crinkled petal pom:
            Ico(0.024, (x, -0.003, z), r + "2", sc=(1, 1.22, 1), sub=2, rot=(i * 1.3 + 0.5, 0.3, i)),
        ]  # two faceted shells
        if i % 4 == 0:
            P.append(Sp(0.02, (x * 1.12, 0.01, z), "gr", sc=(1.4, 0.4, 0.7), seg=6, rings=4, rot=(0, a, 0)))
    P += [
        Sp(0.012, (0, 0, 0.02), "gd", seg=8),
        L([(0.004, 0), (0.016, -0.03), (0.01, -0.035), (0, -0.034)], (0, 0, 0.012), "rd", seg=8),
        Tu([(-0.03, 0, 0.42), (0, 0, 0.43), (0.03, 0, 0.42)], 0.003, "rp", mseg=4),
    ]
    return P


S["garland"] = (
    k_garland,
    {"marigold": dict(a="#ff9933", b="#f1c232"), "rose": dict(a="#c8302a", b="#e8475a"), "white": dict(a="#f2f0ea", b="#ff9933")},
    {"a": "satin", "b": "satin"},
)


def k_chai_glass():
    return [
        C(0.027, 0.006, (0, 0, 0.003), "gc", seg=10),
        L([(0, 0.004), (0.026, 0.004), (0.0285, 0.01), (0.0345, 0.075), (0, 0.075)], (0, 0, 0), "a", seg=10, smooth=False),
        L([(0.0345, 0.075), (0.038, 0.104), (0.0395, 0.108), (0.0365, 0.108), (0.0335, 0.078)], (0, 0, 0), "gc", seg=10, smooth=False, closed=True),
        C(0.033, 0.003, (0, 0, 0.0765), "wh", seg=10),
    ]


S["chai_glass"] = (k_chai_glass, {"chai": dict(a=("#b5763a", 0.12)), "coffee": dict(a=("#4a2a18", 0.12)), "water": dict(a=("#a8d0e8", 0.08))})


def k_book():
    cov = [B((0.22, 0.006, 0.29), (0, -0.022, 0.145), "a", b=0.003)]
    P = [
        B((0.22, 0.006, 0.29), (0, 0.022, 0.145), "a", b=0.003),
        B((0.014, 0.05, 0.29), (-0.105, 0, 0.145), "a", b=0.006, s=2),
        B((0.205, 0.038, 0.28), (0.006, 0, 0.145), "pp", b=0.002),
    ]
    for zz in (0.04, 0.25):
        P.append(B((0.016, 0.052, 0.008), (-0.106, 0, zz), "gd", b=0.001))
    cov += [
        B((0.12, 0.003, 0.03), (0.015, -0.026, 0.215), "gd", b=0.001),
        C(0.022, 0.003, (0.015, -0.026, 0.13), "gd", ax="-y", seg=16),
        T(0.03, 0.002, (0.015, -0.026, 0.13), "gd", ax="-y", seg=16, mseg=4),
    ]
    P.append(B((0.012, 0.003, 0.03), (0.04, 0.0, 0.3), "rd", b=0.001))
    for sz in (1, -1):
        cov.append(Poly([(0.11, 0.29 if sz > 0 else 0.0), (0.08, 0.29 if sz > 0 else 0.0), (0.11, 0.26 if sz > 0 else 0.03)], 0.003, (0, -0.026, 0), "gd"))
    P.append(B((0.002, 0.034, 0.27), (0.1095, 0, 0.145), "pp2", b=0))
    P += [B((0.003, 0.036, 0.004), (0.11, 0, 0.145 + dz), "pp2", b=0) for dz in (-0.1, -0.05, 0.0, 0.05, 0.1)]  # page-block lines
    P += [B((0.018, 0.04, 0.006), (-0.094, 0, zz), "rd", b=0.001) for zz in (0.006, 0.284)]  # headbands
    P += [T(0.026, 0.004, (-0.105, 0, zz), "a2", ax="z", arc=(PI / 2 + 0.6, 3 * PI / 2 - 0.6), seg=10, mseg=4, sc=(0.45, 1, 1)) for zz in (0.1, 0.145, 0.19)]
    P.append(Part("cover", cov, pivot=(-0.112, -0.025, 0.145), axis=(0, 0, -1), hi=170))
    return P


S["book"] = (k_book, {"red": dict(a="#a5302a"), "blue": dict(a="#2c5ea8"), "green": dict(a="#2f7a45"), "brown": dict(a="#6a4428")}, {"a": "satin"})


def k_shopping_cart():
    P = []
    top = (-0.45, 0.47, 0.28, 0.98)
    bot = (-0.33, 0.43, 0.23, 0.5)
    for x0, x1, hy, z in (top, bot):
        for sy in (-1, 1):
            P.append(Rd((x0, sy * hy, z), (x1, sy * hy, z), 0.012 if z > 0.9 else 0.009, "a"))
        for x in (x0, x1):
            P.append(Rd((x, -hy, z), (x, hy, z), 0.012 if z > 0.9 else 0.009, "a"))
    for k in range(14):
        t = k / 13
        for sy in (-1, 1):
            P.append(Rd((top[0] + (top[1] - top[0]) * t, sy * top[2], top[3]), (bot[0] + (bot[1] - bot[0]) * t, sy * bot[2], bot[3]), 0.0045, "a", seg=5))
    for k in range(8):
        t = k / 7
        P.append(Rd((top[0], -top[2] + 2 * top[2] * t, top[3]), (bot[0], -bot[2] + 2 * bot[2] * t, bot[3]), 0.0045, "a", seg=5))
        P.append(Rd((top[1], -top[2] + 2 * top[2] * t, top[3]), (bot[1], -bot[2] + 2 * bot[2] * t, bot[3]), 0.0045, "a", seg=5))
    for k in range(6):
        P.append(Rd((bot[0], -bot[2] + k * bot[2] * 0.4, bot[3]), (bot[1], -bot[2] + k * bot[2] * 0.4, bot[3]), 0.004, "a", seg=5))
    for zz in (0.66, 0.82):
        t = (zz - bot[3]) / (top[3] - bot[3])
        for sy in (-1, 1):
            P.append(
                Rd(
                    (bot[0] + (top[0] - bot[0]) * t, sy * (bot[2] + (top[2] - bot[2]) * t), zz),
                    (bot[1] + (top[1] - bot[1]) * t, sy * (bot[2] + (top[2] - bot[2]) * t), zz),
                    0.005,
                    "a",
                    seg=5,
                )
            )
    for sy in (-1, 1):
        P += [
            Rd((-0.45, sy * 0.25, 0.98), (-0.55, sy * 0.26, 1.04), 0.013, "a"),
            Rd((-0.35, sy * 0.22, 0.12), (0.45, sy * 0.22, 0.12), 0.013, "a"),
            Rd((-0.33, sy * 0.22, 0.5), (-0.38, sy * 0.22, 0.12), 0.013, "a"),
            Rd((0.43, sy * 0.22, 0.5), (0.43, sy * 0.22, 0.12), 0.013, "a"),
        ]
    P += [Rd((-0.55, -0.27, 1.04), (-0.55, 0.27, 1.04), 0.022, "b", seg=12), B((0.04, 0.12, 0.02), (-0.552, 0, 1.065), "b2", b=0.006)]
    for k in range(5):
        P.append(Rd((-0.3 + k * 0.17, -0.22, 0.14), (-0.3 + k * 0.17, 0.22, 0.14), 0.006, "a", seg=5))
    for x in (-0.36, 0.43):
        for sy in (-1, 1):
            P += [
                C(0.03, 0.012, (x, sy * 0.22, 0.1), "m", seg=10),
                B((0.03, 0.05, 0.05), (x, sy * 0.22, 0.07), "m", b=0.006),
                Part(
                    "wheel",
                    [C(0.05, 0.035, (x, sy * 0.22, 0.05), "k", ax="y", seg=16, b=0.008), C(0.02, 0.04, (x, sy * 0.22, 0.05), "m", ax="y", seg=8)],
                    pivot=(x, sy * 0.22, 0.05),
                    axis=(0, 1, 0),
                    kind="spin",
                    radius=0.05,
                ),
            ]
    return P


S["shopping_cart"] = (
    k_shopping_cart,
    {"steel": dict(a=("#b9bcc0", 0.28, 0.9), b="#c8302a"), "red": dict(a="#c8302a", b="#26292d"), "blue": dict(a="#2c5ea8", b="#f2f0ea")},
    {"a": "paint", "b": "plastic"},
)


def k_pachinko():
    P = [B((0.78, 0.5, 1.9), (0, 0.04, 0.95), "a", b=0.04, s=2), B((0.8, 0.52, 0.04), (0, 0.04, 0.02), "k", b=0.01)]
    P += [
        B((0.7, 0.03, 0.04), (0, -0.215, 1.79), "ch", b=0.008),
        B((0.7, 0.03, 0.04), (0, -0.215, 0.83), "ch", b=0.008),
        B((0.04, 0.03, 0.96), (-0.33, -0.215, 1.31), "ch", b=0.008),
        B((0.04, 0.03, 0.96), (0.33, -0.215, 1.31), "ch", b=0.008),
        B((0.62, 0.02, 0.92), (0, -0.205, 1.31), "g", b=0.004),
    ]
    for i in range(7):
        for j in range(8):
            if 2 <= i <= 4 and 3 <= j <= 5:
                continue
            P.append(
                Dots(
                    (-0.25 + i * 0.083 + (0.04 if j % 2 else 0), -0.216, 0.92 + j * 0.105),
                    (-0.25 + i * 0.083 + (0.04 if j % 2 else 0), -0.216, 0.92 + j * 0.105),
                    1,
                    0.008,
                    "gd",
                )
            )
    P += [T(0.11, 0.018, (0, -0.22, 1.36), "b", ax="-y", seg=24, mseg=6), C(0.09, 0.01, (0, -0.218, 1.36), "s", ax="-y", seg=20)]
    for x, z in ((-0.2, 1.05), (0.2, 1.05), (-0.18, 1.62), (0.18, 1.62)):
        P.append(T(0.035, 0.01, (x, -0.22, z), "b", ax="-y", arc=(PI, 2 * PI), seg=12, mseg=5))
    rnd = random.Random(4)
    for j in range(10):
        P.append(Sp(0.014, (rnd.uniform(-0.26, 0.26), -0.225, rnd.uniform(0.9, 1.7)), "ch", seg=8))
    P += [B((0.76, 0.06, 0.14), (0, -0.2, 1.87), "b", b=0.02, s=2), Dots((-0.3, -0.232, 1.87), (0.3, -0.232, 1.87), 7, 0.014, "l")]
    for sx in (-1, 1):
        P.append(B((0.02, 0.02, 0.9), (sx * 0.38, -0.22, 1.31), "ly", b=0.004))
    P += [B((0.62, 0.16, 0.12), (0, -0.27, 0.72), "b", b=0.035, s=3), B((0.5, 0.12, 0.02), (0, -0.27, 0.785), "d", b=0.004)]
    for j in range(12):
        P.append(Sp(0.016, (-0.22 + (j % 6) * 0.08, -0.27 + (j // 6) * 0.04 - 0.02, 0.8), "ch", seg=8))
    for sx in (-1, 1):
        f = "+x" if sx > 0 else "-x"
        P += [
            On(f, (sx * 0.39, 0.04, 1.25), outline(0.38, 1.1, "b", w=0.02, t=0.008)),
            On(f, (sx * 0.39, 0.04, 1.25), [B((0.3, 0.004, 1.0), (0, -0.002, 0), "a2", b=0)]),
            On(f, (sx * 0.39, 0.04, 0.3), louvre(0.3, 0.14, 4, "d", rf="ch", t=0.008)),
            B((0.025, 0.02, 1.82), (sx * 0.385, -0.205, 0.95), "ms", b=0.008, s=2),
        ]
    P += [
        B((0.66, 0.02, 0.5), (0, -0.215, 0.38), "a2", b=0.01),
        C(0.045, 0.06, (0.24, -0.33, 0.55), "ch", ax="-y", seg=16, b=0.01),
        knob(0.24, -0.36, 0.55, 0.035, "k"),
        B((0.12, 0.08, 0.05), (-0.22, -0.26, 0.55), "k", b=0.012),
    ]
    for i in range(4):
        for j in range(3):
            P.append(Dots((-0.12 + i * 0.08, -0.226, 0.25 + j * 0.06), (-0.12 + i * 0.08, -0.226, 0.25 + j * 0.06), 1, 0.012, "k"))
    return P


S["pachinko"] = (
    k_pachinko,
    {"pink": dict(a="#e8609a", b="#f1c232"), "gold": dict(a=("#c9a44a", 0.3, 0.85), b="#c8302a"), "blue": dict(a="#2c6ab0", b="#f1c232")},
    {"a": "gloss", "b": "gloss"},
)


def k_cubicle():
    P = [
        B((1.7, 0.05, 1.28), (0, 0.41, 0.66), "a", b=0.015, s=2),
        B((0.05, 0.84, 1.28), (-0.825, 0, 0.66), "a", b=0.015, s=2),
        B((1.72, 0.07, 0.04), (0, 0.41, 1.32), "m", b=0.012),
        B((0.07, 0.86, 0.04), (-0.825, 0, 1.32), "m", b=0.012),
        B((0.06, 0.07, 1.3), (0.83, 0.41, 0.66), "m", b=0.01),
        B((0.07, 0.06, 1.3), (-0.825, -0.42, 0.66), "m", b=0.01),
    ]
    P += [
        B((1.58, 0.74, 0.035), (0.02, 0.02, 0.74), "b", b=0.01, s=2),
        B((1.58, 0.012, 0.035), (0.02, -0.352, 0.74), "d", b=0.004),
        B((0.04, 0.66, 0.72), (0.78, 0.02, 0.36), "m", b=0.008),
    ]
    P += shell(0.4, 0.55, 0.62, (-0.55, 0.06, 0.31), "gy", t=0.018, ri="k", b=0.008)
    for j in range(3):
        P += drawer(-0.55, -0.215, 0.12 + j * 0.2, 0.38, 0.18, "gy", "m", recess=False)
    P += [
        L([(0, 0), (0.1, 0), (0.1, 0.01), (0.03, 0.02), (0, 0.02)], (0.1, 0.22, 0.757), "d", seg=16),
        B((0.05, 0.03, 0.16), (0.1, 0.24, 0.85), "d", b=0.01),
        B((0.52, 0.04, 0.33), (0.1, 0.22, 1.06), "d", b=0.015, s=2),
        B((0.47, 0.01, 0.28), (0.1, 0.198, 1.06), "g", b=0.004),
    ]
    for j in range(4):
        P.append(B((0.24 - (j % 2) * 0.08, 0.004, 0.018), (-0.0 - (j % 2) * 0.04, 0.192, 1.15 - j * 0.045), "s", b=0))
    P.append(B((0.42, 0.14, 0.02), (0.08, -0.1, 0.768), "d", b=0.006))
    for r in range(3):
        for c in range(12):
            P.append(B((0.024, 0.026, 0.008), (-0.1 + c * 0.033, -0.14 + r * 0.035, 0.78), "gy", b=0))
    P += [
        Sp(0.03, (0.38, -0.1, 0.768), "wh", sc=(0.8, 1.2, 0.5), seg=10),
        Tu([(0.38, -0.06, 0.765), (0.38, 0.05, 0.76), (0.3, 0.2, 0.76)], 0.003, "k", mseg=4),
        L([(0, 0), (0.04, 0), (0.045, 0.1), (0, 0.098)], (0.55, 0.05, 0.757), "wh", seg=12),
        T(0.025, 0.007, (0.595, 0.05, 0.81), "wh", ax="-y", seg=10, mseg=4),
        B((0.2, 0.45, 0.42), (0.6, 0.15, 0.22), "d", b=0.015, s=2),
        C(0.008, 0.005, (0.65, -0.077, 0.38), "l", ax="-y", seg=8),
    ]
    for x, z, rz in ((-0.45, 1.05, 0.05), (-0.18, 1.12, -0.08), (0.45, 1.0, 0.1)):
        P += [
            G(
                [
                    B((0.18, 0.004, 0.24), (0, 0, 0), "pp", b=0.001),
                    B((0.12, 0.005, 0.01), (0, -0.002, 0.05), "ink", b=0),
                    B((0.1, 0.005, 0.01), (0, -0.002, 0.02), "ink", b=0),
                ],
                loc=(x, 0.382, z),
                rot=(0, rz, 0),
            ),
            Sp(0.01, (x, 0.376, z + 0.1), "rd", seg=6),
        ]
    return P


S["cubicle"] = (
    k_cubicle,
    {"grey": dict(a="#9a9da2", b="#e8e4dc"), "blue": dict(a="#5a7a9a", b="#e8e4dc"), "beige": dict(a="#c9b89a", b="#8a6a4a")},
    {"a": "fabric", "b": "satin"},
)


def coil(x, y0, y1, z, rad, r="m", turns=3.0, k=6):
    """vending spiral: a wire helix along Y from y0 (back) to y1 (front), axis at (x, z)"""
    n = int(turns * k)
    pts = [(x + rad * math.cos(2 * PI * j / k), y0 + (y1 - y0) * j / n, z + rad * math.sin(2 * PI * j / k)) for j in range(n + 1)]
    return Tu(pts, 0.0045, r, n=1, mseg=4)


def k_vending_machine():
    """snack + drink machine: the product window is RECESSED into the front (dark interior back wall, five shelves of
    wire spirals with goods sitting in them, price tabs), framed flush by a chrome bezel with a rubber glazing gasket;
    keypad / coin / note column on the right, delivery flap below, lit header, printed sides"""
    wx0, wx1, wz0, wz1, fy, by = -0.41, 0.19, 0.5, 1.66, -0.34, -0.18  # window opening, front face, recess back wall
    wx = (wx0 + wx1) / 2
    P = [
        B((0.92, 0.56, 1.8), (0, 0.1, 0.92), "a", b=0.05, s=3),
        B((0.88, 0.68, 0.04), (0, 0.02, 0.02), "k", b=0.01),
        B((0.05, 0.18, 1.8), (-0.435, -0.25, 0.92), "a", b=0.02, s=2),  # left stile
        B((0.27, 0.18, 1.8), (0.325, -0.25, 0.92), "a", b=0.02, s=2),  # right control column
        B((0.6, 0.18, 0.23), (wx, -0.25, 0.135), "a", b=0.02, s=2),  # base under the window, round the delivery bin
        B((0.6, 0.18, 0.13), (wx, -0.25, 0.435), "a", b=0.02, s=2),
        B((0.07, 0.18, 0.12), (wx - 0.265, -0.25, 0.31), "a", b=0.006),
        B((0.07, 0.18, 0.12), (wx + 0.265, -0.25, 0.31), "a", b=0.006),
        B((0.46, 0.006, 0.12), (wx, -0.184, 0.31), "k", b=0),
        B((0.46, 0.16, 0.006), (wx, -0.26, 0.253), "k", b=0),
        C(0.033, 0.13, (wx + 0.05, -0.25, 0.29), "x", ax="x", seg=14, b=0.006),  # a can that just dropped
        B((0.6, 0.18, 0.16), (wx, -0.25, 1.74), "a", b=0.02, s=2),
    ]  # head over the window
    P += [
        B((wx1 - wx0, 0.01, wz1 - wz0), (wx, by - 0.005, (wz0 + wz1) / 2), "d", b=0),  # dark interior: back + side liners
        B((0.006, 0.16, wz1 - wz0), (wx0 + 0.003, (fy + by) / 2, (wz0 + wz1) / 2), "d", b=0),
        B((0.006, 0.16, wz1 - wz0), (wx1 - 0.003, (fy + by) / 2, (wz0 + wz1) / 2), "d", b=0),
        B((wx1 - wx0, 0.16, 0.006), (wx, (fy + by) / 2, wz1 - 0.003), "d", b=0),
        B((wx1 - wx0, 0.16, 0.006), (wx, (fy + by) / 2, wz0 + 0.003), "d", b=0),
        B((0.5, 0.004, 0.02), (wx, by - 0.012, wz1 - 0.03), "ly", b=0),
    ]  # strip light at the top of the recess
    for k in range(5):
        z = 0.56 + k * 0.215
        P += [
            B((wx1 - wx0 - 0.01, 0.15, 0.01), (wx, (fy + by) / 2 - 0.005, z), "ms", b=0.002),
            B((wx1 - wx0 - 0.01, 0.006, 0.026), (wx, fy + 0.012, z + 0.006), "d2", b=0.001),
        ]
        for j in range(5):
            x = wx0 + 0.06 + j * 0.12
            P.append(coil(x, by - 0.01, fy + 0.02, z + 0.045, 0.04))
            P.append(B((0.034, 0.003, 0.014), (x, fy + 0.008, z + 0.006), "wh", b=0))  # price tab
            col = ("x", "y", "z")[(j + k) % 3]
            if k % 2 == 0:  # drinks standing in the spirals
                P += can(x, fy + 0.06, z + 0.006, 0.13, 0.036, col)
            else:  # crisp packets / bars
                P += [
                    B((0.085, 0.03, 0.12), (x, fy + 0.06, z + 0.066), col, b=0.012, s=2),
                    B((0.086, 0.032, 0.03), (x, fy + 0.06, z + 0.1), "wh", b=0.006),
                    B((0.08, 0.026, 0.012), (x, fy + 0.06, z + 0.012), col + "2", b=0.003),
                ]
    # chrome bezel flush round the opening + black rubber glazing gasket just inside it
    P += [
        B((wx1 - wx0 + 0.05, 0.012, 0.025), (wx, fy - 0.004, wz1 + 0.0125), "ch", b=0.004),
        B((wx1 - wx0 + 0.05, 0.012, 0.025), (wx, fy - 0.004, wz0 - 0.0125), "ch", b=0.004),
        B((0.025, 0.012, wz1 - wz0 + 0.05), (wx0 - 0.0125, fy - 0.004, (wz0 + wz1) / 2), "ch", b=0.004),
        B((0.025, 0.012, wz1 - wz0 + 0.05), (wx1 + 0.0125, fy - 0.004, (wz0 + wz1) / 2), "ch", b=0.004),
    ]
    P += [
        B((wx1 - wx0, 0.01, 0.012), (wx, fy + 0.004, wz1 - 0.006), "k", b=0),
        B((wx1 - wx0, 0.01, 0.012), (wx, fy + 0.004, wz0 + 0.006), "k", b=0),
        B((0.012, 0.01, wz1 - wz0), (wx0 + 0.006, fy + 0.004, (wz0 + wz1) / 2), "k", b=0),
        B((0.012, 0.01, wz1 - wz0), (wx1 - 0.006, fy + 0.004, (wz0 + wz1) / 2), "k", b=0),
    ]
    P += [B((0.2, 0.03, 0.6), (0.33, -0.345, 1.2), "d", b=0.012, s=2), B((0.14, 0.01, 0.06), (0.33, -0.362, 1.42), "s", b=0.002)]
    for i in range(3):
        for j in range(4):
            P.append(C(0.016, 0.012, (0.29 + i * 0.04, -0.365, 1.32 - j * 0.05), "wh", ax="-y", seg=8))
    P += [
        B((0.05, 0.012, 0.1), (0.33, -0.365, 1.05), "m", b=0.003),
        B((0.008, 0.014, 0.05), (0.33, -0.37, 1.05), "k", b=0),
        B((0.12, 0.012, 0.03), (0.33, -0.365, 0.95), "k", b=0.003),
    ]
    P += [
        B((0.86, 0.03, 0.14), (0, -0.345, 1.75), "x", b=0.012, s=2),
        Poly([(-0.38, -0.02), (0.38, 0.02), (0.38, 0.04), (-0.38, 0.0)], 0.006, (0, -0.362, 1.75), "wh"),
        B((0.5, 0.03, 0.025), (wx, -0.34, 0.3675), "k", b=0.006),  # black frame round the bin mouth
        B((0.5, 0.03, 0.03), (wx, -0.34, 0.235), "k", b=0.006),
        B((0.025, 0.03, 0.16), (wx - 0.2375, -0.34, 0.3), "k", b=0.006),
        B((0.025, 0.03, 0.16), (wx + 0.2375, -0.34, 0.3), "k", b=0.006),
        Part(
            "flap",
            [
                B((0.44, 0.012, 0.11), (wx, -0.362, 0.31), "d2", b=0.006, s=2),
                B((0.4, 0.02, 0.02), (wx, -0.37, 0.355), "ch", b=0.005),
                Tx("PUSH", (wx, -0.369, 0.3), 0.035, "wh", depth=0.002, res=3),
            ],
            pivot=(wx, -0.356, 0.365),
            axis=(1, 0, 0),
            hi=70,
        ),
    ]
    for sx in (-1, 1):
        f = "+x" if sx > 0 else "-x"
        side = [
            B((0.56, 0.008, 1.2), (0, -0.004, 0), "x", b=0.03, s=2),
            outline(0.56, 1.2, "ch", w=0.014, t=0.01),
            Poly([(-0.27, -0.2), (0.27, 0.05), (0.27, 0.16), (-0.27, -0.09)], 0.01, (0, -0.01, 0.1), "wh", b=0.002),
            G(
                [L([(0.0, -0.13), (0.07, -0.13), (0.075, -0.12), (0.075, 0.11), (0.06, 0.13), (0.0, 0.13)], (0, 0, 0), "y", ax="z", seg=16, sc=(1, 0.15, 1))],
                loc=(0.0, -0.012, -0.32),
            ),
            B((0.16, 0.012, 0.03), (0, -0.016, -0.32), "a", b=0.004),
        ]
        P += [On(f, (sx * 0.46, 0.02, 1.05), side), On(f, (sx * 0.46, 0.02, 0.22), louvre(0.4, 0.12, 4, "d", rf="ch", t=0.008))]
    return P


S["vending_machine"] = (
    k_vending_machine,
    {"red": dict(a="#c8302a", x="#2c6ab0", y="#f1c232", z="#2f7a45"), "blue": dict(a="#2c5ea8", x="#c8302a", y="#f2f0ea", z="#f1c232")},
    {"a": "gloss", "x": "gloss", "y": "gloss", "z": "gloss"},
)


def k_maneki_neko():
    P = [B((0.28, 0.22, 0.05), (0, 0, 0.025), "rd", b=0.02, s=2)]
    P += [Sp(0.012, (sx * 0.13, sy * 0.1, 0.05), "gd", seg=6) for sx in (-1, 1) for sy in (-1, 1)]
    P += [
        L([(0, 0.05), (0.1, 0.05), (0.12, 0.08), (0.125, 0.14), (0.11, 0.22), (0.08, 0.27), (0, 0.28)], (0, 0, 0), "a", seg=24, sc=(1, 0.85, 1)),
        Sp(0.11, (0, 0, 0.36), "a", sc=(1.05, 0.9, 0.92), seg=20, rings=12),
    ]
    for sx in (-1, 1):
        P += [
            L([(0.035, 0), (0.025, 0.04), (0, 0.07)], (sx * 0.065, 0.0, 0.42), "a", seg=8, rot=(0, sx * 0.4, 0)),
            L([(0.022, 0), (0.014, 0.03), (0, 0.05)], (sx * 0.068, -0.012, 0.425), "pk", seg=8, rot=(0, sx * 0.4, 0)),
            T(0.018, 0.004, (sx * 0.04, -0.095, 0.37), "e", ax="-y", arc=(0.3, PI - 0.3), seg=10, mseg=4),
            Sp(0.018, (sx * 0.06, -0.09, 0.335), "pk", sc=(1, 0.3, 0.7), seg=8),
        ]
        for k in range(2):
            P.append(Rd((sx * 0.05, -0.1, 0.34 + k * 0.012), (sx * 0.12, -0.08, 0.345 + k * 0.02), 0.0018, "e", seg=4))
    P += [
        Sp(0.01, (0, -0.103, 0.35), "pk", seg=6),
        T(0.09, 0.012, (0, 0, 0.27), "rd", seg=20, mseg=6, sc=(1, 0.85, 1)),
        Sp(0.018, (0, -0.085, 0.255), "gd", seg=10),
        Part(
            "arm",
            [
                Tu([(0.08, -0.03, 0.22), (0.12, -0.05, 0.3), (0.13, -0.05, 0.38)], 0.032, "a", mseg=8),
                Sp(0.04, (0.13, -0.05, 0.4), "a", seg=12),
                Sp(0.02, (0.13, -0.085, 0.4), "pk", sc=(1, 0.4, 1), seg=8),
            ],
            pivot=(0.085, -0.03, 0.23),
            axis=(1, 0, 0),
            kind="turn",
            lo=-25,
            hi=25,
        ),
        G(
            [
                L([(0, 0), (0.05, 0), (0.05, 0.008), (0, 0.008)], (0, 0, 0), "gd", ax="-y", seg=16, sc=(0.65, 1, 1)),
                B((0.04, 0.004, 0.006), (0, -0.01, 0.02), "k", b=0),
                B((0.04, 0.004, 0.006), (0, -0.01, -0.01), "k", b=0),
            ],
            loc=(-0.05, -0.1, 0.16),
            rot=(0, -0.2, 0),
        ),
        Sp(0.035, (-0.06, -0.08, 0.13), "a", seg=12),
        Tu([(0.0, 0.1, 0.08), (0.08, 0.13, 0.1), (0.1, 0.1, 0.16)], 0.02, "a", mseg=6),
    ]
    return P


S["maneki_neko"] = (
    k_maneki_neko,
    {"white": dict(a="#f2f0ea", e="#26292d"), "gold": dict(a=("#d9a441", 0.28, 0.95), e="#26292d"), "black": dict(a="#26292d", e="#f2f0ea")},
    {"a": "gloss", "e": "paint"},
)


# kinds drawn by another family's models: only where the sizes agree with things.json (boat = a ride people stand in,
# tree 4 m and train_coach 12 m have no fitted model yet, so they stay procedural)
REUSE = {
    "car": ["blend/car_hatch_red", "blend/car_sedan_blue", "blend/car_taxi_yellow", "blend/car_vintage_red"],
    "cycle": ["blend/bike_black", "blend/bike_basket"],
}
S["boat"] = S["car"] = S["train_coach"] = None


def build_fit(fn, thh):
    """build one kind and scale it to the catalogue height (body + part nodes together); part pivots, radii and slide
    lengths scale with it. Returns (body, [body + part objects], placeholder material name -> role, k)"""
    lib.reset()
    bd = Build()
    bd.run(fn() if callable(fn) else fn)
    o = bd.finish()
    lib._sync()
    allo = [o] + [x for x in bpy.context.scene.objects if x.type == "MESH" and x.get("kit_part")]
    bpy.context.view_layer.update()
    zs = [(x.matrix_world @ v.co).z for x in allo for v in x.data.vertices]
    k = thh / max(max(zs) - min(zs), 1e-4)
    for x in allo:
        x.matrix_world = Matrix.Scale(k, 4) @ x.matrix_world
    for q in lib.PARTS:
        if q["pivot"] is not None:
            q["pivot"] = tuple(c * k for c in q["pivot"])
        if q["radius"]:
            q["radius"] *= k
        if q["kind"] == "slide":
            q["hi"] *= k
    bpy.context.view_layer.update()
    return o, allo, {m.name: r for r, m in bd.ph.items()}, k


def main():
    a = lib.argv()
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    things = json.loads((lib.SKILL / "library" / "environments" / "things.json").read_text(encoding="utf-8"))
    if "--probe" in a:  # debug: which top-level parts of a kind reach the extremes
        kind = a[a.index("--probe") + 1]
        out = []
        for idx, part in enumerate(S[kind][0]()):
            lib.reset()
            bd = Build()
            bd.run([part])
            if not bd.bm.verts:
                continue
            vs = [v.co for v in bd.bm.verts]
            out.append((max(v.z for v in vs), min(v.x for v in vs), max(v.x for v in vs), min(v.y for v in vs), max(v.y for v in vs), idx, str(part)[:60]))
            bd.bm.free()
        for key, nm in ((0, "zmax"), (2, "xmax"), (4, "ymax")):
            for r in sorted(out, key=lambda r: -r[key])[:3]:
                print("OK probe", nm, [round(v, 3) for v in r[:5]], r[5], r[6])
        for key, nm in ((1, "xmin"), (3, "ymin")):
            for r in sorted(out, key=lambda r: r[key])[:2]:
                print("OK probe", nm, [round(v, 3) for v in r[:5]], r[5], r[6])
        return
    recs, links = [], {}
    for kind, spec in S.items():
        if only and kind not in only:
            continue
        if spec is None:
            continue
        fn, pals = spec[0], spec[1]
        fin = spec[2] if len(spec) > 2 else {}
        th = things.get(kind, {})
        thh = th.get("size", [1, 1, 1])[1]
        links[kind] = []
        o = None
        for var, pal in pals.items():
            if o is None or lib.PARTS:  # a kind with parts is rebuilt per variant (export re-parents its part nodes)
                o, allo, role_of, k = build_fit(fn, thh)
                slots = [[role_of.get(m.name) if m else None for m in x.data.materials] for x in allo]  # roles per slot
            for x, roles in zip(allo, slots):
                for i, rl in enumerate(roles):
                    if rl:
                        x.data.materials[i] = role_mat(rl, pal, fin)
            vid = f"{kind}__{var}"
            rec = lib.export(
                o,
                "things",
                vid,
                {
                    "thing": kind,
                    "variant": var,
                    "what": f"{var} {kind.replace('_', ' ')} ({th.get('what', kind)})"[:160],
                    "tags": ["thing", var],
                    "hand": bool(th.get("hand")),
                    "words": th.get("words", [kind]),
                },
            )
            recs.append(rec)
            if len(links[kind]) == 0:
                print("OK", vid, f"{rec['tris']}t {rec['kb']}KB size={rec['size']} fit_k={k:.3f} x{len(pals)}")
            links[kind].append(f"blend/{vid}")
            if prev:
                lib.preview(o, prev / f"{vid}.png")
    if recs:
        lib.write_catalog("things", recs, merge=bool(only))
        f = lib.CAT / "thing_models.json"
        if only and f.exists():  # a partial run keeps every other kind's links
            old = json.loads(f.read_text(encoding="utf-8"))
            old.update(links)
            links = old
        for kind, names in REUSE.items():
            links[kind] = names
        f.write_text(json.dumps(links, indent=1), encoding="utf-8")


main()
