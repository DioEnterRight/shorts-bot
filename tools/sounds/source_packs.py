"""Small CC0 packs from a pinned GitHub mirror. Every file is checked against the mirror's SHA-256 table.

Only packs that ship their own licence notice are listed in packs.json, and the notice is read again at
intake. Packs covered by nothing but the collector's blanket licence stay out. The Kenney packs come this
way because kenney.nl asks robots not to use its download pages.
"""
import csv
import io
import json
from pathlib import Path
import re
from urllib.parse import quote

from . import net
from .kinds import kind_of

PACKS = json.loads((Path(__file__).resolve().parent / "packs.json").read_text(encoding="utf8"))
RAW = f"https://raw.githubusercontent.com/{PACKS['mirror']}/{PACKS['commit']}/"
CC0_PAGE = "https://creativecommons.org/publicdomain/zero/1.0/"


def units():
    return list(PACKS["units"])


def notice(text):
    """The words in a licence file that name CC0, or refuse the whole pack."""
    found = re.search(r"\bCC0\b[^\n]{0,40}|Creative Commons (Zero|0)\b[^\n]{0,20}", text)
    if not found or re.search(r"non-?commercial|share-?alike|no derivatives", text, re.I):
        raise ValueError("The pack's notice does not say CC0")
    return " ".join(found[0].split())


def words(path):
    text = re.sub(r"([a-z])([A-Z])", r"\1 \2", Path(path).stem)
    return " ".join(re.sub(r"[_\-]+", " ", text).split())


def row(name, pack, item, quoted):
    title = words(item["path"])
    folder = Path(item["path"][len(pack["folder"]):]).parent.as_posix()
    label = " ".join(dict.fromkeys(re.findall(r"[a-z]+", (name + " " + folder).lower())))
    tags = [t for t in dict.fromkeys(label.split() + title.lower().split())
            if len(t) > 1 and t not in {"audio", "kenney", "burnes", "sounds", "pack", "sample", "kit"}]
    return dict(id="packs_" + re.sub(r"[^a-z0-9]+", "_", (name + " " + item["path"][len(pack["folder"]):]).lower()),
                source="packs", name=title, description=f"{title} ({name.replace('-', ' ')})", author=pack["author"],
                url=pack["page"], license="CC0-1.0", license_url=CC0_PAGE, tags=tags,
                kind="ambience" if name == "redeclipse" else kind_of([], tags, float(item["duration_s"] or 0)),
                evidence={"where": RAW + quote(pack["notice"]), "says": CC0_PAGE, "quote": quoted})


class Source:
    name = "packs"

    def __init__(self, work, only=None, whole=True):
        self.work, self.only = Path(work), only

    def candidates(self, unit, done=()):
        table = list(csv.DictReader(io.StringIO(net.read(RAW + "CATALOG.csv").decode("utf8"))))
        for name in PACKS["units"][unit]:
            pack = PACKS["packs"][name]
            quoted = notice(net.read(RAW + quote(pack["notice"])).decode("utf8", "replace"))
            for item in table:
                if not item["path"].startswith(pack["folder"]) or not item["path"].endswith(pack.get("only", "")):
                    continue
                if Path(item["path"]).stem.lower() == "preview":  # the shop window: many sounds in one file
                    continue
                entry = row(name, pack, item, quoted)
                if entry["id"] in done or (self.only and entry["id"] not in self.only):
                    continue
                path = self.work / "download"
                path.unlink(missing_ok=True)
                try:
                    net.save(RAW + quote(item["path"]), path, limit=100_000_000, sha256=item["sha256"])
                except ValueError as exc:
                    yield entry["id"], f"download check failed: {exc}"
                    continue
                yield entry, path.read_bytes(), Path(item["path"]).suffix.lower()
                path.unlink()
