"""Story variants (pipeline/variants.py + channels/<lang>/profiles/variants.json): library shape, rotation, the code
checks on an idea's picks, and the prompts they reach. Offline."""

import json
import re

import pytest

from pipeline import brain, ideas, languages, variants

HOOK_TYPES = {"paradox", "why", "how", "what_if", "myth_busting", "story"}
MOODS = {"mystery", "upbeat", "dramatic", "calm", "tense"}


@pytest.fixture
def lps(cfg):
    return {c: languages.profile(cfg, c) for c in ("en", "hi")}


def _idea(**kw):
    base = {"canonical_en": "Why do casinos have no clocks?", "hook": "h", "payoff": "p", "fact_status": "documented", "category": "psychology"}
    return {**base, **kw}


def _first(offered, cat="psychology"):
    """per axis the first offered id that fits the category"""
    return {axis: next(e["id"] for e in offered[axis] if "any" in e["fit"] or cat in e["fit"]) for axis in variants.AXES}


@pytest.mark.parametrize("code", ["en", "hi"])
def test_library_shape(lps, code):
    lib = variants.load(lps[code])
    assert lib, f"{code}: no variants.json"
    cats = set(lib["categories"])
    for axis in variants.AXES:
        entries = lib["axes"][axis]
        ids = [e["id"] for e in entries]
        assert len(ids) == len(set(ids)) and len(ids) >= 9, (code, axis)  # many variants, no duplicate ids
        assert lib["defaults"][axis] in ids
        assert any("any" in e["fit"] for e in entries)  # every category always has an option
        for e in entries:
            assert e["use_when"] and e["not_when"] and e["how"], (code, axis, e["id"])
            assert set(e["fit"]) <= cats | {"any"}, (code, axis, e["id"])
            assert re.fullmatch(r"[a-z_]+", e["id"])
            if axis == "hook":
                assert e["hook_type"] in HOOK_TYPES
            if axis == "tone":
                assert e["mood"] in MOODS
            assert e.get("staple", False) in (True, False)


def test_english_library_has_no_hindi_look(lps):
    text = json.dumps(variants.load(lps["en"]), ensure_ascii=False)
    assert not re.search(r"[ऀ-ॿ₹]", text) and "kurta" not in text.lower()


def test_offer_rotates_least_recently_used_first(lps):
    lp = lps["en"]
    fresh = variants.offer(lp, {"videos": []})
    assert all(len(fresh[a]) == variants.OFFER[a] for a in variants.AXES)
    used = _first(fresh)
    history = {"videos": [{"language": "en", "variants": used}] + [{"language": "hi", "variants": {}}]}
    later = variants.offer(lp, history)
    for axis in variants.AXES:
        ids = [e["id"] for e in later[axis]]
        assert used[axis] not in ids or ids[-1] == used[axis]  # just used -> back of the line
        assert any("any" in e["fit"] for e in later[axis])


def test_problems_and_repair(lps):
    lp = lps["en"]
    offered = variants.offer(lp, {"videos": []})
    good = _idea(variants=_first(offered))
    assert variants.problems(good, lp, offered) == [] and variants.repair(good, lp, offered) == []
    assert 'no "variants"' in variants.problems(_idea(), lp, offered)[0]
    bad = _idea(variants={**_first(offered), "hook": "made_up"})
    assert "made_up" in variants.problems(bad, lp, offered)[0]
    # an id that exists but does not fit the category is caught
    misfit = _idea(category="true_crime", variants={**_first(offered, "true_crime"), "perspective": "you_are_there"})
    assert any("does not fit" in p for p in variants.problems(misfit, lp))
    # legend endings only for legends
    legend = _idea(category="weird_history", variants={**_first(offered, "weird_history"), "ending": "legend_says"})
    assert any("fact_status" in p for p in variants.problems(legend, lp))
    assert not any("fact_status" in p for p in variants.problems({**legend, "fact_status": "legend"}, lp))
    # repair swaps only the bad axis and keeps the good picks
    keep = dict(misfit["variants"])
    swaps = variants.repair(misfit, lp, offered)
    assert len(swaps) == 1 and swaps[0].startswith("perspective") and variants.problems(misfit, lp, offered) == []
    assert all(misfit["variants"][a] == keep[a] for a in variants.AXES if a != "perspective")
    # an old backlog idea keeps its written hook form (hook_type) and gets the defaults elsewhere
    old = _idea(category="money_explained", hook_type="why")
    variants.repair(old, lp, offered, strict=False)
    lib = variants.load(lp)
    assert variants.problems(old, lp) == [] and old["hook_type"] == "why"
    assert old["variants"]["perspective"] == lib["defaults"]["perspective"]


