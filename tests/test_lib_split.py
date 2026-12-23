"""The library split (sz/ours/tools/lib_split.py) on a made-up tree, and the en/hi parity of the real library."""
import functools
import importlib.util
import json
import subprocess
import warnings
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("lib_split", ROOT / "sz" / "ours" / "tools" / "lib_split.py")
split = importlib.util.module_from_spec(spec)
spec.loader.exec_module(split)

PARITY_HARD = False  # 1g4 closes the gap between en and hi, then sets this True

CAT = f"{split.KIT}/blender/catalog"
TREE = {
    "sz/ours/models/INDEX.json": json.dumps({"entries": [
        {"id": "lamp", "module": "sz/ours/props/lamp.js", "held": True, "glb": "sz/ours/models/glb/lamp.glb", "tags": {"kind": "hand lamp", "region": "UK"}},
        {"id": "tonga", "module": "sz/ours/props/tonga.js", "tags": {"kind": "cart", "region": "India"}},
        {"id": "town", "module": f"{split.PACK}/sets/town.js", "tags": {"kind": "town", "region": "Europe"}}]}),
    "sz/ours/props/lamp.js": "// sz/ours/props/lamp.js\nimport { g } from './lamp_glass.js';\n",
    "sz/ours/models/glb/lamp.glb": "glb",
    f"{split.KIT}/brains/free-en/SKILL.md": "module = a library id if models/INDEX.json has it\n",
    f"{split.KIT}/brains/free-hi/SKILL.md": "module = a library id if models/INDEX.json has it\n",
    "sz/ours/props/lamp_glass.js": "export const g = 1;\n",
    "sz/ours/props/tonga.js": "export const t = 1;\n",
    "sz/ours/cast/in_uncle.js": "export const u = 1;\n",
    "sz/ours/tools/cast_lib.py": 'CAST, PROOF = OURS / "cast", OURS / "cast" / "proof"\nmodule = OURS / "props" / "x.js"\n',
    "sz/ours/tools/cast_lint.mjs": "readdirSync(path.join(OURS, 'cast'))\n",
    "sz/ours/tools/add-ours.mjs": "for (const dir of ['lib', 'props', 'cast']) { const src = path.join(OURS, dir); x }\n",
    "tests/test_cast_in.py": 'assert (ROOT / "sz/ours/cast" / name).exists()\n',
    f"{split.PACK}/sets/town.js": "// pack\nimport { tree } from './town_foliage.js';\n",
    f"{split.PACK}/sets/town_foliage.js": "export const tree = 1;\n",
    f"{CAT}/road.json": json.dumps([{"name": "blend/car", "family": "road", "file": "blend/car.glb"},
                                    {"name": "blend/cart", "family": "road", "file": "blend/cart.glb"},
                                    {"name": "blend/tank", "family": "road", "file": "blend/tank.glb"},
                                    {"name": "blend/in_scooter", "family": "india", "file": "blend/in_scooter.glb"},
                                    {"name": "blend/cash__rupee", "family": "things", "file": "blend/cash__rupee.glb"}]),
    "sz/ours/lib/rebuild_decisions.json": json.dumps({"blend/tank": "the SZ pack has it"}),
    f"{split.KIT}/code/src/videos/v.ts": "const m = 'blend/car', n = 'blend/tank';\n",
}


def git(root, *args):
    subprocess.run(["git", "-C", str(root), "-c", "user.name=t", "-c", "user.email=t@t", *args], check=True, capture_output=True)


def make(root, extra=None):
    for rel, text in {**TREE, **(extra or {})}.items():
        split.write(root / rel, text)
    git(root, "init", "-q")
    git(root, "config", "core.autocrlf", "false")
    git(root, "add", "-A")
    git(root, "commit", "-qm", "tree")
    return root


