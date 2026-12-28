"""The generic full-model test film (sz/ours/tests/lib_test) and its registration (sz/ours/tools/lib_film.py): any model with a 'film' block in its entry can be
judged by the director, by the director's own rules, and nothing about the three models of the director's table changes. Offline: no browser, no model call.
The film itself is tested with rays: python sz/ours/tools/lib_film.py smoke."""

import hashlib
import json
from pathlib import Path

import pytest

from pipeline import director
from sz.ours.tools import lib_film, model_lib

ROOT = Path(__file__).resolve().parents[1]
FILM = {"set": "kitchen", "at": [2.7, 0.74, 1.25], "yaw": 180, "beside": {"pack": [["money_bag", "0,2"]], "ours": ["t0.00"]}}


@pytest.fixture
def world(tmp_path, monkeypatch):
    """A library of one registered model, 'chest', with passing evidence of all three stages on disk and a judge that passes everything (it lists what it was asked)."""
    d = tmp_path / "sz" / "ours"
    for f in ("lib/en/props/chest.js", "lib/walk.js", "tests/door_test/film_props.js", "tests/lib_test/film.js", "tests/lib_test/timeline.json", "tests/lib_test/sets/kitchen.js", "tests/lib_test/sets/street.js"):
        (d / f).parent.mkdir(parents=True, exist_ok=True)
        (d / f).write_text(f + "\n", encoding="utf-8")
    e = {"id": "chest", "module": "sz/ours/lib/en/props/chest.js", "tags": {"kind": "chest", "scale": 1}, "facts": "", "film": json.loads(json.dumps(FILM))}
    monkeypatch.setattr(director, "ROOT", tmp_path)
    monkeypatch.setattr(director, "MODELS", tmp_path / "models")
    monkeypatch.setattr(director, "library", lambda: [e])
    monkeypatch.setattr(director, "DOOR_PART", dict(director.DOOR_PART))
    lib_film.install()
    pf = tmp_path / "models" / "proof" / "chest"
    (pf / "r1").mkdir(parents=True)
    (pf / "rounds.md").write_text("## r1\n- defects: none\n", encoding="utf-8")
    (pf / "r1" / "probe.json").write_text(json.dumps({"opens": [{"name": "lid"}]}), encoding="utf-8")
    (pf / "open.json").write_text(json.dumps({"ok": True, "module_sha": director.module_sha(e)}), encoding="utf-8")
    for s in director.DOOR_STAGES:
        (pf / "door" / s).mkdir(parents=True)
        evidence(pf, s, module_sha=director.module_sha(e), film_sha=director.door_film_sha("chest"), opencheck=True, walkcheck=True, stagecheck=True, files=[], film={"seconds": 9, "expect": 9})
    asked = []
    monkeypatch.setattr(director, "dress", lambda pk, d: pk)
    monkeypatch.setattr(director, "judge", lambda pk, m, **k: asked.append(pk) or {"verdict": "pass", "judge": "stub", "fixes": [], "answer": {}})
    return e, d, pf, asked


def evidence(pf, stage, **change):
    f = pf / "door" / stage / "evidence.json"
    f.write_text(json.dumps({**(json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}), **change}), encoding="utf-8")


def opens_ok():
    return next(r for r in director.model_rows("chest") if r["rule"] == "opens")["ok"]


def all_stages():
    return [director.door_pass("chest", s)["verdict"] for s in director.DOOR_STAGES]


def test_a_registered_model_walks_the_directors_stages_and_verifies_in_model_rows(world):
    e, _, _, asked = world
    assert director.door_pass("chest", "mid")["fixes"][0]["kind"] == "door:skipped" and not asked   # the order of the stages is the director's
    assert all_stages() == ["pass"] * 3 and opens_ok()
    assert [p["questions"] for p in asked] == [director.door_questions(e, s) for s in director.DOOR_STAGES]   # the director's own questions, word for word
    assert {p["notes"] for p in asked} == {"no-hands"}


@pytest.mark.parametrize("stage,change,kind", [("rough", {"opencheck": False}, "door:opencheck"), ("rough", {"walkcheck": False}, "door:walkcheck"), ("rough", {"stagecheck": False}, "door:stagecheck"),
                                               ("rough", {"film_sha": "old"}, "door:evidence"), ("final", {"film": {"seconds": 2, "expect": 9}}, "door:film")])
