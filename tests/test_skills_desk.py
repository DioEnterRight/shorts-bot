"""The judging and making code as a buyer's film meets it: answers with a reason, numbers, sounds of its own, many films of one mood."""
import json
import re
import sys
from pathlib import Path

import pytest

from pipeline import director, film_judge, intended, judge_rules, maker_talk

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sz" / "ours" / "tools"))
import camera_plan  # noqa: E402
import one_draw  # noqa: E402
import sz_rules  # noqa: E402


@pytest.mark.parametrize(("said", "words", "want"), [("no: l3 and l9 sound like a school book", "YES_NO", "no"), ("none, all things are closed", "GAP_WORDS", "none"), ("gone: the hand is closed now", "EARLIER_WORDS", "gone"),
                                                     ("ok", "HAND_WORDS", "ok"), ("no: l3 is still stiff", "YES_NO", "no")])
def test_an_answer_with_its_reason_is_an_answer(said, words, want):
    assert judge_rules.closed(said, getattr(judge_rules, words)) == want


@pytest.mark.parametrize(("said", "words"), [("ok, but the thumb is missing", "HAND_WORDS"), ("gone: only the big one", "EARLIER_WORDS"), ("yes, except l4", "YES_NO"), ("no idea", "YES_NO"), ("okay-ish", "HAND_WORDS")])
def test_a_yes_with_a_but_stays_an_open_question(said, words):
    assert judge_rules.closed(said, getattr(judge_rules, words)) not in getattr(judge_rules, words)


@pytest.mark.parametrize(("line", "years"), [("He paid 2000 dollars.", 0), ("उसने 1500 रुपये दिए।", 0), ("In 1946 women voted.", 1), ("सन् 1975 लोग आए।", 1), ("वह 2010 में आया।", 1), ("It opened in 1963.", 1), ("१९७५ की बात है।", 1)])
def test_a_number_of_things_is_no_year(line, years):
    assert len(re.findall(sz_rules.YEAR_SAID, line)) == years


def test_the_years_of_a_story_are_read_from_its_dates_not_from_the_picture_size():
    assert director.YEAR.findall("1080 x 1920, 1500 rupees, 12/05/1923, 3.4.1951, in 1946 women voted, London, 1888") == ["1923", "1951", "1946", "1888"]


def test_the_danda_is_no_letter():
    assert intended._plain("कमरे में एक भूत था।").endswith("भूत था")


def test_every_part_is_asked_although_the_first_has_no_answer_yet():
    asked = []

    def one(j):
        asked.append(j)
        raise SystemExit(3)

    with pytest.raises(SystemExit):
        film_judge.every(one, list(range(21)))
    assert sorted(asked) == list(range(21))


def test_the_maker_is_looked_up_when_he_is_asked():
    assert maker_talk.talk.__defaults__ == (None,), "a maker bound at the start is never the one that studio.py puts in"


def test_seconds_in_a_picture_name_are_read():
    assert one_draw.times({"where": "g00_t30.90.jpg right hand"}, {}, 45.0) == [30.9]


def test_a_slip_in_the_camera_plan_is_a_hint_not_a_crash():
    lines = [{"id": "l1", "text": "a", "shows": []}, {"id": "l2", "text": "b", "shows": []}]
    assert camera_plan.problems({"places": [{"lines": ["l1", "l2"], "people": ["a", "b", "c"]}], "lines": [{"line": ["l1", "l2"], "side": 0, "size": "close"}]}, lines)


def test_the_approved_sounds_need_no_program_of_the_automation():
    src = (ROOT / "pipeline" / "sz_sound.py").read_text(encoding="utf-8")
    at = src.index("from .sound_library import reviewed_audio")
    assert src[:at].rstrip(" ").endswith("else:\n"), "loaded only where the automation's own library is read"
    left = json.loads((ROOT / "sz/ours/skills/left_out.json").read_text(encoding="utf-8"))
    assert "sound_library" in left["ours"]["pipeline/"]
