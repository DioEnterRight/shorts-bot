"""town_hall.py: a small brick American (New England) town hall of about 1898, whole: 30 ft front, granite foot, round-arched door and windows, hip slate roof, a front tower with a clock and an open belfry;
inside an entrance hall with a U-shaped stair, the town clerk's office with a records vault, the meeting hall with a platform, a gallery on the front side and the clock room in the tower.
Front +Z, y 0 the ground, the main front wall at z = 0, the tower's face at z = .9. Output town_hall_mesh.js; module lib/en/props/town_hall.js. Facts: models/proof/town_hall/rounds.md."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S
import ward_parts as P
from hb_parts import text
from mathutils import Vector

OUT = Path(sys.argv[-1])
S.reset()
g = random.Random(41)
HX, T, D = 4.57, .35, 13.4              # half width, wall, depth
IX, FL, GF, CE, WT = HX - T, .60, 3.73, 6.45, 6.70      # inside half width, hall floor, gallery floor, ceiling, top of the walls
TX, TZ, TB, TT = 1.65, .90, -2.40, .30  # tower: half width, face, back, wall
TI = TX - TT
BT = 9.90                               # top of the tower's brickwork
CF, CC = 6.70, 9.78                     # clock room: floor, ceiling
DY = 8.30                               # the middle of the dial
PZ = -4.10                              # the wall between the front rooms and the hall (.15 thick)
GZ = -5.60                              # the edge of the gallery
BZ = -(D - T)                           # the inside of the back wall
UF = GF - .23                           # the ceiling under the gallery
RS = (GF - FL) / 18                     # a riser; the stair has 9 + 9

FRONT, TOWER, BACK = ("z", 0, 1), ("z", TZ, 1), ("z", -D, -1)
LEFT, RIGHT = ("x", -HX, -1), ("x", HX, 1)


def B(x0, x1, y0, y1, z0, z1, mat, node="", bevel=.004, seg=1, rot=None):
    return S.box(x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), node, mat, bevel, rot, seg)


# a face F = (axis, place, out): u runs along x on a z face and back from the front (-z) on an x face, v up, d out of the wall
def at(F, u, v, d):
    return (u, v, F[1] + F[2] * d) if F[0] == "z" else (F[1] + F[2] * d, v, -u)


def bx(F, u0, u1, v0, v1, d0, d1, mat, node="", bevel=.004, seg=1):
    a, b = at(F, u0, v0, d0), at(F, u1, v1, d1)
    lo, hi = [min(p, q) for p, q in zip(a, b)], [max(p, q) for p, q in zip(a, b)]
    return B(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], mat, node, bevel, seg)


def pl(F, pts, holes, d0, d1, mat, node="", bevel=.003):
    lo = min(F[1] + F[2] * d0, F[1] + F[2] * d1)
    if F[0] == "z":
        return S.plate(pts, holes, abs(d1 - d0), (0, 0, lo), node, mat, bevel, seg=1)
    return S.plate(pts, holes, abs(d1 - d0), (lo, 0, 0), node, mat, bevel, [("Y", 90)], seg=1)


def grid(ob, F, us, vs):
    """cut a big flat plate along whole lines first: the export then halves no edge, which left triangles of no width at all (a graphics card may draw such a needle anywhere)"""
    ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))   # the bevel first: a bevel over cut edges folds
    ob.modifiers.clear()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    cuts = [((u, 0, 0), (1, 0, 0)) if F[0] == "z" else ((0, 0, -u), (0, 0, 1)) for u in us] + [((0, v, 0), (0, 1, 0)) for v in vs]
    for co, no in cuts:
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], dist=1e-4, plane_co=co, plane_no=no)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(6):   # a corner on the line between two others (an arch's crown): turn the long edge over into the triangle beside it
        thin = {max(f.edges, key=lambda e: e.calc_length()) for f in bm.faces if f.calc_area() < 1e-5 * max(e.calc_length() for e in f.edges)}
        if not thin:
            break
        bmesh.ops.rotate_edges(bm, edges=list(thin), use_ccw=False)
    bm.to_mesh(ob.data)
    bm.free()


def rod(F, u, v, d0, d1, r, mat, node="", seg=12):
    return S.cyl(r, abs(d1 - d0), at(F, u, v, (d0 + d1) / 2), node, mat, "Z" if F[0] == "z" else "X", seg, min(.002, r * .3))


def rect(a, b, c, d):
    return [(a, c), (b, c), (b, d), (a, d)]


def head(c, w, spring, rise, n=16):
    """the arched head of an opening, right to left"""
    R = (w * w / 4 + rise * rise) / (2 * rise)
    a = math.asin(min(1, w / 2 / R))
    return [(c + R * math.sin(a - 2 * a * i / n), spring - (R - rise) + R * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]


def arch(c, w, sill, spring, rise=None, n=16):
    return [(c - w / 2, sill), (c + w / 2, sill), *head(c, w, spring, w / 2 if rise is None else rise, n)]


def band(c, w0, w1, spring):
    """a flat half ring from inner width w0 to outer width w1"""
    return [*head(c, w1, spring, w1 / 2), *reversed(head(c, w0, spring, w0 / 2))]


def crown(F, c, w, spring, rise, name, rings=2, mat="brick", d=.012):
    """rows of rowlock bricks over an arch"""
    rise = w / 2 if rise is None else rise
    R = (w * w / 4 + rise * rise) / (2 * rise)
    a0 = math.asin(min(1, w / 2 / R))
    with S.part(name=name, longest=2.4):
        for k in range(rings):
            r = R + .058 + k * .114
            n = int(2 * a0 * r / .080)
            for i in range(n):
                a = -a0 + 2 * a0 * (i + .5) / n
                th, dd = .05 + .012 * k, d + .012 * k + g.uniform(-.0015, .0015) - .025 - .006 * k
                p = at(F, c + r * math.sin(a), spring - (R - rise) + r * math.cos(a), dd)
                if F[0] == "z":
                    S.box(.070, .107, th, p, "", mat, 0, [("Z", -math.degrees(a))], 1)
                else:
                    S.box(th, .107, .070, p, "", mat, 0, [("X", -math.degrees(a))], 1)


# ---- the holes. (name, face, centre, width, sill, springing, rise, wall, the brick skin's recess)
HU = (6.75, 8.95, 11.15)                 # the three tall windows of each side
SEG = .12
WINS = [("window hall L1", LEFT, HU[0]), ("window hall L2", LEFT, HU[1]), ("window hall L3", LEFT, HU[2]), ("window hall R1", RIGHT, HU[0]), ("window hall R2", RIGHT, HU[1]), ("window hall R3", RIGHT, HU[2])]
WINS = [(n, f, c, 1.15, 1.75, 4.55, None) for n, f, c in WINS]
WINS += [("window stair", FRONT, -3.11, 1.1, 2.85, 5.15, None), ("window gallery front", FRONT, 3.11, 1.1, 4.45, 5.15, None), ("window office front", FRONT, 3.11, 1.1, 1.5, 2.95, SEG),
         ("window gallery L", LEFT, 2.2, 1.1, 4.45, 5.15, None), ("window gallery R", RIGHT, 2.2, 1.1, 4.45, 5.15, None), ("window office side", RIGHT, 2.2, 1.1, 1.5, 2.95, SEG),
         ("window tower", TOWER, 0, 1.3, 4.60, 5.55, None), ("window back 1", BACK, -3.0, 1.0, 3.1, 4.7, SEG), ("window back 2", BACK, 1.4, 1.0, 3.1, 4.7, SEG),
         ("window clock L", ("x", -TX, -1), .75, .6, 8.0, 8.9, None), ("window clock R", ("x", TX, 1), .75, .6, 8.0, 8.9, None)]
DOORF = (-.8, .8, FL, 2.66)              # the front door under its round fanlight
DOORB = (3.0, 3.94, FL, 2.72)            # the back door
RECESS = 1.9


def holes(face, clip=None):
    return [arch(c, w, s, sp, r) for n, f, c, w, s, sp, r in WINS if f == face and (clip is None or clip[0] < c < clip[1])]


# ---- the brick walls: an outer skin with round-arched recesses, an inner one with the openings
SK = .07
SIDE = (2.2, 3.7, 5.2, HU[0], 7.85, HU[1], 10.05, HU[2], 12.3)   # where the side walls are cut: through every arch's crown and between
for tag, s in (("L", -1), ("R", 1)):
    a, b = sorted((s * TX, s * HX))
    c = s * 3.11
    with S.part(name=f"front wall {tag}", longest=2.0):
        pl(FRONT, rect(a, b, 0, WT), [arch(c, RECESS, 1.2, 5.1)], -SK, 0, "brick")
        pl(FRONT, rect(a, b, 0, WT), holes(FRONT, (a, b)), -T, -SK, "brickdark")
    side = LEFT if s < 0 else RIGHT
    cut = SIDE, [WT * i / 4 for i in (1, 2, 3)]
    with S.part(name=f"wall {tag} brick", longest=3):
        grid(pl(side, rect(T, D - T, 0, WT), [arch(u, 1.75, 1.2, 4.62) for u in HU] + [arch(2.2, RECESS, 1.2, 5.1)], -SK, 0, "brick"), side, *cut)
        grid(pl(side, rect(T, D - T, 0, WT), holes(side), -T, -SK, "brickdark"), side, *cut)
    with S.part(name=f"tower wall {tag}", longest=2.0):
        tw = ("x", s * TX, s)
        pl(tw, rect(-TZ + TT, -TB - TT, 0, BT), [arch(.75, .6, 8.0, 8.9)], -TT, 0, "brick")
with S.part(name="back wall", longest=2.2):
    pl(BACK, rect(-HX, HX, 0, WT), [*holes(BACK), rect(*DOORB)], -T, 0, "brick")
with S.part(name="tower front", longest=1.6):
    pl(TOWER, [(-TX, 0), (-.92, 0), *head(0, 1.84, 2.66, .92)[::-1], (.92, 0), (TX, 0), (TX, BT), (-TX, BT)], [arch(0, 1.6, 4.4, 5.55), arch(0, 2.0, 7.0, DY, 1.0, 28)], -SK, 0, "brick")
    pl(TOWER, rect(-TX, TX, 0, BT), [arch(0, 1.6, FL, 2.66), arch(0, 1.3, 4.60, 5.55), [(.5 * math.cos(q * math.pi / 14), DY + .5 * math.sin(q * math.pi / 14)) for q in range(28)]], -TT, -SK, "brickdark")
with S.part(name="tower back", longest=2.0):
    pl(("z", TB, -1), rect(-TX, TX, CE, BT), [], -TT, 0, "brick")

# rowlock rows over the arches, stone sills, raised brick fields under the upper windows
for n, F, c, w, s, sp, r in WINS:
    nm = n.replace("window", "arch bricks")
    crown(F, c, w, sp, r, nm, 2, d=-SK + .02 if F in (FRONT, LEFT, RIGHT, TOWER) else .012)
    with S.part(name=n.replace("window", "sill"), longest=2.4):
        o = -SK if F in (FRONT, LEFT, RIGHT, TOWER) else 0
        bx(F, c - w / 2 - .09, c + w / 2 + .09, s - .11, s, -.2, o + .05, "granite", bevel=.012, seg=2)
for F, c in [(FRONT, -3.11), (FRONT, 3.11), (LEFT, 2.2), (RIGHT, 2.2)]:
    crown(F, c, RECESS, 5.1, None, f"hood {F[0]}{F[2]} {c}", 1, d=.02)
for F in (LEFT, RIGHT):
    for i, u in enumerate(HU):
        crown(F, u, 1.75, 4.62, None, f"hood {'L' if F is LEFT else 'R'}{i + 1}", 1, d=.02)
with S.part(name="brick fields", longest=1.4):
    for F, c in ((FRONT, 3.11), (RIGHT, 2.2), (LEFT, 2.2)):
        for k in (-1, 1):
            bx(F, c + k * .28 - .23, c + k * .28 + .23, 3.42, 4.12, -SK - .01, -SK + .035, "brick", bevel=.008)
    for k in (-1, 1):
        bx(FRONT, -3.11 + k * .28 - .23, -3.11 + k * .28 + .23, 1.45, 2.5, -SK - .01, -SK + .035, "brick", bevel=.008)
        bx(LEFT, 2.2 + k * .28 - .23, 2.2 + k * .28 + .23, 1.6, 2.7, -SK - .01, -SK + .035, "brick", bevel=.008)
crown(TOWER, 0, 1.84, 2.66, None, "entry arch bricks", 2, d=.03)
crown(TOWER, 0, 2.0, DY, 1.0, "dial arch bricks", 2, d=.03)
with S.part(name="tower courses", longest=4):
    for y0, y1, o in ((6.60, 6.72, .05), (6.72, 6.80, .075), (9.62, 9.70, .05), (9.78, 9.90, .09)):
        B(-TX - o, TX + o, y0, y1, TZ - .1, TZ + o, "brick")
        for s in (-1, 1):
            B(min(s * TX, s * (TX + o)) - (.05 if s > 0 else 0), max(s * TX, s * (TX + o)) + (.05 if s < 0 else 0), y0, y1, TB, TZ - .1, "brick")
        if y0 > 9:
            B(-TX - o, TX + o, y0, y1, TB - o, TB + .05, "brick")
    for i in range(24):                 # a row of dentils under the top courses, on three sides
        q = (i + .5) / 24
        x, z = -TX + 2 * TX * q, TZ + (TB - TZ) * q
        B(x - .035, x + .035, 9.70, 9.78, TZ - .02, TZ + .07, "brick", bevel=0)
        for s in (-1, 1):
            B(s * (TX + .025) - .045, s * (TX + .025) + .045, 9.70, 9.78, z - .035, z + .035, "brick", bevel=0)
with S.part(name="eave courses", longest=5):
    for s in (-1, 1):
        a, b = sorted((s * TX, s * (HX + .05)))
        B(a, b, 6.42, 6.50, -.02, .05, "brick")
        B(min(s * HX, s * (HX + .05)), max(s * HX, s * (HX + .05)), 6.42, 6.50, -D, 0, "brick")
        for i in range(14):
            x = s * (TX + .12 + (HX - TX - .2) * i / 13)
            B(x - .04, x + .04, 6.32, 6.42, -.02, .035, "brick", bevel=0)
        for i in range(60):
            z = -.1 - (D - .2) * i / 59
            B(s * (HX + .008) - .028, s * (HX + .008) + .028, 6.32, 6.42, z - .04, z + .04, "brick", bevel=0)
    B(-HX - .05, HX + .05, 6.42, 6.50, -D - .05, -D + .02, "brick")

# the granite foot: rock-faced blocks in two courses, a dressed course over them
with S.part(name="granite foot", longest=5):
    def course(F, a, b):
        for j in range(2):
            u, k = a, 0
            while u < b - .02:
                w = min(g.uniform(.45, .8) if (k or j) else .32, b - u)
                if b - u - w < .25:
                    w = b - u
                d = .05 + g.uniform(0, .03)
                bx(F, u + .004, u + w - .004, .24 * j + .004, .24 * j + .236, -.02, d, "rock", bevel=.018)
                u, k = u + w, k + 1
        bx(F, a, b, .48, .57, -.02, .06, "granite", bevel=.012)
    course(FRONT, TX, HX + .05)
    course(FRONT, -HX - .05, -TX)
    course(LEFT, 0, D)
    course(RIGHT, 0, D)
    course(BACK, -HX - .05, HX + .05)
    course(("x", -TX, -1), -TZ, 0)
    course(("x", TX, 1), -TZ, 0)
    for a, b in ((-TX - .05, -1.5), (1.5, TX + .05)):
        course(TOWER, a, b)

# ---- front steps, back steps
with S.part(name="front steps", longest=1.0):
    B(-1.5, 1.5, 0, FL, TZ - .05, 2.0, "granite", bevel=.015, seg=2)
    B(-.80, .80, FL - .1, FL + .004, TZ - TT - .01, TZ + .02, "granite", bevel=.004)       # the door stone
    for i in range(3):
        B(-1.5, 1.5, 0, FL - .15 * (i + 1), 2.0 + .3 * i, 2.3 + .3 * i, "granite", bevel=.015, seg=2)
    for s in (-1, 1):
        B(s * 1.68 - .18, s * 1.68 + .18, 0, .70, TZ, 2.92, "rock", bevel=.02, seg=2)
        B(s * 1.68 - .21, s * 1.68 + .21, .70, .80, TZ, 2.95, "granite", bevel=.015, seg=2)
with S.part(name="back steps", longest=1.0):
    B(2.8, 4.14, 0, FL, -D - .75, -D + .02, "granite", bevel=.015, seg=2)
    for i in range(3):
        B(2.8, 4.14, 0, FL - .15 * (i + 1), -D - 1.05 - .3 * i, -D - .75 - .3 * i, "granite", bevel=.015, seg=2)
    B(DOORB[0], DOORB[1], FL - .1, FL + .002, -D, -D + T, "granite", bevel=.004)
for s, nm in ((-1, "step lamp L"), (1, "step lamp R")):
    with S.part(name=nm, longest=1.4):
        x, z = s * 1.68, 2.62
        S.lathe([(0, 0), (.13, 0), (.13, .03), (.085, .06), (.06, .16), (.045, .3), (.038, 1.5), (.055, 1.53), (.055, 1.57), (.04, 1.6), (.09, 1.67), (.10, 1.70), (0, 1.70)], (x, .80, z), "", "iron", "Y", 14)
        S.lathe([(.075, 0), (.12, .05), (.155, .13), (.16, .19), (.14, .27), (.09, .33), (.05, .35), (0, .352)], (x, 2.50, z), "", "globe", "Y", 20)

# ---- the stone with the words
with S.part(name="name stone", longest=1.0):
    B(-1.32, 1.32, 3.83, 4.29, TZ - .03, TZ + .05, "limestone", bevel=.015, seg=2)
    text("TOWN HALL", .37, (0, 4.06, TZ + .05), "", "letters", .02, space=1.12)


# ---- the windows
def topline(c, w, spring, rise):
    R = (w * w / 4 + rise * rise) / (2 * rise)
    return lambda u: spring - (R - rise) + math.sqrt(max(0, R * R - (u - c) ** 2))


def panes(c, w, y0, spring, rise, cols, bar=.024, rows=(), n=6):
    """the holes of a sash: cols wide, its top row ends in the arch"""
    f, out = topline(c, w, spring, rise), []
    pw = (w - (cols - 1) * bar) / cols
    ys = [y0, *rows]
    for i in range(cols):
        a = c - w / 2 + i * (pw + bar)
        for k, y in enumerate(ys):
            if k + 1 < len(ys):
                out.append(rect(a, a + pw, y, ys[k + 1] - bar))
            else:
                e = 1e-3
                out.append([(a, y), (a + pw, y)] + [(a + pw - pw * j / n, max(y + .02, f(min(max(a + pw - pw * j / n, c - w / 2 + e), c + w / 2 - e)))) for j in range(n + 1)])
    return out


SLIDE = {"window office side": "office window sash", "window hall R2": "hall window sash"}          # the two lower sashes that slide up
for n, F, c, w, s, sp, r in WINS:
    rise = w / 2 if r is None else r
    wall = TT if F[1] in (TZ, -TX, TX) else T
    cols = 2 if w < .8 else 3 if w > 1.12 else 2
    iw, fr = w - .13, .065                                   # inside the frame
    ir = max(.03, rise - fr * (1 if r is None else .3))
    isp = sp if r is None else sp - .02
    top = sp + rise
    ym = s + (top - s) * (.44 if sp - s > 2 else .5)
    if w < .8:
        ym = s + .5
    node = SLIDE.get(n, "")
    with S.part(name=n, longest=2.6):
        pl(F, arch(c, w, s, sp, r), [arch(c, iw, s + fr, isp, ir)], -.19, -.09, "trim")
        sw = iw + .02                                        # the upper sash, in front
        st = .045
        rows = [ym + (isp - ym) * .52] if isp - ym > .9 else []
        pl(F, arch(c, sw, ym - .02, isp, ir + .01), panes(c, sw - 2 * st, ym + .02, isp, ir - st + .01, cols, rows=rows), -.138, -.106, "trim", bevel=0)
        pl(F, arch(c, sw - .05, ym, isp, ir - .015), [], -.124, -.120, "glass", bevel=0)
    with S.part(name=node or n, longest=2.6):
        if node:
            S.node(node, at(F, c, s + fr, -.16))
        ls = []
        for i in range(cols):
            pw = (sw - 2 * st - (cols - 1) * .024) / cols
            a = c - sw / 2 + st + i * (pw + .024)
            half = [s + fr + .06, (s + fr + ym) / 2, ym - .02] if ym - s > .95 else [s + fr + .06, ym - .02]
            ls += [rect(a, a + pw, q0, q1 - (.024 if q1 < ym - .03 else 0)) for q0, q1 in zip(half, half[1:])]
        pl(F, rect(c - sw / 2 + .012, c + sw / 2 - .012, s + fr + .002, ym + .022), ls, -.176, -.144, "trim", node, 0)
        bx(F, c - sw / 2 + .03, c + sw / 2 - .03, s + fr + .03, ym - .01, -.162, -.158, "glass", node, 0)
        bx(F, c - .035, c + .035, ym + .0, ym + .03, -.19, -.176, "brass", node, .002)
        for k in (-1, 1):
            bx(F, c + k * .25 - .03, c + k * .25 + .03, s + fr + .018, s + fr + .034, -.198, -.176, "brass", node, 0)
    with S.part(name=n.replace("window", "casing"), longest=2.4):   # the lining of the reveal, the casing and the board inside
        inside = wall + .017
        if "clock" not in n:
            pl(F, arch(c, w, s, sp, r), [arch(c, w - .024, s + .012, sp, rise - .012)], -inside, -.19, "oak", bevel=0)
            pl(F, arch(c, w + .22, s - .02, sp, rise + .11), [arch(c, w - .01, s - .001, sp, rise - .005)], -inside - .022, -inside + .002, "oak", bevel=.005)
            bx(F, c - w / 2 - .15, c + w / 2 + .15, s - .045, s - .001, -inside - .075, -inside + .03, "oak", bevel=.008, seg=2)
            bx(F, c - w / 2 - .11, c + w / 2 + .11, s - .125, s - .045, -inside - .02, -inside + .002, "oak", bevel=.004)

# ---- the front door, its fanlight; the hall doors, the office door, the back door
def frame(name, F, u0, u1, y0, y1, dl, sd, wall0, wall1, sides=(1, 1), mat="oak"):
    """posts and head round a leaf whose middle is at dl and which swings toward sd; a stop behind it; a lining over the wall's thickness; casings on both faces"""
    with S.part(name=name, longest=2.4):
        for a, b in ((u0, u0 + .055), (u1 - .055, u1)):
            bx(F, a, b, y0, y1, dl - .065, dl + .065, mat)
        bx(F, u0 + .055, u1 - .055, y1 - .055, y1, dl - .065, dl + .065, mat)
        p, q = sorted((dl - sd * .027, dl - sd * .047))
        for a, b in ((u0 + .05, u0 + .078), (u1 - .078, u1 - .05)):
            bx(F, a, b, y0, y1 - .05, p, q, mat, bevel=.002)
        bx(F, u0 + .05, u1 - .05, y1 - .08, y1 - .05, p, q, mat, bevel=.002)
        bx(F, u0 + .05, u1 - .05, y0, y0 + .012, p, q, "brass", bevel=.002)
        for a, b in ((wall0, dl - .065), (dl + .065, wall1)):
            if b - a > .01:
                bx(F, u0, u0 + .02, y0, y1, a, b, mat, bevel=.002)
                bx(F, u1 - .02, u1, y0, y1, a, b, mat, bevel=.002)
                bx(F, u0 + .02, u1 - .02, y1 - .02, y1, a, b, mat, bevel=.002)
        for on, d0, d1 in ((sides[0], wall0 - .022, wall0 + .001), (sides[1], wall1 - .001, wall1 + .022)):
            if on:
                bx(F, u0 - .11, u0 + .012, y0, y1 + .11, d0, d1, mat, bevel=.005)
                bx(F, u1 - .012, u1 + .11, y0, y1 + .11, d0, d1, mat, bevel=.005)
                bx(F, u0 + .012, u1 - .012, y1 - .012, y1 + .11, d0, d1, mat, bevel=.005)


