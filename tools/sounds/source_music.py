"""Music and Indian sounds, from the lists in the sounds repo (ingest/lists, made by its own list builders).

Only rows marked "store" exist for this code. Rows marked held, link or refused are dropped while the lists are
read, and row() refuses them once more. music_units.json pins the lists by SHA-256 and says which tracks each
unit holds, so a changed list stops the intake instead of slipping through. After a person has checked new lists:

    python -m tools.sounds.source_music <folder with the lists> <commit of the sounds repo>

The licence is read again at the source for every track: the FMA track page, the Incompetech music page, the
Archive's item metadata, the Zenodo record page, and FSD50K's own table. It must still be the one in the list.
"""
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from urllib.error import HTTPError
from urllib.parse import quote, unquote, urlsplit
from zipfile import ZipFile

from . import net, source_archive, source_fsd50k
from .licences import Refused, clear, needs_credit, normal, spdx

HERE = Path(__file__).resolve().parent
TABLE = HERE / "music_units.json"
LISTS = ("music_fma", "music_incompetech", "music_archive", "indian_sounds")
HELP = ("mood_map", "calm_indian", "proof_measurements")
LONGEST = 900  # Same limit as quality.py. Known from the list, so nothing is downloaded in vain.
LARGEST = 190_000_000
UNIT_BYTES, UNIT_COUNT = 2_200_000_000, 400
# Bytes per second of sound, from the files measured on 24 December 2026. Only for the size of the units.
RATE = {"fma": 37_300, "incompetech": 36_000, "archive": 25_700}
NOT_TAGS = {"india not stated", "field recording", "phonography", "sound art", "soundmap", "radio", "ephemeral",
            "listening", "single", "key", "zip of 48 wav clips of 192 s", "music"}
LINK = re.compile(r"https?://(?:www\.)?creativecommons\.org/(?:licenses|publicdomain)/[^\"'<>\s\\]+")


class ListsChanged(RuntimeError):
    pass


class Away(Exception):
    """The source did not show the item today. Not a refusal: a later run asks again."""


def units():
    """Unit names in the order of use. Needs only music_units.json, not the lists."""
    return list(json.loads(TABLE.read_text(encoding="utf8"))["units"]) if TABLE.exists() else []


def _raw(folder, name):
    # Git on Windows may change line ends, which must not count as another list.
    return (Path(folder) / (name + ".json")).read_bytes().replace(b"\r\n", b"\n")


def read(folder, pinned=None):
    """Return ({id: list row}, moods, keys, first ids). Rows that are not "store" never leave this function."""
    raw = {name: _raw(folder, name) for name in LISTS + HELP}
    if pinned is not None and {k: hashlib.sha256(v).hexdigest() for k, v in raw.items()} != pinned:
        raise ListsChanged("The lists are not the ones that music_units.json was made from")
    data = {k: json.loads(v) for k, v in raw.items()}
    rows = {}
    for name in LISTS:
        for item in data[name]:
            if item["decision"] != "store":
                continue
            if item["id"] in rows:
                raise ValueError("Id used twice in the lists: " + item["id"])
            rows[item["id"]] = dict(item, list=name)
    moods, picks = {}, {"hi": [], "en": []}
    for mood, languages in data["mood_map"]["moods"].items():
        for language, order in picks.items():
            for item in languages[language]:
                order.append(item["id"])
                if mood not in moods.setdefault(item["id"], []):
                    moods[item["id"]].append(mood)
                if item.get("indian") and item["id"] in rows:
                    rows[item["id"]]["indian"] = True
    for item in rows.values():
        if item["list"] == "indian_sounds" and "India not stated" not in item["tags"]:
            item["indian"] = True
    # Calm Indian tracks that pass the mixer's noise gate, then the Hindi picks, then the English ones.
    calm = [r["id"] for r in data["calm_indian"]["rows"] if not r["noisy"]]
    named = [i for i in dict.fromkeys(calm + picks["hi"] + picks["en"]) if i in rows]
    named.sort(key=lambda i: not rows[i].get("indian"))
    keys = {r["id"]: r["key_estimate"] for r in data["proof_measurements"] if r.get("key_estimate")}
    return rows, moods, keys, named


def key(item):
    """The id in the catalogue. Archive and FSD50K files get the id that their own intake would give them."""
    source, rest = item["id"].split(":", 1)
    if source == "archive":
        folder, name = rest.split("/", 1)
        return source_archive.key(folder, name)
    return source + "_" + re.sub(r"[^A-Za-z0-9]+", "_", re.sub(r"\.wav$", "", rest)).strip("_")


