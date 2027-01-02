"""1f5 wired into the director: the plan reaches the maker, its fixes reach the verdict, and a passed final is remembered. Offline."""

import json

import pytest

from pipeline import director, variety
from tests.test_variety import example, story


@pytest.fixture
def ep(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(tmp_path / "vh.json"))
    monkeypatch.setenv("SZ_LOOK_HISTORY", str(tmp_path / "lh.json"))
    e = tmp_path / "my-film"
    e.mkdir()
    (e / "lines.json").write_text(json.dumps(example(0)), encoding="utf-8")
    return e


@pytest.mark.parametrize("lang", ["en", "hi"])
@pytest.mark.parametrize("step", director.ORDER)
def test_the_makers_brief_holds_the_plan_and_stays_under_the_cap(step, lang, monkeypatch, tmp_path):
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(tmp_path / "vh.json"))
    for i in range(6):
        plan = variety.plan_film(story(variety.NICHES[i]), i, lang, [])
        b = director.step_brief(step, lang, False, [{"what": "train"}], seed="x", niche=variety.NICHES[i], variety_plan=plan)
        assert "VARIETY PLAN OF THIS FILM" in b and len(b) <= 40000, (step, lang, len(b))
    assert "VARIETY PLAN" not in director.step_brief(step, lang, True)      # no plan: Claude's brief is as it was


def test_the_plan_replaces_the_twelve_line_template_but_not_the_word_count():
    s = {"niche": "heist", "lines": [{"id": f"l{i}", "text": "a b c"} for i in range(1, 15)], "plant": {"line": "l2", "object": "x"}}
    assert len(director.template_check(s)) == 3
    assert [f["what"].split(" script has ")[1][:8] for f in director.template_check(s, planned=True)] == ["42 words"]


def test_a_film_too_close_to_another_gets_a_named_fix(ep):
    variety.plan_episode(ep, "en", story=story())
    variety.remember("old", "en", {}, {"script": example(0)})
    ev = director.evidence(ep, "script", [{"stage": "story", "rule": "x", "ok": True}], 0, "free")
    got = {f["kind"] for f in director.machine_verdict(ev)["fixes"]}
    assert ev["variety"]["planned"] and "variety:same-angle" in got and "variety:same-prop" in got


def test_claudes_film_without_a_plan_is_judged_as_before(ep):
    assert "variety" not in director.evidence(ep, "script", [], 0, "claude")
    assert "variety:no-plan" in {f["kind"] for f in director.evidence(ep, "script", [], 0, "free")["variety"]["fixes"]}


def test_the_examples_a_free_writer_saw_rest(ep):
    plan = variety.plan_episode(ep, "en", story=story())
    _, who = director.write_step("script", "t", "en", primary="free", claude=None, free=lambda p: "ok" if "VARIETY PLAN" in p else "", niche="heist", variety_plan=plan)
    shown = json.loads(variety.history_path().read_text(encoding="utf-8"))["shown"]
    assert who == "free" and len(shown) == len(variety.BRIEF["script"])


def test_the_quality_judge_advises_and_stops_no_model(monkeypatch, tmp_path):
    from pipeline import judge_quality

    e = next(x for x in director.library() if x["id"] == "br_handlamp")
    monkeypatch.setattr(director, "MODELS", tmp_path)
    monkeypatch.setattr(director, "library", lambda: [e])
    monkeypatch.setattr(director, "model_rows", lambda mid: [])
    monkeypatch.setattr(director, "last_round", lambda mid: 1)
    monkeypatch.setattr(director, "hands_sha", lambda mid: "none")
    monkeypatch.setattr(director, "dress", lambda pk, out: pk)
    monkeypatch.setattr(director, "judge", lambda *a, **k: {"verdict": "pass", "fixes": [], "judge": "claude"})
    low = {"ok": False, "ours": 2.4, "refs": 3.6, "pictures": {"t0.jpg": 2.1}, "below": ["shape"], "weakest": ["t0.jpg: body: a bare box -> round it"]}
    out = director.model_pass("br_handlamp", quality=lambda pics: low)
    assert out["verdict"] == "pass" and not out["fixes"] and [f["kind"] for f in out["advice"]] == ["quality:level", "quality:weakest"] and out["quality"] == low
    assert director.model_pass("br_handlamp", quality=lambda pics: {"ok": True})["verdict"] == "pass"
    assert not judge_quality.fixes({"ok": True})


def test_a_structure_with_its_own_form_brings_its_own_word_count_and_example(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(tmp_path / "vh.json"))
    monkeypatch.setenv("SZ_LOOK_HISTORY", str(tmp_path / "lh.json"))
    s = json.loads((variety.OURS / "examples" / "hi_kahani.json").read_text(encoding="utf-8"))["examples"][0]["script"]
    e = tmp_path / "my-kahani"
    e.mkdir()
    plan = variety.plan_episode(e, "hi", story={"niche": "business", "mood": ["playful"]}, structure="desi_jugaad")
    (e / "lines.json").write_text(json.dumps(s), encoding="utf-8")
    ev = director.evidence(e, "script", [{"stage": "story", "rule": "x", "ok": True}], 0, "free")
    assert not [f for f in director.machine_verdict(ev)["fixes"] if f["kind"] == "work:example" or f["kind"].startswith("variety:off-plan-structure")]
    assert director.template_check(s, "hi", True) and not director.template_check(s, "hi", True, ev["variety"]["words"])
    b = director.step_brief("script", "hi", False, seed="x", niche="business", variety_plan=plan)
    assert "ONE WHOLE SCRIPT IN THIS FORM" in b and "READY SCRIPT TEMPLATES" not in b and len(b) <= 40000
    pk = director.step_packet(e, "script", ev, {"verdict": "pass", "fixes": []})
    assert any("translated from English" in r for r in pk["variety"])


def test_the_keyword_menu_reaches_every_maker_and_only_the_picked_ones_reach_the_judge():
    for lang in ("en", "hi"):
        for claude in (True, False):
            assert "MODEL KEYWORDS, a menu" in director.step_brief("look", lang, claude) and "MODEL KEYWORDS" not in director.step_brief("script", lang, claude)
    e = {"type": "wall clock", "tags": {}, "keywords": [{"k": "clearcoat", "where": "the case"}]}
    assert any("clearcoat (the case)" in q for q in director.model_questions(e)) and len(director.model_questions(e)) == 6 and len(director.model_questions({"tags": {}})) == 4


def test_a_shop_whose_bottle_cannot_be_loaded_alone_does_not_pass(monkeypatch):
    shop = {"id": "shop", "place": True, "tags": {}, "module": "none.js", "demo": "m=shop", "items": [{"name": "milk bottle", "id": "milk_bottle"}]}
    monkeypatch.setattr(director, "library", lambda: [shop])
    row = next(r for r in director.model_rows("shop") if r["rule"] == "items")
    assert not row["ok"] and "milk_bottle is not in the library" in row["detail"] and any("milk bottle" in q for q in director.model_questions(shop))
