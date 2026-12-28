"""Offline tests of the ORG rules gate (sz/ours/tools/sz_rules.py): the story, voice, sound and publish rules that need no
browser. The browser rules (staging, proofs, camera) are tested by sz/ours/tests/stage_fixture.sh."""

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("sz_rules", ROOT / "sz" / "ours" / "tools" / "sz_rules.py")
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)


def episode(tmp_path, lines, words_per_s=4.0, plant=None, payoff=None, twist=None, film_dur=None):
    ep = tmp_path / "ws" / "episodes" / "ep"
    ep.mkdir(parents=True)
    (ep / "design.md").write_text("The place, who is there, what lies on which surface, what the hands do and the light. " * 8 + " ".join(str(s) for x in lines for s in x.get("shows") or []), encoding="utf-8")
    meta = {"lines": lines}
    if plant:
        meta["plant"] = plant
    if payoff:
        meta["payoff"] = payoff
    if twist:
        meta["twist"] = twist
    (ep / "lines.json").write_text(json.dumps(meta), encoding="utf-8")
    words, t, i = [], 0.2, 0
    for ln in lines:
        for w in ln["text"].split():
            words.append({"i": i, "w": w.strip(",.!?"), "t0": round(t, 3), "t1": round(t + 0.9 / words_per_s, 3), "line": ln["id"]})
            t += 1 / words_per_s
            i += 1
    tl = {"dur": t, "lines": [{"id": x["id"], "text": x["text"]} for x in lines], "words": words}
    if film_dur:
        tl["film_dur"] = film_dur
    (ep / "timeline.json").write_text(json.dumps(tl), encoding="utf-8")
    return ep


GOOD = [
    {"id": "l1", "text": "A gang stopped a mail train with a glove and a battery.", "shows": ["mail train", "glove"]},
    {"id": "l2", "text": "They played a board game with the stolen money.", "shows": ["board game"]},
    {"id": "l3", "text": "The board game kept their fingerprints.", "shows": ["board game", "constable"]},
]


def rows(ep, stage):
    rep = R.Report(ep)
    R.RUN[stage](ep, rep)
    return {r["rule"]: r for r in rep.rows}


def test_story_good(tmp_path):
    ep = episode(tmp_path, GOOD, plant={"line": "l2", "object": "board game"}, payoff={"line": "l3", "object": "board game"})
    r = rows(ep, "story")
    assert all(x["ok"] for x in r.values()), r


def test_story_catches_the_train_robbery_mistakes(tmp_path):
    bad = [{"id": "l1", "text": "In 1963, a gang stopped a mail train.", "shows": []}, {"id": "l2", "text": "Almost."}]
    r = rows(episode(tmp_path, bad), "story")
    assert not r["first words"]["ok"]            # "In 1963" opens the voice
    assert not r["no years in voice"]["ok"]
    assert not r["every line shows"]["ok"]       # picture proves narration: every line names its proof
    assert not r["plant and payoff"]["ok"]       # twist object never declared


def test_voice_pace_and_plant(tmp_path):
    ep = episode(tmp_path, GOOD, words_per_s=3.5, plant={"line": "l2", "object": "board game"}, payoff={"line": "l3", "object": "board game"})
    r = rows(ep, "voice")
    assert r["timeline = script"]["ok"]
    assert not r["pace"]["ok"]                   # 210 wpm: below the pack's 230-250
    assert not r["plant in first third"]["ok"]   # l2 starts after a third of the film (the board game at ~22 s of 38 s)
    assert not r["transcript check"]["ok"]       # not run yet


def test_plant_after_first_third_fails(tmp_path):
    lines = GOOD[:1] + [{"id": "lx", "text": " ".join(["word"] * 30), "shows": ["x"]}] + GOOD[1:]
    ep = episode(tmp_path, lines, words_per_s=4.0, plant={"line": "l2", "object": "board game"}, payoff={"line": "l3", "object": "board game"})
    assert not rows(ep, "voice")["plant in first third"]["ok"]


