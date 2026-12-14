"""Voice-over for a Segment Zero episode with the bot's own edge-tts voice (pipeline/voice.py), as the owner decided
(Gemini first; edge-tts when Gemini is not available). Writes what sz-story's vo step writes:

  python sz/ours/tools/vo_edge.py sz/ws/episodes/<slug> [--rate +10%] [--voice en-US-AndrewNeural]

Input  <ep>/lines.json  {"lines": [{"id": "l1", "text": "..."}], "pauses": {"l10": 0.3}}  (pause = silence before that line)
Output <ep>/audio/vo.wav (48 kHz mono), <ep>/timeline.json (SZ format: dur, lines, words with i/w/t0/t1/line),
       <ep>/kit_timeline.json (the bot's caption timeline: one entry per line with word times, for branding.apply).
Word times are edge-tts WordBoundary marks aligned to the script words (voice.align_words). Other silences: 0.12 s.
"""

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import voice

GAP = 0.12


def roman_of(ln: dict, words: list[str]) -> list[str] | None:
    """Hindi: the line's "roman" (Roman Hinglish, one word for each Devanagari word, as the script writer gives it) -> the caption spelling
    of each word (timeline words keep "w" in Devanagari for the transcript and timeline checks; sz/ours/lib/roman.js draws "roman")."""
    if "roman" not in ln:
        return None
    rom = str(ln["roman"]).split()
    if len(rom) != len(words):
        raise SystemExit(f"{ln['id']}: \"roman\" has {len(rom)} words, the Devanagari text {len(words)}: one Roman word for each word")
    return rom


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode")
    ap.add_argument("--rate", default="+10%")
    ap.add_argument("--voice", default="en-US-AndrewNeural")
    a = ap.parse_args()
    ep = Path(a.episode)
    spec = json.loads((ep / "lines.json").read_text(encoding="utf-8"))
    pauses = spec.get("pauses", {})
    SR = voice.SR
    t = 0.15
    pieces = [np.zeros(int(t * SR), np.float32)]
    words_out, kit = [], []
    for n, ln in enumerate(spec["lines"]):
        if n:
            gap = float(pauses.get(ln["id"], GAP))
            pieces.append(np.zeros(int(gap * SR), np.float32))
            t += gap
            time.sleep(1.2)  # spacing requests avoids Microsoft's throttling
        raw, marks = voice.edge_line(ln["text"], a.voice, a.rate, 6)
        idx = np.where(np.abs(raw) > 0.01)[0]
        if len(idx) == 0:
            sys.exit(f"edge-tts line {ln['id']} came out empty")
        s0 = max(0, idx[0] - int(0.03 * SR))
        s1 = min(len(raw), idx[-1] + int(0.03 * SR))
        samples, lead = raw[s0:s1], s0 / SR
        dur = len(samples) / SR
        words = ln["text"].split()
        spans = voice.align_words(words, [(m0 - lead, m1 - lead, txt) for m0, m1, txt in marks], dur)
        kw = []
        rom = roman_of(ln, words)
        for j, (w, (w0, w1)) in enumerate(zip(words, spans)):
            words_out.append({"i": len(words_out), "w": w, "t0": round(t + w0, 3), "t1": round(t + w1, 3), "line": ln["id"]} | ({"roman": rom[j]} if rom else {}))
            kw.append({"word": w, "start": round(t + w0, 3), "end": round(t + w1, 3)})
        kit.append({"start": round(t, 3), "end": round(t + dur, 3), "words": kw, "outro": bool(ln.get("outro"))})
        pieces.append(samples)
        t += dur
        print(f"{ln['id']}: {dur:.2f} s  {ln['text']}")
    audio = np.concatenate(pieces + [np.zeros(int(0.3 * SR), np.float32)])
    (ep / "audio").mkdir(exist_ok=True)
    tmp = ep / "audio" / "vo_24k.wav"
    sf.write(tmp, audio, SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-ar", "48000", "-ac", "1", str(ep / "audio" / "vo.wav")], check=True)
    tl = {"dur": round(len(audio) / SR, 3), "lines": [{"id": x["id"], "text": x["text"]} for x in spec["lines"]], "words": words_out}
    (ep / "timeline.json").write_text(json.dumps(tl, indent=1), encoding="utf-8")
    (ep / "kit_timeline.json").write_text(json.dumps(kit, indent=1), encoding="utf-8")
    spoken = [w for w in words_out if not any(x["outro"] for x in kit if x["start"] <= w["t0"] <= x["end"])]
    wpm = len(spoken) / max(1e-6, spoken[-1]["t1"] - spoken[0]["t0"]) * 60
    print(f"dur {tl['dur']:.2f} s, {len(words_out)} words, story pace {wpm:.0f} wpm ({a.voice} {a.rate})")


if __name__ == "__main__":
    main()
