"""carrom_board.py: a full-size carrom board (74 cm playing square) with its rosewood frame, four netted pockets, one coin and the striker, for sz/ours/lib/hi/props/carrom_board.js.

y = 0 is what the board lies on; the ply's top is at SY. The nets hang inside the frame's depth, so the board lies flat on a bed or a stool."""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S

OUT = Path(sys.argv[sys.argv.index("--") + 1])
S.reset()
P = S.part
HALF, FW, SY, TOP, PR = .37, .07, .058, .0795, .02225   # half the playing square, frame width, height of the ply's top, of the frame's top, pocket radius
PC, IR, OR = HALF - PR, .0236, .022                     # pocket centre, inner and outer corner radius of the frame


def circ(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def arc(cx, cy, r, a, b, n=12):
    return [(cx + r * math.cos(math.radians(a + (b - a) * i / n)), cy + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]


FLAT = [("X", -90)]   # outline (x, -z), thickness upwards

# ── the playing board: 12 mm ply with four round holes; its picture lies 0..1 over +-.385 m ──
E = .3752
with P(name="playing board", longest=.4):
    S.plate([(-E, -E), (E, -E), (E, E), (-E, E)], [circ(sx * PC, sz * PC, PR, 64) for sx in (-1, 1) for sz in (-1, 1)], .012, (0, SY - .012, 0), mat="ply", bevel=.0009, rot=FLAT, seg=2,
            uv=("plane", 0, -.385, .385, 2, .385, -.385))

# ── the frame: mitred, round inside corners where the coins run into the pockets ──
o, c, oc = HALF + FW, HALF - IR, HALF + FW - OR
# one piece with bevelled edges, cut along the diagonals: the grain turns there and shows the joint. (Four beams that lap at the corners fight for the same surface: stripes.)
sq = lambda m, r, n: [p for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for p in arc(sx * m, sy * m, r, 90 * k, 90 * k + 90, n)]
with P(name="board frame", longest=.11, wear_from=.3):
    ring = S.plate(sq(oc, OR, 20), [sq(c, IR, 24)], TOP - .004, (0, .004, 0), mat="rosewood", bevel=.0055, rot=FLAT, seg=10, uv=("mitre", .31, .17))
bpy.context.view_layer.update()
bm = bmesh.new()
bm.from_mesh(ring.evaluated_get(bpy.context.evaluated_depsgraph_get()).data)
for d in (1, -1):
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, 0), plane_no=(1, 0, d), dist=1e-6)
ring.modifiers.clear()
bm.to_mesh(ring.data)
bm.free()
for k in range(4):
    a = math.radians(90 * k)
    # a thin inlaid line round the frame, a brass screw either side of each mitre
    with P(name="frame inlay", longest=.5):
        i0, i1 = HALF + .0215, HALF + .0240
        q = [(-i1, -i1), (i1, -i1), (i0, -i0), (-i0, -i0)]
        S.plate([(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in q], [], .0012, (0, TOP - .0008, 0), mat="inlay", bevel=.0003, rot=FLAT, seg=1)
    with P(name="frame screws"):
        for d in (.020, -.020):
            x, y = o - .036 - max(0, d), -(o - .036 + min(0, d))
            x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
            S.screw((x, TOP - .0012, -y), .0038, mat="brass", axis="Y", turn=25 + 70 * k + (30 if d > 0 else 0))

# ── underneath: two crossing battens, four rubber feet ──
with P(name="battens", longest=.09):
    S.box(2 * HALF, .024, .05, (0, SY - .0245, 0), mat="pine", bevel=.003, uv=("grain", .2, .4, 0))
    for s in (-1, 1):
        S.box(.05, .024, HALF - .03, (0, SY - .0245, s * (HALF + .02) / 2), mat="pine", bevel=.003, uv=("grain", .7, .1, 2))
with P(name="feet"):
    for sx in (-1, 1):
        for sz in (-1, 1):
            S.lathe([(0, 0), (.011, 0), (.0125, .0015), (.012, .0055), (0, .0055)], (sx * (HALF + .035), 0, sz * (HALF + .035)), mat="rubber", seg=24)

# ── a pocket's net, once, round 0: a hoop under the ply, cotton cord knotted into diamonds; the module hangs it four times ──
N = S.node("proto net", (0, 0, 0), alone=True)
S.tube([(.0236 * math.cos(2 * math.pi * i / 24), SY - .0135, .0236 * math.sin(2 * math.pi * i / 24)) for i in range(24)], .0012, N, "hoop", 8, closed=True, res=1)
cords, y0, deep = 11, SY - .0135, .0405
for i in range(cords):
    for s in (-1, 1):
        pts = []
        for j in range(12):
            t = j / 11
            a, r = 2 * math.pi * i / cords + s * 1.55 * t, .0236 * max(.03, 1 - t ** 3.2) ** .6
            pts.append((r * math.cos(a), y0 - deep * t, r * math.sin(a)))
        S.tube(pts, .00062, N, "cord", 6, res=1)
S.lathe([(0, -.0012), (.0022, -.0008), (.0026, .0006), (.0012, .0018), (0, .002)], (0, y0 - deep + .0004, 0), N, "cord", seg=12)

# ── one coin (31 mm, 8 mm) and the striker (41 mm, 9 mm), round their own middle ──
C = S.node("proto coin", (0, 0, 0), alone=True)
half = [(0, .0032), (.0040, .0032), (.0046, .0036), (.0056, .0039), (.0098, .0039), (.0104, .0035), (.0112, .0035), (.0118, .0039), (.0132, .0040), (.0146, .0036), (.0153, .0025), (.0155, .0010)]
S.lathe([(r, -y) for r, y in half] + [(r, y) for r, y in reversed(half)], (0, 0, 0), C, "coin", seg=44)
K = S.node("proto striker", (0, 0, 0), alone=True)
half = [(0, .0042), (.0168, .0042), (.0176, .0045), (.0192, .0043), (.0202, .0034), (.0205, .0018)]
S.lathe([(r, -y) for r, y in half] + [(r, y) for r, y in reversed(half)], (0, 0, 0), K, "striker", seg=72, uv=("plane", 0, -.0206, .0206, 2, .0206, -.0206))

S.write(OUT / "carrom_board_mesh.js", longest=.05, reach=.03, rays=14)
