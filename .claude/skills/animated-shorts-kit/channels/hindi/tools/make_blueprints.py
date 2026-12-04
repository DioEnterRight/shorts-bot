#!/usr/bin/env python3
"""Dev tool (run when evidence changes): evidence/R*_*.md beat tables + evidence/*.segments.json -> blueprints/R*.json.
A blueprint is the reference's measured rhythm: beat windows with their story purpose, the hard-cut shot list with
camera motion class, and the overlay kinds seen per beat. Packets give it to the model as the pacing template."""

import json
import re
from pathlib import Path

SK = Path(__file__).resolve().parent.parent
SRC = {"R1": ("R1_nariyal.md", "nariyal"), "R2": ("R2_rakh.md", "rakh"), "R3": ("R3_shuttering.md", "shuttering"), "R5": ("R5_gende.md", "gende")}
SLOTWORDS = [
    ("callback", "callback"),
    ("payoff", "net"),
    ("karma", "karma"),
    ("reaction", "context"),
    ("punchline", "callback"),
    ("hook", "hook"),
    ("context", "context"),
    ("stakes", "stakes"),
    ("hero", "hero"),
    ("offer", "offer"),
    ("mocker", "taunt"),
    ("mockery", "taunt"),
    ("taunt", "taunt"),
    ("silence", "silence"),
    ("struggle", "struggle"),
    ("turn", "turn"),
    ("process", "process"),
    ("market", "market"),
    ("why", "market"),
    ("scale", "scale"),
    ("quantity", "scale"),
    ("price", "price"),
    ("revenue", "revenue"),
    ("maths", "revenue"),
    ("cost", "cost"),
    ("payoff", "net"),
    ("total", "net"),
    ("net", "net"),
    ("mistake", "mistake"),
    ("crisis", "crisis"),
    ("low point", "crisis"),
    ("insight", "insight"),
    ("action", "action"),
    ("karma", "karma"),
    ("callback", "callback"),
    ("punchline", "callback"),
    ("moral", "moral"),
    ("paradox", "stakes"),
    ("dream", "stakes"),
    ("hubris", "stakes"),
    ("hustle", "struggle"),
    ("reaction", "context"),
    ("second sale", "revenue"),
    ("family", "struggle"),
    ("bonus", "market"),
]
KINDS = ["card", "pill", "bubble", "calendar", "ledger", "sticker", "banner", "headline", "disclaimer", "label", "phone"]
for rid, (md, seg) in SRC.items():
    beats = []
    for line in (SK / "evidence" / md).read_text(encoding="utf-8").splitlines():
        m = re.match(r"\|\s*([\d.]+)[–-]([\d.]+)\s*\|(.*)\|\s*([^|]*)\|\s*$", line)
        if not m:
            continue
        purpose = m.group(4).strip().lower()
        slot = next((s for k, s in SLOTWORDS if k in purpose), "context")
        cells = m.group(3).lower()
        beats.append(
            {
                "t0": float(m.group(1)),
                "t1": float(m.group(2)),
                "slot": slot,
                "purpose": m.group(4).strip(),
                "overlays": [k for k in KINDS if k in cells or (k == "headline" and "headline" in cells)],
            }
        )
    s = json.loads((SK / "evidence" / f"{seg}.segments.json").read_text())
    bp = {
        "reference": rid,
        "source": md,
        "_note": "times in seconds of the reference video; shots are measured hard cuts; camera = frame-difference class",
        "beats": beats,
        "shots": [{"t0": x["start"], "t1": x["end"], "camera": x["cam"]} for x in s["shots"]],
    }
    (SK / "blueprints" / f"{rid}.json").write_text(json.dumps(bp, ensure_ascii=False, indent=1), encoding="utf-8")
    print(rid, len(beats), "beats", len(bp["shots"]), "shots", [b["slot"] for b in beats])
