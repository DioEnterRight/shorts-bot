"""log_raft.py: a flat raft of nine round logs with their bark, uneven lengths and thickness, sawn ends with their rings, three cross poles roped down to eight of them, the ninth loose (its own node), a punting pole lying on
top. Logs run along X. Output log_raft_mesh.js; module lib/en/props/log_raft.js."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S
import ward_parts as P
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
g = random.Random(12)
DIA = [.200, .214, .202, .216, .208, .204, .212, .198, .206]      # from the back edge to the front one; the last is the loose log
LEN = [2.46, 2.56, 2.40, 2.60, 2.50, 2.38, 2.55, 2.44, 2.36]
OFF = [.02, .012, -.05, 0, .03, -.06, .015, .04, .03]
RR = .0075
TOP = .214      # the eight roped logs hang from the straight cross poles: their tops in one line, the thickest touching the ground, the thinner ones up to 2 cm over it


def mesh(bm):
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def cap(ring, out, axis, name, node=""):
    """a sawn end over a ring of points: a rim of bark and the pale wood with its rings; `out` = the way it faces (a vector), `axis` = 0 for a trunk along X, 2 for a pole along Z"""
    n = len(ring)
    c = sum(ring, Vector()) / n
    r = max((p - c).length for p in ring)
    other = 2 if axis == 0 else 0
    for mat, k0, k1, lift in (("barkend", 1.0, .86, 0.0), ("endgrain", .86, 0.0, .004)):
        bm = bmesh.new()
        a = [bm.verts.new(c + (p - c) * k0 + out * (lift if k0 < 1 else 0)) for p in ring]
        if k1 > 0:
            b = [bm.verts.new(c + (p - c) * k1 + out * .004) for p in ring]
            faces = [bm.faces.new([a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]]) for j in range(n)]
        else:
            mid = bm.verts.new(c + out * .006)
            faces = [bm.faces.new([a[j], a[(j + 1) % n], mid]) for j in range(n)]
        for f in faces:
            f.normal_update()
            if f.normal.dot(out) < 0:
                f.normal_flip()
        with S.part(name=f"{name} end" if mat == "endgrain" else f"{name} rim", longest=.3):
            S._add(mesh(bm), node, mat, uv=("plane", other, c[other] - r * 1.1, c[other] + r * 1.1, 1, c.y - r * 1.1, c.y + r * 1.1), smooth=False)


SKIN = []      # per log: f(x, angle) → the bark's radius there, so that a rope can lie on it


def log(x0, x1, y, z, r, name, node="", seed=1, taper=.10, bumps=1.0):
    """a trunk along X: bark as its own picture round (u) and along (v), sawn ends of pale wood with a rim of bark"""
    n, m = 40, max(12, int((x1 - x0) / .035))
    knots = [(g.random() * (x1 - x0), g.random() * 6.28, .016 + g.random() * .016) for _ in range(int((x1 - x0) * 1.6))]

    def skin(x, a):
        rr = r * (1 - taper * ((x - x0) / (x1 - x0) - .5))
        q = Vector((math.cos(a) * 2.6, math.sin(a) * 2.6, x * 2.2 + seed * 7))
        h = bumps * (.0040 * noise.noise(q) + .0020 * noise.noise(Vector((math.cos(a) * 9, math.sin(a) * 9, x * 5 + seed))) - .0035 * max(0, .2 - abs(noise.noise(Vector((math.cos(a) * 7, math.sin(a) * 7, x * 1.3 + seed))))) * 4)
        for kx, ka, ks in knots:
            d = math.hypot(x - x0 - kx, ((a - ka + math.pi) % (2 * math.pi) - math.pi) * r)
            if d < ks:
                h += bumps * .009 * (1 - (d / ks) ** 2)
        return rr + h
    SKIN.append(skin)
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings = []
    for i in range(m + 1):
        x = x0 + (x1 - x0) * i / m
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n
            rr = skin(x, a)
            ring.append(bm.verts.new((x, y + rr * math.sin(a), z + rr * math.cos(a))))
        rings.append(ring)
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(n):
            k = (j + 1) % n
            f = bm.faces.new([a[j], b[j], b[k], a[k]])
            u0, u1 = j / n, (j + 1) / n      # once round: the furrows as broad as they are long
            v0, v1 = (x0 + (x1 - x0) * i / m) / .8 + seed * .31, (x0 + (x1 - x0) * (i + 1) / m) / .8 + seed * .31
            for lp, uv in zip(f.loops, [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]):
                lp[lay].uv = uv
    ends = [[v.co.copy() for v in rings[0]], [v.co.copy() for v in rings[-1]]]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with S.part(name=name, longest=.3):
        S._add(mesh(bm), node, "bark", angle=65, uv="strip")
    cap(ends[0], Vector((-1, 0, 0)), 0, name, node)
    cap(ends[1], Vector((1, 0, 0)), 0, name, node)


# the logs side by side on the ground; the loose one has a little more room
z = -.900
Z = []
for i, d in enumerate(DIA):
    gap = .010 if i >= 7 else .003
    z += (gap if i else 0)
    Z.append(z + d / 2)
    z += d
K = 1.800 / (z + .900)
Z = [-.900 + (v + .900) * K for v in Z]
for i, (d, ln, off, zc) in enumerate(zip(DIA, LEN, OFF, Z)):
    loose = i == 8
    node = S.node("loose log", (off, d / 2 - .004, zc)) if loose else ""
    log(off - ln / 2, off + ln / 2, d / 2 - .004 if loose else TOP - d / 2 + .002, zc, d / 2 - (.006 if loose else .002), "loose log" if loose else f"log {i + 1}", node, i + 1, taper=.06, bumps=.7 if loose else 1.0)

PR = .050
SINK = .008      # how deep a cross pole beds itself into the bark
XS = (-.92, .04, .94)


def yc(i):
    return TOP - DIA[i] / 2 + .002      # a log's middle line (the eight roped ones)


def height(k):
    """the cross pole's middle line over z: a straight trunk, level, bedded SINK deep into the mean of the log tops it lies on"""
    tops = [yc(i) + SKIN[i](XS[k], math.pi / 2) for i in range(8)]
    y = sum(tops) / 8 + PR - .004 - SINK
    print("cross pole", k + 1, "under side", round(y - PR + .004, 4), "log tops", round(min(tops), 4), round(max(tops), 4), "loose", round(DIA[8] / 2 - .004 + SKIN[8](XS[k], math.pi / 2), 4))
    return lambda z: y


