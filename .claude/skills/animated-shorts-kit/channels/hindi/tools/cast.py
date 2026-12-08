#!/usr/bin/env python3
"""Indian cast library as code: draws every role id of profiles.json library.roles as a flat 2D sprite (RGBA, PIL),
in the reference look — thick dark outline, big round warm-brown head, black hair cap with a white highlight swoosh,
dot eyes, egg torso, tube arms, two thin straight legs, tiny shoes. Poses and expressions are profiles.json
library.poses / library.expressions. The same sprites can be exported as PNG textures for a 3D engine
(flat characters inside a 3D set, like the references).

  python3 tools/cast.py sheet out.png          # contact sheet of all roles
  python3 tools/cast.py export out_dir/         # every role x pose x expression as PNG (for an engine)
  import: sprite(role, pose, expression, height_px) -> PIL.Image
"""

import math
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw

INK = (27, 24, 22, 255)
SKIN = {"a": (201, 123, 61), "b": (184, 106, 51), "c": (214, 148, 88), "d": (154, 90, 44)}
CHECK_BLUE, CHECK_RED, CHECK_GREEN = (88, 150, 210), (205, 60, 55), (60, 150, 90)

# role -> look. torso: base colour; pattern: none/check; lower: jeans/trousers/lungi/dhoti/saree/salwar; hat: none/gandhi/pagdi/cap_white/cap_green
ROLES = {
    "hero_hustler": {"skin": "a", "torso": (240, 178, 30), "vest": True, "lower": "jeans", "lower_col": (47, 93, 168), "hat": None, "extra": ["earphones"]},
    "hero_check": {
        "skin": "b",
        "torso": (120, 170, 225),
        "pattern": "check",
        "pat_col": (60, 100, 170),
        "lower": "trousers",
        "lower_col": (60, 60, 70),
        "hat": None,
    },
    "hero_girl": {
        "skin": "c",
        "torso": (30, 150, 150),
        "lower": "salwar",
        "lower_col": (240, 230, 210),
        "hat": None,
        "female": True,
        "extra": ["dupatta", "braid"],
    },
    "chaiwala": {"skin": "b", "torso": (200, 50, 140), "lower": "trousers", "lower_col": (230, 230, 225), "hat": "cap_white", "extra": ["gamchha_green"]},
    "thelewala": {"skin": "a", "torso": (70, 160, 80), "lower": "lungi", "lower_col": (215, 195, 90), "hat": "gandhi", "extra": ["moustache"]},
    "dhaba_owner": {
        "skin": "d",
        "torso": (245, 245, 240),
        "lower": "lungi",
        "lower_col": (70, 110, 190),
        "hat": "pagdi",
        "hat_col": (240, 140, 30),
        "extra": ["moustache"],
    },
    "contractor": {
        "skin": "b",
        "torso": (245, 245, 240),
        "lower": "trousers",
        "lower_col": (90, 80, 70),
        "hat": None,
        "extra": ["gamchha_red", "moustache", "glasses"],
    },
    "aadhati": {"skin": "c", "torso": (245, 245, 240), "lower": "dhoti", "lower_col": (245, 245, 240), "hat": "gandhi", "extra": ["moustache"]},
    "aunty": {
        "skin": "b",
        "torso": (40, 140, 70),
        "lower": "saree",
        "lower_col": (40, 140, 70),
        "border": (240, 200, 40),
        "hat": None,
        "female": True,
        "extra": ["bindi", "bun"],
    },
    "village_women": {
        "skin": "d",
        "torso": (235, 120, 40),
        "lower": "saree",
        "lower_col": (235, 120, 40),
        "border": (150, 70, 160),
        "hat": None,
        "female": True,
        "extra": ["bindi", "bun"],
    },
    "nursery_owner": {"skin": "a", "torso": (80, 170, 80), "lower": "trousers", "lower_col": (240, 240, 235), "hat": "cap_green", "extra": ["glasses"]},
    "elder_farmer": {
        "skin": "d",
        "torso": (245, 245, 240),
        "lower": "dhoti",
        "lower_col": (245, 245, 240),
        "hat": "pagdi",
        "hat_col": (235, 120, 40),
        "extra": ["moustache_white"],
    },
    "uncle_shirt": {
        "skin": "c",
        "torso": (110, 160, 220),
        "pattern": "check",
        "pat_col": (50, 90, 160),
        "lower": "trousers",
        "lower_col": (70, 60, 55),
        "hat": None,
        "extra": ["moustache", "glasses"],
    },
    # 2026-12-03: the rest of the kit's Hindi cast (CHARACTERS.md "## Hindi cast"), same ids, 2D fallback looks
    "kirana_owner": {
        "skin": "b",
        "torso": (232, 200, 120),
        "lower": "trousers",
        "lower_col": (240, 240, 235),
        "hat": "gandhi",
        "extra": ["moustache", "glasses"],
    },
    "auto_driver": {"skin": "d", "torso": (200, 168, 104), "lower": "trousers", "lower_col": (90, 74, 58), "hat": None, "extra": ["moustache"]},
    "indian_cop": {
        "skin": "b",
        "torso": (184, 152, 90),
        "lower": "trousers",
        "lower_col": (168, 138, 78),
        "hat": "cap",
        "hat_col": (184, 152, 90),
        "extra": ["moustache"],
    },
    "bank_babu": {"skin": "c", "torso": (74, 74, 88), "lower": "trousers", "lower_col": (58, 58, 70), "hat": None, "extra": ["glasses"]},
    "dadi": {
        "skin": "b",
        "torso": (244, 234, 214),
        "lower": "saree",
        "lower_col": (244, 234, 214),
        "border": (201, 162, 106),
        "hat": None,
        "female": True,
        "extra": ["bun", "glasses", "hair_white"],
    },
    "sabziwali": {
        "skin": "d",
        "torso": (90, 160, 74),
        "lower": "saree",
        "lower_col": (90, 160, 74),
        "border": (242, 194, 58),
        "hat": None,
        "female": True,
        "extra": ["bindi", "bun"],
    },
    "student": {
        "skin": "a",
        "torso": (244, 241, 234),
        "pattern": "check",
        "pat_col": (58, 120, 192),
        "lower": "trousers",
        "lower_col": (58, 58, 72),
        "hat": None,
        "extra": [],
    },
    "delivery_boy": {
        "skin": "b",
        "torso": (226, 104, 63),
        "lower": "trousers",
        "lower_col": (58, 58, 72),
        "hat": "cap",
        "hat_col": (226, 104, 63),
        "extra": [],
    },
    "bachcha": {"skin": "b", "torso": (244, 241, 234), "lower": "trousers", "lower_col": (58, 90, 154), "hat": None, "extra": []},
    "bachchi": {"skin": "a", "torso": (226, 104, 63), "lower": "salwar", "lower_col": (244, 241, 234), "hat": None, "female": True, "extra": ["braid"]},
    "pandit": {"skin": "b", "torso": (239, 138, 42), "lower": "dhoti", "lower_col": (244, 241, 234), "hat": None, "extra": []},
    "masterji": {
        "skin": "c",
        "torso": (244, 241, 234),
        "lower": "trousers",
        "lower_col": (90, 74, 58),
        "hat": None,
        "extra": ["glasses", "moustache", "hair_white"],
    },
    "doctor_sahab": {"skin": "a", "torso": (244, 241, 234), "lower": "trousers", "lower_col": (58, 58, 70), "hat": None, "extra": ["glasses"]},
    "nurse_didi": {
        "skin": "a",
        "torso": (244, 241, 234),
        "lower": "salwar",
        "lower_col": (244, 241, 234),
        "hat": "cap_white",
        "female": True,
        "extra": ["bun"],
    },
    "chowkidar": {
        "skin": "d",
        "torso": (58, 74, 106),
        "lower": "trousers",
        "lower_col": (42, 58, 90),
        "hat": "cap",
        "hat_col": (42, 58, 90),
        "extra": ["moustache"],
    },
    "naai": {"skin": "b", "torso": (244, 241, 234), "lower": "trousers", "lower_col": (58, 90, 154), "hat": None, "extra": ["moustache"]},
    "darzi": {"skin": "c", "torso": (122, 176, 224), "lower": "trousers", "lower_col": (244, 241, 234), "hat": "gandhi", "extra": ["glasses"]},
    "doodhwala": {
        "skin": "d",
        "torso": (244, 241, 234),
        "lower": "dhoti",
        "lower_col": (244, 241, 234),
        "hat": "pagdi",
        "hat_col": (244, 241, 234),
        "extra": ["moustache"],
    },
    "sahukar": {"skin": "c", "torso": (232, 200, 120), "lower": "dhoti", "lower_col": (244, 241, 234), "hat": "gandhi", "extra": ["moustache", "glasses"]},
    "makaan_malik": {"skin": "b", "torso": (160, 112, 74), "lower": "trousers", "lower_col": (244, 241, 234), "hat": None, "extra": ["moustache", "glasses"]},
    "mummy": {
        "skin": "a",
        "torso": (201, 55, 42),
        "lower": "saree",
        "lower_col": (201, 55, 42),
        "border": (242, 194, 58),
        "hat": None,
        "female": True,
        "extra": ["bindi", "bun"],
    },
    "papa": {
        "skin": "c",
        "torso": (200, 212, 224),
        "pattern": "check",
        "pat_col": (90, 120, 160),
        "lower": "trousers",
        "lower_col": (90, 74, 58),
        "hat": None,
        "extra": ["moustache", "glasses"],
    },
    "dadaji": {
        "skin": "b",
        "torso": (244, 241, 234),
        "lower": "trousers",
        "lower_col": (244, 241, 234),
        "hat": None,
        "extra": ["moustache_white", "glasses", "hair_white"],
    },
    "techie": {"skin": "a", "torso": (42, 42, 54), "lower": "jeans", "lower_col": (58, 90, 154), "hat": None, "extra": ["glasses"]},
    "office_boss": {"skin": "c", "torso": (58, 58, 70), "lower": "trousers", "lower_col": (58, 58, 70), "hat": None, "extra": ["moustache"]},
}
POSES = ["idle", "wave", "arms_up", "hand_hip", "point", "head_scratch", "talk", "arms_crossed", "hold_up", "walk"]
EXPRESSIONS = ["smile", "calm_closed", "shout", "worried", "confused", "sad", "laugh", "shock", "proud"]
SS = 3  # supersampling


