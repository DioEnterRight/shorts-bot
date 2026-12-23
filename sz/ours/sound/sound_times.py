"""Seconds of voice and mix work for 45 s of film, on the computer that runs it. Public parts only: the script of sz/ours/sound/films, stock voices, the committed library.

  python sz/ours/sound/sound_times.py <out.json> [--lang en] [--engines kokoro,edge] [--label "GitHub ubuntu-latest"]
  needs: ffmpeg, requirements.txt, sz/ours/requirements-sz.txt, python -m pipeline.fetch_models (Kokoro); Whisper comes from Hugging Face at the first use

Every stage runs once, one after the other. "seconds" is what the clock said for this film, "per_45s" the same for 45 s of film (made longer or shorter in proportion).
"processor_seconds_of_everything" shows how busy the computer was with other work: far below the sum of "seconds" on a busy one (the waits for a server and ffmpeg count there too).
An engine that cannot run here (no key, no model, no network) is written down with its reason; it never stops the others. The engine is always named, so the private narrator is never asked for.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import sys
import tempfile
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import sound, sz_sound, sz_voice

FILM = 45.0


def cpu() -> str:
    f = Path("/proc/cpuinfo")
    names = [x.split(":", 1)[1].strip() for x in f.read_text().splitlines() if x.startswith("model name")] if f.exists() else []
    return names[0] if names else platform.processor()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("out", type=Path)
    ap.add_argument("--lang", default="en")
    ap.add_argument("--engines", default="kokoro,edge")
    ap.add_argument("--label", default="this computer")
    a = ap.parse_args()
    rows, skipped, film = [], {}, None

    cpu0 = time.process_time()

    def clock(stage: str, seconds: float, length: float) -> None:
        rows.append({"stage": stage, "seconds": round(seconds, 1), "film_s": round(length, 1), "per_45s": round(seconds * FILM / length, 1)})
        print(rows[-1], flush=True)

    t = time.perf_counter()         # its own number: a first run downloads Whisper, a later one only loads it
    try:
        sz_voice.hear(np.zeros(sz_voice.SR, np.float32), a.lang)
    except Exception as e:  # noqa: BLE001
        skipped["Whisper"] = f"{type(e).__name__}: {str(e)[:200]}"
    ready = round(time.perf_counter() - t, 1)
    print("Whisper ready after", ready, "s", flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name in a.engines.split(","):
            ep = Path(tmp) / name
            ep.mkdir()
            shutil.copyfile(Path(__file__).parent / "films" / a.lang / "lines.json", ep / "lines.json")
            t = time.perf_counter()
            try:
                rep = sz_voice.make(ep, name)
            except Exception as e:  # noqa: BLE001 - one engine that cannot run here is a result, not the end
                skipped[f"voice: {name}"] = f"{type(e).__name__}: {str(e)[:200]}"
                print("skipped", name, skipped[f"voice: {name}"], flush=True)
                continue
            total, length = time.perf_counter() - t, sz_sound.film_end(sz_sound.read(ep / "timeline.json"))
            clock(f"voice: {name} speaks", rep["speak_seconds"], length)
            clock(f"voice: {name}, pace, levels and word times", total - rep["speak_seconds"], length)
            film = film or (ep, length)
        if film:
            ep, length = film
            idx = sz_sound.index(sz_sound.INDEX)      # the committed library: no download inside a measured stage
            t = time.perf_counter()
            sz_sound.plan(ep, idx=idx, last=[])
            clock("Segment Zero: sound plan", time.perf_counter() - t, length)
            real, spent = sz_sound.report, []

            def timed(*x):
                t0 = time.perf_counter()
                r = real(*x)
                spent.append(time.perf_counter() - t0)
                return r

            sz_sound.report = timed
            t = time.perf_counter()
            try:
                sz_sound.mix(ep, "final", idx=idx)
            finally:
                sz_sound.report = real
            clock("Segment Zero: mix", time.perf_counter() - t - spent[0], length)
            clock("Segment Zero: checks without hearing", spent[0], length)
            t = time.perf_counter()
            try:
                sz_sound.words_heard(ep)
                clock("Segment Zero: words heard (Whisper, twice every line)", time.perf_counter() - t, length)
            except Exception as e:  # noqa: BLE001
                skipped["words heard"] = f"{type(e).__name__}: {str(e)[:200]}"
            ev = [(e["t"], "tick") for e in sz_sound.read(ep / "audio" / "events.json") if e["kind"] == "hit"]
            t = time.perf_counter()
            sound.master(sound.mix(ep / "audio" / "vo.wav", ev, "tense"))
            clock("daily film: mix and master", time.perf_counter() - t, length)
    d = {"label": a.label, "cpu": cpu(), "cores": os.cpu_count(), "system": f"{platform.system()} {platform.release()}", "python": platform.python_version(), "processor_seconds_of_everything": round(time.process_time() - cpu0, 1), "whisper_ready_s": ready, "rows": rows, "skipped": skipped}
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(d, ensure_ascii=False, indent=1))
    return 0 if rows else 1


if __name__ == "__main__":
    raise SystemExit(main())
