"""The library sounds a listener approved, and the code that uses them in a film by itself.

sz/ours/sound/approved/approved.json holds one row per sound: which spoken words it was approved for, its level, where it comes from, its licence and
the listener's verdict. The approved cut lies next to it as 24-bit FLAC, so every computer plays the same samples, without a download.
Rows are written by tools/sounds/approve.py from a real listening review only. Code never approves a sound: it chooses among these rows, and a word
without one keeps the stock effect.
"""
from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path

import numpy as np

from .common import ROOT, log

FOLDER = ROOT / "sz" / "ours" / "sound" / "approved"


def registry(folder: Path = FOLDER) -> list[dict]:
    f = Path(folder) / "approved.json"
    return json.loads(f.read_text(encoding="utf-8"))["sounds"] if f.exists() else []


def digest(x: np.ndarray) -> str:
    return hashlib.sha256(np.ascontiguousarray(x).astype("<i4").tobytes()).hexdigest()


def audio(row: dict, sr: int, folder: Path = FOLDER) -> np.ndarray:
    """The approved samples, two channels. Raises when the approval does not hold for exactly this cut."""
    import soundfile as sf

    from .sound_judge import judge

    v = row["verdict"]
    if v.get("ok") is not True or not judge(v["metrics"], review=v["review"], clap=v["clap"], threshold=v["threshold"])["ok"]:
        raise ValueError(f"{row['id']}: not approved")
    raw = (Path(folder) / row["cut"]).read_bytes()
    if hashlib.sha256(raw).hexdigest() != row["cut_sha256"]:
        raise ValueError(f"{row['id']}: the cut changed after its approval")
    x, rate = sf.read(io.BytesIO(raw), dtype="int32", always_2d=True)     # whole numbers: no decoder rounds them its own way
    if rate != sr or x.shape[1] != 2 or v["metrics"]["channels"] != 2 or digest(x) != row["sample_sha256"]:
        raise ValueError(f"{row['id']}: the cut changed after its approval")
    return x.astype(np.float64) / 2 ** 31


def find(key: str, folder: Path = FOLDER) -> dict:
    return next((r for r in registry(folder) if r["id"] == key), None) or _missing(key)


def _missing(key: str):
    raise ValueError(f"{key}: no approval for this sound")


def choose(events: list[dict], tl: dict, last: list[dict], idx: dict, sr: int, *, rest: int, starts, folder: Path = FOLDER) -> list[dict]:
    """The draft cue list with an approved sound on every word that has one. Once in a film, then it rests for `rest` films, like a track.
    Only a cue that a spoken word asked for ('thump: "sacks"') can change: an approval says that the sound fits that thing, not that it fills a gap."""
    out, rows = [], registry(folder)
    gone = {s for f in last[-rest:] for s in f.get("sfx", [])}
    used = {idx["sfx"][e["sfx"]]["sha256"] for e in events}
    for e in events:
        tag, _, said = e["event"].partition(": ")
        word = tl["words"][e["i"]]["w"]
        row = next((r for r in rows if e["kind"] == r["kind"] and tag == r["tag"] and said.startswith('"') and r["id"] not in gone and starts(word, r["words"])), None)
        if row:
            try:
                audio(row, sr, folder)
            except (OSError, ValueError, KeyError) as err:
                log(f"sound: {row['id']} left out ({str(err)[:120]}), the stock effect stands", "WARN")
                row = None
        if not row:
            out.append(e)
            continue
        gone.add(row["id"])
        out.append(dict(e, sfx=row["id"], library_id=row["id"], db=row["db"]))
        under = row.get("under")        # the stock layer the listener heard together with it
        layer = under and next((s for s, v in idx["sfx"].items() if under["tag"] in v["tags"] and v["sha256"] not in used and "url" not in v), None)
        if layer:
            used.add(idx["sfx"][layer]["sha256"])
            out.append(dict(e, sfx=layer, db=under["db"], event=f"{under['tag']} under {row['id']}"))
    return out
