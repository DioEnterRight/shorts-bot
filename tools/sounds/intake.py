"""One intake for every source: licence, download, check, convert, measure, compare, listen, pack, publish.

    python -m tools.sounds.intake --unit fsd50k-dev-1 --work <scratch> --model <clap folder> --out <folder>
    python -m tools.sounds.intake --unit ... --release            (on a runner, uploads to the sounds repo)

A pack is finished when its receipt is stored. A run that stops loses at most the pack it was filling: the
next run reads the receipts and goes on with the clips that are in none of them. Refused clips are written to
the receipts too, with the reason, so nobody downloads them twice.
"""
import argparse
import hashlib
import importlib
import json
from pathlib import Path
import shutil
import time
import traceback

import numpy as np

from . import fingerprint, licences, quality
from .convert import stored
from .licences import Refused
from .pack import volume
from .store import Folder, Releases

LIMIT = 195_000_000
BATCH = 16
SOURCES = {"fsd50k": "source_fsd50k", "archive": "source_archive", "packs": "source_packs", "commons": "source_commons",
           "music": "source_music"}
# A release holds at most 1,000 files, so the largest music source has one of its own.
RELEASES = (*SOURCES, "music-fma")


def release_of(unit):
    return "music-fma" if unit.startswith("music-fma-") else unit.split("-")[0]


def sha(data):
    return hashlib.sha256(data).hexdigest()


class Library:
    """What is stored or refused already, from the first catalogue and every receipt."""

    def __init__(self, first=()):
        self.done, self.refused, self.hashes, self.sounds = set(), {}, {}, fingerprint.Index()
        self.finished = set()
        for row in first:
            self.add(row)

    def add(self, row):
        self.done.add(row["id"])
        for key in ("sha256", "source_sha256"):
            if row.get(key):
                self.hashes.setdefault(row[key], row["id"])
        self.sounds.add(row["id"], row.get("print"))

    def receipt(self, data):
        for row in data["rows"]:
            self.add(row)
        self.refused.update(data["refused"])
        if data.get("finished"):
            self.finished.add(data["unit"])

    def twin(self, digest, mark=None):
        if digest in self.hashes:
            raise Refused(f"same file as {self.hashes[digest]}")
        found = self.sounds.find(mark)
        if found:
            raise Refused(f"same recording as {found[0]} (distance {found[1]:.3f})")

    def load(self, store, releases):
        for release in releases:
            for name in store.names(release):
                if name.endswith(".receipt.json"):
                    self.receipt(json.loads(store.get(release, name).read_text(encoding="utf8")))
        return self


class Ear:
    """CLAP vectors and the names of the sounds heard, from the pinned model."""

    def __init__(self, model, labels):
        from .embed import Encoder
        self.encoder, self.labels = Encoder(model), labels
        words = ["the sound of " + s.lower() for s in labels]
        self.bank = np.concatenate([self.encoder.text(words[i:i + 32]) for i in range(0, len(words), 32)])

    def vectors(self, paths):
        out = np.concatenate([self.encoder.audio(paths[i:i + 4]) for i in range(0, len(paths), 4)])
        if not np.isfinite(out).all() or (np.linalg.norm(out, axis=1) < .99).any():
            raise ValueError("Bad vector")
        return out.astype("float16")

    def heard(self, vector):
        score = self.bank @ vector.astype("float32")
        return [[self.labels[i], round(float(score[i]), 4)] for i in np.argsort(-score)[:3]]


class Packer:
    """Collect accepted clips on disk, then write tar, vectors and receipt in one go."""

    def __init__(self, unit, release, work, store, ear):
        self.unit, self.release, self.store, self.ear = unit, release, store, ear
        self.clips, self.out = Path(work) / "clips", Path(work) / "out"
        for folder in (self.clips, self.out):
            shutil.rmtree(folder, ignore_errors=True)
            folder.mkdir(parents=True)
        self.rows, self.waiting, self.vectors, self.size, self.refused = [], [], [], 0, {}
        self.packs, self.listening = 0, 0.

    def fits(self, length):
        return self.size + length + 1536 <= LIMIT

    def add(self, row, body):
        path = self.clips / (row["sha256"] + row["extension"])
        path.write_bytes(body)
        self.waiting.append(dict(row, path=str(path)))
        self.size += len(body) + 1536
        if len(self.waiting) >= BATCH:
            self.listen()

    def listen(self):
        if self.waiting:
            began = time.perf_counter()
            vectors = self.ear.vectors([r["path"] for r in self.waiting])
            for row, vector in zip(self.waiting, vectors, strict=True):
                row["heard"] = self.ear.heard(vector)
            self.rows += self.waiting
            self.vectors.append(vectors)
            self.waiting = []
            self.listening += time.perf_counter() - began

    def flush(self, finished=False):
        self.listen()
        if not (self.rows or self.refused or finished):
            return None
        taken = [int(n.split("-")[-1].split(".")[0]) for n in self.store.names(self.release)
                 if n.startswith(self.unit + "-") and n.split("-")[-1].split(".")[0].isdigit()]
        number = max(taken, default=0) + 1
        stem = f"{self.unit}-{number:04d}"
        receipt = dict(version=1, unit=self.unit, release=self.release, finished=finished, refused=self.refused, rows=[])
        files = []
        if self.rows:
            order = sorted(range(len(self.rows)), key=lambda i: self.rows[i]["id"])
            rows = [self.rows[i] for i in order]
            packed = list(volume(self.out, self.unit, number, rows))
            np.save(self.out / (stem + ".npy"), np.concatenate(self.vectors)[order], allow_pickle=False)
            receipt["rows"] = [{k: v for k, v in r.items() if k != "path"} for r in packed]
            receipt["pack"] = dict(name=stem + ".tar", sha256=packed[0]["pack_sha"], size=packed[0]["pack_size"],
                                   count=len(packed), vectors=sha((self.out / (stem + ".npy")).read_bytes()))
            files = [self.out / (stem + ".tar"), self.out / (stem + ".npy")]
        note = self.out / (stem + ".receipt.json")
        note.write_text(json.dumps(receipt, ensure_ascii=False, allow_nan=False), encoding="utf8", newline="\n")
        self.store.put(self.release, [*files, note])
        for f in [*files, note, *(Path(r["path"]) for r in self.rows)]:
            f.unlink()
        self.rows, self.vectors, self.size, self.refused = [], [], 0, {}
        self.packs += 1
        return stem


