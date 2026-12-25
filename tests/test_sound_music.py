"""Offline tests for the music lists: only cleared rows, licence read again, robots.txt, credits and filters."""
import io
import json
from pathlib import Path
from urllib.error import HTTPError
import zipfile

import pytest

from pipeline import sound_library as sl
from tools.sounds import catalogue, intake, licences, net, plan, robots, source_commons, source_music
from tools.sounds.licences import Refused
from tools.sounds.store import Folder

from tests import test_sound_intake as base
from tests.test_sound_intake import Ear, notes, tone

published = base.published

BY = "http://creativecommons.org/licenses/by/4.0/"
CC0 = "http://creativecommons.org/publicdomain/zero/1.0/"


def track(key, title, licence=BY, decision="store", **more):
    item = dict(id=key, title=title, author="Someone", source_page=f"https://freemusicarchive.org/music/{title}",
                file_url=f"https://files.freemusicarchive.org/{title}.wav", licence_name="", licence_url=licence,
                evidence="the page said so", date_checked="2026-12-23", kind="music", tags=["Sitar"], length_s=20,
                decision=decision, reason="", vocals="no", content_id_risk="possible: read the site's FAQ", listens=5)
    item["credit"] = f'"{title}" Someone, {licence}' if "/by/" in licence else ""
    return dict(item, **more)


@pytest.fixture
def lists(tmp_path, monkeypatch):
    """Small lists with one row of every decision, and the unit table made from them."""
    folder = tmp_path / "lists"
    folder.mkdir()
    fma = [track("fma:1", "Slow"), track("fma:2", "Raga", bpm=70), track("fma:3", "Free", CC0),
           track("fma:4", "Held", decision="held"), track("fma:5", "Link", decision="link"),
           track("fma:6", "No", decision="refused"), track("fma:7", "Hour", length_s=3600),
           track("fma:8", "Ported", "http://creativecommons.org/licenses/by/3.0/us/"),
           track("fma:9", "Old", "http://creativecommons.org/licenses/publicdomain/"),
           track("fma:10", "Nameless", author=""), track("fma:11", "Uncredited", credit="")]
    data = {"music_fma": fma, "music_incompetech": [], "music_archive": [], "indian_sounds": [],
            "mood_map": {"moods": {"calm": {"hi": [{"id": "fma:2", "indian": True}, {"id": "fma:4"}], "en": []},
                                   "sad": {"hi": [{"id": "fma:2"}], "en": [{"id": "fma:5"}]}}},
            "calm_indian": {"rows": [{"id": "fma:4", "noisy": False}, {"id": "fma:1", "noisy": True}]},
            "proof_measurements": [{"id": "fma:2", "key_estimate": "A minor"}]}
    for name, value in data.items():
        (folder / (name + ".json")).write_text(json.dumps(value), encoding="utf8")
    save_table(tmp_path, folder, monkeypatch)
    monkeypatch.setenv("SOUND_LISTS", str(folder))
    return folder


def save_table(tmp_path, folder, monkeypatch):
    monkeypatch.setattr(source_music, "TABLE", tmp_path / "units.json")
    source_music.TABLE.write_text(json.dumps(source_music.table(folder, "test")), encoding="utf8")


@pytest.fixture
def web(monkeypatch):
    """The sites as the code sees them: pages by address, and one WAV per file name."""
    pages, asked = {}, []

    def read(url, *a, **k):
        asked.append(url)
        if url in pages:
            return pages[url].encode()
        licence = CC0 if url.endswith("/Free") else BY
        return f'<a rel="license" href="{licence}">x</a> <img src="https://i.creativecommons.org/l/by-nc/1.png">'.encode()

    def save(url, path, **expected):
        asked.append(url)
        if isinstance(pages.get(url), Exception):
            raise pages[url]
        Path(path).write_bytes(tone(sum(url.encode())))
        return Path(path)

    monkeypatch.setattr(net, "read", read)
    monkeypatch.setattr(net, "save", save)
    monkeypatch.setattr(robots, "_read", lambda *a: pytest.fail("the network is off"))
    return pages, asked


