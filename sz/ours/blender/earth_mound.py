"""earth_mound.py: the spoil heap of one grave: loose loam at about 35 degrees, a long heap 4.2 x 2.7 x .95 m along X, lumpy, its foot running out into the ground; three kinds of clod, two of stone and a turf that the
module sets many times. Output earth_mound_mesh.js; module lib/en/props/earth_mound.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
from hb_parts import rock
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
R, HL = 1.195, .78          # half width of the foot, half length of the crest


def height(x, z):
    """the heap: how far from its crest line, at the slope of loose soil, humped where each barrow or shovel landed"""
    cx = max(-HL, min(HL, x))
    d = math.hypot(x - cx, z)
    a = math.atan2(z, x - cx + 1e-9)
    edge = R * (1 + .10 * noise.noise(Vector((x * 1.1, z * 1.3, 2.0))) + .05 * noise.noise(Vector((x * 3.5, z * 3.5, 7.0))))
    u = edge - d
    ragged = .022 * noise.noise(Vector((x * 8.3, z * 8.3, 11.0))) + .014 * noise.noise(Vector((x * 23, z * 23, 13.0)))      # the foot thins out in tongues and gaps
    if u <= 0:
        return u * .45 + ragged
    t = math.tan(math.radians(38))
    h = u * t
    top = edge * t
    h = h if h < top * .72 else top * .72 + (top * .28) * (1 - math.exp(-(h - top * .72) / (top * .20)))      # the crest is round, not a ridge
    hump = .11 * noise.noise(Vector((x * 1.7, z * 1.9, .5))) + .055 * noise.noise(Vector((x * 4.3, z * 4.6, 1.5))) + .026 * noise.noise(Vector((x * 11, z * 11, 3.0))) + .012 * noise.noise(Vector((x * 27, z * 27, 5.0)))
    run = .018 * noise.noise(Vector((a * 9, d * .8, 4.0)))      # small slides down the flanks
    return (h + (hump + run) * min(1, u * 1.6)) * .97 + ragged * max(0, 1 - u * 3)      # the clods on the crest stand above it


NX, NZ = 230, 150
X0, X1, Z0, Z1 = -2.30, 2.30, -1.55, 1.55
bm = bmesh.new()
grid = []
for j in range(NZ + 1):
    z = Z0 + (Z1 - Z0) * j / NZ
    row = []
    for i in range(NX + 1):
        x = X0 + (X1 - X0) * i / NX
        h = height(x, z)
        jx = .007 * noise.noise(Vector((x * 31, z * 31, 9)))
        jz = .007 * noise.noise(Vector((x * 31, z * 31, 19)))
        px, pz = x + jx, z + jz
        if h < -.042:      # well outside: drawn in to where the skin is 4 cm under the ground, so the rim is never seen
            cx = max(-HL, min(HL, x))
            d = math.hypot(x - cx, z)
            k = max(0, d + (h + .042) / .45) / d if d > 1e-6 else 1
            px, pz = cx + (x - cx) * k, z * k
        row.append((h, bm.verts.new((px, max(-.042, h), pz))))
    grid.append(row)
for j in range(NZ):
    for i in range(NX):
        c = (grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1])
        if max(h for h, v in c) > -.042:
            bm.faces.new([v for h, v in c])
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
with S.part(name="heap", longest=.2):
    import bpy
    me = bpy.data.meshes.new("h")
    bm.to_mesh(me)
    bm.free()
    S._add(me, "", "earth", angle=70)

# clods and stones, one of each kind at the origin's side: the module copies them over the heap
for i, (s, m) in enumerate((((.11, .075, .095), "clod"), ((.075, .06, .07), "clod"), ((.05, .036, .046), "clod"), ((.12, .07, .09), "stone"), ((.065, .042, .055), "stone"))):
    nd = S.node(f"spare {i + 1}", (0, .3, 0), alone=True)
    rock((0, .3, 0), s, i + 4, nd, m, sub=2 if i != 2 else 1, amp=(.45, .28, .12))
S.write(OUT / "earth_mound_mesh.js", longest=.2, reach=.14, rays=10)
