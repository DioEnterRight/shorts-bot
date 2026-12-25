"""ward_bed.py: a government-hospital ward bed of white enamelled tube with a crank back rest. Output ward_bed_mesh.js; module lib/hi/props/ward_bed.js.
Length along Z (head -Z, foot +Z), width along X, y = 0 the floor. The soft things (mattress, sheet, pillow) are built flat; the module bends them over the back-rest hinge."""
import math
import sys
from pathlib import Path

import numpy as np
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
            P.sweep([(x, mid, z), (x, h - .008, z)], .0085, "", W, 12, caps=False)
            for y in (mid + .012, h - .022):
                P.collar((x, y, z), .0125, .012, "", W)
    with S.part(name="joint collars"):
        for sx in (-1, 1):
            for y in (.458, .50, mid, .137):
                P.collar((sx * XP, y, z), .026 if y < .76 else .0235, .022, "", W, seg=20)
            S.screw((sx * XP, .458, z + (.028 if z > 0 else -.028)), .007, "", "steel", "Z" if z > 0 else "-Z", turn=30)

# ── side rails (round tube: a hand rests on them) and cross members ──
with S.part(name="side rails", longest=9):
    for sx in (-1, 1):
        P.sweep([(sx * XP, .458, -.99), (sx * XP, .458, .99)], .019, "", "rail", 24, uv="strip", step=.09)
with S.part(name="rail fittings"):
    for sx in (-1, 1):
        for z in (-.972, .972):
            P.collar((sx * XP, .458, z), .0232, .026, "", W, "Z", 28)
        for z in (-.62, ZH, .40, .68):
            P.ring([(.0186, -.011), (.0222, -.009), (.0222, .009), (.0186, .011)], (sx * XP, .458, z), "", W, "Z", 28)
            S.box(.020, .012, .022, (sx * (XP - .026), .452, z), "", W, .002)
            S.screw((sx * (XP + .022), .458, z), .0052, "", "steel", "X" if sx > 0 else "-X", turn=20 + 40 * sx + 90 * z)
with S.part(name="cross members", longest=.3):
    for z, y in ((-.975, .452), (ZH, .440), (.40, .455), (.975, .452)):
        S.box(.94, .030, .028, (0, y, z), "", W, .006)
    for z in (-.62, .68):
        S.box(.94, .016, .022, (0, .452, z), "", W, .004)

# ── the crank's screw, its bearings and the crank ──
with S.part(name="bearings"):
    for z, top in ((-.255, .43), (.975, .455)):
        S.box(.050, top - SY, .012, (0, (top + SY) / 2, z), "", W, .003)
        P.ring([(.0165, -.012), (.028, -.012), (.031, -.007), (.031, .007), (.028, .012), (.0165, .012)], (0, SY, z), "", W, "Z", 28)
        for sx in (-1, 1):
            S.screw((sx * .017, top - .015, z + .0062), .0045, "", "steel", "Z", turn=40)
SC = S.node("lift screw", (0, SY, 1.0))
with S.part(name="lift screw", longest=9):
    P.sweep([(0, SY, -.268), (0, SY, 1.0525)], .0085, SC, "steel", 12, step=.16)
    P.sweep([(.0098 * math.cos(math.pi * i / 3), SY + .0098 * math.sin(math.pi * i / 3), -.22 + .00383 * i) for i in range(int(.40 / .00383))], .0021, SC, "steel", 3)
    P.collar((0, SY, .945), .016, .014, SC, "steel", "Z")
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
    P.ring([(.0170, -.022), (.024, -.022), (.027, -.016), (.027, .016), (.024, .022), (.0170, .022)], (0, SY, NZ), N, "steel", "Z", 24)
    for sx in (-1, 1):
        S.cyl(.0068, .016, (sx * .031, SY, NZ), N, "steel", "X", 12, .001)
L = S.node("lift link", (0, SY, NZ))
dy, dz = LY - SY, LZ - NZ
k = LL / math.hypot(dy, dz)
end = (SY + dy * k, NZ + dz * k)
with S.part(name="lift link", longest=9):
    for sx in (-1, 1):
        P.sweep([(sx * .031, SY, NZ), (sx * .026, end[0], end[1])], .0075, L, "steel", 10, step=.12)
        S.cyl(.012, .008, (sx * .026, end[0], end[1]), L, "steel", "X", 16, .001)

