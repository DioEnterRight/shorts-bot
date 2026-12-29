"""One rough, one mid, one final (owner, 26 December 2026). The director reads each once; a named fault goes on until somebody calls it gone; nothing posts before that."""
import json
import re
from pathlib import Path

import pytest

from pipeline import director, sz_gate
from pipeline.director import one_draw

FAULT = {"about": "hand", "severity": "blocking", "file": "t3.00.jpg", "where": "3.0 s, left fist", "what": "the fist floats", "viewer": "nobody holds it", "fix": "close the fist"}


@pytest.fixture
def film(tmp_path, monkeypatch):
    from PIL import Image

    ep = tmp_path / "ws" / "episodes" / "x"
    ep.mkdir(parents=True)
    (ep / "lines.json").write_text(json.dumps({"lines": [{"id": "l1", "text": "a", "shows": ["a"]}], "models": []}), encoding="utf-8")
    (ep / "timeline.json").write_text(json.dumps({"film_dur": 9, "words": [{"w": "a", "t0": 0, "t1": 4, "line": "l1"}, {"w": "b", "t0": 4, "t1": 8, "line": "l2"}]}), encoding="utf-8")
    (ep / "film.js").write_text("1", encoding="utf-8")
    (ep / "audio").mkdir()
    (ep / "audio" / "events.json").write_text(json.dumps([{"i": 0, "dt": 0, "sfx": "tap", "db": -12, "kind": "hit", "event": "a tap"}]), encoding="utf-8")
    still = tmp_path / "t3.00.jpg"
    Image.new("RGB", (108, 192), "grey").save(still)
    real = director._rules_mod()

    class Rules:
        film_sha = staticmethod(lambda e: "f" + (e / "film.js").read_text(encoding="utf-8"))
        build_packet = staticmethod(lambda e, st: ({"files": [str(still)], "grips": [], "questions": ["q"]}, ""))
        lock_stills = staticmethod(lambda e, out: (e.parents[1] / out).mkdir(parents=True, exist_ok=True) or [(e.parents[1] / out / f"t{t}.jpg").write_bytes(b"x") for t in ("0.00", "1.50")] and 0)
        mid_repaired = staticmethod(real.mid_repaired)
    monkeypatch.setenv("SZ_FINDINGS_LOG", str(tmp_path / "findings.jsonl"))
    for name in ("LOOK", "VARIETY", "SOUND"):                 # the channel's memories stay out of a stand-in film
        monkeypatch.setenv(f"SZ_{name}_HISTORY", str(tmp_path / f"{name}.json"))
    monkeypatch.setattr(director, "_rules_mod", lambda: Rules)
    director.start_video(ep)
    for s in ("script", "look"):
        director.write_record(ep, s, {"verdict": "pass", "fixes": []}, "f1")
    (director.qc_dir(ep) / "stagecheck.json").write_text(json.dumps({"findings": [], "cuts": []}), encoding="utf-8")
    return ep


def ok(ep, stage):
    return True, {"rows": [{"stage": stage, "rule": "x", "ok": True, "detail": "ok"}]}


def judge(log, *say):
    """A judge that names what it is told to; every word on an earlier fault comes from `earlier`."""
    left = list(say)

    def claude(prompt, files):
        log.append(prompt)
        got = left.pop(0) if len(left) > 1 else left[0]
        ids = re.findall(r"(?m)^(e\d\d)\. ", prompt)
        n = len(re.findall(r"(?m)^v\d\d = ", prompt))
        return json.dumps({"film_sha": None, "sight": re.search(r"sight_(\d{4})\.png", files[0]).group(1), "verdict": "fix" if got.get("findings") else "pass", "findings": got.get("findings", []),
                           "earlier": {i: got.get("earlier", "gone") for i in ids}, "gaps": {f"v{i:02d}": "none" for i in range(1, n + 1)}, "sound": {f"s{i}": "yes" for i in range(1, 9)}, "answers": {"1": "yes"}})
    return claude


def step(ep, name, claude, **k):
    return director.run_step(ep, name, claude=claude, free=None, runner=ok, primary="claude", worker="claude", **k)


def test_a_stage_is_read_once_and_its_fault_goes_on(film):
    asked, made = [], []
    res = step(film, "rough", judge(asked, {"findings": [FAULT]}), maker=lambda *a: made.append(a))
    assert res["verdict"] == "fix" and len(asked) == 1 and not made                       # no second rough, whatever was named
    assert director.done_steps(film) == ["script", "look", "rough"] and len(director.open_faults(film)) == 1
    assert step(film, "rough", judge(asked, {}))["already_read"] and len(asked) == 1 and len(director.open_faults(film)) == 1       # a second reading would forget the fault
    (film / "film.js").write_text("2", encoding="utf-8")
    res = step(film, "mid", judge(asked, {}))
    assert "the fist floats" in asked[-1].split("EARLIER")[1] and res["verdict"] == "pass" and director.open_faults(film) == []


