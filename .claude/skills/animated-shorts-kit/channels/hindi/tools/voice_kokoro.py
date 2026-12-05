#!/usr/bin/env python3
"""Offline reference voice for tests and for pipelines without edge-tts: Kokoro (hm_omega) -> voice.wav + words.json.

Each beat's `line` goes through tts_text() (Devanagari only, ₹ -> रुपये), is phonemized with lang 'hi' and spoken.
Word times are estimated from phoneme counts (Kokoro gives none); words.json marks them source='kokoro_estimate'.
The caption words (Roman) are laid 1:1 onto the voice words (translit.align guarantees the same count/order).
edge-tts (hi-IN-MadhurNeural) gives real WordBoundary times and is preferred in production — same words.json format.

  python3 tools/voice_kokoro.py script.json out_dir --model kokoro.onnx --voices voices.bin [--speed 1.0 | --match-ref] [--gap 0.12]
"""

import json
import re
import sys
from pathlib import Path

import numpy as np
from common import load, tokens
from tts_text import tts_text

SR = 24000


def main(argv):
    script, out = load(argv[1]), Path(argv[2])
    args = [a for a in argv[3:] if a not in ("--match-ref", "--_second")]
    opt = dict(zip(args[::2], args[1::2]))
    from kokoro_onnx import Kokoro

    k = Kokoro(opt["--model"], opt["--voices"])
    speed, gap = float(opt.get("--speed", 1.0)), float(opt.get("--gap", 0.12))
    if "--match-ref" in argv:
        # measure Kokoro's pace on the first 5 beats, then set speed so the voice runs at the reference's words/s
        from common import ref

        target = ref(script["reference"])["words_per_second"]
        n = secs = 0
        for s in script["scenes"][:5]:
            y, _ = k.create(k.tokenizer.phonemize(tts_text(s["line"]), "hi"), voice=opt.get("--voice", "hm_omega"), speed=1.0, is_phonemes=True)
            n += len(s["line"].split())
            secs += len(y) / SR + gap
        speed = round(min(1.35, max(0.85, target / (n / secs))), 3)
        print(f"Kokoro pace {n / secs:.2f} w/s at speed 1.0 -> speed {speed} for {target} w/s")
    out.mkdir(parents=True, exist_ok=True)
    audio, beats, t = [], [], 0.0
    for i, s in enumerate(script["scenes"]):
        text = tts_text(s["line"])
        ph = k.tokenizer.phonemize(text, "hi")
        if "(en)" in ph:
            raise SystemExit(f"beat {i + 1}: English phonemes leaked into the Hindi voice: {ph}")
        y, _sr = k.create(ph, voice=opt.get("--voice", "hm_omega"), speed=speed, is_phonemes=True)
        y = np.asarray(y, np.float32)
        idx = np.where(np.abs(y) > 0.01)[0]
        y = y[max(0, idx[0] - int(0.02 * SR)) : idx[-1] + int(0.04 * SR)]
        dur = len(y) / SR
        vw = text.split()
        sizes = [max(1, len(k.tokenizer.phonemize(w, "hi").replace(" ", ""))) for w in vw]
        wts = np.array([1.0 + z * 0.55 + (2.0 if re.search(r"[,;:]$", w) else 2.6 if re.search(r"[.!?।]$", w) else 0) for z, w in zip(sizes, vw)])
        edges = np.concatenate([[0], np.cumsum(wts)]) / wts.sum() * dur
        # tts_text may expand a token (₹1,200 -> "1,200 रुपये"): fold voice words back onto the caption words
        cap = tokens(s["caption"])
        line_toks = s["line"].split()
        spans, j = [], 0
        for lt in line_toks:
            n = len(tts_text(lt).split()) if lt.strip("।,!?.") else 1
            spans.append((edges[j], edges[min(j + n, len(edges) - 1)]))
            j += n
        if len(spans) != len(cap):
            raise SystemExit(f"beat {i + 1}: {len(spans)} voice words vs {len(cap)} caption words")
        words = [{"w": c, "s": round(t + a, 3), "e": round(t + b, 3)} for c, (a, b) in zip(cap, spans)]
        pause = min(0.3, gap + float(s.get("pause_after_s", 0)))
        beats.append({"i": i, "start_s": round(t, 3), "end_s": round(t + dur, 3), "words": words})
        audio += [y, np.zeros(int(pause * SR), np.float32)]
        t += dur + pause
    wav = np.concatenate(audio)
    nw = sum(len(b["words"]) for b in beats)
    if "--match-ref" in argv and "--_second" not in argv:
        from common import ref

        target = ref(script["reference"])["words_per_second"]
        actual = nw / (len(wav) / SR)
        if abs(actual - target) / target > 0.04:
            new = round(min(1.35, max(0.85, speed * target / actual)), 3)
            print(f"pass 1 ran {actual:.2f} w/s; re-speaking at speed {new}")
            return main([a for a in argv if a not in ("--match-ref", "--speed")] + ["--speed", str(new), "--_second"])
    import soundfile as sf

    sf.write(out / "voice.wav", wav, SR)
    words = {"source": "kokoro_estimate", "duration_s": round(len(wav) / SR, 3), "beats": beats}
    (out / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"voice {len(wav) / SR:.1f} s, {nw} words, {nw / (len(wav) / SR):.2f} words/s -> {out}")


if __name__ == "__main__":
    main(sys.argv)
