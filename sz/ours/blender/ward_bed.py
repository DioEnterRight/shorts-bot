"""ward_bed.py: a government-hospital ward bed of white enamelled tube with a crank back rest. Output ward_bed_mesh.js; module lib/hi/props/ward_bed.js.
Length along Z (head -Z, foot +Z), width along X, y = 0 the floor. The soft things (mattress, sheet, pillow) are built flat; the module bends them over the back-rest hinge."""
import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix, Vector as V
import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
W = "enamel"
XP = .478                    # the posts and side rails, out from the middle
ZH, PY = -.25, .525          # the back-rest hinge
SY, NZ, LZ, LY, LL = .32, -.056, -.70, .448, .66   # the lift screw's height, the nut at rest, the lug on the back rest, the link

# ── head and foot frames: one bent tube each, two rails, bars ──
for z, h, mid, n in ((-1.0, 1.08, .80, 5), (1.0, .93, .72, 4)):
    with S.part(name="head frame" if z < 0 else "foot frame", longest=9):
        P.sweep(P.path([(-XP, .135, z), (-XP, h, z), (XP, h, z), (XP, .135, z)], .15, 14), .019, "", "rail", 32 if z > 0 else 20, uv="strip", step=.2)
        for y, r in ((mid, .012), (.50, .014)):
            P.sweep([(-XP, y, z), (XP, y, z)], r * 1.15, "", W, 20, caps=False, uv="strip", step=.2)
        for i in range(n):
            x = (i - (n - 1) / 2) * (.135 if n == 5 else .15)
            P.sweep([(x, mid, z), (x, h - .008, z)], .0085, "", "bar", 12, caps=False, uv="strip", step=.3)
            for y in (mid + .012, h - .022):
                P.collar((x, y, z), .0125, .012, "", W)
    with S.part(name="joint collars"):
        for sx in (-1, 1):
            for y in (.458, .50, mid, .137):
                P.collar((sx * XP, y, z), .026 if y < .76 else .0235, .022, "", W, seg=18)
            S.screw((sx * XP, .458, z + (.028 if z > 0 else -.028)), .007, "", "steel", "Z" if z > 0 else "-Z", turn=30)

# ── side rails (round tube: a hand rests on them) and cross members ──
with S.part(name="side rails", longest=9):
    for sx in (-1, 1):
        P.sweep([(sx * XP, .458, -.99), (sx * XP, .458, .99)], .019, "", "rail", 24, uv="strip", step=.09)
with S.part(name="rail fittings"):
    for sx in (-1, 1):
        for z in (-.972, .972):
            P.collar((sx * XP, .458, z), .0232, .026, "", W, "Z", 18)
        for z in (-.62, ZH, .40, .68):
            P.ring([(.0186, -.011), (.0222, -.009), (.0222, .009), (.0186, .011)], (sx * XP, .458, z), "", W, "Z", 18)
            S.box(.020, .012, .022, (sx * (XP - .026), .452, z), "", W, .002)
            S.screw((sx * (XP + .022), .458, z), .0052, "", "steel", "X" if sx > 0 else "-X", turn=20 + 40 * sx + 90 * z)
with S.part(name="cross members", longest=.3):
    for z, y in ((-.975, .452), (ZH, .440), (.40, .455), (.975, .452)):
        S.box(.94, .030, .028, (0, y, z), "", W, .006, seg=2)
    for z in (-.62, .68):
        S.box(.94, .016, .022, (0, .452, z), "", W, .004, seg=1)

def bar_plate(p0, p1, x, thick, end, waist, hole, node, mat):
    """a flat forged bar in the plane x, from p0 to p1 (y, z), round ends with an eye through each"""
    ex = V((0, p1[0] - p0[0], p1[1] - p0[1]))
    L_ = ex.length
    ex.normalize()
    ez = V((1, 0, 0))
    ey = ez.cross(ex)
    arc = lambda cx, a0, a1: [(cx + end * math.cos(a0 + (a1 - a0) * i / 8), end * math.sin(a0 + (a1 - a0) * i / 8)) for i in range(9)]
    outline = arc(L_, -math.pi / 2, math.pi / 2) + [(L_ / 2, waist)] + arc(0, math.pi / 2, 3 * math.pi / 2) + [(L_ / 2, -waist)]
    holes = [[(cx + hole * math.cos(a), hole * math.sin(a)) for a in (2 * math.pi * i / 10 for i in range(10))] for cx in (0, L_)]
    ob = S.plate(outline, holes, thick, (0, 0, 0), node, mat, .0016, seg=1)
    o = V((x, p0[0], p0[1])) - ez * thick / 2
    ob.data.transform(Matrix(((ex.x, ey.x, ez.x, o.x), (ex.y, ey.y, ez.y, o.y), (ex.z, ey.z, ez.z, o.z), (0, 0, 0, 1))))
    return ob