def test_payoff_tail(tmp_path):
    ep = episode(tmp_path, GOOD, plant={"line": "l2", "object": "board game"}, payoff={"line": "l2", "object": "board game"}, film_dur=30)
    assert not rows(ep, "voice")["payoff tail"]["ok"]


def test_transcript_check_must_match_the_current_take(tmp_path):
    ep = episode(tmp_path, GOOD, words_per_s=4.0, plant={"line": "l2", "object": "board game"}, payoff={"line": "l3", "object": "board game"})
    (ep / "audio").mkdir()
    (ep / "audio" / "vo.wav").write_bytes(b"RIFF....fake")
    (ep / "audio" / "transcript_check.json").write_text(json.dumps({"similarity": 0.995, "diffs": [], "wav_sha": R.sha(ep / "audio" / "vo.wav")}), encoding="utf-8")
    assert rows(ep, "voice")["transcript check"]["ok"]
    (ep / "audio" / "vo.wav").write_bytes(b"RIFF....new take")
    assert not rows(ep, "voice")["transcript check"]["ok"]   # stale: the take changed after the check


def test_music_plan_rules(tmp_path):
    ep = episode(tmp_path, GOOD, twist="l3")
    (ep / "audio").mkdir()
    tl = json.loads((ep / "timeline.json").read_text())
    w = tl["words"]
    plan = {"track": "kit loop", "key_word": 4, "downbeat_t": w[4]["t0"], "twist_hole": [w[-6]["t0"] - 0.2, w[-6]["t0"] + 1.3], "final_hit_t": w[-1]["t1"]}
    (ep / "audio" / "music_plan.json").write_text(json.dumps(plan), encoding="utf-8")
    assert not rows(ep, "sound")["music plan"]["ok"]       # a generic loop is not music cut to the story
    plan["track"] = "epic_heist_A.mp3"
    (ep / "audio" / "music_plan.json").write_text(json.dumps(plan), encoding="utf-8")
    r = rows(ep, "sound")
    assert r["music plan"]["ok"] and r["downbeat on key word"]["ok"] and r["final hit on last word"]["ok"]
    assert not r["mix loudness"]["ok"]                     # no mix yet
    assert not r["cue density"]["ok"]                      # no events yet


def test_publish_package(tmp_path):
    ep = episode(tmp_path, GOOD)
    (ep / "UPLOAD.md").write_text("# Upload\n## Title (winner)\n<title>\n", encoding="utf-8")
    r = rows(ep, "publish")
    assert not r["thumbnail"]["ok"] and not r["UPLOAD.md"]["ok"] and not r["bot meta.json"]["ok"]
    (ep / "UPLOAD.md").write_text("# Upload\n## Title (winner)\nThe board game that caught a gang\n## Description\nx #heist #history #money\n## Pinned comment\nWhich clue?\n", encoding="utf-8")
    (ep / "meta.json").write_text(json.dumps({"title": "The board game that caught a gang", "description": "x", "hashtags": ["#heist"]}), encoding="utf-8")
    r = rows(ep, "publish")
    assert r["UPLOAD.md"]["ok"] and r["bot meta.json"]["ok"]


def test_gate_lines_are_written_only_by_the_tool(tmp_path):
    ep = episode(tmp_path, GOOD)
    R.status_line(ep, "Gate B", "auto-pass test")
    R.status_line(ep, "Gate B", "auto-pass again")
    st = (ep / "STATUS.md").read_text(encoding="utf-8")
    assert st.count("Gate B:") == 1 and "auto-pass again" in st
    ok, why = R.gate_b_ok(ep)
    assert not ok and "animatic" in why                    # the whole film must pass the animatic stage for the current film.js
    (ep / "film.js").write_text("// film", encoding="utf-8")
    R.status_line(ep, "Animatic", f"auto-pass x (sz_rules animatic; film {R.film_sha(ep)})")
    ok, why = R.gate_b_ok(ep)
    assert not ok and "hook_lock" in why                   # a record alone is not enough: the lock stills must exist and match
    (ep / "props").mkdir(exist_ok=True)
    (ep / "props" / "sack.js").write_text("// a prop module changed after Gate B", encoding="utf-8")
    assert "animatic" in R.gate_b_ok(ep)[1]                # any change to film.js or a module (props/, sets/, cast/, lib/) closes the gate again


