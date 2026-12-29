"""The judge's closed fields (pipeline/judge_rules.py). Offline.
RECORDED = a real judge's answer kept in a fixture. HAND-WRITTEN = an answer made up here to test the code: it is nobody's verdict on a picture."""

import json
import math
from pathlib import Path

import pytest

from pipeline import judge_rules as jr

FIX = Path(__file__).parent / "fixtures" / "judge"
FILES = ["qc/x/key_01.jpg", "qc/x/key_02.jpg", "qc/x/g00_t1.00.jpg"]
GRIPS = [{"id": "g00", "file": "qc/x/g00_t1.00.jpg", "t": 1.0}]
PK = {"step": "rough", "files": FILES, "grips": GRIPS}


def finding(**k):   # HAND-WRITTEN
    return {"about": "camera", "severity": "blocking", "file": "key_01.jpg", "where": "2 s, left edge", "what": "the hero's head is cut off", "viewer": "who is speaking?", "fix": "pull back", **k}


# ───────────── 1 no words promote anything; a hand finding always blocks ─────────────
@pytest.mark.parametrize("about", [a for a in jr.ABOUT if a not in ("hand", "variety")])
def test_words_promote_nothing(about):
    note = finding(about=about, severity="note", what="the hanging lamp fills the gap; it holds the frame and its handle floats", fix="grip the clip")
    assert jr.sort_finding(note, PK) == "note" and jr.read({"findings": [note]}, PK)["fixes"] == []
    assert jr.sort_finding(finding(about=about), PK) == "block"


def test_the_form_of_a_film_is_advice():
    """Owner, 26 December 2026: nothing compulsory, only real faults block."""
    assert jr.read({"findings": [finding(about="variety")]}, PK)["fixes"] == [] and jr.sort_finding(finding(about="variety"), PK, asked=True) == "note"
    assert jr.sort_finding(finding(about="variety"), PK) == "again"                                                 # called blocking: asked once which real fault it is
    f = jr.complete({"findings": [finding(about="variety")]}, PK, lambda p, files: '{"1": {"about": "story"}}')
    assert jr.read(f, PK)["fixes"]


@pytest.mark.parametrize("severity", ["blocking", "note", "ok", "", None, "minor"])
def test_a_hand_finding_blocks_whatever_the_judge_calls_it(severity):
    """SZ07: the same hidden carrying hand was blocking in round 3 and a note in round 4. HAND-WRITTEN answers."""
    f = finding(about="hand", severity=severity, what="the far arm is behind the body", file="", viewer="")
    assert jr.sort_finding(f, PK) == "block"
    for word in ("pass", "fix"):
        got = jr.settle({"verdict": word, "findings": [f]}, PK)
        assert got["verdict"] == "fix" and got["fixes"][0]["about"] == "hand" and got["readable"]


def test_a_hidden_hand_has_its_own_word():
    assert "hidden" in jr.HAND_WORDS and "hidden" in jr.HAND_SAYS and "- hidden:" in jr.HANDS_ASK
    assert set(jr.HAND_SAYS) == set(jr.HAND_WORDS) - {"ok", "unsure"}


def test_an_earlier_problem_is_asked_by_name_and_cannot_fade_into_a_note():
    before = [{"kind": "judge:blocking", "about": "hand", "what": "the carrying hand is hidden", "where": "1.3 s", "fix": "turn the holder"}, {"kind": "stagecheck:pop", "what": "measured", "where": "2 s"},
              {"kind": "judge:unlabelled", "what": "?"}]
    pk = dict(PK, earlier=jr.earlier_rows(before))
    assert [e["what"] for e in pk["earlier"]] == ["the carrying hand is hidden"] and "the carrying hand is hidden" in jr.ask(pk)
    now = {"verdict": "pass", "findings": [finding(severity="note", about="other", what="the hand is a little hidden")]}   # HAND-WRITTEN: the flip, mislabelled too
    assert jr.settle({**now, "earlier": {"e01": "gone"}}, pk)["verdict"] == "pass"
    for word in ("still", "unsure", None):
        assert jr.settle({**now, "earlier": {"e01": word}}, pk)["verdict"] == "fix"
    again = jr.earlier_rows(jr.settle({**now, "earlier": {"e01": "still"}}, pk)["fixes"])
    assert again[0]["what"] == "the carrying hand is hidden" and again[0]["about"] == "hand"   # still asked in the round after


