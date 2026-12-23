"""Key-locked sound (1v): the ringing effects of a film are tuned to the key of the music under them, and music is cut where it leaves the narrator's pitch free.

Pure functions of the samples: no chance, no model, no state. Every step says nothing rather than guess: no clear key, no clear note -> the sound stays as it is.
The switch is KEY_LOCK in pipeline/sz_sound.py.
"""

from __future__ import annotations

from fractions import Fraction

import numpy as np

SR = 48000
NOTES = "C C# D D# E F F# G G# A A# B".split()
SCALE = {"major": (0, 2, 4, 5, 7, 9, 11), "minor": (0, 2, 3, 5, 7, 8, 10)}
PROFILE = {  # Krumhansl and Kessler 1982: how well each of the twelve notes fits a key
    "major": (6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88), "minor": (6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17)}
SURE = (.65, .06)           # the best key's correlation, and its lead over the best key with other notes
RINGS = (.75, 30.0, 20.0)    # a ringing sound: this share of its power on five steady partials, the main one moves less than this many cents, and it is down less than this many dB after .1 s


def _mono(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, np.float64)
    return x if x.ndim == 1 else x.mean(1)


def _peaks(p: np.ndarray, step: float) -> list[tuple[float, float]]:
    """(frequency, power) of the local maxima of one power spectrum, the frequency read between the bins."""
    i = np.flatnonzero((p[1:-1] > p[:-2]) & (p[1:-1] >= p[2:])) + 1
    a, b, c = (np.log(p[i + k] + 1e-30) for k in (-1, 0, 1))
    d = .5 * (a - c) / np.minimum(a - 2 * b + c, -1e-9)
    return list(zip(((i + np.clip(d, -.5, .5)) * step).tolist(), p[i].tolist()))


