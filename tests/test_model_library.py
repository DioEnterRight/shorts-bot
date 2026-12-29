"""The model library (sz/ours/models): exact-type matching (owner 13 Dec: kind, era, region, power; a near match is a miss), the
build path for a miss, the director rejecting a wrong model, grip points on every held model, and the proof of the models built
by the method (rounds, spec check, hands, director pass, GLB). Offline: no browser, no model call."""

import json
from pathlib import Path

import pytest

from pipeline import director

ROOT = Path(__file__).resolve().parents[1]
TRAIN = {"what": "the night mail's engine, Sears Crossing 1963", "kind": "locomotive", "traction": "diesel", "year": 1963, "region": "UK"}
OURS = ("class40", "gpo_mailbag", "br_handlamp")


def lib():
    return {e["id"]: e for e in director.library()}


def test_one_table_the_old_facts_file_is_gone_and_the_index_is_complete():
    assert not (ROOT / "sz" / "ours" / "MODEL_FACTS.json").exists()
    for e in director.library():
        t = e["tags"]
        assert all(t.get(k) not in (None, "", []) for k in ("kind", "power", "era", "region", "scale")), e["id"]
        assert len(t["era"]) == 2 and t["era"][0] <= t["era"][1], e["id"]
        assert e.get("source") and e.get("licence") and e.get("proof"), e["id"]
        assert (ROOT / e["module"]).exists(), e["module"]


def test_exact_hit_the_train_robbery_need_resolves_to_the_built_class_40():
    m = director.match(TRAIN)
    assert m["hit"] == "class40" and m["hits"] == ["class40"]
    assert director.model_check([dict(TRAIN, module="class40")], ["class40"], years=[1963], direct=["class40"]) == []
    assert director.model_check([TRAIN], ["class40"], years=[1963], direct=["class40"]) == []   # found in the film by its tags


@pytest.mark.parametrize("change", [{"year": 1959}, {"year": 1968}, {"region": "Europe"}, {"traction": "electric"}, {"kind": "train"},
                                    {"type": "English Electric Type 3"}, {"scale": 1.3}])
def test_a_near_miss_is_refused(change):
    m = director.match(dict(TRAIN, **change))
    assert m["hit"] is None and m["build"]["method"] == "sz/ours/models/MODELS.md"


def test_no_slack_and_no_wildcards():
    assert director.YEAR_SLACK == 0
    bike = {"what": "a bicycle", "kind": "bicycle", "power": "human", "year": 1905}
    assert director.match(dict(bike, region="UK"))["hit"] is None   # the pack's bicycle says region "any": not proof for the UK
    assert director.match(dict(bike, region="any"))["hit"] == "bicycle"
    assert director.match({"kind": "locomotive", "year": 1963, "region": "UK"})["why"] == ["states no power"]   # a need must state every tag
    assert director.tag_diffs(TRAIN, {"kind": "locomotive", "power": "diesel", "region": "UK"}) == ["no era tag (needs 1963)"]   # an untagged entry never matches


def test_a_miss_goes_to_the_build_path_and_is_logged(tmp_path):
    need = {"what": "the colour-light signal the gang rigged", "kind": "signal", "power": "electric", "year": 1963, "region": "UK"}
    log = tmp_path / "misses.jsonl"
    m = director.match(need, log=log)
    assert m["hit"] is None and m["build"]["method"] == "sz/ours/models/MODELS.md" and m["build"]["closest"]
    assert json.loads(log.read_text(encoding="utf-8").splitlines()[0])["need"] == need
    out = director.model_check([need], [], misses=log)
    assert [f["kind"] for f in out] == ["model:missing"] and "MODELS.md" in out[0]["fix"]
    assert len(log.read_text(encoding="utf-8").splitlines()) == 2
    hit = director.model_check([TRAIN], [])   # in the library but not in the film: use it
    assert hit[0]["kind"] == "model:in-library" and "class40" in hit[0]["fix"]


def test_an_unsaved_build_is_never_a_hit(monkeypatch):
    lamp = {"what": "a railwayman's hand lamp", "kind": "hand lamp", "power": "paraffin", "year": 1963, "region": "UK"}
    e = dict(lib()["br_handlamp"], glb=None)   # built, but not saved (no director pass, no GLB)
    monkeypatch.setattr(director, "library", lambda: [e])
    assert "br_handlamp" not in director.facts() and director.match(lamp)["hit"] is None
    assert [f["kind"] for f in director.model_check([dict(lamp, module="br_handlamp")], ["br_handlamp"], years=[1963], direct=["br_handlamp"])] == ["model:no-facts"]


