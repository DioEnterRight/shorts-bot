"""mk_zz_parts.py [tmpdir] : (re)build the zz_parts check video (code/src/videos/zz_parts, gitignored) from the sample
plan: a tank that drives, aims and opens a hatch, and a MADE kettle whose lid opens. Run from anywhere after
`python blender/register.py`; then tsc + gates on it prove plan acts and made models still compile."""
import copy
import json
import shutil
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(REPO))
from pipeline import studio
from pipeline.common import ROOT
from tests.test_kit import _timeline

planc = studio.planc
V = studio.CODE / "src" / "videos" / "zz_parts"
V.mkdir(exist_ok=True)
tmp = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp(prefix="zz_parts_"))
tmp.mkdir(exist_ok=True)
_timeline(tmp, json.loads((ROOT / "prompts" / "sample_script_en.json").read_text(encoding="utf-8")))
shutil.copy(tmp / "timeline.ts", V / "timeline.ts")
plan = json.loads((ROOT / "prompts" / "sample_plan.json").read_text(encoding="utf-8"))
plan["style"] = "reel"
planc.ASSETS["blend/tank_panzer_grey"] = dict(planc.ASSETS["blend/tank_panzer_grey"], words=["basket"])
p = copy.deepcopy(plan)
spec = {"id": "brass_kettle_zz", "what": "a brass kettle with a lid", "words": "basket kettle",
        "shapes": [{"s": "cyl", "at": [0, 0.12, 0], "size": [0.24, 0.22, 0.24], "color": "#c9a24a", "metal": 0.9, "rough": 0.3},
                   {"s": "cyl", "at": [0, 0.25, 0], "size": [0.16, 0.04, 0.16], "color": "#b08a3a", "metal": 0.9, "rough": 0.35, "part": "lid"},
                   {"s": "sphere", "at": [0, 0.29, 0], "size": [0.04, 0.04, 0.04], "color": "#2a2a2a", "rough": 0.6, "part": "lid"},
                   {"s": "torus", "at": [0, 0.33, 0], "size": [0.2, 0.03, 0.2], "color": "#2a2a2a", "rough": 0.6, "rot": [90, 0, 0]},
                   {"s": "cone", "at": [0.16, 0.16, 0], "size": [0.05, 0.16, 0.05], "color": "#c9a24a", "metal": 0.9, "rough": 0.3, "rot": [0, 0, -55]}],
        "parts": {"lid": {"kind": "hinge", "pivot": [-0.08, 0.27, 0], "axis": [0, 0, 1], "lo": 0, "hi": 100}}}
p["beats"][2]["props"] = [{"name": "tank", "model": "blend/tank_panzer_grey", "at": "back_left",
                           "act": [{"do": "drive", "m": 1.2, "at": "start"}, {"do": "aim", "deg": 40, "pitch": 10, "at": 0.4},
                                   {"do": "open", "part": "hatch", "at": 0.2}]},
                          {"name": "kettle", "make": spec, "at": "back_right", "act": [{"do": "open", "part": "lid", "at": 0.3}]}]
files, problems, warnings = planc.compile_plan(p, V)
print("problems", problems)
print([w for w in warnings if "prop" in w][:8])
planc.write(files, V)
print("ZZ_PARTS", V, "problems" if problems else "ok")
