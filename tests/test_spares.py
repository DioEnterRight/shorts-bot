"""Every thing of a big model is a library model of its own (sz/ours/MODEL_STANDARD.md section 0, point 6)."""
import json
import re
from pathlib import Path

import pytest

OURS = Path(__file__).resolve().parents[1] / "sz" / "ours"
TABLES = sorted((OURS / "models" / "spares").glob("*.json"))


@pytest.mark.parametrize("table", TABLES, ids=lambda p: p.stem)
def test_each_spare_has_a_module_an_entry_and_a_real_size(table):
    src = json.loads(table.read_text(encoding="utf-8"))
    index = {e["id"]: e for e in json.loads((OURS / "models" / "INDEX.json").read_text(encoding="utf-8"))["entries"]}
    lib = OURS / "lib" / src["lang"] / "props"
    assert (lib / f"{src['from']}.js").exists() and src["from"] in index
    assert len({q["id"] for q in src["parts"]}) == len(src["parts"]) > 0
    for q in src["parts"]:
        text = (lib / f"{q['module']}.js").read_text(encoding="utf-8")
        assert re.search(rf"part\(ctx, '{q['id']}', o\)", text) and "written by sz/ours/tools/spares.mjs" in text, q["id"]
        e = index[q["module"]]
        assert e["tags"]["part_of"] == src["from"] and e["opens"] == q["opens"] and e["size_m"] == q["size_m"], q["id"]
        assert q["triangles"] > 0 and all(0 < v < 30 for v in q["size_m"]), q["id"]


@pytest.mark.parametrize("table", TABLES, ids=lambda p: p.stem)
def test_no_spare_module_is_left_without_a_line_in_its_table(table):
    src = json.loads(table.read_text(encoding="utf-8"))
    names = {q["module"] for q in src["parts"]}
    lib = OURS / "lib" / src["lang"] / "props"
    left = [f.stem for f in lib.glob("*.js") if f"A thing of {src['from']}," in f.read_text(encoding="utf-8", errors="ignore") and f.stem not in names]
    assert not left
