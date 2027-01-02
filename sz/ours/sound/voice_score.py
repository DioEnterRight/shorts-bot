"""How close is each voice of the bench to the reference narrator? Numbers only: the reference is measured, it is never an input of a voice model.

  python sz/ours/sound/voice_score.py <bench>/en <reference.wav>        English: distance to the reference, words heard
  python sz/ours/sound/voice_score.py <bench>/hi                        Hindi: no reference; pitch movement, pace, words heard
Needs librosa, resemblyzer, faster-whisper (on the PC, not in the bot). Prints a table and writes score.json next to the sounds.
"""

import difflib
import json
import sys
from pathlib import Path

import librosa
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import sz_voice as V
from pipeline.sz_sound import clean


def measure(x: np.ndarray) -> dict:
    """x: 16 kHz mono. Pitch in Hz, its spread and its movement inside a phrase in semitones, brightness, level range."""
    f0, ok, _ = librosa.pyin(x, fmin=60, fmax=350, sr=16000, frame_length=1024, hop_length=160)
    p = f0[ok & ~np.isnan(f0)]
    st = 12 * np.log2(p / np.median(p))
    rms = librosa.feature.rms(y=x, frame_length=800, hop_length=160)[0]
    talk = rms > rms.max() * .05
    cent = librosa.feature.spectral_centroid(y=x, sr=16000, n_fft=1024, hop_length=160)[0]
    return {"pitch": float(np.median(p)), "spread": float(np.std(st)), "bright": float(np.median(cent[: len(talk)][talk])), "range": float(np.percentile(20 * np.log10(rms[talk]), 95) - np.percentile(20 * np.log10(rms[talk]), 20))}


def main() -> None:
    folder, ref = Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else None
    lang = folder.name
    bench = json.loads((folder / "bench.json").read_text(encoding="utf-8"))
    said = [clean(w) for t in bench["text"] for w in t.split()]
    from resemblyzer import VoiceEncoder

    enc = VoiceEncoder("cpu", verbose=False)
    load = lambda f: librosa.load(str(f), sr=16000)[0]
    R = None
    if ref:
        r = load(ref)
        R = measure(r) | {"emb": enc.embed_utterance(r)}
        print("reference", {k: round(v, 1) for k, v in R.items() if k != "emb"})
    rows = []
    for b in bench["rows"]:
        if "error" in b:
            rows.append(b)
            continue
        f = folder / f"{b['engine']}_{b['voice']}.wav"
        x = load(f)
        m = measure(x)
        heard = [clean(w[2]) for w in V.hear(V.to_sr(x, 16000), lang)]
        m["words"] = round(difflib.SequenceMatcher(a=said, b=heard, autojunk=False).ratio(), 3)
        if R:
            m["same_voice"] = round(float(np.dot(R["emb"], enc.embed_utterance(x))), 3)
            m["far"] = round(abs(12 * np.log2(m["pitch"] / R["pitch"])) / 3 + abs(m["spread"] - R["spread"]) / 1.5 + abs(np.log2(m["bright"] / R["bright"])) / .5 + abs(m["range"] - R["range"]) / 4 + (1 - m["same_voice"]) / .15, 2)
        rows.append(b | {k: round(v, 3) if isinstance(v, float) else v for k, v in m.items()})
    rows.sort(key=lambda r: (r.get("far", 0), -r.get("spread", 0)))
    for r in rows:
        print(r)
    (folder / "score.json").write_text(json.dumps({"reference": {k: v for k, v in (R or {}).items() if k != "emb"}, "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
