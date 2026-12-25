"""Music for Segment Zero films from the big free library (pipeline/sound_library.py), beside the kit's own tracks.

Off unless SHORTS_SOUND_DB names a catalogue or config.yaml has sz_music_library: true. For a film's scenes it picks about six instrumental tracks
(content-ID risk low or unknown, not heard in the last films), fetches them, measures each once with the functions that measured the kit's own
(sz/ours/sound/library_index.py) and keeps the measures under the sounds cache by the recording's sha256. The plan records the rows it took in
audio/music_library.json, so the mix never searches again. Anything that fails leaves the film with the kit's tracks and a log line.

Credits: a track that needs a credit line puts it into audio/sound_plan.json and audio/credits.txt, and finish_episode.py ends the post's
description and caption with it (publish.py sends those). A script with "credit": false takes CC0 and public domain tracks only.
"""

from __future__ import annotations

import hashlib
import json
import os
import random
import re
import sys
from pathlib import Path

import numpy as np

from . import look, sound_library
from .common import ROOT, log
from .sz_loud import load, lufs, texture

RECORD = "music_library.json"
FOLDER = "music-measured"
WANTED, TRIES = 6, 14           # candidates a film gets; recordings it may fetch to find them
PER_ARTIST = 2
QUALITY = .6
FREE = ("CC0-1.0", "PDM-1.0")
CREDIT = ("CC-BY-3.0", "CC-BY-4.0")
WORDS = {   # a mood -> the words by which the catalogue's titles and tags say it (most tracks carry no mood of their own)
    "calm": "calm ambient chill peaceful relaxing", "serious": "serious classical baroque documentary", "tense": "tense tension suspense dark thriller horror",
    "sly": "sly jazz lounge noir sneaky mysterious mystery", "shock": "shock horror dramatic", "sad": "sad melancholy sorrow elegy lament",
    "grand": "grand epic orchestral march cinematic", "hopeful": "hopeful uplifting inspiring optimistic", "curious": "curious quirky minimalism",
    "intimate": "intimate acoustic piano fingerstyle soft", "busy": "busy funk dance upbeat", "playful": "playful chiptune quirky funk", "funny": "funny comedy silly circus"}


def moods_of(row: dict) -> list[str]:
    """The catalogue's own mood; else the moods its title and tags name."""
    own = [m for m in row.get("mood") or [] if m in look.MOODS]
    if own:
        return own[:3]
    said = set(re.findall(r"[a-z]+", " ".join([row["name"], *row.get("tags", [])]).lower()))
    hits = {m: len(said.intersection(WORDS[m].split())) for m in look.MOODS}
    return sorted((m for m in hits if hits[m]), key=lambda m: (-hits[m], look.MOODS.index(m)))[:3]


def allowed(row: dict, credit: bool) -> bool:
    lic = row.get("license")
    return lic in FREE or credit and lic in CREDIT and bool(row.get("credit"))


def candidates(scenes: list[dict], seed: str, heard: set[str], seconds: float, credit: bool, lang: str, db=None) -> list[dict]:
    """Catalogue rows in the order to try them: each scene's main mood in turn, a catalogue mood before a guessed one, then by the search's score."""
    queues, rnd = [], random.Random(seed)
    for moods in [s["moods"] for s in scenes]:
        main = moods[0]
        found = sound_library.search(" ".join(WORDS[m] for m in moods[:3]) + (" indian sitar tabla" if lang == "hi" else ""), db=db, kind="music", vocals="no",
                                     content_id={"low", "unknown"}, credited=credit, min_len=max(60.0, seconds + 10), max_len=900, lang=lang, top=2000)
        fits = [r for r in found if allowed(r, credit) and f"lib_{r['id']}" not in heard and r.get("quality", 0) >= QUALITY and not r.get("noisy") and set(moods[:3]) & set(moods_of(r))]
        fits.sort(key=lambda r: (main not in moods_of(r), not r.get("mood"), -round(r["score"], 1), rnd.random()))
        queues.append(fits)
    out, seen, artists = [], set(), {}
    while any(queues) and len(out) < 4 * TRIES:
        for q in queues:
            while q:
                r = q.pop(0)
                if r["id"] not in seen and artists.get(r.get("author"), 0) < PER_ARTIST:
                    seen.add(r["id"])
                    artists[r.get("author")] = artists.get(r.get("author"), 0) + 1
                    out.append(r)
                    break
    return out


def _measures():
    path = str(ROOT / "sz" / "ours" / "sound")
    if path not in sys.path:
        sys.path.append(path)
    import library_index

    return library_index


