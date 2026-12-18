"""English direction should change the performance without changing the actor or the script."""
import json

import numpy as np
import pytest
import soundfile as sf

from pipeline import narration as n, sz_voice as v, voice


def script(theme):
    return {"theme": theme, "twist": {"line": "b"}, "lines": [
        {"id": "a", "text": "In 1963, it vanished."},
        {"id": "b", "text": "Only the bell remained.", "emphasis": "bell"},
        {"id": "c", "text": "Then it rang."},
        {"id": "d", "text": "Follow for more.", "outro": True}]}


def test_direction_follows_theme_and_turn_without_rewriting():
    spec = script("heist")
    before = json.dumps(spec)
    mystery = n.plan(spec)
    assert json.dumps(spec) == before
    assert [d["beat"] for d in mystery] == ["hook", "turn", "payoff", "outro"]
    assert mystery[1]["gap"] > mystery[2]["gap"]
    assert mystery[1]["gain_db"] < mystery[0]["gain_db"]
    action = n.plan(script("cricket"))
    assert action[0]["rate"] == 1. > n.plan(script("family"))[0]["rate"]
    assert action[0]["controls"]["exaggeration"] > action[1]["controls"]["exaggeration"]
    assert action[0]["controls"]["cfg_weight"] < action[1]["controls"]["cfg_weight"]
    assert n.plan(script("comedy"))[2]["controls"] != mystery[2]["controls"]
    assert n.plan(script("grief"))[0]["controls"]["exaggeration"] < mystery[0]["controls"]["exaggeration"]


def test_mood_pause_and_scene_overrides():
    spec = script("story")
    spec["mood"] = ["playful"]
    spec["lines"][1]["style"] = "reflective"
    spec["pauses"] = {"b": .62}
    d = n.plan(spec)
    assert d[0]["style"] == "playful"
    assert d[1]["style"] == "reflective" and d[1]["gap"] == .62
    assert d[1]["emphasis"] == "bell"


def test_missing_words_and_numbers():
    assert n.complete("In nineteen sixty-three.", [(0, 1, "In"), (1, 2, "1963.")])
    assert not n.complete("The battery lit the red one.", [(0, 1, "The battery lit the red.")])
    assert not n.complete("They walked off into the night.", [(0, 1, "They walked into the night.")])
    assert not n.complete("Almost.", [])


