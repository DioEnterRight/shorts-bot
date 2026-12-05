"""THINGS: a Blender model for EVERY parametric thing of library/environments/things.json, 3-4 variants each
(id blend/<kind>__<variant>). Engine: in the 'reel' look (look/style.ts) a thing of that kind is drawn with its Blender
model (variant picked by colour name / beat light), else the old procedural build. Shapes are a tiny spec language:
  ('box', (w,d,h), (x,y,z), role[, bevel])   ('cyl', r, h, (x,y,z), role[, 'x'|'y' axis][, r2])
  ('sph', r, (x,y,z), role[, (sx,sy,sz)])    ('tor', R, r, (x,y,z), role[, 'x'|'y'])
  ('rod', p1, p2, r, role)                    ('txt', 'TEXT', (x,y,z), size, role)   (text on the -Y face)
roles: a b c = the variant's palette; fixed: w wood, m steel, d dark, k black, g glass, l lamp glow, s screen glow,
wh white, gd gold, cl clay, rp rope. Front faces -Y (the kit camera). Model fitted to the things.json size (height).
blender -b -P blender/gen_things.py -- [--only kinds] [--preview DIR]
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import lib  # noqa: E402

FIXED = {"w": ("#8a5a34", 0.8), "m": ("#b9bcc0", 0.3, 0.85), "d": ("#26292d", 0.6, 0.2), "k": ("#141416", 0.6), "g": ("#22313f", 0.12, 0.2),
         "l": ("#fff1c4", 0.3, 0.0, "#ffd27a", 3.5), "s": ("#d8f4ff", 0.3, 0.0, "#9fe6ff", 2.0), "wh": ("#f2f0ea", 0.6), "gd": ("#d9a441", 0.28, 0.85),
         "cl": ("#b5673a", 0.9), "rp": ("#c9a46a", 0.9), "gr": ("#4f8a34", 0.85), "rd": ("#c8302a", 0.5), "yl": ("#f1c232", 0.5)}

S = {}  # kind -> (parts, {variant: {role: colour}})


def P3(*parts):
    return list(parts)


# ---------- containers, heaps, market ----------
S["pile"] = (P3(("sph", 0.8, (0, 0, 0), "a", (1.0, 0.8, 0.55)), ("sph", 0.45, (0.45, -0.2, 0.25), "b", (1, 1, 0.7)), ("sph", 0.4, (-0.5, 0.1, 0.2), "a", (1, 1, 0.8)),
             ("sph", 0.3, (0.1, -0.45, 0.35), "c")), {"grain": dict(a="#d9b25a", b="#c99a3a", c="#e8c873"), "coal": dict(a="#1d1d1f", b="#2b2b2e", c="#3a3a3e"),
                                                    "flowers": dict(a="#f2a83a", b="#e8475a", c="#f4f1e8"), "scrap": dict(a="#7d7a74", b="#9a5a3a", c="#5a6a7a")})
S["sacks"] = (P3(*[("sph", 0.32, (x, y, 0.25), "a", (1.0, 0.75, 0.85)) for x, y in ((-0.35, 0), (0.35, 0), (0, 0.1))], ("sph", 0.3, (0, -0.05, 0.62), "a", (1.0, 0.75, 0.85)),
              *[("tor", 0.12, 0.03, (x, y, z), "rp") for x, y, z in ((-0.35, 0, 0.52), (0.35, 0, 0.52), (0, -0.05, 0.88))]),
              {"jute": dict(a="#c9a46a"), "white": dict(a="#ece6d8"), "green": dict(a="#7a8a4a"), "flour": dict(a="#f4efe2")})
S["crates"] = (P3(("box", (0.8, 0.7, 0.55), (0, 0, 0.28), "a", 0.03), ("box", (0.82, 0.72, 0.06), (0, 0, 0.45), "b"), ("box", (0.82, 0.72, 0.06), (0, 0, 0.1), "b"),
               ("box", (0.6, 0.55, 0.42), (0.05, 0, 0.77), "a", 0.03), ("txt", "FRAGILE", (0, -0.36, 0.28), 0.12, "c")),
               {"wood": dict(a="#a87a48", b="#7a5430", c="#2a2a2a"), "parcel": dict(a="#c99a5a", b="#8a6238", c="#3a2a20"), "army": dict(a="#4f5b34", b="#3a4426", c="#f1c232"),
                "fruit": dict(a="#b5874a", b="#e8603a", c="#2a2a2a")})
S["basket"] = (P3(("cyl", 0.3, 0.3, (0, 0, 0.15), "a", None, 0.35), ("tor", 0.35, 0.03, (0, 0, 0.31), "b"), ("tor", 0.27, 0.02, (0, 0, 0.32), "b", "x"),
               ("sph", 0.1, (0.1, 0, 0.33), "c"), ("sph", 0.09, (-0.08, 0.08, 0.33), "c"), ("sph", 0.09, (0, -0.1, 0.34), "c")),
               {"fruit": dict(a="#b5874a", b="#8a6238", c="#e8603a"), "veg": dict(a="#b5874a", b="#8a6238", c="#5a9a3a"), "flowers": dict(a="#c9a46a", b="#8a6238", c="#f2a83a")})
S["thela"] = (P3(("box", (1.7, 0.85, 0.12), (0, 0, 0.75), "a", 0.03), ("box", (1.7, 0.85, 0.15), (0, 0, 0.88), "b", 0.02),
              ("cyl", 0.32, 0.06, (-0.4, -0.45, 0.32), "d", "y"), ("cyl", 0.32, 0.06, (-0.4, 0.45, 0.32), "d", "y"), ("cyl", 0.32, 0.06, (0.4, -0.45, 0.32), "d", "y"),
              ("cyl", 0.32, 0.06, (0.4, 0.45, 0.32), "d", "y"), ("rod", (-0.8, -0.4, 0.9), (-0.8, -0.4, 2.1), 0.03, "m"), ("rod", (0.8, -0.4, 0.9), (0.8, -0.4, 2.1), 0.03, "m"),
              ("rod", (-0.8, 0.4, 0.9), (-0.8, 0.4, 2.1), 0.03, "m"), ("rod", (0.8, 0.4, 0.9), (0.8, 0.4, 2.1), 0.03, "m"), ("box", (1.9, 1.05, 0.06), (0, 0, 2.15), "c", 0.02),
              ("rod", (-0.85, 0, 0.85), (-1.25, 0, 0.95), 0.03, "w"), *[("sph", 0.12, (-0.6 + i * 0.3, -0.15 + (i % 2) * 0.3, 1.02), "x") for i in range(5)]),
              {"fruit": dict(a="#3a6ab0", b="#8a6238", c="#d84a2a", x="#f1c232"), "veg": dict(a="#2f7a45", b="#8a6238", c="#f1c232", x="#5a9a3a"),
               "chaat": dict(a="#c8302a", b="#d9b25a", c="#2c5ea8", x="#e8c873")})
S["stall"] = (P3(("box", (2.0, 0.9, 1.0), (0, 0, 0.5), "a", 0.04), ("box", (2.1, 1.0, 0.08), (0, 0, 1.04), "b", 0.02),
              *[("rod", (x, y, 1.0), (x, y, 2.25), 0.035, "w") for x in (-0.95, 0.95) for y in (-0.4, 0.4)], ("box", (2.3, 1.3, 0.08), (0, -0.1, 2.3), "c", 0.03),
              *[("box", (0.29, 0.06, 0.25), (-1.0 + i * 0.29, -0.72, 2.2), "c" if i % 2 == 0 else "wh", 0.0) for i in range(8)],
              *[("sph", 0.1, (-0.7 + i * 0.35, -0.2, 1.15), "x") for i in range(5)]),
              {"red": dict(a="#a87a48", b="#e8dcc0", c="#c8302a", x="#f1c232"), "blue": dict(a="#8a6238", b="#e8dcc0", c="#2c5ea8", x="#e8603a"),
               "green": dict(a="#a87a48", b="#e8dcc0", c="#2f7a45", x="#e8475a"), "yellow": dict(a="#8a6238", b="#e8dcc0", c="#f1b632", x="#5a9a3a")})
S["machine"] = (P3(("box", (1.1, 0.8, 1.0), (0, 0, 0.6), "a", 0.06), ("box", (1.2, 0.9, 0.12), (0, 0, 0.06), "d", 0.02), ("cyl", 0.3, 0.12, (0.25, -0.43, 0.75), "m", "y"),
                ("cyl", 0.08, 0.15, (-0.3, -0.45, 0.85), "rd", "y"), ("box", (0.3, 0.05, 0.2), (-0.3, -0.42, 0.55), "s", 0.0), ("cyl", 0.08, 0.5, (0.35, 0.2, 1.3), "m"),
                ("rod", (-0.4, 0, 1.1), (-0.4, 0.35, 1.45), 0.04, "d")),
                {"green": dict(a="#4f7a5a"), "blue": dict(a="#3c5f8a"), "orange": dict(a="#d07a2a"), "grey": dict(a="#7d8288")})
S["press"] = (P3(("box", (0.9, 0.7, 0.2), (0, 0, 0.1), "d", 0.03), ("rod", (-0.35, 0, 0.2), (-0.35, 0, 1.7), 0.07, "a"), ("rod", (0.35, 0, 0.2), (0.35, 0, 1.7), 0.07, "a"),
              ("box", (0.95, 0.4, 0.25), (0, 0, 1.75), "a", 0.04), ("cyl", 0.1, 0.9, (0, 0, 1.2), "m"), ("box", (0.6, 0.45, 0.12), (0, 0, 0.7), "a", 0.03),
              ("tor", 0.3, 0.03, (0, 0, 1.95), "rd")), {"cast": dict(a="#3a3e44"), "green": dict(a="#4f6a4e"), "red": dict(a="#8e2a24")})
S["drum"] = (P3(("cyl", 0.3, 0.88, (0, 0, 0.44), "a"), ("tor", 0.305, 0.02, (0, 0, 0.3), "b"), ("tor", 0.305, 0.02, (0, 0, 0.6), "b"), ("cyl", 0.05, 0.03, (0.15, 0, 0.885), "d")),
             {"red": dict(a="#c8302a", b="#8e1f1a"), "blue": dict(a="#2c5ea8", b="#1d3f6a"), "rust": dict(a="#9a5a3a", b="#6a3a22"), "green": dict(a="#3a6a3a", b="#24452a")})
S["barrel_oil"] = S["drum"]
S["pots"] = (P3(("sph", 0.3, (-0.4, 0, 0.3), "a", (1, 1, 0.9)), ("sph", 0.25, (0.25, 0.05, 0.25), "a", (1, 1, 0.9)), ("sph", 0.2, (0.05, -0.3, 0.2), "b", (1, 1, 0.9)),
             ("tor", 0.12, 0.03, (-0.4, 0, 0.56), "a"), ("tor", 0.1, 0.025, (0.25, 0.05, 0.46), "a")),
             {"clay": dict(a="#b5673a", b="#9a5230"), "brass": dict(a="#c9a44a", b="#b08a3a"), "steel": dict(a="#b9bcc0", b="#9a9da2")})
S["tarp"] = (P3(("box", (2.3, 1.5, 0.08), (0, 0, 0.06), "a", 0.03), ("sph", 0.3, (0.3, 0.2, 0.08), "a", (1.4, 1.0, 0.2))),
             {"blue": dict(a="#2c6ab0"), "green": dict(a="#3f6b3a"), "orange": dict(a="#e07a2a")})
S["table"] = (P3(("box", (1.4, 0.8, 0.07), (0, 0, 0.86), "a", 0.02), *[("box", (0.07, 0.07, 0.83), (x, y, 0.42), "a", 0.01) for x in (-0.62, 0.62) for y in (-0.33, 0.33)],
              ("box", (1.25, 0.65, 0.04), (0, 0, 0.2), "a")),
              {"wood": dict(a="#8a5a34"), "light": dict(a="#c99a5a"), "white": dict(a="#e8e4dc"), "dark": dict(a="#4a3020")})
S["tempo"] = (P3(("box", (1.1, 1.3, 1.3), (0.75, 0, 0.95), "a", 0.12), ("box", (0.55, 1.2, 0.55), (1.0, 0, 1.25), "g", 0.04), ("box", (1.6, 1.4, 0.6), (-0.6, 0, 0.75), "b", 0.04),
              ("cyl", 0.3, 0.2, (1.0, 0, 0.3), "k", "y"), ("cyl", 0.3, 0.2, (-0.8, -0.55, 0.3), "k", "y"), ("cyl", 0.3, 0.2, (-0.8, 0.55, 0.3), "k", "y"),
              ("sph", 0.08, (1.31, -0.4, 0.8), "l"), ("sph", 0.08, (1.31, 0.4, 0.8), "l")),
              {"yellow": dict(a="#f1c232", b="#2f7a45"), "blue": dict(a="#2c6ab0", b="#c99a5a"), "green": dict(a="#2f7a45", b="#f1c232")})
S["bricks"] = (P3(*[("box", (0.3, 0.14, 0.09), (-0.33 + (i % 3) * 0.32 + (0.15 if (i // 3) % 2 else 0), (j - 1) * 0.16, 0.05 + (i // 3) * 0.1), "a" if (i + j) % 3 else "b", 0.01)
                    for i in range(15) for j in range(3)]), {"red": dict(a="#a5482f", b="#8e3a24"), "yellow": dict(a="#d9a65a", b="#c4904a"), "grey": dict(a="#8a8a86", b="#6e6e6a")})
S["cash"] = (P3(*[("box", (0.16, 0.07, 0.06), (-0.12 + (i % 3) * 0.12, -0.05 + (i // 3 % 2) * 0.1, 0.03 + (i // 6) * 0.065), "a", 0.005) for i in range(12)],
             *[("box", (0.03, 0.075, 0.065), (-0.12 + (i % 3) * 0.12, -0.05 + (i // 3 % 2) * 0.1, 0.03 + (i // 6) * 0.065), "b") for i in range(12)]),
             {"rupee": dict(a="#b5a36a", b="#e8e0c4"), "dollar": dict(a="#7fa36a", b="#e8eedc"), "gold": dict(a="#d9a441", b="#f2d27a")})
S["board"] = (P3(("box", (1.1, 0.06, 0.8), (0, 0, 1.15), "a", 0.02), ("box", (1.16, 0.05, 0.86), (0, 0.02, 1.15), "b", 0.01), ("rod", (-0.4, 0.05, 0), (-0.4, 0.05, 1.2), 0.03, "b"),
              ("rod", (0.4, 0.05, 0), (0.4, 0.05, 1.2), 0.03, "b")), {"white": dict(a="#f2f0ea", b="#8a6238"), "green": dict(a="#2f5a3a", b="#8a6238"), "black": dict(a="#1d1d1f", b="#8a6238")})
S["sign"] = (P3(("box", (1.5, 0.08, 0.55), (0, 0, 1.6), "a", 0.03), ("box", (1.56, 0.06, 0.61), (0, 0.02, 1.6), "b", 0.01), ("rod", (-0.6, 0.04, 0), (-0.6, 0.04, 1.4), 0.04, "d"),
             ("rod", (0.6, 0.04, 0), (0.6, 0.04, 1.4), 0.04, "d")),
             {"yellow": dict(a="#f1c232", b="#2a2a2a"), "blue": dict(a="#2c5ea8", b="#f2f0ea"), "green": dict(a="#2f7a45", b="#f2f0ea"), "red": dict(a="#c8302a", b="#f2f0ea")})
S["scale"] = (P3(("box", (0.4, 0.3, 0.06), (0, 0, 0.03), "a", 0.02), ("rod", (0, 0, 0.05), (0, 0, 0.85), 0.03, "a"), ("rod", (-0.28, 0, 0.85), (0.28, 0, 0.85), 0.02, "a"),
              ("cyl", 0.13, 0.03, (-0.28, 0, 0.55), "b", None, 0.16), ("cyl", 0.13, 0.03, (0.28, 0, 0.55), "b", None, 0.16),
              ("rod", (-0.28, 0, 0.85), (-0.28, 0, 0.56), 0.005, "d"), ("rod", (0.28, 0, 0.85), (0.28, 0, 0.56), 0.005, "d")),
              {"brass": dict(a="#c9a44a", b="#d9b45a"), "steel": dict(a="#9a9da2", b="#c9ccd0"), "black": dict(a="#26292d", b="#c9a44a")})
S["tandoor"] = (P3(("cyl", 0.4, 0.8, (0, 0, 0.4), "a", None, 0.32), ("tor", 0.33, 0.05, (0, 0, 0.8), "a"), ("cyl", 0.28, 0.05, (0, 0, 0.79), "x")),
                {"clay": dict(a="#b5673a", x="#ff8a2a"), "white": dict(a="#e8e0d0", x="#ff8a2a"), "drum": dict(a="#3a3a3c", x="#ff8a2a")})
S["charpai"] = (P3(*[("box", (0.08, 0.08, 0.45), (x, y, 0.22), "a", 0.01) for x in (-0.85, 0.85) for y in (-0.4, 0.4)], ("box", (1.8, 0.06, 0.08), (0, -0.4, 0.42), "a"),
                ("box", (1.8, 0.06, 0.08), (0, 0.4, 0.42), "a"), ("box", (0.06, 0.86, 0.08), (-0.87, 0, 0.42), "a"), ("box", (0.06, 0.86, 0.08), (0.87, 0, 0.42), "a"),
                ("box", (1.7, 0.78, 0.04), (0, 0, 0.42), "b")), {"rope": dict(a="#8a5a34", b="#d9c08a"), "blue": dict(a="#6a4428", b="#5a8ac8"), "red": dict(a="#6a4428", b="#c8504a")})
S["bucket"] = (P3(("cyl", 0.15, 0.36, (0, 0, 0.18), "a", None, 0.18), ("tor", 0.18, 0.012, (0, 0, 0.36), "a"), ("tor", 0.17, 0.008, (0, 0, 0.42), "d", "y")),
               {"steel": dict(a="#b9bcc0"), "red": dict(a="#c8302a"), "blue": dict(a="#2c6ab0"), "wood": dict(a="#8a5a34")})
S["shelf"] = (P3(("box", (1.5, 0.45, 0.05), (0, 0, 1.95), "a", 0.01), *[("box", (1.5, 0.45, 0.04), (0, 0, 0.1 + i * 0.48), "a", 0.01) for i in range(4)],
              ("box", (0.05, 0.45, 2.0), (-0.73, 0, 1.0), "a"), ("box", (0.05, 0.45, 2.0), (0.73, 0, 1.0), "a"),
              *[("box", (0.18, 0.2, 0.3), (-0.55 + k * 0.23, -0.05, 0.28 + i * 0.48), ("x", "y", "z")[(i + k) % 3], 0.01) for i in range(4) for k in range(5)]),
              {"shop": dict(a="#8a5a34", x="#c8302a", y="#f1c232", z="#2c6ab0"), "pantry": dict(a="#c99a5a", x="#e8e0d0", y="#d9b25a", z="#9a5a3a"),
               "steel": dict(a="#9a9da2", x="#2f7a45", y="#e8603a", z="#f2f0ea")})
S["truck"] = (P3(("box", (1.5, 2.0, 1.7), (1.4, 0, 1.25), "a", 0.12), ("box", (0.05, 1.7, 0.7), (2.16, 0, 1.6), "g"), ("box", (2.8, 2.1, 1.6), (-0.8, 0, 1.4), "b", 0.05),
              ("box", (4.4, 1.9, 0.25), (0.2, 0, 0.5), "d", 0.03), *[("cyl", 0.42, 0.3, (x, y, 0.42), "k", "y") for x in (1.5, -1.2) for y in (-0.95, 0.95)],
              ("sph", 0.1, (2.16, -0.7, 0.85), "l"), ("sph", 0.1, (2.16, 0.7, 0.85), "l")),
              {"orange": dict(a="#e07a2a", b="#2c5ea8"), "army": dict(a="#4f5b34", b="#5d6a3a"), "blue": dict(a="#2c5ea8", b="#d9b25a"), "red": dict(a="#c8302a", b="#e8dcc0")})
S["safe"] = (P3(("box", (0.75, 0.65, 0.95), (0, 0, 0.5), "a", 0.05), ("box", (0.6, 0.04, 0.78), (0, -0.33, 0.52), "b", 0.02), ("cyl", 0.1, 0.05, (0.08, -0.36, 0.6), "gd", "y"),
             ("rod", (-0.15, -0.37, 0.42), (-0.15, -0.37, 0.62), 0.02, "gd"), ("box", (0.8, 0.7, 0.06), (0, 0, 0.03), "d")),
             {"green": dict(a="#3a5a44", b="#2f4a38"), "black": dict(a="#26292d", b="#1d1f22"), "red": dict(a="#7a2a24", b="#5a1e1a")})
S["desk"] = (P3(("box", (1.55, 0.75, 0.06), (0, 0, 0.76), "a", 0.02), ("box", (0.45, 0.7, 0.7), (-0.53, 0, 0.38), "a", 0.02), ("box", (0.05, 0.7, 0.73), (0.74, 0, 0.37), "a"),
             *[("box", (0.38, 0.03, 0.18), (-0.53, -0.36, 0.2 + i * 0.22), "b", 0.01) for i in range(3)], ("box", (0.5, 0.05, 0.35), (0.25, 0.15, 1.0), "d", 0.02),
             ("box", (0.46, 0.06, 0.3), (0.25, 0.12, 1.0), "s"), ("box", (0.45, 0.16, 0.02), (0.2, -0.15, 0.8), "d")),
             {"wood": dict(a="#8a5a34", b="#c9a44a"), "office": dict(a="#9a9da2", b="#26292d"), "dark": dict(a="#4a3020", b="#c9a44a")})
S["lamp"] = (P3(("cyl", 0.18, 0.06, (0, 0, 0.03), "a"), ("rod", (0, 0, 0.05), (0, 0, 1.5), 0.025, "a"), ("cyl", 0.22, 0.3, (0, 0, 1.6), "b", None, 0.12), ("sph", 0.08, (0, 0, 1.5), "l")),
             {"brass": dict(a="#c9a44a", b="#f2e6c8"), "black": dict(a="#26292d", b="#e8dcc0"), "green": dict(a="#2f4a38", b="#3f7a4a")})
S["bell"] = (P3(("rod", (-0.35, 0, 0), (-0.35, 0, 1.9), 0.06, "a"), ("rod", (0.35, 0, 0), (0.35, 0, 1.9), 0.06, "a"), ("rod", (-0.4, 0, 1.9), (0.4, 0, 1.9), 0.06, "a"),
             ("cyl", 0.12, 0.35, (0, 0, 1.6), "b", None, 0.28), ("sph", 0.05, (0, 0, 1.42), "d")),
             {"brass": dict(a="#6a4a2e", b="#c9a44a"), "iron": dict(a="#26292d", b="#7d8288"), "temple": dict(a="#8e2a24", b="#d9b45a")})
S["rope"] = (P3(*[("tor", 0.3 - i * 0.03, 0.035, (0, 0, 0.04 + i * 0.07), "a") for i in range(4)]), {"jute": dict(a="#c9a46a"), "blue": dict(a="#2c6ab0"), "red": dict(a="#c8302a")})
S["boat"] = None  # -> sea family (blend/boat_*)
S["vault_door"] = (P3(("box", (2.6, 0.5, 2.8), (0, 0.2, 1.4), "a", 0.05), ("cyl", 1.1, 0.35, (0, -0.15, 1.4), "b", "y"), ("cyl", 0.9, 0.38, (0, -0.16, 1.4), "a", "y"),
                   ("tor", 0.35, 0.04, (0, -0.37, 1.4), "gd", "y"), *[("rod", (0, -0.38, 1.4), (0.38 * math.cos(a), -0.38, 1.4 + 0.38 * math.sin(a)), 0.03, "gd") for a in (0.5, 2.6, 4.7)],
                   *[("cyl", 0.06, 0.1, (0.95 * math.cos(a), -0.35, 1.4 + 0.95 * math.sin(a)), "m", "y") for a in [i * 0.785 for i in range(8)]]),
                   {"steel": dict(a="#8d9196", b="#a8acb0"), "gold": dict(a="#8e7a4a", b="#c9a44a"), "dark": dict(a="#3a3e44", b="#55595e")})
S["clock"] = (P3(("cyl", 0.24, 0.06, (0, 0, 0.25), "a", "y"), ("cyl", 0.21, 0.065, (0, -0.005, 0.25), "wh", "y"), ("box", (0.02, 0.01, 0.15), (0, -0.04, 0.31), "k"),
              ("box", (0.12, 0.01, 0.02), (0.05, -0.04, 0.25), "k")), {"wood": dict(a="#6a4428"), "red": dict(a="#c8302a"), "gold": dict(a="#c9a44a")})
S["bolt"] = (P3(("box", (1.1, 0.12, 0.12), (0, 0, 0.15), "a", 0.02), ("box", (0.14, 0.2, 0.28), (-0.45, 0, 0.15), "b", 0.02), ("box", (0.14, 0.2, 0.28), (0.25, 0, 0.15), "b", 0.02),
             ("rod", (0.45, 0, 0.15), (0.45, -0.15, 0.25), 0.025, "a")), {"iron": dict(a="#5d6168", b="#3a3e44"), "brass": dict(a="#c9a44a", b="#8a6a2a"), "rust": dict(a="#8a4a2e", b="#5a3020")})
S["money_bag"] = (P3(("sph", 0.3, (0, 0, 0.3), "a", (1, 1, 0.95)), ("cyl", 0.12, 0.12, (0, 0, 0.6), "a", None, 0.06), ("tor", 0.08, 0.025, (0, 0, 0.56), "rp"),
                  ("txt", "$", (0, -0.3, 0.3), 0.25, "b")), {"jute": dict(a="#c9a46a", b="#2f7a45"), "rupee": dict(a="#d9c08a", b="#2a2a2a"), "gold": dict(a="#d9a441", b="#8a6a2a")})
S["padlock"] = (P3(("box", (0.4, 0.15, 0.32), (0, 0, 0.18), "a", 0.05), ("tor", 0.13, 0.035, (0, 0, 0.38), "m", "y"), ("cyl", 0.04, 0.02, (0, -0.08, 0.2), "k", "y")),
                {"brass": dict(a="#c9a44a"), "steel": dict(a="#9a9da2"), "red": dict(a="#c8302a")})
S["teller_counter"] = (P3(("box", (3.0, 0.8, 1.1), (0, 0, 0.55), "a", 0.03), ("box", (3.1, 0.9, 0.06), (0, 0, 1.12), "b", 0.02), ("box", (2.9, 0.04, 0.75), (0, 0.1, 1.55), "g"),
                       *[("rod", (x, 0.1, 1.15), (x, 0.1, 1.9), 0.02, "gd") for x in (-1.45, -0.48, 0.48, 1.45)], ("box", (3.0, 0.1, 0.08), (0, 0.1, 1.92), "gd", 0.01)),
                       {"wood": dict(a="#6a4428", b="#e8e0d0"), "marble": dict(a="#e8e4dc", b="#c9a44a"), "modern": dict(a="#2c5ea8", b="#f2f0ea")})
S["deposit_wall"] = (P3(("box", (3.0, 0.3, 2.4), (0, 0.15, 1.2), "a", 0.02), *[("box", (0.34, 0.04, 0.26), (-1.25 + i * 0.36, -0.02, 0.3 + j * 0.3), "b", 0.01) for i in range(8) for j in range(7)],
                     *[("cyl", 0.025, 0.03, (-1.25 + i * 0.36, -0.05, 0.3 + j * 0.3), "gd", "y") for i in range(8) for j in range(7)]),
                     {"steel": dict(a="#7d8288", b="#a8acb0"), "brass": dict(a="#6a5a3a", b="#c9a44a"), "dark": dict(a="#3a3e44", b="#5d6168")})
S["wheel"] = (P3(("tor", 0.5, 0.08, (0, 0, 0.6), "a", "y"), ("cyl", 0.1, 0.2, (0, 0, 0.6), "b", "y"), *[("rod", (0, 0, 0.6), (0.48 * math.cos(a), 0, 0.6 + 0.48 * math.sin(a)), 0.025, "b") for a in [i * 0.628 for i in range(10)]]),
              {"wood": dict(a="#6a4428", b="#8a6238"), "red": dict(a="#a5302a", b="#2a2a2a"), "iron": dict(a="#3a3e44", b="#5d6168")})
S["coffin"] = (P3(("box", (1.9, 0.6, 0.45), (0, 0, 0.23), "a", 0.04), ("box", (2.0, 0.66, 0.1), (0, 0, 0.5), "b", 0.04), ("box", (0.08, 0.02, 0.35), (0.5, -0.33, 0.5), "c"),
               ("box", (0.22, 0.02, 0.08), (0.5, -0.33, 0.55), "c")), {"dark": dict(a="#4a3020", b="#3a2418", c="#c9a44a"), "black": dict(a="#1d1d1f", b="#26292d", c="#c9a44a"),
                                                                      "pine": dict(a="#b5874a", b="#9a6e3a", c="#3a2418")})
S["phone"] = (P3(("box", (0.09, 0.02, 0.18), (0, 0, 0.09), "a", 0.01), ("box", (0.08, 0.005, 0.16), (0, -0.011, 0.09), "s")),
              {"black": dict(a="#1d1f22"), "white": dict(a="#e8e8ea"), "gold": dict(a="#c9a44a")})
S["car"] = None  # -> road family
S["auto_rickshaw"] = (P3(("box", (1.2, 1.3, 0.6), (0.3, 0, 0.6), "a", 0.12), ("sph", 0.6, (1.05, 0, 0.9), "a", (0.6, 1.05, 0.9)), ("box", (2.2, 1.35, 0.08), (0.1, 0, 1.7), "k", 0.06),
                      ("sph", 0.7, (0.1, 0, 1.68), "k", (1.6, 1.0, 0.35)), ("rod", (0.9, -0.6, 0.8), (0.9, -0.6, 1.7), 0.03, "k"), ("rod", (0.9, 0.6, 0.8), (0.9, 0.6, 1.7), 0.03, "k"),
                      ("box", (0.05, 1.0, 0.5), (0.95, 0, 1.25), "g"), ("cyl", 0.27, 0.18, (1.3, 0, 0.27), "k", "y"), ("cyl", 0.27, 0.18, (-0.5, -0.55, 0.27), "k", "y"),
                      ("cyl", 0.27, 0.18, (-0.5, 0.55, 0.27), "k", "y"), ("sph", 0.08, (1.45, 0, 0.95), "l"), ("box", (0.9, 1.1, 0.12), (-0.2, 0, 0.85), "b", 0.04)),
                      {"green": dict(a="#2f8a45", b="#f1c232"), "yellow": dict(a="#f1c232", b="#2f7a45"), "black": dict(a="#26292d", b="#f1c232")})
S["train_coach"] = None  # -> rail family
S["platform_bench"] = (P3(*[("box", (1.9, 0.12, 0.05), (0, -0.15 + i * 0.16, 0.45), "a", 0.01) for i in range(3)], *[("box", (1.9, 0.05, 0.12), (0, 0.27, 0.6 + i * 0.16), "a", 0.01) for i in range(2)],
                       *[("box", (0.06, 0.5, 0.45), (x, 0, 0.22), "b", 0.01) for x in (-0.8, 0.8)]),
                       {"green": dict(a="#3f6b4a", b="#26292d"), "wood": dict(a="#8a5a34", b="#26292d"), "steel": dict(a="#9a9da2", b="#3a3e44")})
S["plastic_chair"] = (P3(("box", (0.5, 0.48, 0.05), (0, 0, 0.45), "a", 0.03), ("box", (0.5, 0.05, 0.45), (0, 0.24, 0.7), "a", 0.03),
                      *[("rod", (x * 0.22, y * 0.2, 0.45), (x * 0.26, y * 0.24, 0), 0.025, "a") for x in (-1, 1) for y in (-1, 1)]),
                      {"white": dict(a="#f2f0ea"), "red": dict(a="#c8302a"), "blue": dict(a="#2c6ab0"), "green": dict(a="#3f7a4a")})
S["water_tank"] = (P3(("cyl", 0.72, 1.6, (0, 0, 0.82), "a"), ("sph", 0.72, (0, 0, 1.62), "a", (1, 1, 0.25)), ("cyl", 0.18, 0.12, (0, 0, 1.82), "a"),
                   *[("tor", 0.725, 0.02, (0, 0, z), "b") for z in (0.4, 0.8, 1.2)]),
                   {"black": dict(a="#1d1f22", b="#2f3236"), "blue": dict(a="#2c6ab0", b="#1d4a8a"), "white": dict(a="#e8e8e6", b="#c9c9c6")})
S["clothesline"] = (P3(("rod", (-1.9, 0, 0), (-1.9, 0, 1.85), 0.03, "w"), ("rod", (1.9, 0, 0), (1.9, 0, 1.85), 0.03, "w"), ("rod", (-1.9, 0, 1.8), (1.9, 0, 1.8), 0.008, "rp"),
                    ("box", (0.5, 0.02, 0.7), (-1.0, 0, 1.42), "a"), ("box", (0.6, 0.02, 0.9), (0.0, 0, 1.32), "b"), ("box", (0.45, 0.02, 0.6), (1.0, 0, 1.47), "c")),
                    {"colour": dict(a="#c8302a", b="#2c6ab0", c="#f1c232"), "white": dict(a="#f2f0ea", b="#e8e0d0", c="#d8e4f0"), "saree": dict(a="#e8475a", b="#ff9933", c="#2f7a45")})
S["rangoli"] = (P3(("cyl", 0.7, 0.012, (0, 0, 0.006), "a", None, None, 48), ("cyl", 0.52, 0.016, (0, 0, 0.008), "b", None, None, 48), ("cyl", 0.34, 0.02, (0, 0, 0.01), "c", None, None, 48),
                ("cyl", 0.16, 0.024, (0, 0, 0.012), "a", None, None, 48), *[("sph", 0.06, (0.6 * math.cos(a), 0.6 * math.sin(a), 0.01), "c", (1, 1, 0.2)) for a in [i * 0.523 for i in range(12)]]),
                {"diwali": dict(a="#e8475a", b="#f1c232", c="#2c6ab0"), "green": dict(a="#2f7a45", b="#ff9933", c="#f2f0ea"), "pink": dict(a="#c83a8a", b="#ffffff", c="#ff9933")})
S["sofa"] = (P3(("box", (2.0, 0.85, 0.42), (0, 0, 0.3), "a", 0.08), ("box", (2.0, 0.22, 0.85), (0, 0.32, 0.55), "a", 0.08), ("box", (0.22, 0.85, 0.65), (-0.95, 0, 0.42), "a", 0.08),
             ("box", (0.22, 0.85, 0.65), (0.95, 0, 0.42), "a", 0.08), ("box", (0.82, 0.7, 0.16), (-0.42, -0.04, 0.58), "b", 0.07), ("box", (0.82, 0.7, 0.16), (0.42, -0.04, 0.58), "b", 0.07)),
             {"blue": dict(a="#3c5f8a", b="#4a6f9a"), "red": dict(a="#8e2a24", b="#a5352e"), "green": dict(a="#3f6b4a", b="#4a7a56"), "brown": dict(a="#6a4428", b="#7a5232")})
S["tv"] = (P3(("box", (0.9, 0.45, 0.7), (0, 0, 1.0), "a", 0.06), ("box", (0.66, 0.05, 0.5), (-0.06, -0.23, 1.0), "s", 0.02), ("box", (0.6, 0.4, 0.65), (0, 0, 0.32), "b", 0.02),
           ("rod", (0, 0, 1.35), (-0.25, 0, 1.75), 0.008, "m"), ("rod", (0, 0, 1.35), (0.25, 0, 1.75), 0.008, "m"), ("cyl", 0.03, 0.03, (0.36, -0.23, 1.15), "gd", "y")),
           {"retro": dict(a="#6a4428", b="#8a5a34"), "grey": dict(a="#7d8288", b="#5d6168"), "red": dict(a="#a5302a", b="#6a4428")})
S["ceiling_fan"] = (P3(("cyl", 0.12, 0.12, (0, 0, 0.12), "a"), ("rod", (0, 0, 0.18), (0, 0, 0.4), 0.02, "a"), *[("box", (0.65, 0.13, 0.015), (0.38 * math.cos(a), 0.38 * math.sin(a), 0.1), "b") for a in (0, 2.094, 4.188)]),
                    {"white": dict(a="#e8e8e6", b="#e8e8e6"), "brown": dict(a="#6a4428", b="#8a5a34"), "steel": dict(a="#9a9da2", b="#c9ccd0")})
S["calendar"] = (P3(("box", (0.44, 0.02, 0.62), (0, 0, 0.33), "wh", 0.0), ("box", (0.44, 0.022, 0.2), (0, -0.001, 0.54), "a", 0.0), ("box", (0.36, 0.023, 0.3), (0, -0.002, 0.22), "b", 0.0)),
                 {"red": dict(a="#c8302a", b="#e8e0d0"), "god": dict(a="#ff9933", b="#f2e6c8"), "blue": dict(a="#2c5ea8", b="#e8e8e6")})
S["pooja_shelf"] = (P3(("box", (0.8, 0.35, 0.05), (0, 0, 0.5), "a", 0.01), ("box", (0.8, 0.05, 0.9), (0, 0.15, 0.55), "a", 0.01), ("box", (0.84, 0.36, 0.12), (0, 0, 1.0), "c", 0.03),
                    ("sph", 0.06, (0, -0.05, 0.62), "l"), ("cyl", 0.04, 0.05, (0, -0.05, 0.55), "gd"), ("box", (0.25, 0.02, 0.32), (0.2, 0.12, 0.75), "b"),
                    ("box", (0.25, 0.02, 0.32), (-0.2, 0.12, 0.75), "b")), {"wood": dict(a="#8a5a34", b="#ff9933", c="#c8302a"), "white": dict(a="#e8e0d0", b="#e8475a", c="#c9a44a")})
S["almirah"] = (P3(("box", (1.0, 0.6, 1.9), (0, 0, 0.95), "a", 0.03), ("box", (0.02, 0.62, 1.8), (0, 0, 0.95), "d"), ("rod", (-0.06, -0.31, 1.0), (-0.06, -0.31, 1.3), 0.012, "m"),
                ("rod", (0.06, -0.31, 1.0), (0.06, -0.31, 1.3), 0.012, "m"), ("box", (0.9, 0.62, 0.08), (0, 0, 0.04), "d")),
                {"steel": dict(a="#7d8a96"), "green": dict(a="#4f7a6a"), "wood": dict(a="#6a4428"), "cream": dict(a="#e2d6b8")})
S["gas_stove"] = (P3(("box", (1.1, 0.6, 0.85), (0, 0, 0.42), "b", 0.02), ("box", (0.75, 0.45, 0.1), (0, 0, 0.9), "a", 0.02), ("tor", 0.1, 0.02, (-0.18, 0, 0.96), "k"),
                  ("tor", 0.1, 0.02, (0.18, 0, 0.96), "k"), ("cyl", 0.17, 0.5, (0.35, 0.05, 0.25), "rd"), ("sph", 0.17, (0.35, 0.05, 0.5), "rd", (1, 1, 0.6))),
                  {"steel": dict(a="#b9bcc0", b="#8a6238"), "black": dict(a="#26292d", b="#e8e0d0"), "glass": dict(a="#1d1f22", b="#c99a5a")})
S["steel_rack"] = (P3(*[("box", (1.2, 0.4, 0.03), (0, 0, 0.15 + i * 0.4), "a", 0.005) for i in range(5)], *[("rod", (x, y, 0), (x, y, 1.8), 0.02, "a") for x in (-0.58, 0.58) for y in (-0.18, 0.18)],
                   *[("cyl", 0.08, 0.15, (-0.4 + k * 0.27, 0, 0.25 + i * 0.4), "x" if (i + k) % 2 else "y") for i in range(4) for k in range(4)]),
                   {"kitchen": dict(a="#c9ccd0", x="#b9bcc0", y="#c9a44a"), "shop": dict(a="#9a9da2", x="#c8302a", y="#f1c232"), "lab": dict(a="#e8e8e6", x="#2c6ab0", y="#2f7a45")})
S["matka"] = (P3(("sph", 0.24, (0, 0, 0.32), "a", (1, 1, 1.05)), ("cyl", 0.11, 0.12, (0, 0, 0.6), "a", None, 0.13), ("tor", 0.13, 0.025, (0, 0, 0.66), "a"), ("tor", 0.2, 0.015, (0, 0, 0.42), "b")),
              {"clay": dict(a="#b5673a", b="#e8e0d0"), "black": dict(a="#3a2a22", b="#c9a44a"), "painted": dict(a="#c4603a", b="#f1c232")})
S["sweets_counter"] = (P3(("box", (2.2, 0.8, 0.85), (0, 0, 0.43), "a", 0.03), ("box", (2.1, 0.75, 0.3), (0, 0, 1.0), "g", 0.02),
                       *[("sph", 0.06, (-0.9 + i * 0.12, -0.15 + (i % 3) * 0.12, 0.9), ("x", "y", "z")[i % 3], (1, 1, 0.7)) for i in range(15)]),
                       {"pink": dict(a="#e8a8b8", x="#f1c232", y="#f2f0ea", z="#e8603a"), "glass": dict(a="#c9ccd0", x="#d9b25a", y="#8a5a34", z="#f2f0ea"), "wood": dict(a="#8a5a34", x="#f1c232", y="#e8475a", z="#2f7a45")})
S["kadhai"] = (P3(("cyl", 0.35, 0.35, (0, 0, 0.18), "b", None, 0.3), ("tor", 0.33, 0.03, (0, 0, 0.38), "d"), ("sph", 0.44, (0, 0, 0.82), "a", (1, 1, 0.32)), ("tor", 0.44, 0.02, (0, 0, 0.82), "a"),
               ("sph", 0.38, (0, 0, 0.84), "c", (1, 1, 0.05))), {"iron": dict(a="#2a2c2f", b="#3a3e44", c="#e8b03a"), "brass": dict(a="#c9a44a", b="#6a4428", c="#d9a65a")})
S["file_stack"] = (P3(*[("box", (0.5, 0.33, 0.07), (0.01 * (i % 2), 0, 0.04 + i * 0.075), ("a", "b", "c")[i % 3], 0.01) for i in range(10)], ("rod", (-0.2, -0.16, 0), (-0.2, -0.16, 0.8), 0.005, "rp")),
                   {"office": dict(a="#c9a46a", b="#e8e0d0", c="#d8c080"), "red": dict(a="#c8302a", b="#e8e0d0", c="#a5302a"), "blue": dict(a="#2c5ea8", b="#e8e0d0", c="#3c6eb8")})
S["blackboard"] = (P3(("box", (2.6, 0.06, 1.35), (0, 0, 0.75), "a", 0.01), ("box", (2.7, 0.08, 1.45), (0, 0.03, 0.75), "b", 0.02), ("box", (2.6, 0.12, 0.04), (0, -0.06, 0.06), "b"),
                   ("txt", "a² + b² = c²", (0, -0.035, 0.95), 0.2, "wh"), ("txt", "Au + HNO3", (-0.3, -0.035, 0.55), 0.16, "wh")),
                   {"green": dict(a="#2f5a3a", b="#8a5a34"), "black": dict(a="#1d1f22", b="#6a4428"), "blue": dict(a="#1d3a5a", b="#9a9da2")})
S["school_bench"] = (P3(("box", (1.35, 0.45, 0.05), (0, -0.15, 0.75), "a", 0.02), ("box", (1.35, 0.3, 0.04), (0, 0.25, 0.45), "a", 0.02), ("box", (0.05, 0.75, 0.75), (-0.62, 0, 0.38), "b"),
                     ("box", (0.05, 0.75, 0.75), (0.62, 0, 0.38), "b")), {"wood": dict(a="#a87a48", b="#3a3e44"), "green": dict(a="#3f6b4a", b="#26292d"), "blue": dict(a="#3c5f8a", b="#26292d")})
S["hospital_bed"] = (P3(("box", (0.95, 1.9, 0.2), (0, 0, 0.6), "a", 0.05), ("box", (0.9, 1.85, 0.12), (0, 0, 0.75), "wh", 0.05), ("box", (0.6, 0.35, 0.12), (0, 0.7, 0.85), "wh", 0.06),
                     ("box", (0.92, 1.0, 0.06), (0, -0.4, 0.83), "b", 0.03), *[("rod", (x, y, 0), (x, y, 0.6), 0.025, "m") for x in (-0.42, 0.42) for y in (-0.85, 0.85)],
                     ("box", (0.95, 0.05, 0.5), (0, 0.95, 0.9), "m", 0.02)), {"white": dict(a="#c9ccd0", b="#7fb0d8"), "green": dict(a="#c9ccd0", b="#7fbf9a"), "blue": dict(a="#c9ccd0", b="#2c5ea8")})
S["fridge"] = (P3(("box", (0.75, 0.65, 1.8), (0, 0, 0.9), "a", 0.1), ("box", (0.76, 0.02, 0.02), (0, -0.33, 1.25), "d"), ("rod", (0.3, -0.36, 1.35), (0.3, -0.36, 1.65), 0.02, "m"),
               ("rod", (0.3, -0.36, 0.7), (0.3, -0.36, 1.1), 0.02, "m")), {"retro_mint": dict(a="#a8d8c8"), "white": dict(a="#eeeeec"), "red": dict(a="#c8302a"), "steel": dict(a="#b9bcc0")})
S["kitchen_counter"] = (P3(("box", (2.4, 0.65, 0.88), (0, 0, 0.44), "a", 0.02), ("box", (2.45, 0.7, 0.05), (0, 0, 0.9), "b", 0.01), ("box", (2.4, 0.35, 0.7), (0, 0.15, 1.8), "a", 0.02),
                        *[("box", (0.55, 0.02, 0.7), (-0.9 + i * 0.6, -0.33, 0.44), "c", 0.01) for i in range(4)], ("cyl", 0.2, 0.1, (0.6, 0, 0.88), "m"), ("rod", (0.6, 0.2, 0.9), (0.6, 0.05, 1.15), 0.015, "m")),
                        {"cream": dict(a="#ece4d0", b="#9a9da2", c="#e2d6b8"), "mint": dict(a="#a8d8c8", b="#e8e8e6", c="#98c8b8"), "wood": dict(a="#8a5a34", b="#2a2a2a", c="#7a4a2a")})
S["bookshelf"] = (P3(("box", (1.4, 0.38, 2.0), (0, 0.02, 1.0), "a", 0.02), *[("box", (1.3, 0.3, 0.04), (0, -0.02, 0.1 + i * 0.47), "a") for i in range(5)],
                  *[("box", (0.07 + (k % 3) * 0.02, 0.26, 0.3 + (k % 2) * 0.06), (-0.58 + k * 0.105, -0.04, 0.28 + i * 0.47), ("x", "y", "z", "c")[(i + k) % 4], 0.005) for i in range(4) for k in range(11)]),
                  {"wood": dict(a="#6a4428", x="#8e2a24", y="#2c5ea8", z="#2f7a45", c="#d9b25a"), "white": dict(a="#e8e4dc", x="#c8302a", y="#3c6eb8", z="#f1c232", c="#8a5a34")})
S["bar_counter"] = (P3(("box", (3.5, 0.8, 1.05), (0, 0, 0.53), "a", 0.04), ("box", (3.6, 0.95, 0.07), (0, -0.05, 1.08), "b", 0.03), ("box", (3.5, 0.05, 0.06), (0, -0.42, 0.3), "gd"),
                    *[("cyl", 0.05, 0.28, (-1.3 + i * 0.4, 0.2, 1.25), ("x", "y")[i % 2]) for i in range(7)]),
                    {"wood": dict(a="#5a3420", b="#3a2418", x="#2f7a45", y="#c9a44a"), "neon": dict(a="#2a2a3a", b="#1d1d24", x="#e8475a", y="#2c9ab0")})
S["diner_booth"] = (P3(("box", (1.5, 0.55, 0.45), (0, 0.45, 0.23), "a", 0.06), ("box", (1.5, 0.18, 0.75), (0, 0.72, 0.6), "a", 0.06), ("box", (1.5, 0.55, 0.45), (0, -0.45, 0.23), "a", 0.06),
                    ("box", (1.5, 0.18, 0.75), (0, -0.72, 0.6), "a", 0.06), ("box", (1.2, 0.7, 0.05), (0, 0, 0.75), "b", 0.02), ("rod", (0, 0, 0), (0, 0, 0.73), 0.05, "m")),
                    {"red": dict(a="#c8302a", b="#e8e4dc"), "teal": dict(a="#2a9ab0", b="#f2f0ea"), "mustard": dict(a="#d9a632", b="#e8e4dc")})
S["envelope"] = (P3(("box", (0.26, 0.01, 0.17), (0, 0, 0.085), "a", 0.0), ("box", (0.2, 0.012, 0.02), (0, -0.001, 0.12), "b")),
                 {"white": dict(a="#f2f0ea", b="#c8302a"), "brown": dict(a="#c9a46a", b="#8a5a34"), "red": dict(a="#c8302a", b="#d9a441")})
S["key"] = (P3(("tor", 0.04, 0.012, (0, 0, 0.2), "a", "y"), ("box", (0.02, 0.01, 0.15), (0, 0, 0.09), "a"), ("box", (0.04, 0.01, 0.02), (0.02, 0, 0.03), "a")),
            {"gold": dict(a="#d9a441"), "steel": dict(a="#b9bcc0"), "rust": dict(a="#8a4a2e")})
S["coin"] = (P3(("cyl", 0.06, 0.015, (0, 0, 0.06), "a", "y", None, 24),), {"gold": dict(a="#d9a441"), "silver": dict(a="#c9ccd0"), "copper": dict(a="#b56a3a")})
S["banknote"] = (P3(("box", (0.3, 0.004, 0.15), (0, 0, 0.08), "a", 0.0), ("cyl", 0.035, 0.005, (0.07, 0, 0.08), "b", "y")),
                 {"green": dict(a="#7fa36a", b="#e8eedc"), "pink": dict(a="#d8a0b0", b="#f2e6ea"), "blue": dict(a="#7fa0c8", b="#e8eef4")})
S["gift_box"] = (P3(("box", (0.28, 0.24, 0.24), (0, 0, 0.12), "a", 0.01), ("box", (0.3, 0.05, 0.25), (0, 0, 0.125), "b"), ("box", (0.05, 0.26, 0.25), (0, 0, 0.125), "b"),
                 ("tor", 0.04, 0.012, (-0.03, 0, 0.27), "b", "y"), ("tor", 0.04, 0.012, (0.03, 0, 0.27), "b", "y")),
                 {"red": dict(a="#c8302a", b="#d9a441"), "blue": dict(a="#2c5ea8", b="#f2f0ea"), "green": dict(a="#2f7a45", b="#c8302a"), "gold": dict(a="#d9a441", b="#c8302a")})
S["packet"] = (P3(("box", (0.17, 0.05, 0.25), (0, 0, 0.13), "a", 0.01), ("box", (0.12, 0.052, 0.08), (0, 0, 0.15), "b")),
               {"red": dict(a="#c8302a", b="#f1c232"), "blue": dict(a="#2c5ea8", b="#f2f0ea"), "yellow": dict(a="#f1c232", b="#c8302a")})
S["ticket"] = (P3(("box", (0.2, 0.004, 0.09), (0, 0, 0.045), "a", 0.0), ("box", (0.004, 0.005, 0.09), (0.05, 0, 0.045), "b")),
               {"pink": dict(a="#f0b8c8", b="#8a2a4a"), "yellow": dict(a="#f1d27a", b="#8a5a2a"), "blue": dict(a="#a8c8e8", b="#2c5ea8")})
S["bank_card"] = (P3(("box", (0.17, 0.004, 0.11), (0, 0, 0.055), "a", 0.003), ("box", (0.03, 0.005, 0.025), (-0.05, 0, 0.06), "gd")),
                  {"blue": dict(a="#2c5ea8"), "black": dict(a="#1d1f22"), "gold": dict(a="#c9a44a")})
S["garland"] = (P3(*[("sph", 0.035, (0.16 * math.sin(a), 0, 0.42 - 0.38 * (1 - math.cos(a)) / 2), ("a", "b")[i % 2]) for i, a in enumerate([j * 0.21 for j in range(31)])]),
                {"marigold": dict(a="#ff9933", b="#f1c232"), "rose": dict(a="#c8302a", b="#e8475a"), "white": dict(a="#f2f0ea", b="#ff9933")})
S["chai_glass"] = (P3(("cyl", 0.032, 0.1, (0, 0, 0.05), "g", None, 0.038), ("cyl", 0.03, 0.07, (0, 0, 0.04), "a", None, 0.034)),
                   {"chai": dict(a="#b5763a"), "coffee": dict(a="#4a2a18"), "water": dict(a="#a8d0e8")})
S["book"] = (P3(("box", (0.22, 0.05, 0.29), (0, 0, 0.145), "a", 0.01), ("box", (0.2, 0.046, 0.27), (0.012, -0.002, 0.145), "wh")),
             {"red": dict(a="#a5302a"), "blue": dict(a="#2c5ea8"), "green": dict(a="#2f7a45"), "brown": dict(a="#6a4428")})
S["shopping_cart"] = (P3(("box", (0.9, 0.55, 0.45), (0, 0, 0.75), "a", 0.02), ("rod", (-0.45, -0.3, 0.98), (-0.45, 0.3, 0.98), 0.02, "b"),
                      *[("rod", (x, y, 0.5), (x, y, 0.08), 0.015, "a") for x in (-0.4, 0.4) for y in (-0.22, 0.22)], *[("cyl", 0.06, 0.04, (x, y, 0.06), "k", "y") for x in (-0.4, 0.4) for y in (-0.22, 0.22)]),
                      {"steel": dict(a="#b9bcc0", b="#c8302a"), "red": dict(a="#c8302a", b="#26292d"), "blue": dict(a="#2c5ea8", b="#f2f0ea")})
S["pachinko"] = (P3(("box", (0.8, 0.55, 1.95), (0, 0, 0.98), "a", 0.04), ("box", (0.62, 0.04, 0.9), (0, -0.28, 1.35), "s"), *[("sph", 0.02, (-0.25 + (i % 7) * 0.08, -0.31, 1.0 + (i // 7) * 0.12), "gd") for i in range(42)],
                 ("box", (0.7, 0.2, 0.15), (0, -0.33, 0.72), "b", 0.03)), {"pink": dict(a="#e8609a", b="#f1c232"), "gold": dict(a="#c9a44a", b="#c8302a"), "blue": dict(a="#2c6ab0", b="#f1c232")})
S["cubicle"] = (P3(("box", (1.7, 0.06, 1.35), (0, 0.42, 0.68), "a", 0.02), ("box", (0.06, 0.85, 1.35), (-0.82, 0, 0.68), "a", 0.02), ("box", (1.6, 0.75, 0.05), (0, 0, 0.74), "b", 0.01),
                ("box", (0.5, 0.05, 0.35), (0.1, 0.25, 1.0), "d", 0.02), ("box", (0.46, 0.06, 0.3), (0.1, 0.22, 1.0), "s")),
                {"grey": dict(a="#9a9da2", b="#e8e4dc"), "blue": dict(a="#5a7a9a", b="#e8e4dc"), "beige": dict(a="#c9b89a", b="#8a6a4a")})
S["vending_machine"] = (P3(("box", (0.95, 0.75, 1.85), (0, 0, 0.93), "a", 0.05), ("box", (0.6, 0.04, 1.2), (-0.12, -0.38, 1.1), "s"), *[("cyl", 0.04, 0.12, (-0.32 + (i % 5) * 0.12, -0.36, 0.72 + (i // 5) * 0.25), ("x", "y", "z")[i % 3]) for i in range(20)],
                        ("box", (0.2, 0.04, 0.35), (0.32, -0.38, 1.2), "d")), {"red": dict(a="#c8302a", x="#2c6ab0", y="#f1c232", z="#2f7a45"), "blue": dict(a="#2c5ea8", x="#c8302a", y="#f2f0ea", z="#f1c232")})
S["maneki_neko"] = (P3(("sph", 0.13, (0, 0, 0.14), "a", (1, 0.9, 1.1)), ("sph", 0.11, (0, 0, 0.36), "a"), ("cyl", 0.04, 0.05, (-0.07, 0, 0.47), "a", None, 0.0), ("cyl", 0.04, 0.05, (0.07, 0, 0.47), "a", None, 0.0),
                    ("sph", 0.04, (0.12, -0.04, 0.42), "a"), ("tor", 0.07, 0.015, (0, 0, 0.27), "rd"), ("sph", 0.03, (0, -0.09, 0.24), "gd")),
                    {"white": dict(a="#f2f0ea"), "gold": dict(a="#d9a441"), "black": dict(a="#26292d")})
# kinds covered by other families
REUSE = {"boat": ["blend/boat_row_white", "blend/boat_row_red", "blend/boat_fishing_blue"], "car": ["blend/car_hatch_red", "blend/car_sedan_blue", "blend/car_taxi_yellow", "blend/car_vintage_red"],
         "train_coach": ["blend/coach_wood_red", "blend/coach_wood_green", "blend/coach_night_lit"], "cycle": ["blend/bike_black", "blend/bike_basket"],
         "tree": ["blend/tree_oak_green", "blend/tree_autumn_orange", "blend/pine_mid", "blend/pine_snow_mid"]}


def role_mat(role, pal):
    if role in pal:
        v = pal[role]
        return lib.mat(v, 0.55) if isinstance(v, str) else lib.mat(*v)
    f = FIXED[role]
    return lib.mat(f[0], f[1], f[2] if len(f) > 2 else 0.0, f[3] if len(f) > 3 else None, f[4] if len(f) > 4 else 2.0)


def build(parts, pal):
    out = []
    for p in parts:
        k = p[0]
        if k == "box":
            out.append(lib.box(p[1], p[2], role_mat(p[3], pal), p[4] if len(p) > 4 else 0.02))
        elif k == "cyl":
            ax = p[5] if len(p) > 5 else None
            rot = (math.pi / 2, 0, 0) if ax == "y" else (0, math.pi / 2, 0) if ax == "x" else (0, 0, 0)
            seg = p[7] if len(p) > 7 else (24 if p[1] > 0.08 else 10)  # small parts: fewer segments
            out.append(lib.cyl(p[1], p[2], p[3], role_mat(p[4], pal), rot=rot, seg=seg, bevel=0.01, r2=p[6] if len(p) > 6 else None))
        elif k == "sph":
            sm = p[1] < 0.06
            out.append(lib.sphere(p[1], p[2], role_mat(p[3], pal), 8 if sm else 16, 5 if sm else 10, scale=p[4] if len(p) > 4 else (1, 1, 1)))
        elif k == "tor":
            ax = p[5] if len(p) > 5 else None
            rot = (math.pi / 2, 0, 0) if ax == "y" else (0, math.pi / 2, 0) if ax == "x" else (0, 0, 0)
            out.append(lib.torus(p[1], p[2], p[3], role_mat(p[4], pal), rot=rot, seg=28, mseg=6))
        elif k == "rod":
            out.append(lib.rod(p[1], p[2], p[3], role_mat(p[4], pal)))
        elif k == "txt":
            bpy.ops.object.text_add(location=p[2], rotation=(math.pi / 2, 0, 0))
            t = bpy.context.object
            t.data.body, t.data.size, t.data.extrude, t.data.align_x = p[1], p[3], 0.004, "CENTER"
            bpy.ops.object.convert(target="MESH")
            t.data.materials.append(role_mat(p[4], pal))
            out.append(t)
    return lib.join(out, "thing")


def main():
    a = lib.argv()
    only = a[a.index("--only") + 1].split(",") if "--only" in a else None
    prev = Path(a[a.index("--preview") + 1]) if "--preview" in a else None
    things = json.loads((lib.SKILL / "library" / "environments" / "things.json").read_text(encoding="utf-8"))
    recs, links = [], {}
    for kind, spec in S.items():
        if only and kind not in only:
            continue
        if spec is None:
            continue
        parts, pals = spec
        th = things.get(kind, {})
        tw, thh, td = th.get("size", [1, 1, 1])
        links[kind] = []
        for var, pal in pals.items():
            lib.reset()
            o = build(parts, pal)
            bpy.context.view_layer.update()
            h = max(o.dimensions.z, 1e-3)
            k = thh / h
            o.scale = (k, k, k)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            vid = f"{kind}__{var}"
            recs.append(lib.export(o, "things", vid, {"thing": kind, "variant": var, "what": f"{var} {kind.replace('_', ' ')} ({th.get('what', kind)})"[:160],
                                                         "tags": ["thing", var], "hand": bool(th.get("hand")), "words": th.get("words", [kind])}))
            links[kind].append(f"blend/{vid}")
            if prev:
                lib.preview(o, prev / f"{vid}.png")
    if not only:
        lib.write_catalog("things", recs)
        for kind, names in REUSE.items():
            links[kind] = names
        (lib.CAT / "thing_models.json").write_text(json.dumps(links, indent=1), encoding="utf-8")


main()
