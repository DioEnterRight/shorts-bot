"""Fingerprint the sounds of catalogue v1, so that new copies of them are recognised: python first.py <packed.json> <folder>

Only the ids, digests and fingerprints are kept, in first.json. v1 itself stays as it was published.
"""
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from tools.sounds.fingerprint import fingerprint  # noqa: E402


def main(packed, folder):
    rows = json.loads(packed.read_text(encoding="utf8"))
    files = [folder / (r["sha256"] + r["extension"]) for r in rows]
    with ProcessPoolExecutor(3) as pool:
        prints = list(pool.map(fingerprint, files, chunksize=20))
    out = [dict(id=r["id"], sha256=r["sha256"], print=p) for r, p in zip(rows, prints, strict=True)]
    lines = ",\n".join(json.dumps(r, separators=(",", ":")) for r in out)
    (Path(__file__).resolve().parent / "first.json").write_text(f"[\n{lines}\n]\n", encoding="utf8", newline="\n")
    print(len(out), sum(p is None for p in prints), "without a fingerprint")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