# ── the crank's screw, its bearings and the crank ──
with S.part(name="bearings"):
    for z, top_, d_ in ((-.255, .43, 1), (.975, .455, 1)):
        S.box(.050, top_ - SY, .012, (0, (top_ + SY) / 2, z - .012 * d_), "", W, .003, seg=1)
        S.lathe([(.0125, -.016), (.021, -.016), (.024, -.012), (.024, .012), (.021, .016), (.0125, .016)], (0, SY, z), "", "iron", "Z", 24)
        S.box(.076, .030, .008, (0, SY, z - .006 * d_), "", "iron", .003, seg=2)
        for sx in (-1, 1):
            S.cyl(.0058, .006, (sx * .029, SY, z + .001 * d_), "", "steel", "Z", 6, .0008)
        S.cyl(.0035, .010, (0, SY + .0275, z), "", "steel", "Y", 8, .0006)   # the grease nipple
SC = S.node("lift screw", (0, SY, 1.0))
with S.part(name="lift screw", longest=9):
    P.sweep([(0, SY, -.268), (0, SY, 1.0525)], .0085, SC, "steel", 12, step=.16)
    P.sweep([(.0098 * math.cos(math.pi * i / 3), SY + .0098 * math.sin(math.pi * i / 3), -.22 + .00383 * i) for i in range(int(.40 / .00383))], .0021, SC, "steel", 3)
    P.collar((0, SY, .945), .016, .014, SC, "steel", "Z")
    P.collar((0, SY, 1.008), .0165, .016, SC, "steel", "Z")
    S.cyl(.0032, .042, (0, SY, 1.008), SC, "steel", "X", 8, .0005)
C = S.node("crank", (0, SY, 1.062))
S.lathe([(0, 0), (.022, 0), (.024, .006), (.018, .016), (.010, .019), (0, .019)], (0, SY, 1.056), C, "steel", "Z", 28)
P.sweep(P.path([(0, SY, 1.070), (0, SY - .118, 1.072)], .02), [.0095, .0075], C, "steel", 12)
S.screw((0, SY, 1.0755), .0085, C, "steel", "Z", turn=55)
P.collar((0, SY - .116, 1.074), .013, .014, C, "steel", "Z")
S.lathe([(0, 0), (.0105, 0), (.0135, .008), (.0175, .030), (.0180, .045), (.0150, .060), (.0095, .066), (0, .068)], (0, SY - .116, 1.080), C, "bakelite", "Z", 28)
S.screw((0, SY - .116, 1.1485), .0048, C, "steel", "Z", turn=15)

# ── the nut and the link that lifts the back rest ──
N = S.node("lift nut", (0, SY, NZ))
with S.part(name="lift nut"):
    S.box(.042, .038, .046, (0, SY, NZ), N, "iron", .0075)
    for sz_ in (-1, 1):
        P.ring([(.0100, -.005), (.0165, -.005), (.0165, .005), (.0100, .005)], (0, SY, NZ + sz_ * .027), N, "steel", "Z", 18)
    for sx in (-1, 1):
        S.cyl(.0052, .022, (sx * .031, SY, NZ), N, "steel", "X", 10, .0008)
        S.cyl(.0080, .005, (sx * .0385, SY, NZ), N, "steel", "X", 6, .001)
L = S.node("lift rod", (0, SY, NZ))
dy, dz = LY - SY, LZ - NZ
k = LL / math.hypot(dy, dz)
end = (SY + dy * k, NZ + dz * k)
with S.part(name="lift rod", longest=9):
    for sx in (-1, 1):
        bar_plate((SY, NZ), end, sx * .030, .0085, .0135, .0085, .0060, L, "iron")
    mid_ = ((SY + end[0]) / 2, (NZ + end[1]) / 2)
    S.cyl(.0055, .0515, (0, mid_[0], mid_[1]), L, "steel", "X", 10, .0008)
    for sx in (-1, 1):
        S.cyl(.0078, .0035, (sx * .0362, mid_[0], mid_[1]), L, "steel", "X", 6, .0006)

