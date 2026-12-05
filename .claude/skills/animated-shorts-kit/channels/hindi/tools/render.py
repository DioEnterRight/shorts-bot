#!/usr/bin/env python3
"""Animatic renderer: timeline.json -> MP4 (picture only). It draws everything the references show in 2D exactly as
specified — Indian cast sprites (tools/cast.py), Roman Hinglish captions with the reference styles, every overlay kind
with the measured enter animations, the corner handle, the outro card — over simple painted placeholder sets with the
reference light presets and the timeline's camera keys.

What it is NOT: the 3D toon world of the references. The sets here are flat placeholders so that timing, captions,
overlays, cast, camera rhythm and audio can be produced and checked end to end with free tools. A 3D engine renders the
same timeline (shots/camera_keys/acting are engine-neutral) and composites this file's overlay+caption layer on top
(--layer-only writes that layer as a transparent ProRes 4444 .mov).

  python3 tools/render.py timeline.json script.json out.mp4 [--w 720] [--layer-only] [--fonts DIR]
Fonts (OFL, from github.com/google/fonts): Baloo2[wght].ttf, Poppins-ExtraBold.ttf. tools/fetch_assets.sh gets them.
"""

import math
import random
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import face_avoid
import outro as outro_card
from cast import sprite
from common import load
from PIL import Image, ImageDraw, ImageFont

LIGHT = {
    "day": None,
    "golden": ((255, 176, 96), 0.28),
    "dusk": ((96, 92, 200), 0.42),
    "night": ((30, 40, 105), 0.55),
    "festive_night": ((40, 30, 95), 0.5),
    "sunset": ((255, 130, 110), 0.30),
    "interior": ((255, 214, 160), 0.16),
}
CHAR_H = {"EWS": 0.12, "aerial": 0.11, "WS": 0.26, "FS": 0.4, "MS": 0.5, "MCU": 0.68, "CU": 1.05, "ECU": 1.3, "insert": 0.45}
BG_Z = {"EWS": 1.0, "aerial": 1.0, "WS": 1.0, "FS": 1.04, "MS": 1.12, "MCU": 1.26, "CU": 1.4, "ECU": 1.6, "insert": 1.3}
INK = (27, 24, 22)
CREAM = (255, 246, 227)


class Fonts:
    def __init__(self, d):
        self.dir = Path(d)
        self._cache = {}

    def get(self, size, weight="ExtraBold"):
        if (size, weight) not in self._cache:
            f = ImageFont.truetype(str(self.dir / "Baloo2[wght].ttf"), size)
            f.set_variation_by_name(weight)
            self._cache[size, weight] = f
        return self._cache[size, weight]


# ---------------------------------------------------------------- placeholder sets
def _sky(d, W, H, top, bot):
    for y in range(int(H * 0.6)):
        t = y / (H * 0.6)
        d.line([(0, y), (W, y)], fill=tuple(int(top[k] * (1 - t) + bot[k] * t) for k in range(3)))


