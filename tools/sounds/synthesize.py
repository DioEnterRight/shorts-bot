"""Local, deterministic Foley auditions. No generation service or account required.

python tools/sounds/synthesize.py "relay click" --out D:/auditions
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import tempfile

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_judge import judge

SR = 48000
DURATIONS = {"relay click": .21, "bag thud": .57, "wooden tap": .32}
ALIASES = {"relay closes": "relay click", "sack lands": "bag thud", "wood tap": "wooden tap",
           "piece on board": "wooden tap"}


def effect(query):
    name = " ".join(query.casefold().split())
    name = ALIASES.get(name, name)
    if name not in DURATIONS:
        raise ValueError("No procedural match. Supported effects include " + ", ".join(DURATIONS))
    return name


def synthesize(query, seed):
    """Generate one 48 kHz mono take with an isolated random stream."""
    kind = effect(query)
    rng = np.random.default_rng(seed)
    x = np.zeros(round(SR * DURATIONS[kind]))
    scale = rng.uniform(.91, 1.10)
    decay = rng.uniform(.84, 1.16)

    def strike(at, strength, modes, band, rustle, duration):
        # A contact transient excites several independently damped material resonances.
        out = x[round(at * SR):]
        t = np.arange(len(out)) / SR
        hit = np.zeros_like(out)
        for freq, amp, tau in modes:
            hz = freq * scale * rng.uniform(.975, 1.025)
            hit += amp * np.sin(2 * np.pi * hz * t) * np.exp(-t / (tau * decay))
        filt = butter(2, band, btype="bandpass", fs=SR, output="sos")
        noise = sosfilt(filt, rng.standard_normal(len(t)))
        hit += rustle * noise * np.exp(-t / (duration * decay))
        out += strength * hit * (-np.expm1(-t / .00024))

    if kind == "relay click":
        # Armature travel, switch closure and a much softer contact bounce.
        modes = [(710, .48, .009), (1680, .4, .005), (3730, .22, .004)]
        strike(.004, .53, modes, (600, 6500), .53, .003)
        close = rng.uniform(.017, .026)
        strike(close, 1, modes, (900, 9400), .92, .004)
        strike(close + rng.uniform(.004, .008), .21, modes, (1300, 6800), .63, .002)
    elif kind == "bag thud":
        # A heavy soft contact followed by a settling rustle and small internal shifts.
        strike(.006, .65, [], (550, 4500), .30, .037)
        strike(.025, 1, [(78, .83, .064), (137, .42, .047), (268, .18, .021)],
               (90, 1300), 1.25, .037)
        for at in (.060, .092, .146, .195):
            strike(at + rng.uniform(-.008, .008), .42 * np.exp(-at * 7),
                   [(112, .55, .031)], (310, 4200), .9, .036)
    else:
        modes = [(325, .42, .030), (755, .62, .023), (1284, .35, .014), (2513, .14, .007)]
        strike(.004, 1, modes, (400, 6700), .96, .006)
        strike(rng.uniform(.024, .043), .12, modes, (940, 5300), .57, .004)

    ramp = np.sin(np.linspace(0, np.pi/2, round(.009 * SR))) ** 2
    x[-len(ramp):] *= ramp[::-1]
    # Leave 6 dB of true-peak headroom, including intersample peaks.
    return (x * (.5 / np.max(np.abs(resample_poly(x, 4, 1))))).astype(np.float32)


def audition(query, out, seed=0):
    kind = effect(query)
    if type(seed) is not int or seed < 0:
        raise ValueError("Seed must be a non-negative integer")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix=kind.replace(" ", "-") + "-", dir=out))
    rows = []
    for i in range(seed, seed + 4):
        wav = folder / f"take-{i}.wav"
        x = synthesize(kind, i)
        sf.write(wav, x, SR, subtype="PCM_24")
        result = judge(wav)
        rows.append(dict(seed=i, file=wav.name, sha256=hashlib.sha256(wav.read_bytes()).hexdigest(),
                         peak_sample=int(np.argmax(np.abs(x))), verdict=result))
    manifest = folder / "audition.json"
    manifest.write_text(json.dumps(dict(query=query, kind=kind, sample_rate=SR, takes=rows),
                                   allow_nan=False, indent=2), encoding="utf8")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()
    try:
        print(audition(args.query, args.out, args.seed))
    except ValueError as error:
        parser.error(str(error))
