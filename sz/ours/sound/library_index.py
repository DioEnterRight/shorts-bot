"""Builds the sound library of the mixer from a folder of downloads with their licences (a tool for people; the bot only reads the result).

  python sz/ours/sound/library_index.py <folder with LICENCES.json, music/, sfx/>      needs: pip install librosa

Only files whose licence row says CC0 and allows sharing are taken. Music is cut to its last 100 s (its own ending stays) and stored as Opus; effects as Opus
too, quiet ones lifted. Every time the mixer uses is measured here: a track's tempo, downbeats, hits and full sections, an effect's peak.
Writes library/music/, library/sfx/sz/, library/SOUND_INDEX.json (measures) and library/SOUND_LICENCES.md (source, author, licence of every file).
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline.look import MOODS
from pipeline.sz_loud import SR, blocks, load, lufs
from pipeline.sz_sound import INDEX, LIB, hit_offset

LONGEST = 100.0
SIGNATURE = "inventory/coin.wav"        # the channel's own sound on every end card: the end of this title


def store(src: Path, dst: Path, a: float, b: float, gain: float, rate: str) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(src), "-af", f"volume={gain:.2f}dB", "-ar", str(SR), "-c:a", "libopus", "-b:a", rate,
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(dst)], check=True)


def sounding(x: np.ndarray, floor: float = 45) -> tuple[float, float]:
    """(first, last second) that is not silence"""
    p = blocks(x, .05, .02)
    on = np.flatnonzero(p > p.max() * 10 ** (-floor / 10))
    return float(on[0] * .02), float(min(len(x) / SR, on[-1] * .02 + .1))


def music_times(x: np.ndarray) -> dict:
    import librosa

    y, sr, hop = librosa.resample(x.mean(1).astype(np.float32), orig_sr=SR, target_sr=24000), 24000, 256
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    low = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop, fmax=160, n_mels=16)
    tempo, beats = librosa.beat.beat_track(onset_envelope=env, sr=sr, hop_length=hop)
    beats = [int(b) for b in beats]
    phase = max(range(4), key=lambda k: float(np.mean([low[max(0, b - 2): b + 3].max() for b in beats[k::4]] or [0])))
    near = lambda t: t + (hit_offset(x, t, .12) or 0)
    downs = [round(near(b * hop / sr), 3) for b in beats[phase::4]]
    on = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, units="frames", delta=.12)
    ts = np.array(sorted({round(near(f * hop / sr), 3) for f in on} | set(downs)))
    loud = blocks(x, .12, .01)
    at = lambda t: loud[min(len(loud) - 1, max(0, int(t / .01)))]
    rise = np.array([10 * np.log10(max(at(t), 1e-12) / max(at(t - .16), 1e-12)) for t in ts])
    level = np.array([10 * np.log10(max(at(t), 1e-12) / loud.max()) for t in ts])
    score = np.clip(rise, 0, 18) / 18 + np.clip(level + 18, 0, 18) / 18
    clear = lambda t: abs(hit_offset(x, t) or 9) <= .03        # the steepest rise for .3 s on both sides: the checks and the ear land on the same moment
    hits = [{"t": float(t), "power": round(float(s) / 2, 2)} for t, s in zip(ts, score) if s >= .9 and clear(t)]
    sec = blocks(x, 3.0, .5)
    full, run = [], None
    for k, p in enumerate([*(sec > sec.max() * 10 ** -.45), False]):
        if p and run is None:
            run = k
        elif not p and run is not None:
            full.append([round(run * .5, 1), round((k - 1) * .5 + 3.0, 1)])
            run = None
    for h in hits:          # an ending of its own: a hit after which the track dies away
        after = loud[int((h["t"] + 1.2) / .01): int((h["t"] + 4) / .01)]
        if h["t"] > 8 and (not len(after) or after.max() < at(h["t"]) * 10 ** -1.2):
            h["final"] = True
    return {"bpm": round(float(np.atleast_1d(tempo)[0]), 1), "downbeats": [d for d in downs if d >= 0 and clear(d)], "hits": hits, "full": full}


def main(src: Path) -> int:
    rows = json.loads((src / "LICENCES.json").read_text(encoding="utf-8"))
    out, doc, skipped = {"about": "Measured by sz/ours/sound/library_index.py; licences in SOUND_LICENCES.md.", "music": {}, "sfx": {}}, [], []
    seen, count = set(), {}
    for d in (LIB / "music", LIB / "sfx" / "sz"):
        shutil.rmtree(d, ignore_errors=True)
    for r in sorted(rows, key=lambda r: r["file"]):
        f = src / r["file"]
        if not f.exists() or not r.get("redistribute") or "CC0" not in r["licence"]:
            skipped.append((r["file"], "missing" if not f.exists() else r["licence"]))
            continue
        x = load(f)
        if len(x) < .05 * SR or np.abs(x).max() < 1e-4 or r["sha256"] in seen:
            skipped.append((r["file"], "silent, empty or a copy"))
            continue
        seen.add(r["sha256"])
        a, b = sounding(x)
        music = r["kind"] == "music"
        if music:           # a track by its title; the gate refuses one that calls itself a loop
            name = re.sub(r"(^|_)loop(s|able)?(?=_|$)", "", re.sub(r"[^a-z0-9]+", "_", r["title"].lower())).strip("_")[:40].strip("_")
            while name in out["music"]:
                name += "_b"
        else:               # an effect by what it is: door_03
            count[r["tags"][0]] = count.get(r["tags"][0], 0) + 1
            name = f"{r['tags'][0]}_{count[r['tags'][0]]:02d}"
        if music:
            a = max(a, b - LONGEST)
            gain = -16 - lufs(x[int(a * SR): int(b * SR)])
        else:
            amb = any(t.startswith("amb_") for t in r["tags"])
            b = min(b, a + (45 if amb else 12))
            gain = -3 - 20 * np.log10(np.abs(x[int(a * SR): int(b * SR)]).max())
        dst = (LIB / "music" if music else LIB / "sfx" / "sz") / f"{name}.opus"
        store(f, dst, a, b, gain, "64k" if music else "80k")
        y = load(dst)
        row = {"file": dst.relative_to(LIB).as_posix(), "seconds": round(len(y) / SR, 2), "tags": r["tags"], "sha256": hashlib.sha256(dst.read_bytes()).hexdigest()}
        if music:
            moods = [m for m in r.get("moods", []) if m in MOODS]
            t = music_times(y)
            row |= {"moods": moods or ["serious"], "what": r.get("what") or f"{r['title']}: {', '.join(r.get('moods') or r['tags'])}", **t}
            if len(t["downbeats"]) < 4 or not t["hits"]:
                dst.unlink()
                skipped.append((r["file"], f"no clear beat ({len(t['downbeats'])} downbeats, {len(t['hits'])} hits)"))
                continue
        else:
            row["peak"] = round(int(np.argmax(np.abs(y).max(1))) / SR, 4)
            # Preserve existing file names but reserve table-piece recordings
            # for board games. Money cues must not exhaust these before play.
            if r["title"].endswith(("/chip-lay-1.ogg", "/chips-collide-1.ogg")):
                row["tags"] = ["piece"]
        out["music" if music else "sfx"][name] = row
        if r["title"].endswith(SIGNATURE):
            out["signature"] = name
        doc.append(f"| {row['file']} | {r['title']} | {r['author']} | {r['licence'].split(' (')[0]} | {r['source_page']} | {r['sha256'][:16]} | {row['sha256'][:16]} |")
        print(name, row["seconds"], row.get("bpm", row.get("peak")), len(row.get("hits", [])), flush=True)
    INDEX.write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8", newline="\n")
    (LIB / "SOUND_LICENCES.md").write_text(
        "# Licences of the sound library (music/, sfx/sz/)\n\nEvery file is CC0 1.0 (public domain dedication): free to use, change and share, also commercially, no credit needed. The licence was read on "
        "the source page on 2026-12-16. Files are cut and stored as Opus by `sz/ours/sound/library_index.py`; hashes are the first 16 characters of sha256 (download, stored file).\n\n"
        "| file | title | author | licence | source | download | stored |\n|---|---|---|---|---|---|---|\n" + "\n".join(doc) + "\n", encoding="utf-8", newline="\n")
    print(len(out["music"]), "tracks,", len(out["sfx"]), "effects; skipped:", *skipped, sep="\n ")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(Path(sys.argv[1])))
