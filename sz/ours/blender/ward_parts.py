"""ward_parts.py: shapes shared by the hospital-ward things (ward_*.py): bent tubes with chosen side counts, turned rings, castors, cloth with a thickness. Metres, +Y up, +Z front."""
import math

import bmesh
import bpy
from mathutils import Vector
import shapes as S

V = Vector


def path(pts, bend=.05, n=8):
    """a polyline whose inner corners are rounded (a bent tube)"""
    P = [V(p) for p in pts]
    out = [P[0]]
    for a, c, b in zip(P, P[1:], P[2:]):
        r = min(bend, .49 * (a - c).length, .49 * (b - c).length)
        p0, p1 = c + (a - c).normalized() * r, c + (b - c).normalized() * r
        out += [p0.lerp(c, t).lerp(c.lerp(p1, t), t) for t in (i / n for i in range(n + 1))]
    out.append(P[-1])
    return out


def sweep(pts, r, node="", mat="brass", seg=14, closed=False, caps=True, uv="box", step=None):
    """a round bar along the points exactly (no smoothing); r a number or one radius per point; uv="strip" = metres along and round it; step = cut straight runs this short"""
    P = [V(p) for p in pts]
    P = [p for i, p in enumerate(P) if not i or (p - P[i - 1]).length > 1e-6]
    if step:
        P = [a.lerp(b, i / m) for a, b in zip(P, P[1:]) for m in [max(1, int((b - a).length / step))] for i in range(m)] + [P[-1]]
    n = len(P)
    R = r if isinstance(r, (list, tuple)) else [r] * n
    bm = bmesh.new()
    rings, u = [], None
    for i, p in enumerate(P):
        d = (P[(i + 1) % n if closed else min(n - 1, i + 1)] - P[(i - 1) % n if closed else max(0, i - 1)]).normalized()
        u = d.orthogonal().normalized() if u is None else (u - d * u.dot(d)).normalized()
        v = d.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(t) + v * math.sin(t)) * R[i]) for t in (2 * math.pi * k / seg for k in range(seg))])
    lay = bm.loops.layers.uv.new("UVMap") if uv == "strip" else None
    along = [0]
    for a, b in zip(P, P[1:]):
        along.append(along[-1] + (b - a).length)
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        o = min(range(seg), key=lambda o: (a[0].co - b[o].co).length)
        for j in range(seg):
            fc = bm.faces.new([a[j], a[(j + 1) % seg], b[(j + 1 + o) % seg], b[(j + o) % seg]])
            if lay:
                u0, u1, v0, v1 = along[i], along[(i + 1) % n], 2 * math.pi * R[i] * j / seg, 2 * math.pi * R[i] * (j + 1) / seg
                for lp, q in zip(fc.loops, ((u0, v0), (u0, v1), (u1, v1), (u1, v0))):
                    lp[lay].uv = q
    if caps and not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return S._add(S._from_bm(bm), node, mat, angle=50, uv=uv)


def ring(profile, at, node="", mat="brass", axis="Y", seg=40):
    """a closed section [(radius, height)] turned round the axis: tyres, rims, bores"""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), h, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)] for r, h in profile]
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new([a[i], b[i], b[j], a[j]])
    turn = {"X": [("Z", -90)], "Y": [], "Z": [("X", 90)]}[axis]
    return S._add(S._from_bm(bm), node, mat, at=at, rot=turn)


def collar(at, r, h, node="", mat="brass", axis="Y", seg=20):
    """a raised joint ring: its sharp shoulders are where paint chips"""
    return S.lathe([(0, -h / 2), (r * .9, -h / 2), (r, -h / 2 + .0016), (r, h / 2 - .0016), (r * .9, h / 2), (0, h / 2)], at, node, mat, axis, seg)


def castor(x, z, wheel, R=.055, w=.030, top=.135, trail=0.0, frame="steel", tyre="rubber", name="castor fork"):
    """a swivel castor standing on y = 0 whose stem ends at `top`: a fork that stays and a wheel (node `wheel`, axle along X) that turns"""
    zw = z + trail
    node = S.node(wheel, (x, R, zw))
    k = R / .055
    ring([(R * .66, -w * .42), (R * .86, -w * .5), (R * .96, -w * .40), (R, -w * .18), (R, w * .18), (R * .96, w * .40), (R * .86, w * .5), (R * .66, w * .42)], (x, R, zw), node, tyre, "X", 24)
    S.lathe([(0, -w * .30), (R * .30, -w * .30), (R * .34, -w * .20), (R * .62, -w * .16), (R * .70, -w * .30), (R * .70, w * .30), (R * .62, w * .16), (R * .34, w * .20), (R * .30, w * .30), (0, w * .30)], (x, R, zw), node, frame, "X", 20)
    for i in range(5):
        a = i * 2 * math.pi / 5
        S.cyl(.0052 * k, w * .36, (x, R + .48 * R * math.cos(a), zw + .48 * R * math.sin(a)), node, "slot", "X", 8, 0)
    g = w * .5 + .0068
    with S.part(name=name):
        for s in (-1, 1):
            sweep(path([(x + s * g, R, zw), (x + s * g, R * 2 + .004, zw - trail * .6), (x + s * g * .4, R * 2 + .012, z)], .016, 5), .0042, "", frame, 8)
            S.cyl(.0075 * k, .006, (x + s * (g + .006), R, zw), "", frame, "X", 6, .0006)
        S.cyl(.0032, 2 * g + .012, (x, R, zw), "", frame, "X", 8, 0)
        S.cyl(.022 * k, .007, (x, R * 2 + .012, z), "", frame, "Y", 24, .0012)
        S.cyl(.0105, max(.01, top - R * 2 - .012), (x, (top + R * 2 + .012) / 2, z), "", frame, "Y", 16, .001)
    return node