def row(item, moods=(), tone=None):
    """One list row as a catalogue row, with the list's own statement as evidence until the source is asked."""
    if item.get("decision") != "store":
        raise Refused(f"not cleared in the list: {item.get('decision')}")
    source, seconds = item["id"].split(":")[0], item.get("length_s") or 0
    kind = item["kind"] if item["kind"] != "instrument" else "music" if seconds >= 12 else "sfx"
    tags = [t.strip().lower() for t in item["tags"]]
    tags = [t for t in tags if len(t) > 1 and t not in NOT_TAGS] + list(moods)
    if item.get("indian"):
        tags.append("indian")
    found = dict(id=key(item), source=source, name=item["title"], author=item["author"], url=item["source_page"],
                 description=str(item.get("description") or "")[:300], tags=list(dict.fromkeys(tags)), kind=kind,
                 license=spdx(item["licence_url"]), license_url=item["licence_url"],
                 evidence=dict(where="ingest/lists/" + item["list"] + ".json", says=item["licence_url"],
                               list=item["evidence"], date=item["date_checked"]),
                 vocals=item["vocals"], content_id=item["content_id_risk"].split(":")[0] or "unknown",
                 content_id_risk=item["content_id_risk"], list_id=item["id"])
    if item.get("bpm"):
        found["bpm"] = item["bpm"]
    if moods:
        found["mood"] = list(moods)
    if tone:
        found["key"] = tone
    if needs_credit(found["license"]):
        if not str(item.get("credit") or "").strip():
            raise Refused("CC BY without a credit line")
        found["credit_line"] = item["credit"]
    return clear(found)


def left_out(item):
    """Why a "store" row is not taken, as far as the list itself can tell. None when it is."""
    try:
        row(item)
    except Refused as exc:
        return str(exc)
    if (item.get("length_s") or 0) > LONGEST:
        return "longer than 15 minutes"
    if item["id"].startswith("fsd50k:") and spdx(item["licence_url"]) == "CC0-1.0":
        return "taken by the FSD50K units"
    cleared = {i["item"] for unit in source_archive.ITEMS["units"].values() for i in unit}
    if item["id"].startswith("archive:") and item["id"][8:].split("/")[0] in cleared:
        return "taken by the Archive units"
    return None


def weight(item):
    source = item["id"].split(":")[0]
    if source in RATE:
        return int(RATE[source] * (item.get("length_s") or 240))
    return 1_013_885_327 if item["file_url"].split("/content")[0].endswith(".zip") else 200_000


def table(folder, commit):
    """Sort every usable track into units. The same lists always give the same units."""
    rows, _, _, named = read(folder)
    out = {i: why for i, item in rows.items() if (why := left_out(item))}
    free = {i: item for i, item in rows.items() if i not in out}
    groups = {"first": [i for i in named if i in free]}
    taken = set(groups["first"])
    rest = [item for i, item in free.items() if i not in taken]
    indian = [r for r in rest if r["list"] == "indian_sounds"]
    # Zenodo's files sit in units of their own: they need ten seconds each, and only one job may ask at a time.
    slow = [r for r in indian if r["id"].split(":")[0] in {"zenodo", "fsd50k"}]
    groups["zenodo"] = [r["id"] for r in sorted(slow, key=lambda r: (-weight(r), r["id"].split(":")[0], r["id"]))]
    groups["india"] = [r["id"] for r in sorted((r for r in indian if r not in slow),
                                               key=lambda r: (r["kind"] == "ambience", not r.get("indian"), r["id"]))]
    by = {name: [r for r in rest if r["list"] == "music_" + name] for name in ("incompetech", "archive", "fma")}
    groups["incompetech"] = [r["id"] for r in sorted(by["incompetech"], key=lambda r: (r["vocals"] != "no", r["id"]))]
    groups["archive"] = [r["id"] for r in sorted(by["archive"], key=lambda r: r["id"])]
    groups["fma"] = [r["id"] for r in sorted(by["fma"], key=lambda r: (r["vocals"] != "no", -r["listens"], r["id"]))]
    found = {}
    for name in ("first", "india", "zenodo", "incompetech", "archive", "fma"):
        unit, size, number = [], 0, 1
        for i in groups[name] + [None]:
            heavy = i and weight(free[i])
            limit = 1_000_000_000 if name == "zenodo" else UNIT_BYTES
            count = 1000 if name == "zenodo" else UNIT_COUNT
            if unit and (i is None or size + heavy > limit or len(unit) == count):
                found[f"music-{name}-{number}"] = dict(count=len(unit), megabytes=round(size / 1e6),
                                                       digest=digest(unit), ids=unit)
                unit, size, number = [], 0, number + 1
            if i:
                unit.append(i)
                size += heavy
    return dict(commit=commit, lists={n: hashlib.sha256(_raw(folder, n)).hexdigest() for n in LISTS + HELP},
                store=len(rows), left_out=dict(Counter(out.values()).most_common()), units=found)


