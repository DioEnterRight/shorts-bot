"""The 15 reference-reel specs (reference/reels) and the compare tool: specs valid, generated files in step, every
style_spec reel number traceable to a reel and timecode, compare metrics behave. Offline: numpy + PIL only."""

import json
import re
import sys

import numpy as np
import pytest

from pipeline.common import ROOT

TOOLS = ROOT / ".claude/skills/animated-shorts-kit/code/src/engine/tools"
sys.path.insert(0, str(TOOLS))
import compare_ref
import measure
import reel_spec


@pytest.fixture(scope="module")
def specs():
    sp, bad = reel_spec.collect()
    assert not bad, bad[:10]
    return sp


def test_all_15_reels_have_a_valid_spec(specs):
    assert len(specs) == 15
    assert sorted(s["id"] for s in specs) == [f"v{k:02d}" for k in range(1, 16)]
    assert all(len(s["segments"]) >= 1 and s["source"]["sha256"] for s in specs)


def test_generated_files_match_the_sources(specs):
    """spec.json, INDEX.json and style_spec's reel block are exactly what `reel_spec.py build` makes"""
    for sp in specs:
        assert reel_spec.load(reel_spec.REELS / f"{sp['id']}_{sp['topic']}" / "spec.json") == json.loads(json.dumps(sp))
    assert reel_spec.load(reel_spec.REELS / "INDEX.json") == json.loads(json.dumps(reel_spec.index(specs)))
    block = reel_spec.summarise(specs)
    assert reel_spec.load(reel_spec.STYLE_SPEC)[reel_spec.BLOCK] == json.loads(json.dumps(block))
    assert reel_spec.section_md(json.loads(json.dumps(block))) in reel_spec.LOOK_MD.read_text(encoding="utf-8")


def _pointers(node):
    if isinstance(node, list):
        if len(node) >= 2 and isinstance(node[0], (int, float, str)) and isinstance(node[1], str) and re.fullmatch(r"v\d\d@[\d.]+(-[\d.]+)?", node[1]):
            yield node[0], node[1]
        for x in node:
            yield from _pointers(x)
    elif isinstance(node, dict):
        for x in node.values():
            yield from _pointers(x)


def test_every_reel_number_in_style_spec_names_its_reel_and_timecode(specs):
    block = reel_spec.load(reel_spec.STYLE_SPEC)[reel_spec.BLOCK]
    dur = {s["id"]: s["duration_s"] for s in specs}
    seg_at = {reel_spec.at(s["id"], g["key_t"]): g for s in specs for g in s["segments"]}
    n = 0
    for name, stats in block["look"].items():  # look numbers: the value IS that segment's measured number
        for q in ("min", "p10", "median", "p90", "max"):
            v, at = stats[q]
            assert seg_at[at]["look"][name] == pytest.approx(v, abs=1e-3), (name, q, at)
            n += 1
    for v, at in _pointers(block):
        rid, t = at.split("@")
        t0, _, t1 = t.partition("-")
        assert rid in dur and 0 <= float(t0) <= dur[rid] + 0.05 and (not t1 or float(t1) <= dur[rid] + 0.05), at
        n += 1
    assert n > 100


def test_specs_hold_craft_not_story():
    """no caption, narration or OCR text in any committed reel file (rule 11)"""
    for f in reel_spec.REELS.rglob("*.json"):
        txt = f.read_text(encoding="utf-8")
        assert not re.search(r'"(text|caption_text|narration|transcript|ocr)"\s*:', txt), f


def test_frame_metrics_see_blur_warmth_and_edges():
    rng = np.random.default_rng(1)
    sharp = rng.integers(0, 255, (400, 300, 3)).astype(np.uint8)
    k = np.ones(9) / 9
    soft = np.apply_along_axis(lambda r: np.convolve(r, k, "same"), 0, sharp.astype(float))
    soft = np.apply_along_axis(lambda r: np.convolve(r, k, "same"), 1, soft).astype(np.uint8)
    ms, mb = measure.frame_metrics(sharp), measure.frame_metrics(soft)
    assert mb["sharpness"] < ms["sharpness"] / 5 and mb["edge_density"] < ms["edge_density"]
    warm = np.full((200, 200, 3), (200, 140, 80), np.uint8)
    cool = np.full((200, 200, 3), (90, 140, 210), np.uint8)
    assert measure.frame_metrics(warm)["cct_k"] < 4000 and measure.frame_metrics(cool)["cct_k"] > 9000
    assert measure.picture(np.zeros((1000, 10, 3), np.uint8)).shape[0] == 560 + 230  # brand strip + caption band cut


def test_compare_score_and_histogram_distance():
    block = {"look": {"luma_mean": {"p10": [100, "v01@1"], "p90": [140, "v02@2"]}, "sat_mean": {"p10": [0.3, "v01@1"], "p90": [0.5, "v02@2"]}}}
    s_in, det = compare_ref.score({"luma_mean": 120, "sat_mean": 0.4}, block)
    s_half, _ = compare_ref.score({"luma_mean": 160, "sat_mean": 0.4}, block)  # half a band width outside on one metric
    assert s_in == 100 and s_half == 75 and det["luma_mean"]["reel_p10"] == [100, "v01@1"]
    m_same, _ = compare_ref.match({"luma_mean": 120, "sat_mean": 0.4}, {"luma_mean": 120, "sat_mean": 0.4}, block)
    m_off, pts = compare_ref.match({"luma_mean": 120, "sat_mean": 0.4}, {"luma_mean": 130, "sat_mean": 0.5}, block)  # a quarter / half band off
    assert m_same == 100 and pts == {"luma_mean": 0.75, "sat_mean": 0.5} and m_off == 62.5
    assert compare_ref.hist_l1([0.5, 0.5], [0.5, 0.5]) == 0 and compare_ref.hist_l1([1, 0], [0, 1]) == 1
    wide = np.zeros((300, 400, 3), np.uint8)
    ref = np.zeros((960, 540, 3), np.uint8)
    assert compare_ref.to_aspect(wide, ref).shape[:2] == (960, 540)
