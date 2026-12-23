"""Offline: no model, no network, no CLAP. The engine and the word match are stand-ins; the judge is the real one."""
import json
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

from pipeline import sound_library as sl
from tools.sounds import generate as gen, synthesize as foley

SR = gen.SR


def good(seconds=1., seed=0):
    t = np.arange(round(SR * seconds)) / SR
    return (.4 * np.sin(2 * np.pi * (300 + 40 * seed) * t) * np.exp(-3 * t)).astype("float32")


@pytest.fixture
def machine(tmp_path, monkeypatch):
    """A machine with the model 'installed'. calls counts real runs; tune scores and takes per test."""
    monkeypatch.setenv("SHORTS_SOUND_GEN", str(tmp_path / "gen"))
    state = dict(calls=0, scores=[.2, .5, .4, .3], wave=lambda seed: good(1., seed))

    def render(kind, jobs, folder):
        state["calls"] += 1
        made = {}
        for j in jobs:
            made[j["id"]] = Path(folder) / (j["id"] + ".wav")
            sf.write(made[j["id"]], state["wave"](j["seed"]), SR, subtype="FLOAT")
        return made

    monkeypatch.setattr(gen, "ready", lambda kind: ("engine", "model"))
    monkeypatch.setattr(gen, "render", render)
    monkeypatch.setattr(gen, "clap_scores", lambda text, files: state["scores"][:len(files)])
    return state


def take(seed, clap, passed=True, quality=1.):
    return dict(seed=seed, clap=clap, passed=passed, metrics=dict(quality=quality))


def test_pick_takes_the_best_match_that_passes():
    assert gen.pick([take(0, .3), take(1, .9, passed=False), take(2, .5)])["seed"] == 2
    assert gen.pick([take(0, .5, quality=.7), take(1, .5, quality=.9), take(2, .5, quality=.9)])["seed"] == 1
    assert gen.pick([take(0, .9, passed=False)]) is None
    assert gen.pick([]) is None


def test_assess_uses_the_real_judge_and_the_calibrated_mark(tmp_path):
    clean, hissy = tmp_path / "a.wav", tmp_path / "b.wav"
    sf.write(clean, good() * np.hanning(SR), SR, subtype="PCM_24")
    sf.write(hissy, np.random.default_rng(0).standard_normal(SR) * .1, SR, subtype="PCM_24")
    assert gen.assess(clean, "sfx", gen.CUT)["passed"]
    assert not gen.assess(clean, "sfx", gen.CUT - .001)["passed"]
    worse = gen.assess(hissy, "sfx", .9)
    assert not worse["passed"] and "high broadband noise floor" in worse["why"]
    assert not any("review" in w for w in worse["why"])


def test_make_keeps_the_best_and_says_how_to_make_it_again(machine):
    row = gen.make("a clay pot smashing", "sfx", 1., 7)
    assert row["seed"] == 8 and row["clap"] == .5 and row["kind"] == "sfx" and row["license"] == "Apache-2.0"
    file = Path(row["local"])
    assert file.name == "clay-pot-smashing.wav" and sl.matches(file, row["sha256"])
    note = json.loads((file.parent / "result.json").read_text(encoding="utf8"))
    assert note["prompt"] == "a clay pot smashing" and note["chosen_seed"] == 8 and note["threshold"] == gen.CUT
    assert note["model"]["sha256"] == gen.MODELS["sfx"]["sha256"] and note["model"]["engine"]["version"] == "v0.9.9"
    assert [c["seed"] for c in note["candidates"]] == [7, 8, 9, 10]
    assert [p.suffix for p in file.parent.iterdir() if p.suffix == ".wav"] == [".wav"]  # the losers are gone


