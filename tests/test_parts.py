"""Owner rule 2026-12-06: models are real (parts that move, interiors), plans can drive them (props `act`), and a model the
library lacks is logged first and may be MADE (props `make`) - Claude freely, free models inside tighter limits."""

import copy
import json
import re

import pytest

from pipeline import studio
from tests.test_kit import _timeline

planc = studio.planc
TANK = "blend/tank_panzer_grey"


@pytest.fixture
def plan():
    from pipeline.common import ROOT

    return json.loads((ROOT / "prompts" / "sample_plan.json").read_text(encoding="utf-8"))


@pytest.fixture
def vdir(tmp_path, sample):
    return _timeline(tmp_path, sample("en"))


@pytest.fixture
def logs(tmp_path, monkeypatch):
    monkeypatch.setenv("KIT_MISSING_LOG", str(tmp_path / "missing.jsonl"))
    monkeypatch.setenv("KIT_MADE_DIR", str(tmp_path / "made"))
    monkeypatch.setattr(planc, "_LOGGED", set())
    monkeypatch.setenv("KIT_DIRECTOR", "claude")  # studio sets it per director round: an earlier test may leave "freellm"
    return tmp_path


def _named(monkeypatch, model, word="basket"):
    """make beat 3's line name the model (the sample plan's beat 3 says 'basket')"""
    monkeypatch.setitem(planc.ASSETS, model, dict(planc.ASSETS.get(model, {"name": model}), words=[word]))


def test_library_parts_reach_the_plan_compiler():
    """catalog `parts` (blender/lib.py export) -> ASSETS.json -> plan.PARTS; the tank rolls, aims and opens a hatch"""
    groups = {p["group"] for p in planc.PARTS[TANK]}
    assert {"wheel", "track", "turret", "barrel", "hatch"} <= groups
    assert all(p["kind"] in ("spin", "track", "hinge", "turn", "slide") for ps in planc.PARTS.values() for p in ps)
    assert any(p["group"] == "door" for p in planc.PARTS["blend/house_red_wood"])


def test_a_prop_drives_and_aims_on_its_words(vdir, plan, monkeypatch):
    _named(monkeypatch, TANK)
    p = copy.deepcopy(plan)
    p["beats"][2]["props"] = [
        {
            "name": "tank",
            "model": TANK,
            "at": "back_left",
            "act": [
                {"do": "drive", "m": 3, "at": "start"},
                {"do": "aim", "deg": 40, "pitch": 10, "at": 0.5},
                {"do": "open", "part": "hatch", "at": 0.2},
                {"do": "fly", "at": "start"},
            ],
        }
    ]
    files, problems, warnings = planc.compile_plan(p, vdir)
    assert problems == [], problems
    s = files["set.tsx"]
    assert "pose: {" in s and '"drive": [[S(' in s and '"turret": [[S(' in s and '"barrel"' in s and '"hatch": [[S(' in s
    assert "f={f} /><Things" in s  # models get the set frame: the pose is a pure function of it
    assert any("fly" in w for w in warnings)  # an unknown act is a FIX, not a failed plan
    box = next(line for line in files["solids.ts"].splitlines() if "'prop tank'" in line)
    x0, x1, _, _, z0, z1 = (float(v) for v in box.strip(" [").split(",")[:6])
    assert max(x1 - x0, z1 - z0) > 2.0  # the solid covers the road it drives, not just where it starts


def test_a_part_built_open_stays_open_until_its_act(vdir, plan, monkeypatch):
    """0 = closed, 1 = open, no value = as built: a shutter built open (lo -180, hi 0) rests at 1, so its pose keys
    start open and a `close` act swings it shut (not a snap shut at frame 0)"""
    _named(monkeypatch, TANK)
    shutter = {"name": "shutter_l", "kind": "hinge", "group": "shutter", "range": [-180, 0]}
    monkeypatch.setitem(planc.PARTS, TANK, planc.PARTS[TANK] + [shutter])
    assert planc._rest(TANK, "shutter") == 1.0 and planc._rest(TANK, "shutter_l") == 1.0 and planc._rest(TANK, "hatch") == 0.0
    p = copy.deepcopy(plan)
    p["beats"][2]["props"] = [{"name": "tank", "model": TANK, "at": "back_left", "act": [{"do": "close", "part": "shutter", "at": 0.5}]}]
    files, problems, _ = planc.compile_plan(p, vdir)
    assert problems == [], problems
    keys = re.search(r'"shutter": \[(.*?)\]\]', files["set.tsx"]).group(1)
    vals = [float(v) for v in re.findall(r", ([-\d.]+)\]", keys + "]")]
    assert vals[0] == 1.0 and vals[-1] == 0.0, keys


