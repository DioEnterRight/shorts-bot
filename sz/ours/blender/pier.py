"""pier.py: one section of an American seaside pleasure pier of about 1905, 12.80 m long: round piles in bents of three, 14 ft apart, with crossed braces and a tide line, bent beams, lapped stringers, a plank deck,
white rails with a gate that opens on a ladder to the water, lamp posts, benches; on it a ticket booth to walk into (pier_booth.py) and loose things (pier_things.py).
Many equal things are one shape and a list of places (PLACES, written after the mesh pack): the module draws them as copies. Module: lib/en/props/pier.js. Facts: models/proof/pier/rounds.md.
Two sections stand end to end: bents, rail posts, planks and side beams go on at the same distances. Frame: pier_kit.py."""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
from pier_kit import BAY, DK, HL, HW, PLACES, R, bar, bolt, named, place, proto, screw, trunk   # noqa: E402

# ══ under the deck ══
PX = (-2.55, 0, 2.55)
BENTS = (-BAY, 0, BAY)
TOP = DK - .076 - .30 - .305                   # top of the piles
for k in (1, 2, 3):
    trunk(proto(f"pile {k}"), .148, .162, TOP + .01, k)
n = proto("bent beam")
bar(6.20, .305, .31, (0, 0, 0), n, "tar", "bent beam", .012, longest=.8)
for x in (-3.1, 3.1):                          # iron bands against splitting
    with named("beam band"):
        S.box(.045, .311, .316, (x - math.copysign(.10, x), 0, 0), n, "rust", .002, None, 1)
n = proto("stringer")
bar(.10, .30, 6.55, (0, 0, 3.125), n, "tar", "stringer", .008, longest=.9)
SX = (-3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0)
YS = DK - .076 - .15
for i, b in enumerate(BENTS):
    for j, x in enumerate(PX):
        place(f"pile {(i + j) % 3 + 1}", (x, 0, b), [("Y", R.uniform(0, 360))])
    place("bent beam", (0, TOP + .1525, b), [("Y", 180 * (i % 2))])
for x in SX:
    s = 1 if x <= 0 else -1                    # the lapped ends lie side by side, the second one inward
    place("stringer", (x, YS, 0))
    place("stringer", (x + .10 * s, YS, 0), [("Y", 180)])

# crossed braces, bolted through every pile
RISE, FACE = 2.62, .164
ANG = math.degrees(math.atan2(RISE, 2 * PX[2]))
n = proto("brace")
bar(6.22, .23, .075, (0, 0, 0), n, "tar", "cross brace", .006, longest=.8)
for q in (-1, 0, 1):
    for d in (-.05, .05):
        bolt((q * PX[2] / math.cos(math.radians(ANG)) + d, d * .9, .0375), .013, n, "rust", "Z", "brace bolt")
YB = 3.17
for b in BENTS:
    for s in (1, -1):
        place("brace", (0, YB, b + s * (FACE + .0375)), [("Y", 0 if s > 0 else 180), ("Z", ANG)])
# side beams along the outer piles
n = proto("side beam")
bar(.075, .23, 6.396, (0, 0, 3.20), n, "tar", "side beam", .006, longest=.9)
for z in (.09, .19, BAY - .05, BAY + .05):
    bolt((.0375, .05 if z < 1 else 0, z), .013, n, "rust", "X", "side beam bolt")
XG, YG = PX[2] + .156 + .0375, 3.00
for r in ([], [("Z", 180)], [("Y", 180)], [("X", 180)]):
    e = {"": (1, 1), "Z": (-1, 1), "Y": (-1, -1), "X": (1, -1)}[r[0][0] if r else ""]
    place("side beam", (XG * e[0], YG, 0), r)
# iron straps: bent beam to pile
n = proto("strap")
with named("strap"):
    S.box(.06, .50, .009, (0, 0, .0045), n, "rust", .002, None, 1)
for y in (-.20, -.10, .10, .20):
    bolt((0, y, .009), .010, n, "rust", "Z", "strap")
for b in BENTS:
    for s in (1, -1):
        for x in (0, -s * 2.55) if s > 0 else (0, 2.55):
            place("strap", (x if s > 0 else x, TOP + .06, b + s * .163), [("Y", 0 if s > 0 else 180)])