# ── the back rest: its frame, its link fabric, the lugs ──
B = S.node("back rest", (0, PY, ZH))
with S.part(name="back frame", longest=9):
    P.sweep(P.path([(-.392, .489, ZH - .012), (-.392, .489, -.945), (.392, .489, -.945), (.392, .489, ZH - .012)], .05, 8), .0115, B, W, 14, step=.2)
    P.sweep([(-.392, .489, ZH - .012), (.392, .489, ZH - .012)], .0115, B, W, 14)
    P.sweep([(-.39, .489, LZ), (.39, .489, LZ)], .0095, B, W, 12)
    for sx in (-1, 1):
        bar_plate((.487, LZ), (LY, LZ), sx * .046, .007, .0135, .0105, .0060, B, W)
        S.cyl(.009, .04, (sx * .404, PY - .030, ZH - .012), B, "steel", "X", 14, .001)


with S.part(name="lug pin"):
    S.cyl(.0052, .094, (0, LY, LZ), B, "steel", "X", 10, .0008)


def lattice(z0, z1, x, y, node, pitch=.15):
    """flat steel strips woven slantwise inside a frame, clipped to it"""
    for s in (-1, 1):
        c = -x - (z1 - z0)
        while c < x + (z1 - z0):
            c += pitch
            # the line x = c + s * (z - mid)
            mid = (z0 + z1) / 2
            za, zb = sorted((mid + (-x - c) / s, mid + (x - c) / s))
            za, zb = max(za, z0), min(zb, z1)
            if zb - za > .03:
                a, b = (c + s * (za - mid), za), (c + s * (zb - mid), zb)
                ln = math.hypot(b[0] - a[0], b[1] - a[1])
                S.box(.0065, .0022, ln, ((a[0] + b[0]) / 2, y + .0012 * s, (za + zb) / 2), node, "iron", .0007, rot=[("Y", math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])))], seg=1)


with S.part(name="back fabric", longest=.4):
    lattice(-.935, ZH - .025, .385, .494, B)
with S.part(name="seat fabric", longest=.4):
    lattice(ZH + .03, .955, .405, .493, "")
    for z in (ZH + .03, .955):
        S.box(.82, .006, .012, (0, .493, z), "", "iron", .001)

# ── castors ──
for i, (x, z) in enumerate(((XP, 1.0), (-XP, 1.0), (XP, -1.0), (-XP, -1.0))):
    P.castor(x, z, f"castor wheel {i + 1}", R=.056, w=.030, top=.140, trail=.012)

# ── the mattress (rexine) with its piping ──
with S.part(name="mattress", longest=9):
    prof = P.rounded(.428, .054, .030, .562, 6)
    dense = []
    for a_, b_ in zip(prof, prof[1:] + prof[:1]):
        n = max(1, int(math.hypot(b_[0] - a_[0], b_[1] - a_[1]) / .14))
        dense += [(a_[0] + (b_[0] - a_[0]) * i / n, a_[1] + (b_[1] - a_[1]) * i / n) for i in range(n)]
    P.loft_z(dense, -.961, .961, .030, "", "rexine", step=.046)
with S.part(name="mattress piping", longest=9):
    for y in (.520, .604):
        loop = P.path([(0, y, .958), (.4255, y, .958), (.4255, y, -.958), (-.4255, y, -.958), (-.4255, y, .958), (0, y, .958)], .045, 6)
        dense = []
        for a, b in zip(loop, loop[1:]):
            n = max(1, int((b - a).length / .09))
            dense += [a.lerp(b, i / n) for i in range(n)]
        P.sweep(dense, .0058, "", "rexine", 4, closed=True)

rng = np.random.default_rng(11)


def noise(x, z, k=1.0):
    return (math.sin(x * 23 + z * 7.3 + 1.7) * math.sin(z * 17 - x * 5.1) + .5 * math.sin(x * 51 - z * 39 + .4) * math.sin(z * 61 + x * 11)) * k


