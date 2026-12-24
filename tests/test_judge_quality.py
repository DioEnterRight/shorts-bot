"""Is a model built as well as the pack's own (pipeline/judge_quality.py)? Offline. The recorded numbers are Claude's real blind answers of 24 December 2026."""

import json
from pathlib import Path

import pytest

from pipeline import judge_quality as jq

REC = json.loads((Path(__file__).parent / "fixtures" / "judge_quality" / "scores.json").read_text(encoding="utf-8"))
REFS = ["cab", "coffee_pot", "kitchen", "office", "vault_door"]
OURS = {"grocery1": 5, "grocery2": 4, "clock": 4}


def rounds(name):
    return [r for n, _, r in REC if n == name]


@pytest.mark.parametrize("name", OURS)
def test_the_stiff_models_dio_refused_are_refused(name):
    files = [f"{name}_{i}" for i in range(OURS[name])]
    res = jq.verdict(rounds(name), files, REFS)
    assert not res["ok"] and jq.fixes(res)[0]["kind"] == "quality:level" and len(jq.fixes(res)) == 4


@pytest.mark.parametrize("name", OURS)
@pytest.mark.parametrize("ref", REFS)
def test_every_model_of_the_pack_passes_beside_the_others(name, ref):
    res = jq.verdict(rounds(name), [ref], [r for r in REFS if r != ref])
    assert res["ok"] and jq.fixes(res) == [], res


@pytest.fixture
def pics(tmp_path):
    for n in ("ours_a", "ours_b", "ref_a"):
        (tmp_path / f"{n}.jpg").write_bytes(n.encode())
    return tmp_path


def judge(levels, seen=None):
    def call(prompt, files):
        if seen is not None:
            seen.append((prompt, [Path(f).name for f in files]))
        return "Here: " + json.dumps({Path(f).name: {**{k: levels[Path(f).read_bytes().decode()[:3]] for k in jq.KEYS}, "weakest": "base: bare -> add a plinth"} for f in files})
    return call


def test_the_judge_never_learns_which_picture_is_ours(pics):
    seen = []
    ours, ref = [pics / "ours_a.jpg", pics / "ours_b.jpg"], [pics / "ref_a.jpg"]
    assert jq.check(ours, judge({"our": 4, "ref": 4}, seen), ref)["ok"] and not jq.check(ours, judge({"our": 2, "ref": 4}), ref)["ok"]
    assert len(seen) == 2 and all("ours" not in p and "ref_a" not in p and sorted(n) == ["p01.jpg", "p02.jpg", "p03.jpg"] for p, n in seen)


def test_no_full_answer_is_never_a_pass(pics):
    calls = []
    res = jq.check([pics / "ours_a.jpg"], lambda p, f: calls.append(1) or '{"p01.jpg": {"design": 5}}', [pics / "ref_a.jpg"])
    assert not res["ok"] and len(calls) == 3 and jq.fixes(res)[0]["kind"] == "quality:unanswered"
    assert not jq.check([], None, [pics / "ref_a.jpg"])["ok"]
    assert jq.score_round([pics / "ours_a.jpg"], [pics / "ref_a.jpg"], lambda p, f: json.dumps({Path(x).name: dict.fromkeys(jq.KEYS, 9) for x in f}), "s") == {}


def test_the_references_are_there():
    assert len(list(jq.REFS.glob("*.jpg"))) == 5
