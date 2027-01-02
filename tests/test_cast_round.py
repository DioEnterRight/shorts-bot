"""The strict gate of sz/ours/tools/cast_round.py, run through the real cast_lib and director with stand-in judges (no model, no Node, no render)."""
import json
import re
import sys
from pathlib import Path

import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sz/ours/tools"))
import cast_lib
import cast_round

from pipeline import brain, freellm

KEYS = "// keys = [{ t: 0, rest: a, yaw: 0 }, { t: 1.1, hand: [a, side] }, { t: 4.0, rest: b, yaw: 0 }];\n"
TIMES = [1.1, 2.1, 3.1, 3.7]


def write_measure(pf, who, prop, **more):
    data = {"who": who, "prop": prop, "sha": cast_round.hand_sha(who, prop), "plant": None, "grips": [{"t": t} for t in TIMES], "missing": [], **more}
    (pf / "hand_measure.json").write_text(json.dumps(data), encoding="utf-8")


def _no_model(*a, **k):
    raise AssertionError("a test reached a real model")


@pytest.fixture
def bench(tmp_path, monkeypatch):
    ws, proof, cast = tmp_path / "ws", tmp_path / "proof", tmp_path / "cast"
    fixture = (tmp_path / "film.js",)
    ours = tmp_path / "ours"
    for d in (ws / "qc", cast, ours / "lib" / "hi" / "props", ours / "lib" / "en" / "props", proof / "kurta", proof / "props" / "tiffin"):
        d.mkdir(parents=True)
    for f in (cast / "kurta.js", cast / "in_kit.js", cast / "in_props.js", ours / "lib" / "en" / "props" / "br_handlamp.js"):
        f.write_text("// a man in a kurta\n", encoding="utf-8")
    fixture[0].write_text(KEYS, encoding="utf-8")
    Image.new("RGB", (8, 8)).save(tmp_path / "pack.jpg")
    for pf in (proof / "kurta", proof / "props" / "tiffin"):
        for name in ("rough_views", "rough_side_by_side", "rough_walk", "rough_faces", "mid_strip", "final_side_by_side", "final_scene", "final_phone", "g00_t0.90"):
            Image.new("RGB", (8, 8)).save(pf / f"{name}.jpg")
        grips = [{"file": str(pf / "g00_t0.90.jpg"), "t": 0.9, "prop": "lamp", "moment": "take", "hands": "kurta R"}]
        prop = "br_handlamp" if pf.name == "kurta" else "tiffin"
        (pf / "grips.json").write_text(json.dumps({"who": "kurta", "prop": prop, "stagecheck_pass": True, "grips": grips}), encoding="utf-8")
    state = {"rows": [], "hand_fails": False}

    def lint(ids):
        out = {"cast": {"kurta": {"file": "kurta.js", "from": "pack", "ok": not state["rows"], "rows": state["rows"]}}}
        (ws / "qc" / "cast_lint.json").write_text(json.dumps(out), encoding="utf-8")
        return out

    for name, value in (("WS", ws), ("PROOF", proof), ("CAST", cast), ("OURS", ours), ("FIXTURE", fixture), ("lint", lint), ("pack_reference", lambda: tmp_path / "pack.jpg")):
        monkeypatch.setattr(cast_lib, name, value)
    monkeypatch.setattr(cast_round, "OWN_PROP_FACTS", {})   # the bench has no props of their own; the real table: the last test of this file
    monkeypatch.setattr(cast_round, "rules_say", lambda f: (1, "FAIL 1.10 s gap") if state["hand_fails"] else (0, ""))   # hand_rules itself: tests/test_hand_rules.py
    lint([])
    write_measure(proof / "kurta", "kurta", "br_handlamp")
    write_measure(proof / "props" / "tiffin", "kurta", "tiffin")
    monkeypatch.setattr(brain, "call_claude", _no_model)
    monkeypatch.setattr(freellm, "chat", _no_model)
    state.update(proof=proof, cast=cast, ours=ours, ws=ws)
    return state


def judge_says(verdict="pass", hands=None, findings=(), fixes=(), calls=None):
    def claude(prompt, files):
        if calls is not None:
            calls.append(1)
        sight = re.search(r"sight_(\d{4})", files[0]).group(1)
        full = {"about": "model", "file": Path(files[1]).name, "where": "the coat", "viewer": "it looks unfinished"}      # what the director asks of every finding
        said = [{**full, **f} for f in findings] or ([{**full, "severity": "note", "what": "taste"}] if verdict == "fix" and not fixes else [])
        return json.dumps({"sight": sight, "verdict": verdict, "hands": {"g00": "ok"} if hands is None else hands, "findings": said, "fixes": [{**full, **f} for f in fixes]})

    return claude