def leaf(node, F, u0, u1, y0, y1, dl, sd, hinge, glass, mat="door", pull=True):
    """a panelled leaf, hinge = 0 at u0, 1 at u1; the upper field is a pane when glass; a knob or a pull on both faces"""
    hu, fu = (u0, u1) if hinge == 0 else (u1, u0)
    S.node(node, at(F, hu, y0, dl + sd * .024))
    i = 1 if fu > hu else -1
    with S.part(name=node, longest=.7):
        for a, b in ((u0, u0 + .095), (u1 - .095, u1)):
            bx(F, a, b, y0, y1, dl - .024, dl + .024, mat, node, .003)
        lock = y0 + .92
        for v0, v1 in ((y0, y0 + .2), (lock - .08, lock + .08), (y1 - .11, y1)):
            bx(F, u0 + .094, u1 - .094, v0, v1, dl - .023, dl + .023, mat, node, .003)
        fields = [(y0 + .2, lock - .08)] + ([] if glass else [(lock + .08, y1 - .11)])
        for v0, v1 in fields:
            with S.part(longest=.19):
                bx(F, u0 + .09, u1 - .09, v0 - .005, v1 + .005, dl - .010, dl + .010, mat, node, 0)
                bx(F, u0 + .145, u1 - .145, v0 + .05, v1 - .05, dl - .018, dl + .018, mat, node, .014)
        if glass:
            bx(F, u0 + .085, u1 - .085, lock + .075, y1 - .105, dl - .003, dl + .003, "glass", node, 0)
            bx(F, (u0 + u1) / 2 - .012, (u0 + u1) / 2 + .012, lock + .08, y1 - .11, dl - .013, dl + .013, mat, node, .002)
    with S.part(name=node + " handle", longest=2.4):
        pu = fu - i * (.05 if pull else .072)
        for q in (-1, 1):
            f = dl + q * .024
            if pull:
                for v in (y0 + .82, y0 + 1.06):
                    rod(F, pu, v, f, f + q * .05, .011, "brass", node, 8)
                P.sweep([at(F, pu, y0 + .80, f + q * .052), at(F, pu, y0 + 1.08, f + q * .052)], .013, node, "brass", 8)
            else:
                bx(F, pu - .024, pu + .024, y0 + .82, y0 + 1.02, f - q * .001, f + q * .004, "brass", node, .002)
                rod(F, pu, y0 + .95, f, f + q * .045, .010, "brass", node)
                S.lathe([(0, 0), (.02, 0), (.030, .010), (.030, .022), (.02, .032), (0, .034)], at(F, pu, y0 + .95, f + q * .040), node, "brass", "Z" if F[0] == "z" else "X", 16,
                        rot=[("Y", 180)] if q * F[2] < 0 else None)
    with S.part(name=node + " frame butts", longest=2.4):     # the knuckles stand on the hinge line itself
        for v in (y0 + .22, (y0 + y1) / 2, y1 - .22):
            S.cyl(.008, .09, at(F, hu, v, dl + sd * .024), "", "brass", "Y", 8, 0)


