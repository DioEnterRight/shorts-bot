"""NATURE family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_nature.py -- [--only ids] [--preview DIR]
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


FAMILIES = {"nature": NATURE}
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
    fams = list(FAMILIES)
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