def test_pipeline_gate_runs_the_rules_and_reports_failures(tmp_path):
    from pipeline import sz_gate
    assert "sitOn" in sz_gate.rules_packet() and "packet:sz-rules" not in sz_gate.rules_packet()
    assert "Devanagari" in sz_gate.rules_packet("hi") and "Devanagari" not in sz_gate.rules_packet() and "camSide" in sz_gate.rules_packet()
    ep = episode(tmp_path, [{"id": "l1", "text": "In 1963, a gang stopped a train."}, {"id": "l2", "text": "Almost."}])
    ok, rep = sz_gate.run(ep, "story")
    fails = sz_gate.failures(rep)
    assert not ok and any("first words" in f for f in fails) and any("every line shows" in f for f in fails)


def test_transcript_similarity_normalises_numbers_spacing_and_accepted_differences():
    want = R.norm_words("Two point six million pounds, twenty seven miles, banknotes and mail.")
    heard = R.norm_words("2.6 million pounds, 27 miles, bank notes and male.")
    sim, diffs = R.similarity(want, heard)
    assert diffs == [{"op": "replace", "script": "mail", "heard": "male"}] and sim < 0.99
    sim, diffs = R.similarity(want, heard, [{"script": "mail", "heard": "male", "why": "ASR homophone; the take says mail"}])
    assert sim == 1.0 and not diffs
    assert R.similarity(want, heard, [{"script": "mail", "heard": "male"}])[1]   # an acceptance without a reason does not count


def test_animatic_lints_loose_contacts_and_dropped_give(tmp_path, monkeypatch):
    ep = episode(tmp_path, GOOD)
    monkeypatch.setattr(R, "node", lambda *a, **k: (1, "STAGECHECK: skipped in this test"))
    monkeypatch.setattr(R, "ff", lambda *a, **k: 1)
    bad = ("const trk = ST.track(ctx, parcel, keys);\n  const api = { update(ts, tc) { SA = A.over(SA, A.give(seg(t, 2.8, 3.6), { to: mid })); },\n"
           "    contacts(t) { this.update(t, t); return [{ name: 'hand', a: a.J.paR, b: pc, max: .2 }]; },\n  };\n")
    (ep / "film.js").write_text(bad, encoding="utf-8")
    r = rows(ep, "animatic")
    assert not r["hold → give without a dropped frame"]["ok"] and not r["contacts at the grip"]["ok"]
    good = bad.replace("A.give(seg(", "A.give(Math.max(.04, seg(").replace("), { to: mid }", ")), { to: mid }").replace("max: .2", "max: .01")
    (ep / "film.js").write_text(good, encoding="utf-8")
    r = rows(ep, "animatic")
    assert r["hold → give without a dropped frame"]["ok"] and r["contacts at the grip"]["ok"], r["contacts at the grip"]
    (ep / "film.js").write_text("const trk = ST.track(ctx, parcel, keys);\n", encoding="utf-8")
    assert not rows(ep, "animatic")["contacts at the grip"]["ok"]      # carried props need contacts(t)


