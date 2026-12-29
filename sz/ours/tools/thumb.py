"""The thumbnail of a film, laid out by one option of sz/ours/variety/thumb.json (1f5). Pillow only: no browser, no model call.

It takes ONE clean still of the film (rendered with nocap=1 and s=2) and the places of the hero and the key prop in it, and builds out/thumb.png:
  - one crop, zoomed and shifted so that the hero and the prop land in the option's boxes; or
  - a split picture, when the two boxes of the option share the whole frame between them (hero in one part, prop in the other); or
  - a crop with the prop in its own round picture, when the option's boxes stand apart and one crop cannot bring the prop to its box at that size;
  - 0-4 words, white with a thick dark outline, exactly one of them in the accent colour; one ring or arrow on the prop; the small channel mark.
It refuses (exit 1, no file) what does not work in the feed: the words are measured on the finished picture at 120 px width (letter height and contrast
against what is really around them), and words on a head or on the prop, a lost prop and a still too small for the zoom are refused too.
Rules: sz/pack/plugin/skills/org-publish/references/post-layer-and-thumbnail.md (110 px from the sides, nothing written in the bottom 22 %).

  python sz/ours/tools/thumb.py <episode> --still qc/x/t5.20.jpg --hero .1,.3,.4,.5 --prop .5,.6,.2,.15 --words "SOLD *TWICE*"
      [--option face_left] [--accent "#FFC93C"] [--out file.png]     boxes = x,y,w,h as fractions of the still; *word* = the accent word (else the last one)
Without --option the episode's plan is used (variety/plan.json, "thumb").
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageStat

ROOT = Path(__file__).resolve().parents[3]
MENU = ROOT / "sz" / "ours" / "variety" / "thumb.json"
W, H = 1080, 1920
FEED = 120                 # px: the width of a Short in the feed grid
MIN_CAP = 8.0              # px at FEED: height of a capital letter
MIN_CONTRAST = 3.0         # WCAG ratio at FEED between the letters and what lies around them
MAX_UP = 3.6               # a still is not blown up more than this (the picture turns to mush)
SIDE, TOP, BOTTOM = 110, 260, int(H * .78)     # safe zone of everything written
DARK, WHITE, ACCENT = (11, 11, 13), (255, 255, 255), "#FFC93C"
MARK = "CONS & COINS"
FONTS = ("sz/ws/engine/core/Montserrat.ttf", "toon2d/fonts/Poppins-ExtraBold.ttf")
MARK_FONT = ROOT / "toon2d" / "fonts" / "Poppins-ExtraBold.ttf"


class Refused(ValueError):
    """The layout does not work with this still and these words; the message says what to change."""


# ───────────────────────── boxes: x, y, w, h ─────────────────────────
def px(b, w=W, h=H) -> list[float]:
    return [b[0] * w, b[1] * h, b[2] * w, b[3] * h]


def _mid(b):
    return b[0] + b[2] / 2, b[1] + b[3] / 2


def _cut(a, b) -> float:
    """The area two boxes share."""
    return max(0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])) * max(0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))


def _head(hero) -> list[float]:
    """The upper part of a person's box: hat and face (the cast has big heads)."""
    return [hero[0], hero[1], hero[2], hero[3] * .55]


def is_split(p: dict) -> bool:
    """The two boxes share the whole frame between them (one straight cut)."""
    a, b = p["hero"], p["prop"]
    return _cut(a, b) < 1e-6 and a[2] * a[3] + b[2] * b[3] > .995


def fit(boxes, view, keep=(), free=()) -> tuple[float, float, float]:
    """One zoom and shift (still pixels -> view pixels) that brings each (box in the still, wanted box, weight) as near as it goes, with the view always filled.
    view = (still width, still height, view width, view height, largest zoom). keep = boxes in the still that must not land on the boxes of free (the words)."""
    sw, sh, vw, vh, most = view
    low, best = max(vw / sw, vh / sh), None
    for i in range(81):
        z = low * (max(most, low) / low) ** (i / 80)
        n = sum(k for _, _, k in boxes)
        x = sum(k * (_mid(to)[0] - z * _mid(at)[0]) for at, to, k in boxes) / n
        y = sum(k * (_mid(to)[1] - z * _mid(at)[1]) for at, to, k in boxes) / n
        x = min(0.0, max(vw - z * sw, x))
        for step in range(-12, 13) if keep and free else (0,):       # a little up or down, so that a head does not lie under the words
            y1 = min(0.0, max(vh - z * sh, y + step * .025 * vh))
            err = 0.0
            for at, to, k in boxes:
                want = min(to[2] / at[2], to[3] / at[3])
                (cx, cy), (tx, ty) = _mid(at), _mid(to)
                err += k * (((z * cx + x - tx) / vw) ** 2 + ((z * cy + y1 - ty) / vh) ** 2 + .35 * (z / want - 1 if z > want else want / z - 1) ** 2)
            for b in keep:
                on = _land(b, z, x, y1)
                err += .6 * sum(_cut(on, f) for f in free) / (on[2] * on[3])
            if best is None or err < best[0] - 1e-9:
                best = (err, z, x, y1)
    return best[1:]


