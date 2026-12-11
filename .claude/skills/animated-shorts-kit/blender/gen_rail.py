"""RAIL family: 4-4-0 steam locomotives (+ variants). Run:
blender -b --factory-startup -P blender/gen_rail.py -- [--preview DIR]
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import lib

GOLD = dict(color="#d9a441", rough=0.28, metal=0.85)
STEEL = dict(color="#b9bcc0", rough=0.3, metal=0.9)
PEWTER = dict(color="#4b5057", rough=0.5, metal=0.35)  # weathered winter trim: dull, dark (no chrome mirroring the snow)
LETTER_WINTER = dict(color="#8d9298", rough=0.55, metal=0.15)  # matte grey lettering on the black winter engine

LOCOS = {
    "loco_440_teal": dict(
        boiler="#1c7d8c",
        cab="#1c7d8c",
        wheel="#1c7d8c",
        frame="#202326",
        trim=GOLD,
        roof="#16191c",
        road="SAND CREEK",
        number="1",
        tags=["day", "golden", "station", "track"],
        what="teal 4-4-0 steam locomotive, gold bands and domes",
    ),
    "loco_440_red": dict(
        boiler="#25272b",
        cab="#b02a2a",
        wheel="#b02a2a",
        frame="#1d1f22",
        trim=GOLD,
        roof="#3a1210",
        road="RED ARROW LINE",
        number="1",
        tags=["day", "race", "track", "station"],
        what="black boiler, red cab and red wheels, gold trim",
    ),
    "loco_440_green": dict(
        boiler="#2c6b45",
        cab="#2c6b45",
        wheel="#a52a25",
        frame="#1d1f22",
        trim=GOLD,
        roof="#183d27",
        road="HILLTOP LINE",
        number="2",
        tags=["day", "countryside", "track"],
        what="green 'hilltop line' engine, red wheels, gold trim",
    ),
    "loco_440_snow": dict(
        boiler="#1e2023",
        cab="#33383f",
        wheel="#2b2e33",
        frame="#141518",
        trim=PEWTER,
        roof="#1c1f23",
        sand="#3a3f46",
        pilot="#3e2522",
        road="SNOW VALLEY",
        number="5",
        paint_rough=0.62,
        copper="#5e3d2e",
        letter=LETTER_WINTER,
        snow=True,
        tags=["snow", "winter", "dusk", "track"],
        what="black winter engine, snow on roof and boiler",
    ),
}

R90 = (0, math.pi / 2, 0)  # cylinder axis along X
FONTS = [
    "C:/Windows/Fonts/SCHLBKB.TTF",
    "C:/Windows/Fonts/BOOKOSB.TTF",
    "C:/Windows/Fonts/georgiab.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
]


def serif():
    """bold serif for road names and numerals (railway lettering); Blender's built-in font is a sans"""
    for p in FONTS:
        if Path(p).exists():
            return bpy.data.fonts.load(p, check_existing=True)
    return None


def ring_x(cx, cz, R, n, r, m, cy=0.0, arc=(0.0, 2 * math.pi)):
    """light rivet ring round an X-axis barrel (6-sided domes)"""
    b = lib.Bm()
    for i in range(n):
        a = arc[0] + (arc[1] - arc[0]) * (i + 0.5) / n
        b.uvs((cx, cy + math.cos(a) * R, cz + math.sin(a) * R), r, m, seg=6, rings=3, scale=(1, 1, 0.55), rot=(a - math.pi / 2, 0, 0))
    return b.obj("rivets")


def prism_xz(poly, y0, y1, m, name="prism"):
    """polygon in the XZ plane (may be concave) extruded from y0 to y1: arched-window spandrels, cab walls"""
    n = len(poly)
    V = [(x, y0, z) for x, z in poly] + [(x, y1, z) for x, z in poly]
    F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    for i in range(n):
        j = (i + 1) % n
        F.append((i, j, n + j, n + i))
    return lib.mesh_from(V, F, m, name, bevel=0.0, smooth=False)


def arch_wall(y0, y1, x0, x1, z0, z1, wins, m):
    """wall slab in the XZ plane with real arched openings: wins = [(xc, half_width, z_sill, z_spring)], arch top =
    z_spring + half_width. Lower band, upper band, posts and the two spandrels of each arch (no glass: open windows)."""
    b = lib.Bm()
    zs = min(w[2] for w in wins)
    zt = max(w[3] + w[1] for w in wins)
    yc, t = (y0 + y1) / 2, abs(y1 - y0)
    b.cube(((x0 + x1) / 2, yc, (z0 + zs) / 2), (x1 - x0, t, zs - z0), m)
    b.cube(((x0 + x1) / 2, yc, (zt + z1) / 2), (x1 - x0, t, z1 - zt), m)
    edges = [x0] + [e for xc, r, _, _ in sorted(wins) for e in (xc - r, xc + r)] + [x1]
    for a, c in zip(edges[::2], edges[1::2]):
        if c - a > 1e-4:
            b.cube(((a + c) / 2, yc, (zs + zt) / 2), (c - a, t, zt - zs), m)
    P = [b.obj("wall")]
    for xc, r, zsill, zsp in wins:
        k = 10
        left = [(xc - r, zsp + r)] + [(xc + r * math.cos(a), zsp + r * math.sin(a)) for a in [math.pi / 2 + (math.pi / 2) * i / k for i in range(k + 1)]]
        right = [(xc + r, zsp + r)] + [(xc + r * math.cos(a), zsp + r * math.sin(a)) for a in [math.pi / 2 - (math.pi / 2) * i / k for i in range(k + 1)]]
        P.append(prism_xz(left, y0, y1, m, "spandrel"))
        P.append(prism_xz(right, y0, y1, m, "spandrel"))
    return P


def arch_frame(xc, r, zsill, zsp, y, s, trim, sill_m):
    """gold surround of an arched opening on a side wall at y (s = side sign): arch head, jambs, sill with brackets"""
    b = lib.Bm()
    b.sector((xc, y + s * 0.012, zsp), r - 0.006, r + 0.05, 0.0, math.pi, 0.035, trim, seg=20)
    for dx in (-1, 1):
        b.cube((xc + dx * (r + 0.022), y + s * 0.012, (zsill + zsp) / 2), (0.056, 0.035, zsp - zsill + 0.01), trim)
    P = [b.obj("archframe"), box1((2 * r + 0.18, 0.1, 0.05), (xc, y + s * 0.035, zsill - 0.01), sill_m, 0.012)]
    return P


