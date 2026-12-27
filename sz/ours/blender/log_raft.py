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
DIA = [.190, .212, .180, .218, .200, .188, .206, .176, .196]      # from the back edge to the front one; the last is the loose log
LEN = [2.46, 2.56, 2.40, 2.60, 2.50, 2.38, 2.55, 2.44, 2.36]
OFF = [.02, .012, -.05, 0, .03, -.06, .015, .04, .03]
RR = .011


def mesh(bm):
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    return me


def log(x0, x1, y, z, r, name, node="", seed=1, taper=.10, bumps=1.0):
    """a trunk along X: bark as its own picture round (u) and along (v), sawn ends of pale wood with a rim of bark"""
    n, m = 40, max(12, int((x1 - x0) / .035))
    knots = [(g.random() * (x1 - x0), g.random() * 6.28, .016 + g.random() * .016) for _ in range(int((x1 - x0) * 1.6))]
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings = []
    for i in range(m + 1):
        x = x0 + (x1 - x0) * i / m
        rr = r * (1 - taper * (i / m - .5))
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n
            q = Vector((math.cos(a) * 2.6, math.sin(a) * 2.6, x * 2.2 + seed * 7))
            h = bumps * (.0046 * noise.noise(q) + .0026 * noise.noise(Vector((math.cos(a) * 9, math.sin(a) * 9, x * 5 + seed))) - .004 * max(0, .2 - abs(noise.noise(Vector((math.cos(a) * 7, math.sin(a) * 7, x * 1.3 + seed))))) * 4)
            for kx, ka, ks in knots:
                d = math.hypot(x - x0 - kx, ((a - ka + math.pi) % (2 * math.pi) - math.pi) * r)
                if d < ks:
                    h += bumps * .011 * (1 - (d / ks) ** 2)
            ring.append(bm.verts.new((x, y + (rr + h) * math.sin(a), z + (rr + h) * math.cos(a))))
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
    for e, (ring, out) in enumerate(zip(ends, (-1, 1))):
        cx = ring[0].x
        for mat, k0, k1, lift in (("barkend", 1.0, .88, 0.0), ("endgrain", .88, 0.0, .004)):
            bm = bmesh.new()
            c = Vector((cx, sum(p.y for p in ring) / n, sum(p.z for p in ring) / n))
            a = [bm.verts.new(c + (p - c) * k0 + Vector((out * (lift if k0 < 1 else 0), 0, 0))) for p in ring]
            if k1 > 0:
                b = [bm.verts.new(c + (p - c) * k1 + Vector((out * .004, 0, 0))) for p in ring]
                for j in range(n):
                    k = (j + 1) % n
                    q = [a[j], a[k], b[k], b[j]]
                    bm.faces.new(q if out < 0 else q[::-1])
            else:
                mid = bm.verts.new(c + Vector((out * .006, 0, 0)))
                for j in range(n):
                    t = [a[j], a[(j + 1) % n], mid]
                    bm.faces.new(t if out < 0 else t[::-1])
            with S.part(name=f"{name} end" if mat == "endgrain" else f"{name} rim", longest=.3):
                S._add(mesh(bm), node, mat, uv=("plane", 2, c.z - r * 1.1, c.z + r * 1.1, 1, c.y - r * 1.1, c.y + r * 1.1), smooth=False)


# the logs side by side on the ground; the loose one has a little more room
z = -.900
Z = []
for i, d in enumerate(DIA):
    gap = .016 if i >= 7 else .005
    z += (gap if i else 0)
    Z.append(z + d / 2)
    z += d
K = 1.800 / (z + .900)
Z = [-.900 + (v + .900) * K for v in Z]
for i, (d, ln, off, zc) in enumerate(zip(DIA, LEN, OFF, Z)):
    loose = i == 8
    node = S.node("loose log", (off, d / 2, zc)) if loose else ""
    log(off - ln / 2, off + ln / 2, d / 2 + .006, zc, d / 2 - (.006 if loose else .002), "loose log" if loose else f"log {i + 1}", node, i + 1, bumps=.7 if loose else 1.0)

TOP = max(DIA) + .008      # the cross poles lie on the thickest log
PR = .044
POLE_Y = TOP + PR
for k, x in enumerate((-.92, .04, .94)):
    n, seg = 60, 20
    z0, z1 = -.897, .897
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("UVMap")
    rings = []
    for i in range(n + 1):
        zz = z0 + (z1 - z0) * i / n
        rr = PR * (1 - .08 * (i / n - .5)) - .004
        rings.append([bm.verts.new((x + (rr + .0025 * noise.noise(Vector((j, zz * 7, k)))) * math.cos(2 * math.pi * j / seg), POLE_Y + .004 * noise.noise(Vector((zz * 3, k, 0))) + (rr + .0025 * noise.noise(Vector((j * 2, zz * 9, k)))) * math.sin(2 * math.pi * j / seg), zz)) for j in range(seg)])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(seg):
            f = bm.faces.new([a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]])
            for lp, uv in zip(f.loops, [(j / seg, i / n * 2.2), ((j + 1) / seg, i / n * 2.2), ((j + 1) / seg, (i + 1) / n * 2.2), (j / seg, (i + 1) / n * 2.2)]):
                lp[lay].uv = uv
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with S.part(name=f"cross pole {k + 1}", longest=.3):
        S._add(mesh(bm), "", "bark", angle=65, uv="strip")
    # the rope: two crossing turns hugging the pole, their ends going down into the log under them
    for i in range(8):
        zc, r = Z[i], DIA[i] / 2
        half = min(.050, r * .55)
        skew = .016      # each turn also runs a little along the log, as a hand winds it
        top = r + .006 + math.sqrt(r * r - half * half)      # the log's skin where the rope leaves it
        R = PR - .001 + RR
        with S.part(name=f"lashing {k + 1}", longest=.3):
            for s in (-1, 0, 1):
                pts = [(x + R * 1.02, top - .030, zc - half * s), (x + R * 1.02, top - .004, zc - half * s)]
                for q in range(13):
                    t = q / 12
                    a = math.pi * t
                    lift = RR * .85 * (s + 1) * math.exp(-((t - .5) / .14) ** 2)      # each later turn rides over the one before
                    pts.append((x + R * math.cos(a) + skew * s * math.sin(a), POLE_Y + (R + lift) * math.sin(a), zc - half * s * math.cos(a)))
                pts += [(x - R * 1.02, top - .004, zc + half * s), (x - R * 1.02, top - .030, zc + half * s)]
                P.sweep(pts, RR, "", "rope", 8, uv="strip")

# the punting pole, laid along the raft on the cross poles
PY = POLE_Y + PR - .004 + .022
with S.part(name="punt pole", longest=.25):
    node = S.node("punt pole", (0, PY, -.306))      # in the clear between two lashings
    P.sweep([(-1.22 + 2.40 * i / 30, PY + .0015 * math.sin(i * 1.3), -.309 + .006 * i / 30) for i in range(31)], [.022 - .004 * i / 30 for i in range(31)], node, "polewood", 16, uv="strip")
S.write(OUT / "log_raft_mesh.js", longest=.3, reach=.12, rays=10)
