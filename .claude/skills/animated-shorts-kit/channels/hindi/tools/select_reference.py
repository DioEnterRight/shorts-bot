#!/usr/bin/env python3
"""Pick the closest individual reference (R1, R2, R3, R5) for an idea — never an average of them.

  python3 tools/select_reference.py pick.json        (an ideas.json pitch, or any JSON/text describing the idea)
  python3 tools/select_reference.py pick.json --ref R2   (explicit choice wins; it is only checked to exist)
Scores = keyword hits from profiles.json selection.keywords on the idea text; a pitch's own 'reference' field counts
+2. Ties go to R1 (the most general card-style reference). Prints the id and the reason.
"""

import json
import sys
from pathlib import Path

from common import PROFILES


def select(text, claimed=None):
    t = text.lower()
    scores = {rid: sum(1 for k in kws if k in t) for rid, kws in PROFILES["selection"]["keywords"].items()}
    if claimed in scores:
        scores[claimed] += 2
    best = max(scores, key=lambda r: (scores[r], r == "R1"))
    return best, scores


if __name__ == "__main__":
    raw = Path(sys.argv[1]).read_text(encoding="utf-8")
    if "--ref" in sys.argv:
        rid = sys.argv[sys.argv.index("--ref") + 1]
        if rid not in PROFILES["references"]:
            raise SystemExit(f"unknown reference {rid}")
        print(rid, "(explicit)")
        sys.exit(0)
    try:
        doc = json.loads(raw)
        if "pitches" in doc:
            doc = doc["pitches"][doc.get("pick", 0)]
        claimed = doc.get("reference")
        raw = json.dumps(doc, ensure_ascii=False)
    except json.JSONDecodeError:
        claimed = None
    rid, sc = select(raw, claimed)
    print(rid, sc)
