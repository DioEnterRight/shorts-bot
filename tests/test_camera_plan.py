"""The camera goes with the action (owner, 26 Dec 2026): the plan of a film, the follow camera and the measurement, all without a browser. Hints, never a gate."""
from __future__ import annotations

import copy
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest

from pipeline import director, look, sz_gate, sz_make

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "sz" / "ours" / "tools"
sys.path.insert(0, str(TOOLS))
import camera_plan  # noqa: E402

LINES = [{"id": f"l{i}"} for i in range(1, 9)]
WHO = {"elder": [0, 0], "nurse": [2.6, -1.9], "hero": [-1.2, -1.6]}


def row(i, side, size, who, follow=None):
    return {"line": f"l{i}", "side": side, "size": size, "in_picture": who, "follow": follow, "move": "from here to there", "why": "it shows what the words say"}


def plan():
    return {"places": [{"lines": [x["id"] for x in LINES], "people": copy.deepcopy(WHO)}],
            "lines": [row(1, 60, "close", ["elder"]), row(2, 90, "medium", ["elder", "nurse"], "striker"), row(3, 150, "wide", list(WHO)), row(4, 150, "close", ["hero"]),
                      row(5, 200, "medium", ["hero", "elder"], "hero"), row(6, 20, "close", ["elder"]), row(7, 20, "medium", ["nurse"], "tray"), row(8, 60, "wide", ["elder", "hero"])]}


def told(change):
    p = plan()
    change(p)
    return " | ".join(camera_plan.problems(p, LINES))


def test_a_plan_that_goes_with_the_action_holds():
    assert camera_plan.problems(plan(), LINES) == []


def test_each_fault_of_the_film_that_was_sent_back_is_named():
    def one_seat(p):          # as measured on that film: every view between -21 and 16 degrees
        for r, s in zip(p["lines"], (5, 14, 9, 0, -21, 0, 5, 16)):
            r["side"] = s
    assert "within 37 degrees" in told(one_seat)
    assert "everybody is in the picture on" in told(lambda p: [r.update(in_picture=list(WHO)) for r in p["lines"]])
    assert "follows something on 0 of 8" in told(lambda p: [r.update(follow=None) for r in p["lines"]])
    assert "in one row" in told(lambda p: p["places"][0].update(people={"a": [-2, 0], "b": [0, .1], "c": [2, 0]}))
    assert "stand within" in told(lambda p: p["places"][0].update(people={"a": [-.6, 0], "b": [0, .8], "c": [.6, 0]}))
    assert "same view" in told(lambda p: [p["lines"][k].update(side=20, size="medium", follow=None) for k in (2, 3, 4)])


def test_a_gap_in_the_plan_is_named():
    assert "no camera.json" in camera_plan.problems(None, LINES)[0]
    assert "no camera row for l8" in told(lambda p: p["lines"].pop())
    assert "l2 lacks why" in told(lambda p: p["lines"][1].update(why=" ")) and "l3 lacks side" in told(lambda p: p["lines"][2].update(side="left"))
    assert "no places" in told(lambda p: p.pop("places")) and "l1 belong to no place" in told(lambda p: p["places"][0]["lines"].remove("l1"))
    assert "need [x, z]" in told(lambda p: p["places"][0]["people"].update(elder="by the bed"))


def test_two_people_and_a_short_place_are_free():
    p = copy.deepcopy(plan())
    p["places"][0]["people"] = {"elder": [0, 0], "hero": [.9, 0]}
    assert camera_plan.problems(p, LINES) == []


def test_the_hints_reach_the_maker_and_stop_nothing(tmp_path, monkeypatch):
    ep = tmp_path / "new-film"
    ep.mkdir()
    (ep / "lines.json").write_text(json.dumps({"lines": LINES}), encoding="utf-8")
    assert sz_make.camera_tips(ep, "rough") == []                       # no plan written: nobody asks for one
    (ep / "camera.json").write_text(json.dumps(plan()), encoding="utf-8")
    story = {"facts": ["a fact"], "lang": "en"}
    assert sz_make.camera_tips(ep, "rough") == [] and "ABOUT THE CAMERA" not in sz_make.picture_task(ep, "rough", story, "brief")
    (ep / "camera.json").write_text("{", encoding="utf-8")
    assert "no JSON" in sz_make.camera_tips(ep, "rough")[0]
    monkeypatch.setattr(sz_make, "WS", tmp_path)
    assert sz_make.camera_tips(ep, "mid") == []
    (tmp_path / "qc" / "new-film").mkdir(parents=True)
    (tmp_path / "qc" / "new-film" / "camera_check.json").write_text(json.dumps({"warn": [{"rule": "camera-jerk", "t": 3.2, "msg": "turns fast"}]}), encoding="utf-8")
    task = sz_make.picture_task(ep, "mid", story, "brief")
    assert "3.2 s: turns fast" in task and "no duty" in task
    src = (TOOLS / "sz_rules.py").read_text(encoding="utf-8")                      # both rows of the gate are told, never failed
    assert '"camera plan", True,' in src and '"camera goes with the action", True,' in src
    assert "add(w.rule" not in (TOOLS / "stagecheck.mjs").read_text(encoding="utf-8")


def test_nobody_is_given_a_quota():
    assert "a goal, not a quota" in sz_gate.rules_packet() and "a quarter of the lines" not in sz_gate.rules_packet().lower()
    assert not any("goes with the action" in q or "go with the action" in q for q in director.QUESTIONS_FREE + director.QUESTIONS_SCRIPT)      # a closed question would make taste a fault


