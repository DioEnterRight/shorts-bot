"""The Shorts-Bot outro (spec phase 9; this repository only): a 3-4 s end card over the empty opening place.

Sequenced so nothing is read at once:
  0.00 s  backdrop dims in; the story's own comment question pops in (from script.comment_hook - never a stock line)
  0.85 s  "Like & follow" with the two handles, @consandcoins and @outrichguy
  1.50 s  the outrichguy.com showcase card with the fixed B2B line (stays to the end: ~2.5 s of reading at 4 s)
Everything sits inside the 9:16 safe zone (x 0.10-0.90 W, y 0.15-0.85 H). Same file in both skills.

  draw(im, k, n, hook, font_of)   im: RGBA frame (W x H), k: frame inside the outro, n: outro length in frames,
                                  font_of(size_px) -> a bold PIL font"""
from PIL import Image, ImageDraw

B2B_LINE = "Want automated storytelling videos or custom marketing pipelines like this for your brand? Visit outrichguy.com."
HANDLES = ("@consandcoins", "@outrichguy")
INK = (36, 21, 42)          # style_spec ink (#24152a)
PAPER = (251, 247, 240)
GREEN, RED, GOLD, NAVY = (31, 122, 58), (211, 47, 47), (242, 194, 58), (26, 30, 52)
T_FOLLOW, T_CARD = 0.85, 1.50   # seconds into the outro


