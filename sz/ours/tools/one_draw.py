"""One rough, one mid, one final (owner, 26 December 2026: "every fix to be fixed in these only rough, mid, final no rough2 and all").

Each stage is drawn once and read once by a judge, who names every fault in one go. The faults of the rough are repaired in the mid, those of the mid in the final; the next judge is asked
about each by name (gone, still, unsure). If the final shows a real fault, only its seconds are drawn again. What draws no film may repeat: the machine rules, stills of a moment.
The bar is where it was: a film posts only with a passed final, and never while a fault that somebody named has not been called gone.

This file only reads the records in qc/<slug>/ (pipeline/director.py writes them, sz_rules.py opens the gates by them): director_rough.json, director_mid.json,
director_final_read.json (the readings of a final before its repair, oldest first), director_final.json. A record has "fixes" (what was named) and "gone" (earlier faults called gone).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ONCE = ("rough", "mid")                                                  # after its one reading the film goes on, whatever was named
READERS = ("claude", "free-strict")                                      # "machine" and "none": nobody has read the pictures
NO_FAULT = ("doubt", "judge:none", "judge:unclear", "judge:no-evidence")   # a question left open names no fault


def load(p: Path, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def read(rec: dict | None) -> bool:
    return (rec or {}).get("judge") in READERS


def key(f: dict) -> str:
    return f"{str(f.get('where', '')).strip()} | {str(f.get('what', '')).removeprefix('still there: ').strip()}"


def named(rec: dict | None) -> list[dict]:
    """The faults a judge named in this record."""
    return [f for f in (rec or {}).get("fixes") or [] if f.get("kind") not in NO_FAULT and not str(f.get("kind", "")).endswith(":unanswered")] if read(rec) else []


def records(qc: Path, before: str | None = None) -> list[dict]:
    qc = Path(qc)
    out = [load(qc / "director_rough.json")] if before != "rough" else []
    if before not in ("rough", "mid"):
        out.append(load(qc / "director_mid.json"))
        out += load(qc / "director_final_read.json", []) or []
        if before != "final":
            out.append(load(qc / "director_final.json"))
    return [r for r in out if read(r)]


def open_faults(qc: Path, before: str | None = None) -> list[dict]:
    """Every fault somebody named and nobody has called gone since. before: as that step finds them."""
    out: dict[str, dict] = {}
    for r in records(qc, before):
        for k in r.get("gone") or []:
            out.pop(k, None)
        for f in named(r):
            out[key(f)] = f
    return list(out.values())


def times(f: dict, spans: dict[str, tuple[float, float]], dur: float) -> list[float]:
    """The seconds at which a fault is to be seen: the times its place names, else its line, else the middle of four lines."""
    t = f"{f.get('file') or ''} {f.get('where') or ''}"
    out = [float(x) for x in re.findall(r"(?:\b|_)t(\d+\.\d+)", t)]
    for a, b in re.findall(r"(\d+(?:\.\d+)?)(?:\s*(?:-|\u2013|to|and)\s*(\d+(?:\.\d+)?))?\s*(?:s|seconds)\b", t):
        out += [float(a), (float(a) + float(b)) / 2, float(b)] if b else [float(a)]
    if not out:
        out = [sum(spans[i]) / 2 for i in re.findall(r"\bl\d+\b", t) if i in spans]
    if not out:
        mids = [sum(s) / 2 for s in spans.values()]
        out = mids[:: max(1, len(mids) // 4)][:4]
    return sorted({round(min(max(0.0, x), max(0.0, dur - .05)), 2) for x in out})
