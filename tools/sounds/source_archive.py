"""Internet Archive, from a short list of items only.

Anyone can tick "CC0" on an upload, and many do so for film and game rips. So archive_items.json names each
cleared item with the reason, and the item's own metadata must still say CC0 when it is read. The files are
checked against the SHA-1 that the Archive publishes.
"""
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import quote

from . import net
from .kinds import kind_of
from .licences import spdx

ITEMS = json.loads((Path(__file__).resolve().parent / "archive_items.json").read_text(encoding="utf8"))
AUDIO = (".wav", ".aif", ".aiff", ".flac", ".ogg", ".mp3")


def units():
    return list(ITEMS["units"])


def title(name):
    """'G47-03-Steam Train Whistle.wav' and 'AIR/AMBAir_Night, interior_CS_USC.wav' both become plain words."""
    text = Path(name).stem
    text = re.sub(r"^[GR]\d+[a-z]?-\d+[a-z]?\s*-", "", text)
    text = re.sub(r"_(CS|[A-Z]{2,3})_USC$", "", text)
    if re.match(r"^[A-Z]{3,}[A-Za-z&-]*_", text):
        text = text.split("_", 1)[1]
    return " ".join(text.replace("_", " ").split()) or Path(name).stem


def key(item, name):
    return "archive_" + hashlib.sha1(f"{item}/{name}".encode()).hexdigest()[:12]


def words(meta):
    text = re.sub(r"(gold tape|red library|sse library)\s*:?", " ", str(meta.get("title", "")), flags=re.I)
    return [w for w in re.findall(r"[a-z]+", text.lower()) if len(w) > 2]


def rows(item, why, data):
    """Yield (row, file) for the original audio files of one item. Refuses the item without a clear licence."""
    meta = data["metadata"]
    if meta.get("identifier") != item:
        raise ValueError("Another item came back")
    code = spdx(meta.get("licenseurl"))
    page = f"https://archive.org/details/{item}"
    author = meta.get("creator") or ("USC Optical Sound Effects Library" if why == "usc" else "Unknown")
    if isinstance(author, list):
        author = ", ".join(author)
    folder = words(meta)
    for f in sorted(data["files"], key=lambda f: f["name"]):
        if f.get("source") != "original" or not f["name"].lower().endswith(AUDIO):
            continue
        name = title(f["name"]) if len(data["files"]) > 12 else str(meta.get("title") or title(f["name"]))
        seconds = 0.
        for part in str(f.get("length") or 0).split(":"):
            seconds = seconds * 60 + float(part)
        tags = list(dict.fromkeys(folder + [w for w in re.findall(r"[a-z]+", name.lower()) if len(w) > 2]))
        extra = "" if why == "usc" else re.sub(r"<[^>]*>", " ", str(meta.get("description") or ""))
        yield dict(id=key(item, f["name"]), source="archive", name=name, author=author, url=page, license=code,
                   description=" ".join(extra.split())[:300], tags=tags, kind=kind_of([], tags, seconds),
                   license_url=meta["licenseurl"], file=f["name"],
                   evidence={"where": f"https://archive.org/metadata/{item} licenseurl", "says": meta["licenseurl"],
                             "why": ITEMS["usc"] if why == "usc" else why}), f


class Source:
    name = "archive"

    def __init__(self, work, only=None, whole=True):
        self.work, self.only = Path(work), only

    def candidates(self, unit, done=()):
        for entry in ITEMS["units"][unit]:
            item = entry["item"]
            data = net.read_json(f"https://archive.org/metadata/{item}")
            for row, f in rows(item, entry["why"], data):
                if row["id"] in done or (self.only and f["name"] not in self.only):
                    continue
                path = self.work / ("download" + Path(f["name"]).suffix.lower())
                path.unlink(missing_ok=True)
                try:
                    if int(f["size"]) > 400_000_000:
                        yield row["id"], "source file larger than 400 MB"
                        continue
                    net.save(f"https://archive.org/download/{item}/{quote(f['name'])}", path, size=int(f["size"]),
                             sha1=f["sha1"])
                except ValueError as exc:
                    yield row["id"], f"download check failed: {exc}"
                    continue
                yield row, path.read_bytes(), path.suffix
                path.unlink()