def test_a_planted_fault_is_rejected_before_any_judge(world, stage, change, kind):
    _, _, pf, asked = world
    evidence(pf, stage, **change)
    res = director.door_pass("chest", stage)
    assert res["verdict"] == "fix" and kind in {f["kind"] for f in res["fixes"]} and not asked


def test_a_changed_film_place_or_walk_is_a_new_test_and_another_models_place_is_not(world):
    e, d, _, _ = world
    assert all_stages() == ["pass"] * 3 and opens_ok()
    for f in ("lib/walk.js", "tests/lib_test/film.js", "tests/lib_test/sets/kitchen.js"):
        old = (d / f).read_text(encoding="utf-8")
        (d / f).write_text("changed\n", encoding="utf-8")
        assert not opens_ok(), f
        (d / f).write_text(old, encoding="utf-8")
        assert opens_ok(), f
    for f in ("tests/lib_test/sets/street.js", "tests/door_test/film_props.js"):
        (d / f).write_text("changed\n", encoding="utf-8")
        assert opens_ok(), f
    e["film"]["yaw"] = 90
    assert not opens_ok()


@pytest.mark.parametrize("change", [{"film": None}, {"film": {**FILM, "set": "bare stage"}}, {"film": {**FILM, "at": [1, 2]}}, {"film": {**FILM, "beside": None}}, {"film": {**FILM, "judge": "pass"}},
                                    {"film": {**FILM, "fill": 3}}, {"module": "sz/ours/lib/en/props/other.js"}])
def test_a_model_without_good_data_is_refused(world, monkeypatch, capsys, change):
    e, _, _, asked = world
    e.update(change)
    monkeypatch.setattr(director, "DOOR_PART", {})
    assert lib_film.problems(e) and lib_film.install() == [] and director.DOOR_PART == {}
    assert lib_film.main(["door", "chest", "rough"]) == 2 and "not registered" in capsys.readouterr().out
    assert director.main(["door", "chest", "rough"]) == 2 and not asked
    assert director.door_film_sha("chest") == director._table_film_sha("chest")


def test_an_unknown_id_and_a_wrong_stage_are_refused(world, capsys):
    assert lib_film.main(["door", "nobody", "rough"]) == 2 and lib_film.main(["model", "nobody"]) == 2 and lib_film.main(["check", "nobody"]) == 2
    assert lib_film.main(["door", "chest", "done"]) == 2 and not world[3]


def test_the_three_models_of_the_table_keep_their_films_and_passes(monkeypatch):
    """Their entry in the table, their hash and what model_rows says are the same with and without the registration, even if someone gives one a film block."""
    lib = director.library()
    for e in lib:
        if e["id"] in lib_film.TABLE:
            e["film"] = FILM
    monkeypatch.setattr(director, "library", lambda: lib)
    lib_film.install()
    assert {k: director.DOOR_PART[k] for k in lib_film.TABLE} == {"class40": "class40", "br_handlamp": "lamp", "gpo_mailbag": "bag"}
    d = ROOT / "sz" / "ours"
    raw = lambda *names: hashlib.sha256(b"".join((d / n).read_bytes().replace(b"\r\n", b"\n") for n in names)).hexdigest()[:16]
    want = {"class40": raw("lib/walk.js", "tests/door_test/film.js", "lib/boarding.js", "lib/boot_depth.js"), **dict.fromkeys(("br_handlamp", "gpo_mailbag"), raw("lib/walk.js", "tests/door_test/film_props.js"))}
    with_ = {m: (director.door_film_sha(m), director.model_rows(m)) for m in lib_film.TABLE}
    assert {m: v[0] for m, v in with_.items()} == want
    for mid in ("br_handlamp", "gpo_mailbag"):   # their stored passes are for the film as it is now
        for s in director.DOOR_STAGES:
            v = director.load_json(director.MODELS / "proof" / mid / "door" / s / "director.json")
            assert (v["verdict"], v["film_sha"]) == ("pass", want[mid]), (mid, s)
    monkeypatch.setattr(director, "door_film_sha", director._table_film_sha)
    assert {m: (director.door_film_sha(m), director.model_rows(m)) for m in lib_film.TABLE} == with_


def test_installing_twice_or_under_another_name_wraps_once(world):
    import importlib.util

    one = director.door_film_sha
    spec = importlib.util.spec_from_file_location("lib_film_again", ROOT / "sz" / "ours" / "tools" / "lib_film.py")
    again = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(again)
    assert again.install() == lib_film.install() == ["chest"] and director.door_film_sha is one


