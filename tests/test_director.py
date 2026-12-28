"""1f: the Segment Zero director/judge. Golden fixtures (tests/fixtures/director/, built by sz/ours/tests/director_fixtures.py
from real evidence):
- train_robbery.json: the 2026-12-13 one-off (skipped SZ steps, 5 hard cuts, hands inside the round sacks, hands jumping, a
  steam 4-4-0 express in a 1963 story) = the BAD fixture: every judge must reject it with named fixes;
- green_rough.json: the green test episode's rough step (every machine row passes, stagecheck clean with the hand rules, its
  grip crops) = the GOOD fixture: it passes when the judge sees nothing wrong, gets named fixes when the judge finds something,
  and the strict free judge rejects it on any doubt.
No model is called: the judges are injected. Every golden verdict is checked twice (stable)."""

import json
import re
from pathlib import Path
from types import SimpleNamespace

import pytest

from pipeline import director, render_hosts, sz_gate

FIX = Path(__file__).parent / "fixtures" / "director"


@pytest.fixture(autouse=True)
def _findings_log(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_FINDINGS_LOG", str(tmp_path / "data" / "sz_findings.jsonl"))   # never data/


def load(name):
    return json.loads((FIX / name).read_text(encoding="utf-8"))


def kinds(res):
    return {f["kind"] for f in res["fixes"]}


SIGHT = "4321"   # the number on the sight image (director.dress makes it; here the packets carry it directly)


def packet(ev, film="abc123", sight=SIGHT):
    return {"episode": "x", "step": ev["step"], "film_sha": film, "files": ["qc/x/key/t1.00.jpg"], "grips": ev.get("grips", []), "lines": [], "needs": ev.get("needs"),
            "questions": ["q1"], "machine": {}, "ev": ev, **({"sight": sight} if sight else {})}


def hands_ok(ev, word="ok"):
    return {g["id"]: word for g in director.grips_of(ev)}


def answer(verdict="pass", film="abc123", answers=None, fixes=(), hands=None, findings=None, sight=SIGHT):
    return lambda prompt, files: json.dumps({"film_sha": film, "sight": sight, "verdict": verdict, "answers": answers or {}, "fixes": list(fixes),
                                             "hands": hands or {}, **({"findings": findings} if findings is not None else {})})


def all_yes():
    return {str(i): "yes" for i in range(1, len(director.QUESTIONS_FREE) + 1)}


def boom(prompt, files):
    raise RuntimeError("Claude usage limit (forced failure)")


def twice(fn):
    """Golden verdicts must not change between two runs on the same input."""
    a, b = fn(), fn()
    assert a["verdict"] == b["verdict"] and kinds(a) == kinds(b)
    return a


# ───────────────────────── the bad fixture: train-robbery ─────────────────────────
@pytest.mark.parametrize("strict", [False, True])
def test_train_robbery_is_rejected_by_both_judges_with_named_fixes(strict):
    ev = load("train_robbery.json")
    m = twice(lambda: director.machine_verdict(ev, strict=strict))
    assert m["verdict"] == "reject"
    k = kinds(m)
    assert {"step:skipped", "stagecheck:reveal", "stagecheck:same-place-cut", "stagecheck:sit-on-air", "rule:one continuous camera",
            "stagecheck:hand-in-prop", "stagecheck:hand-jump", "model:era", "model:no-needs", "rule:first words", "rule:pace"} <= k
    train = [f for f in m["fixes"] if f["kind"] == "model:era" and f["what"].startswith("express")]
    assert train and "express" in train[0]["what"] and "steam" in train[0]["what"] and "1963" in train[0]["what"]   # the wrong train type
    sacks = next(f for f in m["fixes"] if f["kind"] == "stagecheck:hand-in-prop")
    assert sacks["count"] >= 20 and "inside" in sacks["fix"]   # hands inside the sacks
    assert all(f["fix"] for f in m["fixes"]), "every fix is named"
    assert set(m["skipped"]) == {"script", "look", "rough", "mid"}


def test_train_robbery_rejected_even_when_a_model_says_pass():
    ev = load("train_robbery.json")
    m = director.machine_verdict(ev)
    for claude, free in ((answer("pass"), None), (boom, answer("pass", answers=all_yes()))):
        res = twice(lambda c=claude, f=free: director.judge(packet(ev), m, claude=c, free=f))
        assert res["verdict"] == "reject" and {"model:era", "stagecheck:hand-in-prop"} <= kinds(res)


def test_the_wrong_train_is_caught_by_the_facts_table_alone():
    out = director.model_check([{"what": "Royal Mail train", "kind": "train", "traction": "diesel", "year": 1963, "region": "UK"}], ["express", "barn"])
    assert len(out) == 1 and out[0]["kind"] == "model:mismatch"
    assert "traction steam (needs diesel)" in out[0]["what"] and "region US (needs UK)" in out[0]["what"] and "needs 1963" in out[0]["what"]
    assert director.model_check([{"what": "a 1905 freight", "kind": "train", "traction": "steam", "year": 1905, "region": "US"}], ["freight"]) == []
    assert director.model_check(None, ["express"])[0]["kind"] == "model:no-needs"
    assert director.model_check([], ["express"]) == []   # declared: nothing to check, no years named
    assert director.model_check([{"what": "the people", "kind": "people", "traction": "none", "year": 1896, "region": "US", "module": "own_cast", "file": "cast/own_cast.js"}], []) == []   # people are the cast, no model
    assert [f["kind"] for f in director.model_check([], ["express"], years=[1963])] == ["model:era"]   # undeclared, but the story says 1963
    assert director.model_check([], ["town", "train", "cab"], years=[1963], direct=["town"]) == []   # helpers a module pulls in do not count
    assert director.model_check([], ["express"], years=[1890]) == []
    assert director.model_check([{"what": "a jet", "kind": "aircraft", "module": "concorde"}], [])[0]["kind"] == "model:no-facts"


# ───────────────────────── the good fixture: green episode, rough ─────────────────────────
def test_green_rough_machine_rows_pass_in_both_modes():
    ev = load("green_rough.json")
    assert ev["grips"], "the good fixture carries its grip crops"
    assert twice(lambda: director.machine_verdict(ev))["verdict"] == "pass"
    assert twice(lambda: director.machine_verdict(ev, strict=True))["verdict"] == "pass"


def test_green_passes_with_claude_when_every_hand_is_ok():
    ev = load("green_rough.json")
    res = twice(lambda: director.judge(packet(ev), director.machine_verdict(ev), claude=answer("pass", hands=hands_ok(ev)), free=None))
    assert res["verdict"] == "pass" and res["judge"] == "claude"


def test_hands_are_answered_per_grip_and_code_decides_they_block():
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    assert list(hands_ok(ev))[:2] == ["g00", "g01"]   # the crop's own file name is its id (g00_t0.90.jpg -> g00)
    bad = dict(hands_ok(ev), g01="inside")
    res = director.judge(packet(ev), m, claude=answer("pass", hands=bad), free=None)
    assert res["verdict"] == "fix" and "hands:inside" in kinds(res)   # the judge said pass; its own hand answer overrules it
    assert next(f["where"] for f in res["fixes"] if f["kind"] == "hands:inside") == "1.1 s parcel (hands change, hero L, hero R)"   # g01 = the 1.10 s crop (the 1f3 film)
    res = director.judge(packet(ev), m, claude=answer("pass", hands={}), free=None)
    assert res["verdict"] == "fix" and "hands:unanswered" in kinds(res)   # nobody vouched for the hands: not a pass
    res = director.judge(packet(ev), m, claude=boom, free=answer("pass", answers=all_yes(), hands=dict(hands_ok(ev), g02="gap")))
    assert res["verdict"] == "fix" and "hands:gap" in kinds(res)
    res = director.judge(packet(ev), m, claude=boom, free=answer("pass", answers=all_yes(), hands={}))
    assert res["verdict"] == "reject" and "doubt" in kinds(res)   # strict: an unanswered hand is doubt


def test_the_judge_decides_which_finding_blocks_not_its_words():
    """Owner, 16 Dec: hands and grips stay on the judge's checklist and it decides each item; a word such as hand or gap in a note blocks nothing."""
    ev = load("green_rough.json")
    note = [{"about": "hand", "severity": "note", "time": "1.3 s", "what": "the far hand carrying the parcel is hidden behind the body", "fix": "turn the holder"}]
    res = twice(lambda: director.judge(packet(ev), director.machine_verdict(ev), claude=answer("pass", hands=hands_ok(ev), findings=note), free=None))
    assert res["verdict"] == "fix" and "judge:blocking" in kinds(res)
    taste = [{"about": "light", "severity": "note", "time": "2 s", "what": "the apron could be a brighter white", "fix": "lighter fabric"}]
    assert director.judge(packet(ev), director.machine_verdict(ev), claude=answer("pass", hands=hands_ok(ev), findings=taste), free=None)["verdict"] == "pass"


def test_open_or_broken_is_on_every_judges_checklist():
    """Owner, 16 Dec: a see-through gap is fine where the design is really open (the meadow through a bogie frame) and a failure where a solid part is torn."""
    d = director.packets("director")
    for packet_name in ("judge_claude", "judge_free"):
        text = " ".join(d[packet_name].split())
        for words in ("OPEN OR BROKEN", "real open part of the design", "missing face", "tear", "clip"):
            assert words in text, (packet_name, words)
    e = next(x for x in director.library() if x["id"] == "class40")
    for qs in (director.model_questions(e), director.door_questions(e, "rough"), director.walk_questions(e, "rough")):
        assert sum(director.OPEN_Q in q for q in qs) == 1


def test_green_gets_named_fixes_from_its_real_checker_answer():
    ev = load("green_rough.json")
    real = dict(ev["checker_r3"], film_sha="abc123", sight=SIGHT, hands=hands_ok(ev))   # round 3: the parcel reads as unheld at the lift
    res = twice(lambda: director.judge(packet(ev), director.machine_verdict(ev), claude=lambda p, f: json.dumps(real), free=None))
    assert res["verdict"] == "fix" and res["judge"] == "claude"
    assert any("parcel" in f["what"] for f in res["fixes"] if f["kind"] == "judge:blocking")


def test_forced_claude_failure_falls_to_the_free_judge():
    ev = load("green_rough.json")
    seen = []

    def free(prompt, files):
        seen.append(prompt)
        return json.dumps({"film_sha": "abc123", "sight": SIGHT, "verdict": "pass", "answers": all_yes(), "hands": hands_ok(ev), "fixes": []})

    res = twice(lambda: director.judge(packet(ev), director.machine_verdict(ev), claude=boom, free=free))
    assert res["judge"] == "free-strict" and res["verdict"] == "pass"
    assert "STRICT JUDGE" in seen[0] and "doubt" in seen[0].lower() and "HANDS" in seen[0] and "SIGHT CHECK" in seen[0]


# ───────────────────────── backups cross both ways (owner 14 Dec) ─────────────────────────
def test_forced_free_failure_falls_to_claude_when_the_free_judge_goes_first():
    """Free models do the work -> Claude backs them up. The free judge stays strict in the first slot."""
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    asked = []

    def claude(prompt, files):
        asked.append(prompt)
        return json.dumps({"film_sha": "abc123", "sight": SIGHT, "verdict": "pass", "hands": hands_ok(ev), "fixes": []})

    res = twice(lambda: director.judge(packet(ev), m, claude=claude, free=boom, primary="free"))
    assert res["judge"] == "claude" and res["verdict"] == "pass" and "STRICT JUDGE" not in asked[0]
    first = director.judge(packet(ev), m, claude=claude, free=answer("pass", answers=all_yes(), hands=hands_ok(ev)), primary="free")
    assert first["judge"] == "free-strict" and len(asked) == 2   # the free judge answered first: Claude was not asked
    unsure = director.judge(packet(ev), m, claude=claude, free=answer("pass", answers=dict(all_yes(), **{"4": "unsure"}), hands=hands_ok(ev)), primary="free")
    assert unsure["judge"] == "free-strict" and unsure["verdict"] == "reject"   # strict in the first slot too: doubt = reject


@pytest.mark.parametrize("primary", ["claude", "free"])
def test_train_robbery_is_rejected_whichever_side_fails(primary):
    """Forced Claude failure -> free path; forced free failure -> Claude path: train-robbery is rejected either way."""
    ev = load("train_robbery.json")
    m = director.machine_verdict(ev)
    ok = answer("pass", answers=all_yes())
    claude, free = (boom, ok) if primary == "claude" else (ok, boom)
    res = twice(lambda: director.judge(packet(ev), m, claude=claude, free=free, primary=primary))
    assert res["judge"] == ("free-strict" if primary == "claude" else "claude")
    assert res["verdict"] == "reject" and {"model:era", "stagecheck:hand-in-prop", "step:skipped"} <= kinds(res)


def test_the_judge_order_comes_from_the_config(monkeypatch):
    from pipeline import common

    monkeypatch.setattr(common, "load_config", lambda: {"director": {"judge": "free", "maker": "claude"}})
    assert director.first("judge") == "free" and director.first("maker") == "claude"
    monkeypatch.setattr(common, "load_config", dict)
    assert director.first("judge") == "claude"


@pytest.mark.parametrize("primary", ["claude", "free"])
def test_a_step_is_written_by_the_other_side_with_its_own_brain_when_one_fails(primary):
    """The 4 brains cross too: when Claude cannot write, the free side writes with the free brain's brief (stricter, worked
    examples, ready scripts); when the free side cannot, Claude writes with the Claude brain's brief."""
    seen = {}

    def writer(who):
        def call(prompt):
            seen[who] = prompt
            if who == primary:
                raise RuntimeError(f"{who} down (forced failure)")
            return '{"lines": []}'
        return call

    free_brief = director.step_brief("script", "en", False, seed="write the train story")   # with the worked example this task gets (1f4: the next script gets another one)
    text, who = director.write_step("script", "write the train story", "en", primary=primary, claude=writer("claude"), free=writer("free"))
    other = "free" if primary == "claude" else "claude"
    assert who == other and text == '{"lines": []}' and set(seen) == {"claude", "free"}
    assert seen["free"].startswith(free_brief) and seen["claude"].startswith(director.step_brief("script", "en", True))
    assert seen["free"] != seen["claude"] and seen[other].endswith("TASK:\nwrite the train story")
    hindi = director.step_brief("script", "hi", other == "claude", seed="x")
    director.write_step("script", "x", "hi", primary=primary, claude=writer("claude"), free=writer("free"))
    assert seen[other].startswith(hindi)   # Hindi brains cross the same way
    with pytest.raises(RuntimeError, match="no writer answered"):
        director.write_step("script", "x", primary=primary, claude=boom_text, free=boom_text)


def boom_text(prompt):
    raise RuntimeError("down (forced failure)")


def test_a_judge_that_did_not_see_the_images_cannot_pass():
    """The free router can pick a text-only model: it can answer yes to everything without seeing a picture (MISTAKES SZ04)."""
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    blind = answer("pass", answers=all_yes(), hands=hands_ok(ev), sight="")
    res = director.judge(packet(ev), m, claude=boom, free=blind)
    assert res["verdict"] == "reject" and res["judge"] == "none" and "did not prove it saw" in " ".join(res["errors"])
    res = director.judge(packet(ev), m, claude=answer("pass", hands=hands_ok(ev), sight="9999"), free=answer("pass", answers=all_yes(), hands=hands_ok(ev)))
    assert res["judge"] == "free-strict" and res["verdict"] == "pass"   # Claude's answer without the right number is thrown away
    res = director.judge(packet(ev, sight=None), m, claude=boom, free=answer("pass", answers=all_yes(), hands=hands_ok(ev), sight=None))
    assert res["verdict"] == "reject" and res["judge"] == "none"   # no sight image on a picture step: the free judge may not judge it blind
    script = dict(load("green_rough.json"), step="script", grips=[])
    ok = director.judge(packet(script, sight=None), director.machine_verdict(script), claude=boom, free=answer("pass", answers=all_yes(), sight=None))
    assert ok["judge"] == "free-strict"   # the script step has no pictures: no sight check


def test_dress_puts_the_sight_image_and_the_labelled_grip_sheet_first(tmp_path):
    from PIL import Image

    crops = []
    for j in range(5):
        f = tmp_path / f"g{j}.jpg"
        Image.new("RGB", (720, 400), (40 * j, 90, 120)).save(f)
        crops.append({"file": str(f), "t": j, "prop": "parcel", "moment": "carry", "hands": ["hero L"]})
    pk = director.dress({"step": "rough", "film_sha": "f1", "files": [str(tmp_path / "key.jpg")], "grips": crops, "machine": {}}, tmp_path / "judge")
    assert pk["sight"] and Path(pk["files"][0]).name == f"sight_{pk['sight']}.png" and "grip_sheet" in pk["files"][1]
    assert [g["id"] for g in pk["grips"]] == ["g01", "g02", "g03", "g04", "g05"]
    sheet = Image.open(pk["files"][1])
    assert sheet.size == (4 * 480, 2 * 320)
    assert pk["files"][2:] == [str(tmp_path / "key.jpg")] + [c["file"] for c in crops]
    assert "sight" not in director.dress({"step": "script", "film_sha": "f1", "files": [], "grips": []}, tmp_path / "s")


def test_free_judge_is_stricter_doubt_is_reject():
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    h = hands_ok(ev)
    unsure = dict(all_yes(), **{"4": "unsure"})
    res = director.judge(packet(ev), m, claude=boom, free=answer("pass", answers=unsure, hands=h))
    assert res["verdict"] == "reject" and "doubt" in kinds(res)
    assert director.judge(packet(ev), m, claude=boom, free=answer("pass", answers={"1": "yes"}, hands=h))["verdict"] == "reject"
    assert director.judge(packet(ev), m, claude=boom, free=answer("pass", answers=dict(all_yes(), **{"2": "no"}), hands=h))["verdict"] == "fix"
    ev2 = dict(ev, stagecheck=None)   # missing evidence: Claude's judge may still look, the strict judge doubts it
    assert director.machine_verdict(ev2)["verdict"] == "pass" and director.machine_verdict(ev2, strict=True)["verdict"] == "reject"


def test_no_judge_answering_is_never_a_pass():
    ev = load("green_rough.json")
    res = director.judge(packet(ev), director.machine_verdict(ev), claude=boom, free=boom)
    assert res["verdict"] == "reject" and res["judge"] == "none"


def test_an_answer_for_another_film_is_not_this_films_verdict():
    ev = load("green_rough.json")
    res = director.judge(packet(ev), director.machine_verdict(ev), claude=answer("pass", film="old"), free=answer("pass", film="old", answers=all_yes()))
    assert res["verdict"] == "reject" and res["judge"] == "none"


def test_three_fix_rounds_then_reject():
    ev = dict(load("green_rough.json"), round=director.MAX_ROUNDS)
    res = director.judge(packet(ev), director.machine_verdict(ev), claude=answer("fix", fixes=[{"what": "x", "where": "1 s", "fix": "y"}], hands=hands_ok(ev)),
                         free=None, round_=director.MAX_ROUNDS)
    assert res["verdict"] == "reject"


# ───────────────────────── stable verdicts ─────────────────────────
def test_same_input_twice_gives_the_same_verdict_and_the_stricter_one_wins():
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    assert json.dumps(director.machine_verdict(ev), sort_keys=True) == json.dumps(m, sort_keys=True)   # deterministic machine JSON
    flip = iter([answer("pass", hands=hands_ok(ev)), answer("fix", fixes=[{"about": "model", "file": packet(ev)["files"][0], "what": "the cap pops", "viewer": "the cap vanishes", "where": "2 s", "fix": "keep it"}], hands=hands_ok(ev)),
                 answer("pass", hands=hands_ok(ev))])
    store = {}
    first = director.judge(packet(ev), m, claude=lambda p, f: next(flip)(p, f), free=None, store=store)
    second = director.judge(packet(ev), m, claude=lambda p, f: next(flip)(p, f), free=None, store=store)
    third = director.judge(packet(ev), m, claude=lambda p, f: next(flip)(p, f), free=None, store=store)
    assert first["verdict"] == "pass" and second["verdict"] == "fix" and third["verdict"] == "fix"   # once stricter, it stays
    assert "the cap pops" in [f["what"] for f in third["fixes"]] and third["stable"]["judged"] == 3


def test_the_stable_store_is_a_file_per_step(tmp_path):
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    store = tmp_path / "director_rough_answers.jsonl"
    director.judge(packet(ev), m, claude=answer("fix", fixes=[{"what": "x", "where": "1 s", "fix": "y"}], hands=hands_ok(ev)), free=None, store=store)
    assert director.judge(packet(ev), m, claude=answer("pass", hands=hands_ok(ev)), free=None, store=store)["verdict"] == "fix"
    assert director.judge(packet(ev, film="new"), m, claude=answer("pass", film="new", hands=hands_ok(ev)), free=None, store=store)["verdict"] == "pass"   # a new film is a new input


def test_pair_cells_aimed_elsewhere_are_a_new_judging(tmp_path):
    def key(rows):
        (tmp_path / "walk_motion_pairs.json").write_text(json.dumps(rows), encoding="utf-8")
        return director.input_key({"step": "model", "film_sha": "f", "files": ["walk_motion_pairs1.jpg"], "lines": director.pairs_line(tmp_path, "walk_")})

    a, b = [["sand box lid", "sand box lid 2R", 39.46]], [["sand box lid", "sand box lid 2L", 38.0]]
    assert key(a) == key(a) and key(a) != key(b)
    assert director.pairs_line(tmp_path) == []   # no list, no line: what was judged before keeps its key


# ───────────────────────── the loop, posting, the gate in the Make ─────────────────────────
def _episode(tmp_path, monkeypatch):
    ep = tmp_path / "ws" / "episodes" / "demo"
    ep.mkdir(parents=True)
    (ep / "lines.json").write_text(json.dumps({"lines": [{"id": "l1", "text": "x", "shows": ["a"]}], "models": []}), encoding="utf-8")
    (ep / "film.js").write_text("import './props/barn.js';", encoding="utf-8")
    monkeypatch.setattr(director, "film_sha", lambda ep: "f1")
    return ep


def test_run_step_repairs_at_most_three_rounds_then_rejects(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    director.start_video(ep)
    for s in ("script", "look"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    calls = []
    runner = lambda ep_, stage: (False, {"rows": [{"stage": "animatic", "rule": "camcheck", "ok": False, "detail": "frame barely changes", "evidence": ""}]})
    res = director.run_step(ep, "rough", maker=lambda step, brief, fixes: calls.append(fixes), claude=None, free=None, runner=runner)
    assert len(calls) == director.MAX_ROUNDS and res["verdict"] == "reject" and res["round"] == director.MAX_ROUNDS
    assert director.record(ep, "rough")["verdict"] == "reject"


def test_every_stage_of_a_step_must_report(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    director.start_video(ep)
    for s in ("script", "look", "rough", "mid"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    asked = []

    def runner(ep_, stage):
        asked.append(stage)
        return (stage != "publish", {"rows": [] if stage == "publish" else [{"stage": stage, "rule": "x", "ok": True, "detail": "ok"}]})

    res = director.run_step(ep, "final", claude=None, free=None, runner=runner)
    assert asked == ["sound", "final", "publish"] and res["verdict"] == "fix" and "rule:stage reported" in kinds(res)


def test_finish_runs_the_directors_final_before_gate_c():
    src = (director.OURS / "tools" / "finish_episode.py").read_text(encoding="utf-8")
    assert src.index('director.run_step(ep, "final")') < src.index("bad = [st for st in")   # the checker row is the director's verdict
    assert '"engine": "sz", "sz_director": director.stamp(ep)' in src


def test_a_judged_step_is_the_films_independent_checker_and_records_the_gate(tmp_path, monkeypatch):
    """The director's pass becomes the film's checker; the stage then runs once more (with that checker row) and only that run,
    with every row passing, records the gate (sz_rules gate_records). A stage that still fails turns the pass into a fix."""
    from PIL import Image

    ep = _episode(tmp_path, monkeypatch)
    director.start_video(ep)
    for s in ("script", "look"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    (director.qc_dir(ep) / "stagecheck.json").write_text(json.dumps({"findings": [], "cuts": []}), encoding="utf-8")
    still = tmp_path / "t1.00.jpg"
    Image.new("RGB", (108, 192), "grey").save(still)
    monkeypatch.setattr(director, "_rules_mod", lambda: type("R", (), {"build_packet": staticmethod(lambda ep, st: ({"files": [str(still)], "grips": [], "questions": ["q"]}, ""))}))
    chk = director.qc_dir(ep) / "checker_animatic.json"
    asked = []

    def runner(ep_, stage, later_ok=True):   # the checker row reads checker_animatic.json, as sz_rules does
        asked.append(stage)
        seen = json.loads(chk.read_text(encoding="utf-8")) if chk.exists() else {}
        return True, {"rows": [{"stage": "animatic", "rule": "camcheck", "ok": True, "detail": "pass"},
                               {"stage": "animatic", "rule": "independent checker", "ok": bool(seen.get("pass")) and later_ok, "detail": "director"}]}

    def claude(prompt, files):
        code = re.search(r"sight_(\d{4})\.png", files[0]).group(1)   # Claude reads the number off the sight image
        return json.dumps({"film_sha": "f1", "sight": code, "verdict": "pass", "hands": {}, "gaps": {"v01": "none"}})

    res = director.run_step(ep, "rough", claude=claude, free=None, runner=runner)
    assert res["verdict"] == "pass" and res["judge"] == "claude" and asked == ["animatic", "animatic"]   # judged, then the gate-recording run
    v = json.loads(chk.read_text(encoding="utf-8"))
    assert v["pass"] and v["film_sha"] == "f1" and "pipeline.director" in v["source"]
    chk.unlink()
    director.record_path(ep, "rough").unlink()     # (a rough is read once)
    res = director.run_step(ep, "rough", claude=claude, free=None, runner=lambda e, st: runner(e, st, later_ok=chk.exists() and False))
    assert res["verdict"] == "fix" and "rule:independent checker" in kinds(res) and not json.loads(chk.read_text(encoding="utf-8"))["pass"]


def test_a_picture_step_without_pictures_is_never_a_pass():
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    for pk in (dict(packet(ev), files=[]), dict(packet(ev), files=["sight_4321.png", "grip_sheet_rough.jpg"]), dict(packet(ev), files=["k.jpg"], missing="no key stills")):
        res = director.judge(pk, m, claude=answer("pass", hands=hands_ok(ev)), free=answer("pass", answers=all_yes(), hands=hands_ok(ev)))
        assert res["verdict"] == "fix" and "judge:no-evidence" in kinds(res)


def test_a_failed_final_never_posts(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    assert director.may_post(ep)[0] is False
    for s in director.ORDER:
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    assert director.may_post(ep)[0] is True
    assert director.post_allowed({"engine": "sz", "sz_director": director.stamp(ep)})[0] is True
    director.write_record(ep, "final", {"verdict": "fix", "fixes": [{"what": "loud", "fix": "-2 dBTP"}]}, "f1")
    assert director.may_post(ep)[0] is False
    assert director.post_allowed({"engine": "sz", "sz_director": director.stamp(ep)})[0] is False
    director.write_record(ep, "final", {"verdict": "pass", "fixes": []}, "old")
    assert director.may_post(ep)[0] is False   # a pass for another film
    director.write_record(ep, "final", {"verdict": "pass", "fixes": []}, "f1")
    director.record_path(ep, "look").unlink()
    assert director.may_post(ep)[0] is False   # a skipped step
    assert director.post_allowed({"engine": "sz"})[0] is False   # an SZ video without the director's record
    assert director.post_allowed({"title": "a kit video"})[0] is True   # the gate is inert for the kit's videos


def test_the_render_gate_needs_gate_b_and_the_directors_passes(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    script = tmp_path / "sz_rules.py"
    script.write_text("# stub", encoding="utf-8")
    ok_run = lambda cmd, **k: type("P", (), {"returncode": 0, "stdout": "GATE B ok", "stderr": ""})()
    bad_run = lambda cmd, **k: type("P", (), {"returncode": 1, "stdout": "gate-b: hook not passed", "stderr": ""})()
    assert not sz_gate.render_ok(ep, script, bad_run)[0]
    ok, why = sz_gate.render_ok(ep, script, ok_run)
    assert not ok and "steps without a pass" in why   # Gate B alone is not enough: the director walked no step
    for s in ("script", "look", "rough", "mid"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    assert sz_gate.render_ok(ep, script, ok_run)[0]
    assert render_hosts.rules_gate("episodes/demo/index.html", tmp_path / "ws", script, ok_run)[0]   # the Make's render path goes through sz_gate
    assert render_hosts.rules_gate("engine/index.html", tmp_path / "ws", script, bad_run) == (True, "no episode, no gate")


def test_publish_blocks_an_sz_video_without_a_passed_final(tmp_path, monkeypatch):
    from pipeline import publish

    work = tmp_path / "out"
    v = {"id": "v1", "tag": "t1", "status": "queued", "slot": "2026-12-14 19:00"}
    history = {"videos": [v]}
    monkeypatch.setattr(publish, "OUT", work)
    monkeypatch.setattr(publish, "load_config", lambda: {"publish": {"instagram": True, "youtube_mode": "api"}})
    monkeypatch.setattr(publish.audience, "apply", lambda c: c)
    monkeypatch.setattr(publish, "load_history", lambda: history)
    monkeypatch.setattr(publish, "pick", lambda *a, **k: v)
    monkeypatch.setattr(publish, "save_history", lambda h: None)
    issues = []
    monkeypatch.setattr(publish, "open_issue_once", lambda t, b: issues.append(t))

    def download(cmd, **k):
        (work / "v1").mkdir(parents=True, exist_ok=True)
        (work / "v1" / "meta.json").write_text(json.dumps({"engine": "sz", "sz_director": {"may_post": False, "why": "final verdict fix", "steps": {}}}), encoding="utf-8")

    monkeypatch.setattr(publish, "run", download)
    posted = []
    monkeypatch.setattr(publish, "post_instagram", lambda *a: posted.append("ig"))
    monkeypatch.setattr(publish, "post_youtube", lambda *a: posted.append("yt"))
    with pytest.raises(SystemExit):
        publish.main()
    assert not posted and v["status"] == "blocked" and issues


# ───────────────────────── mistakes log, skills, briefs ─────────────────────────
def test_mistakes_log_lines_are_complete_and_their_checks_exist():
    text = director.MISTAKES.read_text(encoding="utf-8")
    lines = [x for x in text.splitlines() if x.startswith("- SZ")]
    assert len(lines) >= 40
    stagecheck = (director.OURS / "tools" / "stagecheck.mjs").read_text(encoding="utf-8")
    rules = (director.OURS / "tools" / "sz_rules.py").read_text(encoding="utf-8")
    for x in lines:
        f = dict(p.split(": ", 1) for p in x.split(" | ")[1:])
        assert {"kind", "what", "where", "fix", "check"} <= set(f), x
        for chk in [c.split(" (")[0].strip() for c in f["check"].split(" + ")]:
            if chk.startswith("stagecheck:"):
                assert f"'{chk.split(':', 1)[1]}'" in stagecheck, x
            elif chk.startswith("rule:"):
                assert f'"{chk.split(":", 1)[1]}"' in rules, x
            else:
                assert chk == "eye" or chk.startswith("director:"), x
    assert {"model:mismatch", "model:era", "step:skipped", "stagecheck:hand-jump", "judge:flip"} <= director.known_kinds()


def test_mistakes_are_read_at_the_start_of_every_video(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    ev = director.evidence(ep, "script", [{"stage": "story", "rule": "lines.json", "ok": True}])
    assert any(r["rule"] == "mistakes read" and not r["ok"] for r in ev["rules"])
    director.start_video(ep)
    ev = director.evidence(ep, "script", [{"stage": "story", "rule": "lines.json", "ok": True}])
    assert not any(r["rule"] == "mistakes read" for r in ev["rules"])


def test_new_kinds_are_logged_once(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    res = {"fixes": [{"kind": "stagecheck:reveal", "what": "known"}, {"kind": "rule:brand-new", "what": "new", "fix": "y"}]}
    assert [f["kind"] for f in director.note_findings(ep, "rough", res)] == ["rule:brand-new"]
    assert director.note_findings(ep, "rough", res) == []
    assert "rule:brand-new" in director.mistakes_packet()
    assert str(tmp_path) in str(director.findings_log())   # tests never write data/
    # a judge's free-text kind is not a kind of mistake: each new finding is logged once (14 Dec: after the first run every
    # later "judge:blocking" finding was dropped as "already logged")
    two = {"fixes": [{"kind": "rule:other-new", "what": "a"}, {"kind": "rule:other-new", "what": "b"}, {"kind": "judge:blocking", "what": "judge text zq7"}]}
    assert [f["what"] for f in director.note_findings(ep, "rough", two)] == ["a", "judge text zq7"]
    later = {"fixes": [{"kind": "judge:blocking", "what": "judge text zq7"}, {"kind": "judge:blocking", "what": "hand sunk into the crate"}]}
    assert [f["what"] for f in director.note_findings(ep, "rough", later)] == ["hand sunk into the crate"]
    # logged for curation, but never fed back into the next brief: the same film's next judge prompt must not change
    assert "judge text zq7" not in director.mistakes_packet() and "rule:other-new" in director.mistakes_packet()


@pytest.mark.parametrize("who", ["claude-en", "claude-hi", "free-en", "free-hi"])
def test_four_bot_skills_carry_the_sz_steps(who):
    p = director.packets(who)
    assert {"sz_steps", "sz_script", "sz_film"} <= set(p), who
    steps = p["sz_steps"]
    assert re.findall(r"^\s*\d\. (script|look|rough|mid|final)", steps, re.MULTILINE) == ["script", "look", "rough", "mid", "final"]
    assert "45" in steps and "MISTAKES.md" in steps
    assert "'round'" in p["sz_film"] and "inside" in p["sz_film"]   # the hands rule
    if who.endswith("en"):
        assert "230-250" in p["sz_script"]
    else:
        assert "160-185" in p["sz_script"] and "Devanagari" in p["sz_script"]


@pytest.mark.parametrize("who,lo,hi", [("free-en", 172, 188), ("free-hi", 120, 139)])
def test_free_skills_have_worked_examples_at_45_s_and_templates_per_niche(who, lo, hi):
    from pipeline import look

    p = director.packets(who)
    assert "sz/ours/examples/" in p["sz_examples"]   # 1f4: a pool, one per brief, another one each time
    for ex in (e["script"] for e in look.examples(who[-2:])):
        words = [len(x["text"].split()) for x in ex["lines"]]
        assert lo <= sum(words) <= hi, sum(words)
        ids = [x["id"] for x in ex["lines"]]
        at = lambda lid, words=words, ids=ids: sum(words[: ids.index(lid)]) / sum(words)
        where = (ex["lines"][0]["text"], at(ex["plant"]["line"]), at(ex["twist"]))
        assert at(ex["plant"]["line"]) <= 1 / 3 and 0.6 <= at(ex["twist"]) <= 0.8 and ex["plant"]["object"] == ex["payoff"]["object"], where
        assert all(x.get("shows") for x in ex["lines"]) and ex["models"]
        if who == "free-hi":
            assert not re.search(r"[A-Za-z]", " ".join(x["text"] for x in ex["lines"]))
            assert all(len(x["roman"].split()) == len(x["text"].split()) for x in ex["lines"])   # Roman captions, one word per word
    assert len(re.findall(r"^\S.*?\(?[A-Z][A-Z /]+\)?:", p["sz_templates"], re.MULTILINE)) >= 4   # heist, scam, loophole, old trick
    assert len(director.packets(who)["sz_script"]) > len(director.packets(who.replace("free", "claude"))["sz_script"])   # stricter


@pytest.mark.parametrize("step", director.ORDER)
@pytest.mark.parametrize("lang", ["en", "hi"])
def test_director_briefs_stay_under_the_cap(step, lang):
    ev = dict(load("green_rough.json"), step=step)
    d = director.packets("director")
    for strict in (False, True):
        head = "\n\n".join([d["judge_free" if strict else "judge_claude"].strip(), d.get(f"step_{step}", "").strip(), "MISTAKES (read first):\n" + director.mistakes_packet()])
        assert len(head) <= director.JUDGE_BRIEF_CAP - 2000, len(head)   # unsliced: the whole mistakes log fits, with room for it to grow
        fixed = director.judge_prompt(packet(ev), strict).split("\n\nQUESTIONS:")[0]
        assert len(fixed) <= director.JUDGE_BRIEF_CAP and "SZ3A" in fixed   # the log's last hands line is in every judge brief
    for claude in (True, False):
        b = director.step_brief(step, lang, claude=claude, needs=[{"what": "train"}])
        assert len(b) <= 40000, (step, lang, claude, len(b))   # rule 15's cap: fits a free model's context with the episode on top
        assert "MISTAKES ALREADY MADE" in b and ("HINDI EPISODE" in b) == (lang == "hi")


def test_the_look_step_judges_the_films_own_frame_not_the_anchor(tmp_path, monkeypatch):
    """22 Dec, koepenick: refs/ holds the style anchor (the proven frame of that light: another cast, another prop). The look judge got
    it instead of look/frame.jpg and rejected the anchor's pail as this film's prop."""
    from PIL import Image

    ep = _episode(tmp_path, monkeypatch)
    (ep / "refs").mkdir()
    (ep / "look").mkdir()
    for n in ("refs/grey_harbour.high.jpg", "refs/char_01_hero.jpg", "look/frame.jpg"):
        Image.new("RGB", (8, 8)).save(ep / n)
    (ep / "look" / "plan.json").write_text('{"light": {"id": "grey_harbour"}}', encoding="utf-8")
    for n in ("film.js", "index.html"):
        (ep / n).write_text("1", encoding="utf-8")
    (ep / "look" / "frame.txt").write_text(director.film_sha(ep), encoding="utf-8")
    ev, m = {"step": "look"}, {"verdict": "pass", "fixes": []}
    sent = lambda: [Path(f).name for f in director.step_packet(ep, "look", ev, m)["files"] if not Path(f).name.startswith("sight_")]
    shots = []

    def shoot(args, **kw):
        shots.append(args)
        out = Path(args[args.index("--dir") + 1])
        out.mkdir(parents=True, exist_ok=True)
        Image.new("RGB", (8, 8), "red").save(out / "t1.30.jpg")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    from pipeline import look

    monkeypatch.setattr(look.subprocess, "run", shoot)
    assert sent() == ["frame.jpg"] and not shots
    (ep / "look" / "frame.txt").write_text("the film before", encoding="utf-8")     # a fix round changed the film: the old frame is another film's picture, a new one is shot
    old = (ep / "look" / "frame.jpg").read_bytes()
    assert sent() == ["frame.jpg"] and len(shots) == 1 and (ep / "look" / "frame.jpg").read_bytes() != old
    assert sent() == ["frame.jpg"] and len(shots) == 1     # and only once
    (ep / "look" / "frame.jpg").unlink()
    monkeypatch.setattr(look.subprocess, "run", lambda *a, **k: SimpleNamespace(returncode=1, stdout="", stderr="no browser"))
    assert sent() == []                                    # no frame of this film: nothing to judge, never the anchor, never a pass
    res = director.judge(director.step_packet(ep, "look", ev, m), m, claude=answer("pass"), free=None)
    assert res["verdict"] == "fix" and "judge:no-evidence" in kinds(res) and "no browser" in str(res["fixes"])
    (ep / "look" / "plan.json").unlink()   # no look plan, but the film is built: still its own frame (refs/ held samples of another scene, flour film, 28 Dec)
    assert sent() == []
    (ep / "film.js").unlink()   # nothing built yet (the image-tool route): refs/ is this film's own look target, as before
    assert sorted(sent()) == ["char_01_hero.jpg", "grey_harbour.high.jpg"]


@pytest.mark.parametrize("strict", [False, True])
@pytest.mark.parametrize("step", ["script", "look", "rough", "mid", "final"])
def test_every_judge_is_told_that_a_finding_names_a_fault(step, strict):
    """23 Dec, tea-bag: the judge passed the script and wrote praise as notes ("the claims are all backed ... the 'floating' detail"). The hand words in it made them
    blocking, as they must for a real note, and the script failed on praise. What blocks stays as it was; the judge is told what a finding is."""
    p = director.judge_prompt({"episode": "x", "step": step, "stage": None, "film_sha": "a", "lines": [], "work": "free"}, strict)
    assert "A FINDING NAMES A FAULT" in p and "what is wrong, where, and the change that repairs it" in p and "No fault = an empty list" in p and "stays as asked above" in p     # a judge told to explain there wrote sentences, and only a bare yes counts
    assert director.judge_rules.sort_finding({"about": "hand", "severity": "note", "what": "a gap between the hand and the box", "fix": "close it"}) == "block"      # 1f5: the judge names the subject, no word search


def test_reel_frames_never_reach_a_judge(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    monkeypatch.setattr(director, "_rules_mod", lambda: type("R", (), {"build_packet": staticmethod(lambda ep, st: (None, "no key stills"))}))
    ev = director.evidence(ep, "rough", [])
    pk = director.step_packet(ep, "rough", ev, director.machine_verdict(ev))
    assert all("reel_ref" not in f and "segmentzerostories" not in f for f in pk["files"] + pk["style_refs"])
    assert all("look_pack" in f for f in pk["style_refs"])


def test_the_claude_judge_has_a_turn_for_every_image(monkeypatch):
    """Live green rough (14 Dec): Claude opened the 23 images one per turn and answered on turn 24 of 30; a film with more
    grip crops would have hit the turn cap and lost its judge."""
    from pipeline import brain

    seen = {}
    monkeypatch.setattr(brain, "USED", {"claude": 0, "free": 0, "limit": None})
    monkeypatch.setattr(brain, "call_claude", lambda prompt, **k: seen.update(k) or "{}")
    director.ask_claude("judge", [f"g{j:02d}.jpg" for j in range(40)])
    assert seen["max_turns"] >= 41 and seen["tools"] == "Read" and seen["timeout"] == director.JUDGE_TIMEOUT


@pytest.mark.parametrize("strict", [False, True])
def test_the_judge_brief_fits_before_the_slice(strict):
    """judge_prompt slices the fixed brief at the cap, so the cap alone hides growth: the director packet, the step block and the
    whole mistakes log must fit with room left for the owner's-eye checklist (1f2: the log grew 3.2k in one session)."""
    d = director.packets("director")
    for step in director.STEPS:
        fixed = "\n\n".join([d["judge_free" if strict else "judge_claude"].strip(), d.get(f"step_{step}", "").strip(), "MISTAKES (read first):\n" + director.mistakes_packet()])
        assert len(fixed) <= director.JUDGE_BRIEF_CAP - 5000, (step, len(fixed))


def test_the_packet_command_prints_codes_severities(tmp_path, monkeypatch, capsys):
    """1f5: a hand finding the judge called a note was filtered out of the printed answer, so sz_rules read a note and its checker row could pass."""
    (tmp_path / "t.jpg").write_bytes(b"x")
    pk = tmp_path / "packet.json"
    pk.write_text(json.dumps({"stage": "animatic", "film_sha": "abc123", "files": [str(tmp_path / "t.jpg")], "grips": []}), encoding="utf-8")
    monkeypatch.setattr(director, "canary", lambda code, out: None)
    real = director.judge
    said = [{"about": "hand", "severity": "note", "where": "1 s", "what": "the carrying hand is hidden"}, {"about": "light", "severity": "note", "where": "2 s", "what": "warmer"}]
    monkeypatch.setattr(director, "judge", lambda p, m, **k: real(p, m, claude=answer("pass", findings=said), free=None))
    director.main(["packet", str(pk)])
    out = json.loads(capsys.readouterr().out)
    assert out["pass"] is False and [(f["severity"], f["what"]) for f in out["findings"]] == [("blocking", "the carrying hand is hidden"), ("note", "warmer")]


def test_another_judge_rule_is_another_input(monkeypatch):
    pk = {"film_sha": "f", "step": "rough"}
    old = director.input_key(pk)
    monkeypatch.setattr(director, "JUDGE_RULE", "next")
    assert director.input_key(pk) != old


def test_a_closed_answer_with_its_reason_is_an_answer():
    """25 Dec: eight answers like "yes: the captain is in the frame" were counted as no answer, so every free look step was rejected."""
    said = director.said
    assert [said(x) for x in ("yes", "Yes: all three are there", "no: cut at the edge", "No.", "unsure: only one frame", "yes, both", "no - too dark")] == ["yes", "yes", "no", "no", "unsure", "yes", "no"]
    assert [said(x) for x in ("no people sit here", "not sure", "yesterday", "", None, "maybe")] == [""] * 6


def test_an_outage_is_not_a_verdict_that_sticks():
    """No judge answered = reject for that run (fail closed), but the next real answer on the same input stands by itself."""
    store, none = {}, {"verdict": "reject", "judge": "none", "fixes": [{"kind": "judge:none", "what": "no judge answered", "where": "judge", "fix": "run again"}]}
    assert director.stable(dict(none), "k", store)["verdict"] == "reject" and not store
    store["k"] = [{"verdict": "reject", "fixes": none["fixes"]}]   # kept by an older version
    assert director.stable({"verdict": "pass", "judge": "claude", "fixes": []}, "k", store)["verdict"] == "pass"
    real = {"verdict": "fix", "judge": "claude", "fixes": [{"kind": "judge:blocking", "what": "a gap", "where": "1 s", "fix": "close it"}]}
    director.stable(dict(real), "k", store)
    assert director.stable({"verdict": "pass", "judge": "claude", "fixes": []}, "k", store)["verdict"] == "fix"   # a real finding still sticks


def test_a_year_in_words_is_a_gap_and_no_crash(tmp_path):
    need = {"kind": "train", "power": "electric", "year": "before 2017 (no source gives it)", "region": "India"}
    assert any("year is no single number" in g for g in director.need_gaps(need)) and not director.need_gaps(dict(need, year="2017"))
    assert director.match(need, {"loco": {"kind": "train", "power": "electric", "era": [1990, 2020], "region": "India"}}, log=tmp_path / "m.jsonl")["hit"] is None


def test_a_model_built_in_the_episode_cannot_hide_behind_a_library_name(tmp_path):
    ep = tmp_path / "x"
    (ep / "sets").mkdir(parents=True)
    (ep / "props").mkdir()
    (ep / "sets" / "unsaved_depot.js").write_text("", encoding="utf-8")
    (ep / "props" / "loco.js").write_text("", encoding="utf-8")
    (ep / "film.js").write_text("import * as D from './sets/unsaved_depot.js';\nimport * as O from './props/loco.js';\n", encoding="utf-8")
    assert director.own_builds(ep) == ["unsaved_depot"]
    need = {"what": "the depot", "kind": "railway depot", "traction": "none", "year": 1896, "region": "US", "module": "depot"}
    found = director.model_check([need], director.modules_of(ep), own=director.own_builds(ep))
    assert [f["kind"] for f in found] == ["model:no-facts"] and "unsaved_depot" in found[0]["what"]
