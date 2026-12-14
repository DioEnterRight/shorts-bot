"""Apply a render ticket's test edit to the workspace (prompt 1e2 frame-cache proof): [{file, find, replace}], each
`find` must occur exactly once, else the shard fails (a silent no-op would fake the proof).

  python3 sz/ours/ci/apply_patch.py <workspace dir> '<JSON list>'
"""
import json
import sys
from pathlib import Path


def apply(ws, edits):
    for e in edits or []:
        p = Path(ws) / e["file"]
        s = p.read_text(encoding="utf-8")
        if s.count(e["find"]) != 1:
            raise SystemExit(f"apply_patch: {e['file']}: {e['find']!r} occurs {s.count(e['find'])} times, need 1")
        p.write_text(s.replace(e["find"], e["replace"]), encoding="utf-8")
        print(f"apply_patch: {e['file']}: {e['find']!r} -> {e['replace']!r}")


if __name__ == "__main__":
    apply(sys.argv[1], json.loads(sys.argv[2] or "[]"))
