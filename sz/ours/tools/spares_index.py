"""spares_index.py: puts the things of a big model (sz/ours/models/spares/<from>.json, written by spares.mjs) into the model library.

    python sz/ours/tools/spares_index.py corner_grocery [--index <file>]      default: sz/ours/models/INDEX.json

Every thing gets its own entry (id = its module's name), tagged with the model it comes from (tags.part_of). Entries of things that are gone from the list are taken out; all others stay as they are.
"""
import json
import sys
from pathlib import Path

OURS = Path(__file__).resolve().parents[1]
ERA = {"corner_grocery": ([1920, 1965], "US"), "hospital_ward": ([1970, 2030], "India"), "workshop": ([1920, 1950], "US/Europe"), "cabin": ([1900, 1999], "US")}   # the years and the country the big model shows


def entry(q: dict, src: dict) -> dict:
    era, region = ERA[src["from"]]
    base = f"sz/ours/lib/{src['lang']}/props"
    return {"id": q["module"], "what": q["what"] + " (ours, real size)", "module": f"{base}/{q['module']}.js", "episode_path": f"props/{q['module']}.js", "demo": f"m=props/{q['module']}",
            "tags": {"kind": q["kind"], "power": "none", "era": era, "region": region, "scale": 1.0, "part_of": src["from"]}, "type": q["what"], "copy_for": f"{base}/{q['module']}.js",
            "grips": [], "poly": q["triangles"], "size_m": q["size_m"], "opens": q["opens"], "source": f"a thing of {src['from']}, the same shapes", "licence": "own work (Cons & Coins) on the Segment Zero engine",
            "proof": f"sz/ours/models/spares/{src['from']}.json", "glb": None}


def put(index: Path, src: dict) -> int:
    d = json.loads(index.read_text(encoding="utf-8"))
    new = [entry(q, src) for q in src["parts"]]
    ids = {e["id"] for e in new}
    d["entries"] = [e for e in d["entries"] if e["id"] not in ids and (e.get("tags") or {}).get("part_of") != src["from"]] + new
    index.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return len(new)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    where = Path(sys.argv[sys.argv.index("--index") + 1]) if "--index" in sys.argv else OURS / "models" / "INDEX.json"
    table = json.loads((OURS / "models" / "spares" / f"{sys.argv[1]}.json").read_text(encoding="utf-8"))
    print(put(where, table), "entries in", where)
