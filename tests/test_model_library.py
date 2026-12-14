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
    assert hit[0]["kind"] == "model:missing" and "class40" in hit[0]["fix"]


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
    assert len(lib()["class40"]["grips"]) == 8 and all(g["kind"] == "handle" for g in lib()["class40"]["grips"])   # the cab grab rails


@pytest.mark.parametrize("mid", OURS)
def test_the_models_built_by_the_method_carry_their_proof(mid):
    rows = {r["rule"]: r for r in director.model_rows(mid)}
    bad = {k: r["detail"] for k, r in rows.items() if not r["ok"]}
    assert not bad, bad   # >= 3 rounds with sheets and defects, the last spec check, hands, the director's pass on this module, the GLB
    e = lib()[mid]
    assert (ROOT / e["glb"]).read_bytes()[:4] == b"glTF"


def test_a_carrying_handle_is_a_part_not_a_hand():
    assert not director.HANDY.search("the absence of a rear carrying handle is not sourced")   # a model note about a part stays a note
    assert director.HANDY.search("the fireman carrying the lamp") and director.HANDY.search("carries it in one hand")


def test_spec_check_catches_a_wrong_size_and_missing_grips():
    e = dict(lib()["gpo_mailbag"])
    probe = {"size": [0.594, 0.78, 0.46], "triangles": 6000, "grips": [], "handles": []}
    rows = {r["rule"]: r["ok"] for r in director.spec_check(e, probe, angles=2)["rows"]}
    assert rows == {"angles": False, "tags": True, "size": True, "poly": True, "grips": False}
    assert not director.spec_check(e, dict(probe, size=[0.594, 1.2, 0.46]), angles=4)["ok"]
