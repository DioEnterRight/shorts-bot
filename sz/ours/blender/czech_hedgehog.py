"""czech_hedgehog.py: the Czechoslovak rozsochac of the late 1930s: three rolled angles 140 x 140 x 13 mm, 1.8 m long, crossed at right angles, bolted face to face, a welded gusset in every corner, a square foot with a
hole on every end, a notch for barbed wire near it. Output czech_hedgehog_mesh.js; module lib/en/props/czech_hedgehog.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from mathutils import Matrix, Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
A, T, HL, FT, FTT = .140, .013, .900, .200, .012


def arc(cx, cy, r, a0, a1, n=5):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# the rolled section, its legs along +x and -y: rounded toes, a filleted root
SEC = [(0, 0), (A, 0), *arc(A - .006, -T + .006, .006, 0, -90), *arc(T + .012, -T - .012, .012, 90, 180), *arc(T - .006, -A + .006, .006, 0, -90), (0, -A)]


def angle_iron(k):
    """one arm along z, scaled and dented a little, a notch cut near both ends of both toes"""
    zs = [-HL + 2 * HL * i / 72 for i in range(73)]
    cut = [z for z in (-HL + .110, HL - .110) for _ in (0,)]
    zs = sorted(set(round(z, 4) for z in zs + [c + d for c in cut for d in (-.0125, -.0120, .0120, .0125)]))
    bm = bmesh.new()
    rings = []
    for z in zs:
        deep = .022 if any(abs(z - c) < .0122 for c in cut) else 0
        ring = []
        for x, y in SEC:
            q = Vector((x * 9, y * 9, z * 9 + k * 20))
            h = .0010 * noise.noise(q) + .0005 * noise.noise(q * 4.1)
            ring.append(bm.verts.new((min(x, A - deep) + h, max(y, -A + deep) + h, z)))
        rings.append(ring)
    n = len(SEC)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    S._add(S._from_bm(bm), "", "steel", angle=40)


def hexbolt(x, z, nut=False):
    """an M20 bolt through the two legs that lie on each other: washer, six-sided head, its end"""
    y, s = (.0008, 1) if not nut else (-T - .0135, -1)
    pts = [(.0165 * math.cos(math.pi * i / 3), .0165 * math.sin(math.pi * i / 3)) for i in range(6)]
    S.lathe([(0, 0), (.0195, 0), (.0195, .0030), (0, .0030)], (x, y, z), "", "bolt", "Y", 28, bevel=.0006, rot=[] if s > 0 else [("X", 180)])
    S.plate(pts, [], .0125, (x, y + s * .0030, z), "", "bolt", .0014, rot=[("X", -90 * s)], seg=2)
    S.lathe([(0, 0), (.0098, 0), (.0098, .0050), (.0086, .0064), (0, .0064)], (x, y + s * .0150, z), "", "bolt", "Y", 20, rot=[] if s > 0 else [("X", 180)])


def arm(k):
    start = len(S.PARTS)
    with S.part(name=f"angle iron {k + 1}", longest=.05):
        angle_iron(k)
    for s in (1, -1):
        with S.part(name=f"foot plate {k * 2 + (1 if s > 0 else 2)}", longest=.03):
            c = .045
            out = [(c + x, -c + y) for x, y in P.rounded(FT / 2, FT / 2, .006, 0, 4)]
            hole = [(c + .055 + .020 * math.cos(2 * math.pi * i / 24), -c - .055 + .020 * math.sin(2 * math.pi * i / 24)) for i in range(24)]
            S.plate(out, [hole], FTT, (0, 0, s * HL if s > 0 else -HL - FTT), "", "steel", .0016, seg=2)
        with S.part(name="weld", longest=.02):      # the bead round the arm where it meets its foot
            path = [(0, 0), (A, 0), (A, -T), (T + .004, -T - .004), (T, -A), (0, -A)]
            pts = [Vector((*path[i], 0)).lerp(Vector((*path[(i + 1) % 6], 0)), j / 14) for i in range(6) for j in range(14)]
            P.sweep([(p.x, p.y, s * (HL - .002)) for p in pts], [.0052 + .0016 * math.sin(i * 2.2) for i in range(len(pts))], "", "weld", 8, closed=True)
    # this arm's x leg lies on the next arm's: bolts through both, and a triangle welded into the corner beside them
    for x, z in ((.036, -.104), (.104, -.104), (.036, -.036), (.104, -.036)):
        hexbolt(x, z)
        hexbolt(x, z, True)
    with S.part(name=f"gusset {k + 1}", longest=.03):
        S.plate([(.010, 0), (.135, 0), (.135, .030), (.040, .215), (.010, .215)], [], .010, (0, .0102, 0), "", "steel", .0014, rot=[("X", 90)], seg=2)
    with S.part(name="weld", longest=.02):
        n = 26
        P.sweep([(.012, .0110, .004 + .208 * i / n) for i in range(n + 1)], [.0045 + .0014 * math.sin(i * 2.6) for i in range(n + 1)], "", "weld", 8)
        P.sweep([(.138, .0040, .004 + .026 * i / 5) for i in range(6)], [.0045 + .0012 * math.sin(i * 2.6) for i in range(6)], "", "weld", 8)
    return S.PARTS[start:]


CYC = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # x to y, y to z, z to x: every arm is the one before it, turned round (1, 1, 1)
done = []
for k in range(3):
    M = Matrix.Identity(4)
    for _ in range(k):
        M = CYC @ M
    for p in arm(k):
        p[0].data.transform(M)
        done.append(p[0])
# stood up: the diagonal of the three arms becomes upright, three feet on the ground
Q = Vector((1, 1, 1)).normalized().rotation_difference(Vector((0, 1, 0))).to_matrix().to_4x4()
for ob in done:
    ob.data.transform(Q)
low = min(v.co.y for ob in done for v in ob.data.vertices)
for ob in done:
    ob.data.transform(Matrix.Translation((0, -low - .004, 0)))
S.write(OUT / "czech_hedgehog_mesh.js", longest=.05, reach=.08)
