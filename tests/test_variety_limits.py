"""The measured limits (sz/ours/variety/limits.json): their form, and that they stop repeats and let different films pass. Offline, from files in the repo."""

import json
import re

import pytest

from pipeline import variety as V

D = json.loads((V.MENUS / "limits.json").read_text(encoding="utf-8"))
EN = [e["script"] for e in json.loads((V.OURS / "examples" / "en.json").read_text(encoding="utf-8"))["examples"]]


def fixes(made, last, only, work="claude"):
    films = [{"slug": f"f{i}", "plan": {}, "sig": V.signature(m)} for i, m in enumerate(last)]
    return [f["kind"] for f in V.novelty({}, made, films, work, only)["fixes"]]


def test_every_gated_step_says_where_its_number_comes_from():
    assert set(D) == {"about", "apart", "apart_hi", "from"} and set(D["apart_hi"]) == {"hook"} and set(D["from"]) == set(V.APART)
    assert all(0 < v <= .95 for v in D["apart"].values())
    assert "slot" not in D["apart"], "ten upload times a day: a slot gate would stop every film"


@pytest.mark.parametrize("step", V.APART)
def test_a_step_without_data_keeps_its_starting_value(step):
    assert D["from"][step].startswith("[A]") == (step not in D["apart"])
    if step in D["apart"]:
        assert int(re.search(r"n = (\d+)", D["from"][step]).group(1)) >= 15
    else:
        assert V.limits()[step] == V.APART[step]


@pytest.mark.parametrize("step", sorted(set(D["apart"]) - {"title", "structure"}))
def test_the_worked_examples_pass_and_the_same_script_does_not(step):
    stopped = [bool(fixes({"script": s}, [{"script": x} for x in EN[:i] + EN[i + 1:]][-10:], (step,))) for i, s in enumerate(EN)]
    assert sum(stopped) <= 2, f"{sum(stopped)} of {len(EN)} worked examples stopped at {step}"
    assert all(fixes({"script": s}, [{"script": s}], (step,)) == [f"variety:same-{step}"] for s in EN)


def test_the_menus_beat_orders_pass_each_other_and_the_same_order_does_not():
    """Structure is measured on the menu: the twelve worked examples all share one order (the old template), so they are no yardstick."""
    def film(o):
        n = o["p"]["lines"][0]
        at = {"plant": o["p"]["plant"][0], "twist": round(sum(o["p"]["twist"]) / 2 * n), "payoff": n + 1 - o["p"]["payoff"]}
        return {"script": {"lines": [{"id": f"l{i}", "text": f"word {i}"} for i in range(1, n + 1)], **{k: f"l{v}" for k, v in at.items()}}}

    films = {k: film(o) for k, o in V.menu_file("structure")["options"].items()}
    for a, x in films.items():
        for b, y in films.items():
            assert bool(fixes(x, [y], ("structure",), "free")) == (a == b), (a, b)


def test_a_hindi_hook_has_its_own_limit_and_other_languages_do_not_count():
    assert V.limits("hi")["hook"] == D["apart_hi"]["hook"] < V.limits("en")["hook"] == D["apart"]["hook"]
    a = {"title": "The Man Who Sold the Eiffel Tower"}
    last = [{"slug": "x", "lang": "hi", "plan": {}, "sig": V.signature(a)}]
    assert not V.novelty({"lang": "en"}, a, last, "free", ("title",))["fixes"] and V.novelty({"lang": "hi"}, a, last, "free", ("title",))["fixes"]


def script(first):
    return {"script": {"lines": [{"id": "l1", "text": first}]}}


@pytest.mark.parametrize("a, b", [("A man sold the Eiffel Tower. Twice.", "A clerk sold the London Bridge. Twice."),
                                  ("A company blamed a bomb for two million gallons of molasses.", "A baker blamed a storm for two hundred loaves of bread.")])
def test_a_hook_with_other_nouns_is_a_repeat(a, b):
    assert fixes(script(a), [script(b)], ("hook",)) == ["variety:same-hook"]


def test_a_title_with_other_nouns_is_a_repeat():      # real titles of posted videos
    sold = {"title": "The Man Who Sold the Eiffel Tower"}
    assert fixes({"title": "The Man Who Sold the Brooklyn Bridge"}, [sold], ("title",)) == ["variety:same-title"]
    assert not fixes({"title": "Why Your Favorite Snacks Are Shrinking"}, [sold], ("title",), "free")
    assert fixes({"title": "The Mortgage That Broke Florida"}, [{"title": "The Baker That Froze Boston"}], ("title",), "free") == ["variety:same-title"]


def test_the_same_story_told_again_by_free_work_is_stopped():
    s = EN[0]
    again = {**s, "lines": [{**x, "text": x["text"].replace("museum", "gallery").replace("painting", "picture")} for x in s["lines"]]}
    assert "variety:same-angle" in fixes({"script": again}, [{"script": s}], ("angle",), "free")