def run(stage, **said):
    return cast_round.judge("kurta", stage, claude=judge_says(**said))


def test_clean_pass_all_stages(bench):
    for stage in cast_lib.STAGES:
        res = run(stage, findings=[{"severity": "note", "what": "nice scarf"}])
        assert (res["verdict"], res["director"], res["reasons"]) == ("pass", "pass", [])
    assert cast_round.fix_rounds(bench["proof"] / "kurta") == 0
    assert "rough pass  mid pass  final pass" in cast_round.status()[0]
    assert len(cast_round.status()) == 1 + len(cast_lib.PROP_FACTS)


@pytest.mark.parametrize(("stage", "said", "reason"), [
    ("rough", {"verdict": "fix"}, "raw verdict: fix"),
    ("rough", {"findings": [{"severity": "blocking", "what": "seam"}]}, "finding: seam"),
    ("rough", {"findings": [{"what": "no severity"}]}, "finding: no severity"),
    ("rough", {"fixes": [{"what": "hem floats"}]}, "director: fix"),
    ("mid", {"hands": {"g00": "gap"}}, "grip g00: gap"),
    ("mid", {"hands": {}}, "grip g00: missing"),
])
def test_each_blocking_reason_alone(bench, stage, said, reason):
    if stage == "mid":
        assert run("rough")["verdict"] == "pass"
    res = run(stage, **said)
    assert res["verdict"] == "fix"
    assert any(r.startswith(reason) for r in res["reasons"]), res["reasons"]
    assert all(r.startswith(reason.split()[0].rstrip(":")) for r in res["reasons"]), res["reasons"]   # nothing else blocked


def test_failed_machine_row_blocks(bench):
    bench["rows"].append({"rule": "limbs", "ok": False, "detail": "arm stretches"})
    res = run("rough")
    assert res["verdict"] == "fix"
    assert res["reasons"] == ["machine: cast:limbs arm stretches"]


def test_failed_stagecheck_blocks(bench):
    assert run("rough")["verdict"] == "pass"
    f = bench["proof"] / "kurta" / "grips.json"
    f.write_text(json.dumps(json.loads(f.read_text(encoding="utf-8")) | {"stagecheck_pass": False}), encoding="utf-8")
    res = run("mid")
    assert res["verdict"] == "fix"
    assert [r.split()[:2] for r in res["reasons"]] == [["machine:", "stagecheck:hands"]]


def test_old_pass_then_newer_fail_blocks_the_next_stage(bench):
    assert run("rough")["verdict"] == "pass"
    Image.new("RGB", (9, 9)).save(bench["proof"] / "kurta" / "rough_walk.jpg")   # a new image set on the same costume
    assert run("rough", verdict="fix")["verdict"] == "fix"
    with pytest.raises(SystemExit, match="newest rough verdict is 'fix'"):
        run("mid")


def test_stale_files_block_the_next_stage(bench):
    assert run("rough")["verdict"] == "pass"
    (bench["cast"] / "kurta.js").write_text("// changed\n", encoding="utf-8")
    with pytest.raises(SystemExit, match="newest rough verdict is 'stale'"):
        run("mid")


def test_outage_is_not_a_round(bench):
    def down(prompt, files):
        raise RuntimeError("usage limit")

    with pytest.raises(SystemExit, match="no judge answered"):
        cast_round.judge("kurta", "rough", claude=down)
    assert cast_round.rounds(bench["proof"] / "kurta") == []


def test_round_six_is_refused_before_the_judge(bench):
    calls = []
    for n in range(cast_lib.MAX_ROUNDS):
        Image.new("RGB", (9 + n, 9)).save(bench["proof"] / "kurta" / "rough_walk.jpg")
        run("rough", verdict="fix")
    with pytest.raises(SystemExit, match="round 6 refused"):
        run("rough", calls=calls)
    assert calls == []


def test_prop_judge(bench):
    res = cast_round.judge("tiffin", "mid", is_prop=True, claude=judge_says())
    assert (res["verdict"], res["reasons"]) == ("pass", [])
    assert cast_round.fix_rounds(bench["proof"] / "props" / "tiffin") == 0
    assert any(line.startswith("prop tiffin") and " pass " in line for line in cast_round.status())


def edit(f, **more):
    f.write_text(json.dumps(json.loads(f.read_text(encoding="utf-8")) | more), encoding="utf-8")