# ───────────── answers without the field ─────────────
def test_the_recorded_notes_without_a_subject_are_never_a_silent_pass():
    """RECORDED notes, no "about": nobody can tell a hand from a lamp, so the answer does not count until the judge says what each is about."""
    rows = json.loads((FIX / "recorded_notes.json").read_text(encoding="utf-8"))["notes"]
    assert len(rows) == 57 and all(jr.sort_finding(f, {}) == "again" for f in rows)
    got = jr.settle({"verdict": "pass", "findings": rows}, {})
    assert not got["readable"] and not got["fixes"]
    broken = jr.complete({"verdict": "pass", "findings": rows}, {}, lambda p, f: (_ for _ in ()).throw(RuntimeError("no judge")))
    assert not jr.settle(broken, {})["readable"]


def test_the_recorded_repair_frees_the_taste_notes_and_keeps_every_hand():
    """RECORDED: Claude's real labels. The old word list made all 57 blocking; now only what is about a hand is."""
    r = json.loads((FIX / "recorded_notes.json").read_text(encoding="utf-8"))
    ans = jr.complete({"verdict": "pass", "findings": r["notes"]}, {}, lambda prompt, files: r["repair"])
    got = jr.settle(ans, {})
    blocked, free = " | ".join(f["what"] for f in got["fixes"]), " | ".join(f["what"] for f in got["notes"])
    assert len(got["fixes"]) == 23 and len(got["notes"]) == 34 and {f["about"] for f in got["fixes"]} == {"hand"}
    for wrong in ("only her right mitten is ever visible", "hands never show on the parcel", "The lift grip is weak"):
        assert wrong in blocked
    for taste in ("no slats or gaps", "plain ceiling", "The fan of pleats"):
        assert taste in free and taste not in blocked


def test_the_repair_only_fills_what_is_missing():
    vague = finding(file="", viewer="")
    prompts = []

    def call(prompt, files):   # HAND-WRITTEN: a repair that also tries to soften the finding
        prompts.append((prompt, files))
        return json.dumps({"1": {"about": "light", "severity": "note", "file": "key_02.jpg", "viewer": "no idea who speaks", "where": "9 s"}})

    ans = jr.complete({"verdict": "fix", "findings": [vague]}, PK, call)
    f = ans["findings"][0]
    assert (f["about"], f["severity"], f["where"], f["file"]) == ("camera", "blocking", "2 s, left edge", "key_02.jpg") and prompts[0][1] == []
    assert jr.complete({"findings": [finding()]}, PK, lambda *a: pytest.fail("nothing to repair")) == {"findings": [finding()]}


# ───────────── 2 it points, and it leaves alone what is right ─────────────
@pytest.mark.parametrize("missing", [{"file": ""}, {"file": "another_film.jpg"}, {"where": ""}, {"viewer": ""}])
def test_a_finding_must_point_and_say_what_the_viewer_gets_wrong(missing):
    assert jr.sort_finding(finding(), PK) == "block"
    assert jr.sort_finding(finding(**missing), PK) == "again" and jr.repair_prompt({"findings": [finding(**missing)]}, PK)


def test_a_named_problem_is_not_lost_when_the_repair_fails():
    got = jr.settle({"verdict": "fix", "findings": [finding(file="", viewer="")]}, PK)
    assert got["verdict"] == "fix" and len(got["fixes"]) == 1                     # says what and where: it still blocks
    got = jr.settle({"verdict": "pass", "findings": [finding(where="")]}, PK)
    assert not got["readable"]                                                    # points nowhere: no answer, never a pass
    assert not jr.settle({"verdict": "pass", "findings": ["something is off"]}, PK)["readable"]