@lru_cache(maxsize=32)
def painted_set(name, light, W, H):
    rnd = random.Random(name)
    im = Image.new("RGB", (W, H), (230, 220, 200))
    d = ImageDraw.Draw(im)
    _sky(d, W, H, (120, 180, 235), (225, 235, 240))
    ground = {"field": (95, 150, 70), "nursery": (120, 170, 90)}.get(name, (196, 160, 112))
    d.rectangle((0, int(H * 0.62), W, H), fill=ground)
    if name in (
        "bazaar_street",
        "dhaba_row",
        "colony_street",
        "temple_stall",
        "cold_storage",
        "construction_site",
        "workshop_yard",
        "nursery",
        "village_house",
        "mandi_shed",
    ):
        n = 3
        for k in range(n):
            x0, x1 = int(W * k / n) + 6, int(W * (k + 1) / n) - 6
            wall = [(150, 120, 190), (200, 120, 140), (120, 160, 200), (220, 190, 120), (170, 90, 70)][rnd.randrange(5)]
            if name in ("workshop_yard", "construction_site"):
                wall = (170, 80, 60)
            if name == "village_house":
                wall = (196, 110, 70)
            d.rectangle((x0, int(H * 0.18), x1, int(H * 0.62)), fill=wall, outline=INK, width=3)
            if name in ("workshop_yard", "construction_site", "village_house"):
                for y in range(int(H * 0.2), int(H * 0.62), 22):
                    off = 0 if (y // 22) % 2 else 20
                    for x in range(x0 + off, x1, 40):
                        d.rectangle((x, y, x + 36, y + 18), outline=(130, 60, 45), width=2)
            if name in ("bazaar_street", "dhaba_row", "temple_stall"):
                stripe = [(230, 60, 60), (250, 210, 60), (60, 120, 210)][k % 3]
                for s in range(x0, x1, 30):
                    d.rectangle((s, int(H * 0.25), s + 15, int(H * 0.29)), fill=stripe)
                for y in range(int(H * 0.31), int(H * 0.5), 26):
                    for x in range(x0 + 10, x1 - 10, 16):
                        d.rectangle((x, y, x + 12, y + 20), fill=tuple(rnd.randrange(60, 240) for _ in range(3)))
                d.rectangle((x0, int(H * 0.19), x1, int(H * 0.24)), fill=(200, 40, 40), outline=INK, width=2)
    if name == "temple_stall":
        cx = W * 0.5
        d.polygon([(cx - W * 0.18, H * 0.42), (cx + W * 0.18, H * 0.42), (cx, H * 0.12)], fill=(240, 200, 140), outline=INK, width=4)
        for k in range(14):
            x = W * 0.1 + k * W * 0.06
            d.ellipse((x, H * 0.43, x + 16, H * 0.43 + 16), fill=(245, 140, 30), outline=INK)
        for k in range(60):
            x, y = rnd.uniform(W * 0.05, W * 0.45), rnd.uniform(H * 0.62, H * 0.7)
            d.ellipse((x, y, x + 26, y + 26), fill=rnd.choice([(245, 140, 30), (250, 190, 40), (230, 100, 20)]), outline=INK)
    if name == "workshop_yard":
        d.ellipse((W * 0.02, H * 0.15, W * 0.3, H * 0.4), fill=(70, 150, 70), outline=INK, width=3)
        d.rectangle((W * 0.55, H * 0.6, W * 0.95, H * 0.67), fill=(60, 120, 210), outline=INK, width=3)
    if name == "desk_insert":
        im.paste((230, 200, 160), (0, 0, W, H))
        d.rectangle((0, int(H * 0.55), W, H), fill=(150, 95, 55))
        d.rectangle((W * 0.18, H * 0.6, W * 0.82, H * 0.74), fill=(250, 245, 230), outline=INK, width=4)
        d.line([(W * 0.5, H * 0.6), (W * 0.5, H * 0.74)], fill=INK, width=3)
        for y in range(int(H * 0.62), int(H * 0.73), 18):
            d.line([(W * 0.21, y), (W * 0.47, y)], fill=(170, 170, 200), width=2)
            d.line([(W * 0.53, y), (W * 0.79, y)], fill=(170, 170, 200), width=2)
    if name == "field":
        for r in range(12):
            y = H * 0.62 + r * H * 0.03
            for x in range(0, W, 26):
                d.ellipse((x, y, x + 24, y + 22), fill=rnd.choice([(70, 140, 60), (90, 160, 70), (240, 150, 40)]), outline=(40, 80, 40))
    if name == "mandi_shed":
        d.polygon([(0, H * 0.18), (W, H * 0.18), (W, H * 0.24), (0, H * 0.24)], fill=(120, 120, 130), outline=INK)
        for k in range(5):
            x = W * (0.05 + k * 0.19)
            d.pieslice((x, H * 0.5, x + W * 0.22, H * 0.78), 180, 360, fill=(175, 95, 110), outline=INK, width=3)
    return im


def lit(im, light):
    if LIGHT.get(light) is None:
        return im
    col, a = LIGHT[light]
    return Image.blend(im, Image.new("RGB", im.size, col), a)


# ---------------------------------------------------------------- overlays
def rounded(d, box, r, fill, outline=INK, width=4):
    d.rounded_rectangle(box, r, fill=fill, outline=outline, width=width)


def text_c(d, xy, s, font, fill, stroke=0, sfill=INK):
    w = d.textlength(s, font=font)
    d.text((xy[0] - w / 2, xy[1]), s, font=font, fill=fill, stroke_width=stroke, stroke_fill=sfill)


def draw_overlay(base, o, f, W, H, F):
    """Draw one overlay at frame f onto base (RGBA)."""
    k = f - o["enter_f"]
    if k < 0 or f >= o["exit_f"]:
        return False
    keys = o.get("enter_scale") or [1.0]
    s = keys[min(k, len(keys) - 1)] if k < o["enter_frames"] else 1.0
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    u = W / 720
    kind = o["kind"]
    cy = {"top_1": 0.11, "top_2": 0.215, "top": 0.11}.get(o["region"], 0.11) * H
    if kind == "card":
        bw, bh = 470 * u, 135 * u
        rounded(d, (W / 2 - bw / 2, cy, W / 2 + bw / 2, cy + bh), 18 * u, CREAM + (255,), width=int(4 * u))
        text_c(d, (W / 2, cy + 12 * u), o.get("head", ""), F.get(int(24 * u), "Bold"), (90, 90, 90))
        col = {"plus": (30, 142, 62), "minus": (217, 48, 37)}.get(o.get("tone"), (40, 40, 40))
        text_c(d, (W / 2, cy + 40 * u), o.get("value", ""), F.get(int(70 * u)), col, int(3 * u), (20, 60, 30))
    elif kind in ("pill", "disclaimer"):
        small = kind == "disclaimer"
        fnt = F.get(int((16 if small else 30) * u), "Bold" if small else "ExtraBold")
        tw = d.textlength(o.get("text", ""), font=fnt)
        x0 = 20 * u if small else W / 2 - tw / 2 - 22 * u
        y0 = 26 * u if small else cy + 20 * u
        box = (x0, y0, x0 + tw + 44 * u * (0.5 if small else 1), y0 + (30 if small else 56) * u)
        rounded(d, box, 14 * u, (30, 30, 30, 170) if small else CREAM + (255,), outline=None if small else INK, width=int(3 * u))
        d.text(
            (box[0] + (11 if small else 22) * u, box[1] + (4 if small else 6) * u), o.get("text", ""), font=fnt, fill=(255, 255, 255) if small else (40, 40, 90)
        )
    elif kind == "bubble":
        fnt = F.get(int(30 * u))
        words, lines, cur = o.get("text", "").split(), [], ""
        for w in words:
            if d.textlength(cur + " " + w, font=fnt) > 400 * u and cur:
                lines.append(cur)
                cur = w
            else:
                cur = (cur + " " + w).strip()
        lines.append(cur)
        bh = (len(lines) * 38 + 34) * u
        bw = max(d.textlength(x, font=fnt) for x in lines) + 70 * u
        g = max([1.0] + [float(x) for x in (o.get("enter_scale") or [])])  # plan for the pop-in peak size
        at = face_avoid.bubble_at(o, f, bw * g, bh * g, W, H)  # anchored to the speaker's head this frame (pop scale grows about its centre)
        if at is None:
            x0, y0, tip, side = W / 2 - bw / 2, face_avoid.SAFE[1] * H * g, (W / 2 - 30 * u, face_avoid.SAFE[1] * H + bh + 34 * u), "down"
        else:
            x0, y0, tip, side = at
            x0, y0 = x0 + bw * (g - 1) / 2, y0 + bh * (g - 1) / 2
        cxb, cyb = x0 + bw / 2, y0 + bh / 2
        if tip is None:
            root = None
        elif side == "down":
            bx = min(max(tip[0], x0 + bw * 0.25), x0 + bw * 0.75)
            root = [(bx - 16 * u, y0 + bh - 8 * u), (bx + 14 * u, y0 + bh - 8 * u)]
        elif side == "left":
            root = [(x0 + 10 * u, cyb - 6 * u), (x0 + 14 * u, cyb + 22 * u)]
        else:
            root = [(x0 + bw - 10 * u, cyb - 6 * u), (x0 + bw - 14 * u, cyb + 22 * u)]
        if root:
            mx, my = (root[0][0] + root[1][0]) / 2, (root[0][1] + root[1][1]) / 2
            L = max(1.0, ((tip[0] - mx) ** 2 + (tip[1] - my) ** 2) ** 0.5)
            k = min(1.0, 56 * u / L)
            tip2 = (mx + (tip[0] - mx) * k, my + (tip[1] - my) * k)
            d.polygon([root[0], root[1], tip2], fill=(255, 255, 255, 255), outline=INK, width=int(4 * u))
        d.ellipse((x0, y0, x0 + bw, y0 + bh), fill=(255, 255, 255, 255), outline=INK, width=int(4 * u))
        for j, x in enumerate(lines):
            text_c(d, (cxb, y0 + 16 * u + j * 38 * u), x, fnt, (30, 30, 30))
    elif kind == "calendar":
        x0, y0 = W - 130 * u, 70 * u
        rounded(d, (x0, y0, x0 + 90 * u, y0 + 100 * u), 10 * u, (255, 255, 255, 255), width=int(3 * u))
        d.rectangle((x0 + 3 * u, y0 + 3 * u, x0 + 87 * u, y0 + 28 * u), fill=(220, 40, 40, 255))
        text_c(d, (x0 + 45 * u, y0 + 2 * u), o.get("label", "din"), F.get(int(20 * u), "Bold"), (255, 255, 255))
        text_c(d, (x0 + 45 * u, y0 + 30 * u), o.get("value", ""), F.get(int(52 * u)), (30, 142, 62))
    elif kind == "ledger":
        rows = [r for r in o["rows"] if r["write_f"] <= f]
        bw, bh = 520 * u, (70 + 50 * max(1, len(o["rows"]))) * u
        x0, y0 = W / 2 - bw / 2, 80 * u
        rounded(d, (x0, y0, x0 + bw, y0 + bh), 12 * u, (252, 252, 248, 255), width=int(4 * u))
        d.line([(x0 + 40 * u, y0), (x0 + 40 * u, y0 + bh)], fill=(220, 60, 60, 255), width=int(3 * u))
        text_c(d, (W / 2, y0 + 12 * u), o.get("title", ""), F.get(int(30 * u)), (40, 60, 140))
        for j, r in enumerate(rows):
            prog = min(1.0, (f - r["write_f"] + 1) / r["write_frames"])
            y = y0 + (60 + 50 * j) * u
            d.text((x0 + 60 * u, y), r["label"], font=F.get(int(26 * u), "Bold"), fill=(60, 60, 60))
            val = r["value"][: max(1, int(len(r["value"]) * prog))]
            col = (217, 48, 37) if r["value"].startswith("−") else (30, 142, 62)
            d.text((x0 + bw - 40 * u - d.textlength(r["value"], font=F.get(int(32 * u))), y - 4 * u), val, font=F.get(int(32 * u)), fill=col)
    elif kind == "sticker":
        cxs, cys, R = W * 0.5, H * 0.3, 120 * u
        pts = [
            (cxs + (R if j % 2 == 0 else R * 0.62) * math.cos(j * math.pi / 9), cys + (R if j % 2 == 0 else R * 0.62) * 0.62 * math.sin(j * math.pi / 9))
            for j in range(18)
        ]
        d.polygon(pts, fill=(255, 210, 63, 255), outline=INK, width=int(4 * u))
        text_c(d, (cxs, cys - 22 * u), o.get("text", ""), F.get(int(38 * u)), (217, 48, 37), int(2 * u), (255, 255, 255))
    elif kind == "banner":
        bw, bh = 560 * u, 120 * u
        x0, y0 = W / 2 - bw / 2, 90 * u
        rounded(d, (x0, y0, x0 + bw, y0 + bh), 16 * u, (31, 122, 58, 255), outline=(255, 255, 255), width=int(4 * u))
        text_c(d, (W / 2, y0 + 8 * u), o.get("pre", ""), F.get(int(24 * u), "Bold"), (230, 255, 230))
        text_c(d, (W / 2, y0 + 40 * u), o.get("text", ""), F.get(int(52 * u)), (255, 255, 255), int(2 * u))
    elif kind == "headline":
        txt = o.get("text", "")
        if o.get("count_from") and k < 24:
            import re

            a = int((o["count_from"] or "0").replace(",", ""))
            m = re.search(r"\d[\d,]*", txt)
            if m:
                b = int(m.group(0).replace(",", ""))
                v = int(a + (b - a) * min(1, k / 24))
                txt = txt.replace(m.group(0), f"{v:,}" if v < 100000 else f"{v // 100000},{(v % 100000) // 1000:02d},{v % 1000:03d}")
        col = {"yellow": (255, 210, 63), "white": (255, 255, 255), "red": (232, 56, 47), "green": (61, 220, 132)}[o.get("color", "yellow")]
        text_c(d, (W / 2, 90 * u), txt, F.get(int(84 * u)), col, int(6 * u))
        if o.get("sub"):
            fnt = F.get(int(26 * u), "Bold")
            tw = d.textlength(o["sub"], font=fnt)
            rounded(
                d,
                (W / 2 - tw / 2 - 14 * u, 196 * u, W / 2 + tw / 2 + 14 * u, 236 * u),
                8 * u,
                {"red": (198, 40, 40, 255), "green": (31, 122, 58, 255)}.get(o.get("color"), (26, 26, 26, 255)),
                outline=None,
            )
            text_c(d, (W / 2, 198 * u), o["sub"], fnt, (255, 255, 255))
    if kind != "bubble":  # place the FULL-size box (safe zone, off faces) first, then animate its pop about that spot
        lay = face_avoid.shift(lay, o, W, H)
    if s != 1.0:
        bbox = lay.getbbox()
        if bbox:
            c = lay.crop(bbox)
            c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))))
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            lay.paste(c, (int((bbox[0] + bbox[2]) / 2 - c.width / 2), int((bbox[1] + bbox[3]) / 2 - c.height / 2)))
    base.alpha_composite(lay)
    return face_avoid.hits_handle(lay.getbbox(), W, H)


