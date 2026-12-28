"""1f3: who did the work (Claude or a free model), the stricter rule set for free-model work, the blind judge, and the goldens over
both judges x both rule sets. Fixtures (tests/fixtures/director/, sz/ours/tests/director_fixtures.py):
- green_rough.json: the FIXED green film (every machine row passes, the 1f3 hand rules included) = GOOD;
- green_1f2.json: the frozen 14 Dec green film with the 1f3 rules = BAD on machine rows alone;
- train_robbery.json: BAD (as in 1f);
- green_rough_1f2_old.json + claude_work_1f2_verdicts.json: Claude's work must get the 1f2 director's verdicts byte for byte.
No model is called: the judges are injected."""

import json

import pytest

from pipeline import director
from tests.test_director import FIX, SIGHT, _episode, all_yes, answer, boom, hands_ok, kinds, load, packet, twice


@pytest.fixture(autouse=True)
def _findings_log(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_FINDINGS_LOG", str(tmp_path / "data" / "sz_findings.jsonl"))   # never data/


def work(ev, who):
    return dict(ev, work=who)


def free_answers():
    return {f"w{i}": "yes" for i in range(1, len(director.QUESTIONS_FREE) + 1)}


JUDGES = ("claude", "free")
SETS = ("claude", "free")


def run_judge(ev, judge_side, rule_set, hands=None, verdict="pass", extra_answers=None):
    """One golden judging: the injected judge on `judge_side` answers `verdict` with every hand ok (unless given), on work of `rule_set`."""
    e = work(ev, rule_set)
    pk = dict(packet(e), **({"work": "free"} if rule_set == "free" else {}))
    h = hands_ok(e) if hands is None else hands
    if judge_side == "claude":
        ans = dict(extra_answers or {}, **(free_answers() if rule_set == "free" else {}))
        return director.judge(pk, director.machine_verdict(e), claude=answer(verdict, answers=ans, hands=h), free=None)
    return director.judge(pk, director.machine_verdict(e), claude=boom, free=answer(verdict, answers=all_yes(), hands=h))


# ───────────────────────── goldens: 2 judges x 2 rule sets ─────────────────────────
@pytest.mark.parametrize("judge_side", JUDGES)
@pytest.mark.parametrize("rule_set", SETS)
def test_train_robbery_is_rejected_by_every_judge_and_rule_set(judge_side, rule_set):
    ev = load("train_robbery.json")
    res = twice(lambda: run_judge(ev, judge_side, rule_set))
    assert res["verdict"] == "reject" and {"step:skipped", "model:era", "stagecheck:hand-in-prop"} <= kinds(res)


@pytest.mark.parametrize("judge_side", JUDGES)
@pytest.mark.parametrize("rule_set", SETS)
def test_the_fixed_green_film_passes_every_judge_and_rule_set(judge_side, rule_set):
    ev = load("green_rough.json")
    assert ev["grips"] and not ev["stagecheck"]["findings"]
    res = twice(lambda: run_judge(ev, judge_side, rule_set))
    assert res["verdict"] == "pass", res["fixes"]


@pytest.mark.parametrize("judge_side", JUDGES)
@pytest.mark.parametrize("rule_set", SETS)
def test_the_1f2_green_film_fails_on_machine_rows_alone(judge_side, rule_set):
    """The live judge's 1f2 findings are machine findings now: no model is asked about a film whose machine rows fail."""
    ev = load("green_1f2.json")
    m = director.machine_verdict(work(ev, rule_set))
    assert m["verdict"] in ("fix", "reject")
    assert {"stagecheck:hand-in-surface", "stagecheck:take-jump", "stagecheck:hand-snap", "stagecheck:hand-absent"} <= kinds(m)
    res = run_judge(ev, judge_side, rule_set)   # even when a judge says pass, the machine fixes stay
    assert res["verdict"] != "pass" and "stagecheck:hand-in-surface" in kinds(res)


def test_claude_work_keeps_the_1f2_verdicts_byte_for_byte():
    want = json.loads((FIX / "claude_work_1f2_verdicts.json").read_text(encoding="utf-8"))
    for name, expect in want.items():
        ev = load(name)
        hands = hands_ok(ev)
        m = director.machine_verdict(ev)
        j = director.judge(packet(ev), m, claude=answer("pass", hands=hands), free=None)
        j2 = director.judge(packet(ev), m, claude=answer("pass", hands=dict(hands, **({"g01": "inside"} if hands else {}))), free=None)
        assert json.loads(json.dumps([m, j, j2], sort_keys=True)) == expect, name


# ───────────────────────── the free-work rule set ─────────────────────────
def test_free_work_is_stricter_whoever_judges():
    ev = load("green_rough.json")
    e = work(ev, "free")
    # a hand nobody vouched for: Claude's work gets a fix, free work is doubt = reject, with Claude judging
    assert run_judge(ev, "claude", "claude", hands={})["verdict"] == "fix"
    res = run_judge(ev, "claude", "free", hands={})
    assert res["verdict"] == "reject" and "doubt" in kinds(res)
    # Claude judging free work answers the strict questions too: an unsure one rejects, a no is a fix
    pk = dict(packet(e), work="free")
    res = director.judge(pk, director.machine_verdict(e), claude=answer("pass", answers=dict(free_answers(), w3="unsure"), hands=hands_ok(e)), free=None)
    assert res["verdict"] == "reject"
    res = director.judge(pk, director.machine_verdict(e), claude=answer("pass", answers=dict(free_answers(), w2="no"), hands=hands_ok(e)), free=None)
    assert res["verdict"] == "fix" and "judge:no" in kinds(res)
    res = director.judge(pk, director.machine_verdict(e), claude=answer("pass", answers=dict(free_answers(), w2="no: l7, nobody holds the key"), hands=hands_ok(e)), free=None)      # the place goes to the maker too
    assert any(f["kind"] == "judge:no" and f["what"].endswith("The judge: l7, nobody holds the key") for f in res["fixes"]) and director.reason("yes") == director.reason(None) == ""
    assert "FREE-MODEL WORK" in director.judge_prompt(pk, False) and "FREE-MODEL WORK" not in director.judge_prompt(packet(ev), False)


def test_free_work_has_tighter_limits_and_more_rounds():
    rows = [{"stage": "animatic", "rule": "x", "ok": True, "detail": "ok"}]
    many = {"findings": [{"rule": "pop", "t": i, "who": f"cup {i}", "msg": "pops"} for i in range(13)]}
    ev = {"step": "rough", "done_steps": ["script", "look"], "rules": rows, "stagecheck": many, "needs": [], "modules": [], "years": []}
    assert director.machine_verdict(ev)["verdict"] == "fix"                       # 13 problems: Claude's work repairs it
    assert director.machine_verdict(dict(ev, work="free"))["verdict"] == "reject"  # free work: over REJECT_AT free (12) = make it again
    one = dict(ev, stagecheck={"findings": [{"rule": "pop", "t": 1, "who": "cup", "msg": "pops"}]})
    assert director.machine_verdict(dict(one, round=3))["verdict"] == "reject"
    assert director.machine_verdict(dict(one, round=3, work="free"))["verdict"] == "fix"   # more fix rounds for free work
    assert director.machine_verdict(dict(one, round=director.MAX_ROUNDS_FREE, work="free"))["verdict"] == "reject"
    nosc = dict(ev, stagecheck=None)
    assert director.machine_verdict(nosc)["verdict"] == "pass" and director.machine_verdict(dict(nosc, work="free"))["verdict"] == "reject"   # doubt = reject


def test_free_scripts_must_follow_a_worked_example_of_their_niche():
    lines = [{"id": f"l{i}", "text": " ".join(["word"] * 15)} for i in range(1, 13)]
    good = {"lang": "en", "niche": "heist", "lines": lines, "plant": {"line": "l4", "object": "glove"}}
    assert director.template_check(good) == []
    assert {f["kind"] for f in director.template_check(dict(good, niche="cooking"))} == {"work:example"}
    assert len(director.template_check(dict(good, lines=lines[:8]))) == 2              # line count and word count
    assert len(director.template_check(dict(good, plant={"line": "l9"}))) == 1         # planted where the template does not
    rows = [{"stage": s, "rule": "x", "ok": True} for s in ("story", "voice")]
    ev = {"step": "script", "done_steps": [], "rules": rows, "needs": [], "modules": [], "years": [], "script": dict(good, niche="")}
    assert director.machine_verdict(ev)["verdict"] == "pass"                           # Claude's script: no template
    assert "work:example" in kinds(director.machine_verdict(dict(ev, work="free")))


def test_every_step_records_its_worker_through_a_backup_swap(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    director.start_video(ep)
    for s in ("script", "look"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": [], "worker": "claude"}, "f1")
    (director.qc_dir(ep) / "stagecheck.json").write_text(json.dumps({"findings": []}), encoding="utf-8")   # no stagecheck = doubt = reject for free work
    seen, env = [], []
    bad = [{"stage": "animatic", "rule": "camcheck", "ok": False, "detail": "frame barely changes", "evidence": ""}]

    def runner(ep_, stage):
        env.append(director.os.environ.get("SZ_WORK"))
        return False, {"rows": bad}

    def maker(step, brief, fixes):   # Claude is out: the free side writes the fix (a backup swap)
        seen.append(brief)
        return "free"

    res = director.run_step(ep, "rough", maker=maker, claude=None, free=None, runner=runner, worker="claude")
    assert env[0] is None and env[-1] == "free"                    # the free fix is measured with the free hand limits
    assert res["worker"] == "free" and res["work"] == "free" and res["round"] == director.MAX_ROUNDS_FREE
    assert director.record(ep, "rough")["worker"] == "free" and director.stamp(ep)["steps"]["rough"]["worker"] == "free"
    assert director.work_of(ep, "mid", "claude") == "free"        # free work earlier in the film: the next steps stay free
    assert director.work_of(ep, "rough", "claude") == "claude"
    assert "SZ_WORK" not in director.os.environ
    assert res["workers"] == ["claude", "free"]
    # sticky: a Claude fix round after free work keeps the free rules in that step
    director.write_record(ep, "rough", {"verdict": "pass", "fixes": [], "worker": "claude"}, "f1")   # an all-Claude film so far
    assert director.work_of(ep, "mid", "claude") == "claude"
    turns = iter(["free", "claude", "claude", "claude", "claude"])
    res = director.run_step(ep, "mid", maker=lambda *a: next(turns), claude=None, free=None, runner=runner, worker="claude")
    assert res["work"] == "free" and res["worker"] == "claude"


def test_the_worker_of_a_brain_call_is_who_answered(monkeypatch):
    from pipeline import brain

    before = dict(brain.USED)
    assert director.worker_since(before) == "claude"
    monkeypatch.setitem(brain.USED, "free", before["free"] + 1)   # brain's hidden hand-over: a free model answered
    assert director.worker_since(before) == "free"


def test_free_judge_prompt_unchanged_by_the_work_tag_of_claudes_work():
    ev = load("green_rough.json")
    assert director.judge_prompt(packet(ev), True) == director.judge_prompt(packet(work(ev, "claude")), True)


# ───────────────────────── the blind judge ─────────────────────────
def test_the_blind_judge_sees_no_machine_fixes_no_episode_and_no_where():
    ev = load("train_robbery.json")
    m = director.machine_verdict(ev)
    pk = dict(packet(ev), episode="train-robbery", machine={"verdict": m["verdict"], "fixes": m["fixes"][:40]})
    pk = dict(pk, files=["ws/qc/train-robbery/key/t1.39.jpg"], grips=[{"file": "ws/qc/train-robbery/grips/g00_t0.90.jpg", "t": .9, "prop": "sack"}])
    informed, blind = director.judge_prompt(pk, False), director.judge_prompt(pk, False, blind=True)
    assert "train-robbery" in informed and '"machine"' in informed and "1963" in informed   # the mistakes log names the film's faults
    assert "train-robbery" not in blind and '"machine"' not in blind and "MISTAKES (read first)" not in blind and "1963" not in blind
    seen = {}

    def peek(prompt, files):   # what the blind judge is given: no film name in the prompt or in any image path
        seen.update(prompt=prompt, files=files)
        return answer("reject", hands=hands_ok(ev))(prompt, files)

    director.judge(pk, m, claude=peek, free=None, blind=True)
    assert "train-robbery" not in seen["prompt"] and not any("train-robbery" in f for f in seen["files"]) and "g00_t0.90.jpg" in seen["prompt"]
    assert director.input_key(pk) != director.input_key(pk, blind=True)   # never merged in stable()
    store = {}
    a = director.judge(pk, m, claude=answer("reject", hands=hands_ok(ev)), free=None, store=store)
    b = director.judge(pk, m, claude=answer("pass", hands=hands_ok(ev)), free=None, store=store, blind=True)
    assert b["blind"] and "stable" not in b and a["verdict"] == "reject"


def test_live_golden_has_a_blind_mode_that_logs_disagreements():
    src = (director.OURS / "tests" / "live_golden.py").read_text(encoding="utf-8")
    assert "--blind" in src and "disagree" in src
    assert SIGHT  # the shared helpers stay importable


def test_too_many_judge_findings_reject_whatever_the_judge_says():
    """1f3 blind live run: Claude said fix with 45 blocking findings on train-robbery once and reject the next time."""
    ev = load("green_rough.json")
    m = director.machine_verdict(ev)
    many = [{"what": f"finding {i}", "where": f"{i} s", "fix": "x"} for i in range(31)]
    res = director.judge(packet(ev), m, claude=answer("fix", hands=hands_ok(ev), fixes=many), free=None)
    assert res["verdict"] == "reject"
    res = director.judge(packet(ev), m, claude=answer("fix", hands=hands_ok(ev), fixes=many[:5]), free=None)
    assert res["verdict"] == "fix"
    told_twice = [{"severity": "blocking", "time": f["where"], "what": f["what"], "fix": "x"} for f in many[:20]]
    res = director.judge(packet(ev), m, claude=answer("fix", hands=hands_ok(ev), fixes=many[:20], findings=told_twice), free=None)
    assert res["verdict"] == "fix"   # 20 issues told as fixes and as findings count once
    res = director.judge(dict(packet(work(ev, "free")), work="free"), director.machine_verdict(work(ev, "free")),
                         claude=answer("fix", answers=free_answers(), hands=hands_ok(ev), fixes=many[:13]), free=None)
    assert res["verdict"] == "reject"   # free work: the free limit (12)


def test_the_script_step_is_judged_on_words_not_on_pictures():
    """1f4, live: every free script was rejected because Claude had to answer eight questions about pictures that do not exist yet. The script
    step asks eight questions about the words; doubt stays a reject, and every picture step keeps the picture questions."""
    story = {"plant": {"line": "l4", "object": "barrel"}, "payoff": {"line": "l11", "object": "barrel"}, "facts": ["the barrel was empty"]}
    pk = {"episode": "e", "step": "script", "film_sha": "abc123", "files": [], "grips": [], "lines": [], "needs": [], "work": "free", "story": story}
    text = director.judge_prompt(pk, False)
    assert all(q in text for q in director.QUESTIONS_SCRIPT) and not any(q in text for q in director.QUESTIONS_FREE) and "the barrel was empty" in text
    assert len(director.QUESTIONS_SCRIPT) == len(director.QUESTIONS_FREE)
    m = {"verdict": "pass", "fixes": [], "problems": 0, "strict": False, "work": "free"}
    say = lambda **over: director.judge(pk, m, claude=answer("pass", answers=dict(free_answers(), **over)), free=None)["verdict"]
    assert say() == "pass" and say(w6="no") == "fix" and say(w6="unsure") == "reject"
    rough = director.judge_prompt(dict(pk, step="rough"), False)
    assert all(q in rough for q in director.QUESTIONS_FREE) and not any(q in rough for q in director.QUESTIONS_SCRIPT)


def test_left_out_w_questions_are_asked_once_more_and_nothing_gets_milder(tmp_path):
    """26 Dec: the judge passed a film and skipped every W question. The missing answers are asked for once; a second answer can only add faults."""
    pk = {"episode": "x", "step": "look", "film_sha": "f", "files": [str(tmp_path / "a.jpg")], "work": "free", "questions": ["ok?"], "lines": []}
    machine = {"verdict": "pass", "fixes": [], "problems": 0}
    n = len(director.questions_of(pk))
    full = {f"w{i}": "yes" for i in range(1, n + 1)}

    def run(*answers):
        asked = []

        def claude(prompt, files):
            asked.append(prompt)
            return json.dumps({"film_sha": "f", "verdict": "pass", "answers": {"1": "fine"}, "findings": [], "fixes": [], **answers[min(len(asked), len(answers)) - 1]})
        r = director.judge(dict(pk), machine, claude=claude, free=None, primary="claude")
        return r["verdict"], len(asked)

    assert run({}, {"answers": full}) == ("pass", 2)
    assert run({"answers": full}) == ("pass", 1)                                              # a whole answer is never asked again
    assert run({"answers": {**full, "w1": "no"}}, {"answers": full})[1] == 1                    # nor is a "no"
    assert run({}, {}) == ("reject", 2)                                                        # still missing = doubt = reject
    assert run({}, {"answers": {**full, "w2": "no"}})[0] == "fix"
    assert run({}, {"answers": full, "verdict": "reject"})[0] == "reject"                       # the stricter verdict stands
    assert run({}, {"answers": full, "findings": [{"about": "hand", "severity": "blocking", "file": "a.jpg", "where": "a.jpg", "what": "a hand floats", "viewer": "nobody holds it", "fix": "close the hand"}]})[0] == "fix"


def test_a_yes_or_no_counts_wherever_the_judge_wrote_it():
    """26 Dec, world-cup: eight "yes" one level too high were read as no answer. A "no" there counts just the same, and nothing inside is replaced."""
    r = director._reply('{"verdict": "pass", "answers": {"1": "fine", "W2": "no"}, "w1": "yes: seen", "W2": "yes", "w3": "no: cut off"}')
    assert r["answers"] == {"1": "fine", "w1": "yes: seen", "w2": "no", "w3": "no: cut off"} and set(r) == {"verdict", "answers"}
    assert director._reply('{"verdict": "pass", "w1": "no"}')["answers"] == {"w1": "no"}
    assert director._reply("no json") is None and director._reply('{"verdict": "pass"}') == {"verdict": "pass"}
