"""Measure the visual style of video frames (refs or our renders) -> stats dict. Same code is used by the render validator."""

import json
import subprocess
import sys

import numpy as np


def frames(path, n=24, w=540, t0=1.0):
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).decode().strip())
    out = []
    for k in range(n):
        t = t0 + (d - t0 - 4.5) * k / max(1, n - 1)
        raw = subprocess.check_output(
            ['ffmpeg', '-v', 'error', '-ss', f'{t:.2f}', '-i', path, '-frames:v', '1', '-vf', f'scale={w}:-2', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
        )
        h = len(raw) // (w * 3)
        out.append(np.frombuffer(raw, np.uint8).reshape(h, w, 3))
    return out


def hsv(a):
    a = a.astype(np.float32) / 255
    mx, mn = a.max(-1), a.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return s, mx


def stats(fr):
    S, V, L, dark, edge_dark, stroke, cols = [], [], [], [], [], [], []
    for a in fr:
        a = a[int(a.shape[0] * 0.04) : int(a.shape[0] * 0.66)]  # skip top brand band and the caption band
        s, v = hsv(a)
        S.append(s.mean())
        V.append(v.mean())
        luma = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
        L.append(luma.std())
        dk = luma < 45
        dark.append(dk.mean())
        gy, gx = np.gradient(luma)
        g = np.hypot(gx, gy)
        e = g > 40
        edge_dark.append((e & (np.roll(dk, 1, 0) | np.roll(dk, -1, 0) | np.roll(dk, 1, 1) | np.roll(dk, -1, 1))).sum() / max(1, e.sum()))
        # stroke width: horizontal runs of dark pixels bordered by bright pixels
        for row in dk[::6]:
            idx = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(np.int8), [0]])))
            runs = idx[1::2] - idx[::2]
            stroke += [r for r in runs if 1 <= r <= 14]
        cols.append(a[::4, ::4].reshape(-1, 3))
    c = np.concatenate(cols).astype(np.float32)
    rng = np.random.default_rng(0)
    cent = c[rng.choice(len(c), 12, replace=False)]
    for _ in range(12):
        lab = ((c[:, None] - cent[None]) ** 2).sum(-1).argmin(1)
        cent = np.array([c[lab == k].mean(0) if (lab == k).any() else cent[k] for k in range(12)])
    share = np.bincount(lab, minlength=12) / len(lab)
    darkest = cent[np.argmin(cent.sum(1))]
    return {
        'saturation_mean': round(float(np.mean(S)), 3),
        'value_mean': round(float(np.mean(V)), 3),
        'luma_contrast_std': round(float(np.mean(L)), 1),
        'dark_ink_fraction': round(float(np.mean(dark)), 4),
        'edges_with_ink_fraction': round(float(np.mean(edge_dark)), 3),
        'ink_stroke_px_at_540w_median': float(np.median(stroke)) if stroke else 0.0,
        'ink_colour_rgb': [int(x) for x in darkest],
        'palette': [{'rgb': [int(x) for x in cent[k]], 'share': round(float(share[k]), 3)} for k in np.argsort(-share)],
    }


if __name__ == '__main__':
    print(json.dumps({p: stats(frames(p)) for p in sys.argv[1:]}, indent=1))