def test_a_film_with_an_open_fault_never_posts(film):
    """The bar is where it was: whatever the final's own word, a named fault that nobody has called gone stops the post, in the bot and in publish.py."""
    step(film, "rough", judge([], {"findings": [FAULT]}))
    step(film, "mid", judge([], {"earlier": "unsure"}))
    assert len(director.open_faults(film)) == 1                                            # "unsure" repairs nothing
    for word in ("still", "unsure"):
        assert step(film, "final", judge([], {"earlier": word}))["verdict"] != "pass" and not director.may_post(film)[0]
    director.write_record(film, "final", {"verdict": "pass", "judge": "claude", "fixes": []}, "f1")      # a pass that never asked about it
    good, why = director.may_post(film)
    assert not good and "the fist floats" in why
    stamp = director.stamp(film)
    assert stamp["open_faults"] == 1 and not director.post_allowed({"engine": "sz", "sz_director": stamp})[0]
    assert not director.post_allowed({"engine": "sz", "sz_director": dict(stamp, may_post=True, open_faults=1)})[0]
    (film / "film.js").write_text("2", encoding="utf-8")                                   # the repair
    last = step(film, "final", judge([], {}))
    assert last["verdict"] == "pass" and director.may_post(film)[0], last["fixes"]
    assert director.post_allowed({"engine": "sz", "sz_director": director.stamp(film)})[0]


def test_a_skipped_question_is_asked_once_more_on_the_same_pictures(film):
    asked = []
    step(film, "rough", judge([], {"findings": [FAULT]}))
    assert step(film, "mid", judge(asked, {"earlier": "unsure"}, {}))["verdict"] == "pass" and len(asked) == 2 and director.open_faults(film) == []


@pytest.mark.parametrize("who", ["machine", "none"])
def test_a_stage_nobody_has_read_is_not_behind_the_film(film, who):
    director.write_record(film, "rough", {"verdict": "fix", "judge": who, "fixes": [{"kind": "judge:none", "what": "x"}]}, "f1")
    assert "rough" not in director.done_steps(film)
    stamp = director.stamp(film)
    stamp["steps"].update({s: {"verdict": "pass"} for s in ("mid", "final")})
    assert not director.post_allowed({"engine": "sz", "sz_director": stamp})[0]


def test_the_machine_rules_may_take_rounds(film):
    n, fixes = [0], []

    def runner(ep, stage):
        n[0] += 1
        return n[0] > 2, {"rows": [{"stage": stage, "rule": "framecheck", "ok": n[0] > 2, "detail": "head cut"}]}
    asked = []
    res = director.run_step(film, "rough", maker=lambda s, b, f: fixes.append(f), claude=judge(asked, {}), free=None, runner=runner, primary="claude", worker="claude")
    assert res["verdict"] == "pass" and len(fixes) == 2 and len(asked) == 1


def test_a_repaired_final_is_asked_only_about_its_repaired_places(film):
    for s in ("rough", "mid"):
        step(film, s, judge([], {}))
    asked = []
    assert step(film, "final", judge(asked, {"findings": [FAULT]}))["verdict"] == "fix" and "REPAIR LOOK" not in asked[-1] and "SOUND (answers" in asked[-1]
    (film / "film.js").write_text("2", encoding="utf-8")
    res = step(film, "final", judge(asked, {}))
    assert res["verdict"] == "pass" and "REPAIR LOOK" in asked[-1] and "the fist floats" in asked[-1] and "SOUND (answers" not in asked[-1]
    assert len(one_draw.load(director.qc_dir(film) / "director_final_read.json")) == 1 and director.open_faults(film) == []


def test_a_question_the_first_reading_left_open_is_asked_again_with_the_whole_film(film):
    """Reading 1 names a fault and leaves a grip elsewhere without a word: the second reading may not look at the repaired place alone."""
    for s in ("rough", "mid"):
        step(film, s, judge([], {}))
    assert step(film, "final", judge([], {"findings": [FAULT]}))["verdict"] == "fix"
    p = director.record_path(film, "final")
    rec = json.loads(p.read_text(encoding="utf-8"))
    p.write_text(json.dumps(dict(rec, fixes=[*rec["fixes"], {"kind": "hands:unanswered", "what": "grip g07: no word", "where": "g07_t8.00.jpg"}])), encoding="utf-8")
    (film / "film.js").write_text("2", encoding="utf-8")
    asked = []
    step(film, "final", judge(asked, {}))
    assert "REPAIR LOOK" not in asked[-1] and "the fist floats" in asked[-1] and "SOUND (answers" in asked[-1]


