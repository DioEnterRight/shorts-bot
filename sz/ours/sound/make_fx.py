"""Effects the free libraries do not give, made here from noise and sines (our own work, CC0): risers, low booms, whooshes, a stamp, clock ticks, room tone, wind.

  python sz/ours/sound/make_fx.py <library folder>      writes sfx/own_*.wav and their rows into LICENCES.json (then run library_index.py)
"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
R = np.random.default_rng(1963)
t = lambda s: np.arange(int(s * SR)) / SR
noise = lambda s: R.normal(0, 1, (int(s * SR), 2))
band = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
low = lambda x, hi: sosfilt(butter(2, hi, "low", fs=SR, output="sos"), x, axis=0)
stereo = lambda x: np.stack([x, x], 1)


def sweep(x: np.ndarray, centre: np.ndarray, width: float = .5) -> np.ndarray:
    """A band that moves: 24 fixed bands, each faded in while the centre is near it."""
    out = np.zeros_like(x)
    for f in np.geomspace(90, 14000, 24):
        out += band(x, f / 1.15, min(f * 1.15, 22000)) * np.exp(-(np.log2(centre / f) / width) ** 2)[:, None]
    return out


def riser(s: float, f0: float, f1: float, tonal: float) -> np.ndarray:
    u = t(s) / s
    x = sweep(noise(s), f0 * (f1 / f0) ** u) * (u ** 2.2)[:, None]
    ph = 2 * np.pi * np.cumsum(f0 * 2 ** (u * 1.5)) / SR
    x = x / np.abs(x).max() + stereo(tonal * np.sin(ph) * u ** 2)
    return x * np.minimum(1, (s - t(s)) / .03)[:, None]


def boom(f: float, s: float, click: float) -> np.ndarray:
    u = t(s)
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * np.exp(-u / .03))) / SR) * np.exp(-u / (s / 4.5))
    return stereo(x) + low(noise(s), 900) * (click * np.exp(-u / .02))[:, None]


def whoosh(s: float, top: float) -> np.ndarray:
    u = t(s) / s
    x = sweep(noise(s), 250 * (top / 250) ** np.sin(np.pi * u), .8) * (np.sin(np.pi * u) ** 3)[:, None]
    pan = np.stack([1 - .7 * u, .3 + .7 * u], 1)
    return x * pan


def stamp(body: float) -> np.ndarray:
    u = t(.35)
    return stereo(np.sin(2 * np.pi * body * u) * np.exp(-u / .03)) + band(noise(.35), 400, 3500) * (.6 * np.exp(-u / .012))[:, None]


def clock(f: float) -> np.ndarray:
    x = np.zeros((int(2.2 * SR), 2))
    for k, a in enumerate((1, .7, .95, .68)):
        u = t(.06)
        i = int((.02 + .5 * k) * SR)
        x[i: i + len(u)] += a * (stereo(np.sin(2 * np.pi * f * (1 if k % 2 == 0 else .84) * u)) + .5 * band(noise(.06), 2000, 9000)) * np.exp(-u / .006)[:, None]
    return x


def bed(s: float, lo: float, hi: float, sway: float, period: float) -> np.ndarray:
    x = band(noise(s), lo, hi)
    slow = low(R.normal(0, 1, (int(s * SR), 1)), 1 / period)[:, 0]
    return x * (1 + sway * slow / np.abs(slow).max())[:, None]


MADE = {
    "riser": [lambda: riser(2.4, 200, 6000, .25), lambda: riser(2.2, 400, 9000, 0), lambda: riser(2.6, 120, 3000, .45), lambda: riser(2.0, 300, 5000, .15)],
    "boom": [lambda: boom(48, 1.6, .5), lambda: boom(42, 2.0, .3), lambda: boom(58, 1.2, .8), lambda: boom(52, 1.4, .2), lambda: boom(38, 1.8, .6)],
    "whoosh": [lambda: whoosh(.7, 3000), lambda: whoosh(.9, 1800), lambda: whoosh(.55, 5000)],
    "stamp": [lambda: stamp(140), lambda: stamp(110), lambda: stamp(170)],
    "clock": [lambda: clock(2600), lambda: clock(1900), lambda: clock(3400)],
    "amb_room": [lambda: bed(24, 60, 420, .25, 3), lambda: bed(24, 90, 900, .15, 5)],
    "amb_wind": [lambda: sweep(noise(24), 420 * 2 ** (1.3 * np.sin(2 * np.pi * t(24) / 8.3)), .9) * (1 + .5 * np.sin(2 * np.pi * t(24) / 5.1))[:, None], lambda: bed(24, 200, 1200, .8, 2)],
}


def main(lib: Path) -> None:
    rows = [r for r in json.loads((lib / "LICENCES.json").read_text(encoding="utf-8")) if not r["file"].startswith("sfx/own_")]
    for tag, makers in MADE.items():
        for k, f in enumerate(makers, 1):
            x = f()
            p = lib / "sfx" / f"own_{tag}_{k}.wav"
            sf.write(str(p), .8 * x / np.abs(x).max(), SR, subtype="PCM_16")
            rows.append({"file": f"sfx/{p.name}", "kind": "sfx", "title": f"{tag} {k}", "author": "Cons & Coins (made by sz/ours/sound/make_fx.py)", "source_page": "own work",
                         "licence": "CC0 1.0 (own work)", "redistribute": True, "tags": [tag], "seconds": len(x) / SR, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()})
    (lib / "LICENCES.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(rows), "rows")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