def test_the_director_rejects_a_shot_whose_model_differs_from_the_script():
    ev = {"step": "rough", "done_steps": ["script", "look"], "rules": [{"stage": "animatic", "rule": "x", "ok": True}], "stagecheck": {"findings": []},
          "needs": [TRAIN], "modules": ["loco"], "direct": ["loco"], "years": [1963]}
    v = director.machine_verdict(ev)
    assert v["verdict"] == "reject" and [f["kind"] for f in v["fixes"]] == ["model:mismatch"]
    assert "traction steam (needs diesel)" in v["fixes"][0]["what"] and "region US (needs UK)" in v["fixes"][0]["what"]
    ok = director.machine_verdict(dict(ev, modules=["class40"], direct=["class40"]))
    assert ok["verdict"] == "pass" and ok["fixes"] == []
    assert director.machine_verdict(dict(ev, needs=[{**TRAIN, "traction": None}], modules=["class40"], direct=["class40"]))["verdict"] == "fix"   # an incomplete need is a fix, not a pass


def test_every_held_model_has_grip_points_and_a_part_to_hold():
    for e in director.library():
        if director.held(e):
            assert e["grips"] and all(g["kind"] in director.GRIP_KINDS for g in e["grips"]), e["id"]
            if any(g["kind"] == "handle" for g in e["grips"]):
                last = director.last_round(e["id"])
                probe = json.loads((director.MODELS / "proof" / e["id"] / f"r{last}" / "probe.json").read_text(encoding="utf-8"))
                assert any(h["name"] == "handle" for h in probe["handles"]), e["id"]
    assert len(lib()["class40"]["grips"]) == 12 and all(g["kind"] == "handle" for g in lib()["class40"]["grips"])   # the cab grab rails


def saved_builds():
    """The library models built by MODELS.md that are saved (a GLB on disk: model_lib.py save needs the director's pass)."""
    return [i for i, e in lib().items() if str(e.get("proof", "")).startswith("sz/ours/models/proof/") and e.get("glb") and (ROOT / e["glb"]).is_file()]


def test_the_saved_builds_carry_their_proof():
    saved = saved_builds()
    assert len(saved) >= 2 and any(director.held(lib()[i]) for i in saved), saved   # the goal: two built models, one held in the hands proof
    for mid in saved:
        rows = {r["rule"]: r for r in director.model_rows(mid)}
        bad = {k: r["detail"] for k, r in rows.items() if not r["ok"]}
        assert not bad, (mid, bad)   # >= 3 rounds with sheets and defects, the last spec check, hands, the director's pass on this module and hands proof, the GLB
        assert (ROOT / lib()[mid]["glb"]).read_bytes()[:4] == b"glTF"
    for mid in set(OURS) - set(saved):   # a build that has not passed is never matched (director.facts)
        assert mid not in director.facts()


def test_a_model_note_blocks_only_when_it_points_at_a_grip_crop():
    still = {"about": "model", "severity": "note", "time": "turntable, all angles", "what": "the brass bezel is not in the facts", "fix": "check a photo of a BR hand lamp"}
    crop = {"about": "hand", "severity": "note", "time": "2.80 s", "what": "at the handover the two fists overlap on the bail", "fix": "offset them"}
    how = director.judge_rules.sort_finding
    assert how(still) == "note"                                       # "hand lamp" is the model's name: words promote nothing
    assert how(crop) == "block" and how({**crop, "time": "g02"}) == "block"
    assert how({**crop, "about": "model", "what": "the label stands off the canvas", "fix": "lay it flat"}) == "note"


def test_spec_check_catches_a_wrong_size_and_missing_grips():
    e = dict(lib()["gpo_mailbag"])
    probe = {"size": [0.594, 0.832, 0.46], "triangles": 6000, "grips": [], "handles": []}
    rows = {r["rule"]: r["ok"] for r in director.spec_check(e, probe, angles=2)["rows"]}
    assert rows == {"angles": False, "tags": True, "size": True, "poly": True, "grips": False}
    assert not director.spec_check(e, dict(probe, size=[0.594, 1.2, 0.46]), angles=4)["ok"]