x0, x1, y0, y1 = DOORF
frame("front door frame", TOWER, x0, x1, y0, y1, -.19, -1, -TT - .016, -.07, (1, 0), "trim")
leaf("front door L", TOWER, x0 + .059, -.002, FL + .008, y1 - .059, -.19, -1, 0, True)
leaf("front door R", TOWER, .002, x1 - .059, FL + .008, y1 - .059, -.19, -1, 1, True)
with S.part(name="front door L", longest=.16):
    bx(TOWER, -.016, .016, FL + .010, y1 - .061, -.219, -.2145, "door", "front door L", .001)
with S.part(name="fanlight", longest=2.4):
    f = topline(0, 1.6, 2.66, .8)
    fan = []
    for i in range(5):                   # five lights like a fan round a half disc
        a0, a1 = math.pi * i / 5 + .035, math.pi * (i + 1) / 5 - .035
        r0, r1 = .24, .70
        k0, k1 = .035 * .4 / r0, 0
        fan.append([(r1 * math.cos(a0 + (a1 - a0) * j / 6), 2.68 + r1 * math.sin(a0 + (a1 - a0) * j / 6)) for j in range(7)] + [(r0 * math.cos(a1 - k0 + (a0 - a1 + 2 * k0) * j / 4), 2.68 + r0 * math.sin(a1 - k0 + (a0 - a1 + 2 * k0) * j / 4)) for j in range(5)])
    pl(TOWER, arch(0, 1.6, 2.655, 2.66), fan, -.21, -.165, "trim", bevel=.004)
    pl(TOWER, head(0, 1.5, 2.67, .75), [], -.190, -.186, "glass", bevel=0)
    pl(TOWER, band(0, 1.56, 1.6, 2.66), [], -TT - .016, -.21, "trim")
    pl(TOWER, band(0, 1.58, 1.82, 2.66), [], -TT - .038, -TT - .014, "trim")
