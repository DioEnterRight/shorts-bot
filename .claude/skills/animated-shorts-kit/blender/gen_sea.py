"""SEA family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_sea.py -- [--only ids] [--preview DIR]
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


# ---------------- sea ----------------
def boat(v):
    """open wooden hull (bowl), inner floor, gunwale rim, thwart seats; optional wheelhouse + mast, oars"""
    hull, trim, wood = M(v["hull"], 0.55), M(v.get("trim", "#f1efe8"), 0.5), M("#8a6038", 0.75)
    L, B = v.get("len", 4.0), v.get("beam", 0.9)
    P = [lib.shell((L / 2, B, 0.6), (0, 0, 0.62), hull, thick=0.06),
         lib.torus(1.0, 0.05, (0, 0, 0.62), trim, seg=40, mseg=6)]
    P[-1].scale = (L / 2, B, 1)
    P.append(lib.sphere(1.0, (0, 0, 0.3), wood, 24, 8, scale=(L / 2 * 0.8, B * 0.75, 0.05)))
    for x in (-L * 0.22, L * 0.12):
        P.append(lib.box((0.28, B * 1.7, 0.06), (x, 0, 0.5), wood, 0.02))
    if v.get("cabin"):
        P.append(lib.box((1.4, 1.2, 1.0), (-0.3, 0, 0.95), trim, 0.06))
        P.append(lib.box((1.5, 1.35, 0.1), (-0.3, 0, 1.5), M(v["hull"], 0.5), 0.04))
        P.append(lib.box((0.05, 0.9, 0.4), (0.41, 0, 1.1), M(**GLASS), 0.0))
        P.append(lib.rod((0.9, 0, 0.4), (0.9, 0, 2.8), 0.04, wood))
    if v.get("oars"):
        for y in (-1, 1):
            P.append(lib.rod((0, y * B * 0.7, 0.7), (0.5, y * (B + 1.0), 0.25), 0.03, wood))
    return lib.join(P, "boat")


def warship(v):
    g, dark = M(v["hull"], 0.55, 0.2), M(**DARK)
    P = [lib.box((16, 2.8, 1.6), (0, 0, 0.8), g, 0.2), lib.box((3.0, 2.8, 1.5), (8.5, 0, 0.9), g, 0.2),
         lib.box((4.5, 2.0, 1.5), (-1, 0, 2.3), g, 0.1), lib.box((2.0, 1.6, 1.2), (-1.5, 0, 3.6), g, 0.1),
         lib.cyl(0.45, 1.6, (1.4, 0, 3.4), g, seg=16, bevel=0.03), lib.rod((-1.5, 0, 4.2), (-1.5, 0, 7.0), 0.06, dark),
         lib.box((16.2, 2.85, 0.18), (0, 0, 0.25), M("#7a2a24", 0.7), 0.03)]
    for x in (4.5, -5.5):
        P.append(lib.cyl(0.8, 0.6, (x, 0, 1.9), g, seg=20, bevel=0.05))
        P.append(lib.cyl(0.09, 2.6, (x + (1.4 if x > 0 else -1.4), 0, 2.0), dark, rot=R90Y, seg=12, bevel=0))
    return lib.join(P, "ship")


def buoy(v):
    m = M(v["color"], 0.5)
    P = [lib.cyl(0.45, 0.9, (0, 0, 0.45), m, seg=20, bevel=0.06), lib.cyl(0.3, 0.2, (0, 0, 0.95), M("#f4f4f4", 0.5), seg=20, bevel=0.03),
         lib.cyl(0.08, 1.0, (0, 0, 1.5), M(**DARK), seg=10, bevel=0), lib.box((0.5, 0.04, 0.35), (0.25, 0, 1.85), M(v.get("flag", "#f1c232"), 0.6), 0.0)]
    return lib.join(P, "buoy")


SEA = {
    "boat_row_white": (boat, dict(hull="#e8e4da", trim="#2b5c8a", oars=True, tags=["day", "sea", "harbour"], what="small white rowing boat with oars")),
    "boat_row_red": (boat, dict(hull="#b8352c", trim="#f1efe8", oars=True, tags=["day", "lake", "sea"], what="red rowing boat")),
    "boat_fishing_blue": (boat, dict(hull="#2f5f9a", len=6.5, beam=1.2, cabin=True, tags=["day", "sea", "harbour", "golden"], what="blue fishing boat with a little wheelhouse")),
    "boat_fishing_green": (boat, dict(hull="#3b6b4a", len=6.5, beam=1.2, cabin=True, trim="#e8d9b0", tags=["day", "sea"], what="green fishing boat")),
    "warship_grey": (warship, dict(hull="#7d858c", tags=["sea", "day", "fleet"], what="grey navy ship with two gun turrets")),
    "warship_dark": (warship, dict(hull="#5a6168", tags=["sea", "dusk", "night", "fleet"], what="dark grey destroyer")),
    "buoy_red": (buoy, dict(color="#c8302a", tags=["sea", "day"], what="red buoy with a little yellow flag")),
    "buoy_yellow": (buoy, dict(color="#f0c030", flag="#c8302a", tags=["sea", "day"], what="yellow marker buoy")),
}


FAMILIES = {"sea": SEA}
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