def draw_caption(base, cap, f, W, H, F):
    d = ImageDraw.Draw(base)
    u = W / 720
    words = cap["words"]
    style = cap["style"]
    alpha = 1.0
    if cap.get("crossfade_frames") and f - cap["start_f"] < cap["crossfade_frames"]:
        alpha = (f - cap["start_f"] + 1) / (cap["crossfade_frames"] + 1)
    if style == "en_ref":  # the English reference caption: 1-2 words, white, solid black outline, centre 0.70 H (master skill 8.2)
        s = " ".join(w["w"] for w in words)
        fnt = face_avoid.fit_font(d, s, lambda z: F.get(z), int(40 * u), (face_avoid.SAFE[2] - face_avoid.SAFE[0]) * W - 16 * u)
        tw = d.textlength(s, font=fnt)
        x, y = W / 2 - tw / 2, H * 0.70 - 26 * u
        for k in range(4, 0, -1):
            d.text((x + k * u, y + k * 1.4 * u), s, font=fnt, fill=(0, 0, 0, 40 + 25 * (4 - k)))
        d.text((x, y), s, font=fnt, fill=(255, 255, 255), stroke_width=int(4 * u), stroke_fill=(10, 10, 12))
        return
    if style == "outline_karaoke":
        fnt = face_avoid.fit_font(
            d, " ".join(w["w"] for w in words), lambda z: F.get(z), int(46 * u), (face_avoid.SAFE[2] - face_avoid.SAFE[0]) * W - 12 * u * len(words)
        )
        y = H * 0.775 - 30 * u
        gap = 12 * u
        widths = [d.textlength(w["w"], font=fnt) for w in words]
        x = W / 2 - (sum(widths) + gap * (len(words) - 1)) / 2
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ld = ImageDraw.Draw(lay)
        for w, wd in zip(words, widths):
            on = w["start_f"] <= f < max(w["end_f"], w["start_f"] + 3)
            col = (255, 210, 63) if on and cap.get("highlight") else (255, 255, 255)
            ld.text((x + 3 * u, y + 4 * u), w["w"], font=fnt, fill=(0, 0, 0, 110))
            ld.text((x, y), w["w"], font=fnt, fill=col, stroke_width=int(5 * u), stroke_fill=INK)
            x += wd + gap
        if alpha < 1:
            lay.putalpha(lay.getchannel("A").point(lambda v: int(v * alpha)))
        base.alpha_composite(lay)
    else:
        s = " ".join(w["w"] for w in words)
        fnt = face_avoid.fit_font(d, s, lambda z: F.get(z, "Bold"), int(38 * u), (face_avoid.SAFE[2] - face_avoid.SAFE[0]) * W - 36 * u)
        tw = d.textlength(s, font=fnt)
        y = H * 0.745 - 26 * u
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ld = ImageDraw.Draw(lay)
        ld.rounded_rectangle((W / 2 - tw / 2 - 18 * u, y - 6 * u, W / 2 + tw / 2 + 18 * u, y + 52 * u), 14 * u, fill=(0, 0, 0, 170))
        ld.text((W / 2 - tw / 2, y), s, font=fnt, fill=(255, 255, 255))
        base.alpha_composite(lay)