def surface(f, nu, nv, thick, node="", mat="brass", uv=None, name=None, rim=(0.0, 0.0), skip=()):
    """cloth: a sheet f(u, v) -> point, u, v in 0..1, given a thickness downwards (against its normal), closed all round. uv(u, v) -> metres. The normal is dP/du x dP/dv. thick a number or thick(u, v). rim = (du, dv): how far the picture goes on over the thick edge (0 = one line of it smeared down the edge)."""
    us, vs = [i / nu for i in range(nu + 1)], [j / nv for j in range(nv + 1)]
    top = [[V(f(u, v)) for u in us] for v in vs]
    deep = thick if callable(thick) else lambda u, v: thick
    nor = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            du = top[j][min(nu, i + 1)] - top[j][max(0, i - 1)]
            dv = top[min(nv, j + 1)][i] - top[max(0, j - 1)][i]
            c = du.cross(dv)
            row.append(c.normalized() if c.length > 1e-12 else V((0, 1, 0)))
        nor.append(row)
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    A = [[bm.verts.new(top[j][i]) for i in range(nu + 1)] for j in range(nv + 1)]
    B = [[bm.verts.new(top[j][i] - nor[j][i] * deep(us[i], vs[j])) for i in range(nu + 1)] for j in range(nv + 1)]
    uvf = uv or (lambda u, v: (u, v))

    def face(vs_, uvs_):
        fc = bm.faces.new(vs_)
        for lp, q in zip(fc.loops, uvs_):
            lp[lay].uv = uvf(*q)
    for j in range(nv):
        for i in range(nu):
            q = [(us[i], vs[j]), (us[i + 1], vs[j]), (us[i + 1], vs[j + 1]), (us[i], vs[j + 1])]
            face([A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]], q)
            face([B[j + 1][i], B[j + 1][i + 1], B[j][i + 1], B[j][i]], [q[3], q[2], q[1], q[0]])
    edge = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)]
    for k, (i, j) in enumerate(edge):
        a, b = edge[(k + 1) % len(edge)]
        side = "v0" if j == 0 and b == 0 else "u1" if i == nu and a == nu else "v1" if j == nv and b == nv else "u0"
        if side in skip:   # an edge that lies against another piece of the same cloth
            continue
        du = 0.0 if j == b else (rim[0] if i == 0 else -rim[0])
        dv = (rim[1] if j == 0 else -rim[1]) if j == b else 0.0
        face([B[j][i], B[b][a], A[b][a], A[j][i]], [(us[i] + du, vs[j] + dv), (us[a] + du, vs[b] + dv), (us[a], vs[b]), (us[i], vs[j])])
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return S._add(me, node, mat, uv="strip", angle=60)


def loft_z(prof, z0, z1, round_, node="", mat="brass", step=.04, name=None):
    """a closed section [(x, y)] carried along Z from z0 to z1, its two ends rounded by `round_`: a mattress, cut into slices so that it can bend"""
    cx = sum(p[0] for p in prof) / len(prof)
    cy = sum(p[1] for p in prof) / len(prof)
    hx = max(abs(p[0] - cx) for p in prof)
    hy = max(abs(p[1] - cy) for p in prof)
    n = max(2, int((z1 - z0 - 2 * round_) / step))
    ends = [(round_ * (1 - math.cos(t)), round_ * (1 - math.sin(t))) for t in (0, .35, .75, 1.15, math.pi / 2)]
    slices = [(z0 + e, i) for e, i in ends] + [(z0 + round_ + (z1 - z0 - 2 * round_) * k / n, 0) for k in range(1, n)] + [(z1 - e, i) for e, i in reversed(ends)]
    bm = bmesh.new()
    rings = [[bm.verts.new((cx + (x - cx) * (1 - i / hx), cy + (y - cy) * (1 - i / hy), z)) for x, y in prof] for z, i in slices]
    m = len(prof)
    for a, b in zip(rings, rings[1:]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return S._add(S._from_bm(bm), node, mat, angle=50)


def rounded(hx, hy, r, cy=0.0, n=6, flat=1):
    """the outline of a rounded rectangle, counter-clockwise, for loft_z"""
    out = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((sx * (hx - r) + r * math.cos(a), cy + sy * (hy - r) + r * math.sin(a)))
    return out


SCREWS = [0]


def screw(at, r=.004, node="", mat="steel", axis="Z", turn=20):
    """a slotted screw with a name of its own: many slots under one name would read as one flat sheet"""
    SCREWS[0] += 1
    with S.part(name=f"screw {SCREWS[0]}"):
        S.screw(at, r, node, mat, axis, turn)


def bounds():
    """the box of everything built so far (engine frame)"""
    lo, hi = V((9, 9, 9)), V((-9, -9, -9))
    for ob, *_ in S.PARTS:
        for p in ob.data.vertices:
            for i in range(3):
                lo[i], hi[i] = min(lo[i], p.co[i]), max(hi[i], p.co[i])
    print("PACK box", [round(v, 3) for v in lo], [round(v, 3) for v in hi])


def shell(rings, node="", mat="brass", uv="box"):
    """closed rings of the same count, joined in turn, both ends capped: dishes and trays go out along the outside and come back along the inside"""
    bm = bmesh.new()
    R = [[bm.verts.new(p) for p in ring_] for ring_ in rings]
    m = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(m):
            bm.faces.new([a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]])
    bm.faces.new(R[0])
    bm.faces.new(R[-1][::-1])
    return S._add(S._from_bm(bm), node, mat, angle=50, uv=uv)