def test_gate_b_is_recorded_when_the_director_runs_one_stage_at_a_time(film, monkeypatch):
    import sz_rules as z

    monkeypatch.setattr(z, "film_sha", director.film_sha)
    monkeypatch.setattr(z, "lock_stills", lambda ep, out: 0)
    monkeypatch.setattr(z, "sha", lambda p: "s")
    R = z.Report(film)
    R.add("hook", "hook render", True, "")
    z.gate_records(film, R, "hook")
    assert z.status_get(film, "Gate B") is None                                            # nobody has measured this film
    A = z.Report(film)
    A.add("animatic", "x", True, "")
    z.gate_records(film, A, "animatic")
    z.gate_records(film, R, "hook")
    assert "pass" in z.status_get(film, "Gate B")
    (film / "film.js").write_text("2", encoding="utf-8")
    z.status_line(film, "Gate B", "closed")
    z.gate_records(film, R, "hook")
    assert z.status_get(film, "Gate B") == "closed"                                        # measured, but another film


def test_only_the_moments_near_a_repair_are_looked_at():
    pk = {"files": ["sight_1.png", "t3.00.jpg", "t9.00.jpg", "strip_6fps.jpg", "g01_t9.00.jpg"], "grips": [{"file": "g00_t2.80.jpg", "t": 2.8}, {"file": "g01_t9.00.jpg", "t": 9}], "questions": ["q"], "gaps": True}
    got = director.repair_packet(pk, [3.0])
    assert got["files"] == ["sight_1.png", "t3.00.jpg", "strip_6fps.jpg"] and [g["t"] for g in got["grips"]] == [2.8] and got["questions"] == [] and not got["gaps"]
    assert director.questions_of(got) == [] and len(director.repair_packet(pk, [])["files"]) == 5


def test_repairs_are_seen_on_stills_and_open_the_gate(film, monkeypatch):
    import sz_rules as z

    qc = director.qc_dir(film)
    step(film, "rough", judge([], {}))
    (film / "out").mkdir()
    (film / "out" / "hook.json").write_text('{"t1": 3.5}', encoding="utf-8")
    step(film, "mid", judge([], {"findings": [FAULT]}))
    assert not director.passed_upto(film, "mid")[0]
    monkeypatch.setattr(z, "film_sha", director.film_sha)
    monkeypatch.setattr(z, "node", lambda e, *a: (1, "DIFFERENT"))                        # the repair lies in the hook: its picture changed
    assert "not shown repaired" in z.gate_b_ok(film)[1]
    (film / "film.js").write_text("2", encoding="utf-8")
    for n, w in (("stagecheck", "STAGECHECK: pass"), ("framecheck", "FRAMECHECK: pass")):
        (qc / f"{n}.log").write_text(w, encoding="utf-8")
    shots = []

    def shoot(ep, ts, out):
        from PIL import Image

        shots.append(ts)
        (qc / out).mkdir(exist_ok=True)
        for t in ts:
            Image.new("RGB", (108, 192), "grey").save(qc / out / f"t{t:.2f}.jpg")
        return sorted((qc / out).glob("*.jpg"))
    run = lambda c: director.repairs(film, claude=c, free=None, runner=ok, primary="claude", shoot=shoot)
    asked = []
    assert run(judge(asked, {"earlier": "still"}))["verdict"] == "fix" and not (qc / "mid_repaired.json").exists() and not z.gate_b_ok(film)[0]
    assert run(judge(asked, {}))["verdict"] == "pass" and shots == [[3.0]] * 2 and "REPAIR LOOK" in asked[-1]
    good, why = z.gate_b_ok(film)
    assert good and "hook repaired" in why, why
    assert director.passed_upto(film, "mid")[0]
    assert sz_gate.render_ok(film, z.__file__, lambda *a, **k: type("P", (), {"returncode": 0, "stdout": "ok", "stderr": ""})())[0]
    (film / "film.js").write_text("3", encoding="utf-8")                                  # one more change: the record is about another film
    assert not z.gate_b_ok(film)[0] and not director.passed_upto(film, "mid")[0]