@pytest.mark.parametrize(("break_it", "why"), [
    (lambda b, f: f.unlink(), "is missing"),
    (lambda b, f: edit(f, plant="gap"), "planted-fault run"),
    (lambda b, f: edit(f, prop="kettle"), "measured kurta with kettle"),
    (lambda b, f: edit(f, who="hero"), "measured hero with br_handlamp"),
    (lambda b, f: edit(f, sha="0000"), "is stale"),
    (lambda b, f: (b["ours"] / "lib" / "en" / "props" / "br_handlamp.js").write_text("// moved bail\n", encoding="utf-8"), "is stale"),
    (lambda b, f: edit(f, grips=[{"t": 1.1}]), "does not cover"),
    (lambda b, f: b.update(hand_fails=True), "hand measure fails"),
])
def test_mid_needs_a_passing_hand_measure(bench, break_it, why):
    assert run("rough")["verdict"] == "pass"
    break_it(bench, bench["proof"] / "kurta" / "hand_measure.json")
    calls = []
    with pytest.raises(SystemExit, match=why):
        run("mid", calls=calls)
    assert calls == []


def test_prop_judge_needs_a_passing_hand_measure(bench):
    (bench["proof"] / "props" / "tiffin" / "hand_measure.json").unlink()
    calls = []
    with pytest.raises(SystemExit, match="measure-prop tiffin"):
        cast_round.judge("tiffin", "mid", is_prop=True, claude=judge_says(calls=calls))
    assert calls == []


def test_prop_with_its_own_file(bench, monkeypatch):
    props, pf = bench["ours"] / "lib" / "hi" / "props", bench["proof"] / "props" / "in_bat"
    with pytest.raises(SystemExit, match="no facts"):
        cast_round.judge("in_bat", "mid", is_prop=True, claude=judge_says())
    monkeypatch.setitem(cast_round.OWN_PROP_FACTS, "in_bat", "A wooden bat.")
    with pytest.raises(SystemExit, match="no such hand prop"):
        cast_round.judge("in_bat", "mid", is_prop=True, claude=judge_says())
    (props / "shape.js").write_text("export const n = 1;\n", encoding="utf-8")
    (props / "in_bat.js").write_text("import { n } from './shape.js';\n", encoding="utf-8")
    pf.mkdir()
    for name in ("rough_views", "mid_strip", "g00_t0.90"):
        Image.new("RGB", (8, 8)).save(pf / f"{name}.jpg")
    grips = [{"file": str(pf / "g00_t0.90.jpg"), "t": 0.9, "prop": "bat", "moment": "take", "hands": "kurta R"}]
    (pf / "grips.json").write_text(json.dumps({"who": "kurta", "prop": "in_bat", "stagecheck_pass": True, "grips": grips}), encoding="utf-8")
    write_measure(pf, "kurta", "in_bat")
    res = cast_round.judge("in_bat", "mid", is_prop=True, claude=judge_says())
    assert (res["verdict"], res["sha"]) == ("pass", cast_round.prop_sha("in_bat"))
    assert any(line.startswith("prop in_bat") and " pass " in line for line in cast_round.status())
    (bench["cast"] / "in_props.js").write_text("// another prop changed\n", encoding="utf-8")
    assert cast_round.prop_sha("in_bat") == res["sha"]
    (props / "shape.js").write_text("export const n = 2;\n", encoding="utf-8")   # what a wrapper imports is part of the prop
    assert any(line.startswith("prop in_bat") and " stale " in line for line in cast_round.status())


def test_a_hat_film_stales_its_hat_and_nothing_else(bench, monkeypatch):
    props, film = bench["ours"] / "lib" / "hi" / "props", bench["ours"] / "tests" / "hat_fixture"
    for d in (film, film / "topi"):
        d.mkdir(parents=True)
        (d / "film.js").write_text(KEYS, encoding="utf-8")
        (d / "timeline.json").write_text("{}\n", encoding="utf-8")
    lamp = cast_lib.FIXTURE[0]
    monkeypatch.setattr(cast_lib, "FIXTURE", (lamp, lamp.with_name("timeline.json")))
    lamp.with_name("timeline.json").write_text("{}\n", encoding="utf-8")
    for name in ("in_hats", "topi_cap", "farmer_hat", "himachali_cap"):
        (props / f"{name}.js").write_text("// a hat\n" if name == "in_hats" else "import { h } from './in_hats.js';\n", encoding="utf-8")
    hats, others = ("topi_cap", "farmer_hat"), ("himachali_cap", "br_handlamp", "tiffin")

    def stamps():
        return {p: (cast_round.prop_sha(p), cast_round.hand_sha("kurta", p)) for p in (*hats, *others)}, cast_lib.files_sha("kurta", "mid")

    before, man = stamps()
    (film / "film.js").write_text(KEYS + "// the stand moved\n", encoding="utf-8")
    after, man_after = stamps()
    assert after["farmer_hat"][0] != before["farmer_hat"][0] and after["farmer_hat"][1] != before["farmer_hat"][1]
    assert all(after[p] == before[p] for p in ("topi_cap", *others)) and man_after == man
    (film / "topi" / "film.js").write_text(KEYS + "// the take moved\n", encoding="utf-8")
    capped, _ = stamps()
    assert capped["topi_cap"][0] != after["topi_cap"][0] and capped["topi_cap"][1] != after["topi_cap"][1]
    assert all(capped[p] == after[p] for p in ("farmer_hat", *others))
    after = capped
    lamp.write_text(KEYS + "// the crate moved\n", encoding="utf-8")   # and the cast fixture is none of the hats' business
    last, _ = stamps()
    assert all(last[p] == after[p] for p in hats) and all(last[p] != after[p] for p in others)


