"""VEHICLES: tanks, biplanes, cars/vans/bus, boats, capsule/rocket, field gun, sleigh. Families: military, air, road, sea.
blender -b -P blender/gen_vehicles.py -- [--preview DIR] [--only ids] [--family military|air|road|sea]
Reel refs: WW2 tank border (v10 v12), Red Baron (v03), Dutch town traffic (v07), nuke-lost harbour (v14), space (v09).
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

FAMILIES = {"military": MILITARY, "air": AIR, "road": ROAD, "sea": SEA}
WORDS = {"tank": ["tank", "tanks", "panzer", "armour", "armored"], "plane": ["plane", "aeroplane", "airplane", "biplane", "triplane", "aircraft", "fighter", "jahaz"],
         "car": ["car", "cars", "gaadi", "automobile", "taxi", "police"], "van": ["van", "truck", "delivery"], "bus": ["bus", "coach"],
         "bike": ["bicycle", "bike", "cycle", "saikil"], "boat": ["boat", "boats", "naav", "fishing"], "warship": ["ship", "warship", "navy", "destroyer", "fleet"],
         "buoy": ["buoy", "marker"], "capsule": ["capsule", "spaceship", "space"], "rocket": ["rocket", "launch"], "heli": ["helicopter", "chopper"],
         "bomber": ["bomber", "plane", "aircraft"], "czech": ["hedgehog", "barrier", "obstacle"], "field": ["cannon", "gun", "artillery"]}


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
            words = v.get("words") or WORDS.get(vid.split("_")[0], []) + [w for w in vid.split("_") if len(w) > 2]
            recs.append(lib.export(o, fam, vid, {"thing": vid.split("_")[0], "what": v["what"], "tags": v["tags"], "hand": False, "words": words}))
            if prev:
                lib.preview(o, prev / f"{vid}.png")
        if recs:
            lib.write_catalog(fam, recs, merge=bool(only))


main()