def digest(ids):
    return hashlib.sha256("\n".join(ids).encode()).hexdigest()


def links(page):
    """The Creative Commons licences that a page links to."""
    return sorted({normal(u.rstrip(").,;")) for u in LINK.findall(page)})


class Source:
    name = "music"

    def __init__(self, work, only=None, whole=True, lists=None):
        self.work, self.only = Path(work), only
        folder = lists or os.getenv("SOUND_LISTS")
        if not folder or not Path(folder).is_dir():
            raise ListsChanged("SOUND_LISTS must name the folder ingest/lists of the sounds repo")
        self.table = json.loads(TABLE.read_text(encoding="utf8"))
        self.rows, self.moods, self.keys, _ = read(folder, self.table["lists"])
        self.missing, self.kept = [], {}

    def once(self, name, make):
        """Pages that many tracks share are read once. Only the latest of a kind stays in memory."""
        kind = name.split(" ")[0]
        if self.kept.get(kind, (None,))[0] != name:
            self.kept[kind] = name, make()
        return self.kept[kind][1]

    def page(self, url):
        return net.read(quote(url, safe=":/?&=%#+,;@!$'()*~-._")).decode("utf8", "replace")

    def states(self, item):
        """Ask the source for the licence today. Returns (where it says so, licence address, file facts)."""
        source, rest = item["id"].split(":", 1)
        page = item["source_page"]
        if source == "archive":
            folder, name = rest.split("/", 1)
            meta = self.once("archive " + folder, lambda: net.read_json(f"https://archive.org/metadata/{folder}"))
            if (meta.get("metadata") or {}).get("identifier") != folder:
                raise Away(folder)
            facts = next((f for f in meta["files"] if f["name"] == name), None)
            if not facts:
                raise Refused("the file is no longer in its item")
            says = str(meta["metadata"].get("licenseurl") or "")
            return f"https://archive.org/metadata/{folder} licenseurl", says, dict(size=int(facts["size"]),
                                                                                    sha1=facts["sha1"])
        if source == "zenodo":
            record = rest.split("/")[0]
            found = self.once("zenodo-page " + record, lambda: links(self.page(page)))
            files = self.once("zenodo-files " + record, lambda: {f["key"]: f for f in net.read_json(
                f"https://zenodo.org/api/records/{record}/files")["entries"]})
            facts = files.get(rest.split("/", 1)[1])
            if not facts:
                raise Refused("the file is no longer in its record")
            facts = dict(size=facts["size"], md5=facts["checksum"].removeprefix("md5:"))
        elif source in {"fma", "incompetech"}:
            found, facts = self.once(f"{source} {page}", lambda: links(self.page(page))), {}
        else:
            raise Refused(f"source not cleared: {source}")
        if source == "incompetech":
            # The page also carries general links. The block under each track names this one.
            wanted = normal(item["licence_url"])
            found = [wanted] if wanted in found else found
        if len(found) != 1:
            raise Refused(f"the source links {len(found)} licences: {', '.join(found)[:120]}")
        return page, "https://" + found[0] + "/", facts

    def cleared(self, item):
        """The finished row, its licence as the source states it now."""
        done = row(item, self.moods.get(item["id"], ()), self.keys.get(item["id"]))
        where, says, facts = self.states(item)
        if normal(says) != normal(item["licence_url"]):
            raise Refused(f"licence changed at the source: {says or 'none given'}")
        done["evidence"] = dict(done["evidence"], where=where, says=says)
        return clear(done), facts

    def address(self, item):
        if item["id"].startswith("zenodo:"):
            record, name = item["id"][7:].split("/", 1)
            return f"https://zenodo.org/records/{record}/files/{quote(name)}?download=1"
        return quote(item["file_url"], safe=":/?&=%#+,;@!$'()*~-._")

    def strings(self, item, done):
        """The tanpura recordings inside the zip file. Pictures and number tables in it stay where they are."""
        base, facts = self.cleared(item)
        path = net.save(self.address(item), self.work / "download.zip", limit=2 * 10 ** 9, **facts)
        base.pop("credit_line", None)
        try:
            with ZipFile(path) as z:
                for info in sorted(z.infolist(), key=lambda i: i.filename):
                    found = re.search(r"/InputWaves/OriginalTanpuraSource(\d+)/Scale([A-G]#?)\.wav$", info.filename)
                    if not found or info.file_size > LARGEST:
                        continue
                    one = dict(base, id=f"{base['id'].removesuffix('_zip')}_{found[1]}_{found[2].replace('#', 'sharp')}",
                               name=f"Indian tanpura drone in {found[2]}, instrument {found[1]}", kind="music", key=found[2])
                    if one["id"] not in done:
                        yield clear(one), z.read(info), ".wav"
        finally:
            path.unlink()

    def dataset(self, item, done):
        """A CC BY clip of FSD50K, cut out of the official zip by range request and checked by its CRC-32."""
        clip = item["id"].split(":")[1]
        sets = self.once("fsd50k", lambda: source_fsd50k.Source(self.work / "fsd50k", whole=False))
        split = next(s for s in ("dev", "eval") if clip in sets.load(s)[0])
        info, _, entries = sets.load(split)
        done = row(item, self.moods.get(item["id"], ()))
        if normal(info[clip]["license"]) != normal(item["licence_url"]) or info[clip]["uploader"] != item["author"]:
            raise Refused("licence or author differ in FSD50K's own table")
        done["evidence"] = dict(done["evidence"], says=info[clip]["license"], where=(
            f"{source_fsd50k.PAGE} FSD50K.metadata/{split}_clips_info_FSD50K.json clip {clip}"))
        entry = entries[f"FSD50K.{split}_audio/{clip}.wav"]
        if item["kind"] == "instrument" and entry["size"] / 88200 >= 12:
            done["kind"] = "music"  # The list does not know the length of these clips.
        return clear(done), source_fsd50k.Archive(source_fsd50k.PARTS[split], self.work).member(entry), ".wav"

    def track(self, item):
        done, facts = self.cleared(item)
        extension = Path(unquote(urlsplit(item["file_url"]).path.removesuffix("/content"))).suffix.lower()
        path = self.work / ("download" + extension)
        path.unlink(missing_ok=True)
        if facts.get("size", 0) > LARGEST:
            raise Refused("larger than a pack")
        net.save(self.address(item), path, limit=LARGEST, **facts)
        body = path.read_bytes()
        path.unlink()
        return done, body, extension

    def candidates(self, unit, done=()):
        ids = self.table["units"][unit]["ids"]
        if digest(ids) != self.table["units"][unit]["digest"] or not set(ids) <= set(self.rows):
            raise ListsChanged("music_units.json does not fit the lists: " + unit)
        trouble = 0
        for i in ids:
            item = self.rows[i]
            if key(item) in done or (self.only and i not in self.only):
                continue
            try:
                if i.startswith("zenodo:") and i.endswith(".zip"):
                    yield from self.strings(item, done)
                else:
                    yield self.dataset(item, done) if i.startswith("fsd50k:") else self.track(item)
                trouble = 0
            except Refused as exc:
                yield key(item), str(exc)
            except Away:
                print("Missing", i, flush=True)
                self.missing.append(i)
            except HTTPError as exc:
                # One file behind a closed door is refused. Several in a row mean that the site turned us away.
                trouble += 1
                if trouble == 5 or exc.code in {429, 500, 502, 503, 504}:
                    raise
                yield key(item), f"the site answers HTTP {exc.code}"
            except ValueError as exc:
                yield key(item), f"download check failed: {exc}"
            except OSError as exc:
                # Away for now. The unit stays open and a later run asks again.
                trouble += 1
                if trouble == 5:
                    raise
                print("Missing", i, repr(exc)[:200], flush=True)
                self.missing.append(i)


if __name__ == "__main__":
    made = table(sys.argv[1], sys.argv[2])
    TABLE.write_text(json.dumps(made, ensure_ascii=False, separators=(",", ":")).replace('"music-', '\n"music-') + "\n",
                     encoding="utf8", newline="\n")
    print(json.dumps({**made, "units": {k: (v["count"], v["megabytes"]) for k, v in made["units"].items()}}, indent=1))
