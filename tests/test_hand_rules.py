"""sz/ours/tools/hand_rules.mjs on real measurements (offline, plain Node), and cast_round's gate on the same files.

tests/fixtures/hand/*.json are the files sz/ours/tools/hand_measure.mjs wrote, never edited: kurta with tiffin at 1.1, 2.1, 3.1 and 3.7 s.
How each was run, and on which film, is in tests/fixtures/hand/README.md.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sz/ours/tools"))
import cast_round

NODE = shutil.which("node")
RULES = ROOT / "sz/ours/tools/hand_rules.mjs"
FIXTURES = ROOT / "tests/fixtures/hand"
PLANTS = ("gap", "sink", "open", "wrist", "place", "poke")   # each plant of hand_measure.mjs is named after the rule it must fail

pytestmark = pytest.mark.skipif(NODE is None, reason="node is not installed")


def rules(f: Path) -> tuple[int, str]:
    p = subprocess.run([NODE, str(RULES), str(f)], capture_output=True, text=True, encoding="utf-8", timeout=60, check=False)
    return p.returncode, p.stdout + p.stderr


def failed_rules(log: str) -> set[str]:
    """The rule names in the FAIL lines ("... on tiffin handle: gap: words | wrap: words")."""
    out = set()
    for line in log.splitlines():
        if line.startswith("FAIL "):
            out |= {part.split(":")[0].strip() for part in line.split(": ", 1)[1].split(" | ")}
    return out


def test_the_clean_run_passes():
    rc, log = rules(FIXTURES / "clean.json")
    assert rc == 0, log
    assert log.count("ok  ") == 4 and "HAND MEASURE: pass" in log


@pytest.mark.parametrize("plant", PLANTS)
def test_each_planted_fault_fails_its_own_rule(plant):
    assert json.loads((FIXTURES / f"{plant}.json").read_text(encoding="utf-8"))["plant"] == plant
    rc, log = rules(FIXTURES / f"{plant}.json")
    assert rc == 1 and plant in failed_rules(log), log


def test_the_bail_along_the_fingers_fails_the_axis_rule():
    rc, log = rules(FIXTURES / "axis.json")
    assert rc == 1 and "axis" in failed_rules(log), log


def test_an_empty_file_fails(tmp_path):
    for name, text in (("nothing.json", ""), ("no_grips.json", '{"grips": [], "missing": []}')):
        (tmp_path / name).write_text(text, encoding="utf-8")
        rc, log = rules(tmp_path / name)
        assert rc != 0 and "HAND MEASURE: pass" not in log, log


def test_the_gate_reads_the_same_verdict():
    assert cast_round.rules_say(FIXTURES / "clean.json")[0] == 0
    assert cast_round.rules_say(FIXTURES / "gap.json")[0] == 1