HP = ("z", PZ, 1)                        # the wall between the entrance hall and the hall; out = to the entrance
HD = (-.83, .83, FL, 2.80)
frame("hall door frame", HP, *HD, -.10, -1, -.15, 0)
leaf("hall door L", HP, HD[0] + .059, -.002, FL + .008, HD[3] - .059, -.10, -1, 0, True, "oakdoor")
leaf("hall door R", HP, .002, HD[1] - .059, FL + .008, HD[3] - .059, -.10, -1, 1, True, "oakdoor")
with S.part(name="hall door L", longest=.16):
    bx(HP, -.016, .016, FL + .010, HD[3] - .061, -.129, -.1245, "oakdoor", "hall door L", .001)
OP = ("x", TX, 1)                        # the wall between the entrance hall and the office; out = into the office
OD = (3.02, 3.94, FL, 2.72)
frame("office door frame", OP, *OD, -.07, 1, -TT - .016, .016)
leaf("office door", OP, OD[0] + .059, OD[1] - .059, FL + .008, OD[3] - .059, -.07, 1, 1, True, "oakdoor", False)
frame("back door frame", BACK, *DOORB, -.20, -1, -T - .016, 0, (1, 0), "trim")
leaf("back door", BACK, DOORB[0] + .059, DOORB[1] - .059, FL + .008, DOORB[3] - .059, -.20, -1, 1, True)
with S.part(name="back lintel", longest=1.4):
    bx(BACK, DOORB[0] - .12, DOORB[1] + .12, DOORB[3], DOORB[3] + .2, -.06, .02, "granite", bevel=.012, seg=2)

exec(compile((Path(__file__).parent / "town_hall_inside.py").read_text(encoding="utf-8"), "town_hall_inside.py", "exec"))
exec(compile((Path(__file__).parent / "town_hall_top.py").read_text(encoding="utf-8"), "town_hall_top.py", "exec"))
P.bounds()
S.write(OUT / "town_hall_mesh.js")
