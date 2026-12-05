"""Screen composition for the 2D layer: the 9:16 safe zone, face protection and speaker-anchored bubbles.

The kit writes faces.json: per frame, every on-screen head box [x0, y0, x1, y1, role] (normalised, y down; projected
through the live camera, engine/check/faces.ts). This module
- keeps every pop-up inside the safe zone x [0.10, 0.90] W, y [0.15, 0.85] H (shrinks it if it cannot fit),
- moves pop-ups (cards, pills, labels, stickers, ledgers) to the nearest spot that covers no face and no other pop-up
  during their whole time on screen (decided once per overlay, so a card never jumps),
- anchors speech bubbles to their speaker's head EVERY frame (follows walking, camera moves and cuts), tail on the head.
Same file in cons-coins-english and cons-coins-hindi."""

import json
from pathlib import Path

from PIL import Image

SAFE = (0.10, 0.15, 0.90, 0.85)  # x0, y0, x1, y1 (fractions of W, H) - spec 7.2
POP_MAX_Y = 0.66  # pop-ups stay above the caption band
HANDLE_BOX = [0.68, 0.15, 0.90, 0.18, "@handle"]  # the brand handle's corner: pop-ups keep off it too
_FACES, _CHOICE, _BUB, _PLACED = None, {}, {}, []  # _PLACED: (box, f0, f1) of every pop-up already placed


def hits_handle(bbox, W, H):
    """True when a drawn box (pixels) overlaps the brand handle's corner -> the handle yields for that frame"""
    if not bbox:
        return False
    hb = HANDLE_BOX
    return bbox[0] < hb[2] * W and bbox[2] > hb[0] * W and bbox[1] < hb[3] * H and bbox[3] > hb[1] * H


def load(path):
    global _FACES
    _FACES = json.loads(Path(path).read_text())["frames"] if path else None


def faces_at(f):
    if not _FACES:
        return []
    return _FACES[min(max(0, int(f)), len(_FACES) - 1)]


def _overlap(b, faces, pad=0.02, skip=None):
    s = 0.0
    for fc in faces:
        if skip is not None and len(fc) > 4 and fc[4] == skip:
            continue
        x0, y0, x1, y1 = fc[0] - pad, fc[1] - pad, fc[2] + pad, fc[3] + pad
        w, h = min(b[2], x1) - max(b[0], x0), min(b[3], y1) - max(b[1], y0)
        if w > 0 and h > 0:
            s += w * h
    return s


def _fit(lay, W, H, max_h=None, grow=1.0):
    """shrink a layer's drawing (about its centre) so its box - at its pop-in peak size `grow` - fits the safe zone"""
    bb = lay.getbbox()
    if not bb:
        return lay, bb
    mw, mh = (SAFE[2] - SAFE[0]) * W / grow, ((max_h or SAFE[3]) - SAFE[1]) * H / grow
    k = min(1.0, mw / max(1, bb[2] - bb[0]), mh / max(1, bb[3] - bb[1]))
    if k >= 0.999:
        return lay, bb
    c = lay.crop(bb).resize((max(1, int((bb[2] - bb[0]) * k)), max(1, int((bb[3] - bb[1]) * k))), Image.LANCZOS)
    out = Image.new("RGBA", lay.size, (0, 0, 0, 0))
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
    out.paste(c, (int(cx - c.width / 2), int(cy - c.height / 2)), c)
    return out, out.getbbox()