def _view(still: Image.Image, z, x, y, vw, vh) -> Image.Image:
    box = (-x / z, -y / z, (vw - x) / z, (vh - y) / z)
    im = still.resize((round(vw), round(vh)), Image.Resampling.LANCZOS, box=(max(0, box[0]), max(0, box[1]), min(still.width, box[2]), min(still.height, box[3])))
    return im.filter(ImageFilter.UnsharpMask(2.2, 70, 2)) if z > 1.3 else im


def _land(b, z, x, y) -> list[float]:
    return [z * b[0] + x, z * b[1] + y, z * b[2], z * b[3]]


# ───────────────────────── words ─────────────────────────
def parse_words(text: str) -> tuple[list[str], int]:
    """'SOLD *TWICE*' -> (['SOLD', 'TWICE'], 1): the words in capitals and the one accent word (the marked one, else the last)."""
    ws = text.split()
    marked = [i for i, w in enumerate(ws) if re.fullmatch(r"\*.+\*", w)]
    if len(marked) > 1:
        raise Refused(f"{len(marked)} accent words: mark one word only")
    return [w.strip("*").upper() for w in ws], (marked[0] if marked else len(ws) - 1)


def font_file(ep: Path | None = None) -> Path:
    own = [Path(ep) / "core" / "Montserrat.ttf"] if ep else []
    return next(p for p in (*own, *(ROOT / f for f in FONTS)) if p.exists())


def _font(file: Path, size: int) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(str(file), size)
    if "Montserrat" in file.name:
        f.set_variation_by_axes([900])
    return f


def _cap(f) -> int:
    b = f.getbbox("H", anchor="ls")
    return b[3] - b[1]


def _rows(n: int):
    """Every way to set n words on lines."""
    for cut in range(2 ** (n - 1)):
        rows, row = [], [0]
        for i in range(1, n):
            if cut >> (i - 1) & 1:
                rows.append(row)
                row = []
            row.append(i)
        yield [*rows, row]


def set_words(words: list[str], box, file: Path) -> dict:
    """The largest setting of the words in the box: {"size", "cap", "at": [(word, x, baseline y, width)]}."""
    best = None
    for rows in _rows(len(words)):
        lo, hi = 20, 330
        while lo < hi:          # the largest size that fits
            size = (lo + hi + 1) // 2
            f = _font(file, size)
            wide = max(f.getlength(" ".join(words[i] for i in r)) for r in rows) + size * .22
            high = len(rows) * _cap(f) * 1.34 - _cap(f) * .34 + size * .22
            lo, hi = (size, hi) if wide <= box[2] and high <= box[3] else (lo, size - 1)
        if best is None or lo > best[0]:
            best = (lo, rows)
    size, rows = best
    f = _font(file, size)
    cap = _cap(f)
    y = box[1] + (box[3] - (len(rows) * cap * 1.34 - cap * .34)) / 2 + cap
    at = [None] * len(words)
    for r in rows:
        x = box[0] + (box[2] - f.getlength(" ".join(words[i] for i in r))) / 2
        for i in r:
            at[i] = (words[i], x, y, f.getlength(words[i]))
            x += f.getlength(words[i] + " ")
        y += cap * 1.34
    return {"size": size, "cap": cap, "font": f, "at": at, "rows": rows}


def words_box(s: dict) -> list[float]:
    x0, x1 = min(a[1] for a in s["at"]), max(a[1] + a[3] for a in s["at"])
    y0, y1 = min(a[2] for a in s["at"]) - s["cap"], max(a[2] for a in s["at"])
    o = s["size"] * .09
    return [x0 - o, y0 - o, x1 - x0 + 2 * o, y1 - y0 + 2 * o]