# ── the back rest: its frame, its link fabric, the lugs ──
B = S.node("back rest", (0, PY, ZH))
with S.part(name="back frame", longest=9):
    P.sweep(P.path([(-.392, .489, ZH - .012), (-.392, .489, -.945), (.392, .489, -.945), (.392, .489, ZH - .012)], .05, 8), .0115, B, W, 14, step=.2)
    P.sweep([(-.392, .489, ZH - .012), (.392, .489, ZH - .012)], .0115, B, W, 14)
    P.sweep([(-.39, .489, LZ), (.39, .489, LZ)], .0095, B, W, 12)
    for sx in (-1, 1):
        S.box(.007, .050, .026, (sx * .046, .464, LZ), B, W, .002)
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
    P.loft_z(dense, -.961, .961, .030, "", "rexine", step=.038)
with S.part(name="mattress piping", longest=9):
    for y in (.520, .604):
        loop = P.path([(0, y, .958), (.4255, y, .958), (.4255, y, -.958), (-.4255, y, -.958), (-.4255, y, .958), (0, y, .958)], .045, 6)
        dense = []
        for a, b in zip(loop, loop[1:]):
            n = max(1, int((b - a).length / .06))
            dense += [a.lerp(b, i / n) for i in range(n)]
        P.sweep(dense, .0058, "", "rexine", 5, closed=True)

rng = np.random.default_rng(11)


def noise(x, z, k=1.0):
    return (math.sin(x * 23 + z * 7.3 + 1.7) * math.sin(z * 17 - x * 5.1) + .5 * math.sin(x * 51 - z * 39 + .4) * math.sin(z * 61 + x * 11)) * k


# ── the white sheet: flat on top, over the sides, falling in folds ──
TOP, HW, RR = .6275, .440, .032
Z0, Z1 = -.885, .800
FLAT = HW - RR
ARC = RR * math.pi / 2


def sheet(u, v):
    z = Z0 + (Z1 - Z0) * v
    drop = .060 + .007 * math.sin(z * 3.1 + 1 + (0 if u > .5 else 2.3)) + .005 * math.sin(z * 7.7 + (1.3 if u > .5 else 4.0)) + .0025 * math.sin(z * 17.3 + (0 if u > .5 else 2.2))
    A = FLAT + ARC + drop
    a = (2 * u - 1) * A
    s, q = math.copysign(1, a), abs(a)
    z += .010 * math.sin(a * 9 + z * 2) * (.3 + q) + .006 * noise(a, z)
    crease = .0042 * noise(a, z) + .0022 * noise(a * 2.3 + 1, z * 2.7)
    # long creases where it was pulled and sat on: ridges across and slantwise, and the hollow by the side where somebody sits
    for z_, slope, wide, high, a_, reach in ((-.10, .28, .020, .011, .12, .34), (.43, -.55, .015, .010, -.16, .30), (.22, 1.15, .012, .007, .27, .20), (-.40, -.90, .013, .006, -.22, .24), (.05, -.20, .010, .006, .26, .18), (.62, .35, .017, .008, .10, .32), (-.62, .12, .016, .006, -.05, .40)):
        crease += high * math.exp(-((z - z_ - slope * (a - a_)) / wide) ** 2 - ((a - a_) / reach) ** 4)
    sit = math.exp(-((a - .30) / .13) ** 2 - ((z - .12) / .17) ** 2)
    crease += -.010 * sit + .006 * math.exp(-((math.hypot((a - .30) / .13, (z - .12) / .17) - 1.15) / .22) ** 2) * (.6 + .4 * math.sin(math.atan2(z - .12, a - .30) * 7))
    if q <= FLAT:
        return (a, TOP + max(-.0075, crease) * min(1, (FLAT - q) / .05 + .3), z)
    if q <= FLAT + ARC:
        t = (q - FLAT) / RR
        return (s * (FLAT + RR * math.sin(t)), TOP - RR * (1 - math.cos(t)) + max(0, crease) * .3 * math.cos(t), z)
    t = q - FLAT - ARC
    f = min(1, t / drop)
    wave = (math.sin(z * 19 + 3.1 * math.sin(z * 4.7 + 1.9 * s) + 1.4 * math.sin(z * 11.3 + s)) * .5 + .5) * (.25 + .75 * (math.sin(z * 5.3 + 2 * s) * .5 + .5) ** 1.5)   # folds of unequal depth and spacing
    fine = math.sin(z * 67 + 1.7 * math.sin(z * 19) + s) * .5 + .5
    x = HW + .003 * min(1, t / .05) + (.018 * wave ** 1.2 + .0008 * fine) * f ** 1.1
    return (s * x, TOP - RR - t - .005 * wave * f, z)


with S.part(name="sheet", longest=9):
    P.surface(sheet, 46, 54, .0042, "", "sheet", uv=lambda u, v: (u * 1.4, v * 1.75))