def shift(lay, o, W, H):
    """-> the layer inside the safe zone, at its face-free spot (decided once per overlay)"""
    grow = max([1.0] + [float(x) for x in (o.get("enter_scale") or [])])  # the pop-in overshoot peak
    lay, bb = _fit(lay, W, H, POP_MAX_Y, grow)
    if not bb:
        return lay
    key = o.get("id") or (o.get("kind"), o.get("enter_f"))
    if key not in _CHOICE:
        g, gy = 0.12 * (bb[2] - bb[0]), 0.12 * (bb[3] - bb[1])  # decided on the pop-in frame: plan for the full-size box
        b = ((bb[0] - g) / W, (bb[1] - gy) / H, (bb[2] + g) / W, (bb[3] + gy) / H)
        bw, bh = b[2] - b[0], b[3] - b[1]
        f0, f1 = int(o.get("enter_f", 0)), int(o.get("exit_f", 0) or 0)
        frames = [faces_at(f) for f in range(max(0, f0), max(f0 + 1, f1), 2)] if _FACES else []
        ow, oh = (grow - 1) / 2 * (bb[2] - bb[0]), (grow - 1) / 2 * (bb[3] - bb[1])  # room for the pop-in overshoot
        tight = ((bb[0] - ow) / W, (bb[1] - oh) / H, (bb[2] + ow) / W, (bb[3] + oh) / H)
        cands = [(0, 0)]
        for ty in (SAFE[1], 0.22, 0.30, 0.45, POP_MAX_Y - bh):
            cands.append((0, ty - b[1]))
            for tx in (SAFE[0], SAFE[2] - bw):
                cands.append((tx - b[0], ty - b[1]))
        best = None
        for dx, dy in cands:
            nt = (tight[0] + dx, tight[1] + dy, tight[2] + dx, tight[3] + dy)
            if nt[0] < SAFE[0] - 1e-3 or nt[2] > SAFE[2] + 1e-3 or nt[1] < SAFE[1] - 1e-3 or nt[3] > POP_MAX_Y + 1e-3:
                continue
            nb = (b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy)
            others = [list(b2) for b2, g0, g1 in _PLACED if g0 < f1 and f0 < g1]  # pop-ups on screen at the same time
            cost = (
                sum(_overlap(nb, fr) for fr in frames) / max(1, len(frames)) * 100
                + _overlap(nb, others, 0.01) * 150
                + _overlap(nb, [HANDLE_BOX], 0) * 30
                + (abs(dx) + abs(dy)) * 0.05
            )
            if best is None or cost < best[0]:
                best = (cost, dx, dy)
        if best is None:  # nothing fits as is: pin the box's top-left into the safe zone
            best = (0, max(SAFE[0] - tight[0], min(0, SAFE[2] - tight[2])), max(SAFE[1] - tight[1], min(0, POP_MAX_Y - tight[3])))
        _CHOICE[key] = (best[1], best[2])
        _PLACED.append(((b[0] + best[1], b[1] + best[2], b[2] + best[1], b[3] + best[2]), f0, f1 or f0 + 1))
    dx, dy = _CHOICE[key]
    if not dx and not dy:
        return lay
    out = Image.new("RGBA", lay.size, (0, 0, 0, 0))
    out.paste(lay, (int(round(dx * W)), int(round(dy * H))), lay)
    return out


def bubble_at(o, f, bw, bh, W, H):
    """speaker-anchored bubble box for frame f -> (x0, y0, tail_tip_xy | None, tail_side) in pixels, or None (speaker off screen).
    Above the head when there is room, else beside it on the open side; never on another face; inside the safe zone.
    Follows the head every frame (light smoothing inside a shot, snaps on a cut)."""
    who = o.get("speaker")
    head = next((fc for fc in faces_at(f) if len(fc) > 4 and fc[4] == who), None)
    if head is None:
        return None
    bwn, bhn, gap = bw / W, bh / H, 0.022
    hx, hy0, hy1 = (head[0] + head[2]) / 2, head[1], head[3]
    clampx = lambda x: min(max(x, SAFE[0]), SAFE[2] - bwn)
    clampy = lambda y: min(max(y, SAFE[1]), POP_MAX_Y - bhn)
    others = [fc for fc in faces_at(f) if not (len(fc) > 4 and fc[4] == who)] + [HANDLE_BOX]
    cands = []
    y_above = hy0 - gap - bhn
    cands.append(("down", clampx(hx - bwn / 2), clampy(y_above), 0.0 if y_above >= SAFE[1] else 2.0))
    for side, x in (("left", head[2] + gap), ("right", head[0] - gap - bwn)):  # tail points left/right at the head
        cands.append((side, clampx(x), clampy(hy0 - bhn * 0.6), 0.6 + (0 if SAFE[0] <= x <= SAFE[2] - bwn else 2.0)))
    prev = _BUB.get(o.get("id"))
    best = None
    for side, x, y, pen in cands:
        box = (x, y, x + bwn, y + bhn)
        cost = pen + _overlap(box, [head], pad=0.005) * 400 + _overlap(box, others) * 200 + (0.3 if prev and prev[2] != side else 0)
        if best is None or cost < best[0]:
            best = (cost, x, y, side)
    _, x, y, side = best
    if prev and abs(prev[0] - x) < 0.12 and abs(prev[1] - y) < 0.12 and prev[2] == side:  # same shot: smooth
        x, y = prev[0] * 0.5 + x * 0.5, prev[1] * 0.5 + y * 0.5
    _BUB[o.get("id")] = (x, y, side)
    if side == "down":
        tip = (min(max(hx, x + 0.04), x + bwn - 0.04) * W, (hy0 - 0.004) * H)
        if tip[1] < (y + bhn) * H + 6:  # no room above a big close-up head: the bubble sits on the hat line, no tail
            tip = None
    elif side == "left":
        tip = (head[2] * W, (hy0 + (hy1 - hy0) * 0.35) * H)
    else:
        tip = (head[0] * W, (hy0 + (hy1 - hy0) * 0.35) * H)
    return x * W, y * H, tip, side


def fit_font(d, text, font_of, size, max_w):
    """largest font <= size whose text fits max_w pixels (captions never leave the safe zone)"""
    while size > 12:
        f = font_of(size)
        if d.textlength(text, font=f) <= max_w:
            return f
        size = int(size * 0.92)
    return font_of(size)