def arch_roof(x0, x1, W, z_eave, rise, thick, m, n=14):
    """cab roof: arched shell (parabolic profile, half width W incl. overhang) extruded from x0 to x1"""
    top = [(W * (2 * i / n - 1), z_eave + rise * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
    prof = top + [(y, z - thick) for y, z in reversed(top)]
    k = len(prof)
    V = [(x, y, z) for x in (x0, x1) for y, z in prof]
    F = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    F.append(tuple(range(k)))
    F.append(tuple(range(2 * k - 1, k - 1, -1)))
    return lib.mesh_from(V, F, m, "cabroof", bevel=0.012, smooth=True), top


def snow_cap(fz, x0, x1, y0, y1, nx, ny, m):
    """soft continuous snow blanket: height field over a surface (fz must meet the surface at the borders)"""
    b = lib.Bm()
    b.grid(fz, x0, x1, y0, y1, nx, ny, m)
    return b.obj("snowcap")


def icicles(pts, m, rnd, lmin=0.05, lmax=0.17, r=0.018, keep=0.72):
    """downward cones hanging from points (x, y, z) along an edge: some gaps, jittered, uneven lengths (not a comb)"""
    b = lib.Bm()
    for x, y, z in pts:
        if rnd.random() > keep:
            continue
        x, y = x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03) * 0.3
        L = rnd.uniform(lmin, lmax) * (1.6 if rnd.random() < 0.15 else 1.0)
        b.cone((x, y, z - L / 2), r * rnd.uniform(0.7, 1.2), 0.002, L, m, seg=5)
    return b.obj("icicles")


def snow_rod(b, p, q, r, m, seg=12):
    """rounded snow ridge from p to q into a Bm (round tube; corners get spheres): coping rims, beam tops"""
    from mathutils import Vector

    a, c = Vector(p), Vector(q)
    d = c - a
    b.cone(tuple((a + c) / 2), r, r, d.length, m, seg=seg, rot=d.to_track_quat("Z", "Y").to_euler(), cap=False)


def rrect_path(x0, x1, y0, y1, z, rc, step=0.05):
    """closed rounded-rectangle path in plan at height z: [(point, outward unit normal (nx, ny), arc length)]"""
    C = [(x1 - rc, y0 + rc, -math.pi / 2), (x1 - rc, y1 - rc, 0.0), (x0 + rc, y1 - rc, math.pi / 2), (x0 + rc, y0 + rc, math.pi)]
    out, s = [], 0.0
    for k, (cx, cy, a0) in enumerate(C):
        for i in range(5):  # quarter arc
            a = a0 + (math.pi / 2) * i / 5
            out.append(((cx + rc * math.cos(a), cy + rc * math.sin(a), z), (math.cos(a), math.sin(a))))
        a = a0 + math.pi / 2
        p = (cx + rc * math.cos(a), cy + rc * math.sin(a))
        nx, ny, _ = C[(k + 1) % 4]
        q = (nx + rc * math.cos(a), ny + rc * math.sin(a))
        n = max(1, int(math.dist(p, q) / step))
        for i in range(n):  # straight run to the next corner
            t = i / n
            out.append(((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, z), (math.cos(a), math.sin(a))))
    res = []
    for i, (pt, nrm) in enumerate(out):
        if i:
            s += math.dist(pt, out[i - 1][0])
        res.append((pt, nrm, s))
    return res


def snow_roll(path, m, rnd, w=0.12, h=0.075, out=0.0, K=12):
    """soft, uneven snow roll riding a closed edge (coping rims, roof eaves): an elliptic tube whose size wanders along
    the edge, flat where it sits, drooping into an overhanging lip on the outer side. Returns (object, lip points) so
    icicles can hang from the lip."""
    ph = [rnd.uniform(0, 6.3) for _ in range(3)]
    V, F, lip = [], [], []
    for pt, (nx, ny), s in path:
        f = 1 + 0.17 * math.sin(s * 4.3 + ph[0]) + 0.1 * math.sin(s * 9.7 + ph[1]) + 0.05 * math.sin(s * 21.0 + ph[2])
        a, b = w * (1 + 0.5 * (f - 1)), h * f  # height wanders more than reach
        cx, cy, cz = pt[0] + nx * out, pt[1] + ny * out, pt[2] + b * 0.3
        for k in range(K):
            th = 2 * math.pi * k / K
            u, v = math.cos(th), math.sin(th)
            if v < 0:
                v *= 0.3 + 0.6 * max(0.0, u)  # flat seat inside, drooping lip outside
            V.append((cx + nx * a * u, cy + ny * a * u, cz + b * v))
        lip.append((cx + nx * a * 0.8, cy + ny * a * 0.8, cz - b * 0.5))
    n = len(path)
    for i in range(n):
        j = (i + 1) % n
        for k in range(K):
            k2 = (k + 1) % K
            F.append((i * K + k, i * K + k2, j * K + k2, j * K + k))
    return lib.mesh_from(V, F, m, "snowroll", bevel=0.0, smooth=True), lip


def loco(v):
    """reel-quality American 4-4-0 (reel r1 / v11): riveted smokebox, cream sand dome with gold bands + painted steam dome,
    bell in a yoke, two copper sand pipes per side down to the rail, handrails on stanchions, tall cab in the boiler paint
    with real arched openings (gold surrounds, dark interior), arched overhanging roof with drip rails, big gold serif
    numeral, box headlamp on its own bracket ahead of the stack, spoked drivers with counterweights, rods, slatted pilot.
    X = length (front +X), Y = side, Z = up."""
    M = lib.mat
    pr = v.get("paint_rough", 0.32)
    boiler, cab, wheelm = M(v["boiler"], pr, 0.25), M(darken(v["cab"], 0.76), pr, 0.25), M(v["wheel"], 0.4, 0.2)
    frame, roof, trim = M(v["frame"], 0.55, 0.3), M(v["roof"], 0.62, 0.15), M(**v["trim"])
    black, steel, _glass = M("#141517", 0.42, 0.35), M(**STEEL), M("#0f151b", 0.12, 0.3)  # dark cab glass (no sky-white disc)
    letter = M(**v.get("letter", v["trim"]))
    smoke = M(v.get("smoke", "#17181b"), 0.38, 0.45)
    copper = M(v.get("copper", "#c4683c"), 0.3, 0.85)
    lamp = M("#fff1c4", 0.2, emit="#ffd98a", strength=6.0)
    red = M(v.get("pilot", "#6e211c"), 0.42, 0.1)
    sand = M(v.get("sand", "#ecd9a6"), 0.34, 0.12)
    inside = M("#0b0c0f", 0.92)
    plate = M(darken(v["cab"], 0.7), 0.62, 0.2)  # satin: no clear-coat sky veil on the big flat front
    rnd = __import__("random").Random(5)
    P = []
    BZ, BR = 1.8, 0.6  # boiler centre height + radius
    # ---- frame, running boards, buffer beams ----
    P.append(lib.box((6.3, 1.1, 0.24), (0.45, 0, 0.9), frame, 0.03))
    for y in (-1, 1):
        P.append(lib.box((4.55, 0.34, 0.05), (1.3, y * 0.88, 1.16), frame, 0.012))
        P.append(lib.box((4.55, 0.03, 0.07), (1.3, y * 1.05, 1.16), trim, 0.006))
        P.append(rivets((-0.95, y * 0.56, 0.98), (3.6, y * 0.56, 0.98), 22, 0.022, frame, normal=(0, y, 0)))
    P.append(lib.box((0.25, 2.0, 0.28), (-2.72, 0, 0.98), frame, 0.03))
    # pilot beam: deep red, gold top strip, bolt heads
    P.append(lib.box((0.2, 2.0, 0.32), (3.68, 0, 0.98), red, 0.03))
    P.append(box1((0.21, 2.02, 0.03), (3.68, 0, 1.13), trim, 0.006))
    P.append(rivets((3.785, -0.88, 0.9), (3.785, 0.88, 0.9), 10, 0.022, black, normal=(1, 0, 0)))
    # ---- boiler: barrel, thin gold bands, seam rivets ----
    P.append(lib.cyl(BR, 3.75, (1.0, 0, BZ), boiler, rot=R90, seg=48, bevel=0.02))
    for x in (-0.7, -0.05, 0.6, 1.25, 1.9, 2.55):
        P.append(lib.cyl(BR + 0.012, 0.045, (x, 0, BZ), trim, rot=R90, seg=48, bevel=0.006))
    P.append(ring_x(-0.86 + 0.02, BZ, BR + 0.01, 40, 0.018, boiler))
    P.append(lib.box((0.9, 1.25, 0.9), (-1.25, 0, 1.45), boiler, 0.08))  # firebox (inside the cab)
    # ---- smokebox: black barrel, rivet rings, door with hinges, number plate ----
    P.append(lib.cyl(BR + 0.05, 0.95, (3.3, 0, BZ), smoke, rot=R90, seg=48, bevel=0.02))
    P.append(ring_x(2.88, BZ, BR + 0.055, 44, 0.02, smoke))
    P.append(ring_x(3.72, BZ, BR + 0.055, 44, 0.02, smoke))
    # inside the smokebox: front tube sheet with flue ends + the petticoat pipe (seen when the door opens)
    P.append(lib.cyl(0.58, 0.02, (3.765, 0, BZ), M("#2a2725", 0.9), rot=R90, seg=40, bevel=0))
    b = lib.Bm()
    flue = M("#0a0a0b", 0.95)
    for iy in range(-3, 4):
        for iz in range(-3, 3):
            if iy * iy + (iz + 0.5) ** 2 < 10:
                b.cone((3.776, iy * 0.11, BZ - 0.12 + iz * 0.1), 0.035, 0.035, 0.006, flue, seg=10, rot=R90)
    P.append(b.obj("flues"))
    P.append(lib.cyl(0.16, 0.3, (3.6, 0, BZ + 0.26), M("#1a1918", 0.8), seg=20, bevel=0))
    # door: dished plate, gold ring, two hinge straps toward the hinge side (+Y), dart handle, number plate; hinge
    # part 'door' about the vertical line at y +0.6, swings out to +X (0 shut .. 1 open 100 deg)
    with lib.part("door", pivot=(3.79, 0.6, BZ), axis=(0, 0, 1), lo=0, hi=100):
        P.append(lib.lathe([(0.6, 0), (0.6, 0.03), (0.57, 0.07), (0.45, 0.12), (0.2, 0.14), (0, 0.145)], (3.77, 0, BZ), smoke, seg=48, rot=R90))
        P.append(lib.torus(0.6, 0.02, (3.79, 0, BZ), trim, rot=R90, seg=48, mseg=6))
        for z in (0.28, -0.28):
            P.append(lib.box((0.03, 0.75, 0.06), (3.93, 0.18, BZ + z), black, 0.01))
        P.append(lib.lathe([(0.07, 0), (0.06, 0.05), (0.03, 0.09), (0, 0.1)], (3.92, 0, BZ), trim, seg=20, rot=R90))
        P.append(lib.box((0.025, 0.42, 0.16), (3.93, 0, BZ - 0.38), trim, 0.02))
    # ---- stack: tall, straight, flared cap with a gold ring, clear of the headlamp ----
    sz = BZ + BR - 0.04
    P.append(
        lib.lathe(
            [(0.26, 0), (0.22, 0.05), (0.18, 0.12), (0.17, 0.92), (0.2, 1.03), (0.27, 1.16), (0.28, 1.24), (0.24, 1.26), (0.2, 1.18), (0.15, 0.7)],
            (3.3, 0, sz),
            smoke,
            seg=36,
            cap=False,
        )
    )
    P.append(lib.torus(0.275, 0.025, (3.3, 0, sz + 1.2), trim, seg=36, mseg=6))
    P.append(lib.torus(0.18, 0.022, (3.3, 0, sz + 0.9), trim, seg=28, mseg=6))
    # ---- sand dome (hero prop, mid boiler): cream body, gold saddle, gold bands, gold lid rim, hinged lid ----
    sx, s0 = 1.65, BZ + BR - 0.23
    P.append(lib.lathe([(0.47, 0), (0.45, 0.06), (0.41, 0.15), (0.375, 0.24), (0.37, 0.29), (0.36, 0.3)], (sx, 0, s0), trim, seg=40, cap=False))
    P.append(lib.lathe([(0.355, 0.28), (0.36, 0.3), (0.36, 0.76), (0.345, 0.84), (0.3, 0.9), (0.26, 0.92)], (sx, 0, s0), sand, seg=40, cap=False))
    for zb, hb in ((0.36, 0.05), (0.7, 0.06)):
        P.append(lib.lathe(_ring(0.35, 0.377, hb), (sx, 0, s0 + zb), trim, seg=40, cap=False))
    P.append(lib.lathe([(0.25, 0.9), (0.275, 0.91), (0.275, 0.955), (0.25, 0.965)], (sx, 0, s0), trim, seg=40, cap=False))
    P.append(lib.lathe([(0.25, 0.95), (0.24, 0.975), (0.15, 0.995), (0, 1.0)], (sx, 0, s0), sand, seg=40))
    P.append(lib.torus(0.05, 0.012, (sx, 0, s0 + 1.01), trim, rot=RY, seg=14, mseg=5))  # lid ring handle
    P.append(box1((0.08, 0.14, 0.04), (sx - 0.26, 0, s0 + 0.95), trim, 0.01))  # lid hinge
    # ---- steam dome: boiler paint, gold base ring and gold cap ----
    tx_, t0 = 0.35, BZ + BR - 0.17
    P.append(lib.lathe([(0.4, 0), (0.38, 0.05), (0.33, 0.13), (0.31, 0.19), (0.305, 0.22)], (tx_, 0, t0), trim, seg=40, cap=False))
    P.append(lib.lathe([(0.3, 0.2), (0.3, 0.5), (0.29, 0.56), (0.25, 0.62), (0.19, 0.66), (0.14, 0.675)], (tx_, 0, t0), boiler, seg=40, cap=False))
    P.append(lib.lathe([(0.15, 0.665), (0.155, 0.69), (0.12, 0.72), (0.06, 0.74), (0.04, 0.8), (0.055, 0.83), (0, 0.85)], (tx_, 0, t0), trim, seg=24))
    P.append(lib.lathe(_ring(0.295, 0.315, 0.035), (tx_, 0, t0 + 0.52), trim, seg=40, cap=False))
    # ---- bell in a yoke ----
    bx = 2.35
    for y in (-0.2, 0.2):
        P.append(lib.box((0.06, 0.05, 0.42), (bx, y, BZ + BR + 0.17), trim, 0.01))
    P.append(lib.box((0.08, 0.46, 0.05), (bx, 0, BZ + BR + 0.38), trim, 0.01))
    with lib.part("bell", kind="turn", pivot=(bx, 0, BZ + BR + 0.36), axis=(0, 1, 0), lo=-30, hi=30):  # rings: swing it
        P.append(
            lib.lathe(
                [(0.0, 0.38), (0.04, 0.37), (0.08, 0.33), (0.1, 0.24), (0.12, 0.13), (0.16, 0.05), (0.17, 0.0), (0.15, 0.0), (0.1, 0.1), (0.07, 0.3)],
                (bx, 0, BZ + BR - 0.02),
                trim,
                seg=32,
                cap=False,
            )
        )
        P.append(lib.sphere(0.035, (bx, 0, BZ + BR + 0.06), trim, 10, 6))  # clapper
    # ---- whistle ----
    P.append(lib.lathe([(0.04, 0), (0.04, 0.22), (0.06, 0.25), (0.06, 0.38), (0.035, 0.42), (0, 0.44)], (-0.6, 0, BZ + BR - 0.03), trim, seg=16))
    # ---- copper sand pipes: two parallel per side, from the sand-dome saddle down the boiler flank to the rail ahead
    #      of the front driver; gold clamps on the boiler ----
    for s in (-1, 1):
        for dx in (0.0, 0.085):
            pts = [
                (1.6 + dx, s * 0.43, 2.22),
                (1.52 + dx, s * 0.585, 2.0),
                (1.43 + dx, s * 0.632, 1.75),
                (1.33 + dx, s * 0.6, 1.45),
                (1.22 + dx, s * 0.635, 1.12),
                (1.12 + dx, s * 0.655, 0.6),
                (1.06 + dx, s * 0.69, 0.2),
            ]
            P.append(lib.pipe(pts, 0.021, copper, seg=8, res=5))
            P.append(lib.cyl(0.03, 0.06, (1.06 + dx, s * 0.69, 0.17), copper, seg=10, bevel=0.004))  # nozzle
        P.append(box1((0.2, 0.05, 0.05), (1.47, s * 0.64, 1.77), trim, 0.01, rot=(0, 0.35, 0)))  # clamp
        P.append(box1((0.2, 0.05, 0.05), (1.27, s * 0.645, 1.2), frame, 0.01))  # running-board bracket
    # ---- headlamp: box lamp on its own bracket at the smokebox front, ahead of the stack ----
    lx, lz = 3.86, 2.72
    P.append(box1((0.2, 0.32, 0.08), (3.68, 0, 2.47), frame, 0.015))  # saddle on the smokebox
    P.append(box1((0.56, 0.38, 0.04), (3.86, 0, 2.5), frame, 0.01))  # platform
    for y in (-0.15, 0.15):
        P.append(lib.rod((4.08, y, 2.48), (3.9, y, 2.12), 0.02, frame, square=True))  # struts to the door ring
    P.append(lib.box((0.46, 0.4, 0.42), (lx, 0, lz), cab, 0.04))
    P.append(box1((0.5, 0.44, 0.04), (lx, 0, lz + 0.23), trim, 0.01))
    P.append(box1((0.48, 0.42, 0.03), (lx, 0, lz - 0.205), trim, 0.008))
    P.append(lib.torus(0.15, 0.025, (lx + 0.235, 0, lz - 0.01), trim, rot=R90, seg=28, mseg=6))
    P.append(lib.cyl(0.15, 0.03, (lx + 0.23, 0, lz - 0.01), lamp, rot=R90, seg=28, bevel=0))
    P.append(lib.cyl(0.05, 0.14, (lx - 0.08, 0, lz + 0.31), black, seg=12, bevel=0.005))
    P.append(lib.cyl(0.08, 0.03, (lx - 0.08, 0, lz + 0.395), black, seg=12, bevel=0.005))
    for s in (-1, 1):
        P.append(box1((0.2, 0.012, 0.14), (lx + 0.04, s * 0.205, lz), trim, 0.0))  # side number plates
    # ---- handrails on stanchions (both sides) + front rail ----
    for y in (-1, 1):
        P.append(lib.rod((-0.8, y * 0.7, BZ + 0.22), (3.55, y * 0.73, BZ + 0.22), 0.016, trim))
        for x in (-0.4, 0.5, 1.15, 2.3, 3.2):
            P.append(lib.rod((x, y * 0.6, BZ + 0.22), (x, y * 0.72, BZ + 0.22), 0.012, trim))
    P.append(lib.torus(0.5, 0.016, (3.8, 0, BZ + 0.05), trim, rot=R90, seg=40, mseg=6))
    # ---- cylinders + valve chests + gold end covers with bolt rings ----
    for y in (-1, 1):
        P.append(lib.cyl(0.27, 0.95, (2.78, y * 0.82, 1.0), cab, rot=R90, seg=36, bevel=0.03))
        for x in (2.3, 3.26):
            P.append(lib.cyl(0.285, 0.06, (x, y * 0.82, 1.0), trim, rot=R90, seg=36, bevel=0.008))
            P.append(ring_x(x + (0.035 if x > 3 else -0.035), 1.0, 0.24, 12, 0.014, trim, cy=y * 0.82))
        P.append(
            lib.lathe([(0.27, 0), (0.265, 0.03), (0.24, 0.06), (0.17, 0.095), (0.08, 0.11), (0, 0.113)], (3.29, y * 0.82, 1.0), trim, seg=36, rot=R90)
        )  # domed gold front head
        P.append(lib.sphere(0.03, (3.405, y * 0.82, 1.0), trim, 12, 6))
        P.append(lib.box((0.8, 0.34, 0.36), (2.78, y * 0.78, 1.42), cab, 0.05))
        P.append(lib.box((0.82, 0.36, 0.04), (2.78, y * 0.78, 1.61), trim, 0.01))
        P.append(lib.box((1.1, 0.05, 0.05), (1.75, y * 0.95, 1.07), steel, 0.01))  # crosshead guides
        P.append(lib.box((1.1, 0.05, 0.05), (1.75, y * 0.95, 0.93), steel, 0.01))
    # ---- cab: tall, boiler paint, real arched openings with gold surrounds, dark interior, arched roof, numeral ----
    CXR, CXF, CZ, CT, CY = -2.78, -0.83, 1.15, 3.1, 0.95  # rear, front, floor, eave, half width
    CX = (CXR + CXF) / 2
    wins = [(-2.3, 0.3, 2.05, 2.58), (-1.42, 0.3, 2.05, 2.58)]
    b = lib.Bm()
    # cab interior (seen through the open back and the arched openings): plank floor, dark lining on the walls and
    # under the roof, the firebox backhead with a hinged fire door (part 'door_fire'), gauges, water glass, the
    # regulator (part 'lever', pulled back = open) and the reverser (part 'reverser'), two seat boxes
    planks = M("#5a3e28", 0.85)
    b.cube((CX, 0, CZ + 0.02), (CXF - CXR - 0.1, 2 * CY - 0.12, 0.04), planks)
    for s in (-1, 1):
        b.cube((CX, s * (CY - 0.075), (CZ + CT) / 2), (CXF - CXR - 0.12, 0.012, CT - CZ - 0.1), inside)
    b.cube((CX, 0, CT - 0.06), (CXF - CXR - 0.12, 2 * CY - 0.14, 0.012), inside)
    b.cube((CXF - 0.075, 0, (CZ + CT) / 2), (0.012, 2 * CY - 0.14, CT - CZ - 0.1), inside)
    for s in (-1, 1):
        b.cube((-2.45, s * 0.6, CZ + 0.3), (0.42, 0.42, 0.56), frame)  # seat boxes
        b.cube((-2.45, s * 0.6, CZ + 0.6), (0.44, 0.44, 0.04), planks)
    P.append(b.obj("cabinside"))
    bh = M("#1b1b1d", 0.6, 0.5)
    P.append(lib.box((0.06, 1.2, 0.95), (-1.73, 0, 1.6), bh, 0.02))  # backhead plate on the firebox
    P.append(lib.box((0.02, 0.36, 0.3), (-1.765, 0, 1.4), M("#ff7a2a", 0.5, emit="#ff5a14", strength=4.0), 0.0))  # fire
    with lib.part("door_fire", pivot=(-1.78, 0.2, 1.4), axis=(0, 0, -1), lo=0, hi=110, group="door_fire"):
        P.append(lib.box((0.04, 0.4, 0.34), (-1.78, 0, 1.4), M("#2c2b2a", 0.55, 0.6), 0.02))
        P.append(lib.cyl(0.03, 0.08, (-1.82, -0.13, 1.4), trim, rot=RY, seg=10, bevel=0.004))
    for gy in (-0.3, 0.3):  # pressure gauges: brass rims, white faces, black needles
        P.append(lib.cyl(0.09, 0.05, (-1.78, gy, 1.93), trim, rot=(0, math.pi / 2, 0), seg=24, bevel=0.008))
        P.append(lib.cyl(0.075, 0.01, (-1.81, gy, 1.93), M("#f2ead6", 0.5), rot=(0, math.pi / 2, 0), seg=24, bevel=0))
        P.append(lib.box((0.006, 0.01, 0.06), (-1.817, gy + 0.01, 1.95), black, 0.0))
    P.append(lib.cyl(0.02, 0.36, (-1.77, -0.48, 1.62), M("#9fc6d8", 0.08, 0.2), seg=10, bevel=0))  # water glass
    with lib.part("lever", kind="turn", pivot=(-1.78, 0.05, 2.0), axis=(0, 1, 0), lo=0, hi=50):  # regulator
        P.append(lib.rod((-1.78, 0.05, 2.0), (-1.82, 0.05, 1.68), 0.018, steel))
        P.append(lib.cyl(0.03, 0.12, (-1.82, 0.05, 1.66), M("#3a2216", 0.7), rot=RX, seg=10, bevel=0.005))
    with lib.part("reverser", kind="turn", pivot=(-1.9, 0.62, CZ + 0.05), axis=(0, 1, 0), lo=-25, hi=25):
        P.append(lib.rod((-1.9, 0.62, CZ + 0.05), (-1.9, 0.62, CZ + 0.85), 0.02, steel))
        P.append(lib.cyl(0.028, 0.1, (-1.9, 0.62, CZ + 0.88), trim, rot=RX, seg=10, bevel=0.004))
    P.append(lib.box((0.2, 0.06, 0.08), (-1.9, 0.62, CZ + 0.06), frame, 0.01))  # quadrant
    b = lib.Bm()
    for s in (-1, 1):  # rear posts (open back)
        b.cube((CXR + 0.03, s * (CY - 0.16), (CZ + CT) / 2), (0.06, 0.32, CT - CZ), cab)
    b.cube((CXR + 0.03, 0, CT - 0.21), (0.06, 2 * CY, 0.42), cab)  # rear header
    b.cube((CXF - 0.03, 0, (CZ + CT) / 2), (0.06, 2 * CY, CT - CZ), plate)  # spectacle plate
    P.append(b.obj("cabbox"))
    for s in (-1, 1):
        P += arch_wall(s * (CY - 0.06), s * CY, CXR, CXF, CZ, CT, wins, cab)
        for xc, r, zsill, zsp in wins:
            P += arch_frame(xc, r, zsill, zsp, s * CY, s, trim, trim)
        # lower panel: gold pinstripe frame, corner rosettes, big serif numeral
        yy = s * (CY + 0.004)
        px0, px1, pz0, pz1 = CXR + 0.14, CXF - 0.14, CZ + 0.12, 1.95
        for z in (pz0, pz1):
            P.append(box1((px1 - px0, 0.012, 0.022), ((px0 + px1) / 2, yy, z), trim, 0.0))
        for x in (px0, px1):
            P.append(box1((0.022, 0.012, pz1 - pz0), (x, yy, (pz0 + pz1) / 2), trim, 0.0))
            for z in (pz0, pz1):
                P.append(lib.sphere(0.028, (x, yy, z), trim, 10, 6, scale=(1, 0.5, 1)))
        P.append(
            text_mesh(v.get("number", "1"), (CX, s * (CY + 0.012), 1.58), 1.25, (math.pi / 2, 0, 0 if s < 0 else math.pi), letter, depth=0.012, font=serif())
        )
        for x in (CXR + 0.035, CXF - 0.035):  # corner rivet rows
            P.append(rivets((x, s * (CY + 0.002), CZ + 0.08), (x, s * (CY + 0.002), CT - 0.08), 14, 0.016, cab, normal=(0, s, 0)))
        P.append(box1((CXF - CXR + 0.02, 0.05, 0.06), (CX, s * (CY + 0.012), CZ + 0.03), frame, 0.01))  # bottom sill
        P.append(rivets((CXR + 0.1, s * (CY + 0.037), CZ + 0.03), (CXF - 0.1, s * (CY + 0.037), CZ + 0.03), 12, 0.014, frame, normal=(0, s, 0)))
    # front spectacle plate: round windows in gold rings
    for y in (-0.5, 0.5):
        P.append(lib.cyl(0.19, 0.02, (CXF + 0.005, y, 2.62), inside, rot=R90, seg=24, bevel=0))  # dark porthole (no sky glare)
        P.append(lib.torus(0.2, 0.024, (CXF + 0.012, y, 2.62), trim, rot=R90, seg=24, mseg=6))
    for s in (-1, 1):  # corner beads
        for x in (CXR, CXF):
            P.append(box1((0.05, 0.05, CT - CZ), (x, s * CY, (CZ + CT) / 2), cab, 0.018))
        P.append(box1((CXF - CXR + 0.04, 0.06, 0.07), (CX, s * (CY + 0.005), CT - 0.035), cab, 0.02))  # eave rail
    # roof: dark arched shell overhanging the sides, gold drip rails, gold eave edges, vent hatch
    RW, RISE = 1.1, 0.2
    ro, rtop = arch_roof(CXR - 0.075, CXF + 0.05, RW, CT - 0.04, RISE, 0.05, roof)
    P.append(ro)
    for s in (-1, 1):
        P.append(lib.rod((CXR - 0.075, s * RW, CT - 0.045), (CXF + 0.05, s * RW, CT - 0.045), 0.018, trim))  # eave edge
        yd = s * 0.98
        zd = CT - 0.04 + RISE * (1 - (yd / RW) ** 2)
        P.append(lib.rod((CXR - 0.03, yd, zd + 0.012), (CXF + 0.02, yd, zd + 0.012), 0.014, trim))  # drip rail
    crown = CT - 0.04 + RISE
    P.append(box1((0.5, 0.4, 0.1), (CX, 0, crown + 0.05), roof, 0.02))
    P.append(box1((0.56, 0.46, 0.03), (CX, 0, crown + 0.11), trim, 0.008))
    # cab steps + grab irons
    for y in (-1, 1):
        for z in (0.62, 0.36):
            P.append(lib.box((0.36, 0.36, 0.05), (-2.33, y * 1.02, z), frame, 0.01))
        P.append(lib.rod((-2.53, y * 1.0, 0.36), (-2.53, y * 1.0, 0.65), 0.015, steel))
        P.append(lib.rod((-2.13, y * 1.0, 0.36), (-2.13, y * 1.0, 0.65), 0.015, steel))
        P.append(lib.rod((CXF + 0.03, y * 0.99, CZ + 0.3), (CXF + 0.03, y * 0.99, 2.7), 0.016, trim))
        P.append(lib.rod((CXR - 0.03, y * 0.99, CZ + 0.3), (CXR - 0.03, y * 0.99, 2.7), 0.016, trim))
    # ---- pilot (cowcatcher): top rail, V bottom rail, middle rail, 17 slats, nose post ----
    NS = 17
    tops = [(3.82, -0.95 + 1.9 * i / (NS - 1), 0.8) for i in range(NS)]
    bots = [(3.86 + 0.43 * (1 - abs(y) / 0.95), y * 0.97, 0.16) for _, y, _ in tops]
    b = lib.Bm()
    for (xa, ya, za), (xb, yb, zb) in zip(tops, bots):
        d = math.dist((xa, ya, za), (xb, yb, zb))
        rot = (0, math.atan2(xb - xa, zb - za) + math.pi, 0)
        b.cube(((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2), (0.045, 0.03, d), red, rot=rot)
    P.append(b.obj("slats"))
    P.append(box1((0.09, 1.98, 0.07), (3.82, 0, 0.8), red, 0.015))  # top rail
    P.append(box1((0.1, 2.0, 0.02), (3.82, 0, 0.84), trim, 0.004))
    mids = [((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2) for (xa, ya, za), (xb, yb, zb) in zip(tops, bots)]
    for chain, rr in ((bots, 0.03), (mids, 0.02)):
        for p, q in ((chain[0], chain[NS // 2]), (chain[NS // 2], chain[-1])):
            P.append(lib.rod(p, q, rr, red, square=True))
    P.append(lib.rod((4.31, 0, 0.15), (3.86, 0, 0.8), 0.03, red, square=True))  # nose post
    P.append(lib.sphere(0.045, (4.32, 0, 0.16), trim, 12, 6))
    P.append(box1((0.3, 0.14, 0.14), (3.92, 0, 0.98), black, 0.02))  # coupler
    P.append(lib.cyl(0.02, 0.2, (3.98, 0, 1.0), steel, seg=10, bevel=0))
    # ---- wheels: drivers with counterweights + truck wheels, rods ----
    # Parts (blender/PARTS.md): drivers wheel_<l|r>1 (rear) / 2 (front), pony wheels 3 / 4, all spin (group wheel,
    # radius = tread). The coupling rod, main rod and crank-pin caps of a side are part 'rod_<l|r>' nested in the front
    # driver, spinning back by the same angle (axis -Y): the rods keep level and ride the crank circle (parallel
    # motion). The crosshead stays on the guides; the main rod's front end orbits with the crank (no slide kind is
    # driven by 'drive'), so it leaves the crosshead by up to the crank radius at half a turn.
    for y in (-0.8, 0.8):
        s = 1 if y > 0 else -1
        sd = "l" if y > 0 else "r"
        ph = 0 if y > 0 else math.pi / 2
        for k, x in enumerate((-1.28, 0.32)):
            with lib.part(f"wheel_{sd}{k + 1}", pivot=(x, y, 0.66), radius=0.66, **SPIN):
                P += lib.driver_wheel(0.66, 0.13, (x, y, 0.66), wheelm, black, trim, spokes=14, crank=ph)
                if k == 1:
                    cx0, cz0 = -1.28 + math.cos(ph) * 0.3, 0.66 + math.sin(ph) * 0.3
                    cx1 = 0.32 + math.cos(ph) * 0.3
                    yr = y + s * 0.17
                    with lib.part(f"rod_{sd}", kind="spin", pivot=(cx1, yr, cz0), axis=(0, -1, 0), radius=0.66, group="wheel"):
                        P.append(lib.box((cx1 - cx0 + 0.2, 0.04, 0.1), ((cx0 + cx1) / 2, yr, cz0), steel, 0.02))  # coupling rod
                        P.append(lib.rod((cx1, yr + s * 0.04, cz0), (2.25, yr + s * 0.04, 1.0), 0.045, steel, square=True))  # main rod
                        for xx in (cx0, cx1):
                            P.append(lib.cyl(0.07, 0.07, (xx, yr + s * 0.07, cz0), trim, rot=(math.pi / 2, 0, 0), seg=16, bevel=0.01))
        P.append(lib.box((0.22, 0.1, 0.16), (2.22, y + s * 0.19, 1.0), steel, 0.02))  # crosshead
    with lib.part("bogie", kind="turn", pivot=(2.7, 0, 0.42), axis=(0, 0, 1), lo=-12, hi=12):  # pony truck swivels
        for y in (-0.8, 0.8):
            for k, x in enumerate((2.35, 3.05)):
                with lib.part(f"wheel_{'l' if y > 0 else 'r'}{k + 3}", pivot=(x, y, 0.31), radius=0.31, **SPIN):
                    P += car_wheel(0.31, 0.1, (x, y, 0.31), wheelm, black, trim, spokes=10, seg=32)
        for x in (2.35, 3.05):  # truck axles + frame
            P.append(lib.rod((x, -0.75, 0.31), (x, 0.75, 0.31), 0.04, black, seg=10))
        for s in (-1, 1):
            P.append(box1((1.05, 0.06, 0.12), (2.7, s * 0.6, 0.42), frame, 0.015))
    if v.get("snow"):
        snow = M("#eef3f8", 0.72)
        ice = M("#cfe4f2", 0.15, 0.0)
        # roof blanket: the roof arch offset upward, rounded lip overhanging the eaves; icicles along the eaves
        top = [(y, z) for y, z in rtop]
        prof = [(y * 1.03, z + 0.01) for y, z in top] + [(y * 0.97, z + 0.1 * (1 - (y / RW) ** 6) + 0.012) for y, z in reversed(top)]
        k = len(prof)
        V = [(x, y, z) for x in (CXR - 0.05, CXF + 0.03) for y, z in prof]
        F = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)] + [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))]
        P.append(lib.mesh_from(V, F, snow, "roofsnow", bevel=0.03, smooth=True))
        P.append(box1((0.56, 0.46, 0.06), (CX, 0, crown + 0.15), snow, 0.025))
        pts = [(x, s * (RW + 0.005), CT - 0.06) for s in (-1, 1) for x in [CXR + 0.02 + i * 0.13 for i in range(15)]]
        P.append(icicles(pts, ice, rnd, 0.05, 0.2, 0.017))

        # boiler + smokebox blankets (continuous caps that meet the barrel at their borders)
        def cap(R, t, xa, xb, yw):
            def fz(x, y):
                e = max(0.0, min(1.0, (x - xa) / 0.25, (xb - x) / 0.25))
                return BZ + math.sqrt(max(0.0, R * R - y * y)) + t * max(0.0, 1 - (y / yw) ** 2) ** 0.8 * e**0.6

            return snow_cap(fz, xa, xb, -yw, yw, 28, 10, snow)

        P.append(cap(BR + 0.014, 0.1, -0.82, 2.78, 0.44))
        P.append(cap(BR + 0.052, 0.08, 2.84, 3.74, 0.46))
        # running boards, valve chests, pilot beam, lamp, cab sills: rounded snow rolls + icicles under the edges
        for s in (-1, 1):
            P.append(lib.box((4.45, 0.33, 0.07), (1.3, s * 0.885, 1.21), snow, 0.03))
            P.append(lib.box((0.78, 0.33, 0.07), (2.78, s * 0.78, 1.66), snow, 0.03))
            for xc, r, zsill, zsp in wins:
                P.append(box1((2 * r + 0.16, 0.1, 0.04), (xc, s * (CY + 0.035), zsill + 0.03), snow, 0.018))
            pts = [(x, s * 1.065, 1.13) for x in [-0.9 + i * 0.19 for i in range(24)]]
            P.append(icicles(pts, ice, rnd, 0.04, 0.14, 0.015))
        P.append(lib.box((0.18, 1.96, 0.06), (3.68, 0, 1.17), snow, 0.025))
        P.append(box1((0.5, 0.42, 0.05), (lx, 0, lz + 0.27), snow, 0.02))
        P.append(lib.box((0.24, 1.96, 0.06), (-2.72, 0, 1.15), snow, 0.025))
    return lib.join(P, "loco")


# ---------------- rolling-stock helpers (tender + coaches): one wheelset / truck vocabulary for both ----------------
RY = (math.pi / 2, 0, 0)  # axis along Y (wheels, axles, rings seen from the side)
RX = (0, math.pi / 2, 0)  # axis along X


def box1(size, loc, m, bevel=0.02, rot=(0, 0, 0)):
    """lib.box with a one-segment bevel (crisp chamfer, half the triangles) for the many small parts"""
    o = lib.box(size, loc, m, bevel, rot)
    if bevel > 0:
        o.modifiers["bevel"].segments = 1
    return o


def rivets(p1, p2, n, r, m, normal=(0, 0, 1)):
    """light rivet row (6-sided domes, a quarter of lib.rivet_row's triangles)"""
    from mathutils import Vector

    b = lib.Bm()
    q = Vector(normal).to_track_quat("Z", "Y").to_euler()
    for i in range(n):
        b.uvs(tuple(Vector(p1).lerp(Vector(p2), (i + 0.5) / n)), r, m, seg=6, rings=3, scale=(1, 1, 0.55), rot=q)
    return b.obj("rivets")


def _ring(r0, r1, h):
    return [(r0, -h / 2), (r1, -h / 2), (r1, h / 2), (r0, h / 2), (r0, -h / 2)]


def darken(h, k):
    h = h.lstrip("#")
    return "#" + "".join(f"{min(255, int(int(h[i : i + 2], 16) * k)):02x}" for i in (0, 2, 4))


def car_wheel(r, w, loc, paint, tyre, hub, spokes=9, disc=False, bolt=None, seg=28):
    """tender/coach wheel, axle along Y: steel tyre + inner flange, painted rim; spoked (tender, like the loco's truck
    wheels) or a dished 'paper' disc with two bolt circles (coach). No hub cap: the axle runs on into a journal box."""
    x, y, z = loc
    s = 1 if y >= 0 else -1
    P = [
        lib.lathe(_ring(r * 0.86, r, w), (x, y, z), tyre, seg=seg, rot=RY, cap=False),
        lib.lathe(_ring(r * 0.95, r * 1.07, w * 0.3), (x, y - s * w * 0.35, z), tyre, seg=seg, rot=RY, cap=False),
        lib.torus(r * 0.845, r * 0.06, (x, y + s * w * 0.12, z), paint, rot=RY, seg=seg, mseg=5),
    ]
    b = lib.Bm()
    if disc:
        b.cone((x, y + s * w * 0.05, z), r * 0.86, r * 0.86, w * 0.36, paint, seg=seg, rot=RY)
        b.cone((x, y + s * w * 0.22, z), r * 0.5, r * 0.46, w * 0.12, paint, seg=seg, rot=RY)  # raised centre plate
        for n, rr in ((10, 0.68), (6, 0.33)):
            for i in range(n):
                a = 2 * math.pi * (i + 0.5) / n
                b.uvs(
                    (x + math.cos(a) * r * rr, y + s * w * (0.24 if rr < 0.5 else 0.2), z + math.sin(a) * r * rr),
                    0.022,
                    bolt or hub,
                    seg=6,
                    rings=3,
                    scale=(1, 1, 0.6),
                    rot=RY,
                )
    else:
        for i in range(spokes):
            a = 2 * math.pi * i / spokes
            mid = (x + math.cos(a) * r * 0.5, y + s * w * 0.1, z + math.sin(a) * r * 0.5)
            b.cone(mid, r * 0.07, r * 0.042, r * 0.72, paint, seg=6, rot=(0, math.pi / 2 - a, 0))
    b.cone((x, y + s * w * 0.2, z), r * 0.24, r * 0.21, w * 1.15, paint, seg=18, rot=RY)  # boss
    b.cone((x, y + s * w * 0.8, z), r * 0.12, r * 0.08, w * 0.25, hub, seg=14, rot=RY)  # bright axle end
    P.append(b.obj("wheelparts"))
    return P


def coil(x, y, z0, z1, R, m, n=4):
    """coil spring standing on z0 (stacked rings read as a coil at reel distance)"""
    return [lib.torus(R, R * 0.3, (x, y, z0 + (z1 - z0) * (i + 0.5) / n), m, seg=10, mseg=5) for i in range(n)]


def journal_box(x, s, z, body, lid, hinge):
    """axle box at the frame side (y = s*0.94): dark iron lid with a small dull-brass hinge pin, ribs"""
    P = [
        box1((0.21, 0.15, 0.22), (x, s * 0.94, z), body, 0.025),
        box1((0.15, 0.03, 0.15), (x, s * 1.02, z - 0.01), lid, 0.01),
        lib.cyl(0.016, 0.1, (x, s * 1.03, z + 0.075), hinge, rot=RX, seg=10, bevel=0),
    ]
    b = lib.Bm()
    for dx in (-0.06, 0.06):
        b.cube((x + dx, s * 0.94, z + 0.115), (0.025, 0.13, 0.02), body)
    P.append(b.obj("ribs"))
    return P


SPIN = dict(kind="spin", axis=(0, 1, 0), group="wheel")  # rolls forward (+X) for a positive drive


def wheelsets(tx, dx, r, paint, tyre, hub, iron, steel, disc):
    """two wheelsets of a truck; every wheel is a spin part (group wheel, radius = tread on the rail), named
    wheel_<l|r><1..4> rear to front over both trucks; axle, journal boxes and brake gear ride on the truck"""
    P = []
    lid, brass = lib.mat("#2b2d31", 0.5, 0.6), lib.mat("#8a6a3a", 0.45, 0.7)
    for wx in (tx - dx, tx + dx):
        for s in (-1, 1):
            n = 2 * (tx > 0) + (wx > tx) + 1
            with lib.part(f"wheel_{'l' if s > 0 else 'r'}{n}", pivot=(wx, s * 0.78, r), radius=r, **SPIN):
                P += car_wheel(r, 0.1, (wx, s * 0.78, r), paint, tyre, hub, disc=disc, bolt=steel)
            P += journal_box(wx, s, r, iron, lid, brass)
        P.append(lib.rod((wx, -0.95, r), (wx, 0.95, r), 0.045, iron, seg=12))  # axle
        # brake shoe on the outer side of each wheel + brake beam across
        ox = wx + (0.36 if wx > tx else -0.36)
        for s in (-1, 1):
            P.append(box1((0.06, 0.1, 0.2), (ox, s * 0.78, r - 0.02), iron, 0.012))
        P.append(lib.rod((ox, -0.78, r - 0.02), (ox, 0.78, r - 0.02), 0.022, iron))
    return P


def archbar_truck(tx, mt):
    """tender truck (diamond arch-bar): wheelsets, journal boxes, top + inverted arch bars, columns, coil spring nest,
    bolster, centre plate + body bolster up to the frame (bottom z 0.82)"""
    r, dx = 0.32, 0.42
    P = wheelsets(tx, dx, r, mt["paint"], mt["tyre"], mt["hub"], mt["iron"], mt["steel"], disc=False)
    for s in (-1, 1):
        y = s * 0.955
        P.append(box1((2 * dx + 0.26, 0.05, 0.055), (tx, y, r + 0.14), mt["iron"], 0.012))  # top arch bar
        pts = [(tx - dx - 0.1, r - 0.12), (tx - 0.2, 0.12), (tx + 0.2, 0.12), (tx + dx + 0.1, r - 0.12)]
        for (xa, za), (xb, zb) in zip(pts, pts[1:]):  # inverted arch bar
            P.append(lib.rod((xa, y, za), (xb, y, zb), 0.026, mt["iron"], square=True))
        P.append(lib.rod((tx - dx + 0.1, y, r - 0.12), (tx + dx - 0.1, y, r - 0.12), 0.02, mt["iron"], square=True))  # tie bar
        for cx in (tx - 0.17, tx + 0.17):  # columns
            P.append(box1((0.055, 0.06, 0.36), (cx, y, 0.29), mt["iron"], 0.01))
        for cx in (tx - 0.065, tx + 0.065):
            P += coil(cx, y, 0.13, 0.31, 0.05, mt["steel"], n=4)
        P.append(box1((0.3, 0.16, 0.09), (tx, y - s * 0.02, 0.355), mt["frame"], 0.015))  # bolster end
        for cx in (tx - 0.17, tx + 0.17):  # bolt heads
            P.append(lib.sphere(0.022, (cx, y + s * 0.035, r + 0.14), mt["iron"], 8, 4))
    P.append(box1((0.22, 1.72, 0.1), (tx, 0, 0.36), mt["frame"], 0.02))  # truck bolster
    P.append(lib.cyl(0.2, 0.36, (tx, 0, 0.59), mt["frame"], seg=20, bevel=0.015))  # centre plate
    P.append(box1((0.3, 1.74, 0.1), (tx, 0, 0.77), mt["frame"], 0.02))  # body bolster
    for s in (-1, 1):
        P.append(box1((0.14, 0.12, 0.2), (tx, s * 0.6, 0.62), mt["frame"], 0.015))  # side bearings
    return P


def passenger_truck(tx, mt):
    """coach truck: disc wheelsets, journal boxes in pedestal jaws, wooden side frames, equalizer bars on coil
    springs, triple elliptic springs under the bolster, spring plank, brake gear, centre plate to the body (z 0.86)"""
    r, dx = 0.32, 0.45
    P = wheelsets(tx, dx, r, mt["paint"], mt["tyre"], mt["hub"], mt["iron"], mt["steel"], disc=True)
    b = lib.Bm()
    for s in (-1, 1):
        y = s * 0.95
        P.append(box1((2 * dx + 0.42, 0.11, 0.16), (tx, y, 0.56), mt["wood"], 0.025))  # wooden side frame
        for wx in (tx - dx, tx + dx):  # pedestal jaws
            for jx in (-0.125, 0.125):
                b.cube((wx + jx, y, 0.37), (0.035, 0.12, 0.34), mt["iron"])
        P.append(rivets((tx - dx - 0.15, y + s * 0.056, 0.6), (tx + dx + 0.15, y + s * 0.056, 0.6), 10, 0.016, mt["iron"], normal=(0, s, 0)))
        pts = [(tx - dx, 0.2), (tx - dx + 0.16, 0.12), (tx + dx - 0.16, 0.12), (tx + dx, 0.2)]
        for (xa, za), (xb, zb) in zip(pts, pts[1:]):  # equalizer bar
            P.append(lib.rod((xa, y, za), (xb, y, zb), 0.026, mt["iron"], square=True))
        for cx in (tx - 0.24, tx + 0.24):  # equalizer springs
            P += coil(cx, y, 0.15, 0.47, 0.05, mt["steel"], n=5)
        for R in (0.15, 0.12, 0.09):  # elliptic springs
            o = lib.torus(R, 0.02, (tx, y, 0.31), mt["steel"], rot=RY, seg=20, mseg=5)
            o.scale = (1, 1, 0.42)
            P.append(o)
        P.append(box1((0.16, 0.12, 0.05), (tx, y, 0.22), mt["iron"], 0.01))  # spring seat
        P.append(box1((0.16, 0.12, 0.05), (tx, y, 0.4), mt["iron"], 0.01))
    P.append(b.obj("jaws"))
    P.append(box1((0.36, 1.84, 0.05), (tx, 0, 0.2), mt["iron"], 0.01))  # spring plank
    P.append(box1((0.24, 2.0, 0.1), (tx, 0, 0.47), mt["wood"], 0.02))  # truck bolster
    P.append(lib.cyl(0.2, 0.34, (tx, 0, 0.67), mt["iron"], seg=20, bevel=0.015))  # centre plate
    return P


def coupler(x, s, z, iron, steel):
    """link-and-pin drawhead pointing s (+1 = +X): body, mouth, pin, short link"""
    P = [
        box1((0.12, 0.2, 0.15), (x + s * 0.06, 0, z), iron, 0.025),
        box1((0.03, 0.12, 0.08), (x + s * 0.125, 0, z), M_dark(), 0.0),
        lib.cyl(0.018, 0.24, (x + s * 0.06, 0, z + 0.02), steel, seg=10, bevel=0),
    ]
    o = lib.torus(0.045, 0.014, (x + s * 0.1, 0, z), steel, seg=16, mseg=6)
    o.scale = (1.3, 0.8, 1)
    P.append(o)
    return P


def M_dark():
    return lib.mat("#0b0b0c", 0.9)


def text_mesh(body, loc, size, rot, m, depth=0.012, font=None, res=3, bevel=0.0, fit=None):
    """lettering (road names, numerals): curve text -> mesh; font = serif() for railway lettering; fit = max width"""
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    if font:
        t.data.font = font
    t.data.body = body
    t.data.size = size
    if fit:
        bpy.context.view_layer.update()
        if t.dimensions.x > fit:
            t.data.size = size * fit / t.dimensions.x
    t.data.extrude = depth
    t.data.resolution_u = res
    if bevel:
        t.data.bevel_depth = bevel
        t.data.bevel_resolution = 0
    t.data.align_x = "CENTER"
    t.data.align_y = "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(m)
    return t


def tender(v):
    """reel-quality 1870s coal tender behind the 4-4-0 (front +X faces the cab): riveted tank with gold bands and a gold
    pinstripe panel + numbered medallion, flared coping, coal heap in the front well, filler hatch and tool boxes on the
    rear deck, back-up lamp, ladder, brake staff, hoses, corner steps, link-and-pin couplers, arch-bar trucks."""
    M = lib.mat
    pr = v.get("paint_rough", 0.32)
    body, frame, trim = M(darken(v["cab"], 0.76), pr, 0.25), M(v["frame"], 0.55, 0.3), M(**v["trim"])
    letter = M(**v.get("letter", v["trim"]))
    red = M(v.get("pilot", "#6e211c"), 0.42, 0.1)
    iron, steel = M("#16171a", 0.45, 0.4), M("#3b3f45", 0.38, 0.85)
    coalm, coalm2, coalbed = M("#1c1c20", 0.85), M("#131316", 0.88), M("#0f0f11", 0.92)
    lamp = M("#fff1c4", 0.2, emit="#ffd98a", strength=5.0)
    glass = M("#1b2836", 0.08, 0.3)
    hose = M("#1a1a1a", 0.8)
    mt = dict(paint=M(v["wheel"], 0.4, 0.2), tyre=M("#141517", 0.42, 0.35), hub=trim, iron=iron, steel=steel, frame=frame)
    P = []
    X0, X1, TW, Z0, Z1 = -1.68, 1.52, 0.93, 1.04, 2.02  # tank box
    XC = (X0 + X1) / 2
    # ---- underframe: deck, riveted sills, red end beams, steps, couplers ----
    P.append(lib.box((3.5, 1.9, 0.2), (0, 0, 0.92), frame, 0.03))
    for s in (-1, 1):
        P.append(rivets((-1.6, s * 0.955, 0.92), (1.6, s * 0.955, 0.92), 22, 0.022, frame, normal=(0, s, 0)))
        P.append(lib.box((0.12, 2.0, 0.3), (s * 1.76, 0, 0.9), red, 0.03))  # end beams
        P.append(rivets((s * 1.825, -0.85, 0.98), (s * 1.825, 0.85, 0.98), 9, 0.02, red, normal=(s, 0, 0)))
        with lib.part(f"coupler_{'f' if s > 0 else 'b'}", kind="turn", pivot=(s * 1.8, 0, 0.86), axis=(0, 0, 1), lo=-20, hi=20, group="coupler"):
            P += coupler(s * 1.8, s, 0.86, iron, steel)
        for t in (-1, 1):  # stirrup steps
            sx, sy = s * 1.8, t * 0.92
            P.append(lib.rod((sx - 0.1, sy, 0.78), (sx - 0.1, sy, 0.44), 0.016, iron, square=True))
            P.append(lib.rod((sx + 0.1, sy, 0.78), (sx + 0.1, sy, 0.44), 0.016, iron, square=True))
            P.append(box1((0.24, 0.13, 0.035), (sx, sy, 0.44), iron, 0.008))
    P.append(box1((0.22, 1.84, 0.03), (1.64, 0, 1.035), steel, 0.006))  # fireman's apron
    # ---- tank: rounded body, gold bands top + bottom, rivet seams ----
    P.append(lib.box((X1 - X0, 2 * TW, Z1 - Z0), (XC, 0, (Z0 + Z1) / 2), body, 0.07))
    for z in (1.1, 1.955):
        P.append(box1((X1 - X0 - 0.06, 2 * TW + 0.016, 0.035), (XC, 0, z), trim, 0.008))
    for x, s in ((X0, -1), (X1, 1)):
        for z in (1.1, 1.955):
            P.append(box1((0.016, 2 * TW - 0.12, 0.035), (x + s * 0.004, 0, z), trim, 0.006))
    for s in (-1, 1):
        y = s * (TW + 0.004)
        for z in (1.15, 1.91):
            P.append(rivets((X0 + 0.12, y, z), (X1 - 0.12, y, z), 28, 0.017, body, normal=(0, s, 0)))
        for x in (X0 + 0.11, X1 - 0.11):
            P.append(rivets((x, y, 1.2), (x, y, 1.86), 8, 0.017, body, normal=(0, s, 0)))
        # gold pinstripe panel + medallion with the engine's number
        px0, px1, pz0, pz1 = X0 + 0.24, X1 - 0.24, 1.24, 1.82
        yy = s * (TW + 0.008)
        for z in (pz0, pz1):
            P.append(box1((px1 - px0, 0.016, 0.022), ((px0 + px1) / 2, yy, z), trim, 0.0))
        for x in (px0, px1):
            P.append(box1((0.022, 0.016, pz1 - pz0), (x, yy, (pz0 + pz1) / 2), trim, 0.0))
        for x in (px0, px1):
            for z in (pz0, pz1):
                P.append(lib.sphere(0.03, (x, yy, z), trim, 10, 6, scale=(1, 0.5, 1)))
        rot = (math.pi / 2, 0, 0 if s < 0 else math.pi)
        P.append(text_mesh(v.get("road", "SAND CREEK"), (XC, s * (TW + 0.012), 1.63), 0.42, rot, letter, depth=0.01, font=serif(), fit=px1 - px0 - 0.3, res=2))
        P.append(box1((1.1, 0.012, 0.016), (XC, yy, 1.47), trim, 0.0))  # underline rule
        for dx in (-0.62, 0.62):
            P.append(lib.sphere(0.022, (XC + dx, yy, 1.47), trim, 10, 6, scale=(1, 0.5, 1)))
        P.append(text_mesh("No. " + v.get("number", "1"), (XC, s * (TW + 0.012), 1.35), 0.3, rot, letter, depth=0.01, font=serif()))
    xr = X0 - 0.008  # rear-sheet gold panel
    for z in (1.24, 1.82):
        P.append(box1((0.016, 0.98, 0.022), (xr, -0.26, z), trim, 0.0))
    for y in (-0.75, 0.23):
        P.append(box1((0.016, 0.022, 0.58), (xr, y, 1.53), trim, 0.0))
    for y in (-0.75, 0.23):
        for z in (1.24, 1.82):
            P.append(lib.sphere(0.03, (xr, y, z), trim, 10, 6, scale=(0.5, 1, 1)))
    P.append(text_mesh(v.get("number", "1"), (X0 - 0.012, -0.26, 1.53), 0.62, (math.pi / 2, 0, -math.pi / 2), letter, depth=0.01, font=serif()))
    for x, s in ((X0, -1), (X1, 1)):  # end-face rivets
        for z in (1.15, 1.91) if s < 0 else (1.15,):
            P.append(rivets((x + s * 0.004, -TW + 0.12, z), (x + s * 0.004, TW - 0.12, z), 16, 0.017, body, normal=(s, 0, 0)))

    # ---- flared coping round the top + gold rim; the top is a recessed deck ----
    def loop(dx, z):
        return [(X0 - dx, -TW - dx, z), (X1 + dx, -TW - dx, z), (X1 + dx, TW + dx, z), (X0 - dx, TW + dx, z)]

    V = loop(0.006, 1.965) + loop(0.085, 2.16) + loop(0.055, 2.16) + loop(-0.025, 1.965)
    F = []
    for a, b2 in ((0, 4), (4, 8), (8, 12), (12, 0)):
        for i in range(4):
            j = (i + 1) % 4
            F.append((a + i, a + j, b2 + j, b2 + i))
    P.append(lib.mesh_from(V, F, body, "coping", bevel=0.012, smooth=True))
    top = loop(0.075, 2.165)
    for p, q in zip(top, top[1:] + top[:1]):
        P.append(lib.rod(p, q, 0.022, trim, seg=10))
    for p in top:
        P.append(lib.sphere(0.03, p, trim, 12, 6))
    # ---- coal well (front) behind a bulkhead; heap of faceted lumps ----
    P.append(box1((0.05, 2 * TW - 0.02, 0.13), (0.02, 0, 2.085), body, 0.012))
    import random

    rnd = random.Random(11)

    def heap(x, y):
        u = ((x - 0.8) / 0.78) ** 2 + (y / 0.9) ** 2
        return 2.04 + 0.42 * max(0.0, 1 - u) ** 0.55 + 0.015 * math.sin(9 * x) * math.cos(7 * y)

    b = lib.Bm()
    b.grid(heap, 0.05, X1 - 0.02, -TW + 0.02, TW - 0.02, 16, 14, coalbed)
    for i in range(470):
        x, y = rnd.uniform(0.07, X1 - 0.06), rnd.uniform(-TW + 0.06, TW - 0.06)
        rr = rnd.uniform(0.032, 0.07)
        b.ico(
            (x, y, heap(x, y) + rr * 0.25),
            rr,
            coalm if i % 3 else coalm2,
            sub=0,
            scale=(1, rnd.uniform(0.75, 1.1), rnd.uniform(0.6, 0.9)),
            rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), rnd.uniform(0, 3)),
            smooth=False,
        )
    P.append(b.obj("coal"))
    # coal gate in the front sheet, gold framed; two tank valves; hoses to the engine
    P.append(box1((0.03, 0.6, 0.34), (X1 + 0.006, 0, 1.78), M_dark(), 0.0))
    P.append(box1((0.16, 0.7, 0.03), (X1 + 0.07, 0, 1.6), steel, 0.008))  # shovel plate
    for k in range(3):
        P.append(box1((0.03, 0.03, 0.05), (X1 + 0.12, -0.3 + 0.3 * k, 1.57), iron, 0.0))
    b = lib.Bm()
    for i in range(16):
        x, y = rnd.uniform(X1 + 0.0, X1 + 0.12), rnd.uniform(-0.26, 0.26)
        rr = rnd.uniform(0.04, 0.07)
        b.ico(
            (x, y, 1.62 + rr * 0.5 + max(0, 0.12 - (x - X1)) * 0.6),
            rr,
            coalm,
            sub=0,
            rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), rnd.uniform(0, 3)),
            smooth=False,
        )
    P.append(b.obj("coalspill"))
    for z in (1.6, 1.96):
        P.append(box1((0.03, 0.66, 0.035), (X1 + 0.012, 0, z), trim, 0.006))
    for y in (-0.315, 0.315):
        P.append(box1((0.03, 0.035, 0.38), (X1 + 0.012, y, 1.78), trim, 0.006))
    for s in (-1, 1):
        P.append(lib.cyl(0.05, 0.1, (X1 + 0.05, s * 0.56, 1.3), trim, rot=RX, seg=14, bevel=0.008))
        P.append(lib.torus(0.07, 0.012, (X1 + 0.11, s * 0.56, 1.3), trim, rot=RX, seg=16, mseg=5))
        P.append(lib.pipe([(X1 + 0.1, s * 0.56, 1.24), (X1 + 0.2, s * 0.6, 1.08), (1.78, s * 0.5, 0.98), (1.9, s * 0.42, 0.94)], 0.035, hose))
        P.append(lib.rod((X1 + 0.03, s * 0.98, 1.22), (X1 + 0.03, s * 0.98, 1.88), 0.016, trim))  # grab irons
        for z in (1.25, 1.85):
            P.append(lib.rod((X1 - 0.04, s * 0.98, z), (X1 + 0.04, s * 0.98, z), 0.012, trim))
    # brake staff + wheel at the front corner
    bx, by = 1.66, -0.74
    P.append(lib.rod((bx, by, 1.05), (bx, by, 2.22), 0.022, iron, seg=10))
    P.append(lib.torus(0.14, 0.02, (bx, by, 2.22), iron, seg=28, mseg=6))
    for i in range(5):
        a = 2 * math.pi * i / 5
        P.append(lib.rod((bx, by, 2.22), (bx + math.cos(a) * 0.14, by + math.sin(a) * 0.14, 2.22), 0.011, iron))
    P.append(lib.sphere(0.035, (bx, by, 2.24), trim, 12, 6))
    P.append(lib.cyl(0.06, 0.05, (bx, by, 1.12), iron, seg=14, bevel=0.008))  # ratchet
    P.append(box1((0.14, 0.05, 0.05), (bx - 0.07, by, 1.9), iron, 0.01))  # staff bracket
    # ---- rear deck: water filler hatch, tool boxes, back-up lamp ----
    hx = -0.72
    P.append(lib.cyl(0.27, 0.1, (hx, 0, 2.07), body, seg=32, bevel=0.015))
    P.append(lib.rivet_ring((hx, 0, 2.07), "z", 0.272, 14, 0.016, body))
    P.append(lib.cyl(0.21, 0.012, (hx, 0, 2.117), M("#0d1a22", 0.1, 0.1), seg=28, bevel=0))  # the water under the lid
    P.append(lib.cyl(0.028, 0.22, (hx - 0.31, 0, 2.14), trim, rot=RY, seg=12, bevel=0.004))
    with lib.part("lid", pivot=(hx - 0.31, 0, 2.14), axis=(0, -1, 0), lo=0, hi=110):  # filler lid lifts on its hinge
        P.append(lib.lathe([(0.3, 0), (0.3, 0.025), (0.27, 0.05), (0.17, 0.08), (0, 0.09)], (hx, 0, 2.12), trim, seg=32))
        P.append(lib.torus(0.05, 0.012, (hx + 0.24, 0, 2.18), trim, rot=RY, seg=14, mseg=5))
        if v.get("snow"):  # the snow cap rides the lid
            P.append(lib.sphere(0.3, (hx, 0, 2.2), M("#eef3f8", 0.72), 16, 8, scale=(1, 1, 0.25)))
    for s in (-1, 1):
        tx_, ty = -1.36, s * 0.58
        P.append(lib.box((0.42, 0.5, 0.25), (tx_, ty, 2.14), body, 0.03))
        P.append(box1((0.36, 0.44, 0.01), (tx_, ty, 2.262), M("#101113", 0.9), 0.0))  # the dark inside under the lid
        P.append(box1((0.44, 0.52, 0.02), (tx_, ty, 2.04), trim, 0.004))
        for hy in (-0.14, 0.14):
            P.append(box1((0.06, 0.05, 0.08), (tx_ - 0.22, ty + hy, 2.25), trim, 0.008))  # hinges
        with lib.part(f"lid_{'l' if s > 0 else 'r'}", pivot=(tx_ - 0.23, ty, 2.285), axis=(0, -1, 0), lo=0, hi=105, group="lid"):
            P.append(box1((0.46, 0.54, 0.05), (tx_, ty, 2.285), frame, 0.018))
            P.append(box1((0.04, 0.06, 0.1), (tx_ + 0.225, ty, 2.24), trim, 0.008))  # hasp
            if v.get("snow"):  # the snow cap rides the lid
                P.append(lib.sphere(0.3, (tx_, ty, 2.31), M("#eef3f8", 0.72), 16, 8, scale=(0.82, 0.98, 0.22)))
    lx = X0 + 0.16
    P.append(box1((0.2, 0.2, 0.22), (lx, 0, 2.15), iron, 0.03))
    P.append(box1((0.24, 0.24, 0.03), (lx, 0, 2.275), trim, 0.008))
    P.append(lib.cyl(0.035, 0.08, (lx, 0, 2.33), iron, seg=10, bevel=0.004))
    P.append(lib.torus(0.07, 0.016, (lx - 0.105, 0, 2.15), trim, rot=RX, seg=20, mseg=5))
    P.append(lib.cyl(0.068, 0.02, (lx - 0.1, 0, 2.15), lamp, rot=RX, seg=20, bevel=0))
    for s in (-1, 1):
        P.append(box1((0.02, 0.06, 0.1), (lx, s * 0.105, 2.15), glass, 0.0))
    # ---- ladder on the rear sheet ----
    ly = 0.52
    for y in (ly - 0.15, ly + 0.15):
        P.append(lib.rod((X0 - 0.11, y, 1.06), (X0 - 0.11, y, 2.3), 0.016, iron))
        for z in (1.2, 1.9):
            P.append(lib.rod((X0 - 0.11, y, z), (X0 + 0.01, y, z), 0.012, iron))
        P.append(lib.rod((X0 - 0.11, y, 2.3), (X0 + 0.05, y, 2.3), 0.016, iron))
    for i in range(7):
        z = 1.14 + i * 0.16
        P.append(lib.rod((X0 - 0.11, ly - 0.15, z), (X0 - 0.11, ly + 0.15, z), 0.013, iron))
    # ---- trucks ----
    for tx in (-1.05, 1.05):  # each truck swivels on its centre plate (turn part 'bogie_<b|f>', positive = nose left)
        with lib.part(f"bogie_{'f' if tx > 0 else 'b'}", kind="turn", pivot=(tx, 0, 0.59), axis=(0, 0, 1), lo=-12, hi=12, group="bogie"):
            P += archbar_truck(tx, mt)
    if v.get("snow"):
        sn, ice = M("#eef3f8", 0.72), M("#cfe4f2", 0.15)
        # soft blanket over the coal (dark lumps peek through), deck blanket inside the coping, rounded rim rolls
        P.append(snow_cap(lambda x, y: heap(x, y) + 0.045 * max(0.0, 1 - (abs(y) / TW) ** 8), 0.05, X1 - 0.02, -TW + 0.02, TW - 0.02, 18, 14, sn))
        P.append(lib.box((0.02 - X0 - 0.03, 2 * TW - 0.04, 0.12), ((X0 + 0.02) / 2, 0, 2.06), sn, 0.05))
        # coping: one soft, uneven roll riding the rim all round, overhanging the outside in a drooping lip
        ro, lip = snow_roll(rrect_path(X0 - 0.075, X1 + 0.075, -TW - 0.075, TW + 0.075, 2.17, 0.1, 0.05), sn, rnd, w=0.095, h=0.11, out=-0.01)
        P.append(ro)
        b = lib.Bm()
        for s in (-1, 1):  # end beams, steps
            snow_rod(b, (s * 1.76, -0.98, 1.075), (s * 1.76, 0.98, 1.075), 0.05, sn)
            for t in (-1, 1):
                b.uvs((s * 1.76, t * 0.98, 1.075), 0.05, sn, seg=10, rings=5)
                b.cube((s * 1.8, t * 0.92, 0.47), (0.22, 0.12, 0.03), sn)
                b.uvs((s * 1.8, t * 0.92, 0.47), 0.06, sn, seg=10, rings=5, scale=(1.8, 1.0, 0.4))
            for tx in (-1.05, 1.05):  # truck tops
                snow_rod(b, (tx - 0.53, s * 0.955, 0.5), (tx + 0.53, s * 0.955, 0.5), 0.032, sn, seg=10)
                for ex in (tx - 0.53, tx + 0.53):
                    b.uvs((ex, s * 0.955, 0.5), 0.032, sn, seg=8, rings=4)
        b.uvs((lx, 0, 2.29), 0.14, sn, seg=12, rings=6, scale=(1, 1, 0.35))  # lamp cap
        b.uvs((1.64, 0, 1.05), 0.12, sn, seg=14, rings=6, scale=(0.95, 7.2, 0.3))  # drift on the front deck
        P.append(b.obj("snowrolls"))
        # icicles: from the coping lip (uneven, with gaps), under the end beams and the frame sills
        pts = [q for i, q in enumerate(lip) if i % 2 == 0]
        P.append(icicles(pts, ice, rnd, 0.05, 0.2, 0.018, keep=0.55))
        pts = []
        for s in (-1, 1):
            pts += [(s * 1.83, y, 0.76) for y in [-0.9 + i * 0.15 for i in range(13)]]
            pts += [(x, s * 0.965, 0.83) for x in [-1.6 + i * 0.2 for i in range(17)]]
        P.append(icicles(pts, ice, rnd, 0.04, 0.17, 0.016))
    return lib.join(P, "tender")


