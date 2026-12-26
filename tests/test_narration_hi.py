"""Hindi direction: every part told differently, the limits held, nothing random, production untouched."""
import inspect
import json
from pathlib import Path

import numpy as np
import pytest

from pipeline import narration_hi as h
from pipeline.sz_voice import SR

ROOT = Path(__file__).resolve().parents[1]


def script(**more):
    text = ["एक दुकान में सुबह हुई।", "मालिक ने ताला खोला।", "अंदर बिल्ली बैठी थी।", "उसने गल्ला गिन लिया था।", "पैसे पूरे थे।", "बिल्ली ने रसीद माँगी।"]
    return {"twist": {"line": "l4"}, "lines": [{"id": f"l{i + 1}", "text": t} for i, t in enumerate(text)]} | more


def voice(seconds=1.6, hz=130., depth=2., sr=SR):
    """A voice-like tone: harmonics whose pitch swings by `depth` semitones."""
    t = np.arange(int(seconds * sr)) / sr
    f = hz * 2 ** (depth * np.sin(2 * np.pi * 1.5 * t) / 12)
    phase = 2 * np.pi * np.cumsum(f) / sr
    return (sum(np.sin(k * phase) / k for k in range(1, 12)) * .12).astype(np.float32)


def test_every_part_gets_its_own_direction():
    spec = script()
    before = json.dumps(spec)
    ds = h.plan(spec)
    assert json.dumps(spec) == before
    assert [d["beat"] for d in ds] == ["hook", "build", "build", "turn", "payoff", "joke"]
    by = {d["beat"]: d for d in ds}
    assert by["build"]["tempo"] > by["joke"]["tempo"] > by["turn"]["tempo"]
    assert ds[2]["gap"] < by["turn"]["gap"] < by["joke"]["gap"]
    assert by["payoff"]["height"] > by["build"]["height"]
    assert ds == h.plan(spec)


def test_own_beats_pauses_and_outro_win():
    spec = script(pauses={"l3": .9})
    spec["lines"][1]["beat"] = "joke"
    spec["lines"][5]["outro"] = True
    ds = h.plan(spec)
    assert ds[1]["beat"] == "joke" and ds[2]["gap"] == .9
    assert [d["beat"] for d in ds[4:]] == ["payoff", "outro"]
    assert list(h.pauses(spec, ds)) == ["l2", "l3", "l4", "l5", "l6"]
    with pytest.raises(ValueError):
        h.plan(script(pauses={"l2": -1}))


def test_a_story_without_a_twist_still_ends_on_its_payoff():
    spec = script()
    del spec["twist"]
    assert [d["beat"] for d in h.plan(spec)] == ["hook"] + ["build"] * 4 + ["payoff"]


def test_no_part_is_told_sadly():
    for beat, (tempo, _, _, height, wide, level, expression, _) in h.BEATS.items():
        assert tempo >= .92 and height >= -1 and wide >= 1 and level >= -.5 and expression >= .6, beat
    assert "never sad" in h.GEMINI_STYLE and h.GEMINI_STYLE.isascii()


@pytest.mark.parametrize("pace,spread", [(2., .5), (5.65, 4.8), (12., 9.), (1., 0.)])
def test_limits_hold_for_any_voice(pace, spread):
    for d in h.fit(h.plan(script()), dict(pace=pace, spread=spread)):
        assert 1 - h.TEMPO_MAX <= d["tempo"] <= 1 + h.TEMPO_MAX and 1 <= d["range"] <= h.RANGE_MAX
    f = np.where(np.arange(300) % 50 < 40, 130 * 2 ** (np.sin(np.arange(300) / 9) * 14 / 12), np.nan)
    for height in (-5., 0., 5.):
        s = h.shift(f, height, 9.)
        assert np.abs(s).max() <= h.SHIFT_MAX and np.abs(np.diff(s)).max() < .8
    assert np.abs(h.shift(np.full(20, np.nan), 9., 1.)).max() <= h.SHIFT_MAX


def test_a_lively_voice_is_neither_flattened_nor_widened():
    assert {d["range"] for d in h.fit(h.plan(script()), dict(pace=5.65, spread=9.))} == {1}


def test_a_neutral_direction_changes_nothing():
    x, marks = voice(), [(0., .5, "a")]
    y, m = h.perform(x, marks, dict(tempo=1., height=0., range=1., level=0.))
    assert y is x and m is marks


def test_too_much_tempo_is_refused():
    with pytest.raises(ValueError):
        h.perform(voice(), None, dict(tempo=1.2, height=0., range=1., level=0.))


def test_perform_moves_pitch_time_and_level_as_told():
    x = voice()
    d = dict(tempo=.95, height=1., range=1.25, level=-1.)
    y, m = h.perform(x, [(0., 1.6, "a")], d)
    assert len(y) == round(len(x) / .95) and m[0][1] == pytest.approx(1.6 / .95)
    f, g = h.pitch(x), h.pitch(y)
    st = lambda p: 12 * np.log2(p[np.isfinite(p)])
    assert np.median(st(g)) - np.median(st(f)) == pytest.approx(1., abs=.35)
    assert 1.1 < np.std(st(g)) / np.std(st(f)) < 1.4
    assert np.array_equal(y, h.perform(x, None, d)[0])


def test_pitch_and_pace_are_read_right():
    f = h.pitch(voice(hz=200., depth=0.))
    assert np.nanmedian(f) == pytest.approx(200, rel=.02)
    assert not np.isfinite(h.pitch(np.zeros(SR, np.float32))).any()
    assert [h.syllables(w) for w in ("घर", "कहानी", "दुकान", "ने", "क्या")] == [1, 3, 2, 1, 1]
    x = np.concatenate([voice(1.), np.zeros(SR // 2, np.float32), voice(1.)])
    assert h.talking(x) == pytest.approx(2., abs=.06)


def test_production_does_not_use_it_yet():
    for p in (ROOT / "pipeline").glob("*.py"):
        assert p.name == "narration_hi.py" or "narration_hi" not in p.read_text(encoding="utf-8"), p.name
    assert "random" not in inspect.getsource(h).replace("Nothing random", "").replace("nothing random", "")
    hi = json.loads((ROOT / "sz/ours/sound/voices.json").read_text(encoding="utf-8"))["hi"]
    assert hi["order"][0] == "gemini"


def test_moving_the_periods_leaves_no_dips():
    x = voice()
    loud = lambda z: np.sqrt(np.convolve(z.astype(float) ** 2, np.ones(1440) / 1440, "same")[2400:-2400:480])
    y, _ = h.perform(x, None, dict(tempo=1.07, height=.9, range=1.2, level=0.))
    assert np.isfinite(y).all() and np.abs(20 * np.log10(loud(y) / np.median(loud(y)))).max() < 1.5


def test_the_gap_heard_is_the_gap_directed():
    spec = script(pauses={"l3": .9})
    ds = h.plan(spec)
    x = np.concatenate([np.zeros(int(.04 * SR), np.float32), voice(.8), np.zeros(int(.1 * SR), np.float32)])
    p = h.pauses(spec, ds, [x] * 6)
    assert p["l4"] == pytest.approx(ds[3]["gap"] - .14, abs=.03)
    assert p["l2"] == pytest.approx(ds[1]["gap"] - .14, abs=.03) and p["l3"] == .9