# ── MODEL_STANDARD.md: what opens is tested, at rough, mid and final ──
def door_world(tmp_path, monkeypatch, opens=True):
    """A library of one built model with the evidence of the door-open test on disk."""
    mod = tmp_path / "sz" / "ours" / "props" / "box.js"
    mod.parent.mkdir(parents=True)
    mod.write_text("export const build = 1;\n", encoding="utf-8")
    film = tmp_path / "sz" / "ours" / "tests" / "door_test" / "film_props.js"
    film.parent.mkdir(parents=True)
    film.write_text("film\n", encoding="utf-8")
    e = {"id": "box", "module": "sz/ours/props/box.js", "tags": {"kind": "box", "scale": 1}, "facts": ""}
    monkeypatch.setattr(director, "ROOT", tmp_path)
    monkeypatch.setattr(director, "MODELS", tmp_path / "models")
    monkeypatch.setattr(director, "library", lambda: [e])
    monkeypatch.setattr(director, "DOOR_PART", {"box": "lamp"})
    pf = tmp_path / "models" / "proof" / "box"
    (pf / "r1").mkdir(parents=True)
    (pf / "rounds.md").write_text("## r1\n- defects: none\n", encoding="utf-8")
    (pf / "r1" / "probe.json").write_text(json.dumps({"opens": [{"name": "lid"}] if opens else []}), encoding="utf-8")
    (pf / "open.json").write_text(json.dumps({"ok": True, "module_sha": director.module_sha(e)}), encoding="utf-8")
    for s in director.DOOR_STAGES:
        (pf / "door" / s).mkdir(parents=True)
        (pf / "door" / s / "evidence.json").write_text(json.dumps({"module_sha": director.module_sha(e), "film_sha": director.door_film_sha("box"), "opencheck": True, "walkcheck": True,
                                                                  "stagecheck": True, "files": [], "film": {"seconds": 8.6, "expect": 8.6}}), encoding="utf-8")
    return e, mod, pf


def opens_row():
    return next((r for r in director.model_rows("box") if r["rule"] == "opens"), None)


def test_the_door_test_walks_rough_mid_final_in_order(tmp_path, monkeypatch):
    _, mod, _ = door_world(tmp_path, monkeypatch)
    monkeypatch.setattr(director, "dress", lambda pk, d: pk)
    monkeypatch.setattr(director, "judge", lambda pk, m, **k: {"verdict": "pass", "judge": "stub", "fixes": [], "answer": {}})
    res = director.door_pass("box", "mid")
    assert res["verdict"] == "fix" and [f["kind"] for f in res["fixes"]] == ["door:skipped"]   # rough has not passed: no judge is asked
    assert [director.door_pass("box", s)["verdict"] for s in director.DOOR_STAGES] == ["pass"] * 3 and opens_row()["ok"]
    mod.write_text("export const build = 2;\n", encoding="utf-8")   # a changed model: every stage again
    assert not opens_row()["ok"]
    assert "door:evidence" in {f["kind"] for f in director.door_pass("box", "rough")["fixes"]}


@pytest.mark.parametrize("stage,change,kind", [("rough", {"opencheck": False}, "door:opencheck"), ("rough", {"stagecheck": False}, "door:stagecheck"), ("rough", {"walkcheck": False}, "door:walkcheck"),
                                               ("rough", {"film_sha": "old"}, "door:evidence"), ("final", {"film": {"seconds": 2, "expect": 8.6}}, "door:film"), ("final", {"film": {"seconds": 2}}, "door:film")])
def test_the_door_test_refuses_bad_evidence_without_a_judge(tmp_path, monkeypatch, stage, change, kind):
    _, _, pf = door_world(tmp_path, monkeypatch)
    f = pf / "door" / stage / "evidence.json"
    f.write_text(json.dumps({**json.loads(f.read_text(encoding="utf-8")), **change}), encoding="utf-8")
    monkeypatch.setattr(director, "judge", lambda *a, **k: pytest.fail("a judge was asked"))
    res = director.door_pass("box", stage)
    assert res["verdict"] == "fix" and kind in {x["kind"] for x in res["fixes"]}


def test_a_model_that_opens_nothing_has_no_opens_row(tmp_path, monkeypatch):
    door_world(tmp_path, monkeypatch, opens=False)
    assert opens_row() is None


def test_a_vehicle_with_grips_needs_a_hands_proof(tmp_path, monkeypatch):
    _, _, pf = door_world(tmp_path, monkeypatch)
    (pf / "r1" / "probe.json").write_text(json.dumps({"grips": [{"kind": "handle"}]}), encoding="utf-8")
    assert not next(r for r in director.model_rows("box") if r["rule"] == "hands")["ok"]


def test_the_module_hash_covers_every_file_of_the_model(tmp_path):
    (tmp_path / "a.js").write_text("import { b } from './b.js';\nimport * as T from 'three';\n", encoding="utf-8")
    (tmp_path / "b.js").write_text("export const b = 1;\n", encoding="utf-8")
    files = director.module_files(tmp_path / "a.js")
    assert [f.name for f in files] == ["a.js", "b.js"]
    one = director.files_sha(files)
    (tmp_path / "b.js").write_text("export const b = 2;\n", encoding="utf-8")
    assert director.files_sha(files) != one


