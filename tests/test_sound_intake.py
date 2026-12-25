"""Offline tests for the bulk intake: licence gate, resume, duplicates, offsets, stable ids and search."""
import io
import json
from pathlib import Path
import struct
import tarfile
import zlib

import numpy as np
import pytest
import soundfile as sf

from pipeline import sound_library as sl
from tools.sounds import (catalogue, convert, fingerprint, intake, licences, plan,
                          source_archive, source_commons, source_fsd50k, source_music, source_packs)
from tools.sounds.licences import Refused, clear, spdx
from tools.sounds.store import Folder, Releases

ZERO = "http://creativecommons.org/publicdomain/zero/1.0/"
TEN = [("door creak", "Creaky door"), ("rain on tin roof", "Rain on a tin roof"),
       ("Indian train horn", "Train horn at an Indian station"), ("temple bell", "Temple bells at dawn"),
       ("tabla groove", "Tabla loop"), ("coins clinking", "Coins dropped on a table"),
       ("wind in trees", "Wind in tall trees"), ("footsteps on gravel", "Walking on gravel"),
       ("wooden knock", "Knock on wood"), ("steam train whistle", "Steam locomotive whistle")]


def tone(seed, seconds=.6, rate=44100, level=.3):
    """A different burst of notes for every seed, as WAV bytes."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * rate)) / rate
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-rng.uniform(1, 9) * abs(t - at))
            for f, at in zip(rng.uniform(150, 5000, 6), rng.uniform(0, seconds, 6)))
    x = x / abs(x).max() * level * np.minimum(1, np.minimum(t, t[::-1]) * 100)
    return wav(x, rate)


def wav(x, rate=44100, subtype="PCM_16"):
    out = io.BytesIO()
    sf.write(out, x, rate, format="WAV", subtype=subtype)
    return out.getvalue()


def entry(key, name="Some sound", licence=ZERO, **more):
    return dict(dict(id=key, source="fsd50k", name=name, description="", author="someone", tags=name.lower().split(),
                     labels=[], kind="sfx", url="https://freesound.org/s/1/", license="CC0-1.0", license_url=licence,
                     evidence=dict(where="https://zenodo.org/records/4060432", says=licence)), **more)


class Ear:
    def vectors(self, paths):
        return np.stack([np.eye(1, 512, int(Path(p).stem[:6], 16) % 512)[0] for p in paths]).astype("float16")

    def heard(self, vector):
        return [["Bell", .9], ["Rain", .01]]


class Source:
    def __init__(self, items):
        self.items, self.asked = items, []

    def candidates(self, unit, done=()):
        for item in self.items:
            if (item[0] if len(item) == 2 else item[0]["id"]) not in done:
                self.asked.append(item[0])
                yield item


def take(tmp_path, items, unit="fsd50k-dev-1", most=10 ** 9, release="fsd50k", first=()):
    store = Folder(tmp_path / "releases")
    library = intake.Library(first).load(store, intake.SOURCES)
    packer = intake.Packer(unit, release, tmp_path / "work", store, Ear())
    source = Source(items)
    return intake.run(source, unit, library, packer, tmp_path / "work", most=most), store, source, library


def notes(store, release="fsd50k"):
    return [json.loads(store.get(release, n).read_text(encoding="utf8"))
            for n in store.names(release) if n.endswith(".receipt.json")]


@pytest.mark.parametrize("url", [
    None, "", "CC0", "public domain", "http://creativecommons.org/licenses/by-nc/3.0/",
    "http://creativecommons.org/licenses/by-sa/4.0/", "http://creativecommons.org/licenses/by-nd/4.0/",
    "http://creativecommons.org/licenses/sampling+/1.0/", "https://example.org/publicdomain/zero/1.0/",
    "https://creativecommons.org.example.org/publicdomain/zero/1.0/", "http://creativecommons.org/licenses/publicdomain/"])
def test_unclear_licences_are_refused(url):
    with pytest.raises(Refused):
        spdx(url)


def test_licence_addresses_are_read_exactly():
    assert spdx("https://www.creativecommons.org/publicdomain/zero/1.0/deed.en") == "CC0-1.0"
    assert spdx("http://creativecommons.org/licenses/by/3.0/legalcode") == "CC-BY-3.0"


@pytest.mark.parametrize("change", [
    dict(evidence=None), dict(evidence=dict(where="", says=ZERO)), dict(source="sonniss"), dict(source="bbc"),
    dict(url=""), dict(license="CC-BY-4.0"), dict(license_url="http://creativecommons.org/licenses/by/3.0/"),
    dict(license="Public-Domain", evidence=dict(where="https://x", says="PD-self"))])
def test_rows_without_matching_evidence_are_refused(change, tmp_path):
    clear(entry("a"))
    with pytest.raises(Refused):
        clear(entry("a", **change))
    counts, store, *_ = take(tmp_path, [(entry("a", **change), tone(1), ".wav")])
    assert counts["stored"] == 0
    assert not [n for n in store.names("fsd50k") if n.endswith(".tar")]


def test_attribution_needs_all_parts_and_gives_a_credit_line(tmp_path):
    by = "https://creativecommons.org/licenses/by/4.0/"
    row = entry("a", licence=by, license="CC-BY-4.0")
    assert licences.credit(clear(row)) == f'"Some sound" by someone (https://freesound.org/s/1/), CC-BY-4.0, {by}'
    for nobody in (" ", "Unknown"):
        with pytest.raises(Refused):
            clear(dict(row, author=nobody))
    db = tmp_path / "c.sqlite"
    sl.index(db, [dict(row, duration=1, quality=1., credit=licences.credit(row)),
                  dict(entry("b"), duration=1, quality=1., credit="")])
    assert [r["id"] for r in sl.search("sound some", db=db)] == ["b"]
    assert len(sl.search("some", db=db, credited=True)) == 2
    assert sl.credits(["a", "b", "a"], db=db) == [licences.credit(row)]


def test_packs_are_exact_and_resume_skips_what_is_stored(tmp_path):
    items = [(entry(f"fsd50k_{i}"), tone(i), ".wav") for i in range(7)] + [("fsd50k_x", "download check failed: x")]
    counts, store, *_ = take(tmp_path, items, most=3)
    assert (counts["stored"], counts["complete"]) == (3, False)
    counts, store, source, library = take(tmp_path, items)
    assert [r["id"] for r in source.asked[:4]] == ["fsd50k_3", "fsd50k_4", "fsd50k_5", "fsd50k_6"]
    assert (counts["stored"], counts["complete"]) == (4, True)
    assert [d["finished"] for d in notes(store)] == [False, True]
    assert library.refused == {"fsd50k_x": "download check failed: x"}
    originals = {row["id"]: body for row, body, _ in items[:7]}
    for data in notes(store):
        raw = store.get("fsd50k", data["pack"]["name"]).read_bytes()
        assert sl.sha(raw) == data["pack"]["sha256"]
        for row in data["rows"]:
            body = raw[row["offset"]:row["offset"] + row["length"]]
            assert sl.sha(body) == row["sha256"] and row["extension"] == ".flac"
            assert np.array_equal(sf.read(io.BytesIO(body), dtype="int16")[0],
                                  sf.read(io.BytesIO(originals[row["id"]]), dtype="int16")[0])
        with tarfile.open(fileobj=io.BytesIO(raw)) as pack:
            assert [m.name for m in pack] == [r["sha256"] + ".flac" for r in data["rows"]]
    counts, store, source, _ = take(tmp_path, items)
    assert not source.asked and counts["stored"] == 0


def test_a_run_that_dies_loses_only_the_open_pack(tmp_path, monkeypatch):
    items = [(entry(f"fsd50k_{i}"), tone(i), ".wav") for i in range(6)]
    size = len(convert.stored(items[0][1], ".wav")[0])
    monkeypatch.setattr(intake, "LIMIT", size * 3)

    class Dies(Source):
        def candidates(self, unit, done=()):
            for n, item in enumerate(super().candidates(unit, done)):
                if n == 5:
                    raise ConnectionError
                yield item

    store = Folder(tmp_path / "releases")
    packer = intake.Packer("fsd50k-dev-1", "fsd50k", tmp_path / "work", store, Ear())
    with pytest.raises(ConnectionError):
        intake.run(Dies(items), "fsd50k-dev-1", intake.Library(), packer, tmp_path / "work")
    kept = {r["id"] for d in notes(store) for r in d["rows"]}
    assert kept and len(kept) < 5
    _, store, source, _ = take(tmp_path, items)
    assert {r["id"] for r in source.asked} == {r["id"] for r, *_ in items} - kept
    rows = [r["id"] for d in notes(store) for r in d["rows"]]
    assert sorted(rows) == sorted(r["id"] for r, *_ in items)


def test_the_same_input_gives_the_same_pack(tmp_path):
    items = [(entry(f"fsd50k_{i}"), tone(i), ".wav") for i in range(4)]
    one, two = (take(tmp_path / n, order)[1] for n, order in (("a", items), ("b", items[::-1])))
    assert notes(one) == notes(two)


def test_copies_are_found_by_content_and_by_sound(tmp_path):
    body = tone(1, 1.5)
    x, rate = sf.read(io.BytesIO(body))
    ogg = io.BytesIO()
    sf.write(ogg, x * .5, rate, format="OGG", subtype="VORBIS")
    items = [(entry("a"), body, ".wav"), (entry("same"), body, ".wav"),
             (entry("quieter"), wav(np.concatenate([np.zeros(900), x * .4])), ".wav"),
             (entry("lossy"), ogg.getvalue(), ".ogg"), (entry("other"), tone(2, 1.5), ".wav")]
    counts, store, *_ = take(tmp_path, items)
    data, = notes(store)
    assert [r["id"] for r in data["rows"]] == ["a", "other"]
    assert data["refused"]["same"] == "same file as a"
    assert data["refused"]["quieter"].startswith("same recording as a")
    assert data["refused"]["lossy"].startswith("same recording as a")


def test_old_sounds_win_over_new_copies(tmp_path):
    path = tmp_path / "old.wav"
    path.write_bytes(tone(5))
    first = [dict(id="door_01", sha256="0" * 64, print=fingerprint.fingerprint(path))]
    counts, store, *_ = take(tmp_path, [(entry("n"), tone(5), ".wav")], first=first)
    assert counts["stored"] == 0 and "door_01" in notes(store)[0]["refused"]["n"]


@pytest.mark.parametrize("body,why", [
    (wav(np.zeros(44100)), "silent"), (wav(np.sign(np.sin(np.arange(44100) * .05))), "clipped"),
    (tone(1, rate=11025), "sample rate"), (wav(np.sin(np.arange(900))*.2), "shorter"), (b"RIFFnonsense", "decoded")])
def test_broken_audio_is_refused_with_a_reason(tmp_path, body, why):
    counts, store, *_ = take(tmp_path, [(entry("bad"), body, ".wav")])
    assert why in notes(store)[0]["refused"]["bad"] and counts["stored"] == 0


def test_conversion_is_lossless_and_leaves_lossy_files_alone():
    x = np.random.default_rng(1).uniform(-.9, .9, (3000, 2))
    for subtype in ("PCM_16", "PCM_24", "PCM_U8"):
        body = wav(x, 48000, subtype)
        out, extension, _ = convert.stored(body, ".WAV")
        a, b = (sf.read(io.BytesIO(v), dtype="int32")[0] for v in (body, out))
        assert extension == ".flac" and np.array_equal(a, b)
    assert convert.stored(b"anything", ".mp3") == (b"anything", ".mp3", "as it came")
    with pytest.raises(Refused):
        convert.stored(b"MZ", ".exe")
    with pytest.raises(Refused):
        convert.stored(wav(x * 3, 48000, "FLOAT"), ".wav")


@pytest.fixture
def published(tmp_path):
    """A small catalogue v1 with its lock."""
    folder = tmp_path / "v1"
    rows = [dict(id="door_01", name="old door", kind="sfx", tags=["door"], duration=1., quality=.5, sha256="1" * 64,
                 vector=0), dict(id="mixkit_1", name="link", kind="sfx", tags=[], duration=1., quality=0., sha256="2" * 64,
                                 link_only=True)]
    sl.index(folder / "catalogue.sqlite", rows)
    np.save(folder / "embeddings.npy", np.eye(1, 512, dtype="float16"))
    lock = dict(count=2, vectors=1, **{n: dict(sha256=sl.sha((folder / n).read_bytes()))
                                      for n in ("catalogue.sqlite", "embeddings.npy")})
    (folder / "catalogue.lock.json").write_text(json.dumps(lock))
    return folder, rows


def bodies(db):
    conn = sl.connect(db)
    try:
        return [b for (b,) in conn.execute("SELECT body FROM items ORDER BY rowid")]
    finally:
        conn.close()


def test_catalogue_v2_keeps_old_ids_and_answers_ten_searches(tmp_path, published, monkeypatch):
    folder, old = published
    items = [(entry(f"fsd50k_{i}", name), tone(i), ".wav") for i, (_, name) in enumerate(TEN)]
    _, store, *_ = take(tmp_path, items, most=6)
    take(tmp_path, items)
    progress, report = catalogue.build(folder, store, tmp_path / "v2", "catalogue-v2.1")
    db = tmp_path / "v2/catalogue.sqlite"
    assert bodies(db)[:2] == bodies(folder / "catalogue.sqlite")
    vectors = np.load(tmp_path / "v2/embeddings.npy")
    assert len(vectors) == 11 and np.array_equal(vectors[:1], np.load(folder / "embeddings.npy"))
    for query, name in TEN:
        best = sl.search(query, db=db, lang="hi")[0]
        assert best["name"] == name, query
        assert vectors[best["vector"]][int(best["sha256"][:6], 16) % 512] == 1
        assert best["heard"][0] == ["Bell", .9] and "bell" not in best["tags"][4:] and "print" not in best
    assert report["units"]["fsd50k-dev-1"] == dict(finished=True, stored=10, refused=0, packs=2)
    assert plan.lanes({"units": report["units"]}, ["fsd50k-dev-1", "fsd50k-dev-2"]) == [["fsd50k-dev-2"]]
    again, _ = catalogue.build(folder, store, tmp_path / "again", "catalogue-v2.1")
    assert again == progress and bodies(tmp_path / "again/catalogue.sqlite") == bodies(db)
    merged = catalogue.merge({"kenney-0001.tar": {"count": 395}}, progress, report)
    assert merged["kenney-0001.tar"] == {"count": 395} and "fsd50k-dev-1-0002.tar" in merged

    def get(req, timeout):
        name = req.full_url.rsplit("/", 1)[-1]
        a, b = map(int, req.get_header("Range").removeprefix("bytes=").split("-"))
        raw = store.get("fsd50k", name).read_bytes()
        response = io.BytesIO(raw[a:b + 1])
        response.status, response.headers = 206, {"Content-Range": f"bytes {a}-{b}/{len(raw)}"}
        return response

    monkeypatch.setattr(sl, "urlopen", get)
    best = sl.search("door creak", db=db)[0]
    path = sl.fetch(best["id"], db=db, cache=tmp_path / "cache")
    assert path.suffix == ".flac" and sl.matches(path, best["sha256"])


def test_catalogue_lists_a_copy_from_two_jobs_once(tmp_path, published):
    folder, _ = published
    _, one, *_ = take(tmp_path / "a", [(entry("fsd50k_1"), tone(1), ".wav")])
    _, two, *_ = take(tmp_path / "b", [(entry("fsd50k_2"), tone(1), ".wav")], unit="fsd50k-dev-2")
    one.put("fsd50k", [two.get("fsd50k", n) for n in two.names("fsd50k")])
    _, report = catalogue.build(folder, one, tmp_path / "v2", "catalogue-v2.1")
    assert report["copies"] == {"fsd50k_2": "same file as fsd50k_1"} and report["count"] == 3


def test_catalogue_refuses_a_changed_first_version_and_false_receipts(tmp_path, published):
    folder, _ = published
    _, store, *_ = take(tmp_path, [(entry("fsd50k_1"), tone(1), ".wav")])
    note = store.get("fsd50k", "fsd50k-dev-1-0001.receipt.json")
    text = note.read_text(encoding="utf8")
    note.write_text(text.replace("zero/1.0", "zero/9.0"), encoding="utf8")
    with pytest.raises(Refused):
        catalogue.build(folder, store, tmp_path / "v2", "catalogue-v2.1")
    note.write_text(text, encoding="utf8")
    (folder / "embeddings.npy").write_bytes(b"x")
    with pytest.raises(ValueError, match="v1 changed"):
        catalogue.build(folder, store, tmp_path / "v2", "catalogue-v2.1")


def test_zip_members_are_cut_across_two_parts(tmp_path, monkeypatch):
    body = tone(3)
    raw = zlib.compress(body, wbits=-15)
    head = struct.pack("<4s5H3I2H", b"PK\3\4", 20, 0, 8, 0, 0, zlib.crc32(body), len(raw), len(body), 5, 9)
    whole = b"\0" * 100 + head + b"a.wav" + b"\0" * 9 + raw + b"\0" * 400
    cut = 100 + 60
    parts = [("p1", cut, ""), ("p2", len(whole) - cut, "")]
    (tmp_path / "p1").write_bytes(whole[:cut])
    asked = []

    def ranged(url, start, stop):
        asked.append((start, stop))
        return whole[cut:][start:stop]

    monkeypatch.setattr(source_fsd50k.net, "read", ranged)
    item = dict(part=0, offset=100, method=8, crc=zlib.crc32(body), packed=len(raw), size=len(body))
    assert source_fsd50k.Archive(parts, tmp_path, local=0).member(item) == body
    assert len(asked) == 1
    with pytest.raises(ValueError, match="CRC"):
        source_fsd50k.Archive(parts, tmp_path, local=0).member(dict(item, crc=1))


def test_fsd50k_takes_the_licence_of_each_clip():
    info = dict(title="Door.wav", description="A <b>door</b> http://x.y", tags=["door"], license=ZERO, uploader="u")
    row = source_fsd50k.describe("12", info, ["Door"], "dev", 2)
    assert clear(row)["id"] == "fsd50k_12" and row["name"] == "Door" and row["description"] == "A door"
    for other in ("by/3.0", "by-nc/3.0", "sampling+/1.0"):
        with pytest.raises(Refused):
            source_fsd50k.describe("12", dict(info, license=f"http://creativecommons.org/licenses/{other}/"), [], "dev", 2)


def test_archive_items_need_their_own_licence():
    data = dict(metadata=dict(identifier="tape", title="GOLD TAPE: 47 Trains", licenseurl=ZERO), files=[
        dict(name="G47-03-Steam Train Whistle.wav", source="original", length="99.28", size="1"),
        dict(name="G47-03-Steam Train Whistle.mp3", source="derivative"), dict(name="notes.pdf", source="original")])
    (row, _), = source_archive.rows("tape", "usc", data)
    assert clear(row) and row["name"] in {"Steam Train Whistle", "GOLD TAPE: 47 Trains"} and "trains" in row["tags"]
    assert source_archive.title("AIR/AMBAir_Night noisy urban ambience; interior_CS_USC.wav").startswith("Night noisy")
    data["metadata"]["licenseurl"] = "http://creativecommons.org/licenses/by-nc/4.0/"
    with pytest.raises(Refused):
        list(source_archive.rows("tape", "usc", data))
    data["metadata"] = {}
    with pytest.raises(ValueError):
        list(source_archive.rows("tape", "usc", data))


def commons(**meta):
    meta = dict(dict(License="cc0", LicenseUrl=ZERO, Categories="CC-Zero|Sounds of doors", Artist="<a>Me</a>"), **meta)
    return dict(pageid=7, title="File:My door.ogg", imageinfo=[dict(
        mime="application/ogg", duration=3, extmetadata={k: {"value": v} for k, v in meta.items() if v})])


def test_commons_files_need_an_accepted_licence():
    row, _ = source_commons.row(commons())
    assert clear(row)["tags"][0] == "doors" and row["author"] == "Me"
    row, _ = source_commons.row(commons(License="pd", LicenseUrl="", Categories="PD-author|PDsounds.org"))
    assert clear(row)["license"] == "Public-Domain"
    for bad in (dict(License="pd", LicenseUrl="", Categories="PD-old-100"),
                dict(License="cc-by-sa-4.0", LicenseUrl="https://creativecommons.org/licenses/by-sa/4.0"),
                dict(Categories="CC-Zero|Audio files of music"), dict(License="", LicenseUrl="")):
        with pytest.raises(Refused):
            source_commons.row(commons(**bad))


def test_pack_notices_must_name_cc0():
    assert source_packs.notice("License (Creative Commons Zero, CC0)") == "Creative Commons Zero, CC0)"
    for text in ("Free to use", "Creative Commons BY 4.0", "CC0 for the code, sounds are NonCommercial"):
        with pytest.raises(ValueError):
            source_packs.notice(text)


def test_every_listed_unit_has_a_known_source_and_is_planned_once():
    names = plan.units()
    assert len(names) == len(set(names)) and all(u.split("-")[0] in intake.SOURCES for u in names)
    everything = [u for m in (source_archive, source_fsd50k, source_music, source_packs) for u in m.units()]
    assert sorted(names) == sorted(everything)
    lanes = plan.lanes({})
    assert len(lanes) == 2 and sorted(lanes[0] + lanes[1]) == sorted(names)
    assert not [u for u in lanes[1] if u.startswith(("fsd50k-", "music-zenodo-"))], "two jobs would ask Zenodo at once"
    assert plan.chosen(["music"]) == source_music.units()
    listed = [i["item"] for u in source_archive.ITEMS["units"].values() for i in u]
    assert len(listed) == len(set(listed)) and not [i for i in listed if "Voices" in i or "Music" in i]


class Hub(Releases):
    """Stands in for GitHub: keeps the calls and the files that gh would upload."""

    def _gh(self, *args, missing=False):
        self.calls = getattr(self, "calls", []) + [args]
        held = self.__dict__.setdefault("held", {})
        if args[0] == "api" and args[1].startswith("repos/"):
            tag = args[1].rsplit("/", 1)[-1]
            return "5" if tag in held else None
        if args[0] == "api":
            return "".join(json.dumps([n, len(b), "sha256:" + sl.sha(b)]) + "\n" for n, b in held[self.tag].items())
        if args[1] == "create":
            held[args[2]] = {}
            self.tag = args[2]
        if args[1] == "upload":
            held[args[2]][Path(args[3]).name] = Path(args[3]).read_bytes()
        return ""


def test_a_trial_never_touches_the_library(tmp_path):
    hub = Hub(tmp_path, trial="trial-12")
    library = intake.Library()
    packer = intake.Packer("fsd50k-dev-1", "fsd50k", tmp_path / "work", hub, Ear())
    intake.run(Source([(entry("a"), tone(1), ".wav")]), "fsd50k-dev-1", library, packer, tmp_path / "work")
    assert list(hub.held) == ["trial-12-fsd50k"]
    assert [n.split(".", 1)[1] for n in hub.held["trial-12-fsd50k"]] == ["tar", "npy", "receipt.json"]
    create, = [c for c in hub.calls if c[1] == "create"]
    assert "--prerelease" in create and "--latest=false" in create
    assert all("trial-12-" in " ".join(c) or c[1] == "--paginate" for c in hub.calls)
    with pytest.raises(FileExistsError):
        file = tmp_path / "fsd50k-dev-1-0001.tar"
        file.write_bytes(b"other")
        hub.put("fsd50k", [file])
    for name in ("catalogue", "trial-", "trial-1/x"):
        with pytest.raises(ValueError):
            Releases(tmp_path, trial=name)
    for name, groups in plan.TRIALS.items():
        lanes = plan.trial(100, *groups)
        assert sum(int(lane["most"]) * len(lane["units"].split()) for lane in lanes) in range(100, 110), name
        assert not {u for lane in lanes for u in lane["units"].split()} - set(plan.units())


def test_an_item_that_is_away_keeps_its_unit_open(tmp_path, monkeypatch):
    monkeypatch.setattr(source_archive.net, "read_json", lambda url: {})
    store = Folder(tmp_path / "releases")
    packer = intake.Packer("archive-india-1", "archive", tmp_path / "work", store, Ear())
    counts = intake.run(source_archive.Source(tmp_path), "archive-india-1", intake.Library(), packer, tmp_path / "work")
    assert counts["complete"] is False and not any(d["finished"] for d in notes(store, "archive"))


def test_a_packs_preview_file_is_left_out(tmp_path, monkeypatch):
    unit = "packs-1"
    pack = source_packs.PACKS["packs"][source_packs.PACKS["units"][unit][0]]
    end = pack.get("only", "") or ".ogg"
    table = "path,duration_s,sha256\n" + "".join(f"{pack['folder']}{n}{end},1,x\n" for n in ("Preview", "cardFan1"))
    monkeypatch.setattr(source_packs, "PACKS", {**source_packs.PACKS, "units": {unit: source_packs.PACKS["units"][unit][:1]}})
    monkeypatch.setattr(source_packs.net, "read", lambda url: table.encode() if url.endswith("CATALOG.csv") else b"License: CC0")
    monkeypatch.setattr(source_packs.net, "save", lambda url, path, **_: (path.parent.mkdir(exist_ok=True), path.write_bytes(b"x")))
    found = [row["name"] for row, *_ in source_packs.Source(tmp_path).candidates(unit)]
    assert len(found) == 1 and "Fan" in found[0]


def test_a_damaged_file_is_refused(tmp_path):
    samples = np.sin(np.arange(16000) / 9).astype("float32")
    samples[50] = np.nan
    path = tmp_path / "bad.wav"
    sf.write(path, samples, 16000, subtype="FLOAT")
    with pytest.raises(Refused, match="damaged"):
        fingerprint.fingerprint(path)
