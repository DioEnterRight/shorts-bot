"""What the script wants is right even when it looks broken; nothing else is excused by it (owner, 26 December 2026)."""

import json

import pytest

from pipeline import director, film_judge, intended, judge_rules

LINES = [{"id": "l1", "text": "That night the old driver comes back as a ghost."}, {"id": "l2", "text": "He sits down beside his son."}, {"id": "l3", "text": "Inside the boiler, water turns to steam."}]
GHOST = {"what": "ghost", "who": "old driver", "line": "l1", "proof": "comes back as a ghost", "looks": "pale blue, the wall shows through him"}
CUT = {"what": "see-inside", "who": "boiler", "line": "l3", "proof": "Inside the boiler", "looks": "side wall gone, water glows orange"}


@pytest.fixture
def ep(tmp_path):
    ep = tmp_path / "ws" / "episodes" / "x"
    ep.mkdir(parents=True)
    (ep / "timeline.json").write_text(json.dumps({"words": [{"line": n["id"], "t0": i * 4, "t1": i * 4 + 3.5} for i, n in enumerate(LINES)]}), encoding="utf-8")
    write(ep, GHOST)
    return ep


def write(ep, *entries):
    (ep / "lines.json").write_text(json.dumps({"lines": LINES, "intended": list(entries)}), encoding="utf-8")


def approve(ep, step="script", **more):
    rows = intended.for_packet(ep, step)
    intended.keep(ep, step, rows, {"intended": {e["id"]: "yes" for e in rows}, **more})


def test_only_an_approved_entry_with_the_lines_own_words_counts(ep):
    assert intended.approved(ep) == []
    approve(ep)
    (e,) = intended.approved(ep)
    assert (e["what"], e["t0"], e["t1"]) == ("ghost", 0, 3.9)
    write(ep, GHOST, dict(CUT, proof="the walls are glass"))      # words nobody says
    approve(ep, "look")
    assert len(intended.approved(ep)) == 1 and [e.get("bad") is not None for e in intended.for_packet(ep, "look")] == [False, True]
    assert intended.fixes({"intended": {"i1": "clear"}}, intended.for_packet(ep, "look"))[0]["kind"] == "intended:no-proof"
    write(ep, dict(GHOST, who="the son"))      # changed afterwards: it is another entry, and nobody approved it
    assert intended.approved(ep) == []


@pytest.mark.parametrize("step", ["rough", "mid", "final"])
def test_after_a_fault_is_found_nobody_can_add_an_excuse(ep, step):
    write(ep, GHOST, CUT)
    approve(ep, step)
    assert intended.approved(ep) == [] and not intended.book(ep).exists() and intended.for_packet(ep, step) == []


def test_the_script_judge_adds_what_the_writer_forgot_and_a_no_is_a_fix(ep):
    write(ep)
    intended.keep(ep, "script", [], {"intended_add": [CUT, dict(CUT, proof="made of glass"), "nonsense"]})
    assert [e["who"] for e in intended.approved(ep)] == ["boiler"]
    write(ep, GHOST)
    rows = intended.for_packet(ep, "script")
    got = judge_rules.settle({"verdict": "pass", "intended": {"i1": "clear", "i2": "no"}}, {"files": [], "grips": [], "step": "script", "intended": rows})
    assert got["verdict"] == "fix" and got["fixes"][0]["kind"] == "intended:refused"


def finding(**k):
    return {"about": "gap", "severity": "blocking", "file": "t2.00.jpg", "where": "2.0 s, middle", "what": "the wall shows through the driver", "viewer": "broken", "fix": "make him solid", "intended": "i1", **k}


@pytest.mark.parametrize(("change", "word", "verdict"), [
    ({}, "clear", "pass"), ({}, "unclear", "fix"), ({}, "absent", "fix"), ({"intended": ""}, "clear", "fix"), ({"about": "hand"}, "clear", "fix"), ({"where": "6.5 s, middle"}, "clear", "fix"),
    ({"where": "middle", "file": "strip.jpg"}, "clear", "fix"), ({"about": "sound"}, "clear", "fix"), ({"intended": "i7"}, "clear", "fix")])
