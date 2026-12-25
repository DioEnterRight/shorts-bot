"""The big library's music in SZ films (pipeline/music_library.py), offline: a tiny fake catalogue of made tones."""
import copy
import sys
from pathlib import Path

import numpy as np
import pytest
sys.path.insert(0, str(Path(__file__).parent))
import test_sz_sound  # noqa: E402

from pipeline import music_library as ml
from pipeline import sound_library as sl
from pipeline import sz_sound as S

SR = 48000
episode, lib = test_sz_sound.episode, test_sz_sound.lib     # the made library (a fixture) and the made film


def item(key, **more):
    return {"id": key, "kind": "music", "name": f"Song {key}", "tags": ["jazz"], "duration": 90.0, "quality": .9, "vocals": "no", "content_id": "unknown",
            "author": key, "license": "CC0-1.0", "sha256": (key.encode().hex() + "0" * 64)[:64]} | more


@pytest.fixture
def db(tmp_path, monkeypatch):
    rows = [item("free"), item("by", license="CC-BY-4.0", credit='"Song by" by by, CC BY 4.0'), item("nc", license="CC-BY-NC-4.0", credit="x"),
            item("sung", vocals="yes"), item("claimed", content_id="possible"), item("short", duration=20.0), item("plain", tags=["rock"])]
    sl.index(tmp_path / "c.sqlite", rows)
    monkeypatch.setattr(sl, "CACHE", tmp_path / "cache")
    return tmp_path / "c.sqlite"


SCENES = [{"moods": ["sly", "busy"]}]


def names(db, credit=True, heard=()):
    return sorted(r["id"] for r in ml.candidates(SCENES, "seed", set(heard), 40, credit, "en", db))


def test_candidates_are_instrumental_free_and_unheard(db):
    assert names(db) == ["by", "free"]
    assert names(db, credit=False) == ["free"]
    assert names(db, heard={"lib_free"}) == ["by"]


def test_no_fetch_or_no_catalogue_leaves_the_kit_tracks(db, tmp_path, monkeypatch):
    idx = {"music": {"own": {}}, "sfx": {}}
    monkeypatch.setenv("SHORTS_SOUND_DB", str(db))

    def down(*a, **k):
        raise OSError("no network")

    monkeypatch.setattr(sl, "fetch", down)
    assert ml.widen(idx, {}, SCENES, "seed", [], 40) == idx
    monkeypatch.setenv("SHORTS_SOUND_DB", str(tmp_path / "missing.sqlite"))
    assert ml.widen(idx, {}, SCENES, "seed", [], 40) == idx


def test_measured_once_recorded_and_credited(db, tmp_path, monkeypatch):
    pytest.importorskip("librosa")
    import soundfile as sf

    t = np.arange(SR * 70) / SR
    beat = np.exp(-((t % .5) / .05)) * np.where((t % 2) < .5, 1.0, .5)
    tone = tmp_path / "tone.wav"
    sf.write(tone, (beat * np.sin(2 * np.pi * 110 * t) * .5)[:, None].repeat(2, 1), SR)
    monkeypatch.setenv("SHORTS_SOUND_DB", str(db))
    monkeypatch.setattr(sl, "fetch", lambda key, **k: tone)
    got = ml.widen({"music": {}, "sfx": {}}, {}, SCENES, "seed", [], 40)
    assert set(got["music"]) == {"lib_free", "lib_by"}
    row = got["music"]["lib_by"]
    assert row["what"] == "Song by by by: jazz" and row["moods"] == ["sly"] and row["bpm"] > 0 and len(row["downbeats"]) >= 4 and "hiss" in row["sound"]
    assert S.have(row).is_file()
    monkeypatch.setattr(ml, "_measures", lambda: pytest.fail("measured twice"))
    assert ml.measure(tone, row["source_sha"])["sha256"] == row["sha256"]
    ep = tmp_path / "ep"
    (ep / "audio").mkdir(parents=True)
    assert ml.record(ep, got, ["lib_by"]) == ['"Song by" by by, CC BY 4.0']
    assert "CC BY 4.0" in (ep / "audio" / "credits.txt").read_text(encoding="utf-8")
    assert list(ml.recorded(ep, {"music": {}})["music"]) == ["lib_by"]
    assert ml.credited(ep, {"description": "A story."})["description"] == 'A story.\n\nMusic: "Song by" by by, CC BY 4.0'
    ml.forget(ep)
    assert not list((ep / "audio").iterdir())


def test_switched_off_plan_and_mix_never_load_the_library(lib, tmp_path, monkeypatch):
    """plan() and mix() the way the bot calls them (no index handed in) with the library's module unimportable."""
    d, idx = lib
    monkeypatch.delenv("SHORTS_SOUND_DB", raising=False)
    monkeypatch.setenv("SZ_SOUND_HISTORY", str(tmp_path / "history.json"))
    assert not S._library_on()
    monkeypatch.setitem(sys.modules, "pipeline.music_library", None)     # any import of it now raises
    import pipeline

    monkeypatch.delattr(pipeline, "music_library", raising=False)
    monkeypatch.setattr(S, "index", lambda path=None: copy.deepcopy(idx))
    ep = episode(tmp_path)
    S.plan(ep)
    assert S.mix(ep, "final", base=d)["checks"]
    assert not (ep / "audio" / "credits.txt").exists()
