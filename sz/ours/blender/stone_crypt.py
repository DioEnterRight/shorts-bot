"""stone_crypt.py: a small stone receiving vault of an American cemetery, about 1879: footprint 4.88 x 6.10 m, rock-faced sandstone in courses, stepped gables with coping and a finial, slate roof, buttresses, a pointed
arch over the door, an iron door (its own node), three steps; inside a chamber with stone shelves, coffins, a bier and a hanging lantern. Front +Z. Output stone_crypt_mesh.js; module lib/en/props/stone_crypt.js."""
import math
import random
import sys
from pathlib import Path

import bmesh
import shapes as S
import ward_parts as P
from hb_parts import text
from mathutils import Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
g = random.Random(31)
FL, CE, EV, RIDGE = .45, 3.00, 3.15, 4.72          # floor, ceiling, eaves, ridge
OX, OZ = 2.24, 2.91                                # the core's outer faces
IX, IZ = 1.85, 2.52                                # the chamber's walls
DW, DT = .60, 2.55                                 # door: half width, head
APEX = 5.05                                        # the gable's point
CORE = APEX - .02 - OX * (APEX - EV - .10) / (OX + .10)      # the gable walls' shoulders, under the coping


def block(u0, u1, v0, v1, face, at, seed, proud=.052, mat="stone", node="", name="ashlar", rough=1.0, clip=None):
    """a rock-faced stone on a wall: face '+z' | '-z' | '+x' | '-x', `at` = the wall core's face; u along the wall, v up; its back sinks 2 cm into the core, its face stands `proud`, the joint round it is 1 cm"""
    if face == "+x":
        name = "wall R " + name      # one whole side wall has names of its own: a film takes it off (lib/see_inside.js)
    j = .006
    a0, a1, b0, b1 = u0 + j, u1 - j, v0 + j, v1 - j
    if a1 - a0 < .05 or b1 - b0 < .05:
        return
    nu, nv = max(3, int((a1 - a0) / .13)), max(3, int((b1 - b0) / .12))

    def place(u, v, n):
        if clip:      # a gable stone is sawn to the rake, so that it meets the coping
            u = max(-clip(v), min(clip(v), u))
        if face == "+z":
            return (u, v, at + n)
        if face == "-z":
            return (-u, v, -at - n)
        if face == "+x":
            return (at + n, v, -u)
        return (-at - n, v, u)
    bm = bmesh.new()
    front = []
    for k in range(nv + 1):
        v = b0 + (b1 - b0) * k / nv
        row = []
        for i in range(nu + 1):
            u = a0 + (a1 - a0) * i / nu
            edge = i in (0, nu) or k in (0, nv)
            h = proud * (.34 if edge else max(.55, min(1.55, 1.0 + rough * (.62 * noise.noise(Vector((u * 5.5 + seed, v * 6.5, seed * .37))) + .42 * noise.noise(Vector((u * 14, v * 14, seed)))))))
            row.append(bm.verts.new(place(u, v, h)))
        front.append(row)
    for k in range(nv):
        for i in range(nu):
            bm.faces.new([front[k][i], front[k][i + 1], front[k + 1][i + 1], front[k + 1][i]])
    ring = [front[0][i] for i in range(nu + 1)] + [front[k][nu] for k in range(1, nv + 1)] + [front[nv][i] for i in range(nu - 1, -1, -1)] + [front[k][0] for k in range(nv - 1, 0, -1)]
    back = [bm.verts.new(place(*uv, -.02)) for uv in [(a0 + (a1 - a0) * i / nu, b0) for i in range(nu + 1)] + [(a1, b0 + (b1 - b0) * k / nv) for k in range(1, nv + 1)] + [(a0 + (a1 - a0) * i / nu, b1) for i in range(nu - 1, -1, -1)] + [(a0, b0 + (b1 - b0) * k / nv) for k in range(nv - 1, 0, -1)]]
    m = len(ring)
    for i in range(m):
        bm.faces.new([ring[(i + 1) % m], ring[i], back[i], back[(i + 1) % m]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if mat == "stone" and g.random() < .34:
        mat = "stone2"      # a course is never one tone
    with S.part(name=name, longest=.6):
        S._add(S._from_bm(bm), node, mat, angle=24, smooth=True)


def course_rows(y0, y1, h=.34):
    n = max(1, round((y1 - y0) / h))
    return [(y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n) for i in range(n)]


def rake(v):
    """half width of the gable at height v, up to the middle of the coping stones"""
    return max(.02, min(OX + .02, (APEX - .02 - v) * (OX + .10) / (APEX - EV - .10)))


def lay(face, at, rows, span, gap=None, seed=1, clip=None):
    """courses of stones: span(v) = the wall's half width at height v, gap(v) = half width to leave open in the middle"""
    for r, (v0, v1) in enumerate(rows):
        hw = clip(v0) if clip else span((v0 + v1) / 2)
        hole = gap((v0 + v1) / 2) if gap else 0
        for lo, hi in (((-hw, -hole), (hole, hw)) if hole > 0 else ((-hw, hw),)):
            u = lo
            first = True
            while u < hi - .02:
                w = .42 + g.random() * .42
                if first:
                    w *= (.55 if r % 2 else 1.0)
                first = False
                e = min(hi, u + w)
                if hi - e < .22:
                    e = hi
                if not clip or e <= 0 <= u or min(abs(u), abs(e)) < clip(v0) - .07:
                    block(u, e, v0, v1, face, at, seed + r * 7.3 + u, clip=clip)
                u = e


def gable_half(v):
    """half width of the gable walls above the eaves"""
    if v <= EV:
        return OX
    return max(0, OX * (1 - (v - EV) / (APEX - .06 - EV)))


def arch_half(v):
    """what the door and its pointed surround take from the middle of the front wall"""
    if v < DT:
        return .98
    t = (v - DT) / 1.08
    return max(0, .98 * (1 - t ** 1.7)) if t < 1 else 0


# ── the core of the walls (their inner faces are the chamber's), floor and ceiling ──
S.box(OX - IX, EV - 0.02, 2 * OZ - .004, (-(OX + IX) / 2, (EV - .02) / 2 + .001, 0), "", "lining", .004, uv="box")
with S.part(name="wall R core", longest=.6):
    S.box(OX - IX, EV - 0.02, 2 * OZ - .004, ((OX + IX) / 2, (EV - .02) / 2 + .001, 0), "", "lining", .004, uv="box")
# the back wall with its gable, one plate
S.plate([(-OX, .001), (OX, .001), (OX, CORE), (0, APEX - .02), (-OX, CORE)], [], OZ - IZ, (0, 0, -OZ), "", "lining", .004, seg=1)
# the front wall with the doorway
S.plate([(-OX, .001), (-DW, .001), (-DW, DT), (DW, DT), (DW, .001), (OX, .001), (OX, CORE), (0, APEX - .02), (-OX, CORE)], [], OZ - IZ, (0, 0, IZ), "", "lining", .004, seg=1)
with S.part(name="ceiling", longest=.5):
    S.box(2 * IX + .1, .16, 2 * IZ + .1, (0, CE + .08, 0), "", "lining", .01)
with S.part(name="floor", longest=.6):
    S.box(2 * IX + .1, FL - .10, 2 * IZ + .1, (0, (FL - .10) / 2 + .002, 0), "", "lining", .002)
for i in range(4):      # floor flags
    for k in range(6):
        with S.part(name=f"flag {i * 6 + k + 1}", longest=.6):
            S.box(2 * IX / 4 - .012, .102, 2 * IZ / 6 - .012, (-IX + (i + .5) * 2 * IX / 4, FL - .051 - g.random() * .004, -IZ + (k + .5) * 2 * IZ / 6), "", "flags", .008)
S.box(2 * DW - .01, FL - .002, OZ - IZ - .004, (0, (FL - .002) / 2, (IZ + OZ) / 2), "", "flags", .008)

# ── the facing ──
below = course_rows(.46, EV)
lay("+z", OZ, below, lambda v: OX + .02, arch_half, 1)
lay("-z", OZ, below, lambda v: OX + .02, None, 2)
lay("+x", OX, below, lambda v: OZ, None, 3)
lay("-x", OX, below, lambda v: OZ, None, 4)
gab = course_rows(EV, APEX - .08)
lay("+z", OZ, gab, None, arch_half, 5, rake)
lay("-z", OZ, gab, None, None, 6, rake)

# the plinth round the foot and the string course under the eaves
for name, y, h, out, sy in (("plinth", 0, .46, .12, 1), ("string course", EV - .06, .13, .09, 1)):
    for face, at, half in (("+x", OX, OZ), ("-x", OX, OZ), ("+z", OZ, OX), ("-z", OZ, OX)):
        u = -half - .04
        while u < half + .03:
            e = min(half + .04, u + .7 + g.random() * .5)
            if half + .04 - e < .3:
                e = half + .04
            if name == "string course" and face == "+z":      # one stone each side of the arch, which it stops against
                for a0_, a1_ in ((-half - .04, -1.02), (1.02, half + .04)):
                    block(a0_, a1_, y + .002, y + h, face, at, 11 + a0_, out, name=name, rough=.08)
                break
            elif not (name == "plinth" and face == "+z" and e > -.66 and u < .66):
                block(u, e, y + .002, y + h, face, at, 11 + u, out, name=name, rough=.25 if name == "plinth" else .08)
            elif u < -.66:
                block(u, -.66, y + .002, y + h, face, at, 11 + u, out, name=name, rough=.25)
            elif e > .66:
                block(.66, e, y + .002, y + h, face, at, 11 + u, out, name=name, rough=.25)
            u = e
# buttresses: at the corners and two on each long side, stepped, each step sloped on top
def buttress(x, z, nx, nz, w=.36):
    for y0, y1, d in ((0, .95, .20), (.95, 2.05, .15), (2.05, 2.72, .10)):
        cx, cz = x + nx * d / 2, z + nz * d / 2
        sx, sz = (d, w) if nx else (w, d)
        with S.part(name="wall R buttress" if nx > 0 else "buttress", longest=.45):
            S.box(sx, y1 - y0 - .09, sz, (cx, y0 + (y1 - y0 - .09) / 2 + .001, cz), "", "stone", .02)
            # its weathered slope
            bm = bmesh.new()
            top = y1 - .09
            if nx:
                pts = [(x, top, z - w / 2 - .01), (x + nx * (d + .015), top, z - w / 2 - .01), (x, y1 + .03, z - w / 2 - .01)]
                pts2 = [(p[0], p[1], z + w / 2 + .01) for p in pts]
            else:
                pts = [(x - w / 2 - .01, top, z), (x - w / 2 - .01, top, z + nz * (d + .015)), (x - w / 2 - .01, y1 + .03, z)]
                pts2 = [(x + w / 2 + .01, p[1], p[2]) for p in pts]
            a = [bm.verts.new(p) for p in pts]
            b = [bm.verts.new(p) for p in pts2]
            for i in range(3):
                bm.faces.new([a[i], a[(i + 1) % 3], b[(i + 1) % 3], b[i]])
            bm.faces.new(a)
            bm.faces.new(b[::-1])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            S._add(S._from_bm(bm), "", "coping", bevel=.006, angle=40)


for s in (-1, 1):
    for z in (-1.15, 1.0):
        buttress(s * OX, z, s, 0)
    for zs in (-1, 1):
        buttress(s * OX, zs * (OZ - .19), s, 0)
        buttress(s * (OX - .20), zs * OZ, 0, zs, .38)

# ── the gables' coping, their shoulder stones, the finial ──
for zc in (OZ - .12, -OZ + .12):
    for s in (-1, 1):
        a = Vector((s * (OX + .10), EV + .10, zc))
        b = Vector((0, APEX, zc))
        d = b - a
        n = 4
        for i in range(n):
            p, q = a + d * (i / n), a + d * ((i + 1) / n)
            with S.part(name="coping", longest=.5):
                S.box((q - p).length - .008, .16, .34, (((p.x + q.x) / 2), (p.y + q.y) / 2 + .02, zc), "", "coping", .025, rot=[("Z", math.degrees(math.atan2(q.y - p.y, q.x - p.x)))])
        with S.part(name="shoulder stone", longest=.4):
            S.box(.30, .30, .42, (s * (OX + .08), EV + .10, zc), "", "coping", .045)
            S.lathe([(0, 0), (.20, 0), (0, .20)], (s * (OX + .08), EV + .25, zc), "", "coping", "Y", 4, rot=[("Y", 45)])
with S.part(name="finial", longest=.2):
    zc = OZ - .12
    S.box(.30, .12, .34, (0, APEX + .10, zc), "", "coping", .03)
    S.lathe([(0, 0), (.085, 0), (.055, .06), (.075, .12), (.045, .17), (0, .17)], (0, APEX + .15, zc), "", "coping", "Y", 12)
    S.box(.07, .19, .06, (0, APEX + .40, zc), "", "coping", .018)
    S.box(.20, .06, .06, (0, APEX + .405, zc), "", "coping", .018)

# ── the slate roof: courses of slate lapping down both slopes ──
slope = math.atan2(RIDGE - EV, OX + .16)
run = math.hypot(RIDGE - EV, OX + .16)
NS = 16
for s in (-1, 1):
    for i in range(NS):
        t = (i + .5) / NS * run
        x = s * ((OX + .16) - t * math.cos(slope))
        y = EV + t * math.sin(slope) + .036 + .006
        with S.part(name="slates", longest=.8):
            S.box(run / NS + .05, .028, 2 * OZ - .44, (x, y, 0), "", "slate", .003, rot=[("Z", -s * (math.degrees(slope) - 3.2))], uv="box", seg=1)
    with S.part(name="roof boards", longest=.8):
        S.box(run, .05, 2 * OZ - .46, (s * (OX + .16) / 2, (EV + RIDGE) / 2 - .012, 0), "", "lining", .004, rot=[("Z", -s * math.degrees(slope))])
with S.part(name="roof ridge", longest=.5):
    P.sweep([(0, RIDGE + .075, -OZ + .25), (0, RIDGE + .075, OZ - .25)], .065, "", "coping", 14, step=.3)

# ── the doorway: jambs, lintel, the pointed arch and its filled head, two colonettes, the year stone ──
for s in (-1, 1):
    y = FL + .002
    for i, h in enumerate((.52, .52, .52, .52)):
        with S.part(name="jamb", longest=.3):
            S.box(.16 if i % 2 else .20, h - .012, .10, (s * (DW + (.08 if i % 2 else .10) + .004), y + h / 2, OZ + .02), "", "coping", .012)
        y += h
    cx = s * .90
    with S.part(name="colonette", longest=.3):
        S.lathe([(0, 0), (.11, 0), (.11, .06), (.085, .09), (.095, .11), (.068, .14), (.064, 1.90), (.082, 1.93), (.070, 1.96), (.105, 2.06), (.115, 2.11), (0, 2.11)], (cx, FL, OZ + .12), "", "coping", "Y", 20)
with S.part(name="lintel", longest=.3):
    S.box(2 * DW + .44, .20, .14, (0, DT + .11, OZ + .035), "", "coping", .02)
spring, rise = DT + .22, .78
for s in (-1, 1):
    pts = [(s * .92 * (1 - (i / 14) ** 1.7), spring + rise * (i / 14), OZ + .07) for i in range(15)]
    P.sweep(pts, .085, "", "coping", 10, step=.05)
    P.sweep([(p[0] * .82, spring + (p[1] - spring) * .84, OZ + .085) for p in pts], .035, "", "coping", 8, step=.05)
with S.part(name="arch head", longest=.2):
    head = [(-.90, spring - .012)] + [(-.90 * (1 - (i / 12) ** 1.7), spring + rise * .96 * (i / 12)) for i in range(1, 13)] + [(.90 * (1 - (i / 12) ** 1.7), spring + rise * .96 * (i / 12)) for i in range(11, -1, -1)]
    S.plate(head, [], .06, (0, 0, OZ - .01), "", "lining", .006, seg=1)
    P.ring([(.17, 0), (.22, 0), (.205, .035), (.185, .035)], (0, spring + .28, OZ + .045), "", "coping", "Z", 36)
    for i in range(4):      # a four-leaf rose cut in the medallion
        a = math.pi / 4 + i * math.pi / 2
        P.ring([(.045, 0), (.082, 0), (.070, .022), (.055, .022)], (.075 * math.cos(a), spring + .28 + .075 * math.sin(a), OZ + .046), "", "coping", "Z", 24)
    S.lathe([(0, 0), (.040, 0), (.030, .030), (0, .036)], (0, spring + .28, OZ + .048), "", "coping", "Z", 20)
with S.part(name="year stone", longest=.3):
    S.box(.56, .30, .08, (0, 4.18, OZ + .03), "", "coping", .02)
text("1879", .17, (0, 4.18, OZ + .07), "", "coping", depth=.016, fat=.02)

# ── the steps ──
for i in range(3):
    with S.part(name=f"step {i + 1}", longest=.4):
        S.box(2.0 - i * .16, FL - i * .15 - .004, .20, (0, (FL - i * .15 - .004) / 2, 3.05 + .10 + i * .20), "", "coping", .016)
S.box(1.32, FL - .006, .13, (0, (FL - .006) / 2, OZ + .07), "", "coping", .006)

# ── the iron door: its hinge line at its left edge, just outside its skin ──
HX, HZ = -.645, OZ + .135
DR = S.node("vault door", (HX, (FL + DT) / 2, HZ))
with S.part(longest=.25):
    S.box(1.262, DT - FL + .006, .040, (0, (FL + DT) / 2 + .003, OZ + .108), DR, "iron", .008)      # it passes under the lintel
    for y in (FL + .30, FL + 1.05, FL + 1.80):
        S.box(1.20, .085, .014, (.02, y, OZ + .132), DR, "iron", .004)
        for i in range(9):
            S.lathe([(0, 0), (.017, 0), (.014, .008), (0, .012)], (-.52 + i * .132, y, OZ + .139), DR, "iron", "Z", 10)
    for x in (-.56, .56):
        S.box(.06, DT - FL - .10, .012, (x, (FL + DT) / 2, OZ + .130), DR, "iron", .004)
# the ring hangs from its boss and leans out: its lower bar stands 5 cm off the door, room for a hand's fingers behind it
with S.part(name="door ring", longest=.03):
    P.sweep([(.40 + .065 * math.cos(2 * math.pi * i / 40), FL + 1.00 + .065 * math.sin(2 * math.pi * i / 40), OZ + .155 + .032 * (1 - math.sin(2 * math.pi * i / 40)) / 2) for i in range(40)], .0085, DR, "iron", 10, closed=True, step=.012)
with S.part(name="door pull boss", longest=.05):
    S.lathe([(0, 0), (.040, 0), (.034, .014), (.012, .020), (.012, .034), (0, .034)], (.40, FL + 1.068, OZ + .139), DR, "iron", "Z", 16)
for y in (FL + .25, FL + 1.85):
    for k in (-.13, .13):
        S.cyl(.014, .07, (HX, y + k, HZ), "", "iron", "Y", 14, .002)
    S.cyl(.007, .34, (HX, y, HZ), "", "iron", "Y", 10, 0)
    S.box(.07, .30, .010, (HX - .045, y, OZ + .075), "", "iron", .002)

# ── inside: shelves on both walls, coffins on them, a bier with a coffin, a lantern on its chain, a stone on the back wall ──
for s in (-1, 1):
    side = "L" if s < 0 else "R"
    for k, y in enumerate((1.02, 1.92)):
        with S.part(name=f"shelf {side}{k + 1}", longest=.4):
            S.box(.66, .085, 4.50, (s * (IX - .33), y, -.15), "", "flags", .012)
        for z in (-2.25, -.75, .75, 1.98):
            with S.part(name=f"corbel {side}{k + 1}", longest=.3):
                S.plate([(0, 0), (.44, 0), (.44, -.06), (.08, -.30), (0, -.30)], [], .10, (s * (IX + .004), y - .042, z - .05), "", "coping", .012, rot=[("Y", 180)] if s > 0 else [])


def coffin(at, ry, tag, mat="coffinwood"):
    """a six-sided coffin, broad at the shoulders, with its cover board and two brass-less iron loops a side"""
    out = [(-.14, -.97), (.14, -.97), (.30, .38), (.19, .97), (-.19, .97), (-.30, .38)]
    ca, sa = math.cos(ry), math.sin(ry)
    with S.part(name=f"coffin {tag}", longest=.35):
        for y0, y1, k in ((0, .30, .93), (.30, .345, 1.04), (.345, .40, .86)):
            bm = bmesh.new()
            a = [bm.verts.new((at[0] + x * k * ca + z * (k if k > 1 else 1) * sa, at[1] + y0, at[2] - x * k * sa + z * (k if k > 1 else .995) * ca)) for x, z in out]
            b = [bm.verts.new((at[0] + x * (k + (.05 if y0 == 0 else 0)) * ca + z * sa, at[1] + y1, at[2] - x * (k + (.05 if y0 == 0 else 0)) * sa + z * ca)) for x, z in out]
            for i in range(6):
                bm.faces.new([a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]])
            bm.faces.new(a[::-1])
            bm.faces.new(b)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            S._add(S._from_bm(bm), "", mat, bevel=.008, angle=30)
    with S.part(name=f"coffin irons {tag}", longest=.2):
        for side_ in (-1, 1):
            for z in (-.45, .40):
                x = side_ * (.14 + (.30 - .14) * (z + .97) / 1.35 + .012)
                P.sweep([(at[0] + x * ca + (z + d) * sa, at[1] + .18 - .045 * math.sin(math.pi * (d + .07) / .14), at[2] - x * sa + (z + d) * ca) for d in (-.07, -.045, -.02, .02, .045, .07)], .008, "", "iron", 8)


coffin((-1.52, 1.064, -1.00), 0, "1")
coffin((-1.52, 1.964, .55), math.pi, "2")
coffin((1.52, 1.064, .40), math.pi, "3")
coffin((1.52, 1.964, -1.30), 0, "4")
for z in (-.85, .05):
    with S.part(name="trestle", longest=.3):
        S.box(.66, .06, .10, (.0, FL + .50, z - .35), "", "coffinwood", .008)
        for x in (-.27, .27):
            S.box(.06, .48, .07, (x, FL + .24, z - .35), "", "coffinwood", .008)
coffin((0, FL + .532, -.75), 0, "5", "coffindark")
with S.part(name="wall stone", longest=.3):
    S.box(1.10, .80, .05, (0, 1.95, -IZ + .02), "", "coping", .014)
    S.box(.075, .46, .03, (0, 1.95, -IZ + .055), "", "coping", .012)
    S.box(.30, .075, .03, (0, 2.03, -IZ + .055), "", "coping", .012)
# lantern
LY = 2.50
P.sweep([(0, CE - .002, .75), (0, LY + .20, .75)], .008, "", "iron", 8)
with S.part(name="lantern", longest=.1):
    P.ring([(.06, -.008), (.10, -.008), (.10, .008), (.06, .008)], (0, LY - .13, .75), "", "iron", "Y", 8)
    S.lathe([(0, .14), (.115, .14), (.02, .21), (0, .21)], (0, LY, .75), "", "iron", "Y", 8)
    S.lathe([(0, -.15), (.03, -.138), (0, -.125)], (0, LY, .75), "", "iron", "Y", 8)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        S.box(.012, .28, .012, (.085 * math.cos(a), LY + .005, .75 + .085 * math.sin(a)), "", "iron", .002)
    S.cyl(.016, .12, (0, LY - .062, .75), "", "wax", "Y", 12, .003)
    S.lathe([(0, 0), (.012, .016), (.006, .040), (0, .058)], (0, LY, .75), "", "flame", "Y", 10)
S.write(OUT / "stone_crypt_mesh.js", longest=.35, reach=.35, rays=10)