def _ease(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def _pop(t):
    """0 -> 1 with a small overshoot (the references' pop-in)"""
    t = max(0.0, min(1.0, t))
    return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 if t < 1 else 1.0


def _wrap(d, text, fnt, max_w):
    lines, cur = [], ""
    for w in text.split():
        if cur and d.textlength(cur + " " + w, font=fnt) > max_w:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    return lines + ([cur] if cur else [])


def _fit_wrap(d, text, font_of, size, max_w, max_lines):
    while size > 14:
        f = font_of(size)
        ls = _wrap(d, text, f, max_w)
        if len(ls) <= max_lines:
            return f, ls, size
        size = int(size * 0.92)
    f = font_of(size)
    return f, _wrap(d, text, f, max_w), size


def _layer(W, H):
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def _place(im, lay, s, alpha, dy):
    """composite lay scaled by s about its box centre, faded, nudged dy px"""
    bb = lay.getbbox()
    if not bb or alpha <= 0:
        return
    c = lay.crop(bb)
    if abs(s - 1) > 1e-3:
        c = c.resize((max(1, int(c.width * s)), max(1, int(c.height * s))), Image.LANCZOS)
    if alpha < 1:
        c.putalpha(c.getchannel("A").point(lambda v: int(v * alpha)))
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2 + dy
    im.alpha_composite(c, (int(cx - c.width / 2), int(cy - c.height / 2)))


def draw(im, k, n, hook, font_of, fps=30):
    W, H = im.size
    u = W / 720
    t = k / fps
    x0, x1 = 0.10 * W, 0.90 * W
    # backdrop: the world stays visible behind a dark plum veil
    veil = _layer(W, H)
    ImageDraw.Draw(veil).rectangle((0, 0, W, H), fill=INK + (int(185 * _ease(t / 0.35)),))
    im.alpha_composite(veil)

    # 1) the story's comment question
    lay = _layer(W, H)
    d = ImageDraw.Draw(lay)
    f, lines, sz = _fit_wrap(d, hook, font_of, int(40 * u), (x1 - x0) - 56 * u, 3)
    lh = sz * 1.22
    top = 0.16 * H
    bh = 64 * u + lh * len(lines) + 24 * u
    d.rounded_rectangle((x0, top, x1, top + bh), 26 * u, fill=PAPER + (255,), outline=INK, width=int(5 * u))
    d.polygon([(x0 + 70 * u, top + bh - 3), (x0 + 120 * u, top + bh - 3), (x0 + 64 * u, top + bh + 40 * u)], fill=PAPER + (255,), outline=INK)
    d.line([(x0 + 72 * u, top + bh - 2), (x0 + 118 * u, top + bh - 2)], fill=PAPER + (255,), width=int(7 * u))
    fl = font_of(int(24 * u))
    d.text((x0 + 28 * u, top + 20 * u), "COMMENT BELOW", font=fl, fill=RED)
    for j, ln in enumerate(lines):
        d.text((x0 + 28 * u, top + 58 * u + j * lh), ln, font=f, fill=INK)
    _place(im, lay, _pop(t / 0.3), min(1, t / 0.12), 0)
    hook_bottom = top + bh + 40 * u

    # 2) like & follow, both handles
    tf = t - T_FOLLOW
    if tf > 0:
        lay = _layer(W, H)
        d = ImageDraw.Draw(lay)
        y = max(hook_bottom + 18 * u, 0.40 * H)
        fh = font_of(int(30 * u))
        head = "Like & follow"
        d.text((W / 2 - d.textlength(head, font=fh) / 2, y), head, font=fh, fill=(255, 255, 255), stroke_width=int(3 * u), stroke_fill=INK)
        fp = font_of(int(30 * u))
        pw = [d.textlength(h_, font=fp) + 40 * u for h_ in HANDLES]
        gap = 16 * u
        while sum(pw) + gap > (x1 - x0) and fp.size > 16:
            fp = font_of(int(fp.size * 0.92))
            pw = [d.textlength(h_, font=fp) + 40 * u for h_ in HANDLES]
        px = W / 2 - (sum(pw) + gap) / 2
        py = y + 50 * u
        for h_, w_, col in zip(HANDLES, pw, (GREEN, RED)):
            d.rounded_rectangle((px, py, px + w_, py + 54 * u), 27 * u, fill=col + (255,), outline=(255, 255, 255), width=int(3 * u))
            d.text((px + 20 * u, py + 9 * u), h_, font=fp, fill=(255, 255, 255))
            px += w_ + gap
        follow_bottom = py + 54 * u
        _place(im, lay, _pop(tf / 0.28), min(1, tf / 0.1), 30 * u * (1 - _ease(tf / 0.3)))
    else:
        follow_bottom = max(hook_bottom + 18 * u, 0.40 * H) + 104 * u

    # 3) the outrichguy.com showcase (fixed B2B line)
    tc = t - T_CARD
    if tc > 0:
        lay = _layer(W, H)
        d = ImageDraw.Draw(lay)
        top = max(follow_bottom + 34 * u, 0.53 * H)
        fs = font_of(int(46 * u))
        fb, lines, sz = _fit_wrap(d, B2B_LINE, font_of, int(27 * u), (x1 - x0) - 64 * u, 4)
        lh = sz * 1.3
        bh = 40 * u + 60 * u + 18 * u + lh * len(lines) + 34 * u
        bot = min(top + bh, 0.85 * H)
        top = bot - bh
        d.rounded_rectangle((x0, top, x1, bot), 22 * u, fill=NAVY + (250,), outline=GOLD, width=int(4 * u))
        d.rectangle((x0 + 32 * u, top + 30 * u, x0 + 92 * u, top + 36 * u), fill=GOLD)
        d.text((x0 + 32 * u, top + 42 * u), "outrichguy.com", font=fs, fill=GOLD)
        for j, ln in enumerate(lines):
            d.text((x0 + 32 * u, top + 40 * u + 60 * u + 18 * u + j * lh), ln, font=fb, fill=(255, 255, 255))
        _place(im, lay, 0.94 + 0.06 * _ease(tc / 0.3), min(1, tc / 0.15), 40 * u * (1 - _ease(tc / 0.35)))
    return im


def check_timing(n_frames, fps=30):
    """-> a warning when the outro is too short to read (spec 9.4: say so rather than ship an unreadable card)"""
    card_s = n_frames / fps - T_CARD
    words = len(B2B_LINE.split())
    need = words / 4.0   # ~4 words per second for a short card line
    if n_frames / fps < 3.0 or card_s < need * 0.6:
        return f"outro {n_frames / fps:.1f} s: the B2B card shows {card_s:.1f} s for {words} words (needs ~{need:.1f} s) - use outro_seconds 4.0"
    return None
