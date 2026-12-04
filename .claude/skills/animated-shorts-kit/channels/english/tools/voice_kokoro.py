#!/usr/bin/env python3
"""Offline reference voice: Kokoro am_michael -> voice.wav + words.json (source 'kokoro_estimate'; word times from
phoneme counts). edge-tts en-US-AndrewNeural gives real WordBoundary times and is preferred in production.
--match-ref re-speaks at the speed that hits the reference's words/s (two passes).

  python3 tools/voice_kokoro.py script.json out_dir --model kokoro.onnx --voices voices.bin [--speed 1.0 | --match-ref]
  ... --outro-from out/timeline.json   -> only out/outro.wav (the end-card line, same voice)
"""

import json
import re
import sys
from pathlib import Path

import numpy as np

from common import PROFILES, load, tokens

SR = 24000


def speak(k, script, speed, voice, gap=0.08):
    audio, beats, t = [], [], 0.0
    for i, s in enumerate(script["scenes"]):
        y, _ = k.create(s["line"], voice=voice, speed=speed, lang="en-us")
        y = np.asarray(y, np.float32)
        idx = np.where(np.abs(y) > 0.01)[0]
        y = y[max(0, idx[0] - int(0.02 * SR)) : idx[-1] + int(0.04 * SR)]
        dur = len(y) / SR
        ws = tokens(s["line"])
        sizes = [max(1, len(k.tokenizer.phonemize(w, "en-us").replace(" ", ""))) for w in ws]
        raw = s["line"].split()
        wts = np.array([1.0 + z * 0.6 + (1.8 if re.search(r"[,;:]$", r) else 2.4 if re.search(r"[.!?\"]$", r) else 0) for z, r in zip(sizes, raw)])
        e = np.concatenate([[0], np.cumsum(wts)]) / wts.sum() * dur
        beats.append(
            {
                "i": i,
                "start_s": round(t, 3),
                "end_s": round(t + dur, 3),
                "words": [{"w": w, "s": round(t + e[j], 3), "e": round(t + e[j + 1], 3)} for j, w in enumerate(ws)],
            }
        )
        audio += [y, np.zeros(int(gap * SR), np.float32)]
        t += dur + gap
    return np.concatenate(audio), beats


def main(a):
    script, out = load(a[1]), Path(a[2])
    opt = dict(zip([x for x in a[3:] if x != "--match-ref"][::2], [x for x in a[3:] if x != "--match-ref"][1::2]))
    from kokoro_onnx import Kokoro

    k = Kokoro(opt["--model"], opt["--voices"])
    voice = opt.get("--voice", PROFILES["tts"]["kokoro_voice"])
    speed = float(opt.get("--speed", 1.0))
    if "--outro-from" in opt:  # only the end-card line (timeline.outro.spoken) -> out/outro.wav
        import soundfile as sf

        y, _ = k.create(load(opt["--outro-from"])["outro"]["spoken"], voice=voice, speed=speed, lang="en-us")
        y = np.asarray(y, np.float32)
        idx = np.where(np.abs(y) > 0.01)[0]
        y = y[max(0, idx[0] - int(0.02 * SR)) : idx[-1] + int(0.05 * SR)]
        out.mkdir(parents=True, exist_ok=True)
        sf.write(out / "outro.wav", y, SR)
        print(f"outro line {len(y) / SR:.1f} s -> {out / 'outro.wav'}")
        return
    wav, beats = speak(k, script, speed, voice)
    nw = sum(len(b["words"]) for b in beats)
    if "--match-ref" in a:
        target = PROFILES["references"][script["reference"]]["words_per_second"]
        actual = nw / (len(wav) / SR)
        speed = round(min(1.4, max(0.8, speed * target / actual)), 3)
        print(f"pass 1 {actual:.2f} w/s -> speed {speed} for {target} w/s")
        wav, beats = speak(k, script, speed, voice)
    out.mkdir(parents=True, exist_ok=True)
    import soundfile as sf

    sf.write(out / "voice.wav", wav, SR)
    (out / "words.json").write_text(
        json.dumps({"source": "kokoro_estimate", "duration_s": round(len(wav) / SR, 3), "beats": beats}, indent=1), encoding="utf-8"
    )
    print(f"voice {len(wav) / SR:.1f} s, {nw / (len(wav) / SR):.2f} words/s -> {out}")


if __name__ == "__main__":
    main(sys.argv)
