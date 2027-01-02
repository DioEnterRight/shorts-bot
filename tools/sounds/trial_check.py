"""Check a freshly published catalogue from outside: python -m tools.sounds.trial_check <folder>

Runs the fixed searches and fetches one sound of every new pack by byte range from the public release.
"""
import json
from pathlib import Path
import sys
import tempfile

from pipeline import sound_library as sl
from tools.sounds.licences import LEGACY

QUERIES = ("door creak", "rain on tin roof", "Indian train horn", "temple bell", "tabla groove", "coins clinking",
           "wind in trees", "footsteps on gravel", "wooden knock", "steam train whistle")
MUSIC = (("calm indian sitar", {}), ("tanpura drone", {}), ("sad piano", {"mood": "sad"}), ("tense", {"mood": "tense"}),
         ("upbeat", {"vocals": "no", "bpm": (100, 140)}))


def main(folder):
    db = folder / "catalogue.sqlite"
    print("| Search | Best match | Source | Score |\n|---|---|---|---|")
    for query in QUERIES:
        for row in sl.search(query, db=db, top=1, credited=True):
            print(f"| {query} | {row['name'][:60].replace('|', ' ')} | {row['source']} | {row['score']} |")
    print("\n| Music search | Filter | Best match | Mood | bpm | Key | Vocals | Claims | Credit line |")
    print("|" + "---|" * 9)
    for query, only in MUSIC:
        for row in sl.search(query, db=db, top=1, kind="music", credited=True, **only):
            shown = [query, only, row["name"][:60], row.get("mood"), row.get("bpm"), row.get("key"), row.get("vocals"),
                     row.get("content_id"), row.get("credit")]
            print("| " + " | ".join("" if v in (None, "", {}) else str(v).replace("|", " ") for v in shown) + " |")
    conn = sl.connect(db)
    try:
        rows = [json.loads(b) for (b,) in conn.execute("SELECT body FROM items")]
    finally:
        conn.close()
    packs = {r["pack"]: r["id"] for r in rows if r.get("pack") and r["source"] not in LEGACY}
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