def test_checker_verdict_is_tied_to_the_stills_and_gates_on_blocking_only(tmp_path):
    ep = episode(tmp_path, GOOD)
    (ep / "film.js").write_text("// film v1", encoding="utf-8")
    key = R.ws_root(ep) / "qc" / ep.name / "key"
    key.mkdir(parents=True)
    (key / "t1.00.jpg").write_bytes(b"jpg")
    vf = tmp_path / "v.json"
    vf.write_text(json.dumps({"film_sha": R.film_sha(ep), "pass": True, "findings": [{"severity": "note", "what": "brow shape"}]}), encoding="utf-8")
    assert R.review(ep, "animatic", str(vf)) == 1                       # stills not stamped for this film: refused
    (key / "film_sha.txt").write_text(R.film_sha(ep), encoding="utf-8")
    assert R.review(ep, "animatic", str(vf)) == 0                       # a note alone does not block
    rep = R.Report(ep)
    R.checker(ep, "animatic", rep)
    assert rep.rows[-1]["ok"] and "1 notes" in rep.rows[-1]["detail"] and "verdict file" in rep.rows[-1]["detail"]
    vf.write_text(json.dumps({"film_sha": R.film_sha(ep), "pass": False, "findings": [{"severity": "blocking", "time": "1.4 s", "what": "parcel floats"}, "an old-style finding"]}), encoding="utf-8")
    assert R.review(ep, "animatic", str(vf)) == 1
    rep = R.Report(ep)
    R.checker(ep, "animatic", rep)
    assert not rep.rows[-1]["ok"] and "parcel floats" in rep.rows[-1]["detail"]
    vf.write_text("", encoding="utf-8")                                # an empty answer is a checker that did not run
    assert R.review(ep, "animatic", str(vf)) == 1
    (ep / "film.js").write_text("// film v2", encoding="utf-8")          # the film changed after the stills: the old verdict is stale
    rep = R.Report(ep)
    R.checker(ep, "animatic", rep)
    assert not rep.rows[-1]["ok"]


HINDI = [
    {"id": "l1", "text": "एक गिरोह ने दस्ताने और बैटरी से डाक गाड़ी रोक दी।", "shows": ["mail train", "glove"]},
    {"id": "l2", "text": "उन्होंने चोरी के पैसों से एक बोर्ड गेम खेला।", "shows": ["board game"]},
    {"id": "l3", "text": "उसी बोर्ड गेम पर उनकी उंगलियों के निशान रह गए।", "shows": ["board game", "constable"]},
]


def hindi_episode(tmp_path, lines, words_per_s=2.85, roman=True):
    ep = episode(tmp_path, lines, words_per_s=words_per_s, plant={"line": "l2", "object": "board game"}, payoff={"line": "l3", "object": "board game"})
    meta = json.loads((ep / "lines.json").read_text(encoding="utf-8"))
    meta["lang"] = "hi"
    (ep / "lines.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    tl = json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    for w in tl["words"]:
        w["w"] = w["w"].rstrip("।")
        if roman:
            w["roman"] = "shabd"
    (ep / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False), encoding="utf-8")
    return ep


def test_hindi_profile_is_its_own_rules(tmp_path):
    ep = hindi_episode(tmp_path, HINDI)
    r = rows(ep, "story")
    assert r["Devanagari voice"]["ok"] and r["first words"]["ok"]
    r = rows(ep, "voice")
    assert r["timeline = script"]["ok"], r["timeline = script"]
    assert r["pace"]["ok"] and "hi" in r["pace"]["detail"]          # 171 wpm: right for Hindi (2.85 words/s), wrong for English
    assert r["Roman captions"]["ok"]
    en = episode(tmp_path / "en", GOOD, words_per_s=2.85)
    assert not rows(en, "voice")["pace"]["ok"]


def test_hindi_voice_rejects_latin_years_and_devanagari_captions(tmp_path):
    bad = [dict(HINDI[0], text="सन् 1963 में एक gang ने डाक गाड़ी रोक दी।")] + HINDI[1:]
    ep = hindi_episode(tmp_path, bad, roman=False)
    r = rows(ep, "story")
    assert not r["Devanagari voice"]["ok"] and not r["first words"]["ok"] and not r["no years in voice"]["ok"]
    assert not rows(ep, "voice")["Roman captions"]["ok"]


