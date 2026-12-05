"""BUILDINGS family (split from gen_world.py 2026-12-06): blender -b --factory-startup --python-use-system-env -P blender/gen_buildings.py -- [--only ids] [--preview DIR]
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


FAMILIES = {"buildings": BUILDINGS}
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