# ── the white sheet: nearly flat on top (the sharp creases are in its picture), over the edge in deep uneven pleats to below the mattress ──
TOP, HW, RR = .6275, .440, .032
Z0, Z1 = -.952, .800
FLAT = HW - RR
ARC = RR * math.pi / 2
EDGE = FLAT + ARC                # from the middle to where the hanging part begins, along the cloth
A0 = .585                        # half the width of the unrolled sheet: its picture covers 2 * A0 by Z1 - Z0
# the pleats of each side: (where, half width, how far out, lean towards the foot at the hem)
PLEATS = {1: ((-.80, .048, .030, .030), (-.56, .028, .015, -.020), (-.36, .054, .034, .050), (-.09, .032, .019, -.030), (.17, .050, .032, .040), (.43, .026, .013, .010), (.64, .058, .027, -.045)),
          -1: ((-.72, .036, .024, -.025), (-.49, .056, .033, -.045), (-.22, .028, .015, .020), (.03, .052, .030, .035), (.31, .030, .021, -.030), (.53, .060, .033, .045), (.74, .028, .017, .010))}


def zj(a, z):
    return z + .006 * math.sin(a * 9 + z * 2) * (.3 + abs(a)) + .0015 * math.sin(a * 23 - z * 31)


def sag(a, z):
    h = 0
    for z_, slope, wide, high, a_, reach in ((-.10, .28, .050, .006, .12, .34), (.43, -.55, .045, .006, -.16, .30), (-.40, -.90, .040, .004, -.22, .24), (.62, .35, .055, .005, .10, .32)):
        h += high * math.exp(-((z - z_ - slope * (a - a_)) / wide) ** 2 - ((a - a_) / reach) ** 4)
    return h - .009 * math.exp(-((a - .30) / .13) ** 2 - ((z - .12) / .17) ** 2)   # where somebody sat


def lie(a, z):
    """the height of the sheet on the mattress, a from the middle (|a| <= FLAT)"""
    return TOP + sag(a, z) * min(1, (FLAT - abs(a)) / .05 + .3)


def top(u, v):
    z = Z0 + (Z1 - Z0) * v
    a = (2 * u - 1) * FLAT
    return (a, lie(a, z), zj(a, z))


def hang(z, s):
    return .049 + .005 * math.sin(z * 3.1 + 1 + (0 if s > 0 else 2.3)) + .004 * math.sin(z * 7.7 + (1.3 if s > 0 else 4.0))


def along(s, k, z):
    """how far from the middle along the cloth column k of an edge strip lies: 0 just inside the top, 1 the flat part's end, 2-4 round the edge, 5-9 hanging"""
    return FLAT - .012 if k == 0 else FLAT if k == 1 else FLAT + ARC * (k - 1) / 3 if k <= 4 else EDGE + (k - 4) / 5 * hang(z, s)


def edge(s, u, v):
    """the edge of the top, round it and down: one piece, so that no line shows where the hanging begins. A pleat stands out, widens downwards and takes the hem up a little"""
    z = Z0 + (Z1 - Z0) * v
    k = int(round(u * 9))
    k = k if s > 0 else 9 - k
    zz = zj(s * min(FLAT, along(s, k, z)), z)
    if k <= 1:
        a = s * along(s, k, z)
        return (a, lie(a, z) - (.0009 if k == 0 else .0003), zz)
    if k <= 4:
        t = math.pi / 2 * (k - 1) / 3
        return (s * (FLAT + RR * math.sin(t)), TOP - RR * (1 - math.cos(t)) + .3 * sag(s * FLAT, z) * math.cos(t), zz)
    f = (k - 4) / 5
    out = 0
    for zc, w, d, lean in PLEATS[s]:
        out += d * math.exp(-((z - zc - lean * f) / (w * (.6 + .6 * f))) ** 2)
    out = min(.033, out)
    return (s * (HW + .004 * f + out * f ** .9), TOP - RR - f * hang(z, s) + .18 * out * f * f, zz)


def unrolled(a, v):
    return ((a + A0) / (2 * A0), v)


with S.part(name="sheet", longest=9):
    P.surface(top, 22, 36, .0042, "", "sheet", uv=lambda u, v: unrolled((2 * u - 1) * FLAT, v), skip=("u0", "u1"))
