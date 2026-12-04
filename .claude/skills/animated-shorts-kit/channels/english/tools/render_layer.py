#!/usr/bin/env python3
"""Deterministic 2D layer for an English timeline: captions (1-2 words, sentence case, white heavy rounded sans with a
soft drop shadow at 70 % height, hard switch), EN1-style labels with arrows, CLACK-style starburst stickers, speech
bubbles, the @outrichguy corner handle and the outro card.

  python3 tools/render_layer.py timeline.json out.mov --layer-only    -> transparent ProRes 4444 to composite over the 3D render
  python3 tools/render_layer.py timeline.json out.mp4 [--w 720]       -> timing animatic: the layer over a slate that names
                                                                          each shot, camera key and edit (for pacing checks)
Fonts: Poppins-ExtraBold.ttf in --fonts DIR (OFL, github.com/google/fonts).
"""

import math
import subprocess

import face_avoid
import outro as outro_card
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from common import load

INK = (20, 20, 24)


@lru_cache(maxsize=32)
def font(d, size):
    return ImageFont.truetype(str(Path(d) / "Poppins-ExtraBold.ttf"), size)


def caption(base, c, W, H, fd):
    d = ImageDraw.Draw(base)
    u = W / 720
    s = " ".join(w["w"] for w in c["words"])
    f = face_avoid.fit_font(d, s, lambda z: font(fd, z), int(40 * u), (face_avoid.SAFE[2] - face_avoid.SAFE[0]) * W - 16 * u)
    tw = d.textlength(s, font=f)
    x, y = W / 2 - tw / 2, H * 0.70 - 26 * u
    for k in range(4, 0, -1):
        d.text((x + k * u, y + k * 1.4 * u), s, font=f, fill=(0, 0, 0, 40 + 25 * (4 - k)))
    d.text((x, y), s, font=f, fill=(255, 255, 255), stroke_width=int(4 * u), stroke_fill=(10, 10, 12))  # references: solid black outline ~6-8 px at 1080


def overlay(base, o, f, W, H, fd):
    k = f - o["enter_f"]
    if k < 0 or f >= o["exit_f"]:
        return
    s = min(1.0, (k + 1) / o["enter_frames"]) ** 0.6
    d = ImageDraw.Draw(base)
    u = W / 720 * (0.7 + 0.3 * s)
    if o["kind"] == "label":
        fnt = font(fd, int(44 * u))
        x, y = W * 0.12, H * 0.22
        d.text((x, y), o.get("text", ""), font=fnt, fill=(255, 210, 63), stroke_width=int(4 * u), stroke_fill=INK)
        col = (229, 57, 53) if o.get("arrow") == "red" else (67, 160, 71)
        if o.get("arrow") != "none":
            x0, y0 = x + 60 * u, y + 60 * u
            x1, y1 = x0 + 120 * u * s, y0 + 110 * u * s
            d.line([(x0, y0), (x1, y1)], fill=col, width=int(10 * u))
            a = math.atan2(y1 - y0, x1 - x0)
            d.polygon(
                [
                    (x1 + 22 * u * math.cos(a), y1 + 22 * u * math.sin(a)),
                    (x1 + 18 * u * math.cos(a + 2.3), y1 + 18 * u * math.sin(a + 2.3)),
                    (x1 + 18 * u * math.cos(a - 2.3), y1 + 18 * u * math.sin(a - 2.3)),
                ],
                fill=col,
            )
    elif o["kind"] == "sticker":
        cx, cy, R = W * 0.66, H * 0.24, 110 * u
        pts = [
            (cx + (R if j % 2 == 0 else R * 0.6) * math.cos(j * math.pi / 8), cy + (R if j % 2 == 0 else R * 0.6) * 0.7 * math.sin(j * math.pi / 8))
            for j in range(16)
        ]
        d.polygon(pts, fill=(255, 210, 63), outline=INK, width=int(4 * u))
        f2 = font(fd, int(40 * u))
        t = o.get("text", "")
        d.text((cx - d.textlength(t, font=f2) / 2, cy - 26 * u), t, font=f2, fill=(211, 47, 47), stroke_width=int(2 * u), stroke_fill=(255, 255, 255))
    elif o["kind"] == "bubble":
        bubble(base, o, f, W, H, fd, u)