def test_plan_sorts_and_traces(tmp_path):
    plan = split.build_plan(make(tmp_path))
    lang = {i["id"]: i["lang"] for i in plan["items"]}
    assert lang["ours:lamp"] == "en" and lang["ours:tonga"] == "hi" and lang["ours:in_uncle"] == "hi"
    assert lang["ours-helper:lamp_glass"] == "en"  # goes with its importer
    act = {i["name"]: (i.get("action"), i["uses"]) for i in plan["items"]}
    assert act["blend/car"] == ("rebuild", 1) and act["blend/cart"] == ("drop", 0)
    assert not plan["blocked"] and any(r["how"] == "rewrite" for r in plan["references"])
    assert act["blend/tank"] == ("drop", 1)  # the pack has it (rebuild_decisions.json)
    status = {i["name"]: i["status"] for i in plan["items"]}
    assert status["lamp"] == "ready" and status["tonga"] == "to rebuild" and status["blend/cart"] == "dropped" and status["blend/in_scooter"] == "checklist"
    assert lang["kit-blender:blend/cash__rupee"] == "hi" and lang["pack-part:town_foliage"] == "en"
    rows = plan["parity"]  # dropped things, checklists, helpers and parts of a pack set do not count; an unsaved Hindi model is not there yet
    assert rows["models"] == {"en": 1, "en_ready": 0, "hi": 0, "gap": 1} and rows["props"]["en"] == 1 and rows["places"]["en"] == 1
    assert not (tmp_path / "sz/ours/lib/SPLIT_PLAN.json").exists()  # planning writes nothing by itself


def test_apply_moves_and_rewrites(tmp_path):
    root = make(tmp_path)
    before = split.current_parity(root)
    assert split.main(["apply", "--root", str(root)]) == 0
    assert split.current_parity(root) == before  # the split loses nothing
    assert (root / "sz/ours/lib/en/props/lamp.js").is_file() and (root / "sz/ours/lib/en/props/lamp_glass.js").is_file()
    assert (root / "sz/ours/lib/hi/props/tonga.js").is_file() and (root / "sz/ours/lib/hi/cast/in_uncle.js").is_file()
    assert (root / "sz/ours/lib/en/props/lamp.js").read_bytes() == TREE["sz/ours/props/lamp.js"].encode()  # moved files keep their bytes
    assert 'OURS / "lib" / "hi" / "cast"' in (root / "sz/ours/tools/cast_lib.py").read_text()
    assert "lib/en/props" in (root / "sz/ours/tools/add-ours.mjs").read_text()
    assert "sz/ours/lib/hi/cast" in (root / "tests/test_cast_in.py").read_text()
    en = json.loads((root / "sz/ours/lib/en/INDEX.json").read_text())["entries"]
    hi = json.loads((root / "sz/ours/lib/hi/INDEX.json").read_text())["entries"]
    assert {"sz/ours/lib/en/props/lamp.js", f"{split.PACK}/sets/town.js"} <= {e["path"] for e in en}
    assert {e["name"] for e in hi} == {"tonga", "in_uncle", "blend/in_scooter", "blend/cash__rupee"}
    assert not {"blend/cart", "blend/tank"} & {e["name"] for e in en}  # dropped
    for lang, other in (("en", "hi"), ("hi", "en")):
        text = (root / f"{split.KIT}/brains/free-{lang}/SKILL.md").read_text()
        assert f"lib/{lang}/INDEX.json" in text and f"lib/{other}/" not in text and "models/INDEX.json" not in text
    assert "sz/ours/lib/en/props/lamp.js" in (root / "sz/ours/models/INDEX.json").read_text()