def draw_words(im: Image.Image, s: dict, key: int, accent) -> list[Image.Image]:
    """Draws the words; returns the letters of each word as a mask (for the readability check)."""
    line, f = max(4, round(s["size"] * .085)), s["font"]
    shadow = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(shadow)
    for w, x, y, _ in s["at"]:
        d.text((x, y + line * .8), w, font=f, fill=150, anchor="ls", stroke_width=line)
    im.paste(DARK, (0, 0), shadow.filter(ImageFilter.GaussianBlur(line)))
    d, masks = ImageDraw.Draw(im), []
    for w, x, y, _ in s["at"]:
        d.text((x, y), w, font=f, fill=DARK, anchor="ls", stroke_width=line, stroke_fill=DARK)
    for i, (w, x, y, _) in enumerate(s["at"]):
        d.text((x, y), w, font=f, fill=accent if i == key else WHITE, anchor="ls")
        m = Image.new("L", im.size, 0)
        ImageDraw.Draw(m).text((x, y), w, font=f, fill=255, anchor="ls")
        masks.append(m)
    return masks


# ───────────────────────── readable at phone size ─────────────────────────
def _lum(rgb) -> float:
    c = [v / 255 for v in rgb]
    c = [v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4 for v in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def readable(im: Image.Image, masks: list[Image.Image], cap: float) -> list[str]:
    """What stops a viewer from reading the words in the feed (empty = readable). im = the finished picture, masks = the letters of each word, cap = the height of
    a capital in im's pixels. Letters and surroundings are both read from the picture shrunk to 120 px: that is what the phone shows."""
    size, bad = (FEED, round(im.height * FEED / im.width)), []
    small, tall = im.convert("RGB").resize(size, Image.Resampling.BOX), cap * FEED / im.width
    if tall < MIN_CAP:
        bad.append(f"the letters are {tall:.1f} px high at {FEED} px width, at least {MIN_CAP:.0f}: fewer or shorter words, or a layout with a larger text box")
    for i, m in enumerate(masks):
        s = m.resize(size, Image.Resampling.BOX)
        top = s.getextrema()[1]
        full = max(60, top * .8)
        core = s.point([255 if v >= full else 0 for v in range(256)])
        near = ImageChops.subtract(s.point(lambda v: 255 if v > 0 else 0).filter(ImageFilter.MaxFilter(3)), s.point(lambda v: 255 if v > 90 else 0))
        if not core.getbbox() or not near.getbbox():
            bad.append(f"word {i + 1} vanishes at {FEED} px width")
            continue
        a, b = (_lum(ImageStat.Stat(small, k).median) for k in (core, near))
        ratio = (max(a, b) + .05) / (min(a, b) + .05)
        if ratio < MIN_CONTRAST:
            bad.append(f"word {i + 1} has a contrast of {ratio:.1f} at {FEED} px width, at least {MIN_CONTRAST:.0f}: another accent colour, or words on a calmer part of the picture")
    return bad


# ───────────────────────── the picture ─────────────────────────
def _scrim(im: Image.Image, box) -> None:
    """The ground behind the words goes darker, softly, over the whole width (up to the edge above words at the top): the words read."""
    y0, y1 = box[1] - 30, box[1] + box[3] + 30
    m = Image.new("L", (1, im.height), 0)
    for y in range(im.height):
        high = y0 < 480          # words at the top: dark up to the edge; words lower down stand close to a face, so the shade stays near them
        d = 0 if high and y < y0 else max(y0 - y, y - y1, 0)
        m.putpixel((0, y), round((140 if high else 105) * max(0.0, 1 - d / (240 if high else 110)) ** 1.5))
    im.paste((14, 12, 20), (0, 0), m.resize(im.size))


def _round_view(im: Image.Image, still: Image.Image, prop, box, accent, ring: bool) -> list[float]:
    """The prop in its own round picture inside box. -> where the prop is now"""
    d = min(box[2], box[3])
    cx, cy = _mid(box)
    z = d * .68 / max(prop[2], prop[3])
    z = min(max(z, d / still.width, d / still.height), MAX_UP)
    x, y = d / 2 - z * _mid(prop)[0], d / 2 - z * _mid(prop)[1]
    x, y = min(0.0, max(d - z * still.width, x)), min(0.0, max(d - z * still.height, y))
    pic, big = _view(still, z, x, y, d, d), 4
    n = pic.width
    m = Image.new("L", (n * big, n * big), 0)
    ImageDraw.Draw(m).ellipse((0, 0, n * big - 1, n * big - 1), fill=255)
    at, rim, out = (round(cx - n / 2), round(cy - n / 2)), round(d * .035), round(d * .06)
    lay = Image.new("L", im.size, 0)
    ImageDraw.Draw(lay).ellipse((at[0] - out, at[1] - out + 14, at[0] + n + out, at[1] + n + out + 14), fill=170)
    im.paste(DARK, (0, 0), lay.filter(ImageFilter.GaussianBlur(16)))
    for grow, col in ((out, DARK), (rim, accent if ring else WHITE)):
        k = n + 2 * grow
        e = Image.new("L", (k * 2, k * 2), 0)
        ImageDraw.Draw(e).ellipse((0, 0, k * 2 - 1, k * 2 - 1), fill=255)
        im.paste(col, (at[0] - grow, at[1] - grow), e.resize((k, k), Image.Resampling.LANCZOS))
    im.paste(pic, at, m.resize((n, n), Image.Resampling.LANCZOS))
    return [cx - d / 2, cy - d / 2, d, d]


def _over(im: Image.Image, paint) -> None:
    """paint(draw, scale) on a layer of twice the size: smooth edges."""
    lay = Image.new("RGBA", (im.width * 2, im.height * 2), (0, 0, 0, 0))
    paint(ImageDraw.Draw(lay), 2)
    b = lay.getbbox()
    b = (b[0] // 2 * 2, b[1] // 2 * 2, (b[2] + 1) // 2 * 2, (b[3] + 1) // 2 * 2)
    part = lay.crop(b).resize(((b[2] - b[0]) // 2, (b[3] - b[1]) // 2), Image.Resampling.BOX)
    im.paste(part, (b[0] // 2, b[1] // 2), part)


def _ring(im: Image.Image, prop, accent) -> list[float]:
    cx, cy = _mid(prop)
    rx, ry = max(75, prop[2] * .66), max(75, prop[3] * .66)
    rx, ry = min(rx, cx - 18, W - 18 - cx), min(ry, cy - 18, H - 18 - cy)

    def paint(d, s):
        for wide, col in ((30, DARK), (17, accent)):
            d.ellipse([s * v for v in (cx - rx - wide / 2, cy - ry - wide / 2, cx + rx + wide / 2, cy + ry + wide / 2)], outline=col, width=round(s * wide))
    _over(im, paint)
    return [cx - rx, cy - ry, 2 * rx, 2 * ry]


def _arrow(im: Image.Image, prop, avoid: list, accent) -> list[float]:
    """An arrow that points at the prop from the freest side. -> its box"""
    cx, cy = _mid(prop)
    n, best = 230, None
    for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1), (-1, 0), (1, 0), (0, 1), (0, -1)):
        k = (dx * dx + dy * dy) ** .5
        ux, uy = dx / k, dy / k
        tip = (cx + ux * prop[2] * .42, cy + uy * prop[3] * .42)
        end = (tip[0] + ux * n, tip[1] + uy * n)
        b = [min(tip[0], end[0]) - 45, min(tip[1], end[1]) - 45, abs(tip[0] - end[0]) + 90, abs(tip[1] - end[1]) + 90]
        cost = sum(_cut(b, a) for a in avoid) + 3 * (b[2] * b[3] - _cut(b, [20, 60, W - 40, H - 120]))
        if best is None or cost < best[0] - 1:
            best = (cost, tip, end, (ux, uy), b)
    _, tip, end, (ux, uy), b = best

    def shape(wide, more):
        neck = (tip[0] + ux * 92, tip[1] + uy * 92)
        side, half = (-uy, ux), wide / 2 + more
        t, e, wing = (tip[0] - ux * more * 1.6, tip[1] - uy * more * 1.6), (end[0] + ux * more, end[1] + uy * more), 62 + more * 1.5
        nk = (neck[0] + ux * more, neck[1] + uy * more)
        return [t, (nk[0] + side[0] * wing, nk[1] + side[1] * wing), (nk[0] + side[0] * half, nk[1] + side[1] * half), (e[0] + side[0] * half, e[1] + side[1] * half),
                (e[0] - side[0] * half, e[1] - side[1] * half), (nk[0] - side[0] * half, nk[1] - side[1] * half), (nk[0] - side[0] * wing, nk[1] - side[1] * wing)]

    def paint(d, s):
        for more, col in ((11, DARK), (0, accent)):
            d.polygon([(x * s, y * s) for x, y in shape(48, more)], fill=col)
    _over(im, paint)
    return b


def _mark(im: Image.Image, avoid: list, MARK: str = MARK) -> None:
    """The channel's name, small, at the side of the safe zone where it covers least: not the words, the hero's head or the prop, and the calmest ground (no face)."""
    f = _font(MARK_FONT, 30)
    w, h = f.getlength(MARK) + 36, 50
    spots = [[x, y, w, h] for y in (BOTTOM - h - 8, TOP, H * .24, H * .36, H * .5) for x in (SIDE, W - SIDE - w)]
    grey = im.convert("L")
    b = min(spots, key=lambda s: 400 * sum(_cut(s, a) for a in avoid) / (w * h) + ImageStat.Stat(grey.crop(tuple(round(v) for v in (s[0] - 20, s[1] - 20, s[0] + w + 20, s[1] + h + 20)))).stddev[0])

    def paint(d, s):
        d.rounded_rectangle([s * v for v in (b[0], b[1], b[0] + b[2], b[1] + b[3])], radius=s * 14, fill=(*DARK, 190))
    _over(im, paint)
    ImageDraw.Draw(im).text((b[0] + 18, b[1] + h / 2 + 1), MARK, font=f, fill=WHITE, anchor="lm")


def compose(still: Image.Image, hero, prop, p: dict, words: str = "", accent: str = ACCENT, font: Path | None = None, mark: str = MARK) -> tuple[Image.Image, dict]:
    """The thumbnail of one option (p = its numbers) from a still and the boxes of the hero and the prop in it (fractions). -> (picture, what was measured)
    Raises Refused with everything that is wrong."""
    still = still.convert("RGB")
    if abs(still.width / still.height - W / H) > .02:
        raise Refused(f"the still is {still.width} x {still.height}, not 9:16")
    for name, b in (("hero", hero), ("prop", prop)):
        if len(b) != 4 or min(b) < 0 or b[2] <= 0 or b[3] <= 0 or b[0] + b[2] > 1.001 or b[1] + b[3] > 1.001:
            raise Refused(f"the {name} box {list(b)} does not lie in the still (x, y, w, h as fractions)")
    ws, key = parse_words(words)
    lo, hi = p["words"]
    if not lo <= len(ws) <= hi:
        raise Refused(f"{len(ws)} words, this layout takes {lo}-{hi}")
    if ws and not p["text"]:
        raise Refused("this layout has no words")
    if any(ord(c) > 0x24F and c not in "’‘“”–…₹€" for w in ws for c in w):
        raise Refused("the words are Latin letters only (Hindi films: Roman Hinglish)")
    rgb = tuple(int(accent.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    sw, sh, bad = still.width, still.height, []
    h0, p0, hb, pb = px(hero, sw, sh), px(prop, sw, sh), px(p["hero"]), px(p["prop"])
    setting = set_words(ws, px(p["text"]), font or font_file()) if ws else None
    tb = words_box(setting) if setting else None
    kind, free = "crop", [tb] if tb else []
    if is_split(p):
        kind, im = "split", Image.new("RGB", (W, H), DARK)
        spots = []
        for at, to in ((h0, hb), (p0, pb)):
            inner = [to[2] * .06, to[3] * .06, to[2] * .88, to[3] * .88]
            here = [[tb[0] - to[0], tb[1] - to[1], tb[2], tb[3]]] if tb else []
            z, x, y = fit([(at, inner, 1)], (sw, sh, to[2], to[3], MAX_UP), [_head(at) if at is h0 else at], here)
            im.paste(_view(still, z, x, y, to[2], to[3]), (round(to[0]), round(to[1])))
            b = _land(at, z, x, y)
            spots.append([b[0] + to[0], b[1] + to[1], b[2], b[3]])
        h1, p1 = spots
        d, tall = ImageDraw.Draw(im), pb[2] < W - 1      # the cut between the two pictures
        c = max(hb[0], pb[0]) if tall else max(hb[1], pb[1])
        for wide, col in ((22, DARK), (10, WHITE)):
            d.rectangle((c - wide / 2, 0, c + wide / 2, H) if tall else (0, c - wide / 2, W, c + wide / 2), fill=col)
    else:
        # "detail" = the prop alone decides the crop; "wide" = the whole still, no zoom
        z, x, y = fit([(p0, pb, 1)] if p["scale"] == "detail" else [(h0, hb, 1), (p0, pb, .8)], (sw, sh, W, H, W / sw if p["scale"] == "wide" else MAX_UP),
                      [p0] if p["scale"] == "detail" else [_head(h0), p0], free)
        h1, p1 = _land(h0, z, x, y), _land(p0, z, x, y)
        off = max(abs(_mid(p1)[0] - _mid(pb)[0]) / W, abs(_mid(p1)[1] - _mid(pb)[1]) / H)
        if p["scale"] not in ("detail", "wide") and _cut(hb, pb) < .1 * pb[2] * pb[3] and (off > .10 or min(p1[2] / pb[2], p1[3] / pb[3]) < .6 or z >= MAX_UP):
            kind = "round"
            z, x, y = fit([(h0, hb, 1)], (sw, sh, W, H, MAX_UP), [_head(h0)], [*free, pb])
            h1 = _land(h0, z, x, y)
        im = _view(still, z, x, y, W, H)
    if tb:
        _scrim(im, tb)
    if kind == "round":
        p1 = _round_view(im, still, p0, pb, rgb, p["marker"] == "ring")
    seen = _cut(p1, [0, 0, W, H]) / (p1[2] * p1[3])
    if seen < .7:
        bad.append(f"only {seen:.0%} of the prop is in the picture: a still with the prop nearer to the hero, or another layout")
    busy = [_head(h1), p1]
    if ws:
        for name, b, most in (("the hero's head", _head(h1), .12), ("the prop", p1, .15)):
            over = _cut(tb, b) / (b[2] * b[3])
            if over > most:
                bad.append(f"the words cover {over:.0%} of {name}: fewer words, a still with more room there, or another layout")
        busy.append(tb)
    if p["marker"] == "arrow":
        busy.append(_arrow(im, p1, [_head(h1), *([tb] if ws else [])], rgb))
    elif p["marker"] == "ring" and kind != "round":
        busy.append(_ring(im, p1, rgb))
    if mark:
        _mark(im, busy, mark)
    if ws:
        bad += readable(im, draw_words(im, setting, key, rgb), setting["cap"])
    if bad:
        raise Refused("; ".join(bad))
    return im, {"kind": kind, "hero": [round(v) for v in h1], "prop": [round(v) for v in p1], "cap_at_120": round(setting["cap"] * FEED / W, 1) if ws else None}


def option(oid: str, menu: Path = MENU) -> dict:
    return json.loads(menu.read_text(encoding="utf-8"))["options"][oid]["p"]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Compose the thumbnail of an episode from a clean still and a layout of the variety menu.")
    ap.add_argument("episode", type=Path)
    ap.add_argument("--still", type=Path, required=True)
    ap.add_argument("--hero", required=True, help="x,y,w,h of the hero in the still, as fractions")
    ap.add_argument("--prop", required=True, help="x,y,w,h of the key prop in the still, as fractions")
    ap.add_argument("--words", default="", help='0-4 words, the accent word between stars: "SOLD *TWICE*"')
    ap.add_argument("--option", help="an option id of thumb.json (default: the episode's plan)")
    ap.add_argument("--accent", default=ACCENT)
    ap.add_argument("--out", type=Path)
    ap.add_argument("--mark", default=MARK, help="the channel's name in the picture; empty = none")
    a = ap.parse_args(argv)
    try:
        if a.option:
            p = option(a.option)
        else:
            p = json.loads((a.episode / "variety" / "plan.json").read_text(encoding="utf-8"))["thumb"]["p"]
        with Image.open(a.still) as im:
            pic, info = compose(im, [float(v) for v in a.hero.split(",")], [float(v) for v in a.prop.split(",")], p, a.words, a.accent, font_file(a.episode), a.mark)
    except Refused as e:
        print(f"thumbnail refused: {e}", file=sys.stderr)
        return 1
    out = a.out or a.episode / "out" / "thumb.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    pic.save(out)
    print(f"{out}: {json.dumps(info)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
