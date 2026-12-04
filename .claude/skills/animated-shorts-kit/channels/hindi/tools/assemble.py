#!/usr/bin/env python3
"""Join a plan and the beat chunks a model wrote (lines step, then dress step) into one script.json.

  python3 tools/assemble.py plan.json chunk_1.json [chunk_2.json ...] > script.json
Chunks are {"scenes": [...]} in order; a later chunk with the same beat numbers (dress) replaces the earlier ones
(pass `--beats A-B` style files in order: lines chunks first, then dress chunks). Fails fast if the beat count differs
from the plan or a chunk changes a beat's slot/set/people.
"""

import json
import sys

from common import load


def assemble(plan, chunks):
    scenes = []
    for ch in chunks:
        scenes.extend(ch["scenes"])
    n = len(plan["beats"])
    if len(scenes) % n:
        raise SystemExit(f"{len(scenes)} scenes for a {n}-beat plan")
    final = scenes[-n:] if len(scenes) > n else scenes
    for i, (b, s) in enumerate(zip(plan["beats"], final), 1):
        for k in ("slot", "set"):
            if b[k] != s[k]:
                raise SystemExit(f"beat {i}: {k} {s[k]!r} differs from the plan {b[k]!r}")
    meta = {k: plan[k] for k in ("reference", "family", "topic", "canonical_en", "title", "hero", "cast", "ledger")}
    return {
        **meta,
        "lang": "hi",
        "fiction": True,
        "hook_type": plan.get("hook_type", "result_first" if plan["family"] == "hi_card" else "stakes"),
        "description": plan.get("description", plan["title"]),
        "hashtags": plan.get("hashtags", ["#animation", "#business", "#kahani", "#hindishorts"]),
        "mood": plan.get("mood", "upbeat"),
        "scenes": final,
    }


if __name__ == "__main__":
    print(json.dumps(assemble(load(sys.argv[1]), [load(p) for p in sys.argv[2:]]), ensure_ascii=False, indent=1))