def thick(k, z):
    return PR * (1 - .08 * ((z + .897) / 1.794 - .5)) - .004 + .0015 * noise.noise(Vector((z * 9, k, 3)))


HT = [height(k) for k in range(3)]
for k, x in enumerate(XS):
    n, seg = 90, 24
    z0, z1 = -.897, .897
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings = []
    for i in range(n + 1):
        zz = z0 + (z1 - z0) * i / n
        rr = thick(k, zz)
        rings.append([bm.verts.new((x + rr * math.cos(2 * math.pi * j / seg), HT[k](zz) + rr * math.sin(2 * math.pi * j / seg), zz)) for j in range(seg)])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(seg):
            f = bm.faces.new([a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]])
            for lp, uv in zip(f.loops, [(j / seg, i / n * 2.2), ((j + 1) / seg, i / n * 2.2), ((j + 1) / seg, (i + 1) / n * 2.2), (j / seg, (i + 1) / n * 2.2)]):
                lp[lay].uv = uv
    ends = [[v.co.copy() for v in rings[0]], [v.co.copy() for v in rings[-1]]]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with S.part(name=f"cross pole {k + 1}", longest=.3):
        S._add(mesh(bm), "", "bark", angle=65, uv="strip")
    cap(ends[0], Vector((0, 0, -1)), 2, f"cross pole {k + 1}")
    cap(ends[1], Vector((0, 0, 1)), 2, f"cross pole {k + 1}")

    # the lashing of each crossing: four taut turns down on the log, over the pole and down on the log again, two each way, so that they make an X; a knot on top, two short ends lying down the pole
    for i in range(8):
        zc, cy, skin = Z[i], yc(i), SKIN[i]

        def on_log(xx, s, th):
            if i == 7 and s < 0:
                th = min(th, 1.1)      # beside the loose log the rope stays on its own log, so that the loose one can be drawn past
            a = math.pi / 2 + s * th
            r = skin(xx, a) + RR * .7
            return (xx, cy + r * math.sin(a), zc + r * math.cos(a))

        def on_pole(phi, zz, lift=0.0):
            R = thick(k, zz) + RR * .7 + lift
            return (x + R * math.cos(phi), HT[k](zz) + R * math.sin(phi), zz)
        r0 = DIA[i] / 2 - .002
        with S.part(name=f"lashing {k + 1}", longest=.3):
            order = 0
            for n_, (B, extra) in enumerate(((.020, .011), (.038, .024))):
                for s in (-1, 1):
                    A = thick(k, zc) + extra
                    thB = math.asin(B / r0)      # up out of the groove between two logs, over this log's shoulder, tight to the pole's side and over it
                    pts = [on_log(x - A - .006 * s, s, 1.45 + (thB - 1.45) * q / 8) for q in range(9)]
                    for q in range(17):
                        phi = math.radians(172 - (172 - 8) * q / 16)
                        zz = zc - s * B + 2 * s * B * q / 16
                        bump = RR * .72 * order * math.exp(-((q - 8) / 2.6) ** 2) if order else 0
                        pts.append(on_pole(phi, zz, bump))
                    pts += [on_log(x + A + .006 * s, -s, thB + (1.45 - thB) * q / 8) for q in range(9)]
                    P.sweep(pts, RR, "", "rope", 7, uv="strip")
                    order += 1
            # the knot and its two ends
            top = HT[k](zc) + thick(k, zc) + RR * 3.9      # it sits on the crossing turns
            P.sweep([(x + .013 * math.cos(t), top + .005 * math.sin(2 * t), zc + .011 * math.sin(t)) for t in [2 * math.pi * q / 14 for q in range(15)]], RR * .95, "", "rope", 7, uv="strip")
            for e, zz in ((1, zc + .012), (-1, zc - .012)):
                tail = [(x + .006, top - .002, zz)] + [on_pole(math.radians(90 - 82 * q / 6 if e > 0 else 90 + 82 * q / 6), zz + e * .012 * q / 6, RR * .9 * (1 - q / 6)) for q in range(1, 7)]
                tail.append((tail[-1][0] + .004 * e, tail[-1][1] - .026, tail[-1][2] + .006 * e))
                P.sweep(tail, [RR * .9] * (len(tail) - 1) + [RR * .5], "", "rope", 7, uv="strip")

# the punting pole, thrown down slantwise on two cross poles (between the lashings), its handle end out over the front logs, where a hand on the bank can take it
PY = HT[0](0) + thick(0, 0) + .0225      # it lies on the cross poles
Z0P, Z1P = (Z[1] + Z[2]) / 2, (Z[7] + Z[8]) / 2      # where it crosses the first and the middle cross pole
SL = (Z1P - Z0P) / (XS[1] - XS[0])


def pz(x):
    return Z0P + SL * (x - XS[0])


XA, XB = -1.19, .20
with S.part(name="punt pole", longest=.25):
    node = S.node("punt pole", ((XA + XB) / 2, PY, pz((XA + XB) / 2)))
    P.sweep([(XA + (XB - XA) * i / 40, PY, pz(XA + (XB - XA) * i / 40)) for i in range(41)], [.024 - .004 * i / 40 for i in range(41)], node, "polewood", 16, uv="strip")
print("punt pole y", round(PY, 3), "grip z", round(pz(.14), 3))
S.write(OUT / "log_raft_mesh.js", longest=.3, reach=.12, rays=10)