def test_the_hat_film_goes_into_the_grip_episode(bench, monkeypatch):
    film = bench["ours"] / "tests" / "hat_fixture" / "topi"
    film.mkdir(parents=True)
    (film / "film.js").write_text("// hats\n", encoding="utf-8")
    cast_lib.FIXTURE[0].write_text("// lamp\n", encoding="utf-8")

    def bench_copies_the_cast_fixture(slug):
        episode = cast_lib.WS / "episodes" / slug
        episode.mkdir(parents=True, exist_ok=True)
        (episode / "film.js").write_bytes(cast_lib.FIXTURE[0].read_bytes())

    monkeypatch.setattr(cast_lib, "bench", bench_copies_the_cast_fixture)
    for prop, want in (("topi_cap", "// hats\n"), ("br_handlamp", "// lamp\n")):
        with cast_round.filmed(prop):
            cast_lib.bench(cast_lib.GRIP)
            assert (cast_lib.WS / "episodes" / cast_lib.GRIP / "film.js").read_text(encoding="utf-8") == want
        assert cast_lib.bench is bench_copies_the_cast_fixture


def test_the_hat_film_gives_the_same_measure_times():
    assert cast_round.hand_times("topi_cap") == cast_round.hand_times("farmer_hat") == TIMES


def test_measure_writes_the_stamp_and_never_keeps_an_old_result(bench, monkeypatch):
    pf, seen = bench["proof"] / "kurta", []
    monkeypatch.setattr(cast_lib, "bench", lambda slug: seen.append(slug))

    def node(*cmd, **k):
        seen.append(cmd)
        if "crash" not in seen:
            Path(cmd[cmd.index("--json") + 1]).write_text(json.dumps({"plant": None, "grips": [{"t": t} for t in TIMES], "missing": []}), encoding="utf-8")
        return 0, "HAND MEASURE: pass"

    monkeypatch.setattr(cast_lib, "run", node)
    assert cast_round.main(["measure", "kurta"]) == 0
    data = json.loads((pf / "hand_measure.json").read_text(encoding="utf-8"))
    assert (data["who"], data["prop"], data["sha"], data["times"]) == ("kurta", "br_handlamp", cast_round.hand_sha("kurta", "br_handlamp"), TIMES)
    assert seen[0] == cast_lib.GRIP and seen[1][seen[1].index("--t") + 1] == "1.1,2.1,3.1,3.7"
    seen.append("crash")
    with pytest.raises(SystemExit, match="wrote no result"):
        cast_round.main(["measure", "kurta"])
    assert not (pf / "hand_measure.json").exists()


def test_hand_times_fail_loudly_when_the_fixture_changes(bench):
    cast_lib.FIXTURE[0].write_text("// keys = [{ t: 0, rest: a }];\n", encoding="utf-8")
    with pytest.raises(SystemExit, match="must follow it"):
        cast_round.hand_times()


def test_the_real_fixture_gives_the_measure_times():
    assert cast_round.hand_times() == TIMES


def test_every_prop_with_its_own_file_has_facts_views_and_a_module():
    assert set(cast_round.OWN_PROP_FACTS) == set(cast_round.OWN_PROP_VIEWS)
    for name in cast_round.OWN_PROP_FACTS:
        files = cast_round.sources(cast_round.prop_module(name))
        shared = "in_hats.js" if name in ("topi_cap", "himachali_cap", "farmer_hat") else None if name == "key_ring" else "bazaar_bits.js"   # what it is built from must stale it too
        assert files[0].name == f"{name}.js" and (shared is None or shared in [f.name for f in files])


def test_an_answer_saved_before_the_closed_fields_keeps_its_rule():
    assert not cast_round.blocks({"severity": "note", "what": "nice scarf"}) and cast_round.blocks({"what": "seam"}) and cast_round.blocks("a bare line")
    assert cast_round.blocks({"about": "hand", "severity": "note", "what": "the thumb floats"}) and not cast_round.blocks({"about": "light", "severity": "note", "what": "warmer"})
