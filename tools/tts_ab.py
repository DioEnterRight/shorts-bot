"""A/B listening test: Gemini Flash TTS vs edge-tts (the current primary) in English, Hindi and Hinglish.

  $env:GEMINI_API_KEY = "<Google AI Studio key>"     # PowerShell; never commit it
  python tools/tts_ab.py                              # -> out/tts_ab/*.wav|*.mp3 + report.md (latency per clip)
  $env:TTS_LINEUP = "Charon,Puck,Orus,Iapetus,Achird"  # instead: one clip per Gemini voice (English + Hindi in one
  python tools/tts_ab.py                              # request each, to save the daily quota) -> out/tts_ab/lineup_*.wav

Listen to each pair and decide. Gemini returns audio only (no word timings): the kit's timeline.ts and the captions
need exact per-word times, so Gemini as the primary engine also needs a forced-alignment step before it can ship.
"""

import asyncio
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "tts_ab"
MODEL = os.environ.get("GEMINI_TTS_MODEL", "gemini-3.1-flash-tts-preview")
API = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"

SAMPLES = [  # (id, edge voice, gemini voice, style hint, text)
    (
        "en",
        "en-US-AndrewNeural",
        "Charon",
        "Narrate calmly like a curious documentary storyteller:",
        "In 1925, a man sold the Eiffel Tower. Twice. And the second buyer never even called the police.",
    ),
    (
        "hi",
        "hi-IN-MadhurNeural",
        "Charon",
        "Read this in natural spoken Hindi, like an Indian storyteller talking to friends:",
        "इस लड़के ने फेंके हुए नारियल के छिलकों से सिर्फ चालीस दिन में एक लाख साठ हज़ार रुपये कमा लिए!",
    ),
    (
        "hinglish",
        "hi-IN-MadhurNeural",
        "Charon",
        "Read this in natural Hinglish, the way young Indians speak:",
        "उसने एक पुरानी मशीन किराये पर ली, सप्लाई सेट की, और तीसरे हफ़्ते प्रॉफिट डबल हो गया।",
    ),
]


async def edge(text, voice, path):
    t = time.time()
    await edge_tts.Communicate(text, voice).save(str(path))
    return time.time() - t


LINEUP_TEXT = "In 1925, a man sold the Eiffel Tower. Twice. इस लड़के ने फेंके हुए नारियल के छिलकों से सिर्फ चालीस दिन में एक लाख साठ हज़ार रुपये कमा लिए!"


def gemini(text, voice, hint, path, key):
    body = {
        "contents": [{"parts": [{"text": f"{hint} {text}"}]}],
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}},
    }
    req = urllib.request.Request(
        API.format(MODEL), data=json.dumps(body).encode(), method="POST", headers={"Content-Type": "application/json", "x-goog-api-key": key}
    )
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            res = json.load(r)
    except urllib.error.HTTPError as e:  # Google's body names the quota metric + limit = the key's real tier
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode(errors='replace')[:600]}") from None
    took = time.time() - t
    pcm = base64.b64decode(res["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    with wave.open(str(path), "wb") as w:  # 24 kHz mono 16-bit PCM
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(24000)
        w.writeframes(pcm)
    return took


def lineup(key, voices):
    rows = ["| voice | file | latency s |", "|---|---|---|"]
    for v in voices:
        f = OUT / f"lineup_{v}.wav"
        try:
            rows.append(f"| {v} | {f.name} | {gemini(LINEUP_TEXT, v, 'Narrate calmly like a documentary storyteller:', f, key):.1f} |")
        except Exception as e:  # noqa: BLE001
            rows.append(f"| {v} | FAILED: {str(e)[:400]} | - |")
        time.sleep(7)  # stay under the per-minute cap
    return rows


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    key = os.environ.get("GEMINI_API_KEY")
    if os.environ.get("TTS_LINEUP"):
        if not key:
            sys.exit("TTS_LINEUP needs GEMINI_API_KEY")
        rows = lineup(key, [v.strip() for v in os.environ["TTS_LINEUP"].split(",") if v.strip()])
        (OUT / "report.md").write_text("\n".join(rows) + "\n", encoding="utf-8")
        print("\n".join(rows))
        return
    rows = ["| sample | engine | file | latency s |", "|---|---|---|---|"]
    for sid, ev, gv, hint, text in SAMPLES:
        f = OUT / f"{sid}_edge.mp3"
        rows.append(f"| {sid} | edge {ev} | {f.name} | {asyncio.run(edge(text, ev, f)):.1f} |")
        if key:
            f = OUT / f"{sid}_gemini.wav"
            try:
                rows.append(f"| {sid} | gemini {MODEL} {gv} | {f.name} | {gemini(text, gv, hint, f, key):.1f} |")
            except Exception as e:  # noqa: BLE001 - report it, keep the other samples
                rows.append(f"| {sid} | gemini {MODEL} | FAILED: {str(e)[:120]} | - |")
    if not key:
        rows.append("\nGEMINI_API_KEY is not set: only the edge-tts samples were made.")
    (OUT / "report.md").write_text("\n".join(rows) + "\n", encoding="utf-8")
    print("\n".join(rows))
    print(f"\nListen in: {OUT}")


if __name__ == "__main__":
    sys.exit(main())