def coach(c):
    """reel-quality 1870s wooden passenger coach: planked wainscot under a moulded belt rail, framed sash windows with sills
    and headers between pilasters, gold-lined letter board, clerestory roof with deck lights + bonnet ends, roof vents and
    stove jack, end platforms (planked, railed, chained, with steps), end doors and marker lamps, truss rods + queen posts,
    passenger trucks with elliptic + coil springs, link-and-pin couplers. X = length, symmetric."""
    M = lib.mat
    body, bdark = M(c["body"], 0.38, 0.05), M(darken(c["body"], 0.62), 0.42, 0.05)
    roof, trim = M(c["roof"], 0.72), M(**GOLD)
    sash = M(c.get("sash", "#e2c28c"), 0.4)
    wood = M("#8a6744", 0.84)
    iron, steel = M("#17181b", 0.45, 0.45), M("#3b3f45", 0.38, 0.85)
    glass = M("#4f6a80", 0.06, 0.8)
    glass_lo, glass_hi = M("#2b3d4e", 0.06, 0.8), M("#6d8ca6", 0.05, 0.8)  # day glass: dark lower sash, sky-lit upper sash
    groove = M(darken(c["body"], 0.3), 0.9)
    board = M(darken(c["body"], 0.38), 0.5, 0.05)
    LIT = c.get("lit")
    lit = M("#ffe0a0", 0.35, emit="#ffc867", strength=1.25) if LIT else glass  # warm interior: mid band
    litlo, lithi = M("#e8a85c", 0.5, emit="#e88a3c", strength=0.75), M("#f4cf90", 0.4, emit="#f0b060", strength=0.95)
    deckm = M("#cf9d5a", 0.45, emit="#d39048", strength=0.55) if LIT else glass_hi  # clerestory: dimmer than the windows
    seat = M("#3a2016", 0.8)

    def endpane(b, x, y, z, w, h, s):
        """window on a car end (normal along X, s = outward sign): two-tone glass by day; by night three warm bands with
        the aisle seat backs in silhouette across the lower third"""
        z0 = z - h / 2
        if not LIT:
            for f0, f1, mm in ((0.0, 0.62, glass_lo), (0.62, 1.0, glass_hi)):
                b.cube((x, y, z0 + h * (f0 + f1) / 2), (0.012, w, h * (f1 - f0)), mm)
            return
        for f0, f1, mm in ((0.0, 0.45, litlo), (0.45, 0.85, lit), (0.85, 1.0, lithi)):
            b.cube((x, y, z0 + h * (f0 + f1) / 2), (0.012, w, h * (f1 - f0)), mm)
        b.cube((x + s * 0.007, y, z0 + h * 0.13), (0.006, w, h * 0.26), seat)
        b.cube((x + s * 0.008, y, z0 + h * 0.27), (0.006, w, 0.018), seat)

    lampm = M("#fff1c4", 0.2, emit="#ffc46b", strength=3.0 if LIT else 2.5)
    mt = dict(paint=M(c.get("wheel", "#2a2c31"), 0.42, 0.3), tyre=M("#141517", 0.42, 0.35), hub=trim, iron=iron, steel=steel, wood=bdark)
    P = []
    BX, BW, Z0, Z1 = 2.8, 1.0, 1.02, 2.86  # body half-length, half-width, bottom, top
    # ---- underframe, truss rods + queen posts, underbody box ----
    P.append(box1((2 * BX + 0.1, 1.9, 0.16), (0, 0, 0.94), iron, 0.02))
    for s in (-1, 1):
        y = s * 0.72
        pts = [(-1.6, 0.86), (-0.85, 0.5), (0.85, 0.5), (1.6, 0.86)]
        for (xa, za), (xb, zb) in zip(pts, pts[1:]):
            P.append(lib.rod((xa, y, za), (xb, y, zb), 0.02, iron))
        for x in (-0.85, 0.85):
            P.append(lib.rod((x, y, 0.86), (x, y, 0.49), 0.03, iron, square=True))
        P.append(lib.lathe([(0.0, -0.13), (0.03, -0.12), (0.045, -0.08), (0.045, 0.08), (0.03, 0.12), (0.0, 0.13)], (0, y, 0.5), iron, seg=12, rot=RX))
    P.append(box1((0.9, 0.7, 0.26), (0, 0, 0.72), iron, 0.03))
    P.append(box1((0.94, 0.74, 0.03), (0, 0, 0.86), bdark, 0.006))
    # ---- car body: box, planked wainscot, mouldings, gold pinstripes ----
    # hollow body: side walls, end walls with the door openings, floor and ceiling slabs (outside = the old box)
    T, DW, DZ = 0.06, 0.33, 2.58  # wall thickness, half door width, door head
    for s in (-1, 1):
        P.append(lib.box((2 * BX, T, Z1 - Z0), (0, s * (BW - T / 2), (Z0 + Z1) / 2), body, 0.02))
        for t in (-1, 1):  # end wall beside the door
            P.append(lib.box((T, BW - T - DW, Z1 - Z0), (s * (BX - T / 2), t * (DW + (BW - T - DW) / 2), (Z0 + Z1) / 2), body, 0.01))
        P.append(lib.box((T, 2 * DW, Z1 - DZ), (s * (BX - T / 2), 0, (DZ + Z1) / 2), body, 0.01))  # lintel
    P.append(lib.box((2 * BX - 0.02, 2 * BW - 0.02, 0.05), (0, 0, Z0 + 0.025), body, 0.0))  # floor
    P.append(lib.box((2 * BX - 0.02, 2 * BW - 0.02, 0.05), (0, 0, Z1 - 0.025), body, 0.0))  # ceiling slab
    # saloon: varnished lining, cream ceiling, plank floor + red runner, walkover benches in red plush between the
    # windows, inner window panes, two oil lamps (lit only in 'lit' variants), a stove in a corner
    lining, ceil = M("#6e4126", 0.5, 0.05), M("#e6d9bb", 0.75)
    plank, runner = M("#5e4029", 0.85), M("#7d1f1c", 0.92)
    plush, bwood = M("#6a2219", 0.95), M("#4a2c18", 0.6)
    IY, IF, IC = BW - T - 0.004, Z0 + 0.05, Z1 - 0.05  # inner wall face, floor top, ceiling underside
    NW_IN, PITCH_IN = 9, 0.6  # the side windows (built below)
    b = lib.Bm()
    for s in (-1, 1):
        b.cube((0, s * IY, (IF + IC) / 2), (2 * BX - 2 * T - 0.02, 0.006, IC - IF - 0.01), lining)
        b.cube((0, s * (IY - 0.01), 1.87), (2 * BX - 2 * T - 0.02, 0.02, 0.05), bwood)  # inside belt moulding
        for i in range(NW_IN):
            x = (i - (NW_IN - 1) / 2) * PITCH_IN
            b.cube((x, s * (IY - 0.005), 2.21), (0.34, 0.004, 0.5), lit if LIT else glass_hi)  # inner pane
    b.cube((0, 0, IC - 0.004), (2 * BX - 2 * T - 0.02, 2 * IY - 0.01, 0.008), ceil)
    b.cube((0, 0, IF + 0.004), (2 * BX - 2 * T - 0.02, 2 * IY - 0.01, 0.008), plank)
    b.cube((0, 0, IF + 0.01), (2 * BX - 2 * T - 0.1, 0.5, 0.006), runner)
    for i in range(NW_IN - 1):  # walkover benches between the windows, both sides of the aisle
        x = (i - (NW_IN - 2) / 2) * PITCH_IN
        if abs(x) > BX - 0.85:  # keep the end vestibules clear for the doors' swing
            continue
        for s in (-1, 1):
            yc = s * (IY - 0.42)
            b.cube((x, yc, IF + 0.42), (0.42, 0.78, 0.09), plush)  # seat cushion
            b.cube((x - 0.17, yc, IF + 0.7), (0.07, 0.78, 0.42), plush)  # back
            b.cube((x, yc, IF + 0.35), (0.4, 0.74, 0.05), bwood)  # seat frame
            for dy in (-0.36, 0.36):
                b.cube((x, yc + dy, IF + 0.18), (0.05, 0.04, 0.34), bwood)  # end standard
                b.cube((x - 0.02, yc + dy, IF + 0.62), (0.3, 0.035, 0.03), bwood)  # arm rest
    P.append(b.obj("saloon"))
    for lx in (-1.2, 1.2):  # oil lamps hanging from the ceiling
        P.append(lib.rod((lx, 0, IC), (lx, 0, IC - 0.22), 0.01, trim))
        P.append(lib.lathe([(0.0, 0.0), (0.07, 0.02), (0.09, 0.08), (0.06, 0.16), (0.0, 0.18)], (lx, 0, IC - 0.42), lampm if LIT else glass_hi, seg=16))
        P.append(lib.torus(0.09, 0.012, (lx, 0, IC - 0.34), trim, seg=16, mseg=4))
    P.append(lib.cyl(0.16, 0.6, (BX - 0.45, -(IY - 0.25), IF + 0.3), iron, seg=18, bevel=0.02))  # stove
    P.append(lib.cyl(0.05, IC - IF - 0.6, (BX - 0.45, -(IY - 0.25), (IF + 0.6 + IC) / 2), iron, seg=12, bevel=0))  # flue
    b = lib.Bm()
    for s in (-1, 1):  # board joints: matte dark shadow lines
        y = s * (BW + 0.002)
        x = -BX + 0.14
        while x < BX - 0.1:
            b.cube((x, y, 1.49), (0.018, 0.004, 0.66), groove)
            x += 0.11
    P.append(b.obj("planks"))
    for z, h, k in ((1.07, 0.07, 0.06), (1.87, 0.07, 0.07), (2.6, 0.045, 0.05), (2.84, 0.06, 0.12)):  # sill, belt, top rail, cornice
        d = k / 2 + 0.03  # depth: k/2 proud of the wall + 0.03 into it
        for s in (-1, 1):
            P.append(box1((2 * BX + k, d, h), (0, s * (BW + k / 2 - d / 2), z), bdark, 0.012))
            if z > DZ:  # over the door head: right across the end
                P.append(box1((d, 2 * BW + k, h), (s * (BX + k / 2 - d / 2), 0, z), bdark, 0.012))
            else:  # stops at the door posts
                for t in (-1, 1):
                    w = BW + k / 2 - DW - 0.02
                    P.append(box1((d, w, h), (s * (BX + k / 2 - d / 2), t * (DW + 0.02 + w / 2), z), bdark, 0.012))
    for z in (1.815, 1.135):
        for s in (-1, 1):
            P.append(box1((2 * BX - 0.08, 0.04, 0.016), (0, s * (BW - 0.01), z), trim, 0.0))
    # ---- side windows: sash frames, meeting rail, sill + brackets, header; pilasters between ----
    NW, PITCH = 9, 0.6
    # ---- side windows: the lower sash of each (day variants) is a slide part 'window_<l|r><n>' (group window) that
    #      lifts 0.17 m in front of the upper sash; lit variants keep fixed glowing panes ----
    b = lib.Bm()
    for s in (-1, 1):
        yf = s * BW
        for i in range(NW):
            x = (i - (NW - 1) / 2) * PITCH
            if LIT:  # interior glow in three bands (ceiling, lamp-lit middle, dim lower) + seat backs in silhouette
                for z0w, z1w, mm in ((1.96, 2.2, litlo), (2.2, 2.42, lit), (2.42, 2.48, lithi)):
                    b.cube((x, yf + s * 0.004, (z0w + z1w) / 2), (0.36, 0.012, z1w - z0w), mm)
                b.cube((x, yf + s * 0.011, 2.015), (0.36, 0.006, 0.11), seat)  # bench backs
                b.cube((x, yf + s * 0.012, 2.075), (0.36, 0.006, 0.018), seat)
                if (i + (s > 0)) % 3 == 1:  # a passenger
                    px = x + (0.07 if i % 2 else -0.07)
                    b.sector((px, yf + s * 0.012, 2.07), 0.004, 0.085, 0.0, math.pi, 0.006, seat, seg=10)
                    b.sector((px, yf + s * 0.012, 2.21), 0.004, 0.048, 0.0, 2 * math.pi, 0.006, seat, seg=14)
            else:
                with lib.part(f"window_{'l' if s > 0 else 'r'}{i + 1}", kind="slide", axis=(0, 0, 1), lo=0, hi=0.17, group="window"):
                    b.cube((x, yf + s * 0.03, 2.13), (0.34, 0.012, 0.35), glass_lo)  # proud of the fixed sash bars
                    for z in (1.955, 2.3):
                        b.cube((x, yf + s * 0.038, z), (0.34, 0.014, 0.035 if z != 2.3 else 0.028), sash)
                b.cube((x, yf + s * 0.004, 2.395), (0.36, 0.012, 0.18), glass_hi)
            for dx in (-0.195, 0.195):
                b.cube((x + dx, yf + s * 0.012, 2.22), (0.04, 0.022, 0.56), sash)
            for z in (1.955, 2.485, 2.3) if LIT else (2.485,):
                b.cube((x, yf + s * 0.012, z), (0.38, 0.022, 0.035 if z != 2.3 else 0.028), sash)
            b.cube((x, yf + s * 0.016, 2.39), (0.012, 0.014, 0.17), sash)  # upper muntin
            for dx in (-0.15, 0.15):
                b.cube((x + dx, yf + s * 0.03, 1.895), (0.03, 0.04, 0.05), bdark)  # sill brackets
            if i < NW - 1:
                b.cube((x + PITCH / 2, yf + s * 0.012, 2.22), (0.075, 0.025, 0.6), bdark)  # pilaster
                b.cube((x + PITCH / 2, yf + s * 0.026, 2.22), (0.02, 0.006, 0.44), trim)  # gold line on it
        for i in range(NW):
            x = (i - (NW - 1) / 2) * PITCH
            P.append(box1((0.48, 0.07, 0.04), (x, yf + s * 0.03, 1.93), sash, 0.01))  # sill
            P.append(box1((0.48, 0.05, 0.07), (x, yf + s * 0.022, 2.535), bdark, 0.012))  # header
            P.append(box1((0.12, 0.03, 0.035), (x, yf + s * 0.05, 2.57), trim, 0.006))  # keystone
        # letter board: dark proud board, gold border, road name in gold serif capitals
        b.cube((0, s * (BW + 0.006), 2.715), (2 * BX - 0.4, 0.012, 0.172), board)
        for z in (2.636, 2.794):
            b.cube((0, s * (BW + 0.013), z), (2 * BX - 0.44, 0.006, 0.014), trim)
        for x in (-BX + 0.22, BX - 0.22):
            b.cube((x, s * (BW + 0.013), 2.715), (0.014, 0.006, 0.172), trim)
        P.append(
            text_mesh(
                c.get("road", "SAND CREEK"),
                (0, s * (BW + 0.018), 2.712),
                0.3,
                (math.pi / 2, 0, 0 if s < 0 else math.pi),
                trim,
                depth=0.006,
                font=serif(),
                fit=2 * BX - 1.4,
                res=2,
            )
        )
    for s in (-1, 1):  # corner posts
        for x in (-BX + 0.07, BX - 0.07):
            b.cube((x, s * (BW + 0.012), 1.95), (0.09, 0.026, 1.78), bdark)
            b.cube((x, s * (BW + 0.026), 2.22), (0.02, 0.006, 0.44), trim)
    P.append(b.obj("windows"))
    # ---- body ends: door with window + knob, end windows, marker lamps, grab irons ----
    b = lib.Bm()
    for s in (-1, 1):
        xf = s * BX
        b.cube((xf + s * 0.01, 0, 1.055), (0.02, 0.66, 0.07), iron)  # threshold plate
        with lib.part(f"door_{'f' if s > 0 else 'b'}", pivot=(xf, -0.32, 1.835), axis=(0, 0, s), lo=0, hi=95, group="door"):
            b.cube((xf + s * 0.01, 0, 1.835), (0.02, 0.64, 1.46), bdark)  # door (1.105..2.565: clears floor and head)
            endpane(b, xf + s * 0.022, 0, 2.2, 0.36, 0.48, s)
            for dz in (-0.255, 0.255):
                b.cube((xf + s * 0.03, 0, 2.2 + dz), (0.02, 0.42, 0.035), sash)
            for dy in (-0.195, 0.195):
                b.cube((xf + s * 0.03, dy, 2.2), (0.02, 0.035, 0.54), sash)
            b.cube((xf + s * 0.032, 0, 2.25), (0.02, 0.38, 0.028), sash)  # meeting rail
            b.cube((xf + s * 0.034, 0, 2.355), (0.016, 0.016, 0.2), sash)  # upper muntin
            for dz in (1.3, 1.65):
                b.cube((xf + s * 0.026, 0, dz), (0.012, 0.44, 0.26), body)  # door panels
            P.append(lib.sphere(0.03, (xf + s * 0.05, 0.24, 1.72), trim, 12, 6))  # knob
            P.append(lib.sphere(0.03, (xf - s * 0.01, 0.24, 1.72), trim, 12, 6))  # inside knob
        for t in (-1, 1):
            yc = t * 0.66
            endpane(b, xf + s * 0.006, yc, 2.2, 0.26, 0.46, s)
            for dz in (-0.245, 0.245):
                b.cube((xf + s * 0.016, yc, 2.2 + dz), (0.02, 0.32, 0.035), sash)
            for dy in (-0.145, 0.145):
                b.cube((xf + s * 0.016, yc + dy, 2.2), (0.02, 0.035, 0.52), sash)
            b.cube((xf + s * 0.018, yc, 2.25), (0.02, 0.28, 0.028), sash)  # meeting rail
        for t in (-1, 1):
            P.append(box1((0.32, 0.06, 0.035), (xf + s * 0.002, t * 0.66, 1.94), sash, 0.008))
            P.append(lib.rod((xf + s * 0.06, t * (BW + 0.03), 1.15), (xf + s * 0.06, t * (BW + 0.03), 2.35), 0.017, trim))
            for z in (1.15, 2.35):
                P.append(lib.rod((xf - s * 0.02, t * (BW + 0.03), z), (xf + s * 0.06, t * (BW + 0.03), z), 0.013, trim))
            # marker lamp on a bracket at the corner
            lx, ly = xf + s * 0.12, t * 0.86
            P.append(box1((0.12, 0.04, 0.04), (xf + s * 0.05, ly, 2.5), iron, 0.006))
            P.append(box1((0.14, 0.14, 0.18), (lx, ly, 2.6), iron, 0.02))
            P.append(lib.cyl(0.045, 0.02, (lx + s * 0.07, ly, 2.6), lampm, rot=RX, seg=16, bevel=0))
            P.append(lib.torus(0.047, 0.01, (lx + s * 0.075, ly, 2.6), trim, rot=RX, seg=16, mseg=4))
            P.append(lib.lathe([(0.08, 0), (0.08, 0.015), (0.04, 0.05), (0.02, 0.08), (0, 0.085)], (lx, ly, 2.69), iron, seg=14))
    P.append(b.obj("ends"))
    # ---- end platforms: planked deck, end sill, railings with gold finials, chain, steps, couplers ----
    PX0, PX1 = BX + 0.02, 3.4
    for s in (-1, 1):
        n = 6
        for i in range(n):
            x = s * (PX0 + (PX1 - PX0) * (i + 0.5) / n)
            P.append(box1(((PX1 - PX0) / n - 0.01, 2.0, 0.04), (x, 0, 1.02), wood, 0.006))
        P.append(box1((0.12, 2.04, 0.26), (s * (PX1 + 0.02), 0, 0.89), bdark, 0.025))  # end sill
        P.append(box1((0.13, 2.05, 0.02), (s * (PX1 + 0.02), 0, 0.96), trim, 0.0))
        for t in (-1, 1):
            P.append(box1((PX1 - PX0, 0.1, 0.16), (s * (PX0 + PX1) / 2, t * 0.95, 0.93), iron, 0.015))
        with lib.part(f"coupler_{'f' if s > 0 else 'b'}", kind="turn", pivot=(s * (PX1 + 0.06), 0, 0.86), axis=(0, 0, 1), lo=-20, hi=20, group="coupler"):
            P += coupler(s * (PX1 + 0.06), s, 0.86, iron, steel)
        rx = s * (PX1 - 0.04)
        for t in (-1, 1):
            for y in (t * 0.97, t * 0.42):
                P.append(lib.rod((rx, y, 1.04), (rx, y, 2.0), 0.024, iron, seg=10))
                P.append(lib.lathe([(0.03, 0), (0.04, 0.02), (0.035, 0.05), (0.015, 0.07), (0, 0.075)], (rx, y, 2.0), trim, seg=12))
            for z in (1.22, 1.6, 1.96):
                P.append(lib.rod((rx, t * 0.42, z), (rx, t * 0.97, z), 0.018 if z > 1.9 else 0.013, iron, seg=10))
            for k in range(4):
                y = t * (0.53 + k * 0.11)
                P.append(lib.rod((rx, y, 1.22), (rx, y, 1.96), 0.011, iron, seg=8))
            P.append(lib.torus(0.06, 0.011, (rx, t * 0.695, 1.41), trim, rot=RX, seg=16, mseg=4))  # gold ring ornament
            # steps at the platform side
            for z in (0.74, 0.46):
                P.append(box1((0.42, 0.26, 0.035), (s * (PX0 + PX1) / 2, t * 0.86, z), wood, 0.006))
            for x in (PX0 + 0.04, PX1 - 0.04):
                P.append(box1((0.03, 0.26, 0.6), (s * x, t * 0.86, 0.74), iron, 0.006))
            # roof brackets from the body corner to the overhang
            P.append(
                lib.pipe([(s * (BX + 0.02), t * 0.98, 2.55), (s * (BX + 0.2), t * 0.99, 2.74), (s * (BX + 0.5), t * 1.0, 2.84)], 0.018, iron, seg=8, res=4)
            )
        P.append(lib.pipe([(rx, -0.42, 1.78), (rx, -0.2, 1.68), (rx, 0, 1.65), (rx, 0.2, 1.68), (rx, 0.42, 1.78)], 0.014, iron, seg=8, res=4))
    # ---- roof: lower deck + clerestory + upper deck as one extruded profile, bonnet (duckbill) ends ----
    half = [
        (1.16, 2.83),
        (1.18, 2.9),
        (1.06, 2.97),
        (0.88, 3.05),
        (0.66, 3.1),
        (0.6, 3.105),
        (0.6, 3.28),
        (0.7, 3.285),
        (0.7, 3.325),
        (0.52, 3.38),
        (0.27, 3.415),
    ]
    prof = half + [(0.0, 3.425)] + [(-y, z) for y, z in reversed(half)]
    RXE, RXC = 3.48, 2.95

    def zfn(x, y, z):
        if z <= 3.106:
            return z
        t = max(0.14, min(1.0, (RXE - abs(x)) / (RXE - RXC)))
        return 3.105 + (z - 3.105) * t

    xs = [-RXE, -RXC, RXC, RXE]
    V, F = [], []
    n = len(prof)
    for x in xs:
        V += [(x, y, zfn(x, y, z)) for y, z in prof]
    for k in range(len(xs) - 1):
        a0, a1 = k * n, (k + 1) * n
        for i in range(n):
            j = (i + 1) % n
            F.append((a0 + i, a0 + j, a1 + j, a1 + i))
    F.append(tuple(range(n)))
    F.append(tuple(range((len(xs) - 1) * n, len(xs) * n))[::-1])
    P.append(lib.mesh_from(V, F, roof, "roof", bevel=0.012, smooth=True))
    # deck lights along the clerestory, sash strips, roof vents, stove jack, rain strips
    b = lib.Bm()
    for s in (-1, 1):
        for i in range(13):
            x = -2.64 + i * 0.44
            b.cube((x, s * 0.602, 3.192), (0.26, 0.012, 0.1), deckm)
            b.cube((x + 0.22, s * 0.608, 3.192), (0.04, 0.014, 0.13), sash)
        b.cube((0, s * 0.608, 3.125), (5.86, 0.014, 0.026), sash)
        b.cube((0, s * 0.608, 3.26), (5.86, 0.014, 0.026), sash)
    P.append(b.obj("decklights"))
    for x in (-2.2, -1.1, 0.0, 1.1):
        P.append(lib.lathe([(0.035, 0), (0.035, 0.04), (0.075, 0.05), (0.08, 0.07), (0.055, 0.09), (0, 0.095)], (x, 0, 3.415), iron, seg=16))
    P.append(lib.lathe([(0.06, 0), (0.06, 0.09), (0.1, 0.1), (0.11, 0.13), (0.06, 0.16), (0, 0.165)], (2.2, 0, 3.41), iron, seg=18))
    for s in (-1, 1):
        P.append(box1((2 * BX + 0.3, 0.03, 0.03), (0, s * 1.15, 2.89), bdark, 0.006))  # rain gutter
    # ---- trucks ----
    for tx in (-2.1, 2.1):  # each truck swivels on its centre plate (turn part 'bogie_<b|f>', positive = nose left)
        with lib.part(f"bogie_{'f' if tx > 0 else 'b'}", kind="turn", pivot=(tx, 0, 0.67), axis=(0, 0, 1), lo=-12, hi=12, group="bogie"):
            P += passenger_truck(tx, mt)
    return lib.join(P, "coach")


