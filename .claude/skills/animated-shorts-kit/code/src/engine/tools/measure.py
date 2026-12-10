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


# ---- per-frame look metrics (reel specs, compare tool): numpy only, one definition for refs and our renders ----
REEL_MASK = ((0.04, 0.60), (0.77, 1.0))  # picture rows used (fractions of height): skip top brand strip + caption band


def picture(a, keep=REEL_MASK):
    """the picture rows that carry the look (brand strip and caption band cut out) -> (h, w, 3) uint8"""
    h = a.shape[0]
    return np.concatenate([a[int(h * y0) : int(h * y1)] for y0, y1 in keep], axis=0)


def _luma(a):
    a = a.astype(np.float32)
    return 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]


def _lap_var(g):
    """variance of the 4-neighbour Laplacian = sharpness (blur lowers it)"""
    lap = -4 * g[1:-1, 1:-1] + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]
    return float(lap.var())


def cct_kelvin(a):
    """correlated colour temperature of the mid tones (McCamy, sRGB -> XYZ), clamped to 1500-20000 K; None when there
    are too few mid tones"""
    f = a.reshape(-1, 3).astype(np.float32) / 255
    y = f @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    f = f[(y > 0.08) & (y < 0.92)]
    if len(f) < 100:
        return None
    lin = np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4).mean(0)
    X, Y, Z = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]) @ lin
    if X + Y + Z <= 0:
        return None
    x, yy = X / (X + Y + Z), Y / (X + Y + Z)
    n = (x - 0.3320) / (0.1858 - yy)
    return float(min(20000.0, max(1500.0, 449 * n**3 + 3525 * n**2 + 6823.3 * n + 5520.33)))  # McCamy is valid ~2000-12500 K


def frame_metrics(a):
    """one RGB frame (already cut with picture(), any size; compare at the same width) -> look numbers"""
    g = _luma(a)
    s, v = hsv(a)
    h, w = g.shape
    gy, gx = np.gradient(g)
    mag = np.hypot(gx, gy)
    cy0, cy1, cx0, cx1 = int(h * 0.3), int(h * 0.7), int(w * 0.3), int(w * 0.7)
    centre = g[cy0:cy1, cx0:cx1]
    ring = np.concatenate([g[: int(h * 0.15)].ravel(), g[int(h * 0.85) :].ravel()])
    border = np.concatenate([g[: int(h * 0.2)], g[int(h * 0.8) :]], axis=0)
    hi = g > 240
    corners = np.concatenate([g[: h // 6, : w // 6].ravel(), g[: h // 6, -w // 6 :].ravel(), g[-h // 6 :, : w // 6].ravel(), g[-h // 6 :, -w // 6 :].ravel()])
    return {
        'luma_mean': round(float(g.mean()), 1),
        'luma_p05': round(float(np.percentile(g, 5)), 1),
        'luma_p95': round(float(np.percentile(g, 95)), 1),
        'luma_contrast_std': round(float(g.std()), 1),
        'sat_mean': round(float(s.mean()), 3),
        'value_mean': round(float(v.mean()), 3),
        'sat_p90': round(float(np.percentile(s, 90)), 3),
        'luma_hist16': [round(float(x), 4) for x in np.histogram(g, 16, (0, 256))[0] / g.size],
        'sat_hist16': [round(float(x), 4) for x in np.histogram(s, 16, (0, 1))[0] / s.size],
        'cct_k': (round(c) if (c := cct_kelvin(a)) else None),
        'warm_cool': round(float((a[..., 0].astype(np.float32).mean() - a[..., 2].astype(np.float32).mean()) / 255), 3),
        'edge_density': round(float((mag > 24).mean()), 4),
        'sharpness': round(_lap_var(g), 1),
        'dof_ratio': round(_lap_var(centre) / max(1.0, _lap_var(border)), 2),  # > 1: the middle is sharper than top/bottom
        'highlight_frac': round(float(hi.mean()), 4),  # bloom / sun / lamp share
        'vignette': round(float(corners.mean() / max(1.0, centre.mean())), 3),  # < 1: darker corners
        'haze': round(float(ring.std() / max(1.0, g.std())), 3),  # low: flat, foggy top/bottom
    }


if __name__ == '__main__':
    print(json.dumps({p: stats(frames(p)) for p in sys.argv[1:]}, indent=1))
