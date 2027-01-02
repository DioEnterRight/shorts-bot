"""Write one library sound into the registry of approved sounds (sz/ours/sound/approved), from a listening review that already exists.

  python tools/sounds/approve.py <review.json> --id <library id> --heard <the wav that was listened to> --tag thump --words "sack bag" --db -13
         [--under cloth:-14] [--listener NAME] [--date YYYY-MM-DD]

review.json is a verdict of pipeline.sound_judge with the listener's own checks and notes. The tool never ticks a check. It makes the cut again from the
verified library file, refuses it unless every channel is the recording that was heard, and measures the stored cut itself.
Only CC0 sounds: the cut is committed to a public repository.
"""
import argparse
import json
from pathlib import Path
import sys

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline import sound_approved as approved
from pipeline.sound_judge import judge
from pipeline.sound_library import catalogue, connect, fetch, prepare, sha

SR = 48000


def approve(review, row, source, heard, *, tag, words, db, kind="hit", under=None, listener="", date="", folder=approved.FOLDER):
    folder = Path(folder)
    if row.get("license") != "CC0-1.0":
        raise ValueError(f"{row['id']}: {row.get('license')}, only CC0 can be committed")
    if review.get("ok") is not True:
        raise ValueError(f"{row['id']}: the review did not pass")
    if sha(Path(source).read_bytes()) != row["sha256"]:
        raise ValueError(f"{row['id']}: not the catalogue's file")
    x = prepare(source, review["metrics"]["duration"], SR)
    x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x
    y, rate = sf.read(str(heard), always_2d=True, dtype="float32")
    if rate != SR or y.shape[0] != x.shape[0] or any(np.abs(x[:, c] - y[:, min(c, y.shape[1] - 1)]).max() > 1e-6 for c in range(2)):
        raise ValueError(f"{row['id']}: this cut is not the recording that was heard")
    folder.mkdir(parents=True, exist_ok=True)
    cut = folder / f"{row['id']}.flac"
    sf.write(str(cut), x, SR, subtype="PCM_24")
    verdict = judge(cut, clap=review["clap"], threshold=review["threshold"], review=review["review"])
    if not verdict["ok"]:
        cut.unlink()
        raise ValueError(f"{row['id']}: {verdict['reasons']}")
    entry = dict(id=row["id"], tag=tag, words=words, kind=kind, db=db, cut=cut.name, cut_sha256=sha(cut.read_bytes()),
                 sample_sha256=approved.digest(sf.read(str(cut), dtype="int32", always_2d=True)[0]),
                 source=dict(name=row["source"], url=row["url"], author=row.get("author"), license=row["license"], sha256=row["sha256"]),
                 listener=listener, date=date, verdict=verdict, **({"under": under} if under else {}))
    rows = [r for r in approved.registry(folder) if r["id"] != row["id"]] + [entry]
    text = json.dumps({"about": "Library sounds a listener approved (pipeline/sound_approved.py). Written by tools/sounds/approve.py; never by hand.",
                       "sounds": sorted(rows, key=lambda r: r["id"])}, ensure_ascii=False, indent=1)
    (folder / "approved.json").write_text(text + "\n", encoding="utf-8", newline="\n")
    return entry


def main():
    p = argparse.ArgumentParser()
    p.add_argument("review", type=Path)
    for name in ("--id", "--heard", "--tag", "--words"):
        p.add_argument(name, required=True)
    p.add_argument("--db", type=float, required=True)
    p.add_argument("--under", help="tag:level of the stock layer heard with it")
    p.add_argument("--listener", default="")
    p.add_argument("--date", default="")
    p.add_argument("--catalogue")
    a = p.parse_args()
    review = json.loads(a.review.read_text(encoding="utf-8"))
    review = review if "metrics" in review else review[next(k for k in review if a.id.endswith(k))]
    conn = connect(catalogue(a.catalogue))
    try:
        found = conn.execute("SELECT body FROM items WHERE id=?", (a.id,)).fetchone()
    finally:
        conn.close()
    if not found:
        raise SystemExit(f"{a.id}: not in the catalogue")
    tag, _, db = (a.under or "").partition(":")
    e = approve(review, json.loads(found[0]), fetch(a.id, db=a.catalogue), a.heard, tag=a.tag, words=a.words, db=a.db,
                under=dict(tag=tag, db=float(db)) if a.under else None, listener=a.listener, date=a.date)
    print(e["id"], e["cut"], e["sample_sha256"][:12], "approved for:", e["words"])


if __name__ == "__main__":
    main()