def _pattern_check(d, box, col, step):
    x0, y0, x1, y1 = box
    for x in range(int(x0), int(x1), step):
        d.line([(x, y0), (x, y1)], fill=col + (255,), width=max(1, step // 4))
    for y in range(int(y0), int(y1), step):
        d.line([(x0, y), (x1, y)], fill=col + (255,), width=max(1, step // 4))


@lru_cache(maxsize=512)
def sprite(role, pose="idle", expression="smile", height=600):
    L = ROLES[role]
    H = height * SS
    W = int(H * 0.75)
    im = Image.new("RGBA", (W, int(H * 1.12)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ow = max(2, int(H * 0.012))
    cx = W // 2
    top = int(H * 0.12)
    hd = H * 0.38
    head = (cx - hd / 2, top, cx + hd / 2, top + hd)
    t_top = top + hd * 0.86
    tw, th = H * 0.29, H * 0.40
    torso = (cx - tw / 2, t_top, cx + tw / 2, t_top + th)
    leg_top = t_top + th * 0.86
    foot_y = top + H * 0.98
    skin = SKIN[L["skin"]] + (255,)
    # ---- legs / lower garment
    lw = H * 0.036
    gap = H * 0.045
    lx = [cx - gap - lw / 2, cx + gap - lw / 2]
    if pose == "walk":
        lx = [cx - gap * 1.8 - lw / 2, cx + gap * 1.6 - lw / 2]
    low = L["lower"]
    if low in ("lungi", "dhoti", "saree", "salwar"):
        hem = leg_top + (foot_y - leg_top) * (0.78 if low != "dhoti" else 0.62)
        col = L["lower_col"] + (255,)
        d.polygon(
            [(cx - tw * 0.42, leg_top - th * 0.1), (cx + tw * 0.42, leg_top - th * 0.1), (cx + tw * 0.5, hem), (cx - tw * 0.5, hem)],
            fill=col,
            outline=INK,
            width=ow,
        )
        if low == "lungi":
            _pattern_check(d, (cx - tw * 0.48, leg_top, cx + tw * 0.48, hem - ow), tuple(max(0, c - 70) for c in L["lower_col"]), int(H * 0.03))
        if low == "saree":
            d.line([(cx - tw * 0.5, hem - ow * 2), (cx + tw * 0.5, hem - ow * 2)], fill=L["border"] + (255,), width=int(H * 0.02))
        for x in lx:
            d.rectangle((x, hem - ow, x + lw, foot_y), fill=skin if low != "salwar" else col, outline=INK, width=ow)
    else:
        col = L["lower_col"] + (255,)
        for x in lx:
            d.rectangle((x, leg_top, x + lw, foot_y), fill=col, outline=INK, width=ow)
    for x in lx:
        d.ellipse((x - lw * 0.6, foot_y - lw * 0.5, x + lw * 1.5, foot_y + lw * 0.7), fill=(45, 35, 30, 255), outline=INK, width=ow)
    # ---- arms (behind torso for some poses)
    sh_y = t_top + th * 0.18
    shl, shr = (cx - tw * 0.42, sh_y), (cx + tw * 0.42, sh_y)
    al = H * 0.27
    aw = max(3, int(H * 0.024))

    def arm(start, ang_deg, length=al, bend=None):
        a = math.radians(ang_deg)
        mid = (start[0] + math.cos(a) * length * 0.5, start[1] + math.sin(a) * length * 0.5)
        if bend is not None:
            b = math.radians(bend)
            end = (mid[0] + math.cos(b) * length * 0.5, mid[1] + math.sin(b) * length * 0.5)
        else:
            end = (start[0] + math.cos(a) * length, start[1] + math.sin(a) * length)
        d.line([start, mid, end], fill=INK, width=aw + ow, joint="curve")
        d.line([start, mid, end], fill=skin, width=max(1, aw - ow), joint="curve")
        r = H * 0.022
        d.ellipse((end[0] - r, end[1] - r, end[0] + r, end[1] + r), fill=skin, outline=INK, width=ow)
        return end

    arms = {
        "idle": [(105, None), (75, None)],
        "wave": [(105, None), (-60, -95)],
        "arms_up": [(-120, -100), (-60, -80)],
        "hand_hip": [(140, 40), (40, 140)],
        "point": [(105, None), (-5, None)],
        "head_scratch": [(105, None), (-70, -170)],
        "talk": [(105, None), (20, -10)],
        "arms_crossed": [(60, 0), (120, 180)],
        "hold_up": [(105, None), (-75, -90)],
        "walk": [(115, None), (65, None)],
    }[pose]
    # ---- torso
    tcol = L["torso"] + (255,)
    d.ellipse(torso, fill=tcol, outline=INK, width=ow)
    if L.get("pattern") == "check":
        mask = Image.new("L", im.size, 0)
        ImageDraw.Draw(mask).ellipse(torso, fill=255)
        pat = Image.new("RGBA", im.size, (0, 0, 0, 0))
        _pattern_check(ImageDraw.Draw(pat), torso, L["pat_col"], int(H * 0.035))
        im.paste(pat, (0, 0), Image.composite(pat, Image.new("RGBA", im.size), mask))
        d = ImageDraw.Draw(im)
        d.ellipse(torso, outline=INK, width=ow)
    if L.get("vest"):
        d.line([(cx, t_top + th * 0.08), (cx, t_top + th * 0.95)], fill=INK, width=ow)
    extra = L.get("extra", [])
    if "dupatta" in extra or L["lower"] == "saree":
        bc = L.get("border", (240, 200, 60)) + (255,)
        d.line([(cx + tw * 0.35, t_top + th * 0.05), (cx - tw * 0.38, t_top + th * 0.75)], fill=bc, width=int(H * 0.035))
    if "gamchha_green" in extra or "gamchha_red" in extra:
        gc = CHECK_GREEN if "gamchha_green" in extra else CHECK_RED
        d.line([(cx - tw * 0.25, t_top + th * 0.05), (cx - tw * 0.2, t_top + th * 0.6)], fill=gc + (255,), width=int(H * 0.04))
        d.line([(cx + tw * 0.25, t_top + th * 0.05), (cx + tw * 0.2, t_top + th * 0.6)], fill=gc + (255,), width=int(H * 0.04))
    for start, (a, b) in zip((shl, shr), arms):
        if pose == "arms_crossed":
            d.rectangle((cx - tw * 0.4, t_top + th * 0.42, cx + tw * 0.4, t_top + th * 0.56), fill=skin, outline=INK, width=ow)
            break
        arm(start, a, bend=b)
    if "earphones" in extra:
        d.arc((cx - hd * 0.35, t_top - hd * 0.1, cx + hd * 0.35, t_top + th * 0.35), 20, 160, fill=(250, 250, 250, 255), width=int(H * 0.008))
    # ---- head
    d.ellipse(head, fill=skin, outline=INK, width=ow)
    female = L.get("female")
    hx0, hy0, hx1, hy1 = head
    if "bun" in extra:
        d.ellipse(
            (hx1 - hd * 0.25, hy0 - hd * 0.02, hx1 + hd * 0.08, hy0 + hd * 0.3),
            fill=(236, 234, 230, 255) if "hair_white" in extra else (20, 18, 18, 255),
            outline=INK,
            width=ow,
        )
    if "braid" in extra:
        d.rectangle((hx1 - hd * 0.12, hy0 + hd * 0.5, hx1 - hd * 0.02, hy1 + hd * 0.55), fill=(20, 18, 18, 255), outline=INK, width=ow)
    hat = L.get("hat")
    if hat in (None, "cap_green", "cap"):
        hair = (236, 234, 230, 255) if "hair_white" in extra else (20, 18, 18, 255)
        d.chord((hx0, hy0, hx1, hy1 - hd * 0.12), 180, 360, fill=hair, outline=INK, width=ow)
        if not female:
            d.arc((hx0 + hd * 0.55, hy0 + hd * 0.08, hx0 + hd * 0.85, hy0 + hd * 0.32), 200, 330, fill=(255, 255, 255, 255), width=int(H * 0.012))
    if hat == "gandhi":
        d.polygon(
            [(hx0 + hd * 0.08, hy0 + hd * 0.22), (hx1 - hd * 0.08, hy0 + hd * 0.22), (hx1 - hd * 0.18, hy0 - hd * 0.08), (hx0 + hd * 0.18, hy0 - hd * 0.08)],
            fill=(250, 250, 248, 255),
            outline=INK,
        )
        d.line(
            [
                (hx0 + hd * 0.08, hy0 + hd * 0.22),
                (hx1 - hd * 0.08, hy0 + hd * 0.22),
                (hx1 - hd * 0.18, hy0 - hd * 0.08),
                (hx0 + hd * 0.18, hy0 - hd * 0.08),
                (hx0 + hd * 0.08, hy0 + hd * 0.22),
            ],
            fill=INK,
            width=ow,
        )
    if hat == "pagdi":
        hc = L["hat_col"] + (255,)
        d.ellipse((hx0 - hd * 0.04, hy0 - hd * 0.12, hx1 + hd * 0.04, hy0 + hd * 0.42), fill=hc, outline=INK, width=ow)
        for k in range(3):
            y = hy0 + hd * (0.0 + k * 0.12)
            d.arc((hx0, y - hd * 0.05, hx1, y + hd * 0.25), 200, 340, fill=tuple(max(0, c - 50) for c in L["hat_col"]) + (255,), width=ow)
    if hat == "cap_white":
        d.chord((hx0 + hd * 0.05, hy0 - hd * 0.05, hx1 - hd * 0.05, hy0 + hd * 0.5), 180, 360, fill=(250, 250, 248, 255), outline=INK, width=ow)
    if hat == "cap":  # a uniform / work cap in hat_col (police khaki, watchman navy, delivery orange)
        hc = L["hat_col"]
        d.chord((hx0 + hd * 0.02, hy0 - hd * 0.06, hx1 - hd * 0.02, hy0 + hd * 0.48), 180, 360, fill=hc + (255,), outline=INK, width=ow)
        d.rectangle(
            (hx0 - hd * 0.02, hy0 + hd * 0.18, hx1 + hd * 0.02, hy0 + hd * 0.24), fill=tuple(max(0, c - 40) for c in hc) + (255,), outline=INK, width=ow
        )
    if hat == "cap_green":
        d.chord((hx0 + hd * 0.02, hy0 - hd * 0.06, hx1 - hd * 0.02, hy0 + hd * 0.48), 180, 360, fill=(60, 150, 70, 255), outline=INK, width=ow)
        d.rectangle((hx0 - hd * 0.02, hy0 + hd * 0.18, hx1 + hd * 0.02, hy0 + hd * 0.24), fill=(40, 120, 55, 255), outline=INK, width=ow)
    # ---- face
    ey = hy0 + hd * 0.6
    exl, exr = hx0 + hd * 0.36, hx0 + hd * 0.64
    er = hd * 0.045
    mouth_y = hy0 + hd * 0.78
    closed = expression in ("calm_closed", "laugh", "proud")
    if expression == "shock":
        for ex in (exl, exr):
            d.ellipse((ex - er * 2.2, ey - er * 2.2, ex + er * 2.2, ey + er * 2.2), fill=(255, 255, 255, 255), outline=INK, width=ow)
            d.ellipse((ex - er * 0.8, ey - er * 0.8, ex + er * 0.8, ey + er * 0.8), fill=INK)
    elif closed:
        for ex in (exl, exr):
            d.arc((ex - er * 2, ey - er * 1.5, ex + er * 2, ey + er * 1.5), 200, 340, fill=INK, width=ow + 1)
    else:
        for ex in (exl, exr):
            d.ellipse((ex - er, ey - er * 1.3, ex + er, ey + er * 1.3), fill=INK)
    if expression in ("worried", "sad"):
        d.line([(exl - er * 2, ey - er * 3.2), (exl + er * 1.5, ey - er * 4)], fill=INK, width=ow)
        d.line([(exr + er * 2, ey - er * 3.2), (exr - er * 1.5, ey - er * 4)], fill=INK, width=ow)
    if "glasses" in extra:
        for ex in (exl, exr):
            d.ellipse((ex - er * 3, ey - er * 3, ex + er * 3, ey + er * 3), outline=INK, width=ow)
        d.line([(exl + er * 3, ey), (exr - er * 3, ey)], fill=INK, width=ow)
    if "bindi" in extra:
        d.ellipse((cx - er * 0.9, ey - er * 4.2, cx + er * 0.9, ey - er * 2.4), fill=(200, 30, 40, 255))
    mw = hd * 0.16
    if expression in ("shout", "laugh"):
        d.ellipse((cx - mw * 0.7, mouth_y - mw * 0.35, cx + mw * 0.7, mouth_y + mw * 0.75), fill=(110, 30, 25, 255), outline=INK, width=ow)
    elif expression == "shock":
        d.ellipse((cx - mw * 0.35, mouth_y - mw * 0.2, cx + mw * 0.35, mouth_y + mw * 0.55), fill=(110, 30, 25, 255), outline=INK, width=ow)
    elif expression in ("sad", "worried"):
        d.arc((cx - mw, mouth_y, cx + mw, mouth_y + mw * 0.9), 200, 340, fill=INK, width=ow)
    elif expression == "confused":
        d.line([(cx - mw * 0.6, mouth_y + mw * 0.2), (cx + mw * 0.6, mouth_y + mw * 0.05)], fill=INK, width=ow)
    else:
        d.arc((cx - mw, mouth_y - mw * 0.6, cx + mw, mouth_y + mw * 0.4), 20, 160, fill=INK, width=ow)
    if "moustache" in extra or "moustache_white" in extra:
        mc = (250, 250, 250, 255) if "moustache_white" in extra else INK
        d.chord((cx - mw * 1.1, mouth_y - mw * 0.7, cx + mw * 1.1, mouth_y + mw * 0.1), 180, 360, fill=mc, outline=INK, width=max(1, ow // 2))
    if expression == "worried":
        d.ellipse((hx1 - hd * 0.12, hy0 + hd * 0.3, hx1 - hd * 0.02, hy0 + hd * 0.46), fill=(120, 190, 240, 255), outline=INK, width=max(1, ow // 2))
    if expression == "confused":
        for k, c in enumerate([(230, 60, 60), (60, 120, 230), (60, 170, 90)]):
            x = cx - hd * 0.25 + k * hd * 0.25
            d.text((x, hy0 - hd * 0.32), "?", fill=c + (255,), font_size=int(hd * 0.28), stroke_width=ow // 2, stroke_fill=INK)
    return im.resize((W // SS, im.height // SS), Image.LANCZOS)


def sheet(path):
    roles = list(ROLES)
    cw, chh = 260, 330
    im = Image.new("RGBA", (cw * 7, chh * 2 + 10), (238, 226, 204, 255))
    poses = ["wave", "idle", "arms_up", "point", "hand_hip", "talk", "head_scratch"]
    exprs = ["smile", "calm_closed", "shout", "laugh", "worried", "confused", "sad"]
    for k, r in enumerate(roles):
        sp = sprite(r, poses[k % len(poses)], exprs[k % len(exprs)], 300)
        im.alpha_composite(sp, ((k % 7) * cw + (cw - sp.width) // 2, (k // 7) * chh + 5))
        ImageDraw.Draw(im).text(((k % 7) * cw + 10, (k // 7) * chh + 305), r, fill=(20, 20, 20, 255), font_size=18)
    im.convert("RGB").save(path)


if __name__ == "__main__":
    if sys.argv[1] == "sheet":
        sheet(sys.argv[2])
    elif sys.argv[1] == "export":
        out = Path(sys.argv[2])
        out.mkdir(parents=True, exist_ok=True)
        for r in ROLES:
            for p in POSES:
                for e in EXPRESSIONS:
                    sprite(r, p, e, 800).save(out / f"{r}__{p}__{e}.png")
        print(f"exported {len(ROLES) * len(POSES) * len(EXPRESSIONS)} sprites -> {out}")
