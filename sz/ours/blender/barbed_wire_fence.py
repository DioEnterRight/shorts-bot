"""barbed_wire_fence.py: the timber of a prison camp's wire fence: three hewn posts with drying cracks and a raised collar of earth at the foot, a slanting arm bolted on each with an iron strap; one bay of the twisted
two-wire strand and one barb, which the module sets many times. Output barbed_wire_fence_mesh.js; module lib/en/props/barbed_wire_fence.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from mathutils import Matrix, Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
TOP, SINK, W, ARM = 2.76, .03, .140, .52      # the buried foot is not drawn


def timber(w, d, y0, y1, seed, name, mat=None, n=44, step=.045, slope=.10):
    """a trunk hewn square: adze flats, long cracks that open and close, knots, a sawn slanting head. mat = where it goes"""
    bm = bmesh.new()
    rows = max(3, round((y1 - y0) / step))
    off = Vector((seed * 5.1, seed * 2.3, seed * 7.7))
    rings = []
    for i in range(rows + 1):
        y = y0 + (y1 - y0) * i / rows
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n
            c, s = math.cos(a), math.sin(a)
            r = 1 / (abs(c) ** 5.5 + abs(s) ** 5.5) ** (1 / 5.5)        # a square with worn round corners
            r *= 1 + .035 * noise.noise(Vector((c * 1.2, y * 1.1, s * 1.2)) + off) + .020 * noise.noise(Vector((c * 2.5, y * 5.5, s * 2.5)) + off) - .02 * i / rows
            line = abs(noise.noise(Vector((c * 4.2, y * .55, s * 4.2)) + off * 1.7))
            r -= .11 * max(0, 1 - line / .055) * max(0, min(1, .5 + 2.2 * noise.noise(Vector((c * 1.5, y * 1.6, s * 1.5)) + off * 2.9)))      # drying cracks
            kn = noise.noise(Vector((c * 2.2, y * 3.1, s * 2.2)) + off * 4.3)
            r += .05 * max(0, kn - .42)
            x, z = r * c * w / 2, r * s * d / 2
            ring.append(bm.verts.new((x, y + ((x * slope - z * slope * .7) if i == rows else 0), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            bm.faces.new([a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]])
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    with S.part(name=name, longest=.09):
        ob = S._add(S._from_bm(bm), "", "timber", angle=70)
    if mat:
        ob.data.transform(mat)


for k, x in enumerate((-2.5, 0, 2.5)):
    timber(W, W, -SINK, TOP, k + 1, f"fence post {k + 1}", Matrix.Translation((x, 0, 0)))
    M = Matrix.Translation((x + .0, TOP - .115, W / 2 - .012)) @ Matrix.Rotation(math.radians(45), 4, "X")
    timber(.090, .075, -.055, ARM, k + 11, f"overhang arm {k + 1}", M, n=32)
    # the strap: a flat iron round the post's head and over the arm's foot, two square-headed bolts
    with S.part(name=f"iron strap {k + 1}", longest=.03):
        for y in (TOP - .150,):
            h = W / 2 + .0035
            z1 = h + .034
            pts = [(-h, -h), (h, -h), (h, z1), (-h, z1)]
            loop = [Vector(pts[i]).lerp(Vector(pts[(i + 1) % 4]), t) for i in range(4) for t in (0, .03, .25, .5, .75, .97)]
            for a, b in zip(loop, loop[1:] + loop[:1]):
                m = (a + b) / 2
                S.box((b - a).length + .0035, .030, .0036, (x + m.x, y, m.y), "", "iron", .0008, rot=[("Y", -math.degrees(math.atan2(b.y - a.y, b.x - a.x)))], seg=1)
            for s in (1, -1):
                S.box(.0070, .015, .015, (x + s * (h + .0045), y, .004), "", "iron", .0016)
        c = math.sqrt(.5)      # the bolt through the arm's foot into the post: a round washer and a square head on the arm's upper face
        S.lathe([(0, 0), (.017, 0), (.017, .003), (0, .003)], (x, TOP - .115 + c * (.030 + .0385), W / 2 - .012 + c * (.030 - .0385)), "", "iron", "Y", 20, rot=[("X", -45)])
        S.box(.015, .009, .015, (x, TOP - .115 + c * (.030 + .0455), W / 2 - .012 + c * (.030 - .0455)), "", "iron", .0014, rot=[("X", -45)])
    # the earth heaped and trodden round the foot
    bm = bmesh.new()
    na, nr = 40, 9
    rings = []
    for i in range(nr + 1):
        q = .078 + (.24 - .078) * i / nr
        rings.append([bm.verts.new((x + q * math.cos(2 * math.pi * j / na) * (1 + .16 * noise.noise(Vector((math.cos(2 * math.pi * j / na) * 1.4, math.sin(2 * math.pi * j / na) * 1.4, k * 3)))),
                                    .062 * (1 - i / nr) ** 1.6 - .012 * (i / nr) + .013 * noise.noise(Vector((q * 16 * math.cos(2 * math.pi * j / na), k * 4, q * 16 * math.sin(2 * math.pi * j / na)))) * (1 - (i / nr) ** 3),
                                    q * math.sin(2 * math.pi * j / na) * (1 + .16 * noise.noise(Vector((math.cos(2 * math.pi * j / na) * 1.4, math.sin(2 * math.pi * j / na) * 1.4, k * 3)))))) for j in range(na)])
    for a, b in zip(rings, rings[1:]):
        for j in range(na):
            bm.faces.new([a[j], a[(j + 1) % na], b[(j + 1) % na], b[j]])
    bot = [bm.verts.new((v.co.x, -.03, v.co.z)) for v in rings[-1]]
    inn = [bm.verts.new((v.co.x, -.03, v.co.z)) for v in rings[0]]
    for a, b in ((rings[-1], bot), (bot, inn), (inn, rings[0])):
        for j in range(na):
            bm.faces.new([a[j], a[(j + 1) % na], b[(j + 1) % na], b[j]])
    with S.part(name=f"earth collar {k + 1}", longest=.05):
        S._add(S._from_bm(bm), "", "earth", angle=70)
S.write(OUT / "barbed_wire_fence_mesh.js", longest=.09, reach=.12)