def test_generate_fixes_a_bad_pick_instead_of_dropping_the_idea(tmp_state, cfg, lps):
    lp = lps["en"]
    offered = variants.offer(lp, {"videos": []})
    reply = json.dumps({"ideas": [_idea(variants={**_first(offered), "hook": "nope"})]})
    best = ideas.generate(cfg, {"videos": []}, "explainer", lp, "No data yet.", lambda p: reply, brain.extract_json)
    assert variants.problems(best, lp, offered) == [] and best["hook_type"] in HOOK_TYPES


def test_a_staple_comes_back_sooner(lps):
    """the Hindi hi_card structure is the channel's signature: it returns after RECENT_STAPLE videos, not RECENT"""
    lp = lps["hi"]
    pick = _first(variants.offer(lp, {"videos": []}), "business")
    history = {"videos": [{"language": "hi", "variants": {**pick, "structure": "hi_card_result_first"}}]}
    seen = []
    for _ in range(variants.RECENT_STAPLE + 1):
        seen.append("hi_card_result_first" in [e["id"] for e in variants.offer(lp, history)["structure"]])
        history["videos"].append({"language": "hi", "variants": {**pick, "structure": "do_raaste"}})
    assert seen == [False] * variants.RECENT_STAPLE + [True]


@pytest.mark.parametrize("code", ["en", "hi"])
def test_twenty_videos_rotate_even_with_a_favourite(lps, code):
    """a picker that always takes paradox_fact when it is offered still gets it at most once per RECENT+1 videos"""
    lp = lps[code]
    history = {"videos": []}
    for _ in range(20):
        offered = variants.offer(lp, history)
        pick = {a: offered[a][0]["id"] for a in variants.AXES}
        if any(e["id"] == "paradox_fact" for e in offered["hook"]):
            pick["hook"] = "paradox_fact"
        history["videos"].append({"language": code, "variants": pick})
    hooks = [v["variants"]["hook"] for v in history["videos"]]
    assert hooks.count("paradox_fact") <= 20 // (variants.RECENT + 1) + 1
    assert len(set(hooks)) >= 8  # the channel really moves through the library


@pytest.mark.parametrize("code", ["en", "hi"])
def test_prompts_carry_only_the_offer_and_the_choice(cfg, lps, code):
    lp = lps[code]
    offered = variants.offer(lp, {"videos": []})
    p = ideas.build_prompt(cfg, "explainer", lp, [], "No data yet.", offered)
    assert "{variants}" not in p and '"variants": {"perspective"' in p
    for axis in variants.AXES:
        assert all(e["id"] in p for e in offered[axis])
    assert len(variants.block(offered)) < 7000  # token budget: a short list, never the whole library
    idea = {**_idea(), "variants": _first(offered)}
    s = brain.build_prompt(cfg, idea, lp, "explainer", "No data yet.")
    chosen = {e["id"]: e for e in offered["perspective"]}[idea["variants"]["perspective"]]
    assert "How to tell it" in s and chosen["how"] in s
    assert "How to tell it" not in brain.build_prompt(cfg, _idea(), lp, "explainer", "No data yet.")


def test_language_without_library_is_unchanged(cfg):
    lp = {"code": "en", "name": "English"}  # no skill / niche path -> no variants
    assert variants.offer(lp, {"videos": []}) is None and variants.problems(_idea(), lp) == []
    assert "leave \"variants\" out" in ideas.build_prompt(cfg, "explainer", lp, [], "No data yet.")