with S.part(name="sheet hem", longest=9):
    for u in (0.0, 1.0):
        P.sweep([sheet(u, i / 54) for i in range(55)], .0028, "", "sheet", 6)

# ── the pillow in its cover ──
PW, PD, PT, PZ = .300, .178, .118, -.70


def outline(i, j):
    return (PW * i * (1 - .055 * (1 - j * j) * i * i + .025 * i * i * j * j), PZ + PD * j * (1 - .09 * (1 - i * i) * j * j + .04 * i * i * j * j))


def puff(i, j):
    return max(0, 1 - abs(i) ** 3.6) ** .52 * max(0, 1 - abs(j) ** 3.2) ** .52


def pillow(top):
    def f(u, v):
        i, j = 2 * u - 1, 2 * v - 1
        x, z = outline(i, j if top else -j)
        jj = j if top else -j
        p = puff(i, jj)
        if top:
            dent = .026 * math.exp(-((i + .06) ** 2 * 5 + (jj - .05) ** 2 * 4))
            wr = .0036 * noise(x * 1.7, z * 1.7) * p + .005 * math.sin(math.atan2(jj, i) * 13) * max(0, max(abs(i), abs(jj)) - .55) * p
            return (x, .633 + PT * p - dent * p + wr, z)
        return (x, .633 - .010 * p, z)
    return f


with S.part(name="pillow", longest=9):
    P.surface(lambda u, v: pillow(True)(u, 1 - v), 28, 20, .002, "", "pillow", uv=lambda u, v: (u, v))
    P.surface(pillow(False), 16, 12, .002, "", "pillow", uv=lambda u, v: (u, v * .2))
with S.part(name="pillow seam", longest=9):
    seam = [outline(i / 20 - 1, -1) for i in range(40)] + [outline(1, j / 14 - 1) for j in range(28)] + [outline(1 - i / 20, 1) for i in range(40)] + [outline(-1, 1 - j / 14) for j in range(28)]
    P.sweep([(x, .634, z) for x, z in seam], .0042, "", "pillow", 6, closed=True)

# ── the ward blanket, folded in three at the foot ──
BZ0, BZ1 = .50, .875
prof = []
for k_, y in enumerate((.645, .668, .691)):
    zs = np.linspace(BZ0 + .008 * k_, BZ1 - .006 * k_, 18)
    zs = zs if k_ % 2 == 0 else zs[::-1]
    prof += [(float(z), y) for z in zs]
    if k_ < 2:
        cz, sg = float(zs[-1]), 1 if k_ % 2 == 0 else -1
        prof += [(cz + sg * .011 * math.sin(t), y + .011 * (1 - math.cos(t))) for t in np.linspace(0, math.pi, 10)[1:-1]]
ln = [0]
for a, b in zip(prof, prof[1:]):
    ln.append(ln[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))


def blanket(u, v):
    t = v * (len(prof) - 1)
    i = min(len(prof) - 2, int(t))
    z, y = (prof[i][q] + (prof[i + 1][q] - prof[i][q]) * (t - i) for q in (0, 1))
    x = (u - .5) * .70
    e = min(1, min(u, 1 - u) / .06)
    sag = .007 * (1 - math.sin(min(1, e) * math.pi / 2))
    return (x + .0035 * math.sin(z * 9 + y * 40), y - sag + .0022 * math.sin(x * 11 + 1) * math.sin(z * 13) + .004 * math.exp(-((x - .08 - .6 * (z - .68)) / .045) ** 2), z + .006 * math.sin(x * 9 + y * 60) * e)


with S.part(name="blanket", longest=9):
    P.surface(lambda u, v: blanket(u, 1 - v), 30, len(prof) - 1, .0165, "", "blanket", uv=lambda u, v: (u, ln[max(0, min(len(ln) - 1, int(round((1 - v) * (len(ln) - 1)))))] / ln[-1]), rim=(.024, .015))

# ── the chart board on the foot rail ──
CB = S.node("chart board", (0, .72, 1.0), alone=True)
with S.part(name="chart hooks"):
    for sx in (-1, 1):
        x = sx * .040
        P.sweep([(x, .72 + .0182 * math.sin(a), 1.0 + .0182 * math.cos(a)) for a in np.linspace(math.radians(215), 0, 16)] + [(x, .700, 1.022), (x, .674, 1.026)], .0028, CB, "steel", 8)
with S.part(name="chart backing", longest=.06):
    S.box(.232, .318, .007, (0, .524, 1.0265), CB, "masonite", .0028)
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