def _replace(path: Path, data: bytes) -> None:
    tmp = path.with_name(f"{path.name}.{os.getpid()}.tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def measure(source: Path, sha: str) -> dict:
    """One recording as the kit stores its own: the last 100 s at one loudness as Opus, and its times; made once for each sha256."""
    folder = sound_library.CACHE / FOLDER
    opus, note = folder / f"{sha}.opus", folder / f"{sha}.json"
    if note.is_file() and opus.is_file():
        row = json.loads(note.read_text(encoding="utf-8"))
        if sound_library.matches(opus, row["sha256"]):
            return row
    li = _measures()
    x = load(source)
    a, b = li.sounding(x)
    a = max(a, b - li.LONGEST)
    tmp = folder / f"{sha}.{os.getpid()}.tmp.opus"
    li.store(source, tmp, a, b, -16 - lufs(x[int(a * 48000): int(b * 48000)]), "64k")
    os.replace(tmp, opus)
    y = load(opus)
    sound = {k: round(float(v), 2) if isinstance(v, (float, np.floating)) else v for k, v in texture(y).items()}
    row = {"file": f"{FOLDER}/{opus.name}", "seconds": round(len(y) / 48000, 2), "sha256": hashlib.sha256(opus.read_bytes()).hexdigest(), "source_sha": sha,
           "sound": sound, **li.music_times(y)}
    _replace(note, json.dumps(row).encode())
    return row


def library_row(item: dict, db=None) -> dict:
    """A catalogue row -> a row of the mixer's index."""
    source = sound_library.fetch(item["id"], db=db)
    by = f" by {item['author']}" if item.get("author") else ""
    return measure(source, item["sha256"]) | {"library": item["id"], "moods": moods_of(item), "tags": item.get("tags", []), "license": item["license"],
                                              "credit": item.get("credit"), "what": f"{item['name']}{by}: {', '.join(item.get('tags', [])[:6])}"}


def path_of(row: dict) -> Path:
    """The measured file of a library row; made again if this computer no longer has it."""
    p = sound_library.CACHE / row["file"]
    if sound_library.matches(p, row["sha256"]):
        return p
    try:
        source = sound_library.fetch(row["library"], db=os.getenv("SHORTS_SOUND_DB"))
        measure(source, row["source_sha"])
    except Exception as e:  # noqa: BLE001 - the mixer handles OSError
        raise OSError(f"{row['library']}: cannot be fetched again ({type(e).__name__}: {str(e)[:100]})") from e
    if not sound_library.matches(p, row["sha256"]):
        raise OSError(f"{row['library']}: measured again, the file differs from the plan's")
    return p


def widen(idx: dict, script: dict, scenes: list[dict], seed: str, last: list[dict], seconds: float) -> dict:
    """The index plus about six library tracks for this film; the index itself when the library cannot help."""
    db = os.getenv("SHORTS_SOUND_DB") or None
    heard = {t for f in last for t in f.get("tracks") or [f["music"]]}
    rows, tried, down = {}, 0, 0
    try:
        for item in candidates(scenes, seed, heard, seconds, script.get("credit") is not False, str(script.get("lang", "en")), db):
            if len(rows) >= WANTED or tried >= TRIES or down >= 2:
                break
            tried += 1
            try:
                row = library_row(item, db)
                down = 0
            except Exception as e:  # noqa: BLE001 - one track less, never a film less
                down += isinstance(e, OSError)
                log(f"sound: library track {item['id']} left out ({type(e).__name__}: {str(e)[:120]})", "WARN")
                continue
            if len(row["downbeats"]) < 4 or not row["hits"]:
                log(f"sound: library track {item['id']} left out (no clear beat)")
                continue
            rows[f"lib_{item['id']}"] = row
    except Exception as e:  # noqa: BLE001 - no catalogue, no network: the kit's tracks
        log(f"sound: the music library is not used ({type(e).__name__}: {str(e)[:160]})", "WARN")
    if not rows:
        log("sound: no library track: the kit's own tracks only", "WARN")
    return dict(idx, music=idx["music"] | rows)


def forget(ep: Path) -> None:
    """A new plan drops what an earlier one took from the library."""
    record = Path(ep) / "audio" / RECORD
    if record.exists():
        record.unlink()
        (record.parent / "credits.txt").unlink(missing_ok=True)


def record(ep: Path, idx: dict, tracks: list[str]) -> list[str]:
    """audio/music_library.json: the library rows the plan takes; audio/credits.txt: the lines the film owes. -> those lines"""
    rows = {t: idx["music"][t] for t in tracks if "library" in idx["music"][t]}
    if not rows:
        return []
    audio = Path(ep) / "audio"
    (audio / RECORD).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    lines = list(dict.fromkeys(r["credit"] for r in rows.values() if r.get("credit")))
    if lines:
        (audio / "credits.txt").write_text("".join(f"{x}\n" for x in lines), encoding="utf-8")
    return lines


def credited(ep: Path, meta: dict) -> dict:
    """The post's meta (sz/ours/tools/finish_episode.py) with the film's music credit lines at the end of its description."""
    f = Path(ep) / "audio" / "credits.txt"
    lines = f.read_text(encoding="utf-8").strip() if f.is_file() else ""
    return dict(meta, description=f"{meta['description']}\n\nMusic: {lines}") if lines else meta


def recorded(ep: Path, idx: dict) -> dict:
    """The index with the rows this film's plan recorded."""
    f = Path(ep) / "audio" / RECORD
    return dict(idx, music=idx["music"] | json.loads(f.read_text(encoding="utf-8"))) if f.is_file() else idx
