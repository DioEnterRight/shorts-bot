"""ROAD family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_road.py -- [--only ids] [--preview DIR]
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


# ---------------- road ----------------
def car(v):
    body, dark, glass = M(v["body"], 0.32, 0.25), M(**DARK), M(**GLASS)
    L, W, H = v.get("len", 3.6), v.get("wid", 1.75), v.get("h", 1.45)
    lamp, tail = M("#fff6d8", 0.2, emit="#ffe9a8", strength=3.0), M("#7a1010", 0.3, emit="#ff3020", strength=1.5)
    P = [lib.box((L, W, H * 0.45), (0, 0, 0.35 + H * 0.22), body, 0.14)]
    cl, cx = L * v.get("cab", 0.55), v.get("cab_x", -0.1)
    P.append(lib.box((cl, W * 0.9, H * 0.42), (cx, 0, 0.35 + H * 0.45 + H * 0.2), body, 0.14))
    P.append(lib.box((cl * 0.96, W * 0.92, H * 0.3), (cx, 0, 0.35 + H * 0.45 + H * 0.2), glass, 0.08))
    for x in (L * 0.32, -L * 0.32):
        for y in (-1, 1):
            P.append(lib.cyl(0.34, 0.26, (x, y * W * 0.45, 0.34), dark, rot=R90X, seg=24, bevel=0.04))
            P.append(lib.cyl(0.18, 0.28, (x, y * W * 0.45, 0.34), M("#c7c9cc", 0.3, 0.8), rot=R90X, seg=16, bevel=0.02))
    for y in (-1, 1):
        P.append(lib.sphere(0.12, (L / 2 - 0.02, y * W * 0.33, 0.7), lamp, 12, 6, scale=(0.5, 1, 1)))
        P.append(lib.box((0.04, 0.22, 0.12), (-L / 2, y * W * 0.35, 0.7), tail, 0.01))
    P.append(lib.box((0.12, W * 1.02, 0.14), (L / 2, 0, 0.42), dark, 0.05))
    P.append(lib.box((0.12, W * 1.02, 0.14), (-L / 2, 0, 0.42), dark, 0.05))
    if v.get("sign"):
        P.append(lib.box((0.5, 0.18, 0.18), (cx, 0, 0.35 + H * 0.88 + 0.1), M("#ffe066", 0.3, emit="#ffd23a", strength=1.2), 0.04))
    if v.get("siren"):
        P.append(lib.box((0.25, 0.4, 0.12), (cx, -0.22, 0.35 + H * 0.88 + 0.07), M("#2050ff", 0.3, emit="#3060ff", strength=3), 0.04))
        P.append(lib.box((0.25, 0.4, 0.12), (cx, 0.22, 0.35 + H * 0.88 + 0.07), M("#ff2020", 0.3, emit="#ff3030", strength=3), 0.04))
    if v.get("stripe"):
        P.append(lib.box((L * 0.98, W * 1.01, 0.12), (0, 0, 0.62), M(v["stripe"], 0.4), 0.03))
    return lib.join(P, "car")


def bus(v):
    body, dark, glass = M(v["body"], 0.35, 0.2), M(**DARK), M(**GLASS)
    P = [lib.box((9.0, 2.4, 2.5), (0, 0, 1.65), body, 0.18), lib.box((8.7, 2.43, 0.8), (0, 0, 2.15), glass, 0.05),
         lib.box((9.05, 2.42, 0.3), (0, 0, 0.6), M("#eeeeee", 0.4), 0.05), lib.box((0.05, 2.0, 1.2), (4.5, 0, 1.9), glass, 0.02)]
    for x in (3.0, -3.0):
        for y in (-1.15, 1.15):
            P.append(lib.cyl(0.48, 0.32, (x, y, 0.48), dark, rot=R90X, seg=24, bevel=0.04))
    P.append(text(v.get("label", "12 CENTRUM"), (4.53, 0, 2.95), (math.pi / 2, 0, math.pi / 2), 0.28, M("#ffd23a", 0.3, emit="#ffc020", strength=2), 0.005))
    return lib.join(P, "bus")


def bicycle(v):
    m, dark = M(v["body"], 0.4, 0.4), M(**DARK)
    P = []
    for x in (-0.55, 0.55):
        P.append(lib.torus(0.33, 0.025, (x, 0, 0.36), dark, rot=R90X, seg=28, mseg=6))
    for a, b in (((-0.55, 0, 0.36), (0, 0, 0.4)), ((0, 0, 0.4), (0.45, 0, 0.85)), ((-0.1, 0, 0.85), (0.45, 0, 0.85)),
                 ((-0.55, 0, 0.36), (-0.1, 0, 0.85)), ((0, 0, 0.4), (-0.1, 0, 0.85)), ((0.55, 0, 0.36), (0.45, 0, 0.95))):
        P.append(lib.rod(a, b, 0.022, m))
    P.append(lib.box((0.22, 0.1, 0.05), (-0.12, 0, 0.92), dark, 0.02))
    P.append(lib.rod((0.45, -0.25, 0.97), (0.45, 0.25, 0.97), 0.018, dark))
    if v.get("basket"):
        P.append(lib.box((0.3, 0.35, 0.22), (0.62, 0, 0.85), M("#b5874a", 0.8), 0.03))
    return lib.join(P, "bike")


ROAD = {
    "car_hatch_red": (car, dict(body="#d0302b", len=3.4, tags=["day", "town", "street"], what="small red hatchback car")),
    "car_hatch_teal": (car, dict(body="#2aa3b0", len=3.4, tags=["day", "town", "golden"], what="teal hatchback car")),
    "car_sedan_blue": (car, dict(body="#3c63b8", len=4.3, cab=0.5, tags=["day", "city", "night"], what="blue sedan car")),
    "car_taxi_yellow": (car, dict(body="#f1c232", len=4.2, cab=0.5, sign=True, stripe="#1b1b1b", tags=["city", "night", "day"], what="yellow taxi with roof sign")),
    "car_police": (car, dict(body="#f3f4f6", len=4.3, cab=0.5, siren=True, stripe="#1d3f8c", tags=["city", "night", "chase"], what="white police car, blue stripe, siren lights")),
    "car_vintage_red": (car, dict(body="#8e1f22", len=4.0, cab=0.42, cab_x=-0.4, h=1.6, tags=["snow", "town", "1940s"], what="1930s-40s rounded red car")),
    "van_white": (car, dict(body="#f1f1ee", len=4.6, cab=0.85, cab_x=-0.2, h=2.1, tags=["day", "town", "delivery"], what="white delivery van")),
    "van_yellow": (car, dict(body="#f2b632", len=4.6, cab=0.85, cab_x=-0.2, h=2.1, stripe="#2a2a2a", tags=["day", "construction"], what="yellow work van")),
    "bus_red": (bus, dict(body="#c9302c", tags=["day", "town", "city"], what="red city bus with lit destination sign")),
    "bus_blue": (bus, dict(body="#2c5ea8", label="SCHOOL", tags=["day", "town"], what="blue bus")),
    "bike_black": (bicycle, dict(body="#1f1f22", tags=["day", "town"], what="black city bicycle")),
    "bike_basket": (bicycle, dict(body="#3a7d5a", basket=True, tags=["day", "town", "golden"], what="green bicycle with a front basket")),
}


FAMILIES = {"road": ROAD}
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
