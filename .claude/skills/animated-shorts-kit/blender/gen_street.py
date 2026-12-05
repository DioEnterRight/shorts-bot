"""STREET family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_street.py -- [--only ids] [--preview DIR]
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


FAMILIES = {"street": STREET}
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
