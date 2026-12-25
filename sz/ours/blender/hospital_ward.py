"""hospital_ward.py: the room of an Indian government-hospital ward, for sz/ours/lib/hi/sets/hospital_ward.js: thick walls with real openings (oil paint below, distemper above), two tall windows with
iron bars and leaves that open, a double ward door with glazed leaves and steel kick plates under a fanlight, sills, skirting, a beam, conduit, switchboard, tube light, notice boards, curtain rail."""
import math
import sys
from pathlib import Path

import shapes as S

OUT = Path(sys.argv[sys.argv.index("--") + 1])
S.reset()
P = S.part
X, Z, H, T, DADO = 3.0, 2.6, 3.3, .24, 1.36   # half width, half depth, height, wall thickness, height of the oil paint
WIN = [(-1.95, -.80, .92, 2.50), (.80, 1.95, .92, 2.50)]   # in the far wall: x0, x1, sill, head
DOOR = (-.15, 1.35, 0, 2.62)                               # in the right wall: z0, z1, floor, top of the fanlight


def polys(u0, u1, v0, v1, holes):
    """the band v0..v1 of a wall with rectangular openings cut out, as outlines without holes"""
    cuts, out, top, bot = [], [], [], []
    hs = sorted(h for h in holes if h[2] < v1 - 1e-6 and h[3] > v0 + 1e-6)
    full = [h for h in hs if h[2] <= v0 + 1e-6 and h[3] >= v1 - 1e-6]
    if full:
        h = full[0]
        rest = [q for q in hs if q is not h]
        return polys(u0, h[0], v0, v1, rest) + polys(h[1], u1, v0, v1, rest)
    for a, b, lo, hi in hs:
        if a < u0 - 1e-6 or b > u1 + 1e-6:
            continue
        if lo <= v0 + 1e-6:
            bot += [(a, v0), (a, hi), (b, hi), (b, v0)]
        elif hi >= v1 - 1e-6:
            top += [(b, v1), (b, lo), (a, lo), (a, v1), "|"]
        else:
            cuts.append([(a, lo), (b, lo), (b, hi), (a, hi)])
    t, grp = [], []
    for q in top:
        if q == "|":
            t.insert(0, grp)
            grp = []
        else:
            grp.append(q)
    out = [(u0, v0), *bot, (u1, v0), (u1, v1), *[p for g in t for p in g], (u0, v1)]
    return [(out, cuts)]


def wall(name, u0, u1, holes, at, rot):
    for v0, v1, mat, band in ((0, DADO, "oilpaint", "lower"), (DADO, H, "distemper", "upper")):
        with P(name=name, longest=.42):
            for out, cuts in polys(u0, u1, v0, v1, holes):
                S.plate(out, cuts, T, at, mat=mat, bevel=0, rot=rot)


# outline (u, v), thickness away from the room. Far wall: the plate's +z is the room side
wall("far wall", -X - T, X + T, WIN, (0, 0, -Z - T), [])
wall("near wall", -X - T, X + T, [], (0, 0, Z + T), [("Y", 180)])
wall("left wall", -Z, Z, [], (-X - T, 0, 0), [("Y", 90)])
wall("right wall", -Z, Z, [(DOOR[0], DOOR[1], DOOR[2], DOOR[3])], (X + T, 0, 0), [("Y", -90)])
with P(name="paint line", longest=1.2):   # the dark line where the two paints meet
    B = lambda x0, x1, z0, z1: S.box(x1 - x0, .022, z1 - z0, ((x0 + x1) / 2, DADO, (z0 + z1) / 2), mat="line", bevel=.0004, seg=1)
    e = .0012
    for a, b in ((-X, WIN[0][0]), (WIN[0][1], WIN[1][0]), (WIN[1][1], X)):
        B(a, b, -Z - .01, -Z + e)
    B(-X, X, Z - e, Z + .01)
    B(-X - .01, -X + e, -Z, Z)
    B(X - e, X + .01, -Z, DOOR[0])
    B(X - e, X + .01, DOOR[1], Z)
with P(name="skirting", longest=.5):
    K = lambda w, d, x, z: S.box(w, .11, d, (x, .055, z), mat="skirt", bevel=.004, seg=2)
    K(2 * X, .014, 0, -Z + .007)
    K(2 * X, .014, 0, Z - .007)
    K(.014, 2 * Z, -X + .007, 0)
    K(.014, DOOR[0] - .07 + Z, X - .007, (DOOR[0] - .07 - Z) / 2)
    K(.014, Z - DOOR[1] - .07, X - .007, (DOOR[1] + .07 + Z) / 2)
with P(name="ceiling beam", longest=.5):
    S.box(2 * X, .30, .26, (0, H - .15, -.1), mat="whitewash", bevel=.012, seg=3)
with P(name="ceiling", longest=.7):
    S.box(2 * X + 2 * T, .14, 2 * Z + 2 * T, (0, H + .07, 0), mat="whitewash", bevel=0)
with P(name="floor slab", longest=1):
    S.box(2 * X + 2 * T, .15, 2 * Z + 2 * T, (0, -.079, 0), mat="concrete", bevel=0)