with S.part(name="sheet drape", longest=9):
    for s_ in (1, -1):
        P.surface(lambda u, v: edge(s_, u, v), 9, 108, .0042, "", "sheet", uv=lambda u, v: unrolled(s_ * along(s_, int(round(u * 9)) if s_ > 0 else 9 - int(round(u * 9)), Z0 + (Z1 - Z0) * v), v), skip=("u0",) if s_ > 0 else ("u1",))
with S.part(name="sheet hem", longest=9):
    for s_ in (1, -1):
        P.sweep([(p[0] + s_ * .002, p[1], p[2]) for p in (edge(s_, 1 if s_ > 0 else 0, i / 72) for i in range(73))], .0027, "", "sheet", 4)

# ── the pillow in its cover ──
PW, PD, PT, PZ = .300, .178, .118, -.70


def outline(i, j):
    return (PW * i * (1 - .055 * (1 - j * j) * i * i + .025 * i * i * j * j), PZ + PD * j * (1 - .09 * (1 - i * i) * j * j + .04 * i * i * j * j))


def puff(i, j):
    return max(0, 1 - abs(i) ** 2.7) ** .56 * max(0, 1 - abs(j) ** 2.5) ** .56


SEAM = .657   # the seam runs round the pillow at a quarter of its height: above and below it the cover swells, no edge lies flat on the sheet
round_ = lambda u: math.sin(math.pi / 2 * (2 * u - 1))   # finer steps towards the edges, where it is round


def pillow(top):
    def f(u, v):
        i, j = round_(u), round_(v)
        x, z = outline(i, j if top else -j)
        jj = j if top else -j
        p = puff(i, jj)
        if top:
            dent = .026 * math.exp(-((i + .06) ** 2 * 5 + (jj - .05) ** 2 * 4))
            wr = .0036 * noise(x * 1.7, z * 1.7) * p + .005 * math.sin(math.atan2(jj, i) * 13) * max(0, max(abs(i), abs(jj)) - .55) * p
            return (x, SEAM + (PT - .024) * p - dent * p + wr, z)
        return (x, SEAM - .036 * (max(0, 1 - abs(i) ** 7) * max(0, 1 - abs(jj) ** 7)) ** .7, z)
    return f


with S.part(name="pillow", longest=9):
    P.surface(lambda u, v: pillow(True)(u, 1 - v), 36, 26, .002, "", "pillow", uv=lambda u, v: ((round_(u) + 1) / 2, (round_(v) + 1) / 2))
    P.surface(pillow(False), 20, 14, .002, "", "pillow", uv=lambda u, v: ((round_(u) + 1) / 2, (round_(v) + 1) / 10))
with S.part(name="pillow seam", longest=9):
    seam = [outline(i / 20 - 1, -1) for i in range(40)] + [outline(1, j / 14 - 1) for j in range(28)] + [outline(1 - i / 20, 1) for i in range(40)] + [outline(-1, 1 - j / 14) for j in range(28)]
    P.sweep([(x, SEAM, z) for x, z in seam], .0036, "", "linen", 6, closed=True)

# ── the ward blanket, folded in three at the foot: thick wool, round folds, a soft top ──
BZ0, BZ1 = .50, .875
BT, LAY, BASE = .019, .0196, .6385   # the cloth's thickness, one layer over the next, the lowest layer's middle
prof = []
ENDS = (.000, .0022, .0055, .0100)   # fine steps at the two free ends: the thickness runs out there in a round
for k_ in range(3):
    z0_, z1_ = BZ0 + (.000, .005, .002)[k_], BZ1 - (.000, .003, .013)[k_]
    zs = np.linspace(z0_, z1_, 17)
    if k_ == 0:
        zs = np.concatenate([[z0_ + e for e in ENDS], zs[1:]])
    if k_ == 2:
        zs = np.concatenate([zs[:-1], [z1_ - e for e in reversed(ENDS)]])
    zs = zs if k_ % 2 == 0 else zs[::-1]
    y = BASE + LAY * k_
    prof += [(float(z), y, k_) for z in zs]
    if k_ < 2:
        cz, sg = float(zs[-1]), 1 if k_ % 2 == 0 else -1
        prof += [(cz + sg * LAY / 2 * math.sin(t), y + LAY / 2 * (1 - math.cos(t)), k_ + t / math.pi) for t in np.linspace(0, math.pi, 10)[1:-1]]
