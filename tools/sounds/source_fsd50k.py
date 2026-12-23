"""FSD50K, CC0 clips only, straight from the official split zip on Zenodo.

A unit is one 3.2 GB part, which fits on a runner. The whole part is checked against Zenodo's MD5, then each
clip against its CRC-32 in the zip directory. A clip that crosses into the next part gets its missing bytes
by range request. With whole=False every read is a range request, which suits a small sample.
"""
import csv
import html
import json
from pathlib import Path
import re
import struct
from zipfile import ZipFile
import zlib

from . import net
from .kinds import kind_of
from .licences import CC0, Refused, spdx

BASE = "https://zenodo.org/records/4060432/files/"
PAGE = "https://zenodo.org/records/4060432"
GIB3 = 3221225472
PARTS = {
    "dev": [("FSD50K.dev_audio.z01", GIB3, "faa7cf4cc076fc34a44a479a5ed862a3"),
            ("FSD50K.dev_audio.z02", GIB3, "8f9b66153e68571164fb1315d00bc7bc"),
            ("FSD50K.dev_audio.z03", GIB3, "1196ef47d267a993d30fa98af54b7159"),
            ("FSD50K.dev_audio.z04", GIB3, "d088ac4e11ba53daf9f7574c11cccac9"),
            ("FSD50K.dev_audio.z05", GIB3, "81356521aa159accd3c35de22da28c7f"),
            ("FSD50K.dev_audio.zip", 2306663327, "c480d119b8f7a7e32fdb58f3ea4d6c5a")],
    "eval": [("FSD50K.eval_audio.z01", GIB3, "3090670eaeecc013ca1ff84fe4442aeb"),
             ("FSD50K.eval_audio.zip", 3037675767, "6fa47636c3a3ad5c7dfeba99f2637982")],
}
# Where the zip directory sits in the last part, and its SHA-256 when it was read on 23 December 2026.
DIRECTORY = {"dev": (2302700512, 3962717, "a52c8e77acf8c01e5108a3872461a65f2a583b2ddc3e0bb6554e51dc7ae12c5f"), "eval": (3036675385, 1000284, "6cb5e5d62d9a0930e0624a61977b441d7e88b80caa608b9a3cbf2ccab4e9db75")}
SMALL = {"FSD50K.metadata.zip": "b9ea0c829a411c1d42adb9da539ed237",
         "FSD50K.ground_truth.zip": "ca27382c195e37d2269c4c866dd73485"}


def units():
    return [f"fsd50k-{split}-{i + 1}" for split, parts in PARTS.items() for i in range(len(parts))]


def url(name):
    return BASE + name + "?download=1"


def directory(raw):
    """Read the zip's own list of members: name -> method, crc, compressed size, size, part, offset."""
    out, i = {}, 0
    while i < len(raw):
        v = struct.unpack("<4s6H3I5H2I", raw[i:i + 46])
        if v[0] != b"PK\1\2" or v[3] & 1:
            raise ValueError("Unexpected zip directory entry")
        name = raw[i + 46:i + 46 + v[10]].decode()
        out[name] = dict(method=v[4], crc=v[7], packed=v[8], size=v[9], part=v[13], offset=v[16])
        i += 46 + v[10] + v[11] + v[12]
    return out


class Archive:
    """One split zip seen as one long file, read from a local part where there is one."""

    def __init__(self, parts, work, local=None):
        self.parts, self.work, self.local = parts, Path(work), local
        self.ranged = 0

    def read(self, part, offset, length):
        out = b""
        while len(out) < length:
            name, size, _ = self.parts[part]
            if offset >= size:
                part, offset = part + 1, offset - size
                continue
            count = min(length - len(out), size - offset)
            if part == self.local:
                with (self.work / name).open("rb") as f:
                    f.seek(offset)
                    data = f.read(count)
            else:
                data = net.read(url(name), offset, offset + count)
                self.ranged += count
            if len(data) != count:
                raise ValueError("Short read")
            out, offset = out + data, offset + count
        return out

    def member(self, entry):
        # Header and data come in one read. The local extra field may differ from the directory's, hence the slack.
        slack = 30 + 300
        raw = self.read(entry["part"], entry["offset"], slack + entry["packed"])
        if raw[:4] != b"PK\3\4":
            raise ValueError("Bad local header")
        start = 30 + sum(struct.unpack("<2H", raw[26:30]))
        body = raw[start:start + entry["packed"]]
        if entry["method"] == 8:
            body = zlib.decompressobj(-15).decompress(body, entry["size"] + 1)
        elif entry["method"]:
            raise ValueError("Unknown zip method")
        if len(body) != entry["size"] or zlib.crc32(body) != entry["crc"]:
            raise ValueError("CRC mismatch")
        return body