def test_norm_words_hindi_keeps_devanagari():
    assert R.norm_words("डाक गाड़ी रुकी। १९६३", "hi") == ["डाक", "गाड़ी", "रुकी", "1963"]


def test_a_verdict_names_its_packet_and_the_gate_opens_up_to_the_hook_lock(tmp_path):
    ep = episode(tmp_path, GOOD)
    (ep / "film.js").write_text("// film", encoding="utf-8")
    key = R.ws_root(ep) / "qc" / ep.name / "key"
    key.mkdir(parents=True)
    (key / "t1.00.jpg").write_bytes(b"jpg")
    (key / "film_sha.txt").write_text(R.film_sha(ep), encoding="utf-8")
    vf = tmp_path / "v.json"
    vf.write_text(json.dumps({"film_sha": "0123456789abcdef", "pass": True, "findings": []}), encoding="utf-8")
    assert R.review(ep, "animatic", str(vf)) == 1                       # an answer for another packet is refused
    vf.write_text(json.dumps({"film_sha": R.film_sha(ep), "pass": True, "findings": [{"severity": "note", "what": "bare ceiling"}]}), encoding="utf-8")
    assert R.review(ep, "animatic", str(vf)) == 0
    rep = R.Report(ep)
    rep.add("animatic", "staging + proofs", True)                       # every machine row ok (as on the green test episode)
    R.checker(ep, "animatic", rep)
    assert rep.stage_ok("animatic")
    R.gate_records(ep, rep, "animatic")
    assert f"film {R.film_sha(ep)}" in R.status_get(ep, "Animatic") and "verdict file" in R.status_get(ep, "Animatic")
    ok, why = R.gate_b_ok(ep)
    assert not ok and "hook must pass" in why and "animatic" not in why  # the animatic gate is open: next is the hook render and Gate B


def test_hindi_captions_are_roman(tmp_path):
    """Hindi: the voice stays Devanagari in timeline.json (the checks read `w`), each word carries its Roman `roman`
    (vo_edge.py from the line's "roman"), and the film swaps it in before the pack's captions are made (lib/roman.js)."""
    import subprocess

    import pytest

    vspec = importlib.util.spec_from_file_location("vo_edge", ROOT / "sz" / "ours" / "tools" / "vo_edge.py")
    vo = importlib.util.module_from_spec(vspec)
    vspec.loader.exec_module(vo)
    assert vo.roman_of({"id": "l1", "text": "x"}, ["एक"]) is None
    assert vo.roman_of({"id": "l1", "roman": "Ek mazdoor"}, ["एक", "मज़दूर"]) == ["Ek", "mazdoor"]
    with pytest.raises(SystemExit):
        vo.roman_of({"id": "l1", "roman": "Ek"}, ["एक", "मज़दूर"])   # one Roman word for each word, or the captions drift
    js = tmp_path / "t.mjs"
    js.write_text(f"import {{ romanCaptions }} from '{(ROOT / 'sz' / 'ours' / 'lib' / 'roman.js').as_uri()}';\n"
                  "const L = { WORDS: [{ w: 'एक', roman: 'Ek' }, { w: 'x' }] }; const n = romanCaptions(L);\n"
                  "console.log(JSON.stringify([n, L.WORDS[0].w, L.WORDS[0].dev, L.WORDS[1].w]));", encoding="utf-8")
    out = subprocess.run(["node", str(js)], capture_output=True, text=True, encoding="utf-8", check=True).stdout
    assert json.loads(out) == [1, "Ek", "एक", "x"]
    src = (ROOT / "sz" / "ours" / "tools" / "sz_rules.py").read_text(encoding="utf-8")
    assert '"Roman captions on screen", "romanCaptions(" in film' in src