def test_taste_and_what_is_right_never_block_and_never_reach_the_maker():
    taste, fine = finding(severity="note", about="light", what="a warmer lamp"), finding(severity="ok", what="the framing is good")
    ans = {"verdict": "fix", "findings": [taste, fine], "fixes": [{"what": "a warmer lamp", "where": "2 s", "fix": "warmer"}], "right": ["the red coat"]}   # HAND-WRITTEN
    got = jr.settle(ans, PK)
    assert got["verdict"] == "pass" and got["fixes"] == [] and [n["what"] for n in got["notes"]] == ["a warmer lamp"]
    got = jr.settle({**ans, "findings": [taste, fine, finding()]}, PK)
    todo = jr.for_maker(got["fixes"], got["right"])
    assert got["verdict"] == "fix" and [f["what"] for f in todo if f["kind"] != "keep"] == ["the hero's head is cut off"]
    assert "the red coat" in todo[-1]["what"] and "warmer" not in json.dumps(todo)
    assert jr.for_maker([{"kind": "judge:incomplete"}, {"kind": "hands:unanswered"}, {"kind": "gaps:unanswered"}, {"kind": "doubt"}]) == []


def test_a_word_without_a_reason_is_no_answer():
    assert not jr.settle({"verdict": "fix", "findings": []}, PK)["readable"] and not jr.settle({}, PK)["readable"]
    assert jr.settle({"verdict": "pass", "findings": []}, PK) == {"verdict": "pass", "fixes": [], "notes": [], "right": [], "readable": True}
    assert jr.settle({"verdict": "reject", "findings": [finding(severity="note")]}, PK)["verdict"] == "reject"      # never softened


# ───────────── 3 see-through gaps ─────────────
def test_the_gap_question_covers_every_own_picture_and_only_those():
    pk = dict(PK, gaps=True, files=["q/sight_1234.png", "q/grip_sheet_rough.jpg", *FILES])
    assert [v["file"] for v in jr.views(pk)] == ["key_01.jpg", "key_02.jpg"] and "v02 = key_02.jpg" in jr.ask(pk) and '"gaps"' in jr.form(pk)
    many = dict(pk, files=[f"key_{i:02d}.jpg" for i in range(20)])
    assert len(jr.views(many)) == 20 and len(jr.views(many, strict=True)) == jr.FREE_IMAGES       # the free judge gets eight pictures
    assert "SEE-THROUGH" not in jr.ask(PK) and '"gaps"' not in jr.form(PK)


@pytest.mark.parametrize("word,ok", [("none", True), ("open", True), ("hole", False), ("missing", False), ("clip", False), ("unsure", False), ("fine", False), (None, False)])
def test_gap_words(word, ok):   # HAND-WRITTEN
    pk = dict(PK, gaps=True, files=FILES[:1])
    got = jr.settle({"verdict": "pass", "findings": [], "gaps": {"v01": word}}, pk)
    assert (got["verdict"] == "pass") is ok
    free = jr.settle({"verdict": "pass", "findings": [], "gaps": {"v01": word}}, dict(pk, work="free"))
    assert free["verdict"] == ("pass" if ok else "fix" if word in jr.GAP_SAYS else "reject")           # doubt = reject for free work


def test_the_same_gap_in_many_pictures_is_one_fault():
    pk = dict(PK, gaps=True, files=["q/strip_4fps.jpg", *FILES, "q/key_01_grid.jpg"])
    assert [v["file"] for v in jr.views(pk)] == ["key_01.jpg", "key_02.jpg"]
    got = [f for f in jr.closed_fixes({"gaps": {"v01": "clip: pillow in the seat", "v02": "Clip: pillow in the seat"}}, pk)[0] if f["kind"] == "gaps:clip"]
    assert len(got) == 1 and got[0]["where"] == "key_01.jpg, key_02.jpg" and got[0]["what"].endswith(": pillow in the seat")
    assert len(jr.closed_fixes({"gaps": {"v01": "clip: pillow in the seat", "v02": "clip: boot in the floor"}}, pk)[0]) == 2


def cube(drop=(), double=False, at=(0, 0, 0), name="crate"):
    import numpy as np

    p = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)], float) + at
    quads = {"left": (0, 1, 3, 2), "right": (4, 6, 7, 5), "bottom": (0, 4, 5, 1), "top": (2, 3, 7, 6), "back": (0, 2, 6, 4), "front": (1, 5, 7, 3)}
    return {"name": name, "double": double, "clear": False, "tris": np.array([p[list(t)] for k, q in quads.items() if k not in drop for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])}