# ══ the deck ══
NP = 52
PITCH = 2 * HL / NP
for k in range(1, 6):
    n = proto(f"plank {k}")
    bar(2 * HW - .012 * (k % 3), .076, PITCH - .008, (.004 * (k - 3), 0, 0), n, "deck", "deck plank", .007, longest=1.0)
    for x in SX:                                # two boat nails in every stringer
        for z in (-.07, .07):
            with named("deck nail"):
                S.cyl(.0062, .003, (x + R.uniform(-.012, .012) + (.0 if abs(x) < 2.9 else -math.copysign(.012, x)), .0385, z + R.uniform(-.012, .012)), n, "rust", "Y", 7, 0)
for i in range(NP):
    place(f"plank {R.choice((1, 2, 3, 4, 5))}", (R.uniform(-.004, .004), DK - .038 - R.uniform(0, .003), -HL + (i + .5) * PITCH), [("Y", 180 * R.choice((0, 1)))], 1, R.uniform(.74, 1.16))

# ══ the rails ══
XP, RT = HW + .0475, DK + 1.09                  # middle of the posts, top of the rail
GZ0, GZ1 = 1.72, 2.68                           # the gate's posts
n = proto("rail post")
bar(.095, RT - .04 - (DK - .36), .095, (0, (RT - .04 + DK - .36) / 2 - DK, 0), n, "white", "rail post", .006, longest=.6)
for y in (-.30, -.15):
    bolt((.0475, y, 0), .011, n, "rust", "X", "post bolt")
PZ = [-HL + PIT for PIT in (BAY / 4, BAY * 3 / 4, BAY * 5 / 4, BAY * 7 / 4, BAY * 9 / 4, BAY * 11 / 4)]
for z in PZ:
    place("rail post", (-XP, DK, z), [("Y", 180)])
    place("rail post", (XP, DK, z))
for z in (GZ0, GZ1):
    place("rail post", (XP, DK, z))


def rails(side, z0, z1, node="", cuts=()):
    e = [z0, *cuts, z1]
    for a, b in zip(e, e[1:]):
        L, m = b - a - .003, (a + b) / 2
        bar(.140, .040, L, (side * XP, RT - .020, m), node, "white", "top rail", .008, longest=1.2)
        for y in (.40, .74):
            bar(.036, .092, L, (side * (HW - .018), DK + y, m), node, "white", "side rail", .006, longest=1.2)


def kerb(side, z0, z1):
    bar(.095, .135, z1 - z0 - .003, (side * (HW - .115), DK + .045 + .0675, (z0 + z1) / 2), "", "white", "kerb beam", .010, longest=1.2)
    k = max(2, round((z1 - z0) / 1.07))
    for i in range(k):
        z = z0 + .10 + (z1 - z0 - .20) * i / (k - 1)
        bar(.095, .046, .16, (side * (HW - .115), DK + .0225, z), "", "white", "kerb block", .004)
        with named("kerb nail"):
            S.cyl(.011, .004, (side * (HW - .115), DK + .1815, z), "", "rust", "Y", 9, 0)


rails(-1, -HL, HL, cuts=(PZ[1], PZ[3], PZ[5]))
rails(1, -HL, GZ0 + .047, cuts=(PZ[1], ))
rails(1, GZ1 - .047, HL)
for z0, z1 in ((-HL, -BAY / 2), (-BAY / 2, BAY / 2), (BAY / 2, HL)):
    kerb(-1, z0, z1)
kerb(1, -HL, -BAY / 2)
kerb(1, -BAY / 2, GZ0 + .02)
kerb(1, GZ1 - .02, HL)

# the rail that closes the sea end; left out where the next section goes on
n = S.node("end rail", (0, DK, -HL))
ZE = -HL - .0475
for x in (-3.0, -1.0, 1.0, 3.0):
    bar(.095, RT - .04 - DK + .36, .095, (x, (RT - .04 + DK - .36) / 2, ZE), n, "white", "end post", .006, longest=.6)
    for y in (-.30, -.15):
        bolt((x, DK + y, ZE - .0475), .011, n, "rust", "-Z", "end post bolt")
for a, b in ((-XP + .072, 0), (0, XP - .072)):
    bar(b - a - .003, .040, .140, ((a + b) / 2, RT - .020, ZE), n, "white", "end top rail", .008, longest=1.2)
for a, b in ((-HW + .038, 0), (0, HW - .038)):
    for y in (.40, .74):
        bar(b - a - .003, .092, .036, ((a + b) / 2, DK + y, -HL + .018), n, "white", "end side rail", .006, longest=1.2)