def test_office_hindi_is_named_with_the_word_people_say(tmp_path):
    import importlib.util

    spec = importlib.util.spec_from_file_location("sz_rules_hi", ROOT / "sz" / "ours" / "tools" / "sz_rules.py")
    R = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(R)
    assert R.bookish("ग्राहकों द्वारा इसका उपयोग किया गया।") == ["द्वारा", "उपयोग", "किया गया"] and R.bookish("मूल्यवान चीज़, जलेबी और राशिफल") == []
    ex = ROOT / "sz" / "ours" / "examples"
    for f in ("hi.json", "hi_kahani.json"):
        for e in json.loads((ex / f).read_text(encoding="utf-8"))["examples"]:
            assert R.bookish(" ".join(x["text"] for x in e["script"]["lines"])) == [], e["id"]
def test_directed_english_has_its_own_pace_without_skipping_checks(tmp_path):
    ep = episode(tmp_path, GOOD, words_per_s=2.85)
    assert not rows(ep, "voice")["pace"]["ok"]
    p = ep / "timeline.json"
    data = json.loads(p.read_text())
    data["delivery"] = "narrator"
    p.write_text(json.dumps(data))
    report = rows(ep, "voice")
    assert report["pace"]["ok"]
    assert not report["transcript check"]["ok"]
    data["words"][-1]["t1"] += 15
    p.write_text(json.dumps(data))
    assert not rows(ep, "voice")["pace"]["ok"]


def test_a_stub_is_no_design(tmp_path):
    lines = [{"id": "l1", "text": "a", "shows": ["tin_key", "old man"]}, {"id": "l2", "text": "b", "shows": ["door"]}]
    assert not R.designed(tmp_path, lines)[0]
    for text, ok in (("variety test", False), ("structure end_first, hook crowd " * 40, False), ("The tin key lies on the table, the old man takes it and turns it in the door by lamp light. " * 7, True)):
        (tmp_path / "design.md").write_text(text, encoding="utf-8")
        assert R.designed(tmp_path, lines)[0] is ok, text[:30]


def test_the_look_step_names_who_does_not_stand(tmp_path, monkeypatch):
    """What a machine can see is not left to the judge of the still: it named 2 of 7 such faults beside a wanted oddity (28 December 2026)."""
    ep = tmp_path / "ws" / "episodes" / "x"
    ep.mkdir(parents=True)
    (ep / "lines.json").write_text('{"lines": []}', encoding="utf-8")
    asked = []

    def node(ep, *args, timeout=0):
        asked.append(args)
        return (1, "FAIL sunk          8 s  kurta: both feet are 0.49 m under the surface\nSTAGECHECK: FAIL (sunk 1)") if "stagecheck" in args[0] else (0, "ok")

    monkeypatch.setattr(R, "node", node)
    monkeypatch.setattr(R.camera_plan, "hints", lambda *a: [])
    rep = R.Report(ep)
    R.stage_look(ep, rep)
    assert len(asked) == 1      # no film yet: nothing to measure
    for f in ("film.js", "index.html", "timeline.json"):
        (ep / f).write_text("{}", encoding="utf-8")
    rep = R.Report(ep)
    R.stage_look(ep, rep)
    row = [r for r in rep.rows if r["rule"] == "everybody stands on something"][0]
    assert not row["ok"] and "kurta: both feet" in row["detail"] and "--listed" in asked[-1] and "sunk" in asked[-1][asked[-1].index("--only") + 1]


def test_a_page_the_full_pc_could_not_load_is_tried_once_more(monkeypatch, tmp_path):
    ep = tmp_path / "episodes" / "x"
    ep.mkdir(parents=True)
    monkeypatch.setattr(R.time, "sleep", lambda s: None)
    calls = []

    def runs(*answers):
        left = list(answers)
        calls.clear()
        monkeypatch.setattr(R.subprocess, "run", lambda *a, **k: calls.append(1) or R.subprocess.CompletedProcess(a, *left.pop(0)))
        return R.node(ep, "x.mjs")

    full = (1, "Failed to load resource: net::ERR_NO_BUFFER_SPACE", "")
    assert runs(full, (0, "STAGECHECK: PASS", ""))[0] == 0 and len(calls) == 2
    assert runs(full, full)[0] == 1 and len(calls) == 2
    assert runs((1, "STAGECHECK: FAIL a hand is in the wall", ""))[0] == 1 and len(calls) == 1