# ── the windows: a painted timber frame deep in the wall, a stone sill, iron bars outside, two leaves of six panes each that open into the room ──
for i, (a, b, lo, hi) in enumerate(WIN):
    zf = -Z - .13
    with P(name="window frames", longest=.5):
        for x in (a + .03, b - .03):
            S.box(.06, hi - lo, .09, (x, (lo + hi) / 2, zf), mat="woodpaint", bevel=.004)
        for y in (lo + .03, hi - .03):
            S.box(b - a - .118, .06, .09, ((a + b) / 2, y, zf), mat="woodpaint", bevel=.004)
    with P(name="window sills", longest=.4):
        S.box(b - a + .10, .045, .20, ((a + b) / 2, lo - .020, -Z - .035), mat="stone", bevel=.008, seg=3)
    with P(name="window bars"):
        n = 8
        for k in range(1, n):
            x = a + .06 + (b - a - .12) * k / n
            S.cyl(.0065, hi - lo - .11, (x, (lo + hi) / 2, zf - .062), mat="iron", seg=12, bevel=.001)
        for y in (lo + .42, hi - .42):
            S.box(b - a - .10, .024, .006, ((a + b) / 2, y, zf - .0535), mat="iron", bevel=.001, seg=1)
    w = (b - a - .124) / 2
    for s in (-1, 1):
        hx = (a + .062) if s < 0 else (b - .062)
        nm = f"window {i + 1} leaf {'left' if s < 0 else 'right'}"
        N = S.node(nm, (hx, lo + .062, zf + .0525))
        x0, x1 = (hx, hx + w - .001) if s < 0 else (hx - w + .001, hx)
        y0, y1, zc = lo + .063, hi - .063, zf + .0685
        for x in (x0 + .024, x1 - .024):
            S.box(.048, y1 - y0, .030, (x, (y0 + y1) / 2, zc), N, "woodpaint", .003)
        for k in range(4):
            y = y0 + .026 + (y1 - y0 - .052) * k / 3
            S.box(x1 - x0 - .094, .052 if k in (0, 3) else .026, .030 if k in (0, 3) else .024, ((x0 + x1) / 2, y, zc), N, "woodpaint", .003)
        S.box(.022, y1 - y0 - .10, .024, ((x0 + x1) / 2, (y0 + y1) / 2, zc), N, "woodpaint", .003)
        S.box(x1 - x0 - .09, y1 - y0 - .09, .003, ((x0 + x1) / 2, (y0 + y1) / 2, zc), N, "glass", 0)
        for y in (y0 + .16, y1 - .16):
            S.cyl(.0060, .075, (hx, y, zf + .0525), N, "iron", bevel=.0015, seg=12)
        kx = x1 - .024 if s < 0 else x0 + .024
        if s < 0:
            S.box(.018, .13, .006, (kx, (y0 + y1) / 2, zc + .018), N, "brass", .002)
            S.tube([(kx, (y0 + y1) / 2 + .02, zc + .02), (kx, (y0 + y1) / 2 + .015, zc + .045), (kx, (y0 + y1) / 2 - .05, zc + .045)], .005, N, "brass", 10)

# ── the ward door: frame, transom and fanlight; two leaves that swing into the room, glass above, steel kick plate below, push plates ──
z0, z1, _, top = DOOR
xf, tr = X + .09, 2.12   # the leaves hang towards the room (-x)
with P(name="door frame", longest=.5):
    for z in (z0 + .035, z1 - .035):
        S.box(.12, top, .07, (xf, top / 2, z), mat="woodpaint", bevel=.004)
    for y in (top - .035, tr + .035):
        S.box(.12, .07, z1 - z0 - .138, (xf, y, (z0 + z1) / 2), mat="woodpaint", bevel=.004)
    for z in (z0 - .045, z1 + .045):
        S.box(.018, top + .07, .10, (X - .008, (top + .07) / 2, z), mat="woodpaint", bevel=.004)
    S.box(.018, .10, z1 - z0 + .19, (X - .008, top + .045, (z0 + z1) / 2), mat="woodpaint", bevel=.004)
with P(name="fanlight"):
    for k in range(1, 4):
        S.box(.03, top - tr - .138, .024, (xf, (top + tr) / 2, z0 + .07 + (z1 - z0 - .14) * k / 4), mat="woodpaint", bevel=.003)
    S.box(.004, top - tr - .138, z1 - z0 - .138, (xf, (top + tr) / 2, (z0 + z1) / 2), mat="glass_frost", bevel=0)
