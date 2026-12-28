"""rocket_kit.py: shapes shared by the parts of rocket (rocket*.py): thick walls of revolution about an upright axis with an opening cut in them and the leaf that fills it, ribs, bolt heads, pipes, flanges.
Stations: st(s) turns metres above the nozzle plane into the model's height. az = degrees round the axis, 0 = +X, 90 = +Z (the side that faces the camera)."""
import math

import bmesh
import bpy
import shapes as S
import ward_parts as P
from mathutils import Vector

PI, RAD = math.pi, math.pi / 180
V = Vector
DECK, Y0 = 8.23, 8.85   # top of the launch stand; the plane of the nozzle mouths


def st(s):
    return Y0 + s


def pol(r, y, az, c=(0, 0)):
    return (c[0] + r * math.cos(az * RAD), y, c[1] + r * math.sin(az * RAD))


def mesh(bm):
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def sheets(L, node, mat, uv="box"):
    """[(rows of points, look(centre) -> the way its faces look[, rows of uv])] in one mesh; sheets do not share points: an edge between two stays sharp"""
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap") if uv == "strip" else None
    for q in L:
        rows, look, uvs = q[0], q[1], q[2] if len(q) > 2 else None
        A = [[bm.verts.new(p) for p in r] for r in rows]
        for i in range(len(A) - 1):
            for j in range(len(A[0]) - 1):
                k = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                pts = []
                for a, b in k:
                    if not any((A[a][b].co - p[0].co).length < 1e-5 for p in pts):
                        pts.append((A[a][b], (a, b)))
                if len(pts) < 3:
                    continue
                f = bm.faces.new([p[0] for p in pts])
                if lay and uvs:
                    for lp, (_, (a, b)) in zip(f.loops, pts):
                        lp[lay].uv = uvs[a][b]
                f.normal_update()
                if f.normal.dot(V(look(f.calc_center_median()))) < 0:
                    f.normal_flip()
        if len(q) <= 3 and all((V(r[0]) - V(r[-1])).length < 1e-5 for r in rows):   # closed round: join the seam, or its shading breaks
            bmesh.ops.remove_doubles(bm, verts=[v for r in A for v in (r[0], r[-1])], dist=1e-5)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    return S._add(mesh(bm), node, mat, uv=uv)


def span(r, cut):
    """the azimuths a wall runs between at radius r. cut: None = all round | ('arc', a0, a1) | ('gap', w, az) = open w to each side of az | ('leaf', w, az) = what fills such a gap"""
    if cut is None:
        return 0, 360
    if cut[0] == "arc":
        return cut[1], cut[2]
    if cut[0] == "between":     # from the far side of the opening (w, az) to the near side of the next one
        return cut[2] + math.degrees(math.asin(cut[1] / r)), cut[4] - math.degrees(math.asin(cut[3] / r))
    a = math.degrees(math.asin(min(1, cut[1] / max(r, 1e-6))))
    return (cut[2] + a, cut[2] + 360 - a) if cut[0] == "gap" else (cut[2] - a, cut[2] + a)


