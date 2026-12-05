#!/usr/bin/env python3
"""Regression tests for cons-coins-english. Standard library only. Run: python3 tools/test_skill.py (or pytest).
Each test names the rule it guards."""

import copy
import json
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
import itertools

import packet
import timeline as TL
import validate as V
from common import PROFILES, SKILL, Report, load
from select_reference import select

EX = SKILL / "schemas" / "examples"
S = load(EX / "script_EN1.json")


def run(kind, doc, *a, **k):
    rep = Report()
    getattr(V, f"validate_{kind}")(doc, rep, *a, **k)
    return rep


def mut(fn, doc=S):
    d = copy.deepcopy(doc)
    fn(d)
    return d


def codes(rep):
    return {e.split(":")[0].split()[-1] if isinstance(e, str) else e[0] for e in rep.errors} if not hasattr(rep, "codes") else rep.codes()


def test_gold_examples_pass():
    assert not run("script", S).errors, run("script", S).errors
    assert not run("publish", load(EX / "publish_EN1.json"), S).errors
    assert not run("judge", load(EX / "judge_EN1.json")).errors
    assert not run("ideas", load(EX / "ideas_EN1.json")).errors


def test_hindi_look_never_leaks():
    r = run("script", mut(lambda d: d["scenes"][1].update(line=d["scenes"][1]["line"] + " ₹500")))
    assert "contamination" in codes(r)
    r = run("script", mut(lambda d: d["scenes"][1].update(visual=d["scenes"][1]["visual"] + ", man in a kurta")))
    assert "contamination" in codes(r)


def test_reference_stories_not_copied():
    t = PROFILES["contamination_forbidden"]["reference_titles"][0]
    r = run("script", mut(lambda d: d.update(title=f"{t} again")))
    assert "originality" in codes(r)


def test_central_fact_needs_two_strong_sources():
    r = run("script", mut(lambda d: d["facts"][0].update(sources=d["facts"][0]["sources"][:1])))
    assert "facts" in codes(r)
    weak = PROFILES["weak_sources"][0]
    r = run("script", mut(lambda d: d["facts"][0]["sources"][1].update(url=f"https://{weak}/x")))
    assert "facts" in codes(r)


def test_you_see_position():
    def move(d):
        rv = next(i for i, s in enumerate(d["scenes"]) if s["slot"] == "reveal")
        d["scenes"][2]["line"] = "You see, " + d["scenes"][2]["line"]
        d["scenes"][rv]["line"] = d["scenes"][rv]["line"].replace("You see, ", "")

    assert "reveal" in codes(run("script", mut(move)))


def test_second_person_refs_need_you():
    assert "person" in codes(run("script", mut(lambda d: d.update(reference="EN3"))))


def test_place_change_needs_an_edit():
    def f(d):
        i = next(i for i in range(1, len(d["scenes"])) if d["scenes"][i]["set"] != d["scenes"][i - 1]["set"])
        d["scenes"][i]["edit_in"] = "none"

    assert "edit" in codes(run("script", mut(f)))


def test_hard_cut_budget():
    r = run("script", mut(lambda d: [s.update(edit_in="cut") for s in d["scenes"][1:]]))
    assert "edit" in codes(r)


def test_camera_never_holds():
    assert "camera" in codes(run("script", mut(lambda d: d["scenes"][3].update(camera=[]))))


def test_keys_must_name_words():
    r = run("script", mut(lambda d: d["scenes"][3]["camera"].append({"at": "word:zebra", "shot": "CU", "move": "push", "on": "x"})))
    assert "camera" in codes(r)


def test_overlays_only_on_EN1():
    def f(d):
        d["reference"] = "EN4"
        d["scenes"][1]["overlays"] = [{"kind": "label", "at": "start", "text": "LOCK", "arrow": "red"}]

    assert "overlay" in codes(run("script", mut(f)))


def test_ideas_exactly_six():
    i = load(EX / "ideas_EN1.json")
    assert run("ideas", mut(lambda d: d["pitches"].pop(), i)).errors
    assert "facts" in codes(run("ideas", mut(lambda d: d["pitches"][d["pick"]].update(sources=d["pitches"][d["pick"]]["sources"][:1]), i)))


def test_timeline_from_estimated_words_is_valid():
    w = TL.estimate_words(S)
    tl = TL.build(S, w)
    assert not run("timeline", tl, S).errors, run("timeline", tl, S).errors
    assert all(1 <= len(c["words"]) <= 2 for c in tl["captions"])
    sh = tl["shots"]
    assert all(a["end_f"] == b["start_f"] for a, b in itertools.pairwise(sh)), "shots must be contiguous"
    assert sh[0]["start_f"] == 0
    kinds = {s["transition_in"]["kind"] for s in sh[1:]}
    assert "dissolve" in kinds and kinds <= {"cut", "dissolve", "whip"}


