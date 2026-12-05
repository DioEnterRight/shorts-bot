"""MILITARY family (split from gen_vehicles.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_military.py -- [--only ids] [--preview DIR]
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


# ---------------- military ----------------
def tank(v):
    body, dark, track = M(v["body"], 0.65, 0.15), M(**DARK), M("#2a2b2d", 0.85, 0.2)
    L, W = v.get("len", 5.6), v.get("wid", 2.9)
    P = [lib.box((L * 0.78, W * 0.62, 0.75), (0, 0, 1.05), body, 0.06),
         lib.box((L * 0.9, W, 0.12), (0, 0, 1.38), body, 0.03)]
    f = lib.box((0.9, W * 0.62, 0.7), (L * 0.42, 0, 0.98), body, 0.05)
    f.rotation_euler = (0, math.radians(-v.get("slope", 25)), 0)
    P.append(f)
    for y in (-1, 1):  # tracks: belt + road wheels + sprocket + idler + mudguard
        yy = y * (W / 2 - 0.3)
        P.append(lib.box((L * 0.86, 0.5, 0.12), (0, yy, 0.92), track, 0.03))
        P.append(lib.box((L * 0.8, 0.5, 0.1), (0, yy, 0.05), track, 0.03))
        for x in (-L * 0.43, L * 0.43):
            P.append(lib.cyl(0.42, 0.5, (x, yy, 0.47), track, rot=R90X, seg=24, bevel=0.02))
            P.append(lib.cyl(0.3, 0.54, (x, yy, 0.47), dark, rot=R90X, seg=16, bevel=0.01))
        n = v.get("wheels", 6)
        for i in range(n):
            x = -L * 0.33 + i * (L * 0.66) / (n - 1)
            P.append(lib.cyl(0.3, 0.44, (x, yy, 0.36), dark, rot=R90X, seg=20, bevel=0.02))
            P.append(lib.cyl(0.12, 0.48, (x, yy, 0.36), body, rot=R90X, seg=12, bevel=0.01))
        for i in range(3):
            P.append(lib.cyl(0.08, 0.3, (-L * 0.2 + i * L * 0.2, yy, 0.88), dark, rot=R90X, seg=10, bevel=0))
    tz = 1.44 + v.get("tur_h", 0.75) / 2
    if v.get("round_turret"):
        P.append(lib.sphere(1.0, (-0.1, 0, 1.44), body, 28, 12, scale=(1.25, 1.05, 0.62)))
        tz = 1.75
    else:
        P.append(lib.box((v.get("tur_l", 2.3), v.get("tur_w", 2.0), v.get("tur_h", 0.75)), (-0.15, 0, tz), body, 0.08))
    P.append(lib.cyl(0.32, 0.35, (-0.75, 0.35, tz + 0.5), body, seg=20, bevel=0.03))
    P.append(lib.cyl(0.33, 0.06, (-0.75, 0.35, tz + 0.7), dark, seg=20, bevel=0.01))
    gl = v.get("gun", 2.4)
    P.append(lib.cyl(0.22, 0.5, (1.1, 0, tz), body, rot=R90Y, seg=20, bevel=0.02))
    P.append(lib.cyl(0.085, gl, (1.1 + gl / 2, 0, tz), dark, rot=R90Y, seg=16, bevel=0))
    if v.get("brake"):
        P.append(lib.cyl(0.14, 0.32, (1.1 + gl, 0, tz), dark, rot=R90Y, seg=16, bevel=0.02))
    P.append(lib.rod((-1.0, -0.7, tz + 0.3), (-1.15, -0.75, tz + 2.2), 0.012, dark))
    P.append(lib.box((0.9, 0.25, 0.2), (-L * 0.25, W * 0.33, 1.52), M("#6b4a2b", 0.8), 0.03))  # tool box
    P.append(lib.cyl(0.18, 0.9, (-L * 0.42, -W * 0.25, 1.6), dark, rot=R90Y, seg=14, bevel=0.01))  # exhaust / spare
    for pat in v.get("camo", []):
        P.append(lib.sphere(0.5, pat, M(v["camo_col"], 0.7), 12, 6, scale=(1.6, 1.2, 0.12)))
    if v.get("mark"):
        for y in (-1, 1):
            P.append(text(v["mark"], (0.0, y * (W * 0.31 + 0.01), 1.1), (math.pi / 2, 0, 0 if y < 0 else math.pi), 0.45, M("#f2f0ea", 0.6)))
    if v.get("crate"):
        P.append(lib.box((0.9, 0.7, 0.55), (-1.6, 0, 1.75), M("#9a6a3a", 0.8), 0.04))
    return lib.join(P, "tank")


def hedgehog(v):
    """three steel beams crossing at the middle, 120 degrees apart, each tilted 55 degrees (the classic anti-tank hedgehog)"""
    m = M(v.get("color", "#2e2f31"), 0.6, 0.4)
    P, t = [], math.radians(55)
    for k in range(3):
        a = math.radians(120 * k)
        d = (math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t))
        P.append(lib.rod(tuple(-0.95 * x for x in d), tuple(0.95 * x for x in d), 0.065, m, square=True))
    return lib.join(P, "hedgehog")


def field_gun(v):
    g, dark, wood = M(v["body"], 0.6, 0.2), M(**DARK), M("#6b4a2b", 0.8)
    P = [lib.box((0.9, 1.2, 0.9), (0.2, 0, 1.0), g, 0.05), lib.cyl(0.1, 2.4, (1.6, 0, 1.25), dark, rot=R90Y, seg=14, bevel=0.0),
         lib.box((0.12, 1.4, 1.0), (0.75, 0, 1.15), g, 0.03), lib.rod((0, 0, 0.7), (-2.0, 0.4, 0.08), 0.07, g, square=True),
         lib.rod((0, 0, 0.7), (-2.0, -0.4, 0.08), 0.07, g, square=True)]
    for y in (-0.8, 0.8):
        P += lib.wheel(0.62, 0.1, (0.2, y, 0.62), wood, dark, spokes=12, rim=dark)
    return lib.join(P, "gun")


MILITARY = {
    "tank_panzer_grey": (tank, dict(body="#5d6168", mark="4", wheels=8, tags=["day", "countryside", "border", "autumn"], what="grey WW2 medium tank, short gun, number on side")),
    "tank_t34_green": (tank, dict(body="#4f5b34", round_turret=True, slope=40, gun=2.8, mark="4", tags=["day", "snow", "battle", "factory"], what="green Soviet tank, round turret, sloped front")),
    "tank_tiger_camo": (tank, dict(body="#b59b62", camo_col="#5d6a3c", brake=True, gun=3.2, len=6.2, wid=3.4, tur_l=2.8,
                                   camo=[(0.5, 1.2, 1.4), (-1.6, -1.3, 1.3), (-0.3, 0, 2.2), (1.8, -1.0, 1.3)], tags=["day", "golden", "field"],
                                   what="big sand-yellow heavy tank with green camo blotches, muzzle brake")),
    "tank_light_crate": (tank, dict(body="#4b5531", len=4.6, wid=2.5, tur_l=1.7, tur_w=1.6, gun=1.8, wheels=5, crate=True, mark="4",
                                    tags=["snow", "winter", "dusk"], what="small olive light tank carrying a wooden crate")),
    "czech_hedgehog": (hedgehog, dict(tags=["border", "road", "beach"], what="anti-tank hedgehog of three crossed steel beams")),
    "czech_hedgehog_gold": (hedgehog, dict(color="#c69b3c", tags=["insert", "explainer"], what="golden hedgehog for a close-up insert")),
    "field_gun_olive": (field_gun, dict(body="#4d5733", tags=["day", "snow", "battle"], what="WW2 field gun on two wooden spoked wheels")),
    "field_gun_grey": (field_gun, dict(body="#5d6168", tags=["day", "border"], what="grey field cannon on spoked wheels")),
}


FAMILIES = {"military": MILITARY}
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