def test_the_three_opening_models_declare_what_opens():
    """1g2: every part that works was measured by the last round and says how the real one moves, how far and where that is known from; the library entry carries it."""
    for mid, n, rooms in (("class40", 104, 5), ("br_handlamp", 5, 1), ("gpo_mailbag", 2, 1)):
        probe = director.load_json(director.MODELS / "proof" / mid / f"r{director.last_round(mid)}" / "probe.json")
        assert (len(probe["opens"]), len(probe["sections"])) == (n, rooms), mid
        e = lib()[mid]
        assert [o["name"] for o in e["opens"]] == [o["name"] for o in probe["opens"]] and all(o["motion"] and o["limits"] and o["source"] for o in e["opens"]), mid


def test_the_walk_film_is_judged_after_the_climb_and_a_failed_walk_fails_the_stage(tmp_path, monkeypatch):
    door_world(tmp_path, monkeypatch)
    monkeypatch.setattr(director, "WALK_PART", {"box": "boxwalk"})
    asked = []
    monkeypatch.setattr(director, "dress", lambda pk, d: pk)
    monkeypatch.setattr(director, "judge", lambda pk, m, **k: asked.append(pk["film_sha"]) or {"verdict": "fix" if pk["film_sha"].endswith("+walk") else "pass", "judge": "stub", "fixes": [{"kind": "x"}] if pk["film_sha"].endswith("+walk") else [], "answer": {}})
    res = director.door_pass("box", "rough")
    assert len(asked) == 2 and res["verdict"] == "fix" and res["fixes"] and res["walk"]["verdict"] == "fix"


def test_rooms_add_to_the_triangle_budget_and_a_working_part_must_say_how_it_moves():
    e = dict(lib()["class40"])
    size = e["target_m"]
    rows = lambda probe: {r["rule"]: r["ok"] for r in director.spec_check(e, {"size": size, "triangles": 230_000, **probe}, angles=4)["rows"]}
    o = {"name": "lid", "motion": "swing", "limits": {"deg": [0, 90]}, "source": "A"}
    assert not rows({})["poly"] and rows({"sections": list("abcde")})["poly"]
    assert rows({"opens": [o]})["motions"] and not rows({"opens": [o, {**o, "source": None}]})["motions"]


def test_motions_are_told_in_one_line_per_kind():
    o = {"motion": "swing", "limits": {"deg": [0, 84]}, "source": "M"}
    assert director.motions_text([{**o, "name": "cab door 1L"}, {**o, "name": "cab door 2R"}, {**o, "name": "lid"}]) == "cab door (x2): swing, 0-84 deg, M; lid: swing, 0-84 deg, M"


def test_a_model_verdict_belongs_to_the_facts_the_judge_was_given():
    """The lamp was sent back as "not enlarged" by a judge who was never told it is drawn at 1.3 times: the facts are part of the input.
    The same packet judged twice still keeps the stricter verdict (no judging again until it passes)."""
    e = next(x for x in director.library() if x["id"] == "br_handlamp")
    assert "already 1.3 times the real size" in director.scale_text(e)
    packet = {"episode": "br_handlamp", "step": "model", "film_sha": "x", "files": ["a.jpg"], "lines": [{"id": "facts", "text": "tin"}]}
    told = dict(packet, lines=[{"id": "scale", "text": director.scale_text(e)}, *packet["lines"]])
    assert director.input_key(packet) != director.input_key(told)
    store, fix, ok = {}, {"verdict": "fix", "fixes": [{"kind": "judge", "what": "small"}]}, {"verdict": "pass", "fixes": []}
    director.stable(fix, director.input_key(told), store)
    assert director.stable(ok, director.input_key(dict(told)), store)["verdict"] == "fix"
    assert director.input_key({"step": "final", "lines": [{"id": "a", "text": "b"}]}) == director.input_key({"step": "final"})


def test_the_judge_is_told_the_measured_holds():
    """Class 40 r13: a half-size still was read as 'the fist left the rail early' although the palm was on it; the film's own hold table settles when."""
    text = director.holds_text([{"who": "stoker", "hand": "R", "part": "handle cab1 Ra", "t0": 1.0, "t1": 1.6, "off_mm": 15}])
    assert text == "stoker's right hand on 'handle cab1 Ra' 1.00-1.60 s, palm at most 15 mm off it"
    assert director.holds_text(None) == ""


