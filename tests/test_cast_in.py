"""The Indian cast and the people of the English films on the Segment Zero rig: every costume file passes the machine rows of sz/ours/tools/cast_lint.mjs (offline, plain Node)."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")
CAST = {"kurta", "saree", "police", "chaiwala", "auto_driver", "dhoti", "sherwani", "collegian", "kurti", "uncle", "cricket_kid"}
ENGLISH = {"us_girl", "us_mother", "us_printer", "us_father", "us_grocer", "us_neighbor"}


@pytest.mark.skipif(NODE is None, reason="node is not installed")
def test_every_costume_passes_the_machine_rows(tmp_path):
    out = tmp_path / "lint.json"
    p = subprocess.run([NODE, str(ROOT / "sz/ours/tools/cast_lint.mjs"), "--json", str(out)], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=120, check=False)
    assert p.returncode == 0, p.stdout + p.stderr
    cast = json.loads(out.read_text(encoding="utf-8"))["cast"]
    assert CAST | ENGLISH <= set(cast)
    assert all(cast[c]["file"].startswith("en_") for c in ENGLISH)
    for cid, info in cast.items():
        assert info["ok"], (cid, [r for r in info["rows"] if not r["ok"]])
        assert (ROOT / "sz/ours/lib" / ("en" if cid in ENGLISH else "hi") / "cast" / info["file"]).exists()
