"""Is a model built as well as the pack's own (pipeline/judge_quality.py)? Offline. The recorded numbers are Claude's real blind answers of 24 December 2026."""

import json
from pathlib import Path

import pytest
from PIL import Image

from pipeline import judge_quality as jq

REC = json.loads((Path(__file__).parent / "fixtures" / "judge_quality" / "scores.json").read_text(encoding="utf-8"))
MUST_FAIL = [("place", "ours groA"), ("place", "ours groB"), ("prop", "ours clock"), ("prop", "ours lamp")]
PACK = [("place", n) for n in ("pack kitchen", "pack cab", "pack office")] + [("prop", n) for n in ("pack coffee", "pack vault", "pack bicycle", "pack crate")]


def level(kind, name):
    rounds = [r for k, _, r in REC if k == kind]
    every = list(rounds[0])
    return jq.verdict(rounds, [n for n in every if n.startswith(name)], [n for n in every if n.startswith("pack") and not n.startswith(name)], kind == "place")


@pytest.mark.parametrize("kind, name", MUST_FAIL)
def test_the_stiff_models_are_refused(kind, name):
    res = level(kind, name)
    assert not res["ok"] and jq.fixes(res)[0]["kind"] == "quality:level" and jq.fixes(res)[1]["kind"] == "quality:weakest"


@pytest.mark.parametrize("kind, name", PACK)
def test_the_packs_own_models_pass(kind, name):
    res = level(kind, name)
    assert res["ok"] and jq.fixes(res) == [], res


@pytest.fixture
def pics(tmp_path):
    for n in ("ours_a", "ours_b", "ref_a"):
        Image.new("RGB", (40, 60), (200, 0, 0) if n[0] == "o" else (0, 0, 200)).save(tmp_path / f"{n}.jpg")
    return tmp_path


def side(f):
    r, _, b = Image.open(f).getpixel((5, 5))
    return "our" if r > b else "ref"


def judge(levels, seen=None):
    def call(prompt, files):
        if seen is not None:
            seen.append((prompt, [Path(f).name for f in files]))
        return "Here: " + json.dumps({Path(f).name: {**{k: levels[side(f)] for k in jq.KEYS}, "weakest": "base: bare -> add a plinth"} for f in files})
    return call


def test_the_judge_never_learns_which_picture_is_ours(pics):
    seen = []
    ours, ref = [pics / "ours_a.jpg", pics / "ours_b.jpg"], [pics / "ref_a.jpg"]
    assert jq.check(ours, True, judge({"our": 4, "ref": 4}, seen), ref)["ok"] and not jq.check(ours, True, judge({"our": 2, "ref": 4}), ref)["ok"]
    assert len(seen) == 2 and all("ours" not in p and "ref_a" not in p and sorted(n) == ["p01.jpg", "p02.jpg", "p03.jpg"] for p, n in seen)


def test_a_score_near_the_line_is_asked_twice_as_often(pics):
    for level, calls in ((4, 2), (1, 2), (2.7, 4), (2.5, 4)):
        seen = []
        res = jq.check([pics / "ours_a.jpg"], True, judge({"our": level, "ref": 4}, seen), [pics / "ref_a.jpg"])
        assert len(seen) == calls and res["ok"] == (level >= jq.FLOOR), level


def test_no_full_answer_is_never_a_pass(pics):
    calls = []
    res = jq.check([pics / "ours_a.jpg"], True, lambda p, f: calls.append(1) or '{"p01.jpg": {"design": 5}}', [pics / "ref_a.jpg"])
    assert not res["ok"] and len(calls) == 3 and jq.fixes(res)[0]["kind"] == "quality:unanswered"
    assert not jq.check([], True, None, [pics / "ref_a.jpg"])["ok"]
    assert jq.score_round([pics / "ours_a.jpg"], [pics / "ref_a.jpg"], lambda p, f: json.dumps({Path(x).name: dict.fromkeys(jq.KEYS, 9) for x in f}), "s") == {}


def test_the_references_are_there():
    assert len(list(jq.REFS.glob("place/*.jpg"))) >= 3 and len(list(jq.REFS.glob("prop/*.jpg"))) >= 3


def pair(winner, by, seen=None):
    def call(prompt, files):
        sides = {Path(f).stem: side(f) for f in files}
        if seen is not None:
            seen.append(next(k for k, v in sides.items() if v == "our"))
        return json.dumps({"better": next((k for k, v in sides.items() if v == winner), "equal"), "by": by, "gaps": ["door: flat -> add panels", "b", "c", "d"]})
    return call


def test_our_picture_against_the_one_the_owner_wants(pics):
    a, b, seen = pics / "ours_a.jpg", pics / "ref_a.jpg", []
    res = jq.reaches(a, b, pair("ref", "clear", seen))
    assert not res["ok"] and sorted(seen) == ["A", "B"] and len(res["gaps"]) == 3      # asked both ways round: the place of the picture decides nothing
    assert jq.target_fixes(res, "ours_a.jpg")[0]["fix"] == "add panels"
    assert jq.reaches(a, b, pair("ref", "slight"))["ok"] and jq.reaches(a, b, pair("our", "clear"))["ok"] and jq.reaches(a, b, pair("none", "equal"))["ok"]
    assert not jq.reaches(a, b, lambda p, f: "no idea")["ok"]