def current(items, f, who):
    a = [x for x in items if x["who"] == who and x["f"] <= f]
    return (a[-1]["pose"], a[-1]["expression"]) if a else ("idle", "smile")


def render(tl, script, out, W=720, layer_only=False, fonts="."):
    H = int(W * 16 / 9)
    F = Fonts(fonts)
    cast = {c["role"]: c["role_id"] for c in script["cast"]}
    fps = tl["fps"]
    pix = "rgba" if layer_only else "rgb24"
    args = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", pix, "-s", f"{W}x{H}", "-r", str(fps), "-i", "-"]
    args += (
        ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le"]
        if layer_only
        else ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
    ) + [out]
    p = subprocess.Popen(args, stdin=subprocess.PIPE)
    bw, bh = int(W * 1.3), int(H * 1.3)
    for f in range(tl["duration_f"]):
        if f >= tl["outro"]["start_f"]:
            frame = outro_frame(tl, script, f, W, H, F, layer_only)
        else:
            sh = next(x for x in tl["shots"] if x["start_f"] <= f < x["end_f"])
            ks = sh["camera_keys"]
            k0 = max([k for k in ks if k["f"] <= f], key=lambda k: k["f"])
            k1 = min([k for k in ks if k["f"] > f] or [ks[-1]], key=lambda k: k["f"])
            t = 0 if k1["f"] == k0["f"] else (f - k0["f"]) / (k1["f"] - k0["f"])
            t = t * t * (3 - 2 * t)
            scale = k0["scale"] + (k1["scale"] - k0["scale"]) * t
            if layer_only:
                frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            else:
                bg = lit(painted_set(sh["set"], sh["light"], bw, bh), sh["light"])
                z = BG_Z.get(sh["shot"], 1.1) * scale
                cw, ch = bw / z / 1.3 * 1.0, bh / z / 1.3
                drift = (f - sh["start_f"]) / max(1, sh["end_f"] - sh["start_f"]) * (0.03 if sh["move"] == "drift" else 0.0) * cw
                x0, y0 = (bw - cw) / 2 + drift, (bh - ch) / 2 + (bh - ch) * 0.1
                frame = bg.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((W, H)).convert("RGBA")
                ppl = next(b for b in reversed(tl["beats"]) if b["start_f"] <= f)["people"]
                hf = CHAR_H.get(sh["shot"], 0.6) * scale
                xs = {1: [0.5], 2: [0.33, 0.68], 3: [0.22, 0.5, 0.78]}.get(len(ppl), [0.2 + 0.6 * j / max(1, len(ppl) - 1) for j in range(len(ppl))])
                for who, x in zip(ppl, xs):
                    pose, expr = current(tl["acting"], f, who)
                    sp = sprite(cast[who], pose, expr, max(40, int(H * hf / 12) * 12))
                    bob = int(math.sin((f + hash(who) % 30) / fps * 2 * math.pi * 0.7) * H * 0.003)
                    feet = H * (0.86 + max(0.0, hf - 0.42) * 0.75)
                    frame.alpha_composite(sp, (int(W * x - sp.width / 2), int(feet - sp.height * 0.98) + bob))
            busy = False
            for o in tl["overlays"]:
                busy = draw_overlay(frame, o, f, W, H, F) or busy
            cap = next((c for c in tl["captions"] if c["start_f"] <= f < c["end_f"]), None)
            if cap:
                draw_caption(frame, cap, f, W, H, F)
        if f < tl["outro"]["start_f"] and not busy:  # the handle yields while a pop-up needs its corner
            brand(frame, W, H, F)
        p.stdin.write(frame.tobytes() if layer_only else frame.convert("RGB").tobytes())
    p.stdin.close()
    p.wait()


