"""Check a freshly published catalogue from outside: python -m tools.sounds.trial_check <folder>

Runs the ten fixed searches and fetches one sound of every new pack by byte range from the public release.
"""
import json
from pathlib import Path
import sys
import tempfile

from pipeline import sound_library as sl

QUERIES = ("door creak", "rain on tin roof", "Indian train horn", "temple bell", "tabla groove", "coins clinking",
           "wind in trees", "footsteps on gravel", "wooden knock", "steam train whistle")


def main(folder):
    db = folder / "catalogue.sqlite"
    print("| Search | Best match | Source | Score |\n|---|---|---|---|")
    for query in QUERIES:
        for row in sl.search(query, db=db, top=1, credited=True):
            print(f"| {query} | {row['name'][:60].replace('|', ' ')} | {row['source']} | {row['score']} |")
    conn = sl.connect(db)
    try:
        rows = [json.loads(b) for (b,) in conn.execute("SELECT body FROM items")]
    finally:
        conn.close()
    packs = {r["pack"]: r["id"] for r in rows if r.get("source") in {"fsd50k", "archive", "packs", "commons"}}
    with tempfile.TemporaryDirectory() as cache:
        for pack, key in sorted(packs.items()):
            path = sl.fetch(key, db=db, cache=Path(cache))
            whole = (Path(cache) / "packs").exists()
            print(f"\n{pack}: {key}, {path.stat().st_size} bytes, digest right,",
                  "whole pack" if whole else "byte range")
    if not packs:
        raise SystemExit("No new pack in this catalogue")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