def test_repairs_stop_at_a_failing_machine_rule_without_asking_anybody(film):
    asked = []
    bad = lambda ep, st: (False, {"rows": [{"stage": st, "rule": "staging + proofs", "ok": False, "detail": "hand-gap 1"}, {"stage": st, "rule": "independent checker", "ok": False}]})
    res = director.repairs(film, claude=judge(asked, {}), free=None, runner=bad)
    assert res["verdict"] == "fix" and len(res["fixes"]) == 1 and not asked


def test_the_place_of_a_fault_gives_its_seconds():
    spans = {"l1": (0, 4), "l2": (4, 8), "l3": (8, 12)}
    t = lambda **f: one_draw.times(f, spans, 12)
    assert t(where="7.4 to 9.3 s") == [7.4, 8.35, 9.3] and t(file="t13.07.jpg", where="") == [11.95] and t(where="l2, the tray") == [6] and t(where="everywhere") == [2, 6, 10]
    assert t(file=" t3.65_grid.jpg", where=" t3.65_grid.jpg 1.46-5 s, l1") == [1.46, 3.23, 3.65, 5.0]


def test_every_brain_hears_one_rough_one_mid_one_final():
    for who in ("claude-en", "claude-hi", "free-en", "free-hi"):
        assert "ONE rough, ONE mid, ONE final" in director.packets(who)["sz_steps"], who
    assert "ONE rough" in __import__("pipeline.sz_make", fromlist=["x"]).PICTURE["rough"] and "Read ONCE" in director.packets("director")["step_rough"]


def test_the_watched_film_adds_its_faults_and_an_unwatched_one_is_not_read(film):
    seen = {"kind": "judge:film-see-through", "where": "Chacha, upper right, 2.10-2.30 s", "what": "face through hair", "fix": "swap in one frame"}
    res = step(film, "rough", judge([], {}), film=lambda *a, **k: 1 / 0)
    assert res["verdict"] == "fix" and res["judge"] == "none" and "rough" not in director.done_steps(film)      # nobody watched it: not read
    res = step(film, "rough", judge([], {}), film=lambda *a, **k: {"fixes": [seen], "gone": []})
    assert res["verdict"] == "fix" and [one_draw.key(f) for f in director.open_faults(film)] == [one_draw.key(seen)]
    (film / "film.js").write_text("2", encoding="utf-8")
    res = step(film, "mid", judge([], {}), film=lambda *a, **k: {"fixes": [], "gone": [seen]})
    assert res["verdict"] == "pass" and director.open_faults(film) == []


def test_the_words_pass_alone_before_the_voice(film):
    director.record_path(film, "script").unlink()
    seen = []
    reads = lambda prompt, files: json.dumps({"film_sha": None, "verdict": "pass", "findings": [], "answers": {str(i): "yes" for i in range(1, 9)}, "variety": {f"o{i}": "yes" for i in range(1, 9)}})
    res = director.run_step(film, "script", claude=reads, free=None, runner=lambda e, st: seen.append(st) or ok(e, st), primary="claude", worker="claude", words=True)
    assert res["verdict"] == "pass" and seen == ["story"] and "script" not in director.done_steps(film)      # no voice yet: the script step is still open


def test_the_same_film_is_not_drawn_again_for_a_judge_who_answers_by_file(film, monkeypatch):
    """28 Dec 2026: every answer file made the repairs' stills once more, 30 minutes each on a machine without a graphics card."""
    drawn, d, real = [], director.qc_dir(film) / "repair", director._rules_mod()

    class Rules:
        film_sha = staticmethod(real.film_sha)

        @staticmethod
        def node(ep, *a):
            drawn.append(a[5])
            d.mkdir(parents=True)
            for t in a[5].split(","):
                (d / f"t{t}.jpg").write_bytes(b"x")
            return 0, ""
    monkeypatch.setattr(director, "_rules_mod", lambda: Rules)
    assert director.stills(film, [1.0, 2.0], "repair") == director.stills(film, [1.0, 2.0], "repair") and drawn == ["1.00,2.00"]
    director.stills(film, [1.0, 3.0], "repair")                        # another moment
    (film / "film.js").write_text("2", encoding="utf-8")
    director.stills(film, [1.0, 3.0], "repair")                        # another film
    assert drawn == ["1.00,2.00", "1.00,3.00", "1.00,3.00"]


