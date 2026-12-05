"""RAIL family: 4-4-0 steam locomotives (+ variants). Run:
blender -b --factory-startup -P blender/gen_rail.py -- [--preview DIR]
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import lib  # noqa: E402

GOLD = dict(color="#d9a441", rough=0.28, metal=0.85)
STEEL = dict(color="#b9bcc0", rough=0.3, metal=0.9)

LOCOS = {
    "loco_440_teal": dict(boiler="#1c7d8c", cab="#1c7d8c", wheel="#1c7d8c", frame="#202326", trim=GOLD, roof="#16191c",
                          tags=["day", "golden", "station", "track"], what="teal 4-4-0 steam locomotive, gold bands and domes"),
    "loco_440_red": dict(boiler="#25272b", cab="#b02a2a", wheel="#b02a2a", frame="#1d1f22", trim=GOLD, roof="#5a1414",
                         tags=["day", "race", "track", "station"], what="black boiler, red cab and red wheels, gold trim"),
    "loco_440_green": dict(boiler="#2c6b45", cab="#2c6b45", wheel="#a52a25", frame="#1d1f22", trim=GOLD, roof="#183d27",
                           tags=["day", "countryside", "track"], what="green 'hilltop line' engine, red wheels, gold trim"),
    "loco_440_snow": dict(boiler="#1e2023", cab="#3a3f46", wheel="#2b2e33", frame="#141518", trim=STEEL, roof="#22252a",
                          snow=True, tags=["snow", "winter", "dusk", "track"], what="black winter engine, snow on roof and boiler"),
}


def loco(v):
    M = lib.mat
    boiler, cab, wheelm = M(v["boiler"], 0.4, 0.25), M(v["cab"], 0.5, 0.1), M(v["wheel"], 0.45, 0.2)
    frame, roof, trim = M(v["frame"], 0.6, 0.3), M(v["roof"], 0.6), M(**v["trim"])
    black, steel, glass = M("#121315", 0.5, 0.3), M(**STEEL), M("#1b2836", 0.15, 0.2)
    lamp = M("#fff1c4", 0.2, emit="#ffd98a", strength=6.0)
    red = M("#b3302b", 0.5)
    P = []
    R90 = (0, math.pi / 2, 0)  # cylinder axis along X
    # frame + running boards
    P.append(lib.box((6.2, 1.25, 0.22), (0.4, 0, 0.92), frame, 0.03))
    P.append(lib.box((4.4, 1.95, 0.06), (1.0, 0, 1.12), frame, 0.015))
    # boiler, bands, smokebox
    P.append(lib.cyl(0.6, 3.7, (1.05, 0, 1.72), boiler, rot=R90, seg=36, bevel=0.03))
    for x in (-0.6, 0.3, 1.2, 2.1, 2.85):
        P.append(lib.cyl(0.618, 0.06, (x, 0, 1.72), trim, rot=R90, seg=36, bevel=0.008))
    P.append(lib.cyl(0.64, 0.85, (3.27, 0, 1.72), black, rot=R90, seg=36, bevel=0.03))
    P.append(lib.cyl(0.56, 0.06, (3.72, 0, 1.72), black, rot=R90, seg=36, bevel=0.02))
    P.append(lib.torus(0.5, 0.025, (3.76, 0, 1.72), trim, rot=R90, seg=36, mseg=6))
    P.append(lib.sphere(0.05, (3.78, 0, 1.72), trim, 10, 6))
    # stack (balloon), domes, bell, whistle, lamp
    P.append(lib.cyl(0.17, 0.5, (3.25, 0, 2.5), black, seg=24, bevel=0.01))
    P.append(lib.cyl(0.18, 0.45, (3.25, 0, 2.95), black, seg=24, bevel=0.015, r2=0.34))
    P.append(lib.torus(0.34, 0.035, (3.25, 0, 3.17), black, seg=24, mseg=6))
    for x, h in ((1.55, 0.42), (0.35, 0.34)):
        P.append(lib.cyl(0.27, h, (x, 0, 2.28 + h / 2), trim, seg=28, bevel=0.02))
        P.append(lib.sphere(0.27, (x, 0, 2.28 + h), trim, 28, 10, scale=(1, 1, 0.55)))
    P.append(lib.cyl(0.13, 0.22, (2.35, 0, 2.42), trim, seg=20, bevel=0.01, r2=0.19))
    P.append(lib.cyl(0.03, 0.3, (0.85, 0.18, 2.45), trim, seg=10, bevel=0))
    P.append(lib.box((0.42, 0.42, 0.42), (3.52, 0, 2.62), M(v["cab"], 0.5, 0.1), 0.04))
    P.append(lib.cyl(0.15, 0.05, (3.74, 0, 2.62), lamp, rot=R90, seg=20, bevel=0.0))
    # handrails
    for y in (-0.66, 0.66):
        P.append(lib.cyl(0.018, 3.3, (1.2, y, 2.0), trim, rot=R90, seg=8, bevel=0))
    # cylinders (pistons) with gold ends
    for y in (-0.82, 0.82):
        P.append(lib.cyl(0.24, 0.85, (2.75, y, 1.0), M(v["cab"], 0.45, 0.15), rot=R90, seg=24, bevel=0.02))
        for x in (2.32, 3.18):
            P.append(lib.cyl(0.255, 0.05, (x, y, 1.0), trim, rot=R90, seg=24, bevel=0.005))
    # cab: walls, window glass, roof, number
    P.append(lib.box((1.6, 1.85, 1.55), (-1.75, 0, 1.85), cab, 0.04))
    for y in (-0.935, 0.935):
        P.append(lib.box((0.55, 0.02, 0.5), (-1.45, y, 2.25), glass, 0.0))
        P.append(lib.box((0.65, 0.025, 0.06), (-1.45, y, 2.53), trim, 0.0))
    P.append(lib.box((0.5, 0.02, 0.45), (-0.94, 0.45, 2.25), glass, 0.0))
    P.append(lib.box((0.5, 0.02, 0.45), (-0.94, -0.45, 2.25), glass, 0.0))
    P[-1].rotation_euler = P[-2].rotation_euler = (0, 0, math.pi / 2)
    P.append(lib.box((2.05, 2.15, 0.12), (-1.75, 0, 2.7), roof, 0.05))
    for y in (-0.94, 0.94):
        bpy.ops.object.text_add(location=(-2.05, y * 1.005, 1.55), rotation=(math.pi / 2, 0, 0 if y < 0 else math.pi))
        t = bpy.context.object
        t.data.body = "1"
        t.data.size = 0.55
        t.data.extrude = 0.012
        t.data.align_x = "CENTER"
        bpy.ops.object.convert(target="MESH")
        t.data.materials.append(trim)
        P.append(t)
    # pilot (cow-catcher): beam + slats fanning down to a pointed nose
    P.append(lib.box((0.18, 1.9, 0.3), (3.62, 0, 0.95), red, 0.03))
    for i in range(9):
        y = -0.8 + i * 0.2
        P.append(lib.rod((3.7, y, 0.85), (4.25, y * 0.25, 0.2), 0.035, red, square=True))
    P.append(lib.rod((3.7, -0.85, 0.82), (4.25, 0, 0.2), 0.04, red, square=True))
    P.append(lib.rod((3.7, 0.85, 0.82), (4.25, 0, 0.2), 0.04, red, square=True))
    # steam chests, sand pipes, air pump, steps, whistle, coupler
    for y in (-0.8, 0.8):
        P.append(lib.box((0.75, 0.32, 0.38), (2.75, y * 0.95, 1.38), M(v["cab"], 0.45, 0.15), 0.04))
        P.append(lib.rod((0.35, y * 0.3, 2.3), (0.15, y * 0.86, 0.85), 0.022, trim))
        P.append(lib.box((0.35, 0.4, 0.06), (-1.2, y * 1.05, 0.62), frame, 0.01))
        P.append(lib.box((0.35, 0.4, 0.06), (-1.2, y * 1.05, 0.32), frame, 0.01))
        P.append(lib.rod((-0.98, y * 0.94, 1.15), (-0.98, y * 0.94, 2.45), 0.02, trim))
    P.append(lib.cyl(0.13, 0.55, (1.0, 0.86, 1.55), steel, seg=16, bevel=0.01))
    P.append(lib.cyl(0.04, 0.28, (-0.88, 0, 2.62), trim, seg=12, bevel=0.0, r2=0.06))
    P.append(lib.box((0.3, 0.3, 0.25), (-2.66, 0, 0.92), black, 0.03))
    # wheels: 2 drivers + 2 truck wheels per side, rods
    for y in (-0.8, 0.8):
        for x in (-1.15, 0.35):
            P += lib.wheel(0.62, 0.12, (x, y, 0.62), wheelm, trim, spokes=12, rim=black)
        for x in (2.35, 3.05):
            P += lib.wheel(0.3, 0.1, (x, y, 0.3), wheelm, trim, spokes=8, rim=black)
        P.append(lib.box((1.65, 0.05, 0.09), (-0.4, y * 1.12, 0.62), lib.mat(**STEEL), 0.02))
        P.append(lib.box((1.9, 0.05, 0.08), (1.25, y * 1.14, 0.85), lib.mat(**STEEL), 0.02))
    if v.get("snow"):
        snow = M("#f4f7fb", 0.7)
        P.append(lib.box((2.0, 2.1, 0.12), (-1.75, 0, 2.82), snow, 0.06))
        for x in (-0.3, 0.9, 2.0):
            P.append(lib.sphere(0.55, (x, 0, 2.18), snow, 20, 8, scale=(1.2, 0.9, 0.35)))
        P.append(lib.box((5.6, 2.0, 0.07), (0.9, 0, 1.18), snow, 0.03))
    return lib.join(P, "loco")


def tender(v):
    """coal tender: tank body, coal heap, 2 bogies x 4 wheels; v = colours of the matching engine"""
    M = lib.mat
    body, frame, trim = M(v["cab"], 0.5, 0.1), M(v["frame"], 0.6, 0.3), M(**v["trim"])
    coal, black = M("#1a1a1c", 0.85), M("#121315", 0.5, 0.3)
    P = [lib.box((3.6, 1.95, 0.18), (0, 0, 0.92), frame, 0.03),
         lib.box((3.4, 1.85, 1.0), (0, 0, 1.52), body, 0.05),
         lib.box((3.5, 1.95, 0.08), (0, 0, 2.03), trim, 0.02),
         lib.box((3.45, 1.9, 0.06), (0, 0, 1.08), trim, 0.01)]
    P.append(lib.box((3.2, 1.7, 0.2), (0.2, 0, 1.98), coal, 0.06))
    P += lib.lumps(70, (0.3, 0, 2.05), (1.45, 0.75), 0.17, coal, seed=7, flat=0.8)
    for x in (-1.1, 1.1):
        P.append(lib.box((1.3, 1.5, 0.22), (x, 0, 0.62), black, 0.03))
        for dx in (-0.4, 0.4):
            for y in (-0.8, 0.8):
                P += lib.wheel(0.32, 0.1, (x + dx, y, 0.32), M(v["wheel"], 0.45, 0.2), trim, spokes=8, rim=black)
    if v.get("snow"):
        P += lib.lumps(16, (0.3, 0, 2.15), (1.4, 0.7), 0.35, M("#f4f7fb", 0.7), seed=3, flat=0.45)
    return lib.join(P, "tender")


def coach(c):
    """wooden passenger coach: body, clerestory roof, window row, end platforms, 2 bogies"""
    M = lib.mat
    body, roof, trim = M(c["body"], 0.5), M(c["roof"], 0.6), M(**GOLD)
    glass, black = M("#20303f", 0.15, 0.2), M("#141517", 0.5, 0.3)
    lit = M("#ffe3a3", 0.3, emit="#ffcf6b", strength=3.0) if c.get("lit") else glass
    P = [lib.box((7.0, 2.0, 0.18), (0, 0, 0.95), black, 0.03),
         lib.box((6.4, 2.0, 1.75), (0, 0, 1.95), body, 0.05),
         lib.box((6.9, 2.3, 0.1), (0, 0, 2.88), roof, 0.05),
         lib.box((5.4, 1.2, 0.35), (0, 0, 3.08), roof, 0.05),
         lib.box((5.6, 1.4, 0.06), (0, 0, 3.27), roof, 0.03),
         lib.box((6.45, 2.05, 0.08), (0, 0, 1.5), trim, 0.01)]
    for i in range(8):
        x = -2.7 + i * 0.77
        for y in (-1.0, 1.0):
            P.append(lib.box((0.5, 0.03, 0.6), (x, y * 1.005, 2.2), lit, 0.0))
    for x in (-3.35, 3.35):
        P.append(lib.box((0.3, 2.0, 0.05), (x, 0, 1.05), black, 0.01))
        P.append(lib.rod((x, -0.95, 1.05), (x, -0.95, 1.9), 0.02, trim))
        P.append(lib.rod((x, 0.95, 1.05), (x, 0.95, 1.9), 0.02, trim))
    for x in (-2.4, 2.4):
        P.append(lib.box((1.3, 1.5, 0.22), (x, 0, 0.62), black, 0.03))
        for dx in (-0.4, 0.4):
            for y in (-0.8, 0.8):
                P += lib.wheel(0.32, 0.1, (x + dx, y, 0.32), black, trim, spokes=8, rim=black)
    return lib.join(P, "coach")


COACHES = {
    "coach_wood_red": dict(body="#8e2f22", roof="#3a2a22", tags=["day", "station", "track"], what="maroon wooden passenger coach"),
    "coach_wood_green": dict(body="#2e5e3c", roof="#2a2a26", tags=["day", "countryside"], what="green wooden passenger coach"),
    "coach_night_lit": dict(body="#6b2a24", roof="#2a221e", lit=True, tags=["night", "dusk", "snow"], what="coach at night, warm lit windows"),
}


def main():
    a = lib.argv()
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    jobs = []
    for vid, v in LOCOS.items():
        jobs.append((vid, lambda v=v: loco(v), v, {"thing": "locomotive", "words": ["locomotive", "engine", "train", "steam engine", "rail engine"]}))
        tid = vid.replace("loco_440", "tender")
        jobs.append((tid, lambda v=v: tender(v), dict(v, what="coal tender for the " + v["what"]),
                     {"thing": "tender", "words": ["tender", "coal car", "coal wagon", "coal"]}))
    for cid, c in COACHES.items():
        jobs.append((cid, lambda c=c: coach(c), c, {"thing": "coach", "words": ["coach", "carriage", "train car", "passenger car", "bogie", "dibba"]}))
    recs = []
    for vid, build, v, meta in jobs:
        if only and vid not in only:
            continue
        lib.reset()
        o = build()
        meta = dict(meta, what=v["what"], tags=v["tags"], hand=False)
        recs.append(lib.export(o, "rail", vid, meta))
        if prev:
            lib.preview(o, prev / f"{vid}.png", ground="#c9c2b4" if not v.get("snow") else "#eef2f7")
        print("OK", vid, recs[-1]["tris"], "tris", recs[-1]["kb"], "KB")
    if not only:
        lib.write_catalog("rail", recs)


main()
