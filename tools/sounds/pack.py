"""Make deterministic, uncompressed tar volumes. Record actual offsets after writing."""
import hashlib
import json
from pathlib import Path
import sys
import tarfile
from collections import defaultdict


def volumes(rows, dest, limit=195_000_000):
    dest.mkdir(exist_ok=True, parents=True)
    sources = defaultdict(list)
    for r in rows:
        if r["license"] != "CC0-1.0" or r["source"] not in {"kenney", "opengameart", "freesound", "original"}:
            raise ValueError("Only the cleared public inventory can enter a release")
        sources[r["source"]].append(r)
    for source, members in sorted(sources.items()):
        batch, size, number = [], 0, 1
        for r in sorted(members, key=lambda x: x["id"]):
            length = Path(r["path"]).stat().st_size
            if length >= limit:
                raise ValueError("Member exceeds pack budget")
            if batch and size + length + 1024 > limit:
                yield from volume(dest, source, number, batch)
                number += 1
                batch, size = [], 0
            size += length + 1024
            batch.append(r)
        if batch:
            yield from volume(dest, source, number, batch)


def volume(dest, source, number, rows):
    target = dest / f"{source}-{number:04d}.tar"
    with tarfile.open(target, "w", format=tarfile.USTAR_FORMAT) as pack:
        for row in rows:
            path = Path(row["path"])
            name = row["sha256"] + path.suffix.lower()
            info = tarfile.TarInfo(name)
            info.size = path.stat().st_size
            with path.open("rb") as f:
                pack.addfile(info, f)
    with target.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    with tarfile.open(target, "r:") as pack:
        for item, row in zip(pack, rows, strict=True):
            if hashlib.sha256(pack.extractfile(item).read()).hexdigest() != row["sha256"]:
                raise ValueError("Member digest mismatch")
            yield dict(row, pack=target.name, pack_sha=digest, extension=Path(item.name).suffix,
                       offset=item.offset_data, length=item.size, pack_size=target.stat().st_size)


if __name__ == "__main__":
    directory = Path(sys.argv[1])
    rows = json.loads((directory / "metrics/inventory.json").read_text())
    out = list(volumes(rows, directory / "packs"))
    (directory / "packed.json").write_text(json.dumps(out))
    print("Verified", len(out), "members")