def test_the_evidence_tool_takes_the_generic_film_for_a_registered_model_only(world, monkeypatch):
    """model_lib.door: the generic film's episode, stills spread evenly over the walk, the hash the director will ask for; no film, no evidence."""
    e, _, pf, _ = world
    calls = []
    monkeypatch.setattr(model_lib, "opening", lambda mid: {"ok": True})
    monkeypatch.setattr(model_lib, "walking", lambda mid: {"ok": True, "seconds": 9})
    monkeypatch.setattr(lib_film, "episode", lambda es: calls.append([x["id"] for x in es]))
    monkeypatch.setattr(model_lib, "motion_pairs", lambda mid, wk, stage, dst, slug: calls.append(slug))
    monkeypatch.setattr(model_lib, "WS", pf)
    monkeypatch.setattr(model_lib, "ROOT", director.ROOT)
    q = pf / "qc" / lib_film.SLUG / "chest" / "rough"
    q.mkdir(parents=True)
    (q / "stagecheck.json").write_text("{}", encoding="utf-8")
    monkeypatch.setattr(model_lib, "film_stage", lambda part, stage, stills, dst, secs, pre="", slug=None: calls.append((part, stills, secs, slug)) or (True, None, []))
    assert model_lib.door("chest", "rough") == 0
    assert calls == [["chest"], lib_film.SLUG, ("chest", "0.50,1.50,2.50,3.50,4.50,5.50,6.50,7.50,8.50", 9.0, lib_film.SLUG)]
    ev = director.load_json(pf / "door" / "rough" / "evidence.json")
    assert ev["film_sha"] == director.door_film_sha("chest") and ev["stagecheck"]
    del e["film"]
    with pytest.raises(SystemExit, match="no test film"):
        model_lib.door("chest", "rough")
    with pytest.raises(SystemExit, match="only class40"):
        model_lib.hands("chest", ["climb"])


def test_the_real_library_and_the_fixture():
    assert {"kitchen", "rail", "meadow", "street"} <= set(lib_film.sets(ROOT))
    assert lib_film.problems(json.loads((lib_film.FIXTURE / "entry.json").read_text(encoding="utf-8"))) == []
    for e in director.library():   # a film block in the index is a good one
        assert "film" not in e or not lib_film.problems(e), e["id"]


def test_the_film_judge_hears_the_maker_once_and_only_where_he_said_something():
    lib_film.install()
    lib_film.install()   # twice must not ask twice
    base = {"id": "toaster", "what": "a toaster", "type": "toaster", "opens": [], "sections": []}
    plain = lib_film.director.door_questions({**base, "facts": "Real sizes."}, "mid")
    said = lib_film.director.door_questions({**base, "facts": "Real sizes. Looks strange but is right: VI stands on its head."}, "mid")
    assert not [q for q in plain if "THE MAKER SAYS" in q]
    mine = [q for q in said if "THE MAKER SAYS" in q]
    assert len(mine) == 1 and "VI stands on its head." in mine[0]
    assert "report that" in mine[0]   # it is a claim, a real fault is still a fault


def test_a_model_of_today_still_matches_next_year():
    """An era that ends "today" is written 2030: on 1 January 2027 every entry that ended 2026 would have dropped out of the matcher. India is written "India"."""
    for e in director.library():
        t = e.get("tags") or {}
        assert t.get("region") != "IN", e["id"]
        assert not (t.get("era") and 2024 <= t["era"][1] < 2030), (e["id"], t["era"])
    table = director.facts()
    for name, kind, power in (("clay_pots", "clay pots", "none"), ("kattumaram", None, None), ("hostel_drone", None, None)):
        t = next(e for e in director.library() if e["id"] == name)["tags"]
        need = {"kind": kind or t["kind"], "power": power or t["power"], "year": 2027, "region": "India"}
        assert name in director.match(need, table)["hits"], (name, director.tag_diffs(need, table[name]))
    kits = [(director.ROOT / f"sz/ours/lib/{lang}/props/hand_kit.js").read_bytes().replace(b"\r\n", b"\n") for lang in ("en", "hi")]
    assert kits[0] == kits[1]   # each library has its own copy, and both land in one props folder of a film