def test_whip_key_becomes_whip_edit():
    tl = TL.build(S, TL.estimate_words(S))
    assert any(s["transition_in"]["kind"] == "whip" for s in tl["shots"])


def test_captions_keep_sentence_case():
    tl = TL.build(S, TL.estimate_words(S))
    first = " ".join(w["w"] for w in tl["captions"][0]["words"])
    assert first[0].isupper(), first


def test_every_packet_builds_for_every_reference():
    for task in packet.TASKS:
        for rid in PROFILES["references"]:
            p = packet.build(task, rid, text=json.dumps(S) if task in ("direct", "publish", "judge", "repair") else "a topic")
            assert "<!--" not in p and "{{" not in p, (task, rid)
            assert packet.tokens_estimate(p) < 16000, (task, rid, packet.tokens_estimate(p))


def test_no_lite_mode():
    for p in (SKILL / "tools").glob("*.py"):
        if p.name != "test_skill.py":
            assert "--lite" not in p.read_text(encoding="utf-8"), p


def test_reference_selection():
    assert select("why did sailors pour oil on stormy seas")[0] == "EN4"
    assert select("anything", claimed="EN3")[0] == "EN3"


def test_blueprints_hold_no_transcripts():
    for p in (SKILL / "blueprints").glob("*.json"):
        d = load(p)
        assert all(len(x.get("text", "")) == 0 for x in d.get("sentences", [])), p


def test_autofix_repairs_free_model_mistakes():
    """typical free-model slips (fenced JSON, trailing comma, 'Push', 'Medium shot', bad emphasis, extra actor, unknown
    sound, misspelt word refs, diacritics) are fixed by code, so the validator passes with no model repair round"""
    import copy
    import json as _j
    import subprocess
    import sys as _s
    import tempfile

    gold = S
    bad = copy.deepcopy(gold)
    sc = bad.get("scenes") or bad.get("beats")
    s0 = sc[0]
    s0["emphasis"] = "zzzz"
    if "move" in s0:
        s0["move"] = "Push In"
    if "shot" in s0:
        s0["shot"] = "Medium shot"
    for c in s0.get("camera", []):
        c["move"] = c.get("move", "push").title()
    s0.setdefault("acting", []).append(
        {"who": "nobody_here", "at": "start", "pose": sc[0].get("acting", [{}])[0].get("pose", "idle") if s0.get("acting") else "idle", "expression": "worried"}
    )
    s0.setdefault("sfx", []).append(["start", "cash_registerr"])
    for s in sc:
        for a in s.get("acting", []):
            if str(a.get("at", "")).startswith("word:"):
                a["at"] = a["at"] + "x"
        if "caption" in s:
            s["caption"] = s["caption"].replace("a", "ā", 1)
    raw = "Sure! Here is the JSON:\n```json\n" + _j.dumps(bad, ensure_ascii=False, indent=1).replace("\n  ]\n}", ",\n  ]\n}") + "\n```\nHope it helps"
    d = tempfile.mkdtemp()
    p = Path(d) / "reply.txt"
    p.write_text(raw, encoding="utf-8")
    r = subprocess.run(
        [_s.executable, str(SKILL / "tools" / "autofix.py"), "script", str(p), "--out", str(Path(d) / "fixed.json")],
        capture_output=True,
        text=True,
        check=False,
    )
    assert r.returncode == 0, r.stderr
    assert r.stdout.count("FIX") >= 5, r.stdout
    v = subprocess.run(
        [_s.executable, str(SKILL / "tools" / "validate.py"), "script", str(Path(d) / "fixed.json")], capture_output=True, text=True, check=False
    )
    assert v.returncode == 0, v.stdout[-1500:]


# ---- spec phases 5, 7, 8, 9 (screen composition, names, outro, ducking)
def test_popups_stay_in_safe_zone_and_off_faces():
    """7.2/7.3: a pop-up drawn at the top edge over a face moves inside x 0.10-0.90, y 0.15-0.66 and off the face"""
    import face_avoid as FA
    from PIL import Image, ImageDraw

    W, H = 360, 640
    FA._FACES, FA._CHOICE = [[[0.30, 0.10, 0.70, 0.40, "hero"]]] * 40, {}
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(lay).rectangle((40, 5, 320, 90), fill=(255, 255, 255, 255))
    bb = FA.shift(lay, {"id": "t1", "enter_f": 0, "exit_f": 30, "enter_scale": [0.6, 1.08, 1.0]}, W, H).getbbox()
    assert bb[0] >= 0.10 * W - 1 and bb[2] <= 0.90 * W + 1 and bb[1] >= 0.15 * H - 1 and bb[3] <= 0.66 * H + 1, bb
    assert FA._overlap((bb[0] / W, bb[1] / H, bb[2] / W, bb[3] / H), FA._FACES[0], 0) < 0.01, bb
    FA._FACES = None