def test_cache_is_by_content(machine, monkeypatch):
    first = gen.make("a clay pot smashing", "sfx", 1.)
    assert gen.make("  a clay  pot smashing ", "sfx", 1.) == first and machine["calls"] == 1
    gen.make("a clay pot smashing", "sfx", 1., 1)
    gen.make("a clay pot smashing", "sfx", 1.1)
    assert machine["calls"] == 3
    Path(first["local"]).write_bytes(b"changed")  # a damaged file is made again, never served
    assert gen.make("a clay pot smashing", "sfx", 1.)["sha256"] == first["sha256"] and machine["calls"] == 4
    monkeypatch.setitem(gen.MODELS, "sfx", dict(gen.MODELS["sfx"], sha256="0" * 64))
    gen.make("a clay pot smashing", "sfx", 1.)
    assert machine["calls"] == 5


def test_no_pass_is_a_refusal_with_reasons_and_is_remembered(machine, capsys):
    machine["scores"] = [.1, .05, .02, -.1]
    with pytest.raises(gen.NoPass, match="CLAP match below threshold"):
        gen.make("a clay pot smashing", "sfx", 1.)
    assert not list(gen.home().rglob("*.wav"))
    assert gen.main(["a clay pot smashing", "--seconds", "1"]) == 3
    out = capsys.readouterr()
    assert out.out == "" and "no sound: seed 0" in out.err and machine["calls"] == 1


def test_silent_takes_do_not_pass(machine):
    machine["wave"] = lambda seed: np.zeros(SR, "float32")
    with pytest.raises(gen.NoPass, match="silent"):
        gen.make("a clay pot smashing", "sfx", 1.)


def test_nothing_installed_changes_nothing(tmp_path, monkeypatch, capsys):
    db = tmp_path / "c.sqlite"
    sl.index(db, [])
    monkeypatch.delenv("SHORTS_SOUND_GEN", raising=False)
    assert gen.callback("sfx") is None
    assert sl.select("clay pot", assess=lambda r: {"ok": True}, db=db) is None
    monkeypatch.setenv("SHORTS_SOUND_GEN", str(tmp_path / "empty"))
    assert gen.callback("sfx") is None and gen.callback("music") is None
    assert sl.select("clay pot", assess=lambda r: {"ok": True}, db=db) is None
    assert gen.main(["a clay pot smashing"]) == 4
    assert "--install sfx" in capsys.readouterr().err
    assert not (tmp_path / "empty").exists()


def test_library_asks_the_generator_only_when_nothing_fits(machine, tmp_path):
    db = tmp_path / "c.sqlite"
    sl.index(db, [dict(id="pot", kind="sfx", duration=1., name="clay pot", tags=["clay"], quality=1.)])
    assert sl.select("clay pot", assess=lambda r: {"ok": True}, db=db, kind="sfx")["id"] == "pot" and machine["calls"] == 0
    row = sl.select("clay pot", assess=lambda r: {"ok": r["id"] != "pot"}, db=db, kind="sfx")
    assert row["source"] == "generated" and machine["calls"] == 1
    assert sl.select("clay pot", assess=lambda r: {"ok": False}, db=db, kind="sfx") is None
    machine["scores"] = [0.] * 4
    assert sl.select("tin roof", assess=lambda r: {"ok": True}, db=db, kind="sfx") is None


def test_bad_requests_are_refused(machine):
    for bad in (dict(text="the of"), dict(kind="speech"), dict(seconds=0), dict(seconds=31), dict(seed=-1)):
        with pytest.raises(ValueError):
            gen.make(**{"text": "a clay pot smashing", **bad})
    assert machine["calls"] == 0