def test_climb_release_frames_are_required_visible_and_bound_to_review(tmp_path, monkeypatch):
    from sz.ours.tools import model_lib

    times = [float(t) for t in model_lib.DOOR_STILLS["class40"].split(",")]
    assert times == sorted(set(times)) and {4.2, 4.3, 4.4} <= set(times)
    e, _, pf = door_world(tmp_path, monkeypatch)
    monkeypatch.setitem(director.DOOR_PART, "box", "class40")
    d = pf / "door" / "rough"
    ev = json.loads((d / "evidence.json").read_text())
    ev["film_sha"] = director.door_film_sha("box")
    ev["files"] = [f"t{t:05.2f}.jpg" for t in times]
    (d / "evidence.json").write_text(json.dumps(ev))
    for name in ev["files"]:
        (d / name).write_bytes(name.encode())
    hp = pf / "hands" / "climb"
    hp.mkdir(parents=True)
    crop = hp / "hand.jpg"
    crop.write_bytes(b"grip")
    (hp / "grips.json").write_text(json.dumps(dict(ev, stagecheck_pass=True, grips=[{"file": str(crop)}])))
    packets = []
    monkeypatch.setattr(director, "dress", lambda pk, d: pk)
    monkeypatch.setattr(director, "judge", lambda pk, *a, **k: packets.append(pk) or {"verdict": "pass", "fixes": []})
    assert director.door_pass("box", "rough")["verdict"] == "pass"
    assert [Path(f).name for f in packets[0]["files"][:3]] == ["t04.20.jpg", "t04.30.jpg", "t04.40.jpg"]
    assert "wrists" in director.door_questions(e, "rough")[0]
    (d / "t04.30.jpg").write_bytes(b"changed")
    director.door_pass("box", "rough")
    assert packets[0]["film_sha"] != packets[1]["film_sha"]
    (d / "t04.30.jpg").write_bytes(b"")
    assert "door:release" in {f["kind"] for f in director.door_pass("box", "rough")["fixes"]}
    assert len(packets) == 2


def test_every_camera_of_a_grip_is_an_answer_of_its_own(monkeypatch):
    """Four cameras each had a "g02": one word of the judge covered four pictures."""
    seen = {}
    monkeypatch.setattr(director, "judge", lambda pk, *a, **k: seen.update(pk) or {"verdict": "fix", "judge": "none", "fixes": []})
    monkeypatch.setattr(director, "dress", lambda pk, out: pk)   # it would draw a sight image and a grip sheet into the proof
    monkeypatch.setattr(director.Path, "write_text", lambda *a, **k: 0)
    director.model_pass("class40", claude=None, free=None)
    ids = [g["id"] for g in seen["grips"]]
    assert len(ids) > 8 and len(ids) == len(set(ids))


def test_the_writer_sees_the_models_that_exist():
    text = director.step_brief("script", "en", True)
    assert "locomotive|steam|1870-1905|US|loco" in text and "boxcar|none|1875-1915|US|car" in text and "MODELS THAT EXIST" not in director.step_brief("look", "en", True)
    need = {"what": "a green engine", "kind": "locomotive", "traction": "steam", "year": 1896, "region": "US", "module": "loco"}
    assert director.model_check([need], [], years=[1896]) == []                                     # the library's own words pass before a film exists
    assert "model:in-library" not in director.MODEL_REJECT                                          # a name that is only missing goes back to the writer


def test_the_writers_list_names_places_and_machines_not_their_spoons(monkeypatch):
    """28 Dec 2026, trial join: the parts of the cabin and the workshop filled the writer's list, and the brief went over a free model's cap."""
    from pipeline import director

    row = lambda i, **more: {"id": i, **more}
    lib = [row("shed", target_m=[5, 4, 4]), *(row(f"shed_tool_{n}", size_m=[1.2, .1, .1]) for n in range(12)), row("spoon", size_m=[.2, .02, .02]), row("cart", size_m=[2, 1, 1])]
    monkeypatch.setattr(director, "library", lambda: lib)
    monkeypatch.setattr(director, "facts", lambda: {e["id"]: {"kind": e["id"], "era": [1900, 1950], "region": "any"} for e in lib})
    assert [r.split("|")[-1] for r in director.library_packet("en").splitlines()[1:]] == ["cart", "shed"]


def test_the_writer_reads_no_mistakes_of_the_mix_and_the_upload():
    from pipeline import director

    script, final = director.step_brief("script", "hi", False), director.step_brief("final", "hi", False)
    assert "## Staging and continuity" in script and "## Story and voice" in script and "## Sound, final, publish" not in script and "## Look (" not in script
    assert "## Sound, final, publish" in final and "## Look (" in final