def plain(text, limit=400):
    text = html.unescape(re.sub(r"<[^>]*>", " ", text or ""))
    text = " ".join(re.sub(r"https?://\S+", " ", text).split())
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0]


def describe(clip, info, labels, split, seconds):
    """Turn one entry of the official per-clip JSON into a row. The licence is read here, clip by clip."""
    code = spdx(info["license"])
    if code != CC0:
        raise Refused(f"not CC0: {code}")
    title = re.sub(r"\.(wav|aiff?|flac|ogg|mp3)$", "", info["title"].strip(), flags=re.I)
    return dict(id=f"fsd50k_{clip}", source="fsd50k", name=title or f"Freesound {clip}",
                description=plain(info["description"]), author=info["uploader"], labels=labels,
                tags=list(dict.fromkeys([s.lower() for s in labels] + [t.lower() for t in info["tags"][:20]])),
                kind=kind_of(labels, info["tags"], seconds), url=f"https://freesound.org/s/{clip}/", license=code,
                license_url=info["license"],
                evidence={"where": f"{PAGE} FSD50K.metadata/{split}_clips_info_FSD50K.json clip {clip}",
                          "says": info["license"]})


class Source:
    name = "fsd50k"

    def __init__(self, work, whole=True, only=None):
        self.work, self.whole, self.only = Path(work), whole, only
        self.work.mkdir(parents=True, exist_ok=True)
        self.split = {}

    def load(self, split):
        if split in self.split:
            return self.split[split]
        for name, md5 in SMALL.items():
            net.save(url(name), self.work / name, md5=md5)
        with ZipFile(self.work / "FSD50K.metadata.zip") as z:
            info = json.loads(z.read(f"FSD50K.metadata/{split}_clips_info_FSD50K.json"))
        with ZipFile(self.work / "FSD50K.ground_truth.zip") as z:
            table = csv.DictReader(z.read(f"FSD50K.ground_truth/{split}.csv").decode().splitlines())
            labels = {r["fname"]: [s.replace("_", " ") for s in r["labels"].split(",")] for r in table}
        offset, size, sha256 = DIRECTORY[split]
        path = self.work / f"{split}.directory"
        if not path.exists() or net.digest(path, "sha256") != sha256:
            path.write_bytes(net.read(url(PARTS[split][-1][0]), offset, offset + size))
            if net.digest(path, "sha256") != sha256:
                raise ValueError("The zip directory changed")
        self.split[split] = info, labels, directory(path.read_bytes())
        return self.split[split]

    def candidates(self, unit, done=()):
        """Yield (row, bytes, extension) for each clip of the part that is not done yet, or (id, reason)."""
        _, split, number = unit.split("-")
        part = int(number) - 1
        info, labels, entries = self.load(split)
        todo = []
        for clip, item in info.items():
            entry = entries[f"FSD50K.{split}_audio/{clip}.wav"]
            if entry["part"] != part or f"fsd50k_{clip}" in done or (self.only and clip not in self.only):
                continue
            try:
                todo.append((entry, describe(clip, item, labels[clip], split, entry["size"] / 88200)))
            except Refused:
                # Most of the set is CC BY or NC. The licence count goes in the report, not one line per clip.
                continue
        if not todo:
            return
        archive = Archive(PARTS[split], self.work, part if self.whole else None)
        name, size, md5 = PARTS[split][part]
        if self.whole:
            net.save(url(name), self.work / name, size=size, md5=md5)
        try:
            for entry, row in sorted(todo, key=lambda t: t[0]["offset"]):
                try:
                    body = archive.member(entry)
                except ValueError as exc:
                    yield row["id"], f"download check failed: {exc}"
                    continue
                yield row, body, ".wav"
        finally:
            # Also runs when the caller stops early. The next run downloads the part again and skips what is done.
            if self.whole:
                (self.work / name).unlink(missing_ok=True)