def test_taste_is_a_hint_and_a_fault_stays_a_fault():
    import sz_rules as z

    big = '1.20 s "tin": hero x 40 % head 31.0 %  \u2190 FAIL: head 31.0 % of the height (\u2264 ~18 %) \u00b7 nurse x 60 % head 9.0 %\nFRAMECHECK: FAIL (1)'
    back = big.replace("head 31.0 % of the height (\u2264 ~18 %)", "seen from behind (130\u00b0 from the camera)")
    assert z.framing(big, 1)[0] and z.framing(back, 1)[0] and z.framing("", 0) == (True, "")
    for real in ("head cut by the frame edge", "at 95 % of the width (keep 10\u201390 %)", "face in the caption band (62\u201376 %)"):
        ok, why = z.framing(big.replace("height (\u2264 ~18 %)", f"height (\u2264 ~18 %); {real}"), 1)
        assert not ok and real[:12] in why
    assert not z.framing("contact hand: max 40.0 mm at 2.00 s (limit 10 mm)  \u2190 FAIL\nFRAMECHECK: FAIL (1)", 1)[0]
    assert not z.framing("foot slide hero L: max 9 mm  \u2190 FAIL (a supporting foot must not move)\n", 1)[0] and not z.framing("Page errors:\nx", 1)[0]
    rest = 'standing camera (> 0.5 s): 3.1\u20134.2 s\nframe barely changes (focus subject < 3 %): 3.00\u20134.50 s  \u2190 WARN: x\nISSUES (1): [{"camera":"standing","spans":[[3.1,4.2]]}]'
    assert z.camera_faults(rest, 1)[0] and "standing camera" in z.camera_faults(rest, 1)[1] and z.camera_faults("standing camera: none\nrender ok", 0) == (True, "")
    assert not z.camera_faults(rest.replace("ISSUES (1)", "ISSUES (2)"), 1)[0]
    assert not z.camera_faults('ISSUES (1): [{"camera":"hard cut not in the plan","at":[3]}]', 1)[0] and not z.camera_faults("Page errors:\nx", 1)[0]
    ok, why = z.camera_faults('ISSUES (1): [{"camera":"hard cut not in the plan","at":[3.0,3.03,3.07,9.5]}]', 1)      # pictures in a row are one jump, and the limit is told
    assert not ok and "at 3 s, 9.5 s: more than .6 m (18 m/s)" in why


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_the_follow_camera_is_big_and_smooth_and_the_measurement_tells_the_films_apart():
    r = subprocess.run(["node", str(ROOT / "sz/ours/tests/camera_ride.mjs")], capture_output=True, text=True, encoding="utf-8", check=False)
    assert r.returncode == 0, r.stderr
    d = json.loads(r.stdout)
    assert d["rideSees"] < .6 < 1 < d["waitSees"]                       # the struck disc stays in the picture; the waiting camera loses it
    assert d["wmax"] < 135 and d["wstep"] < 10 and d["vstep"] < 1       # degrees a second, and from one 60th to the next: no jerk
    assert d["near"] > .5                                               # an arc round the action, never through the people
    assert np.allclose(d["before"], d["base0"], atol=.01) and np.allclose(d["after"], d["base590"], atol=.01) and np.allclose(d["fixed"], d["base0"], atol=.01)
    assert d["hand"] < .01 and "begins before beat 1 ends" in d["overlap"] and "before it begins" in d["empty"] and d["room"] >= -.5 and d["arc"] == [20, 180]
    assert [w["rule"] for w in d["flat"]["warn"]] == ["camera-one-side", "camera-all-in-one", "camera-not-followed", "camera-not-followed"]
    assert [w["who"] for w in d["good"]["warn"]] == ["l3"] and d["good"]["lines"][0]["ok"] and d["good"]["places"][0]["turned"] > 200   # only the ghost, which is in no film


def test_every_brain_hears_the_rule():
    kit = ROOT / ".claude" / "skills"
    for who in ("claude-en", "claude-hi", "free-en", "free-hi"):
        t = (kit / "animated-shorts-kit" / "brains" / who / "SKILL.md").read_text(encoding="utf-8")
        film = t.split("<!-- packet:sz_film -->")[1].split("<!-- /packet -->")[0]
        assert "camera_ride.js" in film and "camera.json" in film and "goes with the action" in film.lower() and re.search(r"not a\s+quota|no duty", film), who
        assert "one camera per place" not in t.lower(), who           # what made the films stand still
    for s in ("sz-rules", "sz-rules-hi"):
        assert "camera_ride.js" in (kit / s / "SKILL.md").read_text(encoding="utf-8"), s
    assert "THE CAMERA GOES WITH THE ACTION" in sz_gate.rules_packet() and "camera.json" in sz_gate.rules_packet("hi")
    assert "camera.json" in sz_make.PICTURE["look"] and "camera_ride.js" in sz_make.PICTURE["rough"]
    rough = director.packets("director")["step_rough"]
    assert "never a blocking finding by style" in rough and "lazy default" in rough


def test_two_pictures_without_anything_in_common_are_no_move():
    a = np.zeros((look.H, look.W), np.float32)
    a[:, ::2] = 255
    rng = np.random.default_rng(4)
    for b in (np.full_like(a, 255), rng.integers(0, 255, a.shape).astype(np.float32), np.roll(a, 53, 1)):
        assert np.isfinite(look._global(a, b)).all()


def test_the_camera_check_draws_no_picture():
    """Its report reads the camera and the focus only; without a graphics card the drawing took 126 of 157 s for a film of 12 s."""
    import sz_rules as z
    cmd = z.camcheck("episodes/x/index.html")
    pre = (ROOT / "sz/ws" / cmd[cmd.index("--import") + 1]).resolve()
    assert pre.is_file() and "--camcheck" in cmd and f'"{pre.name}"' in (ROOT / "sz/ours/skills/build.py").read_text(encoding="utf-8")