def test_bubble_follows_its_speaker():
    """7.1: the bubble is re-anchored every frame to the speaker's head (moves when the head moves)"""
    import face_avoid as FA

    FA._FACES, FA._BUB = [[[0.15, 0.45, 0.35, 0.60, "a"], [0.65, 0.45, 0.85, 0.60, "b"]], [[0.55, 0.45, 0.75, 0.60, "a"]]], {}
    o = {"id": "b1", "speaker": "a"}
    x1 = FA.bubble_at(o, 0, 120, 60, 360, 640)[0]
    FA._BUB = {}
    x2 = FA.bubble_at(o, 1, 120, 60, 360, 640)[0]
    assert x2 - x1 > 0.25 * 360, (x1, x2)
    assert FA.bubble_at({"id": "b2", "speaker": "nobody"}, 0, 120, 60, 360, 640) is None
    FA._FACES = None


def test_outro_has_story_hook_and_fits():
    """9.2/9.4: the end card carries the script's own question, both handles, the exact B2B line, and is long enough"""
    import outro

    tl = TL.build(S, TL.estimate_words(S)) if hasattr(TL, "estimate_words") else None
    o = tl["outro"]
    assert o["hook"] == S["comment_hook"] and o["end_f"] - o["start_f"] >= 90
    assert outro.check_timing(o["end_f"] - o["start_f"]) is None
    assert "outrichguy.com" in outro.B2B_LINE and outro.HANDLES == ("@consandcoins", "@outrichguy")


def test_hero_must_be_named():
    """5.1: a script whose hero has no name fails"""
    d = mut(lambda d: d["cast"][0].pop("name", None))
    assert any("names" in e for e in run("script", d).errors)


def test_music_ducks_under_dialogue():
    """8.2: the mixer's music sits 20-25 dB under a steady voice (measured like validate_audio on the signals)"""
    import mix as M
    import numpy as np

    t = np.arange(int(4 * M.SR)) / M.SR
    v = 0.2 * np.sin(2 * np.pi * 180 * t) * (t < 3)
    on = M.voice_activity(v)
    assert on[: int(2.5 * M.SR)].mean() > 0.95 and not on[int(3.5 * M.SR) :].any()
    g = M.smooth_gain(np.where(on, -22.0, -12.0))
    assert abs(g[int(2 * M.SR)] + 22) < 0.5 and g[-1] > -14.0  # ducked while speaking, recovering smoothly after


def test_judge_mistake_blocks_ship():
    """MISTAKES.md: one checklist hit means the judge cannot say ship; ids must exist"""
    import copy as _c

    d = _c.deepcopy(load(EX / "judge_EN1.json"))
    d["mistakes"] = [{"id": "M23", "beat": 3, "second": 9.5, "issue": "label on the banker's face", "fix": "move the label up"}]
    d["verdict"] = "ship"
    errs = run("judge", d).errors
    assert any("verdict" in e for e in errs) or d["total"] < 0, errs
    d["mistakes"][0]["id"] = "M99"
    assert any("M99" in e for e in run("judge", d).errors)


def test_popups_never_overlap_each_other():
    """M53: two pop-ups on screen together are placed apart"""
    import face_avoid as FA
    from PIL import Image, ImageDraw

    W, H = 360, 640
    FA._FACES, FA._CHOICE, FA._PLACED = [[]] * 60, {}, []
    boxes = []
    for i in range(2):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).rectangle((80, 160, 280, 240), fill=(255, 255, 255, 255))
        boxes.append(FA.shift(lay, {"id": f"p{i}", "enter_f": 0, "exit_f": 50}, W, H).getbbox())
    a, b = boxes
    assert a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1], boxes
    FA._FACES = None


if __name__ == "__main__":
    fails = 0
    for n, f in sorted((n, f) for n, f in globals().items() if n.startswith("test_")):
        try:
            f()
            print("ok  ", n)
        except Exception as e:  # noqa: BLE001
            fails += 1
            print("FAIL", n, "->", repr(e)[:300])
    print(f"{fails} failed" if fails else "all passed")
    sys.exit(1 if fails else 0)