def test_sync_adds_a_saved_model_and_retires_the_old_one(tmp_path):
    root = make(tmp_path)
    assert split.main(["sync", "--root", str(root)]) == 2  # not split yet
    assert split.main(["apply", "--root", str(root)]) == 0
    before = split.current_parity(root)["models"]
    index = json.loads((root / "sz/ours/models/INDEX.json").read_text())
    index["entries"].append({"id": "saloon", "module": "sz/ours/lib/en/props/saloon.js", "glb": "sz/ours/models/glb/saloon.glb", "replaces": ["blend/car"],
                             "tags": {"kind": "car", "region": "UK"}})
    for rel, text in {"sz/ours/models/INDEX.json": json.dumps(index), "sz/ours/lib/en/props/saloon.js": "\n"}.items():
        split.write(root / rel, text)
    git(root, "add", "-A")
    names = lambda: {e["name"]: e["status"] for e in json.loads((root / "sz/ours/lib/en/INDEX.json").read_text())["entries"]}
    assert split.main(["sync", "--root", str(root)]) == 0 and names()["saloon"] == "to rebuild" and "blend/car" in names()  # not saved: the old one stays
    split.write(root / "sz/ours/models/glb/saloon.glb", "glb")
    assert split.main(["sync", "--root", str(root)]) == 0 and names()["saloon"] == "ready" and "blend/car" not in names()
    after = split.current_parity(root)["models"]
    assert after["en"] == before["en"] and after["en_ready"] == before["en_ready"] + 1
    index["entries"][-1]["tags"]["region"] = "India"
    split.write(root / "sz/ours/models/INDEX.json", json.dumps(index))
    assert split.main(["sync", "--root", str(root)]) == 2  # an Indian model in the English library


def test_apply_refuses_a_dirty_tree(tmp_path):
    root = make(tmp_path)
    (root / "new.txt").write_text("x")
    assert split.main(["apply", "--root", str(root)]) == 2
    assert (root / "sz/ours/props/lamp.js").is_file()


@pytest.mark.parametrize("extra", [{"sz/ours/props/stray.js": "export const s = 1;\n"},  # nothing says what it is
                                   {"pipeline/other.py": 'P = "sz/ours/props/lamp.js"\n'}])  # a reference no rule covers
def test_apply_stops_when_unsure(tmp_path, extra):
    root = make(tmp_path, extra)
    assert split.build_plan(root)["blocked"]
    assert split.main(["apply", "--root", str(root)]) == 2
    assert (root / "sz/ours/props/lamp.js").is_file()


def test_override_settles_an_unsure_item(tmp_path):
    over = {"ours-helper:stray": {"lang": "en", "reason": "test"}}
    root = make(tmp_path, {"sz/ours/props/stray.js": "\n", "sz/ours/lib/split_overrides.json": json.dumps(over)})
    assert split.main(["apply", "--root", str(root)]) == 0 and (root / "sz/ours/lib/en/props/stray.js").is_file()


real = functools.cache(split.current_parity)  # one scan of the repo for all kinds


@pytest.mark.parametrize("kind", split.KINDS)
def test_parity(kind):
    row = real(ROOT)[kind]
    if PARITY_HARD:
        assert row["hi"] >= row["en"], f"{kind}: en {row['en']}, hi {row['hi']}"
    elif row["gap"] > 0:
        warnings.warn(f"library parity, {kind}: en {row['en']}, hi {row['hi']}, gap {row['gap']}, en ready {row['en_ready']}", stacklevel=1)


def test_each_library_is_its_own():
    """After the split: no thing in both tables, every file there, and a language's skills name only their own library."""
    tables = {lang: split.read(ROOT, f"sz/ours/lib/{lang}/INDEX.json") for lang in ("en", "hi")}
    if not all(tables.values()):
        pytest.skip("not split yet")
    ids = {lang: {e["id"] for e in t["entries"]} for lang, t in tables.items()}
    assert not ids["en"] & ids["hi"]
    for lang, other in (("en", "hi"), ("hi", "en")):
        assert not [e["path"] for e in tables[lang]["entries"] if e["path"].startswith("sz/") and not (ROOT / e["path"]).is_file()]
        assert not [e["path"] for e in tables[lang]["entries"] if e["path"].startswith(f"sz/ours/lib/{other}/")]
        for who in ("claude", "free"):
            text = (ROOT / split.KIT / "brains" / f"{who}-{lang}" / "SKILL.md").read_text(encoding="utf-8")
            assert f"lib/{other}/" not in text and "models/INDEX.json" not in text