def test_acts_a_model_cannot_do_are_dropped(plan):
    fixes = []
    out = planc._acts([{"do": "drive", "m": 2}, {"do": "open"}, {"do": "aim", "deg": 10}], "blend/house_red_wood", lambda w, m: fixes.append(m), "b1")
    assert out == [{"do": "open", "at": "start", "part": "door"}]
    assert len(fixes) == 2


def test_a_missing_model_is_logged_then_made_and_kept(vdir, plan, monkeypatch, logs):
    p = copy.deepcopy(plan)
    spec = {
        "id": "brass_kettle",
        "what": "a brass kettle with a lid",
        "words": "basket kettle",
        "shapes": [
            {"s": "cyl", "at": [0, 0.12, 0], "size": [0.24, 0.22, 0.24], "color": "#c9a24a", "metal": 0.9, "rough": 0.3},
            {"s": "cyl", "at": [0, 0.25, 0], "size": [0.16, 0.04, 0.16], "color": "#b08a3a", "metal": 0.9, "rough": 0.35, "part": "lid"},
            {"s": "torus", "at": [0, 0.3, 0], "size": [0.2, 0.03, 0.2], "color": "#2a2a2a", "rough": 0.6},
            {"s": "teapot", "at": [0, 0, 0], "size": [1, 1, 1]},
        ],
        "parts": {"lid": {"kind": "hinge", "pivot": [-0.08, 0.27, 0], "axis": [0, 0, 1], "lo": 0, "hi": 100}},
    }
    p["beats"][2]["props"] = [{"name": "kettle", "model": "copper_samovar_xl", "make": spec, "at": "back_left", "act": [{"do": "open", "part": "lid"}]}]
    files, problems, _warnings = planc.compile_plan(p, vdir)
    assert problems == [], problems
    s = files["set.tsx"]
    assert "name: 'made/brass_kettle'" in s and "spec: {" in s and '"lid": [[S(' in s
    log = [json.loads(x) for x in (logs / "missing.jsonl").read_text(encoding="utf-8").splitlines()]
    assert log[0]["asked"] == "a brass kettle with a lid" and log[0]["then"] == "made/brass_kettle" and log[0]["by"] == "claude"
    kept = json.loads((logs / "made" / "brass_kettle.json").read_text(encoding="utf-8"))
    assert len(kept["shapes"]) == 3 and kept["parts"]["lid"]["kind"] == "hinge"  # the unknown 'teapot' shape is dropped
    assert "made/brass_kettle" in planc.MODEL_INDEX  # reusable by name for the rest of the run (and later runs from KIT_MADE_DIR)
    planc.compile_plan(p, vdir)
    assert len((logs / "missing.jsonl").read_text(encoding="utf-8").splitlines()) == 1  # once per miss, not every repair round


def test_free_models_make_inside_tighter_rules(monkeypatch):
    many = {
        "id": "box_stack",
        "shapes": [{"s": "box", "at": [0, i * 0.1, 0], "size": [0.3, 0.1, 0.3], "color": ["#aa3333", "#3333aa"][i % 2]} for i in range(100)],
    }
    monkeypatch.setenv("KIT_DIRECTOR", "freellm")
    assert len(planc.made_spec(many)[0]["shapes"]) == planc.MADE_LIMITS["freellm"]["shapes"]
    monkeypatch.setenv("KIT_DIRECTOR", "claude")
    assert len(planc.made_spec(many)[0]["shapes"]) == 100
    flat = {"id": "grey", "shapes": [{"s": "box", "at": [0, 0.5, 0], "size": [1, 1, 1], "color": "#888888"}] * 3}
    assert planc.made_spec(flat)[0] is None  # one flat colour is never reel quality


def test_an_unknown_model_is_logged_even_when_a_near_name_is_used(vdir, plan, logs):
    p = copy.deepcopy(plan)
    p["beats"][2]["props"] = [{"name": "cart", "model": "thing/shoping_cart", "at": "back_left"}]
    planc.compile_plan(p, vdir)
    log = [json.loads(x) for x in (logs / "missing.jsonl").read_text(encoding="utf-8").splitlines()]
    assert log and log[0]["asked"] == "thing/shoping_cart"