def take(tmp_path, unit):
    store = Folder(tmp_path / "releases")
    library = intake.Library().load(store, intake.RELEASES)
    packer = intake.Packer(unit, intake.release_of(unit), tmp_path / "work", store, Ear())
    source = source_music.Source(tmp_path)
    return intake.run(source, unit, library, packer, tmp_path / "work"), store


def test_only_cleared_rows_get_into_units(lists):
    table = json.loads(source_music.TABLE.read_text(encoding="utf8"))
    assert {k: v["ids"] for k, v in table["units"].items()} == {"music-first-1": ["fma:2"],
                                                               "music-fma-1": ["fma:1", "fma:3"]}
    assert table["store"] == 8 and sum(table["left_out"].values()) == 5
    assert table["left_out"]["longer than 15 minutes"] == 1


@pytest.mark.parametrize("decision", ["held", "link", "refused", "", None, "Store"])
def test_other_rows_can_never_be_packed(lists, web, tmp_path, decision):
    with pytest.raises(Refused, match="not cleared"):
        source_music.row(dict(track("fma:4", "Held", decision=decision), list="music_fma"))
    # Even a unit table that names such a row, with a digest that fits, does not get it in.
    table = json.loads(source_music.TABLE.read_text(encoding="utf8"))
    table["units"]["music-fma-1"].update(ids=["fma:4"], digest=source_music.digest(["fma:4"]))
    source_music.TABLE.write_text(json.dumps(table), encoding="utf8")
    with pytest.raises(source_music.ListsChanged):
        take(tmp_path, "music-fma-1")
    assert not web[1] and not Folder(tmp_path / "releases").names("music-fma")


def test_changed_lists_stop_the_intake(lists):
    path = lists / "music_fma.json"
    path.write_bytes(path.read_bytes().replace(b'"held"', b'"store"'))
    with pytest.raises(source_music.ListsChanged):
        source_music.Source(lists)


def test_the_licence_is_read_again_and_must_be_the_same(lists, web, tmp_path):
    pages, asked = web
    page = "https://freemusicarchive.org/music/Slow"
    for now in ("http://creativecommons.org/licenses/by-nc/4.0/", "http://creativecommons.org/licenses/by/3.0/", "",
                BY + '"> <a href="http://creativecommons.org/licenses/by-nd/4.0/'):
        pages[page] = f'<a href="{now}">licence</a>'
        source = source_music.Source(tmp_path)
        item = next(source.candidates("music-fma-1", {"fma_3"}))
        assert item[0] == "fma_1" and "licen" in item[1], now
    assert not [u for u in asked if u.endswith(".wav")], "nothing may be downloaded without a licence"


def test_music_rows_carry_credit_mood_and_marks(lists, web, tmp_path, published):
    for unit in source_music.units():
        counts, store = take(tmp_path, unit)
        assert counts["complete"] and not counts["refused"]
    assert store.names("music") and store.names("music-fma")
    (raga,), more = (d["rows"] for d in notes(store, "music") + notes(store, "music-fma"))
    assert raga["evidence"]["where"] == "https://freemusicarchive.org/music/Raga"
    assert licences.normal(raga["evidence"]["says"]) == licences.normal(BY)
    folder, old = published
    catalogue.build(folder, store, tmp_path / "v2", "catalogue-v2.9")
    db = tmp_path / "v2/catalogue.sqlite"
    assert not sl.search("raga", db=db), "a sound that needs credit must not turn up by surprise"
    best, = sl.search("raga", db=db, credited=True, kind="music", mood="sad", vocals="no", bpm=(60, 80), key="A minor",
                      content_id={"possible"})
    assert best["credit"] == f'"Raga" Someone, {BY}' and best["mood"] == ["calm", "sad"] and "indian" in best["tags"]
    assert sl.credits([best["id"], "fma_3"], db=db) == [best["credit"]]
    for miss in (dict(mood="funny"), dict(vocals="yes"), dict(bpm=(90, 120)), dict(key="C major"),
                 dict(content_id={"low"})):
        assert not sl.search("raga", db=db, credited=True, **miss)
    assert sl.search("free", db=db)[0]["id"] == "fma_3"
    assert {r["id"] for r in more} == {"fma_1", "fma_3"}


