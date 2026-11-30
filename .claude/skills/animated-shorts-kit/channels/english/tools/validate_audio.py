#!/usr/bin/env python3
"""Check the EXPORTED mix (spec 8.2): music + sfx 20-25 dB under the dialogue while it is spoken, no clipping.

  python3 tools/validate_audio.py mix.wav [voice_stem.wav]     (stem default: mix.wav.voice.wav, written by mix.py)
Method: the master is a gain + a limiter, so mix ~= k(t) * voice + rest. k is solved by least squares per 50 ms block
on the exported file; rest = mix - k * voice is what the listener hears besides the voice. Its level is measured in 400 ms
windows where the voice speaks, against the voice in the same windows (median of window differences)."""
import sys

import numpy as np
import soundfile as sf

from mix import SR, load_mono, voice_activity


def check(mix_p, stem_p=None):
    m = load_mono(mix_p)
    v = load_mono(stem_p or mix_p + ".voice.wav")
    n = min(len(m), len(v))
    m, v = m[:n], v[:n]
    on = voice_activity(v)
    # the master's limiter rides the gain over time: fit the voice gain per 50 ms block, not once
    b = int(0.05 * SR)
    kv = np.zeros(n)
    for i in range(0, n, b):
        vv = v[i:i + b]
        kv[i:i + b] = np.dot(m[i:i + b], vv) / (np.dot(vv, vv) + 1e-12) if np.dot(vv, vv) > 1e-6 else 0.0
    rest = m - kv * v
    w = int(0.4 * SR)
    diffs = []
    for i in range(0, n - w, w):
        if on[i:i + w].mean() > 0.8:
            vv = np.sqrt(np.mean((kv[i:i + w] * v[i:i + w]) ** 2)) + 1e-9
            rr = np.sqrt(np.mean(rest[i:i + w] ** 2)) + 1e-9
            diffs.append(20 * np.log10(vv / rr))
    under = float(np.median(diffs)) if diffs else float("nan")
    peak = float(np.max(np.abs(m)))
    errs = []
    if not (19.0 <= under <= 26.5):
        errs.append(f"music/sfx sit {under:.1f} dB under the dialogue (want 20-25)")
    if peak >= 0.999:
        errs.append(f"clipping: peak {peak:.3f}")
    return {"music_under_dialogue_db": round(under, 1), "peak": round(peak, 3), "windows": len(diffs), "errors": errs}


if __name__ == "__main__":
    r = check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print(r)
    sys.exit(1 if r["errors"] else 0)