def test_mesh_holes_finds_a_missing_face_and_nothing_in_a_closed_solid():
    assert jr.mesh_holes([cube()]) == []
    (hole,) = jr.mesh_holes([cube(["front"])])
    assert hole["part"] == "crate" and hole["at"] == [.5, .5, 1.0] and jr.hole_fixes([hole])[0]["about"] == "gap"
    assert jr.mesh_holes([cube(["front"])], allow=["crate"]) == [] and jr.mesh_holes([cube(["front"], double=True)]) == []
    assert jr.mesh_holes([cube(["bottom"])]) == [] and jr.mesh_holes([cube(["bottom"])], below=True)               # stands on it: no camera sees it
    lid = cube(at=(0, 0, 1), name="lid")
    assert jr.mesh_holes([cube(["front"]), lid]) == []                                                             # covered by another solid
    label = {"name": "label", "double": False, "clear": False, "tris": cube()["tris"][-2:] + [0, 0, .01]}
    assert jr.mesh_holes([cube(), label]) == []                                                                    # a flat sheet is a label, not a hole


def test_mesh_holes_on_a_real_library_model():
    glb = Path(__file__).resolve().parents[1] / "sz" / "ours" / "models" / "glb" / "br_handlamp.glb"
    parts = jr.glb_parts(glb)
    assert len(parts) > 10 and jr.mesh_holes(parts) == []
    big = max((p for p in parts if not p["double"] and not p["clear"]), key=lambda p: math.dist(p["tris"].reshape(-1, 3).min(0), p["tris"].reshape(-1, 3).max(0)))
    c = big["tris"].mean(1)
    big["tris"] = big["tris"][~((c[:, 2] > c[:, 2].max() - .02) & (abs(c[:, 0]) < .05))]                             # cut its front open
    assert any(h["part"] == big["name"] for h in jr.mesh_holes(parts))


# ───────────── 4 hands: measured ─────────────
def test_the_hand_measure_log_becomes_named_fixes():
    """HAND-WRITTEN lines in the form of hand_rules.mjs (session 3's tool; not on this branch yet)."""
    log = "ok   1.10 s kurta R on handle: gap 9 mm, wrap 250 deg, wrist 20 deg, at 0.10\nFAIL 2.10 s kurta R on handle: gap: 41 mm between the palm and the handle (26 at most) | wrist: the wrist is bent 80 deg (62 at most)\nHAND MEASURE: FAIL x.json"
    got = jr.measured_hands(log)
    assert [f["kind"] for f in got] == ["hand-measure:gap", "hand-measure:wrist"] and got[0]["where"] == "2.10 s kurta R on handle" and got[0]["about"] == "hand"
    assert jr.measured_hands("HAND MEASURE: pass x.json") == []


# ───────────── 5 sound, 6 variety ─────────────
def test_sound_questions_ask_only_what_no_meter_measures():
    pk = dict(PK, sound={"cues": []})
    yes = {f"s{i}": "yes" for i in range(1, len(jr.SOUND_QUESTIONS) + 1)}
    assert jr.settle({"verdict": "pass", "sound": yes}, pk)["verdict"] == "pass"                                     # HAND-WRITTEN
    got = jr.settle({"verdict": "pass", "sound": {**yes, "s1": "no"}}, pk)
    assert got["verdict"] == "fix" and got["fixes"][0]["about"] == "sound"
    assert jr.settle({"verdict": "pass", "sound": {}}, pk)["verdict"] == "fix"
    assert "you cannot hear the film" in jr.ask(pk) and not any(w in " ".join(jr.SOUND_QUESTIONS) for w in ("LUFS", "dB", "noisy"))