def test_closed_doors_and_dropped_lines(lists, web, tmp_path):
    pages, _ = web
    address = "https://files.freemusicarchive.org/Slow.wav"
    pages[address] = HTTPError(address, 403, "no", {}, None)
    first, second = source_music.Source(tmp_path).candidates("music-fma-1")
    assert first == ("fma_1", "the site answers HTTP 403") and second[0]["id"] == "fma_3"
    pages[address] = ConnectionError()
    counts, store = take(tmp_path, "music-fma-1")
    assert counts["stored"] == 1 and not counts["complete"], "a track that is away must be asked again later"
    pages[address] = robots.Closed("closed")
    with pytest.raises(robots.Closed):
        list(source_music.Source(tmp_path).candidates("music-fma-1"))


def test_tanpura_zip_gives_only_its_recordings(lists, web, tmp_path, monkeypatch):
    key = "zenodo:20627166/Tanpura.zip"
    item = track(key, "Tanpura", length_s=None, kind="instrument", source_page="https://zenodo.org/records/20627166",
                 file_url="https://zenodo.org/api/records/20627166/files/Tanpura.zip/content")
    (lists / "indian_sounds.json").write_text(json.dumps([item]))
    save_table(tmp_path, lists, monkeypatch)
    monkeypatch.setattr(net, "read_json", lambda url: {"entries": [dict(key="Tanpura.zip", size=1, checksum="md5:0")]})

    def save(url, path, **expected):
        assert url == "https://zenodo.org/records/20627166/files/Tanpura.zip?download=1" and expected["md5"] == "0"
        with zipfile.ZipFile(path, "w") as z:
            for name in ("X/InputWaves/OriginalTanpuraSource2/ScaleA#.wav", "X/Pictures/ScaleA#.jpg", "../evil.wav"):
                z.writestr(name, tone(4))
        return Path(path)

    monkeypatch.setattr(net, "save", save)
    unit, = [u for u in source_music.units() if "zenodo" in u]
    (row, body, extension), = source_music.Source(tmp_path).candidates(unit)
    assert row["id"] == "zenodo_20627166_Tanpura_2_Asharp" and row["key"] == "A#" and body == tone(4)
    assert row["name"] in licences.credit(row) and "Someone" in licences.credit(row)
    assert not (tmp_path / "download.zip").exists()


def test_a_credit_line_must_name_everyone():
    item = dict(track("fma:1", "Slow"), list="music_fma")
    assert source_music.row(item)["credit_line"] == item["credit"]
    for line in ("", "Slow", '"Slow" Someone', f"Someone, {BY}"):
        with pytest.raises(Refused):
            source_music.row(dict(item, credit=line))


RULES = """User-agent: *
Disallow: /api
Allow: /api/records/*/files
Disallow: /api/records/*/files-archive
Disallow: /old$
Crawl-delay: 10

User-agent: Claude-User
User-agent: Other
Disallow: /shut
"""


def test_robots_rules():
    groups = robots.parse(RULES)
    for path, fine in {"/": True, "/api/records/1": False, "/api/records/1/files": True, "/old": False, "/older": True,
                       "/api/records/1/files-archive": False, "/shut/x": False}.items():
        assert robots.judge(groups, path) == (fine, 10), path
    assert robots.judge({}, "/x") == (True, 0)


def test_closed_sites_are_never_asked(monkeypatch, tmp_path):
    asked = []
    monkeypatch.setattr(robots, "urlopen", lambda *a, **k: asked.append(a) or io.BytesIO(RULES.encode()))
    monkeypatch.setattr(robots, "_known", {})
    monkeypatch.setattr(net, "build_opener", lambda *a: pytest.fail("a closed address was opened"))
    for url in ("https://opengameart.org/content/x", "https://ccmixter.org/api/query?f=json",
                "https://commons.wikimedia.org/w/api.php?action=query", "https://www.opengameart.org/robots.txt"):
        with pytest.raises(robots.Closed):
            net.read(url)
    assert not asked
    with pytest.raises(robots.Closed):
        net.save("https://example.org/api/records/1", tmp_path / "x")
    with pytest.raises(robots.Closed):
        net._Redirects().redirect_request(None, None, 302, "", {}, "https://example.org/shut/1")
    assert len(asked) == 1


