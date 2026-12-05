"""AIR family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_air.py -- [--only ids] [--preview DIR]
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import lib  # noqa: E402

M = lib.mat
R90X, R90Y = (math.pi / 2, 0, 0), (0, math.pi / 2, 0)
DARK, STEEL, GLASS = dict(color="#24262a", rough=0.6, metal=0.3), dict(color="#b9bcc0", rough=0.3, metal=0.9), dict(color="#1e2b38", rough=0.12, metal=0.2)


def text(s, loc, rot, size, m, ext=0.01):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.object
    t.data.body, t.data.size, t.data.extrude, t.data.align_x = s, size, ext, "CENTER"
    bpy.ops.object.convert(target="MESH")
    t.data.materials.append(m)
    return t


# ---------------- air ----------------
def biplane(v):
    body, wing, dark = M(v["body"], 0.55, 0.05), M(v["wing"], 0.6), M(**DARK)
    wood = M("#7a5230", 0.6)
    P = [lib.cyl(0.55, 3.6, (0, 0, 1.6), body, rot=R90Y, seg=24, bevel=0.03, r2=0.18)]
    P[0].rotation_euler = (0, -math.pi / 2, 0)  # wide end forward (+X)
    P.append(lib.cyl(0.6, 0.55, (1.95, 0, 1.6), M(v.get("cowl", "#c8c9cc"), 0.3, 0.7), rot=R90Y, seg=24, bevel=0.03))
    P.append(lib.sphere(0.16, (2.3, 0, 1.6), dark, 12, 6))
    for a in (0, math.pi):
        b = lib.box((0.06, 0.18, 1.45), (2.34, 0, 1.6), wood, 0.02)
        b.rotation_euler = (a + 0.3, 0, 0)
        P.append(b)
    span = v.get("span", 8.0)
    levels = v.get("wings", 2)
    zs = [1.15, 2.45] if levels == 2 else [1.1, 1.85, 2.6]
    for z in zs:
        P.append(lib.box((1.3, span * (0.92 if z == zs[0] else 1.0), 0.1), (1.0, 0, z), wing, 0.05))
        for y in (-1, 1):
            P.append(lib.cyl(0.42, 0.03, (1.0, y * span * 0.4, z + 0.06), M("#ffffff", 0.5), seg=20, bevel=0))
            P.append(lib.cyl(0.3, 0.035, (1.0, y * span * 0.4, z + 0.065), M(v["roundel"][1], 0.5), seg=20, bevel=0))
            P.append(lib.cyl(0.15, 0.04, (1.0, y * span * 0.4, z + 0.07), M(v["roundel"][0], 0.5), seg=16, bevel=0))
    for y in (-1, 1):
        for x in (0.55, 1.45):
            P.append(lib.rod((x, y * span * 0.33, zs[0]), (x, y * span * 0.33, zs[-1]), 0.03, wood))
        P.append(lib.rod((0.55, y * span * 0.33, zs[0]), (1.45, y * span * 0.33, zs[-1]), 0.008, dark))
    P.append(lib.box((0.9, 2.6, 0.07), (-1.6, 0, 1.75), wing, 0.03))
    P.append(lib.box((0.8, 0.07, 0.75), (-1.65, 0, 2.1), M(v.get("tail", v["body"]), 0.6), 0.03))
    P.append(lib.cyl(0.32, 0.25, (0.5, 0, 2.05), dark, seg=20, bevel=0.03))  # cockpit ring
    for y in (-0.55, 0.55):
        P.append(lib.rod((1.2, y * 0.6, 1.1), (1.2, y, 0.38), 0.035, dark))
        P += lib.wheel(0.36, 0.12, (1.2, y, 0.36), dark, M("#c8c9cc", 0.3, 0.7), spokes=8, rim=dark)
    P.append(lib.rod((-1.6, 0, 1.4), (-1.85, 0, 0.1), 0.03, dark))
    return lib.join(P, "plane")


def capsule(v):
    shell, dark = M(v["body"], 0.5, 0.3), M(**DARK)
    P = [lib.sphere(1.25, (0, 0, 1.25), shell, 32, 16)]
    P.append(lib.cyl(0.42, 0.12, (1.2, 0, 1.4), M("#c9a44a", 0.3, 0.8), rot=R90Y, seg=24, bevel=0.02))
    P.append(lib.cyl(0.33, 0.13, (1.21, 0, 1.4), M(**GLASS), rot=R90Y, seg=24, bevel=0))
    for z, rr in ((0.6, 1.08), (1.25, 1.255), (1.9, 1.08)):
        P.append(lib.torus(rr, 0.035, (0, 0, z), dark, seg=40, mseg=6))
    P.append(lib.rod((0, 0, 2.5), (0, 0, 3.0), 0.02, dark))
    if v.get("scorched"):
        P.append(lib.sphere(1.27, (0, 0, 1.1), M("#3a2e26", 0.9), 32, 16, scale=(1, 1, 0.5)))
    return lib.join(P, "capsule")


def rocket(v):
    w, red = M(v["body"], 0.4, 0.2), M(v["trim"], 0.5)
    P = [lib.cyl(0.8, 8.0, (0, 0, 5.0), w, seg=28, bevel=0.03), lib.cyl(0.8, 2.2, (0, 0, 10.1), red, seg=28, bevel=0.02, r2=0.05)]
    for a in range(0, 360, 90):
        r = math.radians(a)
        f = lib.box((0.08, 1.4, 2.0), (math.cos(r) * 1.1, math.sin(r) * 1.1, 1.6), red, 0.03)
        f.rotation_euler = (0, 0, r + math.pi / 2)
        P.append(f)
    P.append(lib.cyl(0.6, 0.8, (0, 0, 0.6), M(**DARK), seg=20, bevel=0.02, r2=0.75))
    for z in (3.0, 6.5):
        P.append(lib.cyl(0.815, 0.25, (0, 0, z), red, seg=28, bevel=0.01))
    return lib.join(P, "rocket")


def heli(v):
    b, dark = M(v["body"], 0.45, 0.1), M(**DARK)
    P = [lib.sphere(1.1, (0, 0, 1.6), b, 28, 14, scale=(1.4, 0.95, 0.95)), lib.sphere(0.95, (0.55, 0, 1.75), M(**GLASS), 24, 12, scale=(1.0, 0.85, 0.8)),
         lib.cyl(0.18, 3.6, (-2.6, 0, 1.85), b, rot=R90Y, seg=16, bevel=0.02, r2=0.1), lib.box((0.5, 0.06, 0.9), (-4.4, 0, 2.15), b, 0.03),
         lib.cyl(0.12, 0.4, (0, 0, 2.75), dark, seg=12, bevel=0.01)]
    for a in (0, 90):
        bl = lib.box((7.0, 0.22, 0.04), (0, 0, 2.95), dark, 0.01)
        bl.rotation_euler = (0, 0, math.radians(a + 15))
        P.append(bl)
    for y in (-0.8, 0.8):
        P.append(lib.box((2.4, 0.08, 0.08), (0.1, y, 0.12), dark, 0.02))
        P.append(lib.rod((0.6, y, 0.12), (0.4, y * 0.6, 0.9), 0.035, dark))
        P.append(lib.rod((-0.4, y, 0.12), (-0.5, y * 0.6, 0.9), 0.035, dark))
    return lib.join(P, "heli")


def bomber(v):
    b, dark = M(v["body"], 0.4, 0.4), M(**DARK)
    P = [lib.cyl(0.75, 11.0, (0, 0, 2.2), b, rot=R90Y, seg=24, bevel=0.03), lib.sphere(0.75, (5.5, 0, 2.2), b, 24, 12, scale=(1.3, 1, 1)),
         lib.box((3.0, 18.0, 0.22), (0.5, 0, 2.6), b, 0.08), lib.box((1.4, 5.0, 0.12), (-5.0, 0, 2.6), b, 0.05),
         lib.box((1.6, 0.12, 2.0), (-5.2, 0, 3.4), b, 0.05), lib.box((0.9, 1.0, 0.25), (5.2, 0, 2.75), M(**GLASS), 0.08)]
    for y in (-6.5, -3.5, 3.5, 6.5):
        P.append(lib.cyl(0.32, 1.6, (0.9, y, 2.2), dark, rot=R90Y, seg=16, bevel=0.02))
    P.append(text(v.get("mark", "U.S. AIR FORCE"), (0, -0.76, 2.2), (math.pi / 2, 0, 0), 0.38, M("#1c2a5a", 0.5), 0.005))
    return lib.join(P, "bomber")


AIR = {
    "plane_triplane_red": (biplane, dict(body="#b8211d", wing="#c4241f", cowl="#d8d8d8", wings=3, span=7.2, roundel=("#000000", "#ffffff"),
                                         tags=["day", "sky", "golden"], what="red WW1 triplane (the Red Baron's), three red wings")),
    "plane_biplane_green": (biplane, dict(body="#5a6534", wing="#6c7640", roundel=("#c8202a", "#1d3f8c"), tags=["day", "sky", "airfield"],
                                          what="olive British biplane with red-white-blue roundels")),
    "plane_biplane_tan": (biplane, dict(body="#b59f6e", wing="#c4b07c", roundel=("#c8202a", "#1d3f8c"), tail="#1d3f8c", tags=["day", "sky", "sunset"],
                                        what="tan French biplane, tricolour roundels")),
    "plane_biplane_blue": (biplane, dict(body="#2d4f86", wing="#e7d9a8", roundel=("#ffffff", "#c8202a"), tags=["day", "sky", "airshow"],
                                         what="blue and cream biplane")),
    "capsule_vostok": (capsule, dict(body="#4f6a4e", tags=["space", "snow", "orbit"], what="round green space capsule with a porthole")),
    "capsule_scorched": (capsule, dict(body="#5a5f60", scorched=True, tags=["snow", "landing", "field"], what="landed capsule, scorched heat shield")),
    "rocket_white_red": (rocket, dict(body="#eef0f2", trim="#c42a22", tags=["launch", "space", "day"], what="white and red space rocket with fins")),
    "heli_red_white": (heli, dict(body="#d3352b", tags=["snow", "rescue", "day"], what="red rescue helicopter")),
    "bomber_silver": (bomber, dict(body="#c9cdd2", tags=["sky", "day", "airfield"], what="big silver four-engine bomber, US AIR FORCE")),
}


FAMILIES = {"air": AIR}
WORDS = {"tank": ["tank", "tanks", "panzer", "armour", "armored"], "plane": ["plane", "aeroplane", "airplane", "biplane", "triplane", "aircraft", "fighter", "jahaz"],
         "car": ["car", "cars", "gaadi", "automobile", "taxi", "police"], "van": ["van", "truck", "delivery"], "bus": ["bus", "coach"],
         "bike": ["bicycle", "bike", "cycle", "saikil"], "boat": ["boat", "boats", "naav", "fishing"], "warship": ["ship", "warship", "navy", "destroyer", "fleet"],
         "buoy": ["buoy", "marker"], "capsule": ["capsule", "spaceship", "space"], "rocket": ["rocket", "launch"], "heli": ["helicopter", "chopper"],
         "bomber": ["bomber", "plane", "aircraft"], "czech": ["hedgehog", "barrier", "obstacle"], "field": ["cannon", "gun", "artillery"]}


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
            words = v.get("words") or WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