def wall(out, inn, node, mat, mat_in=None, mat_rim=None, cut=None, n=96, c=(0, 0), ends=(1, 1)):
    """a thick wall turned about the upright axis at c = (x, z): out and inn are [(radius, height)] of the same count, from below upwards; ends: close it below, above"""
    big = span(max(p[0] for p in out), cut)
    n = seg_for(max(p[0] for p in out), n)
    m = max(2, round(n * (big[1] - big[0]) / 360))

    def rows(L):
        R = []
        for r, y in L:
            a0, a1 = span(r, cut)
            R.append([pol(r, y, a0 + (a1 - a0) * i / m, c) for i in range(m + 1)])
        return R
    A, B = rows(out), rows(inn)
    cy = sum(y for _, y in out) / len(out)

    def look(sign):
        def f(p):
            ax = V((p.x - c[0], 0, p.z - c[1]))
            i = min(range(len(out) - 1), key=lambda i: abs((out[i][1] + out[i + 1][1]) / 2 - p.y) + abs((out[i][0] + out[i + 1][0]) / 2 - ax.length))
            dr, dy = out[i + 1][0] - out[i][0], out[i + 1][1] - out[i][1]
            u = ax.normalized() if ax.length > 1e-6 else V((1, 0, 0))
            m = V((dy * u.x, -dr, dy * u.z))
            q = V(((out[i][0] - inn[i][0]) * u.x, out[i][1] - inn[i][1], (out[i][0] - inn[i][0]) * u.z))
            return m * sign * (1 if m.dot(q) >= 0 else -1)
        return f
    obs = [sheets([(A, look(1))], node, mat), sheets([(B, look(-1))], node, mat_in or mat)]
    rim = []
    for k, i, d in ((0, 0, -1), (1, -1, 1)):
        if ends[k] and (V(A[i][0]) - V(B[i][0])).length > 1e-4:
            t = V((0, out[i][1] - out[i + (1 if i == 0 else -1)][1], 0))
            t = V((0, d, 0)) if abs(t.y) < 1e-6 else t
            rim.append(([A[i], B[i]], lambda p, t=t: t))
    if cut:
        for j, s in ((0, -1), (-1, 1)):
            a = [r[j] for r in A]
            b = [r[j] for r in B]
            q = V(A[len(A) // 2][j]) - V(A[len(A) // 2][1 if j == 0 else -2])
            rim.append(([a, b], lambda p, q=q: q))
    if rim:
        obs.append(sheets(rim, node, mat_rim or mat))
    return obs


def holed(out_r, y0, y1, t, hole, node, mat, mat_in=None, mat_rim=None, n=96, c=(0, 0), step=1.1, ends=(1, 1)):
    """an upright wall with one opening: out_r(y) its outer radius, t its thickness, hole = (y0, y1, half width, az)"""
    h0, h1, w, az = hole
    L = lambda a, b: [(out_r(y), y) for y in ys(a, b, step)]
    I = lambda a, b: [(out_r(y) - t, y) for y in ys(a, b, step)]
    if h0 - y0 > .01:
        wall(L(y0, h0), I(y0, h0), node, mat, mat_in, mat_rim, None, n, c, (ends[0], 0))
        shelf(out_r(h0), t, h0, w, az, 1, node, mat_rim or mat, c)
    wall(L(h0, h1), I(h0, h1), node, mat, mat_in, mat_rim, ("gap", w, az), n, c, (0, 0))
    if y1 - h1 > .01:
        wall(L(h1, y1), I(h1, y1), node, mat, mat_in, mat_rim, None, n, c, (0, ends[1]))
        shelf(out_r(h1), t, h1, w, az, -1, node, mat_rim or mat, c)


def shelf(r, t, y, w, az, up, node, mat, c=(0, 0)):
    """the sill or the head of an opening"""
    m = 10
    row = lambda q: [pol(q, y, span(q, ("leaf", w, az))[0] + (span(q, ("leaf", w, az))[1] - span(q, ("leaf", w, az))[0]) * i / m, c) for i in range(m + 1)]
    return sheets([([row(r), row(r - t)], lambda p: V((0, up, 0)))], node, mat)


def leaf(out_r, y0, y1, t, w, az, node, mat, mat_in=None, mat_rim=None, gap=.004, n=96, c=(0, 0), step=1.1):
    y0, y1 = y0 + gap, y1 - gap
    return wall([(out_r(y), y) for y in ys(y0, y1, step)], [(out_r(y) - t, y) for y in ys(y0, y1, step)], node, mat, mat_in, mat_rim, ("leaf", w - gap, az), n, c)


def ys(a, b, step=1.1):
    m = max(1, math.ceil((b - a) / step - 1e-6))
    return [a + (b - a) * i / m for i in range(m + 1)]


def ribs(r, azs, y0, y1, deep, wide, node, mat, c=(0, 0), out=1):
    """upright stringers on a wall: r a number or r(y); out = -1: on its inside"""
    rf = r if callable(r) else (lambda y: r)
    bm = bmesh.new()
    for az in azs:
        u, t = V(pol(1, 0, az)), V(pol(1, 0, az + 90))
        q = [[bm.verts.new(V((c[0], y, c[1])) + u * (rf(y) + out * d) + t * e * k) for d, e, k in ((-.004, -wide / 2, 1), (deep, -wide / 2, .7), (deep, wide / 2, .7), (-.004, wide / 2, 1))] for y in (y0, y1)]
        for i in range(3):
            f = bm.faces.new([q[0][i], q[0][i + 1], q[1][i + 1], q[1][i]])
            f.normal_update()
            if f.normal.dot([-t, u * out, t][i]) < 0:
                f.normal_flip()
        for e, up in ((0, -1), (1, 1)):
            f = bm.faces.new(q[e])
            f.normal_update()
            if f.normal.y * up < 0:
                f.normal_flip()
    ob = S._add(mesh(bm), node, mat, smooth=False)
    return ob


def hoop(r, y, h, d, node, mat, c=(0, 0), n=96, out=1):
    """a band round a wall: stands d proud of radius r, h high; its back lies in the wall and is left out"""
    a, b = (r - .004, r + d) if out > 0 else (r + .004, r - d)
    n = seg_for(r, n)
    R = lambda q, v: [pol(q, v, 360 * i / n, c) for i in range(n + 1)]
    ax = lambda p: V((p.x - c[0], 0, p.z - c[1])) * (1 if out > 0 else -1)
    e = .2 * min(h, d) if min(h, d) > .05 else 0
    y0, y1 = y - h / 2, y + h / 2
    L = [([R(a, y0), R(b - e * (1 if out > 0 else -1), y0)], lambda p: V((0, -1, 0))), ([R(b, y0 + e), R(b, y1 - e)], ax), ([R(b - e * (1 if out > 0 else -1), y1), R(a, y1)], lambda p: V((0, 1, 0)))]
    if e:
        L += [([R(b - e * (1 if out > 0 else -1), y0), R(b, y0 + e)], lambda p: ax(p).normalized() + V((0, -1, 0))), ([R(b, y1 - e), R(b - e * (1 if out > 0 else -1), y1)], lambda p: ax(p).normalized() + V((0, 1, 0)))]
    return sheets(L, node, mat)


def heads(L, r, node, mat="steel", h=.5, n=6):
    """bolt and rivet heads: [(point, outward normal)] in one mesh"""
    bm = bmesh.new()
    for at, nn in L:
        nn, at = V(nn).normalized(), V(at)
        u = nn.orthogonal().normalized()
        w = nn.cross(u)
        R = [[bm.verts.new(at + (u * math.cos(k * 2 * PI / n) + w * math.sin(k * 2 * PI / n)) * r * q + nn * r * e) for k in range(n)] for q, e in ((1, -.1), (.8, h))]
        for k in range(n):
            bm.faces.new([R[0][k], R[0][(k + 1) % n], R[1][(k + 1) % n], R[1][k]])
        bm.faces.new(R[1])
    return S._add(S._from_bm(bm), node, mat)


def round_heads(r, y, m, node, mat="steel", size=.014, c=(0, 0), off=0):
    return heads([(pol(r, y, off + 360 * i / m, c), pol(1, 0, off + 360 * i / m)) for i in range(m)], size, node, mat)


def pipe(pts, r, node, mat="steel", bend=.08, seg=12, n=4):
    return sweep(P.path(pts, bend, n), r, node, mat, seg)


def flange(at, r, t, node, mat="steel", axis="Y", bolts=6, seg=24):
    lathe([(0, -t / 2), (r - .003, -t / 2), (r, -t / 2 + .003), (r, t / 2 - .003), (r - .003, t / 2), (0, t / 2)], at, node, mat, axis, seg)
    d = {"X": V((1, 0, 0)), "Y": V((0, 1, 0)), "Z": V((0, 0, 1))}[axis]
    u = d.orthogonal().normalized()
    w = d.cross(u)
    if bolts:
        heads([(V(at) + (u * math.cos(k * 2 * PI / bolts) + w * math.sin(k * 2 * PI / bolts)) * r * .84 + d * t / 2, d) for k in range(bolts)], r * .07, node, mat)


def ball(r, at, node, mat, seg=28, squash=1.0, axis="Y"):
    seg = min(seg, 14 if r < .2 else 18)
    m = max(6, seg // 2)
    return lathe([(max(0, r * math.sin(PI * i / m)) if 0 < i < m else 0, -r * squash * math.cos(PI * i / m)) for i in range(m + 1)], at, node, mat, axis, seg)


def bell(pr, t, at, node, mat, mat_in=None, seg=64, bands=(), tilt=None):
    """an engine nozzle: pr = [(radius, height)] of its inside from the mouth up to the throat; bands = heights with a stiffening ring"""
    out = [(r + t, y) for r, y in pr]
    c = (at[0], at[2])
    L = [(r, y + at[1]) for r, y in out]
    wall(L, [(r, y + at[1]) for r, y in pr], node, mat, mat_in or mat, None, None, seg, c, (1, 1))
    for y in bands:
        r = next(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) for a, b in zip(out, out[1:]) if min(a[1], b[1]) <= y <= max(a[1], b[1]))
        hoop(r - .002, y + at[1], .05, .022, node, mat, c, seg)


def nozzle(mouth, throat, length, m=9):
    """the inside line of a bell nozzle from its mouth upwards"""
    return [(throat + (mouth - throat) * (1 - (i / m) ** 1.75) ** 1.0, length * i / m) for i in range(m + 1)]


def patch(r, y0, y1, w, az, node, mat, c=(0, 0), m=8, k=3, d=.006):
    """a painted field on a round wall: u from left to right as seen from outside, v from below"""
    rows, uvs = [], []
    a = math.degrees(math.asin(w / r))
    for j in range(k + 1):
        rows.append([pol(r + d, y0 + (y1 - y0) * j / k, az + a - 2 * a * i / m, c) for i in range(m + 1)])
        uvs.append([(i / m, j / k) for i in range(m + 1)])
    return sheets([(rows, lambda p: V((p.x - c[0], 0, p.z - c[1])), uvs)], node, mat, uv="strip")


def band(out_r, y0, y1, t, gaps, node, mat, mat_in=None, mat_rim=None, n=96, c=(0, 0), step=1.1, ends=(0, 0)):
    """a belt of wall with several openings of its whole height: gaps = [(half width, az)] going round"""
    L, I = [(out_r(y), y) for y in ys(y0, y1, step)], [(out_r(y) - t, y) for y in ys(y0, y1, step)]
    for i, (w, a) in enumerate(gaps):
        w2, a2 = gaps[(i + 1) % len(gaps)]
        wall(L, I, node, mat, mat_in, mat_rim, ("between", w, a, w2, a2 + (360 if i == len(gaps) - 1 else 0)), n, c, ends)
        shelf(out_r(y0), t, y0, w, a, 1, node, mat_rim or mat, c)
        shelf(out_r(y1), t, y1, w, a, -1, node, mat_rim or mat, c)


def painted_wall(out, inn, node, mats, mat_in, k, n=96, off=0.0):
    """a whole wall whose outside is painted in k upright fields, the colours taking turns"""
    look = lambda p: V((p.x, 0, p.z))
    for m, mat in enumerate(mats):
        S_ = []
        for j in range(m, k, len(mats)):
            a0, a1, q = off + 360 * j / k, off + 360 * (j + 1) / k, max(1, n // k)
            S_.append(([[pol(r, y, a0 + (a1 - a0) * i / q) for i in range(q + 1)] for r, y in out], look))
        sheets(S_, node, mat)
    R = [[pol(r, y, 360 * i / n) for i in range(n + 1)] for r, y in inn]
    O = [[pol(r, y, 360 * i / n) for i in range(n + 1)] for r, y in out]
    sheets([(R, lambda p: V((-p.x, 0, -p.z)))], node, mat_in)
    sheets([([O[0], R[0]], lambda p: V((0, -1, 0))), ([O[-1], R[-1]], lambda p: V((0, 1, 0)))], node, "alu")


def dome(r, h, y0, up, t, m=9):
    """the lines of a rounded tank end: (outside, inside) from its rim, always from below upwards"""
    L = [((r - q) * math.cos(PI / 2 * i / m) if i < m else 0, y0 + up * (h - q) * math.sin(PI / 2 * i / m)) for q in (0, t) for i in range(m + 1)]
    a, b = L[:m + 1], L[m + 1:]
    return (a, b) if up > 0 else (a[::-1], b[::-1])


def frame(out_r, t, y0, y1, w, az, node, mat, lap=.05, d=.02, c=(0, 0), step=1.1, give=0):
    """the stop a leaf shuts against: a flat border behind the gap, inside the wall; give = how much deeper it lies on the hinge side, where the leaf's inner edge swings in"""
    o0 = lambda y: out_r(y) - t - .003
    for s in (-1, 1):
        o = (lambda y: o0(y) - give) if s > 0 else o0
        def az_(r, k, s=s):
            return az + s * math.degrees(math.asin((w + k) / r))
        for L in [ys(y0 - lap, y1 + lap, step)]:
            rows = [[pol(o(y) - q, y, az_(o(y) - q, k), c) for q, k in ((0, -lap), (0, lap), (d, lap), (d, -lap), (0, -lap))] for y in L]
            u, tg = V(pol(1, 0, az)), V(pol(1, 0, az + 90))
            sheets([([[r[i], r[i + 1]] for r in rows], lambda p, i=i, u=u, tg=tg, s=s: [u, tg * s, -u, tg * -s][i]) for i in range(4)] + [([rows[0][0:2], rows[0][3:1:-1]], lambda p: V((0, -1, 0))), ([rows[-1][0:2], rows[-1][3:1:-1]], lambda p: V((0, 1, 0)))], node, mat)
    o = o0
    for y, e in ((y0, 1), (y1, -1)):
        a, b = y - lap, y + lap
        wall([(o(a), a), (o(b), b)], [(o(a) - d, a), (o(b) - d, b)], node, mat, cut=("leaf", w - lap - .75 * give, az - math.degrees(.75 * give / o(y))), n=96, c=c)


def cyl(r, h, at, node, mat="steel", axis="Y", seg=20, bevel=.004, rot=None):
    """a round block with one small chamfer: the rocket has hundreds of them, S.cyl's rounded rims cost six times as much"""
    b = min(bevel, .3 * h, .3 * r)
    if not b:
        return lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], at, node, mat, axis, seg, 0, rot)
    return lathe([(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2), (0, h / 2)], at, node, mat, axis, seg, 0, rot)


def box(w, h, d, at, node, mat, bevel=.004, rot=None, seg=1):
    return S.box(w, h, d, at, node, mat, bevel, rot, seg)


def sweep(pts, r, node, mat="steel", seg=0, closed=False, **k):
    """a round bar with as many sides as its thickness needs"""
    q = max(r) if isinstance(r, (list, tuple)) else r
    return P.sweep(pts, r, node, mat, 5 if q < .018 else 6 if q < .03 else 8 if q < .06 else 10 if q < .1 else 12, closed, **k)


def seg_for(r, seg):
    """as many corners as a round part of this size needs, never more than asked for"""
    return min(seg, 8 if r < .03 else 10 if r < .08 else 14 if r < .2 else 20 if r < .5 else 32 if r < 1 else 60 if r < 2.2 else 84)


def lathe(pr, at, node, mat, axis="Y", seg=40, bevel=0, rot=None, uv="box"):
    return S.lathe(pr, at, node, mat, axis, seg_for(max(r for r, _ in pr), seg), bevel, rot, uv)


def hinge_axis(r, w, out, c=(0, 0)):
    """where the hinge of a leaf in the +Z side of a round wall lies: (x, z) of its axis, out metres off the skin at the leaf's left edge, and the direction along the skin"""
    z = math.sqrt(r * r - w * w)
    n, t = (-w / r, z / r), (z / r, w / r)
    return (c[0] - w + n[0] * out, c[1] + z + n[1] * out), n, t


def hinge(ax, n, t, levels, half, rod, out, node, mat="steel", long=.10):
    """rods on the hinge line itself, each with a strap that runs from it onto the leaf"""
    a = math.degrees(math.atan2(t[1], t[0]))
    for y in levels:
        sweep([(ax[0], y - half, ax[1]), (ax[0], y + half, ax[1])], rod, node, mat, 12)
        k = long / 2
        box(long, half * 1.5, .010, (ax[0] + t[0] * k - n[0] * (out - .008), y, ax[1] + t[1] * k - n[1] * (out - .008)), node, mat, .003, rot=[("Y", -a)])