def test_commons_is_out_of_the_plan_and_refuses(tmp_path):
    assert source_commons.units() == [] and not [u for u in plan.units() if "commons" in u]
    with pytest.raises(SystemExit):
        plan.lanes({}, ["commons-pdsounds-1"])
    with pytest.raises(robots.Closed):
        list(source_commons.Source(tmp_path).candidates("commons-pdsounds-1"))


def test_the_committed_unit_table():
    table = json.loads(source_music.TABLE.read_text(encoding="utf8"))
    ids = [i for unit in table["units"].values() for i in unit["ids"]]
    assert len(ids) == len(set(ids)) and len(ids) + sum(table["left_out"].values()) == table["store"] == 8735
    assert {i.split(":")[0] for i in ids} == {"fma", "incompetech", "archive", "zenodo", "fsd50k"}
    assert list(table["units"])[0] == "music-first-1"
    for unit in table["units"].values():
        assert unit["digest"] == source_music.digest(unit["ids"]) and unit["count"] == len(unit["ids"])
        assert unit["megabytes"] < 2300


def test_a_download_without_a_known_size_must_be_whole(monkeypatch, tmp_path):
    parts = [b"abc", b"defgh"]

    def opened(url, start=None, stop=None, timeout=120, own=False):
        response = io.BytesIO(parts.pop(0))
        response.headers = {"Content-Length": "8" if start is None else "5"}
        return response

    monkeypatch.setattr(net, "_open", opened)
    assert net.save("https://example.org/a.mp3", tmp_path / "a.mp3").read_bytes() == b"abcdefgh"


def test_an_archive_item_that_is_away_is_asked_again(lists, web, tmp_path, monkeypatch):
    items = [track(f"archive:sitar/{n}.mp3", f"Sitar {n}", CC0, kind="instrument") for n in range(6)]
    (lists / "indian_sounds.json").write_text(json.dumps(items))
    save_table(tmp_path, lists, monkeypatch)
    monkeypatch.setattr(net, "read_json", lambda url: {})
    counts, store = take(tmp_path, "music-india-1")
    assert (counts["stored"], counts["refused"], counts["complete"]) == (0, 0, False)
    assert not any(d["refused"] or d["finished"] for d in notes(store, "music"))


def test_fsd50k_clips_with_credit(lists, web, tmp_path, monkeypatch):
    item = track("fsd50k:7", "Raga.wav", BY, kind="instrument", length_s=None, source_page="https://freesound.org/s/7/")
    (lists / "indian_sounds.json").write_text(json.dumps([item, dict(item, id="fsd50k:8", licence_url=CC0, credit="")]))
    save_table(tmp_path, lists, monkeypatch)
    unit, = [u for u in source_music.units() if "zenodo" in u]
    assert json.loads(source_music.TABLE.read_text())["left_out"]["taken by the FSD50K units"] == 1
    info = {"7": dict(license=BY, uploader="Someone")}
    entry = {"FSD50K.dev_audio/7.wav": dict(size=88200 * 27)}
    fsd = source_music.source_fsd50k
    monkeypatch.setattr(fsd.Source, "load", lambda self, split: (info if split == "dev" else {}, {}, entry))
    monkeypatch.setattr(fsd.Archive, "member", lambda self, e: tone(3))
    (row, body, _), = source_music.Source(tmp_path).candidates(unit)
    assert (row["id"], row["kind"], body) == ("fsd50k_7", "music", tone(3)) and "clip 7" in row["evidence"]["where"]
    for change in (dict(license=CC0), dict(uploader="Other")):
        info["7"] = dict(dict(license=BY, uploader="Someone"), **change)
        (key, why), = source_music.Source(tmp_path).candidates(unit)
        assert key == "fsd50k_7" and "differ" in why