# ══ the gate over the ladder ══
XH, ZH = HW - .012, GZ0 + .0475 + .012
g = S.node("gate", (XH, DK + .5, ZH), alone=True)
GX, G0, G1 = XP - .012, GZ0 + .0475 + .014, GZ1 - .0475 - .010
for z in (G0 + .035, G1 - .035):
    bar(.040, .96, .070, (GX, DK + .06 + .48, z), g, "white", "gate stile", .005, longest=.5)
for y in (.10, .52, .985):
    bar(.036, .070, G1 - G0 - .142, (GX, DK + y, (G0 + G1) / 2), g, "white", "gate rail", .004, longest=.5)
LZ = G1 - G0 - .15
for y0, y1 in ((.135, .485), ):
    d = math.hypot(LZ, y1 - y0)
    bar(.030, .055, d - .02, (GX, DK + (y0 + y1) / 2, (G0 + G1) / 2), g, "white", "gate brace", .003, [("X", math.degrees(math.atan2(y1 - y0, LZ)))], 2, .2)
for i in range(4):
    bar(.022, .40, .045, (GX, DK + .752, G0 + .14 + i * (G1 - G0 - .28) / 3), g, "white", "gate slat", .003, longest=.15)
for y in (.20, .86):                             # strap hinges on the inner side; the pin stands on the post
    with named("gate hinge"):
        S.box(.006, .040, .30, (GX - .023, DK + y, G0 + .16), g, "rust", .0015, None, 1)
        S.box(XP - .012 - .020 - XH, .040, .006, ((GX - .020 + XH) / 2, DK + y, G0 + .013), g, "rust", .001, None, 1)
        S.cyl(.009, .050, (XH, DK + y, ZH), g, "rust", "Y", 14, .001)
        S.box(.006, .055, .050, (HW - .003, DK + y, GZ0 + .015), "", "rust", .001, None, 1)
        S.cyl(.0055, .075, (XH, DK + y, ZH), "", "rust", "Y", 10, .001)
    for z in (.06, .16, .27):
        screw((GX - .026, DK + y, G0 + z), .006, g, "rust", "-X", R.uniform(0, 90))
with named("gate hook eye"):
    S.box(.010, .030, .030, (GX - .024, DK + .80, G1 - .035), g, "rust", .002, None, 1)
    P.ring([(.007, -.0022), (.012, -.0022), (.012, .0022), (.007, .0022)], (GX - .036, DK + .80, G1 - .035), g, "rust", "Y", 14)
HK = (GX - .036, DK + .80, GZ1 - .012)
h = S.node("gate hook", HK, alone=True)
with named("gate hook"):
    P.sweep(P.path([(HK[0], HK[1], HK[2] + .006), (HK[0], HK[1], G1 - .030), (HK[0], HK[1] - .022, G1 - .035)], .008, 4), .0042, h, "rust", 8)
with named("hook staple"):
    S.box(HK[0] - HW + .012, .018, .014, ((HK[0] + HW) / 2 + .002, HK[1] - .0, HK[2] + .010), "", "rust", .002, None, 1)
    S.box(.006, .05, .05, (HW - .003, HK[1], HK[2] + .010), "", "rust", .001, None, 1)

# ══ the ladder to the water ══
LX, LZ0, LZ1 = HW + .235, GZ0 + .10, GZ1 - .10
for z in (LZ0, LZ1):
    bar(.095, DK - .02 - 1.05, .050, (LX, (DK - .02 + 1.05) / 2, z), "", "tar", "ladder stile", .006, longest=.7)
    for y, x0 in ((DK - .20, HW), (YG, XG + .0375)):   # stand-off blocks on the edge stringer and on the side beam
        bar(LX - .0475 - x0, .10, .075, ((LX - .0475 + x0) / 2, y, z + math.copysign(.010, 2.2 - z)), "", "tar", "ladder block", .005, longest=.2, ax=0)
        bolt((LX + .0475, y, z), .011, "", "rust", "X", "ladder bolt")
    with named("hand iron"):                       # up over the deck and back to the gate's post
        P.sweep(P.path([(LX, DK - .50, z), (LX, DK + .93, z), (HW + .13, DK + .93, z), (HW + .095, DK + .93, GZ0 + .02 if z < 2.2 else GZ1 - .02)], .07, 5), .013, "", "iron", 10)
        for y in (-.46, -.10):
            S.box(.040, .030, .058, (LX, DK + y, z), "", "rust", .003, None, 1)
