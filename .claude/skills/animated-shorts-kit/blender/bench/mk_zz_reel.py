"""mk_zz_reel.py [tmpdir] : (re)build the zz_reel check video (code/src/videos/zz_reel, gitignored), a 7 s
`"style": "reel"` plan for the Blender-final proof (14_REEL_LOOK, 08 renderer): beat 1 on a reel road in day light
(HDRI) - a tank drives in, aims and opens its hatch, a car (clearcoat paint), a MADE crate whose lid opens; beat 2 in
the reel town square - a house whose front door opens. Every motion is mid-way in beat 1 frames ~45-80 and beat 2
frames ~150-190, so a still there shows parts in motion. Run from anywhere after `python blender/register.py`."""

import json
import shutil
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(REPO))
from pipeline import studio
from tests.test_kit import _timeline

planc = studio.planc
V = studio.CODE / "src" / "videos" / "zz_reel"
V.mkdir(exist_ok=True)
tmp = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp(prefix="zz_reel_"))
tmp.mkdir(exist_ok=True)
script = {
    "scenes": [
        {"line": "At dawn a grey tank rolled past a supply crate on the road."},
        {"line": "Across town one red front door slowly swung wide open."},
    ]
}
_timeline(tmp, script)
shutil.copy(tmp / "timeline.ts", V / "timeline.ts")
crate = {
    "id": "iron_crate_zz",
    "what": "a wooden supply crate with iron bands and a hinged lid",
    "words": "crate box",
    "shapes": [
        {"s": "box", "at": [0, 0.35, 0], "size": [1.1, 0.7, 0.7], "color": "#8a5a32", "rough": 0.8},
        {"s": "box", "at": [0, 0.35, 0.36], "size": [1.12, 0.08, 0.02], "color": "#5b5f63", "metal": 0.9, "rough": 0.3},
        {"s": "box", "at": [0, 0.35, -0.36], "size": [1.12, 0.08, 0.02], "color": "#5b5f63", "metal": 0.9, "rough": 0.3},
        {"s": "box", "at": [0, 0.74, 0], "size": [1.12, 0.08, 0.72], "color": "#7a4e2b", "rough": 0.75, "part": "lid"},
        {"s": "box", "at": [0, 0.79, 0], "size": [1.14, 0.03, 0.1], "color": "#5b5f63", "metal": 0.9, "rough": 0.3, "part": "lid"},
    ],
    "parts": {"lid": {"kind": "hinge", "pivot": [0, 0.78, -0.36], "axis": [1, 0, 0], "lo": 0, "hi": 100}},
}
plan = {
    "style": "reel",
    "cast": {"hero": "soldier"},
    "beats": [
        {
            "spot": "reel_border_road",
            "light": "day",
            "people": [{"role": "hero", "at": "front_left", "acts": [["start", "present", "proud"]]}],
            "camera": [{"at": "start", "on": ["hero", "prop:tank"], "size": "WS", "angle": 15, "height": 10}],
            "why": "setting",
            "props": [
                {
                    "name": "tank",
                    "model": "blend/tank_panzer_grey",
                    "at": "center",
                    "act": [
                        {"do": "drive", "m": 3, "at": "start"},
                        {"do": "aim", "deg": 40, "pitch": 10, "at": 0.8},
                        {"do": "open", "part": "hatch", "at": 1.2},
                    ],
                },
                {"name": "crate", "make": crate, "at": "front_right", "act": [{"do": "open", "part": "lid", "at": 0.9}]},
            ],
        },
        {
            "spot": "reel_dutch_square",
            "light": "day",
            "people": [{"role": "hero", "at": "front_left", "acts": [["start", "present", "proud"]]}],
            "camera": [{"at": "start", "on": ["prop:house"], "size": "FS", "angle": -10, "height": 8}],
            "why": "payoff",
            "props": [
                {"name": "house", "model": "blend/house_red_wood", "at": "center", "act": [{"do": "open", "part": "door", "at": 0.6}]},
            ],
        },
    ],
}
(V / "plan.json").write_text(json.dumps(plan, indent=1), encoding="utf-8")
files, problems, warnings = planc.compile_plan(plan, V)
print("problems", problems)
print("warnings", [w for w in warnings if "prop" in w or "act" in w or "made" in w][:10])
planc.write(files, V)
print("ZZ_REEL", V, "problems" if problems else "ok")