def test_the_still_judge_excuses_the_wanted_thing_only(ep, change, word, verdict):
    approve(ep)
    pk = {"files": ["t2.00.jpg", "strip.jpg"], "grips": [], "step": "final", "gaps": True, "intended": intended.approved(ep)}
    said = {"verdict": "fix", "intended": {"i1": word}, "gaps": {"v01": "none", "v02": "none"}, "findings": [finding(**change)]}
    assert judge_rules.settle(said, pk)["verdict"] == verdict


def test_an_opening_that_is_wanted_is_said_by_name_and_time(ep):
    approve(ep)
    pk = {"files": ["t2.00.jpg", "t6.00.jpg"], "grips": [], "step": "final", "gaps": True, "intended": intended.approved(ep)}
    fixes, doubts = judge_rules.closed_fixes({"intended": {"i1": "clear"}, "gaps": {"v01": "meant i1", "v02": "meant i1"}}, pk)
    assert not fixes and [d["where"] for d in doubts] == ["t6.00.jpg"]


def test_without_a_list_every_prompt_is_the_same_as_before(ep):
    pk = {"files": ["t2.00.jpg"], "grips": [], "step": "final", "gaps": True}
    assert "intended" not in judge_rules.ask(pk) + judge_rules.form(pk) and "WANTED" not in director.judge_prompt(pk, False)
    assert "intended" not in "".join((film_judge.ASK, film_judge.ASK_FILM, film_judge.ASK_EDGES, film_judge.ASK_CHECK, film_judge.ASK_GONE))


def film_fault(**k):
    return {"id": "F1", "from": 1.0, "to": 2.0, "kind": "see-through", "who": "driver", "where": "middle", "what": "wall seen through him", "second_look": "real", "status": "open", "seen": "", **k}


@pytest.mark.parametrize(("change", "says", "asked", "gone"), [
    ({}, "meant", 1, True), ({}, "fault", 1, False), ({}, "unsure", 1, False), ({"kind": "hands"}, "meant", 0, False), ({"from": 5.0, "to": 6.0}, "meant", 0, False), ({"to": 7.0}, "meant", 0, False)])
def test_the_film_judge_asks_only_where_kind_and_seconds_fit(ep, tmp_path, monkeypatch, change, says, asked, gone):
    approve(ep)
    monkeypatch.setattr(film_judge, "at", lambda *a: [(1.0, None)])
    monkeypatch.setattr(film_judge, "sheet", lambda ser, n, p: p)
    calls, f = [], film_fault(**change)
    film_judge.excuse([], [f], intended.approved(ep), tmp_path, lambda q, files: calls.append(q) or {"F1": {"says": says}})
    assert len(calls) == asked and (f["second_look"] == "no") is gone
    assert not calls or "comes back as a ghost" in calls[0]


@pytest.mark.parametrize(("says", "status"), [("clear", None), ("unclear", "open"), ("missing", "open"), ("", "small")])
def test_what_is_wanted_and_not_clearly_seen_is_a_fault(ep, tmp_path, monkeypatch, says, status):
    approve(ep)
    monkeypatch.setattr(film_judge, "at", lambda *a: [(1.0, None)])
    monkeypatch.setattr(film_judge, "sheet", lambda ser, n, p: p)
    got = film_judge.not_shown([], intended.approved(ep), tmp_path, lambda q, files: {"i1": {"says": says}})
    assert [f["status"] for f in got] == ([status] if status else [])


def test_somebody_turned_into_glass_may_be_seen_through():
    """The judge said "meant i1" to the glass man twice and was heard as "not answered": magic did not know see-through (28 December 2026)."""
    row = lambda what: {"id": "i1", "what": what, "who": "the man", "line": "l1", "said": "He turned into glass.", "looks": "see-through"}
    packet = lambda what: {"step": "look", "gaps": True, "files": ["t1.00.jpg"], "intended": [row(what)]}
    answer = {"intended": {"i1": "clear"}, "gaps": {"v01": "meant i1"}}
    assert judge_rules.closed_fixes(answer, packet("magic")) == ([], [])
    assert judge_rules.closed_fixes(answer, packet("size"))[1]
    assert "(only i1)" in intended.ask([row("magic")], "look") and 'never "meant"' in intended.ask([row("size")], "look")