def test_a_repair_that_was_seen_is_asked_again_only_when_its_picture_changes(film):
    from PIL import Image

    two = [dict(FAULT), dict(FAULT, file="t7.00.jpg", where="7.0 s, the tray", what="the tray hangs in the air")]
    step(film, "rough", judge([], {"findings": two}))
    colour, asked = {3.0: "grey", 7.0: "grey"}, []

    def shoot(ep, ts, out):
        d = director.qc_dir(film) / out
        d.mkdir(exist_ok=True)
        for t in ts:
            Image.new("RGB", (108, 192), colour.get(t, "grey")).save(d / f"t{t:.2f}.jpg")
        return sorted(d.glob("*.jpg"))
    n = len(director.open_faults(film))
    assert n == 2

    def says(first):      # the first fault is gone, the second still there, then both gone
        def claude(prompt, files):
            ids = re.findall(r"(?m)^(e\d\d)\. ", prompt)
            asked.append(len(ids))
            return json.dumps({"film_sha": None, "sight": re.search(r"sight_(\d{4})\.png", files[0]).group(1), "verdict": "pass", "findings": [], "earlier": {i: ("still" if first and k else "gone") for k, i in enumerate(ids)}})
        return claude
    run = lambda c: director.repairs(film, claude=c, free=None, runner=ok, primary="claude", shoot=shoot, hook=lambda *a: [])
    assert run(says(True))["verdict"] == "fix"
    colour[7.0] = "white"
    assert run(says(False))["verdict"] == "pass" and asked == [2, 1]
    assert run(says(False))["verdict"] == "pass" and asked == [2, 1]      # nothing new to see
    colour[3.0] = "black"
    run(says(False))
    assert asked == [2, 1, 1]


def test_a_fault_of_the_captions_is_looked_at_on_pictures_with_captions(film):
    from PIL import Image

    # 28 December 2026: the reader got pictures without captions, answered "unsure", and no repair could ever close the place
    words = dict(FAULT, file="t7.00.jpg", where="7.0 s, the card on the door", what="the caption 'ladder' lies across the card")
    step(film, "rough", judge([], {"findings": [dict(FAULT), words]}))
    drawn, got = [], []

    def shoot(ep, ts, out, words=False):
        d = director.qc_dir(film) / out
        d.mkdir(exist_ok=True)
        drawn.append((out, ts, words))
        for t in ts:
            Image.new("RGB", (108, 192), "grey").save(d / f"t{t:.2f}.jpg")
        return sorted(d.glob("*.jpg"))

    def claude(prompt, files):
        ids = re.findall(r"(?m)^(e\d\d)\. ", prompt)
        got.append([Path(f).parent.name for f in files[1:]])
        return json.dumps({"film_sha": None, "sight": re.search(r"sight_(\d{4})\.png", files[0]).group(1), "verdict": "pass", "findings": [], "earlier": dict.fromkeys(ids, "gone")})
    run = lambda: director.repairs(film, claude=claude, free=None, runner=ok, primary="claude", shoot=shoot, hook=lambda *a: [])
    r = run()
    assert r["verdict"] == "pass", (r, got)
    assert drawn == [("repair", [3.0], False), ("repair_words", [7.0], True)] and sorted(got) == [["repair"], ["repair_words"]]
    assert not director.of_words(FAULT) and director.of_words({"kind": "judge:film-caption", "where": "2 s"})


def test_no_reader_of_repairs_gets_more_pictures_than_it_can_open(film):
    from PIL import Image

    n, got = director.REPAIR_ROOM + 5, []
    many = [dict(FAULT, file=f"t{i * .3:.2f}.jpg", where=f"{i * .3:.2f} s, the tray", what=f"tray {i} hangs in the air") for i in range(1, n + 1)]
    step(film, "rough", judge([], {"findings": many}))
    assert len(director.open_faults(film)) == n

    def shoot(ep, ts, out):
        d = director.qc_dir(film) / out
        d.mkdir(exist_ok=True)
        for t in ts:
            Image.new("RGB", (108, 192), "grey").save(d / f"t{t:.2f}.jpg")
        return sorted(d.glob("*.jpg"))

    def claude(prompt, files):
        got.append(len(files) - 1)      # the first is the sight image
        return json.dumps({"film_sha": None, "sight": re.search(r"sight_(\d{4})\.png", files[0]).group(1), "verdict": "pass", "findings": [], "earlier": dict.fromkeys(re.findall(r"(?m)^(e\d\d)\. ", prompt), "gone")})
    assert director.repairs(film, claude=claude, free=None, runner=ok, primary="claude", shoot=shoot, hook=lambda *a: [])["verdict"] == "pass"
    assert sorted(got) == [5, director.REPAIR_ROOM]