def chroma(x: np.ndarray) -> tuple[np.ndarray, float]:
    """(how strong each of the twelve notes is, C first; the track's own tuning against 440 Hz in cents). Only spectral peaks from 100 Hz to 2 kHz count: drums have none."""
    y, n = _mono(x), 8192
    got, w = [], np.hanning(n)
    for i in range(0, len(y) - n + 1, n // 2):
        p = np.abs(np.fft.rfft(y[i: i + n] * w)) ** 2
        k = slice(int(100 * n / SR), int(2000 * n / SR))
        if p.sum() <= 1e-9:
            continue
        near = np.convolve(p, np.ones(41) / 41, "same")
        got += [(f, np.sqrt(v)) for f, v in _peaks(p, SR / n) if 100 <= f <= 2000 and v > 6 * near[round(f * n / SR)] and v > 1e-3 * p[k].max()]
    if not got:
        return np.zeros(12), 0.0
    f, v = np.array(got).T
    m = 69 + 12 * np.log2(f / 440)
    off = np.angle((v * np.exp(2j * np.pi * m)).sum()) / (2 * np.pi)     # the mean of a circle: 49 cents up and 49 down are neighbours
    out = np.zeros(12)
    np.add.at(out, np.round(m - off).astype(int) % 12, v)
    return out / out.sum(), float(off * 100)


def key(x: np.ndarray) -> dict | None:
    """The key of a stretch of music, or None when it is not clear."""
    c, cents = chroma(x)
    if c.max() <= 0:
        return None
    rows = sorted(((float(np.corrcoef(np.roll(PROFILE[mode], root), c)[0, 1]), root, mode) for mode in SCALE for root in range(12)), reverse=True)
    notes = lambda r: frozenset((r[1] + s) % 12 for s in SCALE[r[2]])
    best = rows[0]
    lead = best[0] - next(r[0] for r in rows if notes(r) != notes(best))        # A minor against C major is no doubt about the notes
    if not (best[0] >= SURE[0] and lead >= SURE[1]):
        return None
    return {"name": f"{NOTES[best[1]]} {best[2]}", "root": best[1], "mode": best[2], "notes": sorted(notes(best)), "cents": round(cents, 1), "fit": round(best[0], 3), "lead": round(lead, 3)}


def note(x: np.ndarray, start: float = 0.0) -> float | None:
    """The frequency (Hz) a sound rings on from `start` seconds, or None for noise, thuds, glides and voices of many notes."""
    y = _mono(x)[int(start * SR):][: int(.8 * SR)]
    on = np.flatnonzero(np.abs(y) > 1e-3 * max(1e-12, np.abs(y).max()))
    y = y[on[0]: on[-1] + 1] if len(on) else y[:0]
    k = int(.05 * SR)
    if len(y) < 3 * k or np.mean(y[2 * k: 3 * k] ** 2) < 10 ** (-RINGS[2] / 10) * np.mean(y[:k] ** 2):      # a thud is over before it has a pitch
        return None
    n = 65536

    def spectrum(z):
        return np.abs(np.fft.rfft(z * np.hanning(len(z)), n)) ** 2

    p, step = spectrum(y), SR / n
    p[: int(60 / step)] = 0
    best = sorted(_peaks(p, step), key=lambda q: -q[1])[:60]
    f = best[0][0]
    wide = lambda g: max(2.5 * SR / len(y), .006 * g)         # beating partials of one bell count as one
    if not 130 <= f <= 6000:
        return None
    lines: list[float] = []
    for g, _ in best:
        if len(lines) < 5 and all(abs(g - h) > 2 * wide(h) for h in lines):
            lines.append(g)
    at, on = np.arange(len(p)) * step, np.zeros(len(p), bool)
    for g in lines:
        on |= np.abs(at - g) <= wide(g)
    if p[on].sum() < RINGS[0] * p.sum():
        return None
    # noise has five strong places too, but other ones a moment later: the main one has to be there in both halves
    half = []
    for z in (y[: len(y) // 2], y[len(y) // 2:]):
        q = spectrum(z)
        lo, hi = int(f * .9 / step), int(f * 1.1 / step) + 2
        near = _peaks(q[lo: hi + 1], step)
        if not near or max(v for _, v in near) < .05 * q[int(60 / step):].max():
            return None
        half.append(max(near, key=lambda r: r[1])[0] + lo * step)
    return f if max(abs(1200 * np.log2(g / f)) for g in half) <= RINGS[1] else None


def step_to(f: float, k: dict) -> float:
    """Cents from f to the nearest note of the key, on the track's own tuning; never more than a semitone."""
    m = 69 + 12 * np.log2(f / 440) - k["cents"] / 100
    d = min((n + 12 * o - m for n in k["notes"] for o in range(12)), key=abs)
    return float(d * 100)


def tune(x: np.ndarray, lead: float, k: dict | None) -> tuple[np.ndarray, float, dict | None]:
    """(the effect on the key's nearest note, its new lead time, what was done). Played a little faster or slower as a sampler does it: a ring keeps its colour.
    Anything without one clear note comes back untouched, sample for sample."""
    from scipy.signal import resample_poly

    f = note(x, lead) if k else None
    if f is None:
        return x, lead, None
    c = step_to(f, k)
    done = {"hz": round(f, 1), "cents": round(c), "key": k["name"]}
    if abs(c) < 5 or abs(c) > 100:
        return x, lead, done | {"cents": 0}
    r = Fraction(2 ** (-c / 1200)).limit_denominator(400)       # new length / old length
    return resample_poly(x, r.numerator, r.denominator, axis=0), lead * float(r), done


def pitch(voice: np.ndarray) -> float | None:
    """The narrator's median pitch (Hz), by autocorrelation of the voiced moments."""
    from scipy.signal import decimate

    y = decimate(_mono(voice), 6)
    sr, n, got = SR // 6, 400, []
    loud = np.sqrt(np.mean(y ** 2))
    for i in range(0, len(y) - 2 * n, n):
        z = y[i: i + 2 * n] - y[i: i + 2 * n].mean()
        if np.sqrt(np.mean(z ** 2)) < .5 * loud:
            continue
        a = np.fft.irfft(np.abs(np.fft.rfft(z, 4 * n)) ** 2)[: 2 * n] / np.arange(2 * n, 0, -1)
        lo, hi = sr // 300, sr // 65
        j = lo + int(np.argmax(a[lo:hi]))
        if a[j] > .5 * a[0]:
            got.append(sr / j)
    return float(np.median(got)) if len(got) >= 10 else None


def crowd(x: np.ndarray, f0: float) -> float:
    """How much of the music (dB under all of it) lies on the narrator's pitch and its next two harmonics, a tone to each side."""
    y = _mono(x)
    p = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
    f = np.arange(len(p)) * SR / len(y)
    on = np.zeros(len(p), bool)
    for h in (1, 2, 3):
        on |= (f >= h * f0 * 2 ** (-1 / 6)) & (f <= h * f0 * 2 ** (1 / 6))
    return float(10 * np.log10(max(1e-12, p[on].sum()) / max(1e-12, p.sum())))


def keys_of(parts: list[dict], bed: np.ndarray) -> list[tuple[float, dict | None]]:
    """(end of the scene, its key) for the music as it lies in the film."""
    return [(p["t1"], key(bed[int(p["t0"] * SR): int(p["t1"] * SR)])) for p in parts]


def at(keys: list[tuple[float, dict | None]], t: float) -> dict | None:
    return next((k for end, k in keys if t < end), keys[-1][1] if keys else None)