ln = [0]
for a, b in zip(prof, prof[1:]):
    ln.append(ln[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
half = [0, .0035, .009, .017, .031, .06, .10, .15, .20, .26, .32, .38, .44]
US = half + [.5] + [1 - q for q in reversed(half)]   # fine towards the side edges
NU, NV = len(US) - 1, len(prof) - 1


def round_off(u, v):
    """how thick the cloth is here: full inside, running out in a quarter round at every free edge (v along the profile)"""
    U, i = US[int(round(u * NU))], int(round(v * NV))
    d = min(min(U, 1 - U) * .70, ln[i], ln[-1] - ln[i])
    q = 1 - min(1, d / .0105)
    return BT * math.sqrt(max(.20, 1 - q * q))


def blanket(u, v):
    U, i = US[int(round(u * NU))], int(round(v * NV))
    z, y, lay = prof[i]
    p0, p1 = prof[max(0, i - 1)], prof[min(NV, i + 1)]
    dz, dy = p1[0] - p0[0], p1[1] - p0[1]
    d = math.hypot(dz, dy) or 1
    x = (U - .5) * .70 + .0035 * (lay - 1)
    side = min(1, min(U, 1 - U) / .14)
    up = .0028 * math.sin(x * 9 + 1.3) * math.sin(z * 11 + .4)   # all layers lie on one another
    up -= .0012 * (1 - math.sin(side * math.pi / 2))   # the sides lie down a little, all layers together
    top_ = max(0, lay - 1)
    up += top_ * (.0065 * math.exp(-((z - .66 - .35 * x) / .055) ** 2) + .0045 * math.exp(-((z - .79 + .35 * (x + .1)) / .045) ** 2) + .004 * math.exp(-((x - .16) / .09) ** 2 - ((z - .60) / .09) ** 2))
    t = round_off(u, v)
    return (x + .002 * math.sin(z * 11 + y * 30), y + up + dz / d * t / 2, z - dy / d * t / 2 + .0035 * math.sin(x * 8 + .6))


with S.part(name="blanket", longest=9):
    P.surface(lambda u, v: blanket(u, 1 - v), NU, NV, lambda u, v: round_off(u, 1 - v), "", "blanket", uv=lambda u, v: (US[max(0, min(NU, int(round(u * NU))))], ln[max(0, min(NV, int(round((1 - v) * NV))))] / ln[-1]), rim=(.027, .017))

# ── the chart board on the foot rail ──
CB = S.node("chart board", (0, .72, 1.0), alone=True)
with S.part(name="chart hooks"):
    for sx in (-1, 1):
        x = sx * .040
        P.sweep([(x, .72 + .0182 * math.sin(a), 1.0 + .0182 * math.cos(a)) for a in np.linspace(math.radians(215), 0, 16)] + [(x, .700, 1.022), (x, .674, 1.026)], .0028, CB, "steel", 8)
with S.part(name="chart backing", longest=.06):
    S.box(.232, .318, .007, (0, .524, 1.0265), CB, "masonite", .0028, seg=1)
with S.part(name="chart clip"):
    S.box(.092, .030, .006, (0, .662, 1.034), CB, "steel", .0022)
    S.cyl(.0065, .098, (0, .678, 1.032), CB, "steel", "X", 14, .001)
    for x in (-.040, .040):
        P.ring([(.0036, -.0016), (.0075, -.0016), (.0075, .0016), (.0036, .0016)], (x, .674, 1.031), CB, "steel", "Z", 14)
        S.screw((x * .55, .662, 1.0375), .0042, CB, "steel", "Z", turn=70)
with S.part(name="chart paper", longest=.05):
    P.surface(lambda u, v: (-.105 + .21 * u, .385 + .275 * v, 1.0312 + .0035 * max(0, 1 - v * 3.5) ** 2 * u + .0006 * math.sin(u * 9 + v * 5)), 12, 16, .0008, "", "chart", uv=lambda u, v: (u, v))
S.PARTS[-1] = (S.PARTS[-1][0], CB, *S.PARTS[-1][2:])

P.bounds()
S.write(OUT / "ward_bed_mesh.js", longest=.16, reach=.05, rays=12)