def test_variety_never_loosens_quality():
    pk = dict(PK, variety=["place: the whole film stays on one roof"])
    yes = {"o1": "yes", "o2": "yes"}
    assert jr.settle({"verdict": "pass", "variety": yes}, pk)["verdict"] == "pass"                                   # HAND-WRITTEN
    off = jr.settle({"verdict": "pass", "variety": {"o1": "yes", "o2": "no"}}, pk)
    assert off["verdict"] == "pass"                                                                                  # an option that did not come through is advice (owner, 26 Dec)
    dull = jr.settle({"verdict": "pass", "variety": {"o1": "no", "o2": "yes"}}, pk)
    assert dull["verdict"] == "fix" and dull["fixes"][0]["about"] == "story"                                         # the option is there, the film is not good
    bad = [finding(), finding(about="hand")]
    with_plan, without = jr.settle({"verdict": "pass", "findings": bad, "variety": yes}, pk), jr.settle({"verdict": "pass", "findings": bad}, PK)
    assert with_plan["fixes"] == without["fixes"] and with_plan["verdict"] == without["verdict"] == "fix"            # a yes clears nothing
    assert jr.variety_questions([]) == [] and "VARIETY" not in jr.ask(PK)


def test_what_only_a_picture_shows_is_not_refused_at_the_script():
    pk = dict(PK, variety=["place: the whole film stays on one roof", "voice: a partner whispers"])
    say = lambda step, a, b: jr.settle({"verdict": "pass", "variety": {"o1": "yes", "o2": a, "o3": b}}, dict(pk, step=step))["verdict"]
    assert say("script", "unsure", "yes") == "pass"      # no picture yet: look and rough ask it again
    assert say("script", "no", "yes") == say("look", "unsure", "yes") == say("script", "yes", "unsure") == "pass"      # an option of the plan is advice here, never a block
    good = lambda step, a: jr.settle({"verdict": "pass", "variety": {"o1": a, "o2": "yes", "o3": "yes"}}, dict(pk, step=step))["verdict"]
    assert good("script", "unsure") == good("look", "unsure") == good("script", "no") == "fix"      # the good-film question still counts at every step


# ───────────── the caps ─────────────
@pytest.mark.parametrize("strict", [False, True])
def test_the_rules_fit_the_judge_brief(strict):
    from pipeline import director

    d = director.packets("director")
    for step in [*director.STEPS, "model"]:
        text = jr.rules(step, strict)
        assert len(text) <= jr.RULES_CAP and all(a in text for a in jr.ABOUT)
        head = "\n\n".join([d["judge_free" if strict else "judge_claude"].strip(), d.get(f"step_{step}", "").strip(), text, "MISTAKES (read first):\n" + director.mistakes_packet()])
        assert len(head) <= director.JUDGE_BRIEF_CAP - 2000, (step, len(head))
    assert len(jr.ask({**PK, "gaps": True, "sound": {"cues": []}, "variety": ["x"], "earlier": []}, strict)) <= jr.ASK_CAP


# ───────────── the pictures (drawn by sz/ours/tests/judge_fixtures/) and the real answers on them ─────────────
def test_the_drawn_crates_and_the_hole_check():
    meshes = json.loads((FIX / "meshes.json").read_text(encoding="utf-8"))
    import numpy as np

    for name, parts in meshes.items():
        got = jr.mesh_holes([{"name": f"p{i}", "tris": np.array(p, float).reshape(-1, 3, 3), "double": False, "clear": False} for i, p in enumerate(parts)])
        assert bool(got) == ("_bad_" in name), (name, got)


def test_every_picture_rule_has_a_good_and_a_bad_picture_and_they_are_small():
    names = [p.stem for p in FIX.glob("*.jpg")]
    for rule in ("gap", "hand", "place"):
        assert [n for n in names if n.startswith(rule)], rule
    assert any(n.startswith("gap_ok") for n in names) and any(n.startswith("gap_bad") for n in names) and any(n.startswith("hand_ok") for n in names) and any(n.startswith("hand_bad") for n in names)
    assert sum(p.stat().st_size for p in FIX.iterdir()) < 1_500_000


def test_the_script_judge_and_the_code_agree_on_what_may_follow_the_payoff():
    from pipeline import director

    q = next(q for q in director.QUESTIONS_SCRIPT if "after the payoff line" in q)
    assert "something new" in q and "at most one" not in q      # sz_rules allows 20 s of it (PAYOFF_TAIL)
