"""stone_disc.py: a rai stone of Yap: a limestone disc 1.8 m across, 30 cm thick near its hole and thinner at the rim, flat, with a raised lip round the hole, dressed with stone and shell tools, chipped at the rim, leaning back a little
against two stones, a carrying pole of bamboo through its hole. Output stone_disc_mesh.js; module lib/en/props/stone_disc.js."""
import math
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
import ward2_parts as Q
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
R, HOLE, TILT = .90, .145, 7     # radius, the hole's radius at its waist, degrees it leans back
N = S.node("stone disc", (0, 0, 0))
rnd = __import__("random").Random(11)
chips = [(rnd.random() * 2 * math.pi, .07 + rnd.random() ** 1.6 * .15, .10 + rnd.random() * .16, rnd.choice((1, -1)), math.radians(18 + rnd.random() * 44)) for _ in range(44)]      # angle, half width, depth against that width (a deep narrow bite has steep walls, which the mesh tears into teeth), face it was struck from, slope of the break


def thick(q, a=0.0):
    """half the thickness at a radius: flat, thinner to the rim, a broad raised lip round the hole"""
    t = .084 - .034 * max(0, min(1, (q - .16) / .74)) ** 1.1
    v = Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 2))
    ring = HOLE + .150 + .030 * noise.noise(v * 1.1 + Vector((0, 1, 3))) + .008 * noise.noise(v * 4 + Vector((0, 7, 1)))      # where the lip has run out into the face
    deep = max(.72, min(1.1, .95 + .6 * noise.noise(v * 1.4 + Vector((9, 0, 2)))))
    k = max(0, min(1, (ring - q) / .085))      # one broad swelling that rises 85 mm wide, no step: a thin step read as a ghost ring
    return t + deep * .036 * k * k * (3 - 2 * k)


def rock(p):
    """the hand-dressed face: broad waves, tool pits, small pores"""
    v = Vector((p[0], p[1], 4 * p[2]))
    # hewn flat by hand with stone and shell adzes: small flat facets, each tilted its own way (smooth waves read as dough). Two neighbours meet on a line, never in a step: a step breaks up into the mesh's squares

    def hewn(size, tilt, off):
        w = v / size + off
        d, c = noise.voronoi(w)
        q_ = [tilt * noise.noise_vector(k * 7.31 + Vector((1.7, 9.2, 3.3))).dot(w - k) + .35 * tilt * noise.noise(k * 5.17) for k in c[:2]]
        f = min(1, (d[1] - d[0]) / .07)
        return q_[0] * (.5 + .5 * f) + q_[1] * (.5 - .5 * f)
    h = .006 * noise.noise(v * 2.1) + hewn(.125, .0170, Vector((3, 1, 7))) + hewn(.050, .0062, Vector((8, 2, 5)))
    h -= .0050 * max(0, noise.noise(v * 31) - .30)      # pores
    return h


def struck(q, z, a):
    """blows knocked out of the rim: each cuts the rim's corner off along a sloping, hollow, rough break. Points beyond the break move onto it, so no thin blade of rim can stay standing (sinking only one side of the rim left such blades)"""
    if q < R - .16:
        return q, z
    for ca, w, deep, s, slope in chips:
        d = abs((a - ca + math.pi) % (2 * math.pi) - math.pi) * R / w
        if d >= 1:
            continue
        cq, cz = math.cos(slope), s * math.sin(slope)
        reach = (R - .05) * cq + math.hypot(.05 * cq, edge * cz)      # how far the whole rim reaches that way
        v = Vector((math.cos(a) * R, math.sin(a) * R, z * 2 + ca))
        f = (1 - d * d) ** 1.4
        cut = reach - min(.042, deep * w) * f * (1 + .5 * noise.noise(v * 8)) + f * (.006 * noise.noise(v * 13 + Vector((0, 0, q * 14))) + .003 * noise.noise(v * 27 + Vector((q * 25, 0, 0))))
        over = q * cq + z * cz - cut
        if over > 0:
            q, z = q - over * cq, z - over * cz
    return q, z


nA = 400
prof = []   # (radius, half thickness signed, normal r, normal z)
nr = 60
for i in range(nr + 1):
    q = HOLE + .040 + (R - .050 - HOLE - .040) * i / nr
    prof.append((q, thick(q), 0, 1))
edge = thick(R - .05)
for i in range(1, 20):
    a = math.pi * i / 20
    prof.append((R - .05 + .05 * math.sin(a), edge * math.cos(a), math.sin(a), math.cos(a)))
for i in range(nr, -1, -1):
    q = HOLE + .040 + (R - .050 - HOLE - .040) * i / nr
    prof.append((q, -thick(q), 0, -1))
