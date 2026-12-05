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
    """reel-quality American 4-4-0 (reel r1): riveted smokebox, lathed brass domes, bell in a yoke, copper pipes,
    handrails on stanchions, arched cab windows + domed roof, spoked drivers with counterweights, rods, cowcatcher.
    X = length (front +X), Y = side, Z = up."""
    M = lib.mat
    boiler, cab, wheelm = M(v["boiler"], 0.32, 0.25), M(v["cab"], 0.38, 0.1), M(v["wheel"], 0.4, 0.2)
    frame, roof, trim = M(v["frame"], 0.55, 0.3), M(v["roof"], 0.5), M(**v["trim"])
    black, steel, glass = M("#141517", 0.42, 0.35), M(**STEEL), M("#1b2836", 0.08, 0.3)
    smoke = M(v.get("smoke", "#17181b"), 0.38, 0.45)
    copper = M("#c4683c", 0.3, 0.85)
    lamp = M("#fff1c4", 0.2, emit="#ffd98a", strength=6.0)
    red = M(v.get("pilot", "#8e2a24"), 0.5)
    R90 = (0, math.pi / 2, 0)  # cylinder axis along X
    P = []
    BZ, BR = 1.8, 0.6            # boiler centre height + radius
    # ---- frame, running boards, buffer beams ----
    P.append(lib.box((6.3, 1.1, 0.24), (0.45, 0, 0.9), frame, 0.03))
    for y in (-1, 1):
        P.append(lib.box((4.55, 0.34, 0.05), (1.3, y * 0.88, 1.16), frame, 0.012))
        P.append(lib.box((4.55, 0.03, 0.07), (1.3, y * 1.05, 1.16), trim, 0.006))
        P.append(lib.rivet_row((-0.95, y * 0.56, 0.98), (3.6, y * 0.56, 0.98), 22, 0.022, frame, normal=(0, y, 0)))
    P.append(lib.box((0.2, 2.0, 0.32), (3.68, 0, 0.98), red, 0.03))
    P.append(lib.box((0.25, 2.0, 0.28), (-2.72, 0, 0.98), frame, 0.03))
    # ---- boiler: barrel, thin gold bands, seam rivets ----
    P.append(lib.cyl(BR, 3.75, (1.0, 0, BZ), boiler, rot=R90, seg=48, bevel=0.02))
    for x in (-0.7, -0.05, 0.6, 1.25, 1.9, 2.55):
        P.append(lib.cyl(BR + 0.012, 0.045, (x, 0, BZ), trim, rot=R90, seg=48, bevel=0.006))
    P.append(lib.rivet_ring((-0.86, 0, BZ), "x", BR + 0.01, 40, 0.018, boiler))
    # firebox step-down under the cab
    P.append(lib.box((0.9, 1.25, 0.9), (-1.25, 0, 1.45), boiler, 0.08))
    # ---- smokebox: black barrel, rivet rings, door with hinges, number plate ----
    P.append(lib.cyl(BR + 0.05, 0.95, (3.3, 0, BZ), smoke, rot=R90, seg=48, bevel=0.02))
    P.append(lib.rivet_ring((2.88, 0, BZ), "x", BR + 0.055, 44, 0.02, smoke))
    P.append(lib.rivet_ring((3.72, 0, BZ), "x", BR + 0.055, 44, 0.02, smoke))
    P.append(lib.lathe([(0.6, 0), (0.6, 0.03), (0.57, 0.07), (0.45, 0.12), (0.2, 0.14), (0, 0.145)], (3.77, 0, BZ), smoke, seg=48, rot=R90))
    P.append(lib.torus(0.6, 0.02, (3.79, 0, BZ), trim, rot=R90, seg=48, mseg=6))
    for z in (0.28, -0.28):
        P.append(lib.box((0.03, 0.75, 0.06), (3.93, 0.18, BZ + z), black, 0.01))
    P.append(lib.lathe([(0.07, 0), (0.06, 0.05), (0.03, 0.09), (0, 0.1)], (3.92, 0, BZ), trim, seg=20, rot=R90))
    P.append(lib.box((0.025, 0.42, 0.16), (3.93, 0, BZ - 0.38), trim, 0.02))
    # ---- stack (tall straight, flared cap) ----
    P.append(lib.lathe([(0.26, 0), (0.22, 0.05), (0.18, 0.12), (0.17, 0.75), (0.2, 0.85), (0.27, 0.98), (0.28, 1.06),
                        (0.24, 1.08), (0.2, 1.0), (0.15, 0.6)], (3.3, 0, BZ + BR - 0.04), smoke, seg=36, cap=False))
    P.append(lib.torus(0.275, 0.025, (3.3, 0, BZ + BR + 1.03), trim, seg=36, mseg=6))
    # ---- brass domes (lathed: saddle flare, body, shoulder, cap) ----
    dome = [(0.36, 0), (0.31, 0.05), (0.28, 0.12), (0.28, 0.4), (0.3, 0.43), (0.3, 0.47), (0.26, 0.52), (0.18, 0.6), (0.08, 0.64), (0, 0.65)]
    for x, k in ((1.65, 1.0), (0.35, 0.85)):
        P.append(lib.lathe([(r * k, z * k) for r, z in dome], (x, 0, BZ + BR - 0.08), trim, seg=40))
    # ---- bell in a yoke ----
    bx = 2.35
    for y in (-0.2, 0.2):
        P.append(lib.box((0.06, 0.05, 0.42), (bx, y, BZ + BR + 0.17), trim, 0.01))
    P.append(lib.box((0.08, 0.46, 0.05), (bx, 0, BZ + BR + 0.38), trim, 0.01))
    P.append(lib.lathe([(0.0, 0.38), (0.04, 0.37), (0.08, 0.33), (0.1, 0.24), (0.12, 0.13), (0.16, 0.05), (0.17, 0.0), (0.15, 0.0), (0.1, 0.1), (0.07, 0.3)],
                       (bx, 0, BZ + BR - 0.02), trim, seg=32, cap=False))
    # ---- whistle, safety valves, sand pipes ----
    P.append(lib.lathe([(0.04, 0), (0.04, 0.22), (0.06, 0.25), (0.06, 0.38), (0.035, 0.42), (0, 0.44)], (-0.6, 0, BZ + BR - 0.03), trim, seg=16))
    for y in (-1, 1):
        P.append(lib.pipe([(0.35 + 0.15, y * 0.26, BZ + BR + 0.06), (0.45, y * 0.55, BZ + 0.2), (0.3, y * 0.72, 1.25), (0.2, y * 0.78, 0.75)], 0.022, trim))
    # ---- headlamp (box lamp, gold bezel, glowing lens, chimney) ----
    P.append(lib.box((0.5, 0.42, 0.44), (3.52, 0, BZ + BR + 0.28), cab, 0.04))
    P.append(lib.box((0.52, 0.44, 0.04), (3.52, 0, BZ + BR + 0.52), trim, 0.01))
    P.append(lib.torus(0.15, 0.025, (3.78, 0, BZ + BR + 0.27), trim, rot=R90, seg=28, mseg=6))
    P.append(lib.cyl(0.15, 0.03, (3.775, 0, BZ + BR + 0.27), lamp, rot=R90, seg=28, bevel=0))
    P.append(lib.cyl(0.05, 0.14, (3.45, 0, BZ + BR + 0.6), black, seg=12, bevel=0.005))
    # ---- handrails on stanchions (both sides) + front rail ----
    for y in (-1, 1):
        P.append(lib.rod((-0.85, y * 0.7, BZ + 0.22), (3.55, y * 0.73, BZ + 0.22), 0.016, trim))
        for x in (-0.4, 0.5, 1.4, 2.3, 3.2):
            P.append(lib.rod((x, y * 0.6, BZ + 0.22), (x, y * 0.72, BZ + 0.22), 0.012, trim))
    P.append(lib.torus(0.5, 0.016, (3.8, 0, BZ + 0.05), trim, rot=R90, seg=40, mseg=6))
    # ---- copper pipes (injectors): from the cab front, looping down along the boiler side to the check valves ----
    for y in (-1, 1):
        P.append(lib.pipe([(-0.86, y * 0.36, BZ + 0.55), (-0.62, y * 0.58, BZ + 0.42), (-0.2, y * 0.66, BZ + 0.05), (0.5, y * 0.64, BZ - 0.22),
                           (1.2, y * 0.62, BZ - 0.3), (1.6, y * 0.6, BZ - 0.08), (1.75, y * 0.52, BZ + 0.25)], 0.03, copper))
        P.append(lib.pipe([(-0.86, y * 0.48, BZ + 0.2), (-0.5, y * 0.64, BZ - 0.12), (0.4, y * 0.68, BZ - 0.42), (1.4, y * 0.72, BZ - 0.5),
                           (2.3, y * 0.78, 1.34)], 0.022, copper))
        P.append(lib.cyl(0.05, 0.12, (1.75, y * 0.5, BZ + 0.3), trim, rot=(math.pi / 2, 0, 0), seg=12, bevel=0.005))   # check valve
    # ---- cylinders + valve chests + gold end covers with bolt rings ----
    for y in (-1, 1):
        P.append(lib.cyl(0.27, 0.95, (2.78, y * 0.82, 1.0), cab, rot=R90, seg=36, bevel=0.03))
        for x in (2.3, 3.26):
            P.append(lib.cyl(0.285, 0.06, (x, y * 0.82, 1.0), trim, rot=R90, seg=36, bevel=0.008))
            P.append(lib.rivet_ring((x + (0.035 if x > 3 else -0.035), y * 0.82, 1.0), "x", 0.24, 12, 0.014, trim))
        P.append(lib.box((0.8, 0.34, 0.36), (2.78, y * 0.78, 1.42), cab, 0.05))
        P.append(lib.box((0.82, 0.36, 0.04), (2.78, y * 0.78, 1.61), trim, 0.01))
        # crosshead guides
        P.append(lib.box((1.1, 0.05, 0.05), (1.75, y * 0.95, 1.07), steel, 0.01))
        P.append(lib.box((1.1, 0.05, 0.05), (1.75, y * 0.95, 0.93), steel, 0.01))
    # ---- cab: panelled box, arched windows, domed roof, number ----
    CX, CW, CH, CZ = -1.78, 1.75, 1.6, 1.15
    P.append(lib.box((CW, 1.9, CH), (CX, 0, CZ + CH / 2), cab, 0.04))
    for y in (-1, 1):
        for zc, h in ((CZ + 0.42, 0.62),):
            P.append(lib.box((CW - 0.3, 0.02, 0.025), (CX, y * 0.955, zc + h / 2), trim, 0.0))
            P.append(lib.box((CW - 0.3, 0.02, 0.025), (CX, y * 0.955, zc - h / 2), trim, 0.0))
            for x in (CX - (CW - 0.3) / 2, CX + (CW - 0.3) / 2):
                P.append(lib.box((0.025, 0.02, h), (x, y * 0.955, zc), trim, 0.0))
        for x in (CX - 0.38, CX + 0.4):      # two arched side windows
            P.append(lib.box((0.5, 0.03, 0.42), (x, y * 0.955, CZ + 1.05), glass, 0.0))
            P.append(lib.cyl(0.25, 0.03, (x, y * 0.955, CZ + 1.26), glass, rot=(math.pi / 2, 0, 0), seg=24, bevel=0))
            P.append(lib.box((0.58, 0.035, 0.04), (x, y * 0.965, CZ + 0.82), trim, 0.0))
            P.append(lib.torus(0.27, 0.02, (x, y * 0.965, CZ + 1.26), trim, rot=(math.pi / 2, 0, 0), seg=28, mseg=5))
            P.append(lib.box((0.04, 0.035, 0.44), (x - 0.27, y * 0.965, CZ + 1.04), trim, 0.0))
            P.append(lib.box((0.04, 0.035, 0.44), (x + 0.27, y * 0.965, CZ + 1.04), trim, 0.0))
        P.append(lib.rivet_row((CX - CW / 2 + 0.03, y * 0.955, CZ + 0.05), (CX - CW / 2 + 0.03, y * 0.955, CZ + CH - 0.05), 12, 0.016, cab, normal=(0, y, 0)))
        P.append(lib.rivet_row((CX + CW / 2 - 0.03, y * 0.955, CZ + 0.05), (CX + CW / 2 - 0.03, y * 0.955, CZ + CH - 0.05), 12, 0.016, cab, normal=(0, y, 0)))
    for y in (-0.48, 0.48):                    # front windows (spectacle plate)
        P.append(lib.cyl(0.2, 0.03, (CX + CW / 2 + 0.01, y, CZ + 1.12), glass, rot=R90, seg=24, bevel=0))
        P.append(lib.torus(0.2, 0.02, (CX + CW / 2 + 0.02, y, CZ + 1.12), trim, rot=R90, seg=24, mseg=5))
    roofo = lib.cyl(1.25, CW + 0.35, (CX, 0, CZ + CH - 0.02), roof, rot=R90, seg=48, bevel=0.02)
    roofo.scale = (1, 1, 0.2)
    P.append(roofo)
    P.append(lib.box((CW + 0.4, 2.3, 0.05), (CX, 0, CZ + CH + 0.01), trim, 0.015))
    P.append(lib.box((0.3, 0.3, 0.12), (CX, 0, CZ + CH + 0.26), roof, 0.03))   # roof vent
    for y in (-1, 1):
        bpy.ops.object.text_add(location=(CX, y * 0.975, CZ + 0.38), rotation=(math.pi / 2, 0, 0 if y < 0 else math.pi))
        t = bpy.context.object
        t.data.body = v.get("number", "1")
        t.data.size = 0.42
        t.data.extrude = 0.012
        t.data.align_x = "CENTER"
        bpy.ops.object.convert(target="MESH")
        t.data.materials.append(trim)
        P.append(t)
    # cab steps + grab irons
    for y in (-1, 1):
        for z in (0.62, 0.36):
            P.append(lib.box((0.36, 0.36, 0.05), (CX - 0.55, y * 1.02, z), frame, 0.01))
        P.append(lib.rod((CX - 0.75, y * 1.0, 0.36), (CX - 0.75, y * 1.0, 0.65), 0.015, steel))
        P.append(lib.rod((CX + CW / 2 + 0.02, y * 0.97, CZ + 0.25), (CX + CW / 2 + 0.02, y * 0.97, CZ + 1.25), 0.016, trim))
    # ---- cowcatcher (pilot): slats fanning to a pointed nose ----
    for i in range(11):
        y = -0.85 + i * 0.17
        P.append(lib.rod((3.75, y, 0.85), (4.3, y * 0.22, 0.16), 0.03, red, square=True))
    P.append(lib.rod((3.75, -0.92, 0.8), (4.32, 0, 0.14), 0.04, red, square=True))
    P.append(lib.rod((3.75, 0.92, 0.8), (4.32, 0, 0.14), 0.04, red, square=True))
    P.append(lib.box((0.3, 0.14, 0.14), (3.92, 0, 0.98), black, 0.02))      # coupler
    # ---- wheels: drivers with counterweights + truck wheels, rods ----
    for y in (-0.8, 0.8):
        for x, ph in ((-1.28, 0.0), (0.32, 0.0)):
            P += lib.driver_wheel(0.66, 0.13, (x, y, 0.66), wheelm, black, trim, spokes=14, crank=ph + (0 if y > 0 else math.pi / 2))
        for x in (2.35, 3.05):
            P += lib.driver_wheel(0.31, 0.1, (x, y, 0.31), wheelm, black, trim, spokes=9, cw=False)
        s = 1 if y > 0 else -1
        ph = 0 if y > 0 else math.pi / 2
        cx0, cz0 = -1.28 + math.cos(ph) * 0.3, 0.66 + math.sin(ph) * 0.3
        cx1 = 0.32 + math.cos(ph) * 0.3
        yr = y + s * 0.17
        P.append(lib.box((cx1 - cx0 + 0.2, 0.04, 0.1), ((cx0 + cx1) / 2, yr, cz0), steel, 0.02))      # coupling rod
        P.append(lib.rod((cx1, yr + s * 0.04, cz0), (2.25, yr + s * 0.04, 1.0), 0.045, steel, square=True))   # main rod
        for x in (cx0, cx1):
            P.append(lib.cyl(0.07, 0.07, (x, yr + s * 0.07, cz0), trim, rot=(math.pi / 2, 0, 0), seg=16, bevel=0.01))
        P.append(lib.box((0.22, 0.1, 0.16), (2.22, yr + s * 0.02, 1.0), steel, 0.02))     # crosshead
    if v.get("snow"):
        snow = M("#f4f7fb", 0.7)
        P.append(lib.box((CW + 0.3, 2.15, 0.1), (CX, 0, CZ + CH + 0.25), snow, 0.05))
        for x in (-0.3, 0.9, 2.0):
            P.append(lib.sphere(0.55, (x, 0, BZ + BR - 0.02), snow, 24, 10, scale=(1.25, 0.95, 0.32)))
        P.append(lib.box((4.4, 0.32, 0.06), (1.3, 0.88, 1.2), snow, 0.02))
        P.append(lib.box((4.4, 0.32, 0.06), (1.3, -0.88, 1.2), snow, 0.02))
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
    if recs:
        lib.write_catalog("rail", recs, merge=bool(only))


main()