def bubble(base, o, f, W, H, fd, u):
    """speech bubble anchored to the speaker's head this frame (faces.json); tail on the head"""
    d = ImageDraw.Draw(base)
    f2 = font(fd, int(26 * u))
    words, lines, cur = o.get("text", "").split(), [], ""
    for w in words:
        if d.textlength(cur + " " + w, font=f2) > 400 * u and cur:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    bw = max(d.textlength(x, font=f2) for x in lines) + 50 * u
    bh = len(lines) * 34 * u + 30 * u
    at = face_avoid.bubble_at(o, f, bw, bh, W, H)
    if at is None:  # speaker off screen (or no faces.json): top of the safe zone, centred
        x0, y0, tip, side = W / 2 - bw / 2, face_avoid.SAFE[1] * H, (W / 2 + 70 * u, face_avoid.SAFE[1] * H + bh + 40 * u), "down"
    else:
        x0, y0, tip, side = at
    if tip is None:
        base_pts = None
    elif side == "down":
        bx = min(max(tip[0], x0 + 30 * u), x0 + bw - 30 * u)
        base_pts = [(bx - 16 * u, y0 + bh - 3), (bx + 16 * u, y0 + bh - 3)]
    elif side == "left":
        base_pts = [(x0 + 3, y0 + bh * 0.45), (x0 + 3, y0 + bh * 0.8)]
    else:
        base_pts = [(x0 + bw - 3, y0 + bh * 0.45), (x0 + bw - 3, y0 + bh * 0.8)]
    d.rounded_rectangle((x0, y0, x0 + bw, y0 + bh), 26 * u, fill=(255, 255, 255), outline=INK, width=int(4 * u))
    if base_pts:
        tl_ = (tip[0] - (base_pts[0][0] + base_pts[1][0]) / 2, tip[1] - (base_pts[0][1] + base_pts[1][1]) / 2)
        L = max(1.0, (tl_[0] ** 2 + tl_[1] ** 2) ** 0.5)
        k = min(1.0, 60 * u / L)  # short tail pointing at the head (does not reach into the face)
        tip2 = ((base_pts[0][0] + base_pts[1][0]) / 2 + tl_[0] * k, (base_pts[0][1] + base_pts[1][1]) / 2 + tl_[1] * k)
        d.polygon([base_pts[0], base_pts[1], tip2], fill=(255, 255, 255), outline=INK, width=int(4 * u))
        d.line(base_pts, fill=(255, 255, 255), width=int(6 * u))
    for j, x in enumerate(lines):
        d.text((x0 + bw / 2 - d.textlength(x, font=f2) / 2, y0 + 14 * u + j * 34 * u), x, font=f2, fill=INK)


def handle(im, W, H, fd):
    """@outrichguy brand handle: top-right INSIDE the safe zone (x <= 0.90 W, y >= 0.15 H)"""
    d = ImageDraw.Draw(im)
    u = W / 720
    fnt = font(fd, int(20 * u))
    d.text(
        (face_avoid.SAFE[2] * W - d.textlength("@outrichguy", font=fnt), face_avoid.SAFE[1] * H + 2 * u),
        "@outrichguy",
        font=fnt,
        fill=(255, 255, 255, 230),
        stroke_width=int(3 * u),
        stroke_fill=INK,
    )


def render(tl, out, W=720, layer_only=False, fd="."):
    H = int(W * 16 / 9)
    u = W / 720
    args = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(tl["fps"]), "-i", "-"]
    args += (
        ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le"]
        if layer_only
        else ["-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p"]
    ) + [out]
    p = subprocess.Popen(args, stdin=subprocess.PIPE)
    for f in range(tl["duration_f"]):
        if layer_only:
            im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        else:
            sh = next((x for x in tl["shots"] if x["start_f"] <= f < x["end_f"]), tl["shots"][-1])
            k = max([k for k in sh["camera_keys"] if k["f"] <= f] or [sh["camera_keys"][0]], key=lambda k: k["f"])
            shade = int(40 + 30 * math.sin(f / 40))
            im = Image.new("RGBA", (W, H), (shade, 50, 90, 255))
            d = ImageDraw.Draw(im)
            tr = sh["transition_in"]
            if tr["kind"] == "dissolve" and f - sh["start_f"] < tr["frames"]:
                d.rectangle((0, 0, W, H), fill=(200, 200, 230, 255))
            d.text((30 * u, H * 0.42), f"{sh['id']}  {sh['set']} / {sh['light']}", font=font(fd, int(28 * u)), fill=(255, 255, 255))
            d.text((30 * u, H * 0.47), f"{k['shot']} {k['move']} -> {k['on']}", font=font(fd, int(28 * u)), fill=(255, 220, 120))
        if f >= tl["outro"]["start_f"]:
            outro_card.draw(
                im,
                f - tl["outro"]["start_f"],
                tl["duration_f"] - tl["outro"]["start_f"],
                tl["outro"].get("hook") or tl["outro"]["caption"],
                lambda z: font(fd, z),
                tl["fps"],
            )
        else:
            busy = False
            for o in tl["overlays"]:
                if o["kind"] != "bubble" and o["enter_f"] <= f < o["exit_f"] and (o.get("id") or (o.get("kind"), o.get("enter_f"))) not in face_avoid._CHOICE:
                    full = Image.new("RGBA", (W, H), (0, 0, 0, 0))  # plan the spot for the FULL-size pop-up, not its first tiny frame
                    overlay(full, o, min(o["exit_f"] - 1, o["enter_f"] + o["enter_frames"]), W, H, fd)
                    face_avoid.shift(full, o, W, H)
                lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                overlay(lay, o, f, W, H, fd)
                lay = lay if o["kind"] == "bubble" else face_avoid.shift(lay, o, W, H)
                busy = busy or face_avoid.hits_handle(lay.getbbox(), W, H)
                im.alpha_composite(lay)
            c = next((c for c in tl["captions"] if c["start_f"] <= f < c["end_f"]), None)
            if c:
                caption(im, c, W, H, fd)
            if not busy:  # the handle yields while a pop-up needs its corner
                handle(im, W, H, fd)
        p.stdin.write(im.tobytes())
    p.stdin.close()
    p.wait()


if __name__ == "__main__":
    a = sys.argv
    rest = [x for x in a[3:] if x != "--layer-only"]
    opt = dict(zip(rest[::2], rest[1::2]))
    face_avoid.load(opt.get("--faces"))
    render(load(a[1]), a[2], int(opt.get("--w", 720)), "--layer-only" in a, opt.get("--fonts", "."))
