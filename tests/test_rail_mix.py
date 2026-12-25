"""Regression tests for the train proof. These run without rendering or downloading assets."""
import json

import numpy as np
import pytest

from sz.ours.tools import rail_mix as rail


def fixture(ep, lang):
    (ep / "audio").mkdir()
    (ep / "audio/voice.json").write_text(json.dumps({"lang": lang}))
    timeline = {"words": [{"w": "x", "t0": i / 4} for i in range(115)]}
    for i, w in [(15, "glove"), (22, "lit"), (32, "driver"), (107, "fingerprints.")]:
        timeline["words"][i]["w"] = w
    (ep / "timeline.json").write_text(json.dumps(timeline))
    return timeline


def test_picture_clock_does_not_use_hindi_word_indices(tmp_path):
    tl = fixture(tmp_path, "hi")
    with pytest.raises(ValueError, match="picture timeline"):
        rail.picture_clock(tmp_path)
    tl["words"][22]["t0"] = 5.62
    (tmp_path / "picture_timeline.json").write_text(json.dumps(tl))
    clock, narration = rail.picture_clock(tmp_path)
    assert narration["words"][22]["t0"] == 5.5
    assert (171, "relay closes", "metal_03", -16) in rail.contacts(clock)


def test_changed_edit_rejected(tmp_path):
    tl = fixture(tmp_path, "en")
    times, _ = rail.picture_clock(tmp_path)
    assert len(rail.contacts(times)) == 12
    assert all(k not in ("boom", "riser", "whoosh") for _, _, k, _ in rail.contacts(times))
    tl["words"][22]["w"] = "elsewhere"
    (tmp_path / "timeline.json").write_text(json.dumps(tl))
    with pytest.raises(ValueError, match="Unexpected edit"):
        rail.picture_clock(tmp_path)


def test_score_leaves_reveal_quiet_and_speech_keeps_its_length():
    t = np.arange(110) * .14
    score = rail.underscore(16 * rail.SR, t)
    assert np.max(abs(score)) > 0
    assert not score[13*rail.SR:14*rail.SR].any()
    y = np.sin(2*np.pi*135*np.arange(rail.SR)/rail.SR)*.17
    result = rail.clean_english(y)
    assert result.shape == y.shape and np.corrcoef(y, result)[0,1] > .75