def test_no_hand_picture_of_a_prop_whose_middle_is_outside_the_frame(tmp_path, monkeypatch):
    """28 Dec: four crops showed the picture's edge, not the prop, and the hands question was failed for them."""
    ep = episode(tmp_path, GOOD)
    drawn = []

    def node(ep, tool, page, *a):
        drawn.append(a[a.index("--stills") + 1])
        d = R.ws_root(ep) / a[a.index("--dir") + 1]
        d.mkdir(parents=True, exist_ok=True)
        for t in drawn[-1].split(","):
            (d / f"t{t}.jpg").write_bytes(b"x")
        return 0, ""

    monkeypatch.setattr(R, "node", node)
    monkeypatch.setattr(R, "ff", lambda *a: Path(a[-1]).write_bytes(b"x"))
    said = []
    rep = type("Rep", (), {"add": lambda self, *a: said.append(a)})()
    g = lambda t, *rect: {"t": t, "rect": list(rect), "prop": "bag", "ev": "take", "hands": ["a"]}
    inside, edge, right, above = g(1, -.2, .2, -.2, .2), g(2, .7, 1.2, 0, .2), g(3, .9, 1.4, 0, .2), g(4, 0, .2, .95, 1.3)
    R.grip_sheet(ep, {"grips": [inside, edge, right, above]}, rep)
    assert drawn == ["1.00,2.00"] and said[-1][2] is True
    assert "2 hand moments" in said[-1][3] and "2 more outside the picture" in said[-1][3]
    R.grip_sheet(ep, {"grips": [right]}, rep)
    assert len(drawn) == 1 and said[-1][2] is True and "1 more outside" in said[-1][3]


def test_a_hand_that_only_just_appeared_does_not_stop_the_staging_check(tmp_path):
    """28 Dec: a hand missing two frames ago crashed stagecheck.mjs. The jump rule's own lines run here on four frames."""
    import re
    import subprocess
    src = (ROOT / "sz" / "ours" / "tools" / "stagecheck.mjs").read_text(encoding="utf-8")
    hop = re.search(r"^const hop = .*$", src, re.M).group(0)
    rule = src[src.index("    if (k > 0 && !cutAt[k] && rows[k - 1].P[h])"):src.index("snK.push(k); }") + len("snK.push(k); }")]
    js = f"""{hop}
const run = xs => {{ const rows = xs.map(x => ({{ P: [x === null ? null : [0, x, 0, 0]] }})), cutAt = [], h = 0, dt = 1 / 30, SNAP = 6, snK = [];
  rows.forEach((r, k) => {{ const P = r.P[h]; if (!P) return;
{rule} }}); return snK; }};
console.log(JSON.stringify([run([null, 0, .01, .02]), run([0, .01, .02, null]), run([0, .01, .6, .61]), run([null, 0, .6, .61])]));"""
    f = tmp_path / "rule.mjs"
    f.write_text(js, encoding="utf-8")
    got = subprocess.run(["node", str(f)], capture_output=True, text=True, encoding="utf-8", check=False)
    assert got.returncode == 0, got.stderr
    assert json.loads(got.stdout) == [[], [], [2], [2]]


def test_every_brief_names_the_cut_limit_of_the_rule():
    """The staging rule allows three hard cuts; a brief that still says two makes the judge name a fault that is none."""
    kit = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "brains"
    for p in [ROOT / "sz" / "ours" / "MISTAKES.md", *(kit / n / "SKILL.md" for n in ("director", "free-en", "free-hi"))]:
        text = p.read_text(encoding="utf-8").lower()
        assert "at most 3" in text, p
        assert "changes, at most 2" not in text and "time, at most 2" not in text and "at most 2 cuts" not in text, p
