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


def test_problems_and_resolve(lps):
    lp = lps["en"]
    offered = variants.offer(lp, {"videos": []})
    good = _idea(variants=_first(offered))
    assert variants.problems(good, lp, offered) == []
    assert "no \"variants\"" in variants.problems(_idea(), lp, offered)[0]
    bad = _idea(variants={**_first(offered), "hook": "made_up"})
    assert "made_up" in variants.problems(bad, lp, offered)[0]
    # an id that exists but does not fit the category is rejected
    misfit = _idea(category="true_crime", variants={**_first(offered), "perspective": "you_are_there"})
    assert any("does not fit" in p for p in variants.problems(misfit, lp))
    # legend endings only for legends
    legend = _idea(category="weird_history", variants={**_first(offered), "ending": "legend_says"})
    assert any("fact_status" in p for p in variants.problems(legend, lp))
    assert not any("fact_status" in p for p in variants.problems({**legend, "fact_status": "legend"}, lp))
    # a backlog idea with no ids gets fitting ones and the hook's hook_type
    old = variants.resolve(_idea(category="true_crime"), lp, {"videos": []})
    assert variants.problems(old, lp) == [] and old["hook_type"] in HOOK_TYPES


def test_choose_rejects_ideas_with_bad_variants(lps):
    lp = lps["en"]
    offered = variants.offer(lp, {"videos": []})
    ok = _idea(variants=_first(offered))
    bad = _idea(canonical_en="How do vending machines spot fake coins?", variants={"hook": "nope"})
    best, rejected = ideas.choose([bad, ok], [], 0.5, check=lambda i: variants.problems(i, lp, offered))
    assert best is ok and rejected[0][0] is bad and "variants" in rejected[0][1]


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