def test_gain_is_local_to_the_focus_word():
    x = np.ones(v.SR, dtype="float32") * .05
    marks = [(.05, .25, "one"), (.45, .65, "bell"), (.82, .95, "rang")]
    y, _ = n.perform(x, marks, dict(rate=1., beat="build", emphasis="bell"))
    assert y[v.SR//2] > y[v.SR//8] * 1.1
    assert y[int(.90 * v.SR)] == pytest.approx(.05)


def test_breath_uses_only_quiet_sentence_breaks_and_moves_following_marks():
    x = np.full(v.SR, .1, dtype="float32")
    marks = [(0, .16, "We"), (.16, .35, "waited."), (.64, .78, "He"), (.78, 1, "came.")]
    direction = dict(rate=1., beat="build", emphasis="", style="warm")
    # A timestamp gap alone must never split a sustained sound.
    baseline = n.perform(x, marks, dict(direction, style="action"))[0]
    np.testing.assert_array_equal(n.perform(x, marks, direction)[0], baseline)
    x[round(.4*v.SR):round(.6*v.SR)] = 0
    y, shifted = n.perform(x, marks, direction)
    extra = len(y) - len(baseline)
    assert 0 < extra <= v.SR // 2
    assert shifted[:2] == marks[:2]
    for (a, b, w), (start, end, word) in zip(shifted[2:], marks[2:], strict=True):
        assert (a, b) == pytest.approx((start + extra/v.SR, end + extra/v.SR))
        assert w == word
    np.testing.assert_array_equal(y[-v.SR//3:], baseline[-v.SR//3:])
    assert len(n.perform(x, marks, dict(direction, style="action"))[0]) == len(baseline)
    assert len(n.perform(x, marks, dict(direction, beat="outro"))[0]) == len(baseline)
    assert len(n.sentence_pause(x, [marks[0], (.16, .35, "waited,"), marks[2], marks[3]])[0]) == len(x)
    assert len(n.sentence_pause(x, marks[1:3])[0]) == len(x)


def test_retry_bad_lines_only_and_never_switch_actor(monkeypatch, tmp_path):
    spec = {"lines": [{"id": "a", "text": "Red one."}, {"id": "b", "text": "Miles away."}]}
    f = tmp_path / "take.wav"
    sf.write(f, np.ones(v.SR) * .1, v.SR)
    attempts = []
    monkeypatch.setattr(n, "load", lambda _: {"sha256": "one-actor"})

    def takes(path, cfg, texts, instructions, attempt):
        attempts.append((texts, cfg["sha256"]))
        return [f] * len(texts)

    monkeypatch.setattr(n, "takes", takes)
    monkeypatch.setattr(n, "transcribe", lambda cfg, fs: [[(0, .9, "Red one")], [(0, .9, "Miles")]] if len(fs) == 2 else [[(0, .9, "Miles away")]])
    audio, plan, actor = n.record(tmp_path, spec)
    assert actor == "one-actor" and len(audio) == 2
    assert attempts == [(["Red one.", "Miles away."], actor), (["Miles away."], actor)]
    assert [d["take"] for d in plan] == [1, 2]
    monkeypatch.setattr(n, "transcribe", lambda cfg, fs: [[] for _ in fs])
    with pytest.raises(RuntimeError, match="Unverified"):
        n.record(tmp_path, spec)


def test_changed_actor_refused(tmp_path):
    f = tmp_path / "actor"
    f.write_bytes(b"changed")
    config = tmp_path / "english.json"
    config.write_text(json.dumps({"actor": str(f), "sha256": "wrong"}))
    with pytest.raises(ValueError, match="identity changed"):
        n.load(config)


def test_daily_and_episode_share_timing_and_voice(monkeypatch, tmp_path):
    monkeypatch.setattr(n, "profile", lambda: tmp_path)
    seen = []

    def render(path, spec):
        seen.append(spec)
        samples = np.sin(np.arange(v.SR) * .1).astype("float32")
        marks = [(.02, .3, "One"), (.32, .55, "red"), (.56, .93, "bell.")]
        return [(samples, marks)] * 2, n.plan(spec), "actor1"

    monkeypatch.setattr(n, "record", render)
    scene = {"line": "One red bell."}
    path, timeline, seconds, engine = n.daily({"theme": "mystery", "scenes": [scene, dict(scene, outro=True)]}, tmp_path)
    assert engine == "narrator" and sf.info(path).samplerate == voice.SR
    assert timeline[1]["outro"] and timeline[1]["end"] < seconds
    assert seen[0]["theme"] == "mystery"
    report = json.loads((tmp_path / "narration/audio/voice.json").read_text())
    assert report["clone"] == "actor1" and set(report["engines"].values()) == {"narrator"}
    assert report["settings"]["narrator"]["direction"]["l1"]["style"] == "mystery"
    assert "actor1" not in str(timeline)


def test_long_outro_protects_last_word_and_caption_time():
    t = np.arange(35 * v.SR // 10) / v.SR
    x = (.1 * np.sin(2 * np.pi * 400 * t)).astype("float32")
    direction = {"rate": 1., "beat": "outro", "emphasis": ""}
    y, marks = n.perform(x, [(3.1, 3.45, "today")], direction)
    assert 1. < direction["rate"] <= 1.14
    assert 3.1 < len(y) / v.SR < 3.35
    assert 0 < marks[0][0] < marks[0][1] <= len(y) / v.SR
    assert np.max(abs(y[round(marks[0][0] * v.SR):])) > .07


def test_snapshot_of_local_actor_never_replaces_hindi(tmp_path, monkeypatch):
    (tmp_path / "lines.json").write_text(json.dumps({"lang": "hi", "lines": [{"id": "l1", "text": "एक दो तीन"}]}))
    monkeypatch.setattr(n, "profile", lambda: pytest.fail("Hindi must not access an English speaker"))
    monkeypatch.setattr(v, "speak", lambda *args: ([(np.ones(v.SR, dtype="float32") * .1, [(0., .9, "एक दो तीन")])], ["gemini"]))
    assert v.make(tmp_path)["clone"] is None