def test_processor_by_default_and_nothing_that_does_not_fit(monkeypatch):
    def where(card=8, memory=9):
        found = {"devices": [dict(type="igpu", backend="vulkan", index=0, memory=dict(free_bytes=99e9)),
                             dict(type="gpu", backend="vulkan", index=1, memory=dict(free_bytes=card * 1024**3)),
                             dict(type="cpu", backend="cpu", index=0, memory=dict(free_bytes=memory * 1024**3))]}
        monkeypatch.setattr(gen.subprocess, "run", lambda *a, **k: type("R", (), {"stdout": "noise\n" + json.dumps(found)}))
        return gen.device("engine", gen.MODELS["sfx"]["need"], gen.MODELS["sfx"]["ram"])
    monkeypatch.delenv("SHORTS_SOUND_GPU", raising=False)
    assert where()[:2] == ["--backend", "cpu"]  # the card never without being asked
    monkeypatch.setenv("SHORTS_SOUND_GPU", "1")
    assert where() == ["--backend", "vulkan", "--device", "1"]
    assert where(card=3.5)[:2] == ["--backend", "cpu"]
    with pytest.raises(gen.NotInstalled, match="only 2.0 GB"):
        where(card=3.5, memory=2)


def test_download_is_checked(tmp_path, monkeypatch):
    def parts(url, size, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + ".part")
        part.write_bytes(b"not it")
        return part
    monkeypatch.setattr(gen, "_ranges", parts)
    with pytest.raises(ValueError, match="SHA-256"):
        gen._get(dict(sha256="0" * 64, size=6), "https://example.test/x", tmp_path / "x")
    assert not list(tmp_path.iterdir())


@pytest.mark.parametrize("name", list(foley.PHYSICS))
def test_physics_is_a_pure_function_of_scene_and_seed(name):
    event = {"type": name}
    a = foley.physics(event, 3)
    assert event == {"type": name} and a.dtype == np.float32 and np.isfinite(a).all()
    assert np.array_equal(a, foley.physics(event, 3)) and not np.array_equal(a, foley.physics(event, 4))
    assert .4 < np.abs(a).max() <= .5


def centroid(x):
    power = np.abs(np.fft.rfft(x)) ** 2
    return (power * np.fft.rfftfreq(len(x), 1 / SR)).sum() / power.sum()


def test_physics_follows_the_scene():
    def hit(**kw):
        return np.median([centroid(foley.physics(dict(dict(type="impact", bounces=0, room=0.), **kw), s)) for s in range(5)])
    assert hit(material="metal", size=.05, shape="plate") > 1.5 * hit(material="metal", size=.4, shape="plate")  # small is high
    assert hit(material="wood", speed=5) > hit(material="wood", speed=.3)  # hard is bright
    assert hit(material="cloth", size=.5, on="earth") < 500 < hit(material="glass", size=.08, shape="vessel", on="stone")
    assert hit(material="glass", size=.08, distance=60) < hit(material="glass", size=.08, distance=1)  # air eats the top
    bell = foley.physics(dict(type="impact", material="brass", on="brass", shape="vessel", size=.25, seconds=3., bounces=0), 0)
    knock = foley.physics(dict(type="impact", material="wood", size=.1, seconds=3., bounces=0), 0)

    def late(x):
        return (x[SR:] ** 2).sum() / (x ** 2).sum()
    assert late(bell) > 100 * late(knock)  # brass rings, wood does not


def test_physics_refuses_nonsense():
    for bad in (dict(type="laser"), dict(material="jelly"), dict(on="lava"), dict(size=0), dict(size=9), dict(speed=-1), dict(distance=float("nan")),
                dict(type="shatter", material="cloth")):
        with pytest.raises(ValueError):
            foley.physics(bad)


def test_foley_takes_need_no_model_but_pass_the_same_gate(tmp_path, monkeypatch):
    monkeypatch.setenv("SHORTS_SOUND_GEN", str(tmp_path / "gen"))
    monkeypatch.setattr(gen, "clap_scores", lambda text, files: [.3] * len(files))
    scene = dict(type="impact", material="brass", size=.027, shape="coin", speed=2., on="wood")
    row = gen.make("a coin dropping on a wooden table", seconds=1., event=scene)
    assert row["license"] == "CC0-1.0" and row["seed"] in range(4)
    monkeypatch.setattr(gen, "clap_scores", lambda text, files: [.1] * len(files))
    with pytest.raises(gen.NoPass):
        gen.make("a coin dropping on a wooden floor", seconds=1., event=scene)
