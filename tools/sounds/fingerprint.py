"""Find the same recording in another file format or at another level. Works from about 50 ms up.

Chromaprint needs roughly three seconds of audio, and most effects are shorter. This keeps a small picture of
the sounding part: 24 equal time slots by 24 bands, in steps of a quarter decibel under the loudest cell.
"""
import base64

import numpy as np

from .licences import Refused

RATE, SLOTS, BANDS = 16000, 24, 24
FLOOR = 45.
# Mean difference in decibels up to which two clips count as one recording. Set with calibrate_fingerprint.py.
SAME = .8


def _picture(samples):
    size = 512
    hop = max(1, min(160, (len(samples) - 1) // (SLOTS * 4)))
    padded = np.pad(samples, size // 2)
    starts = np.arange(0, len(padded) - size + 1, hop)
    edges = np.geomspace(100, 6500, BANDS + 1) * size / RATE
    bins = np.arange(size // 2 + 1)
    centres = np.sqrt(edges[1:] * edges[:-1])
    width = np.maximum(np.diff(edges), 1.5)
    weights = np.maximum(0, 1 - abs(bins[None] - centres[:, None]) / width[:, None])
    window = np.hanning(size)
    slot = np.minimum(np.arange(len(starts)) * SLOTS // len(starts), SLOTS - 1)
    energy = np.zeros((SLOTS, BANDS))
    for i in range(0, len(starts), 2000):
        frames = padded[starts[i:i+2000, None] + np.arange(size)] * window
        np.add.at(energy, slot[i:i+2000], abs(np.fft.rfft(frames, axis=1)) ** 2 @ weights.T)
    energy /= np.maximum(np.bincount(slot, minlength=SLOTS), 1)[:, None]
    level = 10 * np.log10(energy + 1e-20)
    return np.clip(level - level.max() + FLOOR, 0, FLOOR)


def fingerprint(path):
    """Return {"seconds": sounding length, "map": base64}. None for a file with no sound in it."""
    from pipeline.sound_judge import _open
    from scipy.signal import resample_poly
    parts = []
    with _open(path) as f:
        rate = f.samplerate
        for block in f.blocks(blocksize=rate * 30, dtype="float32", always_2d=True):
            parts.append(block.mean(axis=1))
    x = np.concatenate(parts) if parts else np.zeros(0)
    if not np.isfinite(x).all():  # a damaged MP3 can decode to NaN
        raise Refused("damaged: it does not decode to sound")
    if rate != RATE and len(x):
        divisor = np.gcd(RATE, rate)
        x = resample_poly(x, RATE // divisor, rate // divisor)
    peak = abs(x).max(initial=0)
    if peak < 1e-5:
        return None
    loud = np.flatnonzero(abs(x) > peak * .05)
    x = x[loud[0]:loud[-1] + 1]
    if len(x) < SLOTS * 4:
        return None
    cells = np.round(_picture(x / peak) * 4).astype(np.uint8)
    return {"seconds": round(len(x) / RATE, 4), "map": base64.b64encode(cells.tobytes()).decode()}


def _cells(item):
    return np.frombuffer(base64.b64decode(item["map"]), np.uint8).astype(np.int16)


def _distance(a, b):
    """Mean difference in dB over the cells where at least one of the two sounds."""
    heard = np.maximum(a, b) > 0
    return (abs(a - b) * heard).sum(-1) / np.maximum(heard.sum(-1), 1) / 4


def distance(a, b):
    return float(_distance(_cells(a), _cells(b)))


def same_length(a, b):
    return abs(a["seconds"] - b["seconds"]) <= max(.06, .01 * max(a["seconds"], b["seconds"]))


class Index:
    """Everything already in the library. A lookup compares only clips of the same length."""

    def __init__(self):
        self.lengths, self.keys, self.cells = [], [], []

    def add(self, key, item):
        if item:
            self.lengths.append(item["seconds"])
            self.keys.append(key)
            self.cells.append(_cells(item))

    def find(self, item):
        """Return (key, distance) of the closest match under the cutoff, or None."""
        if not item:
            return None
        near = [i for i, s in enumerate(self.lengths) if same_length({"seconds": s}, item)]
        if not near:
            return None
        apart = _distance(np.stack([self.cells[i] for i in near]), _cells(item))
        best = int(np.argmin(apart))
        return (self.keys[near[best]], float(apart[best])) if apart[best] <= SAME else None