y = 1.22
while y < DK - .12:
    with named("ladder rung", .4):
        S.cyl(.019, LZ1 - LZ0 + .035, (LX, y, (LZ0 + LZ1) / 2), "", "rung", "Z", 12, .003)
    y += .305

# ══ what the sea put on it ══
RP = .152


def barnacles(node, k):
    bm = bmesh.new()
    spots = []
    for _ in range(400):
        a, y, r = R.gauss(0, .30), R.gauss(0, .075), R.uniform(.007, .017)
        if all(math.hypot((a - q[0]) * RP, y - q[1]) > .86 * (r + q[2]) for q in spots):
            spots.append((a, y, r))
        if len(spots) >= 24:
            break
    for a, y, r in spots:
        o = Vector((RP * math.sin(a), y, RP * math.cos(a)))
        nn, up = Vector((math.sin(a), 0, math.cos(a))), Vector((0, 1, 0))
        t, hh, m, tw = nn.cross(up), r * R.uniform(.7, 1.0), 7, R.uniform(0, 1)
        ring = [[bm.verts.new(o + nn * z + (t * math.cos(2 * math.pi * i / m + tw) + up * math.sin(2 * math.pi * i / m + tw)) * q) for i in range(m)] for q, z in ((r, -.004), (r * .86, hh * .55), (r * .52, hh))]
        pit = bm.verts.new(o + nn * hh * .55)
        for u, v in zip(ring, ring[1:]):
            for i in range(m):
                bm.faces.new([u[i], u[(i + 1) % m], v[(i + 1) % m], v[i]])
        for i in range(m):
            bm.faces.new([ring[2][i], ring[2][(i + 1) % m], pit])
    me = bpy.data.meshes.new("m")
    bm.normal_update()
    if sum(f.normal.dot(Vector((f.calc_center_median().x, 0, f.calc_center_median().z))) for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    with named("barnacles"):
        S._add(me, node, "barnacle")


def weed(node, k):
    for i in range(9):
        a0, L, w, ph, sway = R.gauss(0, .42), R.uniform(.20, .46), R.uniform(.010, .021), R.uniform(0, 6), R.uniform(-.25, .25)

        def f(u, v, a0=a0, L=L, w=w, ph=ph, sway=sway):
            a = a0 + sway * v + .05 * math.sin(ph + v * 7)
            r, y = RP + .003 + .024 * math.sin(math.pi * min(1, v * 1.1)) * (.6 + .4 * math.sin(ph)) + .003 * math.sin(v * 15 + ph), -L * v
            q = (2 * u - 1) * w * (1 - .7 * v ** 3) * (1 + .22 * math.sin(v * 22 + ph))
            return Vector((r * math.sin(a) - q * math.cos(a), y, r * math.cos(a) + q * math.sin(a)))
        P.surface(f, 1, 7, .0032, node, "weed", lambda u, v: (u * .04, v * .4), "sea weed")


for k in (1, 2, 3):
    barnacles(proto(f"barnacles {k}"), k)
    weed(proto(f"weed {k}"), k)
for b in BENTS:
    for x in PX:
        for i in range(17):
            u = R.random()
            place(f"barnacles {R.randint(1, 3)}", (x, 1.75 + 1.40 * u ** .8, b), [("Y", R.uniform(0, 360))], 1, R.uniform(.75, 1.15))
        for i in range(16):
            place(f"weed {R.randint(1, 3)}", (x, 2.05 + R.triangular(0, .90, .62), b), [("Y", R.uniform(0, 360))], (1, R.uniform(.7, 1.25), 1), R.uniform(.65, 1.2))

import pier_booth    # noqa: E402,F401
import pier_things   # noqa: E402,F401

S.write(OUT / "pier_mesh.js", longest=.22)
f = OUT / "pier_mesh.js"
f.write_text(f.read_text(encoding="utf-8") + f"// where the copies of one shape stand: [x, y, z, turn (x, y, z, w), scale (x, y, z), tone]\nexport const PLACES = {json.dumps(PLACES, separators=(',', ':'))};\n", encoding="utf-8", newline="\n")
print("PACK copies", {k: len(v) for k, v in PLACES.items()})