def accept(row, body, extension, library, work):
    """Every check that needs no model. Returns the finished row and the bytes to store."""
    licences.clear(row)
    original = sha(body)
    library.twin(original)
    data, extension, note = stored(body, extension)
    digest = sha(data)
    library.twin(digest)
    if len(data) + 4096 > LIMIT:
        raise Refused("larger than a pack")
    probe = Path(work) / ("probe" + extension)
    probe.write_bytes(data)
    try:
        metrics = quality.measured(probe)
        mark = fingerprint.fingerprint(probe)
    finally:
        probe.unlink()
    library.twin(digest, mark)
    row = dict(row, sha256=digest, source_sha256=original, extension=extension, stored=note, print=mark,
               credit=licences.credit(row), **metrics)
    return row, data


def run(source, unit, library, packer, work, deadline=float("inf"), most=10 ** 9, clock=time.monotonic):
    """Work through one unit until it is done, the clip count is reached or the time is up."""
    counts, checking = dict(stored=0, refused=0), 0.
    began = clock()
    done = library.done | set(library.refused)
    complete = True
    items = source.candidates(unit, done)
    try:
        for item in items:
            if len(item) == 2:
                key, why = item
                packer.refused[key] = library.refused[key] = why
                counts["refused"] += 1
                continue
            row, body, extension = item
            start = time.perf_counter()
            try:
                row, data = accept(row, body, extension, library, work)
            except Refused as exc:
                packer.refused[row["id"]] = library.refused[row["id"]] = str(exc)
                counts["refused"] += 1
            else:
                checking += time.perf_counter() - start
                if not packer.fits(len(data)):
                    print("Stored", packer.flush(), counts, flush=True)
                packer.add(row, data)
                library.add(row)
                counts["stored"] += 1
            if counts["stored"] + counts["refused"] >= most or clock() > deadline:
                complete = False
                break
    finally:
        items.close()
    # A hand-picked sample, or an item that did not answer, leaves the unit open.
    complete = complete and not getattr(source, "missing", None) and not getattr(source, "only", None)
    print("Stored", packer.flush(finished=complete), flush=True)
    counts.update(complete=complete, seconds=round(clock() - began, 1), checking=round(checking, 1),
                  listening=round(packer.listening, 1))
    return counts


def source_for(unit, work, **options):
    name = unit.split("-")[0]
    return importlib.import_module("tools.sounds." + SOURCES[name]).Source(work, **options)


def first_rows(path):
    """The rows of catalogue v1, with fingerprints, so that old sounds win over new copies."""
    return json.loads(Path(path).read_text(encoding="utf8"))


def labels(path):
    return json.loads(Path(path).read_text(encoding="utf8"))


HERE = Path(__file__).resolve().parent


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--unit", action="append", required=True)
    p.add_argument("--work", type=Path, required=True)
    p.add_argument("--model", type=Path, required=True)
    where = p.add_mutually_exclusive_group(required=True)
    where.add_argument("--out", type=Path)
    where.add_argument("--release", action="store_true")
    p.add_argument("--trial", default="", help="with --release: use separate releases, such as trial-12")
    p.add_argument("--minutes", type=float, default=300)
    p.add_argument("--most", type=int, default=10 ** 9, help="stop after this many clips per unit")
    p.add_argument("--only", type=Path, help="JSON list of source ids, for a small sample by range requests")
    p.add_argument("--summary", type=Path)
    a = p.parse_args()
    start = time.monotonic()
    deadline = start + a.minutes * 60
    a.work.mkdir(parents=True, exist_ok=True)
    store = Folder(a.out) if a.out else Releases(a.work / "receipts", trial=a.trial)
    library = Library(first_rows(HERE / "first.json")).load(store, RELEASES)
    ear = Ear(a.model, labels(HERE / "labels.json"))
    print(f"Ready after {time.monotonic() - start:.0f} s: {len(library.done)} stored, {len(library.refused)} refused",
          flush=True)
    results, failed = {}, False
    for unit in a.unit:
        if unit in library.finished:
            continue
        if time.monotonic() > deadline - 300:
            break
        name = unit.split("-")[0]
        options = {}
        if a.only:
            options = dict(whole=False, only=set(json.loads(a.only.read_text())))
        packer = Packer(unit, release_of(unit), a.work / "pack", store, ear)
        try:
            source = source_for(unit, a.work / name, **options)
            results[unit] = run(source, unit, library, packer, a.work, deadline, a.most)
        except Exception as exc:  # One bad source must not stop the others. The job still ends as failed.
            traceback.print_exc()
            results[unit], failed = dict(error=repr(exc)[:300]), True
            library = Library(first_rows(HERE / "first.json")).load(store, RELEASES)
        print(unit, json.dumps(results[unit]), flush=True)
    if a.summary:
        a.summary.write_text(json.dumps(results, indent=1))
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