COACHES = {
    "coach_wood_red": dict(body="#8e2f22", roof="#3a2a22", road="SAND CREEK RAILROAD", tags=["day", "station", "track"], what="maroon wooden passenger coach"),
    "coach_wood_green": dict(body="#2e5e3c", roof="#2a2a26", road="HILLTOP LINE RAILWAY", tags=["day", "countryside"], what="green wooden passenger coach"),
    "coach_night_lit": dict(
        body="#6b2a24",
        roof="#2a221e",
        lit=True,
        sash="#3b2519",
        road="SNOW VALLEY RAILROAD",
        tags=["night", "dusk", "snow"],
        what="coach at night, warm lit windows",
    ),
}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    jobs = []
    for vid, v in LOCOS.items():
        jobs.append((vid, lambda v=v: loco(v), v, {"thing": "locomotive", "words": ["locomotive", "engine", "train", "steam engine", "rail engine"]}))
        tid = vid.replace("loco_440", "tender")
        jobs.append(
            (
                tid,
                lambda v=v: tender(v),
                dict(v, what="coal tender for the " + v["what"]),
                {"thing": "tender", "words": ["tender", "coal car", "coal wagon", "coal"]},
            )
        )
    for cid, c in COACHES.items():
        jobs.append((cid, lambda c=c: coach(c), c, {"thing": "coach", "words": ["coach", "carriage", "train car", "passenger car", "bogie", "dibba"]}))
    recs = []
    for vid, build, v, meta in jobs:
        if only and vid not in only:
            continue
        lib.reset()
        o = build()
        bpy.context.view_layer.update()
        vs = [o.matrix_world @ p.co for p in o.data.vertices]
        mx, mn = [max(p[i] for p in vs) for i in range(3)], [min(p[i] for p in vs) for i in range(3)]
        print("OK bbox", vid, [round(v, 3) for v in mn], [round(v, 3) for v in mx])
        if not vid.startswith("loco") and (
            abs(mx[0] + mn[0]) > 0.06 or abs(mx[1] + mn[1]) > 0.04
        ):  # rolling stock must be symmetric about its centre (floor_origin centres the bbox)
            print("Error asymmetric", vid, [round(v, 3) for v in mn], [round(v, 3) for v in mx])
        meta = dict(meta, what=v["what"], tags=v["tags"], hand=False)
        recs.append(lib.export(o, "rail", vid, meta))
        if prev:
            lib.preview(o, prev / f"{vid}.png", ground="#c9c2b4" if not v.get("snow") else "#eef2f7")
        print("OK", vid, recs[-1]["tris"], "tris", recs[-1]["kb"], "KB")
    if recs:
        lib.write_catalog("rail", recs, merge=bool(only))


main()