w = (z1 - z0 - .146) / 2
for s in (-1, 1):
    hz = z0 + .072 if s < 0 else z1 - .072
    N = S.node(f"ward door {'far' if s < 0 else 'near'} leaf", (xf - .069, .008, hz))
    a, b = (hz + .001, hz + w) if s < 0 else (hz - w, hz - .001)
    y0, y1, xc, mid = .010, tr - .004, xf - .0485, (hz + w / 2) if s < 0 else (hz - w / 2)
    for z in (a + .055, b - .055):
        S.box(.040, y1 - y0, .110, (xc, (y0 + y1) / 2, z), N, "woodpaint", .003, uv=("grain", 0, 0, 1))
    for y, h in ((y0 + .10, .20), (.92, .15), (y1 - .06, .12)):
        S.box(.040, h, b - a - .218, (xc, y, mid), N, "woodpaint", .003)
    S.box(.022, .92 - .075 - y0 - .20 + .004, b - a - .216, (xc, (y0 + .20 + .92 - .075) / 2, mid), N, "panelpaint", .004, uv=("grain", .3, .1, 1))
    S.box(.005, y1 - .12 - .995 + .01, b - a - .21, (xc, (y1 - .12 + .995) / 2, mid), N, "glass", 0)
    for d in (.0215, -.0215):
        S.box(.0018, .19, b - a - .03, (xc + d, y0 + .105, mid), N, "steel", .0006, seg=1)
        S.box(.0018, .26, .075, (xc + d, 1.12, (b - .055) if s < 0 else (a + .055)), N, "steel", .0006, seg=1)
    for y in (.28, 1.05, 1.86):
        S.cyl(.008, .10, (xf - .069, y, hz), N, "iron", bevel=.002, seg=14)

# ── on the walls: tube light, conduit, switchboard, notice frame, number plates, curtain rail ──
with P(name="tube light"):
    S.box(1.26, .045, .055, (0, 2.78, -Z + .0275), mat="white", bevel=.006)
    for x in (-.61, .61):
        S.box(.030, .062, .052, (x, 2.762, -Z + .074), mat="white", bevel=.004)
with P(name="tube"):
    S.cyl(.0145, 1.19, (0, 2.750, -Z + .080), mat="tube", axis="X", seg=20, bevel=.002)
with P(name="conduit"):
    S.cyl(.0105, 1.46, (2.55, 2.38 + .02, -Z + .013), mat="conduit", seg=14, bevel=0)
    S.cyl(.0105, 1.92, (1.60, 3.12, -Z + .013), mat="conduit", axis="X", seg=14, bevel=0)
    S.cyl(.0105, .32, (.65, 2.96, -Z + .013), mat="conduit", seg=14, bevel=0)
    for y in (1.9, 2.4, 2.9):
        S.box(.036, .012, .012, (2.55, y, -Z + .020), mat="conduit", bevel=.002)
    for x, y in ((2.55, 3.12), (.65, 3.12)):
        S.cyl(.032, .026, (x, y, -Z + .013), mat="conduit", axis="Z", seg=24, bevel=.003)
with P(name="switchboard", longest=.2):
    S.box(.30, .22, .045, (2.55, 1.58, -Z + .0225), mat="boardwood", bevel=.005)
    S.box(.27, .19, .004, (2.55, 1.58, -Z + .047), mat="bakelite", bevel=.0015)
for k in range(4):
    x = 2.55 - .095 + k * .063
    if k < 3:
        with P(name="switch bases"):
            S.lathe([(0, 0), (.0225, 0), (.0225, .006), (.019, .011), (.010, .013), (0, .013)], (x, 1.61, -Z + .049), mat="bakelite", axis="Z", seg=32)
        N = S.node(f"switch {k + 1}", (x, 1.61, -Z + .060))
        S.box(.0085, .021, .012, (x, 1.61 + .0, -Z + .0655), N, "ivory", .003)
    else:
        with P(name="socket"):
            S.lathe([(0, 0), (.026, 0), (.026, .008), (.022, .012), (0, .012)], (x + .002, 1.61, -Z + .049), mat="bakelite", axis="Z", seg=32)
            for dx, dy, r in ((0, .0105, .0040), (-.0095, -.0065, .0028), (.0095, -.0065, .0028)):   # the three round holes: earth above, two below, each with its brass sleeve deep inside
                S.cyl(r + .0009, .0006, (x + .002 + dx, 1.61 + dy, -Z + .0612), mat="brass", axis="Z", seg=16, bevel=0)
                S.cyl(r, .0006, (x + .002 + dx, 1.61 + dy, -Z + .0615), mat="hole", axis="Z", seg=16, bevel=0)
with P(name="notice frame", longest=.4):
    for y in (1.62, 2.22):
        S.box(.024, .035, .90, (-X + .012, y, -.9), mat="boardwood", bevel=.004)
    for z in (-1.333, -.467):
        S.box(.024, .565, .035, (-X + .012, 1.92, z), mat="boardwood", bevel=.004)
with P(name="curtain rail"):
    S.cyl(.009, 2.0, (-1.375 + 0, 2.62, -Z + .075), mat="steel", axis="X", seg=14, bevel=.001)
    S.cyl(.009, 2.0, (1.375, 2.62, -Z + .075), mat="steel", axis="X", seg=14, bevel=.001)
    for x in (-2.33, -.42, .42, 2.33):
        S.box(.014, .03, .080, (x, 2.62, -Z + .042), mat="steel", bevel=.003)
S.write(OUT / "hospital_ward_mesh.js", longest=.4, reach=.22, rays=48)
