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


def _no_model(*a, **k):
    raise AssertionError("a test reached a real model")


@pytest.fixture
def bench(tmp_path, monkeypatch):
    ws, proof, cast = tmp_path / "ws", tmp_path / "proof", tmp_path / "cast"
    fixture = (tmp_path / "film.js",)
    for d in (ws / "qc", cast, proof / "kurta", proof / "props" / "tiffin"):
        d.mkdir(parents=True)
    for f in (cast / "kurta.js", cast / "in_kit.js", cast / "in_props.js", *fixture):
        f.write_text("// a man in a kurta\n", encoding="utf-8")
    Image.new("RGB", (8, 8)).save(tmp_path / "pack.jpg")
    for pf in (proof / "kurta", proof / "props" / "tiffin"):
        for name in ("rough_views", "rough_side_by_side", "rough_walk", "rough_faces", "mid_strip", "final_side_by_side", "final_scene", "final_phone", "g00_t0.90"):
            Image.new("RGB", (8, 8)).save(pf / f"{name}.jpg")
        grips = [{"file": str(pf / "g00_t0.90.jpg"), "t": 0.9, "prop": "lamp", "moment": "take", "hands": "kurta R"}]
        (pf / "grips.json").write_text(json.dumps({"stagecheck_pass": True, "grips": grips}), encoding="utf-8")
    state = {"rows": []}

    def lint(ids):
        out = {"cast": {"kurta": {"file": "kurta.js", "from": "pack", "ok": not state["rows"], "rows": state["rows"]}}}
        (ws / "qc" / "cast_lint.json").write_text(json.dumps(out), encoding="utf-8")
        return out

    for name, value in (("WS", ws), ("PROOF", proof), ("CAST", cast), ("FIXTURE", fixture), ("lint", lint), ("pack_reference", lambda: tmp_path / "pack.jpg")):
        monkeypatch.setattr(cast_lib, name, value)
    monkeypatch.setattr(brain, "call_claude", _no_model)
    monkeypatch.setattr(freellm, "chat", _no_model)
    state.update(proof=proof, cast=cast)
    return state


def judge_says(verdict="pass", hands=None, findings=(), fixes=(), calls=None):
    def claude(prompt, files):
        if calls is not None:
            calls.append(1)
        sight = re.search(r"sight_(\d{4})", files[0]).group(1)
        return json.dumps({"sight": sight, "verdict": verdict, "hands": {"g00": "ok"} if hands is None else hands, "findings": list(findings), "fixes": list(fixes)})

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
