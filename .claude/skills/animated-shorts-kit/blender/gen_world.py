"""WORLD: nature (trees/rocks/clouds/mountains), buildings (Dutch town, cabins, barracks, towers, hangar), street furniture.
blender -b -P blender/gen_world.py -- [--preview DIR] [--only ids] [--family nature|buildings|street]
Front of every building faces the kit camera side (Blender -Y = kit +Z).
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import lib  # noqa: E402

M = lib.mat
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
GLASS = dict(color="#22313f", rough=0.12, metal=0.2)
LIT = dict(color="#ffe2a0", rough=0.3, emit="#ffc860", strength=2.5)
TRUNK = "#6e4a2e"


# ---------------- nature ----------------
def pine(v):
    rnd = random.Random(v.get("seed", 1))
    h, green = v.get("h", 6.0), M(v.get("green", "#2f5a3a"), 0.8)
    snow = M("#f2f6fb", 0.65) if v.get("snow") else None
    P = [lib.cyl(0.16 * h / 6, h * 0.25, (0, 0, h * 0.125), M(TRUNK, 0.85), seg=10, bevel=0)]
    tiers = v.get("tiers", 5)
    for i in range(tiers):
        t = i / tiers
        r = (1.0 - t * 0.78) * h * 0.24
        z0 = h * (0.16 + t * 0.7)
        c = lib.cyl(r, h * 0.3, (0, 0, z0 + h * 0.15), green, seg=v.get("seg", 9), bevel=0, r2=0.02)
        c.rotation_euler = (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), rnd.uniform(0, 1))
        P.append(c)
        if snow:
            s = lib.cyl(r * 0.78, h * 0.13, (0, 0, z0 + h * 0.2), snow, seg=v.get("seg", 9), bevel=0, r2=r * 0.2)
            s.rotation_euler = c.rotation_euler
            P.append(s)
    return lib.join(P, "pine")


def blob_tree(v):
    rnd = random.Random(v.get("seed", 2))
    h, leaf = v.get("h", 5.0), M(v["leaf"], 0.85)
    bark = M(v.get("bark", TRUNK), 0.85)
    P = [lib.cyl(0.18, h * 0.55, (0, 0, h * 0.275), bark, seg=10, bevel=0, r2=0.12)]
    for a in (0.6, 2.6, 4.4):
        P.append(lib.rod((0, 0, h * 0.4), (math.cos(a) * 0.7, math.sin(a) * 0.7, h * 0.62), 0.07, bark, seg=6))
    for i in range(v.get("blobs", 7)):
        a, rr = rnd.uniform(0, 6.3), rnd.uniform(0.2, 0.9)
        r = rnd.uniform(0.75, 1.15) * h * 0.2
        P.append(lib.sphere(r, (math.cos(a) * rr, math.sin(a) * rr, h * 0.72 + rnd.uniform(-0.4, 0.5)), leaf, 14, 8))
    if v.get("marks"):
        for i in range(5):
            P.append(lib.box((0.2, 0.05, 0.06), (0, -0.19, h * (0.1 + i * 0.08)), M("#1f1f1f", 0.8), 0.0))
    return lib.join(P, "tree")


def bush(v):
    rnd = random.Random(v.get("seed", 3))
    m = M(v["leaf"], 0.85)
    P = [lib.sphere(rnd.uniform(0.35, 0.55), (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.3, 0.3), 0.35), m, 14, 8) for _ in range(5)]
    if v.get("flowers"):
        for _ in range(9):
            P.append(lib.sphere(0.07, (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.45, 0.1), rnd.uniform(0.45, 0.8)), M(v["flowers"], 0.6), 8, 4))
    return lib.join(P, "bush")


def rock(v):
    rnd = random.Random(v.get("seed", 4))
    m = M(v.get("color", "#8a8a86"), 0.9)
    P = []
    for i in range(v.get("n", 1)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=v.get("r", 0.8) * rnd.uniform(0.6, 1.0),
                                              location=(rnd.uniform(-0.6, 0.6) * i, rnd.uniform(-0.4, 0.4) * i, 0.3))
        o = bpy.context.object
        for vt in o.data.vertices:
            vt.co *= rnd.uniform(0.85, 1.15)
        o.scale = (rnd.uniform(1.0, 1.5), rnd.uniform(0.8, 1.2), rnd.uniform(0.55, 0.8))
        P.append(lib._finish(o, m, 0, smooth=False))
    if v.get("snow"):
        P.append(lib.sphere(v.get("r", 0.8) * 0.8, (0, 0, v.get("r", 0.8) * 0.55), M("#f2f6fb", 0.65), 16, 8, scale=(1.2, 1.0, 0.35)))
    return lib.join(P, "rock")


def mound(v):
    m = M(v["color"], 0.7)
    return lib.join([lib.sphere(1.0, (0, 0, 0), m, 24, 12, scale=(v.get("w", 3.0), v.get("d", 2.0), v.get("h", 0.8)))], "mound")


def mountain(v):
    rnd = random.Random(v.get("seed", 5))
    rockm, snow = M(v["color"], 0.9), M("#f3f6fa", 0.6)
    P = []
    for i in range(3):
        h, r = v.get("h", 40) * rnd.uniform(0.7, 1.0), v.get("h", 40) * rnd.uniform(0.8, 1.1)
        x = (i - 1) * r * 0.9
        c = lib.cyl(r, h, (x, rnd.uniform(-5, 5), h / 2), rockm, seg=7, bevel=0, r2=0.0)
        c.rotation_euler = (0, 0, rnd.uniform(0, 1))
        P.append(c)
        if v.get("snow", True):
            s = lib.cyl(r * 0.34, h * 0.34, (x, c.location.y, h * 0.83), snow, seg=7, bevel=0, r2=0.0)
            s.rotation_euler = c.rotation_euler
            s.scale = (1.03, 1.03, 1.0)
            P.append(s)
    for p in P:
        lib._finish(p, p.data.materials[0], 0, smooth=False) if False else None
    return lib.join(P, "mountain")


def hill_forest(v):
    """backdrop hill covered in trees (reel r1: a soft forested hill behind the station). One joined mesh: a height
    field + hundreds of canopies (bmesh, no operators). Front slope faces the camera (-Y); w x d x h metres."""
    rnd = random.Random(v.get("seed", 21))
    W, D, H = v.get("w", 80.0), v.get("d", 34.0), v.get("h", 24.0)
    ground = M(v.get("ground", "#4a6e30"), 0.95)
    leaves = [M(c, 0.85) for c in v["leaves"]]
    snowm = M("#f2f6fb", 0.7) if v.get("snow") else None
    bumps = [(rnd.uniform(-W * 0.38, W * 0.38), rnd.uniform(-D * 0.05, D * 0.3), rnd.uniform(0.55, 1.0) * H,
              rnd.uniform(W * 0.1, W * 0.22), rnd.uniform(D * 0.28, D * 0.45)) for _ in range(v.get("bumps", 5))]

    def hz(x, y):
        z = max(h * math.exp(-((x - bx) / sx) ** 2 - ((y - by) / sy) ** 2) for bx, by, h, sx, sy in bumps)
        z += 0.6 * math.sin(x * 0.35 + y * 0.2) * min(1.0, z / 3)
        edge = min(1.0, (y + D / 2) / (D * 0.18), (W / 2 - abs(x)) / (W * 0.08))   # meets the ground at front + sides
        return max(0.0, z * max(0.0, edge))

    b = lib.Bm()
    b.grid(hz, -W / 2, W / 2, -D / 2, D / 2, v.get("nx", 64), v.get("ny", 26), ground)
    kind, n = v.get("trees", "round"), v.get("n", 520)
    placed = 0
    while placed < n:
        x, y = rnd.uniform(-W / 2 * 0.97, W / 2 * 0.97), rnd.uniform(-D / 2 * 0.92, D / 2 * 0.95)
        z = hz(x, y)
        if z < v.get("min_z", 0.4) and rnd.random() > v.get("flat_trees", 0.08):
            continue
        placed += 1
        m, s = rnd.choice(leaves), rnd.uniform(0.75, 1.3) * v.get("tree", 1.0)
        if kind == "round":    # deciduous canopy: 1-3 soft balls
            r = 1.5 * s
            b.ico((x, y, z + r * 0.75), r, m, sub=1 if v.get("far") else 2, scale=(1, 1, 0.88), rot=(0, 0, rnd.uniform(0, 6.3)))
            for _ in range(rnd.choice((0, 1, 1, 2))):
                b.ico((x + rnd.uniform(-1, 1) * r * 0.6, y + rnd.uniform(-1, 1) * r * 0.5, z + r * rnd.uniform(0.6, 1.25)), r * rnd.uniform(0.55, 0.8), m, sub=1 if v.get("far") else 2)
        else:                  # conifer: two stacked cones (+ snow caps)
            h = 6.0 * s
            b.cone((x, y, z + h * 0.32), 1.5 * s, 0.55 * s, h * 0.6, m, seg=7)
            b.cone((x, y, z + h * 0.72), 1.05 * s, 0.02, h * 0.55, m, seg=7)
            if snowm:
                b.cone((x, y, z + h * 0.86), 0.62 * s, 0.02, h * 0.3, snowm, seg=7)
                b.cone((x, y, z + h * 0.5), 1.2 * s, 0.6 * s, h * 0.12, snowm, seg=7)
    return b.obj("hill")


def cloud(v):
    rnd = random.Random(v.get("seed", 6))
    m = M(v.get("color", "#ffffff"), 0.95)
    P = [lib.sphere(rnd.uniform(1.0, 1.8), (i * 1.5 - 3, rnd.uniform(-0.5, 0.5), rnd.uniform(0, 0.8)), m, 16, 10) for i in range(5)]
    P.append(lib.sphere(2.2, (0, 0, 1.0), m, 18, 10))
    return lib.join(P, "cloud")


def grass(v):
    rnd = random.Random(v.get("seed", 7))
    m = M(v.get("color", "#5d9a3a"), 0.8)
    P = []
    for i in range(v.get("n", 14)):
        b = lib.cyl(0.04, rnd.uniform(0.25, 0.5), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0.18), m, seg=4, bevel=0, r2=0.0)
        b.rotation_euler = (rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 0)
        P.append(b)
    if v.get("flower"):
        for i in range(4):
            P.append(lib.sphere(0.06, (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(0.35, 0.5)), M(v["flower"], 0.6), 8, 4))
    return lib.join(P, "grass")


NATURE = {}
for i, (h, s) in enumerate([(4.5, False), (7.0, False), (10.0, False)]):
    NATURE[f"pine_{['small', 'mid', 'tall'][i]}"] = (pine, dict(h=h, seed=i, tags=["day", "forest", "countryside"], what=f"green pine tree {h} m"))
    NATURE[f"pine_snow_{['small', 'mid', 'tall'][i]}"] = (pine, dict(h=h, seed=i + 7, snow=True, green="#2a4f3c", tags=["snow", "winter", "dusk", "night"],
                                                                     what=f"snowy pine tree {h} m, snow on every tier"))
NATURE.update({
    "tree_oak_green": (blob_tree, dict(leaf="#5f9b3a", tags=["day", "town", "countryside", "summer"], what="round green leafy tree")),
    "tree_oak_dark": (blob_tree, dict(leaf="#3f7a35", h=6.0, seed=9, tags=["day", "forest", "park"], what="big dark-green leafy tree")),
    "tree_autumn_orange": (blob_tree, dict(leaf="#e6952b", seed=11, tags=["autumn", "golden", "countryside"], what="autumn tree, orange leaves")),
    "tree_autumn_yellow": (blob_tree, dict(leaf="#eec23c", seed=12, tags=["autumn", "golden"], what="autumn tree, yellow leaves")),
    "tree_autumn_red": (blob_tree, dict(leaf="#c9502e", seed=13, tags=["autumn", "dusk"], what="autumn tree, red leaves")),
    "tree_birch": (blob_tree, dict(leaf="#8fbd4a", bark="#ecebe4", marks=True, h=5.5, blobs=5, seed=14, tags=["day", "forest", "camp"], what="white birch tree")),
    "tree_bare_winter": (blob_tree, dict(leaf="#f2f6fb", bark="#4a3a2e", blobs=3, seed=15, tags=["snow", "winter"], what="bare winter tree with snow clumps")),
    "bush_green": (bush, dict(leaf="#4f8a34", tags=["day", "town", "park"], what="round green bush")),
    "bush_flowers": (bush, dict(leaf="#4f8a34", flowers="#e8475a", seed=5, tags=["day", "garden", "golden"], what="bush with red flowers")),
    "bush_snow": (bush, dict(leaf="#eef3f8", seed=6, tags=["snow", "winter"], what="snow-covered bush")),
    "rock_grey": (rock, dict(tags=["day", "countryside", "mountain"], what="grey boulder")),
    "rock_pile": (rock, dict(n=3, r=0.6, seed=8, tags=["day", "beach", "quarry"], what="pile of three rocks")),
    "rock_snow": (rock, dict(snow=True, seed=9, tags=["snow", "winter"], what="boulder with a snow cap")),
    "mound_snow": (mound, dict(color="#f1f5fa", tags=["snow", "winter", "trench"], what="smooth snow mound (hide a soldier in it)")),
    "mound_dirt": (mound, dict(color="#7a5a3a", w=2.0, d=1.5, h=0.6, tags=["day", "dig", "tunnel"], what="heap of dug dirt")),
    "mound_sand": (mound, dict(color="#e2b55e", w=2.0, d=1.5, h=0.6, tags=["day", "desert", "beach"], what="sand heap")),
    "mountain_snowcap": (mountain, dict(color="#6f7b6a", tags=["day", "backdrop", "railway"], what="backdrop mountains with snowy peaks")),
    "mountain_green": (mountain, dict(color="#5d8a46", h=25, snow=False, seed=8, tags=["day", "countryside", "backdrop"], what="green hills backdrop")),
    "mountain_winter": (mountain, dict(color="#dfe7ef", h=35, seed=9, tags=["snow", "backdrop", "dusk"], what="white winter mountains backdrop")),
    "hill_forest_green": (hill_forest, dict(leaves=["#24432a", "#2b4f2c", "#335a30", "#3c6432", "#4a6e36"], n=1300, tree=0.7, far=True, tags=["day", "backdrop", "railway", "countryside", "forest"],
                                            what="backdrop hill covered in round green trees (80 x 34 x 24 m)")),
    "hill_forest_pine": (hill_forest, dict(leaves=["#24482e", "#2c5a38", "#33683f", "#3a6a3c"], trees="pine", seed=22, n=900, tree=0.75, ground="#3e5e30",
                                           tags=["day", "backdrop", "forest", "mountain", "camp"], what="backdrop hill covered in pine forest")),
    "hill_forest_autumn": (hill_forest, dict(leaves=["#c47a28", "#d89a34", "#b4482a", "#a8923a", "#5e7e34"], seed=23, n=1300, tree=0.7, far=True, ground="#6a6a34",
                                             tags=["autumn", "golden", "backdrop", "countryside"], what="backdrop hill of orange / yellow / red autumn trees")),
    "hill_forest_snow": (hill_forest, dict(leaves=["#2a4f3c", "#24453a", "#305a44"], trees="pine", snow=True, seed=24, n=380, ground="#eef3f8",
                                           tags=["snow", "winter", "backdrop", "dusk", "night"], what="snowy backdrop hill with snow-capped pines")),
    "hill_meadow": (hill_forest, dict(leaves=["#4c8c32", "#3c7a2c", "#6eac40"], seed=25, n=70, h=14.0, bumps=6, ground="#6a9a3e",
                                      tags=["day", "backdrop", "countryside", "farm"], what="low green meadow hill with a few trees")),
    "treeline_green": (hill_forest, dict(leaves=["#26462a", "#2e522e", "#375c32", "#426836"], seed=26, n=320, w=40.0, d=8.0, h=1.0, bumps=3, min_z=-1, tree=0.85,
                                         ground="#4a6e30", tags=["day", "countryside", "railway", "park", "backdrop"], what="line of round green trees 40 m (mid-ground)")),
    "treeline_pine": (hill_forest, dict(leaves=["#2c5a38", "#33683f", "#3e7446"], trees="pine", seed=27, n=150, w=40.0, d=8.0, h=1.0, bumps=3, min_z=-1,
                                        ground="#3e5e30", tags=["day", "forest", "camp", "border", "backdrop"], what="line of pines 40 m (mid-ground)")),
    "treeline_snow": (hill_forest, dict(leaves=["#2a4f3c", "#24453a", "#305a44"], trees="pine", snow=True, seed=28, n=150, w=40.0, d=8.0, h=1.0, bumps=3, min_z=-1,
                                        ground="#eef3f8", tags=["snow", "winter", "backdrop"], what="line of snowy pines 40 m (mid-ground)")),
    "cloud_white": (cloud, dict(tags=["day", "sky"], what="puffy white cloud")),
    "cloud_pink": (cloud, dict(color="#f6d2d8", seed=7, tags=["sunset", "golden", "sky"], what="pink sunset cloud")),
    "cloud_storm": (cloud, dict(color="#6c7280", seed=8, tags=["storm", "rain", "sky"], what="dark storm cloud")),
    "grass_tuft": (grass, dict(tags=["day", "countryside", "field"], what="tuft of grass")),
    "grass_flowers": (grass, dict(flower="#f4f1e8", seed=9, tags=["day", "meadow", "spring"], what="grass tuft with white flowers")),
    "grass_dry": (grass, dict(color="#c9a44a", seed=10, tags=["autumn", "desert", "golden"], what="dry yellow grass tuft")),
})


# ---------------- buildings ----------------
def townhouse(v):
    """Dutch canal / brick townhouse: front faces -Y, 3 floors of white-framed windows, front gable, door + step"""
    W, D, floors = v.get("w", 4.6), v.get("d", 6.0), v.get("floors", 3)
    H = floors * 3.1
    wall, trim = M(v["wall"], 0.85), M(v.get("trim", "#f2efe6"), 0.6)
    glass = M(**LIT) if v.get("lit") else M(**GLASS)
    P = [lib.box((W, D, H), (0, 0, H / 2), wall, 0.04), lib.box((W + 0.1, D + 0.1, 0.35), (0, 0, 0.17), M("#5a4a42", 0.8), 0.03)]
    for f in range(floors):
        z = 1.6 + f * 3.1
        for k in range(3):
            x = (k - 1) * W * 0.3
            if f == 0 and k == 1:
                P.append(lib.box((1.1, 0.08, 2.2), (x, -D / 2 - 0.02, 1.45), M(v.get("door", "#2f4a3a"), 0.5), 0.03))
                P.append(lib.box((1.4, 0.6, 0.18), (x, -D / 2 - 0.3, 0.09), M("#8f8a84", 0.8), 0.02))
                continue
            P += lib.window((x, -D / 2, z), (0.95, 1.55), "-y", glass, trim, None)
            P.append(lib.box((1.2, 0.18, 0.1), (x, -D / 2 - 0.08, z - 0.85), trim, 0.02))
        if f < floors - 1:
            P.append(lib.box((W + 0.06, 0.12, 0.12), (0, -D / 2 - 0.05, 3.1 * (f + 1)), trim, 0.02))
    r = lib.roof(D, W, v.get("roof_h", 2.6), (0, 0, H), M(v.get("roof", "#3d3a3a"), 0.75), over=0.2)
    r.rotation_euler = (0, 0, math.pi / 2)
    P.append(r)
    gb = lib.gable(W, v.get("roof_h", 2.6), (0, 0, H), wall, y=-D / 2 - 0.01)
    P.append(gb)
    P += lib.window((0, -D / 2 - 0.02, H + 0.9), (0.6, 0.8), "-y", glass, trim)
    if v.get("awning"):
        a = lib.box((W * 0.9, 1.0, 0.08), (0, -D / 2 - 0.5, 2.9), M(v["awning"], 0.7), 0.03)
        a.rotation_euler = (math.radians(-18), 0, 0)
        P.append(a)
    if v.get("snow"):
        r2 = lib.roof(D, W, v.get("roof_h", 2.6) * 0.98, (0, 0, H + 0.12), M("#f2f6fb", 0.65), over=0.25)
        r2.rotation_euler = (0, 0, math.pi / 2)
        r2.scale = (1.0, 1.0, 1.0)
        P.append(r2)
    return lib.join(P, "house")


def town_hall(v):
    wall, trim, roofm = M(v["wall"], 0.85), M("#f2efe6", 0.6), M("#33393f", 0.7)
    glass = M(**LIT) if v.get("lit") else M(**GLASS)
    W, D, H = 14.0, 8.0, 7.5
    P = [lib.box((W, D, H), (0, 0, H / 2), wall, 0.05), lib.box((W + 0.3, D + 0.3, 0.4), (0, 0, 0.2), M("#7d756c", 0.8), 0.03),
         lib.box((W + 0.4, D + 0.4, 0.3), (0, 0, H + 0.15), trim, 0.04)]
    for f, z in enumerate((2.0, 5.3)):
        for k in range(7):
            x = (k - 3) * 1.9
            if f == 0 and k == 3:
                continue
            P += lib.window((x, -D / 2, z), (1.0, 1.8), "-y", glass, trim)
    P.append(lib.box((2.4, 0.4, 3.2), (0, -D / 2 - 0.1, 1.6), M("#3a2a22", 0.6), 0.05))
    for x in (-1.7, 1.7):
        P.append(lib.cyl(0.25, 4.0, (x, -D / 2 - 0.9, 2.0), trim, seg=16, bevel=0.02))
    P.append(lib.box((4.2, 1.4, 0.3), (0, -D / 2 - 0.9, 4.1), trim, 0.04))
    r = lib.roof(W, D, 3.0, (0, 0, H + 0.3), roofm, over=0.3)
    P.append(r)
    P.append(lib.box((3.2, 3.2, 5.0), (0, 0, H + 3.0), wall, 0.05))   # clock tower
    P.append(lib.box((3.5, 3.5, 0.3), (0, 0, H + 5.6), trim, 0.03))
    P.append(lib.cyl(1.1, 0.12, (0, -1.66, H + 3.9), trim, rot=R90X, seg=32, bevel=0.02))
    P.append(lib.cyl(0.95, 0.13, (0, -1.68, H + 3.9), M("#ffffff", 0.4), rot=R90X, seg=32, bevel=0))
    P.append(lib.box((0.08, 0.05, 0.7), (0, -1.76, H + 4.15), M("#1c1c1c", 0.5), 0.0))
    P.append(lib.box((0.55, 0.05, 0.08), (0.22, -1.76, H + 3.9), M("#1c1c1c", 0.5), 0.0))
    P.append(lib.cyl(2.0, 3.2, (0, 0, H + 7.35), roofm, seg=8, bevel=0, r2=0.15))
    P.append(lib.rod((0, 0, H + 8.9), (0, 0, H + 10.0), 0.06, M("#c9a44a", 0.3, 0.8)))
    return lib.join(P, "hall")


def shop(v):
    W, D, H = v.get("w", 14.0), 9.0, 5.0
    wall, band = M(v.get("wall", "#f1f0ec"), 0.8), M(v["band"], 0.5)
    P = [lib.box((W, D, H), (0, 0, H / 2), wall, 0.05), lib.box((W + 0.2, D + 0.2, 0.3), (0, 0, H + 0.15), M("#c9cbcd", 0.6), 0.03),
         lib.box((W + 0.1, 0.3, 1.3), (0, -D / 2 - 0.1, H - 0.7), band, 0.04),
         lib.box((W * 0.6, 0.08, 2.6), (0, -D / 2 - 0.02, 1.5), M(**LIT) if v.get("lit") else M(**GLASS), 0.0),
         lib.box((2.2, 0.1, 2.6), (0, -D / 2 - 0.05, 1.5), M("#2a3038", 0.3, 0.6), 0.02)]
    t = bpy.ops.object.text_add(location=(0, -D / 2 - 0.27, H - 0.95), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x = v["label"], 0.85, 0.03, "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(M("#ffffff", 0.4, emit="#ffffff", strength=1.0))
    P.append(t)
    return lib.join(P, "shop")


def cabin(v):
    """log cabin: stacked logs, dark plank roof, stone chimney, small lit window"""
    log, roofm = M(v.get("log", "#8a5a34"), 0.85), M(v.get("roof", "#4a3326"), 0.8)
    W, D, n = 6.0, 5.0, 9
    P = []
    for i in range(n):
        z = 0.2 + i * 0.32
        for y in (-D / 2, D / 2):
            P.append(lib.cyl(0.17, W + 0.5, (0, y, z), log, rot=R90Y, seg=10, bevel=0))
        for x in (-W / 2, W / 2):
            P.append(lib.cyl(0.17, D + 0.5, (x, 0, z + 0.16), log, rot=R90X, seg=10, bevel=0))
    H = 0.2 + n * 0.32
    P.append(lib.box((W - 0.2, D - 0.2, H), (0, 0, H / 2), log, 0.0))
    P.append(lib.roof(W, D, 1.8, (0, 0, H), roofm, over=0.45))
    P.append(lib.gable(D, 1.8, (0, 0, H), log, y=0))
    P[-1].rotation_euler = (0, 0, math.pi / 2)
    P[-1].location = (-W / 2, 0, 0)
    g2 = lib.gable(D, 1.8, (0, 0, H), log, y=0)
    g2.rotation_euler = (0, 0, math.pi / 2)
    g2.location = (W / 2, 0, 0)
    P.append(g2)
    P += lib.window((1.4, -D / 2 - 0.15, 1.7), (1.0, 0.9), "-y", M(**LIT) if v.get("lit") else M(**GLASS), M("#e8e2d0", 0.6))
    P.append(lib.box((1.0, 0.1, 2.0), (-1.2, -D / 2 - 0.15, 1.0), M("#5a3a22", 0.7), 0.03))
    P.append(lib.box((0.9, 0.9, 4.6), (W / 2 - 1.0, 1.2, 2.3), M("#7e7a74", 0.9), 0.06))
    if v.get("snow"):
        P.append(lib.roof(W, D, 1.75, (0, 0, H + 0.14), M("#f2f6fb", 0.65), over=0.55))
    return lib.join(P, "cabin")


def wood_house(v):
    """Scandinavian wooden house: red/yellow boards, white corner trim, white windows, gable roof"""
    wall, trim = M(v["wall"], 0.8), M("#f4f2ec", 0.6)
    W, D, H = 7.0, 5.5, 3.6
    glass = M(**LIT) if v.get("lit") else M(**GLASS)
    P = [lib.box((W, D, H), (0, 0, H / 2), wall, 0.03)]
    for i in range(12):
        P.append(lib.box((0.04, 0.02, H - 0.2), (-W / 2 + 0.3 + i * 0.58, -D / 2 - 0.01, H / 2), M(v["wall"], 0.9), 0.0))
    for x in (-W / 2, W / 2):
        for y in (-D / 2, D / 2):
            P.append(lib.box((0.2, 0.2, H), (x, y, H / 2), trim, 0.02))
    for x in (-2.2, 2.2):
        P += lib.window((x, -D / 2 - 0.02, 1.9), (1.0, 1.2), "-y", glass, trim)
    P.append(lib.box((1.1, 0.12, 2.2), (0, -D / 2 - 0.05, 1.1), M(v.get("door", "#3b5a7a"), 0.5), 0.03))
    P.append(lib.roof(W, D, 2.4, (0, 0, H), M(v.get("roof", "#2e2a2a"), 0.75), over=0.4))
    for x in (-W / 2, W / 2):
        g = lib.gable(D, 2.4, (0, 0, H), wall, y=0)
        g.rotation_euler = (0, 0, math.pi / 2)
        g.location = (x, 0, 0)
        P.append(g)
    if v.get("snow"):
        P.append(lib.roof(W, D, 2.35, (0, 0, H + 0.16), M("#f2f6fb", 0.65), over=0.5))
    return lib.join(P, "whouse")


def barracks(v):
    plank, roofm = M(v.get("wall", "#5a3e28"), 0.85), M("#2f2a26", 0.8)
    W, D, H = 12.0, 5.5, 3.0
    P = [lib.box((W, D, H), (0, 0, H / 2 + 0.6), plank, 0.02)]
    for i in range(int(H / 0.3)):
        P.append(lib.box((W + 0.02, D + 0.02, 0.04), (0, 0, 0.75 + i * 0.3), M("#4a3220", 0.9), 0.0))
    for k in range(5):
        x = -4.8 + k * 2.4
        P += lib.window((x, -D / 2 - 0.02, 2.4), (1.0, 1.1), "-y", M(**GLASS), M("#e9e4d6", 0.6))
        for s in (-0.7, 0.7):
            P.append(lib.box((0.42, 0.06, 1.15), (x + s, -D / 2 - 0.05, 2.4), M(v.get("shutter", "#3f6b3a"), 0.6), 0.02))
    P.append(lib.roof(W, D, 1.6, (0, 0, H + 0.6), roofm, over=0.4))
    for x in (-W / 2 + 0.4, 0, W / 2 - 0.4):
        for y in (-D / 2 + 0.3, D / 2 - 0.3):
            P.append(lib.box((0.35, 0.35, 0.6), (x, y, 0.3), M("#6e6a64", 0.9), 0.02))
    for i in range(3):
        P.append(lib.box((1.6, 0.4, 0.15), (W / 2 - 2.0, -D / 2 - 0.3 - i * 0.35, 0.5 - i * 0.18), plank, 0.02))
    return lib.join(P, "barracks")


def tower(v):
    wood, dark = M(v.get("wood", "#6b4a2e"), 0.85), M("#2f2a26", 0.8)
    P = []
    for x in (-1.3, 1.3):
        for y in (-1.3, 1.3):
            P.append(lib.rod((x * 1.25, y * 1.25, 0), (x, y, 6.0), 0.12, wood, square=True))
    for z in (2.0, 4.0):
        P.append(lib.rod((-1.4, -1.4, z - 1.5), (1.35, -1.35, z + 0.5), 0.06, wood, square=True))
        P.append(lib.rod((1.4, -1.4, z - 1.5), (-1.35, -1.35, z + 0.5), 0.06, wood, square=True))
    P.append(lib.box((3.4, 3.4, 0.2), (0, 0, 6.0), wood, 0.03))
    P.append(lib.box((3.2, 3.2, 1.0), (0, 0, 6.6), wood, 0.03))
    for x in (-1.5, 1.5):
        P.append(lib.rod((x, -1.5, 7.1), (x, -1.5, 8.2), 0.07, wood, square=True))
        P.append(lib.rod((x, 1.5, 7.1), (x, 1.5, 8.2), 0.07, wood, square=True))
    P.append(lib.cyl(2.9, 1.0, (0, 0, 8.7), dark, seg=4, bevel=0, r2=0.1))
    P[-1].rotation_euler = (0, 0, math.pi / 4)
    for i in range(14):
        P.append(lib.box((0.7, 0.06, 0.06), (0, -1.9 - i * 0.02, 0.4 + i * 0.42), wood, 0.0))
    P.append(lib.rod((-0.35, -1.9, 0), (-0.35, -2.2, 6.0), 0.04, wood, square=True))
    P.append(lib.rod((0.35, -1.9, 0), (0.35, -2.2, 6.0), 0.04, wood, square=True))
    if v.get("lamp"):
        P.append(lib.cyl(0.25, 0.35, (1.2, -1.6, 7.6), M("#fff3c8", 0.3, emit="#ffd77a", strength=4.0), rot=R90X, seg=16, bevel=0.01))
    return lib.join(P, "tower")


def hangar(v):
    m, dark = M(v.get("wall", "#8e9399"), 0.5, 0.5), M("#2a2d30", 0.6)
    L, R = 16.0, 6.0
    o = lib.cyl(R, L, (0, 0, 0), m, rot=R90Y, seg=28, bevel=0)
    P = [o]
    P.append(lib.box((L + 1, 2 * R + 1, 0.2), (0, 0, -0.1), M("#7a7a74", 0.9), 0.0))
    P.append(lib.box((0.1, R * 1.4, R * 0.8), (L / 2 + 0.02, 0, R * 0.4), dark, 0.0))
    for i in range(7):
        P.append(lib.torus(R + 0.02, 0.06, (-L / 2 + 1 + i * (L - 2) / 6, 0, 0), M("#6a6f75", 0.5, 0.5), rot=R90Y, seg=28, mseg=4))
    h = lib.join(P, "hangar")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)  # cut in world space (the join keeps the cylinder's rotation)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(h.data)
    bmesh.ops.delete(bm, geom=[vv for vv in bm.verts if vv.co.z < -0.25], context="VERTS")
    bm.to_mesh(h.data)
    bm.free()
    return h


def sentry_box(v):
    a, b = M(v["c1"], 0.6), M(v["c2"], 0.6)
    P = []
    for i in range(8):
        P.append(lib.box((1.2, 1.2, 0.3), (0, 0, 0.15 + i * 0.3), a if i % 2 == 0 else b, 0.01))
    P.append(lib.box((1.0, 0.1, 1.9), (0, -0.6, 1.05), M("#1d1d1f", 0.7), 0.0))
    P.append(lib.cyl(1.0, 0.6, (0, 0, 2.7), M(v.get("roof", "#2e2e30"), 0.6), seg=4, bevel=0, r2=0.08))
    P[-1].rotation_euler = (0, 0, math.pi / 4)
    return lib.join(P, "sentry")


def station(v):
    """wooden country depot (reel r1): board-and-batten walls, deep hipped roof on brackets, platform, name board,
    bay window, doors, lamp; front faces -Y (the track side)"""
    W, D, H = v.get("w", 9.0), 4.6, 3.2
    wall, trim, roofm = M(v["wall"], 0.75), M(v.get("trim", "#efe6d2"), 0.6), M(v.get("roof", "#3d4a5e"), 0.6)
    glass = M(**LIT) if v.get("lit") else M(**GLASS)
    plank = M("#7a5a3c", 0.85)
    P = [lib.box((W + 3.0, D + 3.4, 0.35), (0, -0.6, 0.175), plank, 0.03)]            # platform
    P.append(lib.box((W, D, H), (0, 0, 0.35 + H / 2), wall, 0.02))
    b = lib.Bm()
    for i in range(int(W / 0.3)):                                                     # battens
        x = -W / 2 + 0.15 + i * 0.3
        for y in (-D / 2 - 0.02, D / 2 + 0.02):
            b.cube((x, y, 0.35 + H / 2), (0.05, 0.04, H - 0.1), wall)
    for i in range(int(D / 0.3)):
        y = -D / 2 + 0.15 + i * 0.3
        for x in (-W / 2 - 0.02, W / 2 + 0.02):
            b.cube((x, y, 0.35 + H / 2), (0.04, 0.05, H - 0.1), wall)
    P.append(b.obj("battens"))
    for z in (0.55, 0.35 + H - 0.1):                                                  # trim bands
        P.append(lib.box((W + 0.1, D + 0.1, 0.12), (0, 0, z), trim, 0.01))
    # hipped roof: a squashed pyramid frustum, deep eaves
    rf = lib.cyl(1.0, 1.0, (0, 0, 0), roofm, seg=4, bevel=0.02, r2=0.35)
    rf.rotation_euler = (0, 0, math.pi / 4)
    rf.scale = ((W + 2.6) / 1.414, (D + 2.6) / 1.414, 1.5)
    rf.location = (0, -0.3, 0.35 + H + 0.75)
    P.append(rf)
    for x in [(-W / 2 + 0.6 + i * (W - 1.2) / 4) for i in range(5)]:                   # brackets
        P.append(lib.rod((x, -D / 2, 0.35 + H - 0.7), (x, -D / 2 - 1.0, 0.35 + H + 0.05), 0.05, trim, square=True))
    for x in (-W / 2 + 1.3, W / 2 - 1.3):                                             # windows
        P += lib.window((x, -D / 2 - 0.05, 2.1), (1.0, 1.5), "-y", glass, trim)
    P.append(lib.box((1.3, 0.12, 2.3), (0, -D / 2 - 0.05, 0.35 + 1.15), M(v.get("door", "#3e5a40"), 0.6), 0.02))
    P.append(lib.box((1.5, 0.08, 0.12), (0, -D / 2 - 0.1, 0.35 + 2.35), trim, 0.01))
    # bay window (operator's bay) at the front
    P.append(lib.box((1.8, 0.7, H - 0.5), (2.2, -D / 2 - 0.35, 0.35 + (H - 0.5) / 2 + 0.25), wall, 0.02))
    P += lib.window((2.2, -D / 2 - 0.72, 2.1), (1.2, 1.3), "-y", glass, trim)
    # name board on two posts, on the roof edge side
    nb = lib.box((4.2, 0.12, 0.7), (-W / 2 + 2.4, -D / 2 - 1.12, 0.35 + H + 0.55), M("#f2ead6", 0.6), 0.02)
    P.append(nb)
    P.append(lib.box((4.4, 0.1, 0.84), (-W / 2 + 2.4, -D / 2 - 1.08, 0.35 + H + 0.55), M("#2c2622", 0.6), 0.02))
    bpy.ops.object.text_add(location=(-W / 2 + 2.4, -D / 2 - 1.19, 0.35 + H + 0.55), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x, t.data.align_y = v.get("label", "PINE CREEK"), 0.42, 0.01, "CENTER", "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(M("#24201c", 0.5))
    P.append(t)
    # chimney + lamp
    P.append(lib.box((0.5, 0.5, 2.4), (W / 2 - 1.2, 0.8, 0.35 + H + 1.0), M("#7a4a3a", 0.85), 0.03))
    P.append(lib.lathe([(0.0, 0.0), (0.12, 0.02), (0.15, 0.2), (0.1, 0.32), (0.0, 0.36)], (-W / 2 + 0.6, -D / 2 - 0.35, 2.7), M("#fff0c0", 0.3, emit="#ffd27a", strength=3.0), seg=16))
    P.append(lib.rod((-W / 2 + 0.6, -D / 2 - 0.02, 3.0), (-W / 2 + 0.6, -D / 2 - 0.35, 3.0), 0.025, M("#2a2c2f", 0.5)))
    if v.get("snow"):
        sr = lib.cyl(1.0, 1.0, (0, 0, 0), M("#f2f6fb", 0.65), seg=4, bevel=0.02, r2=0.3)
        sr.rotation_euler = (0, 0, math.pi / 4)
        sr.scale = ((W + 2.7) / 1.414, (D + 2.7) / 1.414, 0.4)
        sr.location = (0, -0.3, 0.35 + H + 1.45)
        P.append(sr)
    return lib.join(P, "station")


BUILDINGS = {
    "house_dutch_brick": (townhouse, dict(wall="#a5482f", tags=["day", "town", "golden"], what="Dutch brick townhouse, white windows, front gable")),
    "house_dutch_brown": (townhouse, dict(wall="#7a4b33", floors=4, door="#7a2a22", tags=["day", "town", "city"], what="tall brown brick townhouse")),
    "house_dutch_cream": (townhouse, dict(wall="#e1cfa2", roof="#7a3a2a", awning="#c9402e", tags=["day", "town", "street"], what="cream townhouse with red shop awning")),
    "house_dutch_white_lit": (townhouse, dict(wall="#d9d6cf", lit=True, roof="#2f3436", tags=["night", "dusk", "town"], what="white townhouse at night, warm lit windows")),
    "house_dutch_snow": (townhouse, dict(wall="#8e4b35", snow=True, lit=True, tags=["snow", "winter", "town"], what="brick townhouse with snow on the roof")),
    "town_hall_brick": (town_hall, dict(wall="#a84a32", tags=["day", "town", "golden"], what="brick town hall with white trim and clock tower")),
    "town_hall_night": (town_hall, dict(wall="#8e3e2c", lit=True, tags=["night", "town"], what="town hall at night, lit windows")),
    "supermarket_red": (shop, dict(band="#d22e2a", label="SUPERMARKET", tags=["day", "town", "parking"], what="supermarket with red sign band")),
    "shop_green_market": (shop, dict(band="#2f7a45", label="MARKET", w=10.0, tags=["day", "street"], what="small green market shop")),
    "shop_night_bar": (shop, dict(band="#2a2a6a", label="BAR", w=8.0, lit=True, wall="#3a3a44", tags=["night", "city", "neon"], what="night bar, lit window")),
    "cabin_log": (cabin, dict(tags=["day", "forest", "camp"], what="log cabin with stone chimney")),
    "cabin_log_snow_lit": (cabin, dict(snow=True, lit=True, tags=["snow", "winter", "night", "dusk"], what="snowy log cabin, warm lit window")),
    "house_red_wood": (wood_house, dict(wall="#a5302a", tags=["day", "countryside", "farm"], what="red Scandinavian wooden house, white trim")),
    "house_red_wood_snow": (wood_house, dict(wall="#a5302a", snow=True, lit=True, tags=["snow", "winter"], what="red wooden house with snowy roof")),
    "house_yellow_wood": (wood_house, dict(wall="#e2b84a", door="#7a2a22", tags=["day", "countryside", "golden"], what="yellow wooden house")),
    "barracks_wood": (barracks, dict(tags=["day", "camp", "pow"], what="long wooden barracks hut with green shutters")),
    "barracks_grey": (barracks, dict(wall="#6a6a64", shutter="#6a3a2a", tags=["day", "camp", "winter"], what="grey barracks hut")),
    "watchtower_wood": (tower, dict(tags=["day", "camp", "dusk"], what="wooden guard tower with ladder")),
    "watchtower_lamp": (tower, dict(lamp=True, wood="#4e3a28", tags=["night", "dusk", "camp", "escape"], what="guard tower with a searchlight")),
    "station_wood_blue": (station, dict(wall="#5a7a9a", roof="#3a4658", tags=["day", "railway", "station", "countryside"], what="wooden country railway station, blue boards, name board 'PINE CREEK'")),
    "station_wood_red": (station, dict(wall="#9a3a2a", roof="#3a3430", label="RED HILL", tags=["day", "railway", "station", "golden"], what="red wooden railway station, name board 'RED HILL'")),
    "station_wood_snow": (station, dict(wall="#6a4a3a", roof="#3a3430", snow=True, lit=True, label="NORTH PASS", tags=["snow", "winter", "railway", "station", "dusk"], what="snowy wooden station at dusk, lit windows")),
    "hangar_grey": (hangar, dict(tags=["day", "airfield", "base"], what="arched metal hangar")),
    "hangar_green": (hangar, dict(wall="#5d6a4a", tags=["day", "airfield", "military"], what="olive arched hangar")),
    "sentry_box_czech": (sentry_box, dict(c1="#1d1d1f", c2="#f2f2f2", roof="#c8302a", tags=["border", "day"], what="striped border sentry box")),
    "sentry_box_red": (sentry_box, dict(c1="#c8302a", c2="#f2f2f2", tags=["border", "palace"], what="red and white sentry box")),
}


# ---------------- street & rail furniture ----------------
def lamp_post(v):
    iron, glow = M(v.get("iron", "#26292d"), 0.45, 0.6), M("#fff3c8", 0.3, emit="#ffd77a", strength=v.get("glow", 3.0))
    P = [lib.cyl(0.18, 0.4, (0, 0, 0.2), iron, seg=12, bevel=0.03), lib.cyl(0.07, 4.0, (0, 0, 2.2), iron, seg=12, bevel=0),
         lib.cyl(0.25, 0.5, (0, 0, 4.45), glow, seg=8, bevel=0.01, r2=0.18), lib.cyl(0.32, 0.2, (0, 0, 4.8), iron, seg=8, bevel=0.02, r2=0.05)]
    return lib.join(P, "lamp")


def pole(v):
    wood = M("#5b4430", 0.85)
    P = [lib.cyl(0.13, 8.0, (0, 0, 4.0), wood, seg=10, bevel=0)]
    for z in (7.3, 6.7):
        P.append(lib.box((2.2, 0.12, 0.12), (0, 0, z), wood, 0.01))
        for x in (-0.9, -0.3, 0.3, 0.9):
            P.append(lib.cyl(0.05, 0.15, (x, 0, z + 0.12), M("#e8e6df", 0.4), seg=8, bevel=0))
    return lib.join(P, "pole")


def traffic_light(v):
    d = M("#26292d", 0.5, 0.3)
    P = [lib.cyl(0.08, 3.2, (0, 0, 1.6), d, seg=10, bevel=0), lib.box((0.35, 0.3, 1.0), (0, 0, 3.6), d, 0.05)]
    for z, c, on in ((3.92, "#ff3020", v["on"] == "red"), (3.6, "#ffb020", v["on"] == "amber"), (3.28, "#30e060", v["on"] == "green")):
        P.append(lib.cyl(0.11, 0.06, (0, -0.16, z), M(c, 0.3, emit=c if on else None, strength=4.0) if on else M("#3a3a3a", 0.4), rot=R90X, seg=16, bevel=0))
    return lib.join(P, "tlight")


def bench(v):
    wood, iron = M(v.get("wood", "#8a5a34"), 0.8), M("#2a2c2f", 0.5, 0.4)
    P = [lib.box((1.8, 0.12, 0.05), (0, -0.15 + i * 0.16, 0.45), wood, 0.01) for i in range(3)]
    P += [lib.box((1.8, 0.05, 0.12), (0, 0.27, 0.6 + i * 0.16), wood, 0.01) for i in range(2)]
    for x in (-0.75, 0.75):
        P.append(lib.box((0.06, 0.5, 0.45), (x, 0, 0.22), iron, 0.01))
        P.append(lib.box((0.06, 0.06, 0.5), (x, 0.27, 0.7), iron, 0.0))
    return lib.join(P, "bench")


def barrier(v):
    post = M("#3a3a3c", 0.6)
    P = [lib.box((0.3, 0.3, 1.1), (0, 0, 0.55), post, 0.03)]
    for i in range(8):
        P.append(lib.box((0.5, 0.12, 0.12), (0.4 + i * 0.5, 0, 1.0), M(v["c1"] if i % 2 == 0 else v["c2"], 0.5), 0.02))
    return lib.join(P, "barrier")


def flagpole(v):
    P = [lib.cyl(0.05, 6.0, (0, 0, 3.0), M("#d8d8d8", 0.3, 0.8), seg=10, bevel=0), lib.sphere(0.09, (0, 0, 6.05), M("#c9a44a", 0.3, 0.8), 10, 6)]
    cols = v["cols"]
    n = len(cols)
    for i, c in enumerate(cols):
        if v.get("vertical"):
            P.append(lib.box((1.5 / n, 0.03, 1.0), (0.1 + 0.75 / n + i * 1.5 / n, 0, 5.4), M(c, 0.7), 0.0))
        else:
            P.append(lib.box((1.5, 0.03, 1.0 / n), (0.85, 0, 5.9 - 0.5 / n - i * 1.0 / n), M(c, 0.7), 0.0))
    return lib.join(P, "flag")


def fence(v):
    wood = M(v.get("color", "#8a6238"), 0.85)
    P = []
    if v["kind"] == "picket":
        for i in range(10):
            P.append(lib.box((0.12, 0.04, 1.0), (-2.25 + i * 0.5, 0, 0.5), wood, 0.01))
            P.append(lib.cyl(0.085, 0.04, (-2.25 + i * 0.5, 0, 1.0), wood, rot=R90X, seg=4, bevel=0))
        for z in (0.3, 0.75):
            P.append(lib.box((5.0, 0.04, 0.1), (0, 0.04, z), wood, 0.01))
    elif v["kind"] == "rail":
        for x in (-2.4, 0, 2.4):
            P.append(lib.box((0.15, 0.15, 1.2), (x, 0, 0.6), wood, 0.02))
        for z in (0.45, 0.95):
            P.append(lib.box((5.0, 0.08, 0.12), (0, 0, z), wood, 0.02))
    else:  # barbed wire on posts
        for x in (-2.4, 0, 2.4):
            P.append(lib.box((0.12, 0.12, 1.8), (x, 0, 0.9), wood, 0.02))
        wire = M("#5a5a5a", 0.4, 0.7)
        for z in (0.4, 0.8, 1.2, 1.6):
            P.append(lib.rod((-2.5, 0, z), (2.5, 0, z + 0.02), 0.012, wire, seg=4))
            for k in range(12):
                P.append(lib.box((0.05, 0.05, 0.05), (-2.3 + k * 0.42, 0, z), wire, 0.0))
    return lib.join(P, "fence")


def track(v):
    """railway track 8 m (reel r1): low gravel shoulder, weathered sleepers, I-section steel rails on tie plates.
    Rail top at 0.40 m: put trains at y 0.4 on it."""
    L = v.get("len", 8.0)
    rnd = random.Random(v.get("seed", 31))
    wood = [M(c, 0.85) for c in ("#5b4430", "#4e3a2a", "#665038")]
    steel, rust = M("#9a9ca0", 0.28, 0.9), M("#6a4a36", 0.75, 0.3)
    bal = M(v.get("ballast", "#6e6a62"), 0.95)
    b = lib.Bm()
    # shoulder: trapezoid prism along X (top 3.0 m, base 4.2 m, 0.2 m high)
    v0 = [b.bm.verts.new(p) for x in (-L / 2, L / 2) for p in ((x, -2.1, 0), (x, -1.5, 0.2), (x, 1.5, 0.2), (x, 2.1, 0))]
    for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (0, 4, 7, 3)):
        b.bm.faces.new([v0[i] for i in f])
    for f in b.bm.faces:
        f.material_index = b._mi(bal)
    # stones scattered on the shoulder (break the flat top like real ballast)
    stones = [M(c, 0.9) for c in v.get("stones", ("#5a5650", "#6e6a62", "#4a4642", "#7a7266", "#625a50"))]
    for _ in range(int(L * 110)):
        x, y = rnd.uniform(-L / 2, L / 2), rnd.uniform(-1.95, 1.95)
        z = 0.2 if abs(y) < 1.5 else 0.2 * (2.1 - abs(y)) / 0.6
        b.ico((x, y, z), rnd.uniform(0.04, 0.08), rnd.choice(stones), sub=0, scale=(1, 1, 0.55), rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), 0), smooth=False)
    n = int(L / 0.6)
    for i in range(n):
        x = -L / 2 + 0.3 + i * 0.6 + rnd.uniform(-0.03, 0.03)
        b.cube((x, rnd.uniform(-0.04, 0.04), 0.255), (0.24, 2.4, 0.13), rnd.choice(wood), rot=(0, 0, rnd.uniform(-0.03, 0.03)))
        for y in (-0.72, 0.72):
            b.cube((x, y, 0.325), (0.22, 0.3, 0.02), rust)
    for y in (-0.72, 0.72):   # I-section rail: foot, web, head
        b.cube((0, y, 0.345), (L, 0.13, 0.025), steel)
        b.cube((0, y, 0.37), (L, 0.035, 0.05), steel)
        b.cube((0, y, 0.39), (L, 0.07, 0.025), steel)
    if v.get("snow"):
        sn = M("#eef2f7", 0.7)
        for _ in range(int(L * 6)):
            b.uvs((rnd.uniform(-L / 2, L / 2), rnd.choice((-1, 1)) * rnd.uniform(1.0, 1.9), 0.22), rnd.uniform(0.25, 0.45), sn, seg=10, rings=5, scale=(1.6, 1, 0.35))
    return b.obj("track")


def signal(v):
    iron = M("#2a2c2f", 0.5, 0.4)
    P = [lib.cyl(0.08, 5.0, (0, 0, 2.5), iron, seg=10, bevel=0), lib.box((1.2, 0.08, 0.25), (0.5, 0, 4.5), M("#c8302a", 0.5), 0.02),
         lib.cyl(0.12, 0.08, (0, -0.06, 4.1), M("#30e060", 0.3, emit="#30e060", strength=4), rot=R90X, seg=14, bevel=0)]
    return lib.join(P, "signal")


def mailbox(v):
    m = M(v["color"], 0.5)
    return lib.join([lib.cyl(0.06, 1.0, (0, 0, 0.5), M("#2a2c2f", 0.5), seg=8, bevel=0), lib.box((0.45, 0.35, 0.5), (0, 0, 1.2), m, 0.08),
                     lib.cyl(0.175, 0.45, (0, 0, 1.45), m, rot=R90Y, seg=16, bevel=0.02)], "mailbox")


def hydrant(v):
    m = M(v.get("color", "#c8302a"), 0.5)
    return lib.join([lib.cyl(0.16, 0.6, (0, 0, 0.3), m, seg=16, bevel=0.03), lib.sphere(0.17, (0, 0, 0.62), m, 16, 8),
                     lib.cyl(0.07, 0.42, (0, 0, 0.42), m, rot=R90X, seg=12, bevel=0.02), lib.cyl(0.21, 0.08, (0, 0, 0.05), m, seg=16, bevel=0.02)], "hydrant")


def bunting(v):
    rope = M("#d8d2c4", 0.8)
    P = [lib.rod((-3, 0, 3.0), (3, 0, 3.0), 0.015, rope, seg=4)]
    for i in range(14):
        x = -2.8 + i * 0.43
        P.append(lib.mesh_from([(x - 0.17, 0, 3.0), (x + 0.17, 0, 3.0), (x, 0, 2.6)], [(0, 1, 2)], M(v["cols"][i % len(v["cols"])], 0.6), "pennant"))
    return lib.join(P, "bunting")


STREET = {
    "lamp_post_iron": (lamp_post, dict(tags=["night", "town", "street", "dusk"], what="classic iron street lamp, warm glow")),
    "lamp_post_green": (lamp_post, dict(iron="#2f4f3a", glow=1.0, tags=["day", "park", "town"], what="green park lamp post")),
    "telegraph_pole": (pole, dict(tags=["day", "countryside", "railway", "border"], what="wooden telegraph pole with two cross-arms")),
    "traffic_light_red": (traffic_light, dict(on="red", tags=["city", "town", "night"], what="traffic light on red")),
    "traffic_light_green": (traffic_light, dict(on="green", tags=["city", "town", "day"], what="traffic light on green")),
    "bench_wood": (bench, dict(tags=["day", "park", "station", "town"], what="wooden park bench, iron legs")),
    "bench_green": (bench, dict(wood="#3f6b4a", tags=["day", "station"], what="green station bench")),
    "border_barrier_red": (barrier, dict(c1="#c8302a", c2="#f2f2f2", tags=["border", "day", "checkpoint"], what="red and white striped border boom barrier")),
    "border_barrier_black": (barrier, dict(c1="#1d1d1f", c2="#f2f2f2", tags=["border", "rail"], what="black and white boom barrier")),
    "flag_czech": (flagpole, dict(cols=["#ffffff", "#d7141a"], tags=["border", "day"], what="flag pole with a white-red flag")),
    "flag_tricolour_v": (flagpole, dict(cols=["#1d3f8c", "#ffffff", "#c8202a"], vertical=True, tags=["day", "france"], what="flag pole, blue-white-red vertical tricolour")),
    "flag_tricolour_h": (flagpole, dict(cols=["#c8202a", "#ffffff", "#1d3f8c"], tags=["day", "netherlands"], what="flag pole, red-white-blue horizontal flag")),
    "flag_saffron": (flagpole, dict(cols=["#ff9933", "#ffffff", "#138808"], tags=["day", "india"], what="flag pole, saffron-white-green flag")),
    "fence_picket_white": (fence, dict(kind="picket", color="#f1efe8", tags=["day", "town", "garden"], what="white picket fence, 5 m")),
    "fence_rail_wood": (fence, dict(kind="rail", tags=["day", "farm", "countryside"], what="wooden rail fence, 5 m")),
    "fence_barbed": (fence, dict(kind="barbed", tags=["camp", "border", "trench", "night"], what="barbed wire fence on wooden posts, 5 m")),
    "rail_track": (track, dict(ballast="#57534c", tags=["day", "railway", "countryside"], what="railway track segment 8 m, sleepers on ballast")),
    "rail_track_snow": (track, dict(snow=True, ballast="#8a8680", tags=["snow", "winter", "railway"], what="snowy railway track segment 8 m")),
    "rail_signal": (signal, dict(tags=["railway", "day", "night"], what="railway semaphore signal with green light")),
    "mailbox_red": (mailbox, dict(color="#c8302a", tags=["day", "town"], what="red mailbox on a post")),
    "mailbox_blue": (mailbox, dict(color="#2c5ea8", tags=["day", "town"], what="blue mailbox on a post")),
    "hydrant_red": (hydrant, dict(tags=["day", "city", "town"], what="red fire hydrant")),
    "bunting_party": (bunting, dict(cols=["#d22e2a", "#ffffff", "#2c5ea8", "#f1c232"], tags=["day", "race", "fair", "festival"], what="string of triangle party flags 6 m")),
    "bunting_india": (bunting, dict(cols=["#ff9933", "#ffffff", "#138808"], tags=["day", "festival", "india"], what="saffron-white-green bunting 6 m")),
}

FAMILIES = {"nature": NATURE, "buildings": BUILDINGS, "street": STREET}
WORDS = {"hill": ["hill", "hills", "forest", "woods", "pahadi"], "treeline": ["trees", "forest", "woods", "jungle"], "pine": ["pine", "tree", "forest", "fir", "jungle"], "tree": ["tree", "trees", "ped", "forest"], "bush": ["bush", "shrub", "jhaadi"],
         "rock": ["rock", "stone", "boulder", "pathar"], "mound": ["mound", "heap", "pile", "snow", "dirt"], "mountain": ["mountain", "mountains", "hills", "pahad"],
         "cloud": ["cloud", "clouds", "badal", "sky"], "grass": ["grass", "ghaas", "field"], "house": ["house", "home", "building", "ghar"],
         "town": ["town hall", "hall", "clock tower", "city hall"], "supermarket": ["supermarket", "store", "shop"], "shop": ["shop", "store", "market", "bar", "dukaan"],
         "cabin": ["cabin", "hut", "lodge"], "barracks": ["barracks", "hut", "camp", "prison camp"], "watchtower": ["tower", "watchtower", "guard tower"],
         "hangar": ["hangar", "shed", "airfield"], "sentry": ["sentry box", "guard post", "checkpoint"], "lamp": ["lamp", "street light", "lamppost"],
         "telegraph": ["pole", "telegraph", "wires"], "traffic": ["traffic light", "signal"], "bench": ["bench"], "border": ["barrier", "border", "checkpoint", "boom"],
         "flag": ["flag", "jhanda"], "fence": ["fence", "wire", "barbed wire"], "rail": ["track", "tracks", "railway", "rail", "signal"], "station": ["station", "depot", "railway station", "platform"], "mailbox": ["mailbox", "letter box", "post"],
         "hydrant": ["hydrant"], "bunting": ["flags", "bunting", "decorations"]}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    fams = a[a.index("--family") + 1].split(",") if "--family" in a else list(FAMILIES)
    for fam in fams:
        recs = []
        for vid, (build, v) in FAMILIES[fam].items():
            if only and vid not in only:
                continue
            lib.reset()
            o = build(v)
            words = WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
