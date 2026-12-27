"""The story craft is advice: the maker reads the menu, the judges answer in words, and nothing in it can fail a film."""

import json
import re

import numpy as np
import pytest

from pipeline import director, judge_rules, story_craft, sz_make, sz_voice


def test_the_judges_answers_never_touch_the_verdict():
    pk = {"files": [], "grips": [], "craft": story_craft.rows("script")}
    text = judge_rules.ask(pk) + judge_rules.form(pk)
    assert "c1. " in text and '"craft"' in text and "never change the verdict" in text
    for said in ({}, {"c1": "no odd act at all, dull"}, "nonsense"):
        assert judge_rules.settle({"verdict": "pass", "craft": said}, pk)["verdict"] == "pass"


def test_the_maker_reads_the_menu_and_the_thoughts_of_the_step_before(tmp_path, monkeypatch):
    ep = tmp_path / "ws" / "episodes" / "x"
    ep.mkdir(parents=True)
    (ep / "lines.json").write_text("{}", encoding="utf-8")
    monkeypatch.setattr(sz_make, "camera_tips", lambda *a: [])
    director.write_record(ep, "script", {"verdict": "pass", "judge": "claude", "fixes": [], "answer": {"craft": {"c3": "the lamp, as decoration"}}}, "f")
    t = sz_make.picture_task(ep, "look", {"facts": ["a"], "lang": "en"}, "BRIEF")
    assert "follows the action" in t and "the lamp, as decoration" in t and "model_at" in t


def test_no_word_of_a_reference_is_in_the_menu():
    text = " ".join((story_craft.SCRIPT, story_craft.VOICE, story_craft.CAMERA, json.dumps(story_craft.QUESTIONS))).lower()
    assert not re.search(r"lighthouse|bomber|shell|straw|smuggl|gravel|ball and chain|prisoner", text) and "template" in text and "must" not in re.findall(r"\b(?:quota|at least \d+)\b", text)


@pytest.mark.parametrize("feel", story_craft.FEEL)
def test_a_feeling_changes_the_line_a_little(feel):
    x = np.sin(np.arange(sz_voice.SR) * 2 * np.pi * 200 / sz_voice.SR).astype(np.float32) * .2
    y, (quick, _) = sz_voice.felt(x, feel), story_craft.FEEL[feel]
    assert story_craft.feeling(f"{feel} short")[0] == pytest.approx(1 + .6 * (quick - 1)) and story_craft.feeling(f"{feel} long")[2] > 0 == story_craft.feeling(feel)[2]
    assert abs(len(y) - len(x) / quick) <= 1 and abs(20 * np.log10(np.sqrt((y[2000:-2000] ** 2).mean() / (x[2000:-2000] ** 2).mean()))) < 1
    assert sz_voice.speed_of({"feel": feel}) == quick and sz_voice.speed_of({"feel": "furious"}) == 1