ht = thick(HOLE + .04)
for i in range(1, 14):
    a = math.pi * i / 14
    prof.append((HOLE + .040 * (1 - math.sin(a)), -ht * math.cos(a), -math.sin(a), -math.cos(a)))
bm = bmesh.new()
grid = []
for q, z, nq, nz in prof:
    row = []
    for j in range(nA):
        a = 2 * math.pi * j / nA
        c, s = math.cos(a), math.sin(a)
        out = 1 + .018 * noise.noise(Vector((c * 1.6, s * 1.6, 5))) * (q / R)      # not a true circle: cut by hand
        zz = z * thick(HOLE + .04, a) / ht if q < HOLE + .0399 or (nq < 0) else z      # the hole's rounded edge follows the lip, which is not the same all round: a step there was the ghost ring
        q_, zz = struck(q, zz, a)
        p = (q_ * out * c, q_ * out * s, zz)
        h = rock(p)
        if q < R - .05 and nz and not nq:
            h += thick(q, a) - thick(q)
        row.append(bm.verts.new((p[0] + h * nq * c, p[1] + h * nq * s, p[2] + h * nz)))
    grid.append(row)
m = len(grid)
lay = bm.loops.layers.uv.new("UVMap")      # the picture lies flat on both faces and goes round the rim and through the hole: chosen by the place on the stone, not face by face after its slope (that left a patchwork at the lip)
for i in range(m):
    k = (i + 1) % m
    nq, nz = prof[i][2] + prof[k][2], prof[i][3] + prof[k][3]
    flat = abs(nz) >= .55 * abs(nq)
    r_ = R if nq > 0 else HOLE + .02
    for j in range(nA):
        q4 = [(i, j), (i, j + 1), (k, j + 1), (k, j)]
        f = bm.faces.new([grid[a][b % nA] for a, b in q4])
        for lp, (a, b) in zip(f.loops, q4):
            co = grid[a][b % nA].co
            lp[lay].uv = (co.x + (0 if nz > 0 else .63), co.y) if flat else (r_ * 2 * math.pi * b / nA, co.z + (0 if nq > 0 else .41))
low = min(v.co.y for v in bm.verts)
S._add(S._from_bm(bm), N, "limestone", at=(0, -low * math.cos(math.radians(TILT)) + .004, 0), rot=[("X", -TILT)], angle=80, uv="strip")
CY = -low * math.cos(math.radians(TILT)) + .004


def boulder(at, r, sq, seed, mat="limestone"):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    off = Vector((seed * 3.7, seed * 1.9, seed * 5.3))
    for v in bm.verts:
        d = v.co.normalized()
        k = 1 + .34 * noise.noise(d * 1.3 + off) + .13 * noise.noise(d * 3.4 + off) + .04 * noise.noise(d * 9 + off) + .015 * noise.noise(d * 24 + off)
        v.co = Vector((d.x * r * k, max(d.y * r * k * sq, -.55 * r * sq), d.z * r * k))
    S._add(S._from_bm(bm), "", mat, at=at, angle=80)


zb = -(thick(R - .06)) - .02
with S.part(name="prop stones"):
    boulder((-.36, .115, -.265), .185, .82, 3)
    boulder((.34, .105, -.275), .175, .80, 8)
    boulder((-.17, .040, .155), .070, .80, 5)
    boulder((.20, .036, .150), .062, .80, 9)

# ── the carrying pole: a thick bamboo through the hole, resting on its lower edge ──
PB = .048
t = math.radians(TILT)
py = CY - (HOLE - .012) + PB + .010
PL = S.node("carrying pole", (0, py, 0))
rings, zz, rr_ = [], [], []
z = -1.15
k = 0
while z < 1.35:
    zz.append(z)
    d = abs(((z + 1.15) % .36) - .18)
    rr_.append(PB * (1 + .11 * math.exp(-((d - .18) / .010) ** 2) - .05 * math.exp(-((d - .165) / .008) ** 2)) * (1 - .05 * (z + 1.15) / 2.5))
    z += .012 if d > .14 else .045
with S.part(name="bamboo pole", longest=.05):
    P.sweep([(.010 * math.sin(q * 1.3), py + .006 * math.sin(q * 2.1), q) for q in zz], rr_, PL, "bamboo", 28)
    for q, s in ((zz[0], -1), (zz[-1], 1)):
        S.lathe([(PB * .62, 0), (PB * .62, .0004), (0, .0004)], (.010 * math.sin(q * 1.3), py + .006 * math.sin(q * 2.1), q), PL, "slot", "Z", 24, rot=[] if s > 0 else [("Y", 180)])
S.write(OUT / "stone_disc_mesh.js", longest=.06, reach=.16)
