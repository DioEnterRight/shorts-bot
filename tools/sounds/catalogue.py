"""Build catalogue v2 from the published v1 and every pack receipt, plus progress.json for the sounds repo.

    python -m tools.sounds.catalogue --first <v1 folder> --out <folder> --version catalogue-v2.1 (--from <folder> | --release)

The rows of v1 are copied as they are, with their vector numbers. New rows follow in a fixed order, so the same
receipts always give the same catalogue. A copy that two jobs stored at the same time is listed once.
"""
import argparse
import json
from pathlib import Path
import sqlite3

import numpy as np

from pipeline.sound_library import index, sha

from . import licences
from .intake import HERE, RELEASES, Library
from .licences import Refused
from .store import BASE, Folder, Releases

# What a search or a film needs. Fingerprints, raw digests and full evidence stay in the receipts.
KEEP = ("id", "name", "kind", "source", "url", "author", "description", "tags", "sha256", "extension", "pack",
        "pack_sha", "pack_size", "offset", "length", "license", "license_url", "credit", "duration", "sample_rate",
        "channels", "lufs", "peak_db", "clipped", "silence_ratio", "internal_silence", "noise_floor", "active_db",
        "noisy", "edge_db", "seam_db", "quality", "heard", "mood", "bpm", "key",
        "vocals", "content_id", "content_id_risk")


def published(folder):
    """Rows and vectors of v1, checked against the digests in its lock."""
    lock = json.loads((folder / "catalogue.lock.json").read_text(encoding="utf8"))
    for name in ("catalogue.sqlite", "embeddings.npy"):
        if sha((folder / name).read_bytes()) != lock[name]["sha256"]:
            raise ValueError("Catalogue v1 changed: " + name)
    db = sqlite3.connect((folder / "catalogue.sqlite").resolve().as_uri() + "?mode=ro", uri=True)
    try:
        rows = [json.loads(body) for (body,) in db.execute("SELECT body FROM items ORDER BY rowid")]
    finally:
        db.close()
    vectors = np.load(folder / "embeddings.npy", allow_pickle=False)
    if len(rows) != lock["count"] or len(vectors) != lock["vectors"]:
        raise ValueError("Catalogue v1 is incomplete")
    return rows, vectors


def receipts(store, releases=RELEASES):
    for release in sorted(releases):
        for name in store.names(release):
            if name.endswith(".receipt.json"):
                data = json.loads(store.get(release, name).read_text(encoding="utf8"))
                if data["release"] != release or not name.startswith(data["unit"] + "-"):
                    raise ValueError("Receipt in the wrong place: " + name)
                yield name.removesuffix(".receipt.json"), data


def build(first, store, out, version):
    base = f"{BASE}/{store.prefix}"
    rows, vectors = published(first)
    library = Library(json.loads((HERE / "first.json").read_text(encoding="utf8")))
    ids, parts, total = {r["id"] for r in rows}, [vectors.astype("float16")], len(vectors)
    progress, state, copies, refused = {}, {}, {}, {}
    for stem, data in receipts(store):
        unit = state.setdefault(data["unit"], dict(finished=False, stored=0, refused=0, packs=0))
        unit["finished"] |= bool(data["finished"])
        unit["refused"] += len(data["refused"])
        for why in data["refused"].values():
            label = why.split(":")[0].split(" as ")[0]
            refused[label] = refused.get(label, 0) + 1
        if not data["rows"]:
            continue
        pack = data["pack"]
        raw = store.get(data["release"], stem + ".npy").read_bytes()
        if sha(raw) != pack["vectors"] or pack["name"] != stem + ".tar" or pack["count"] != len(data["rows"]):
            raise ValueError("Receipt and files disagree: " + stem)
        heard = np.load(store.get(data["release"], stem + ".npy"), allow_pickle=False)
        if heard.shape != (len(data["rows"]), vectors.shape[1]):
            raise ValueError("Vectors missing: " + stem)
        progress[pack["name"]] = dict(sha256=pack["sha256"], size=pack["size"], count=pack["count"],
                                      source=data["release"], release=data["release"])
        unit["packs"] += 1
        unit["stored"] += len(data["rows"])
        chosen = []
        for i, row in enumerate(data["rows"]):
            licences.clear(row)
            if licences.needs_credit(row["license"]) and not row.get("credit"):
                raise Refused("credit line missing: " + row["id"])
            if row["id"] in ids:
                raise ValueError("Sound id used twice: " + row["id"])
            if (row["pack"], row["pack_sha"], row["pack_size"]) != (pack["name"], pack["sha256"], pack["size"]):
                raise ValueError("Row of another pack: " + row["id"])
            ids.add(row["id"])
            try:
                library.twin(row["sha256"], row.get("print"))
            except Refused as exc:
                copies[row["id"]] = str(exc)
                continue
            library.add(row)
            # What the model heard is shown but not searched: it called a train horn a rickshaw horn at .50.
            rows.append(dict({k: row[k] for k in KEEP if k in row}, vector=total + len(chosen),
                             pack_url=f"{base}{data['release']}/{pack['name']}"))
            chosen.append(i)
        parts.append(heard[chosen].astype("float16"))
        total += len(chosen)
    out.mkdir(parents=True, exist_ok=True)
    index(out / "catalogue.sqlite", rows)
    np.save(out / "embeddings.npy", np.concatenate(parts), allow_pickle=False)
    lock = dict(version=version, count=len(rows), vectors=total)
    for name in ("catalogue.sqlite", "embeddings.npy"):
        lock[name] = dict(url=f"{base}{version}/{name}", sha256=sha((out / name).read_bytes()))
    (out / "catalogue.lock.json").write_text(json.dumps(lock, indent=2) + "\n", encoding="utf8", newline="\n")
    report = dict(count=len(rows), new=total - len(vectors), copies=copies, refused=refused, units=state)
    return progress, report


def merge(old, progress, report):
    """progress.json keeps its first entries. Packs and units from the receipts are written over older ones."""
    fresh = {**old, **progress}
    fresh.pop("units", None)
    return {**dict(sorted(fresh.items())), "units": dict(sorted(report["units"].items()))}


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--first", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--version", required=True)
    p.add_argument("--progress", type=Path, help="progress.json to update")
    where = p.add_mutually_exclusive_group(required=True)
    where.add_argument("--from", dest="folder", type=Path)
    where.add_argument("--release", type=Path, metavar="CACHE")
    p.add_argument("--trial", default="", help="read and write the releases of this trial, such as trial-12")
    p.add_argument("--publish", action="store_true", help="upload the catalogue as a release of its own")
    a = p.parse_args()
    store = Folder(a.folder) if a.folder else Releases(a.release, trial=a.trial)
    progress, report = build(a.first, store, a.out, a.version)
    if a.progress:
        old = json.loads(a.progress.read_text(encoding="utf8"))
        if a.publish and old.get("units") == report["units"]:
            print("Nothing new since the last catalogue")
            return
        a.progress.write_text(json.dumps(merge(old, progress, report), indent=2) + "\n", encoding="utf8", newline="\n")
    (a.out / "report.json").write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding="utf8")
    if a.publish:
        store.put(a.version, [a.out / n for n in ("catalogue.sqlite", "embeddings.npy", "catalogue.lock.json")])
    print(json.dumps({k: v if k != "copies" else len(v) for k, v in report.items()}, indent=1))


if __name__ == "__main__":
    main()
