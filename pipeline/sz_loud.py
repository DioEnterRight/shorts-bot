"""Sound measures and small tools of the Segment Zero mixer (pipeline/sz_sound.py): loudness after ITU-R BS.1770, true peak, limiter, gain rides."""

from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np

SR = 48000


def k_weight(x: np.ndarray) -> np.ndarray:
    """The two K filters (coefficients for 48 kHz)."""
    from scipy.signal import lfilter

    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, .73248077421585], x, axis=0)
    return lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, .99007225036621], x, axis=0)


def make_room(x: np.ndarray, gain_db: float = -6.0, f: float = 2200.0, q: float = .7) -> np.ndarray:
    """A wide dip where consonants are understood, for everything that lies under a voice."""
    from scipy.signal import lfilter

    a, w = 10 ** (gain_db / 40), 2 * np.pi * f / SR
    al, c = np.sin(w) / (2 * q), np.cos(w)
    d = 1 + al / a
    return lfilter([(1 + al * a) / d, -2 * c / d, (1 - al * a) / d], [1.0, -2 * c / d, (1 - al / a) / d], x, axis=0)


def blocks(x: np.ndarray, win: float = .4, hop: float = .1) -> np.ndarray:
    """K-weighted power of every block, channels summed (a mono file counts on both sides)."""
    x = np.asarray(x, np.float64)
    x = x[:, None] if x.ndim == 1 else x
    p = (k_weight(x) ** 2).sum(1) * (2 if x.shape[1] == 1 else 1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    n, h = int(win * SR), max(1, int(hop * SR))
    if len(p) < n:
        return np.array([c[-1] / n])
    i = np.arange(0, len(p) - n + 1, h)
    return (c[i + n] - c[i]) / n


def db(p) -> float:
    return float(-.691 + 10 * np.log10(np.maximum(p, 1e-12)))


def lufs(x: np.ndarray) -> float:
    """Integrated loudness with both gates; -99 for silence."""
    p = blocks(x)
    p = p[p > 10 ** ((-70 + .691) / 10)]
    if not len(p):
        return -99.0
    return db(p[p > p.mean() * .1].mean())


def loudest(x: np.ndarray, win: float) -> float:
    return db(blocks(x, win, win / 4).max())


def true_peak(x: np.ndarray) -> float:
    from scipy.signal import resample_poly

    return float(20 * np.log10(max(1e-9, np.abs(resample_poly(x, 4, 1, axis=0)).max())))


def limit(x: np.ndarray, ceiling_db: float) -> np.ndarray:
    """Look-ahead limiter on the 4x peak: 3 ms ahead, 60 ms release."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    from scipy.signal import resample_poly

    c = 10 ** (ceiling_db / 20)
    pk = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)[: len(x) * 4].reshape(-1, 4).max(1)
    if pk.max() <= c:
        return x
    n = int(.003 * SR)
    hold = minimum_filter1d(np.minimum(1.0, c / np.maximum(pk, 1e-9)), 2 * n + 1)
    rel = float(np.exp(-1 / (.06 * SR)))
    g, v, out = hold.tolist(), 1.0, []
    for h in g:
        v = min(h, 1 - (1 - v) * rel)
        out.append(v)
    return x * uniform_filter1d(np.array(out), n)[:, None]


def load(path: Path) -> np.ndarray:
    """Any sound file as 48 kHz stereo floats (through ffmpeg: every format, the same on every system)."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(SR), "pipe:1"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).reshape(-1, 2).astype(np.float64)


def fade(x: np.ndarray, a: float, b: float) -> np.ndarray:
    x, na, nb = x.copy(), min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(b * SR))
    if na:
        x[:na] *= np.linspace(0, 1, na)[:, None]
    if nb:
        x[-nb:] *= np.linspace(1, 0, nb)[:, None]
    return x


def place(buf: np.ndarray, x: np.ndarray, t: float) -> None:
    i = round(t * SR)
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), len(buf) - i)
    if n > 0:
        buf[i: i + n] += x[:n]


def ride(n: int, pts: list[tuple[float, float]]) -> np.ndarray:
    """A gain curve from (second, dB) points, linear gain per sample."""
    t, g = zip(*sorted(pts))
    return 10 ** (np.interp(np.arange(n) / SR, t, g) / 20)


def duck(voice: np.ndarray, most: float) -> np.ndarray:
    """At most `most` dB down while the narrator speaks, soft on both sides."""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d

    p = uniform_filter1d(voice[:, 0] ** 2, int(.05 * SR))
    on = maximum_filter1d((p > p.max() * 10 ** -3.2).astype(np.float64), int(.3 * SR))
    return 10 ** (-most * uniform_filter1d(on, int(.12 * SR)) / 20)


def voice_peak(v: np.ndarray) -> float:
    """The voice's own peaks (99.9 % of its samples lie under this)."""
    a = np.abs(v[:, 0] if v.ndim > 1 else v)
    a = a[a > 1e-3]
    return float(np.percentile(a, 99.9)) if len(a) else 0.0


def soft_top(x: np.ndarray, top: float) -> np.ndarray:
    """What would pass `top` is rounded off from 70 % of it on."""
    from scipy.special import erf

    over = np.abs(x) > .7 * top
    return np.where(over, np.sign(x) * top * (.7 + .27 * erf((np.abs(x) / max(top, 1e-9) - .7) / .3)), x)


def texture(x: np.ndarray) -> dict:
    """What makes music noise under a narrator, in numbers: hiss (dB of its power above 4 kHz), hum (share below 200 Hz), notes (clear new sounds a second),
    swell (dB between its loud and its quiet stretches)."""
    from scipy.signal import stft

    y = np.asarray(x, np.float64).reshape(len(x), -1).mean(1)
    f, _, z = stft(y, SR, nperseg=2048, noverlap=1024)
    p = np.abs(z) ** 2
    t = p.sum(0)
    on = t > t.max() * 1e-4
    if t.max() <= 1e-14 or on.sum() < 20:
        return {"hiss": -99.0, "hum": 0.0, "notes": 0.0, "swell": 0.0}
    q = p[:, on]
    edges = np.geomspace(60, 8000, 33)
    bands = np.stack([q[(f >= a) & (f < b)].sum(0) if ((f >= a) & (f < b)).any() else np.zeros(q.shape[1]) for a, b in zip(edges, edges[1:])])
    lv = 10 * np.log10(bands / bands.max() + 1e-5)
    flux = np.maximum(0, lv[:, 2:] - lv[:, :-2]).mean(0)
    hop = 1024 / SR
    k = max(1, int(.08 / hop))
    peaks = [i for i in range(k, len(flux) - k) if flux[i] == flux[i - k: i + k + 1].max() and flux[i] > np.median(flux) + 1.0]
    b = 10 * np.log10(blocks(np.asarray(x).reshape(len(x), -1), 1.5, .5) + 1e-12)
    b = b[b > b.max() - 30]
    return {"hiss": round(float(10 * np.log10(q[f > 4000].sum() / q.sum() + 1e-10)), 1), "hum": round(float(q[f < 200].sum() / q.sum()), 2),
            "notes": round(len(peaks) / (q.shape[1] * hop), 2), "swell": round(float(np.percentile(b, 95) - np.percentile(b, 15)), 1)}


def soften(x: np.ndarray) -> np.ndarray:
    """Music under a narrator: no rumble below 110 Hz, no hiss above 8 kHz."""
    from scipy.signal import butter, sosfilt

    return sosfilt(np.vstack([butter(2, 110, "high", fs=SR, output="sos"), butter(2, 8000, "low", fs=SR, output="sos")]), x, axis=0)