def brand(frame, W, H, F):
    d = ImageDraw.Draw(frame)
    u = W / 720
    fnt = F.get(int(20 * u))
    s = "@outrichguy"  # inside the 9:16 safe zone (x <= 0.90 W, y >= 0.15 H)
    d.text(
        (face_avoid.SAFE[2] * W - d.textlength(s, font=fnt), face_avoid.SAFE[1] * H + 2 * u),
        s,
        font=fnt,
        fill=(255, 255, 255),
        stroke_width=int(3 * u),
        stroke_fill=INK,
    )


def outro_frame(tl, script, f, W, H, F, layer_only):
    """end card (outro.py): the story's comment question, like & follow, the outrichguy.com card - over the empty opening place"""
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0) if layer_only else (250, 214, 120, 255))
    o = tl["outro"]
    return outro_card.draw(frame, f - o["start_f"], tl["duration_f"] - o["start_f"], o.get("hook") or o["caption"], lambda z: F.get(z), tl["fps"])


if __name__ == "__main__":
    a = sys.argv
    opt = dict(zip([x for x in a[4:] if x != "--layer-only"][::2], [x for x in a[4:] if x != "--layer-only"][1::2]))
    face_avoid.load(opt.get("--faces"))
    render(load(a[1]), load(a[2]), a[3], int(opt.get("--w", 720)), "--layer-only" in a, opt.get("--fonts", "."))
