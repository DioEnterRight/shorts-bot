"""Import a CC0 pack from 3dassets.dev (3DAssets MCP get_pack manifest) into the kit library as family <family>:
    python blender/import_3dassets.py <pack_manifest.json> <downloaded_glb_dir> <family> <id_prefix> [tags,comma]
Copies each GLB to code/public/models/blend/<family>/<prefix><id>.glb and writes blender/catalog/<family>.json (then run
register.py). GLBs are used as shipped (metres, +Y up, +Z forward, on y=0, embedded webp textures). Licence: CC0 1.0."""

import json
import re
import shutil
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
man, src, fam, pre = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
tags = sys.argv[5].split(",") if len(sys.argv) > 5 else ["day"]
pack = man["slug"] + "-"
STOP = {"with", "and", "the", "for", "run", "set", "group", "module", "on", "of"}
recs = []
for a in man["assets"]:
    n = a["slug"].replace(pack, "")
    starter = n.endswith("starter-scene")
    n = "starter_scene" if starter else "_".join(n.split("-")[:-1])
    f = src / f"{n}.glb"
    if not f.exists():
        print("missing", n)
        continue
    vid = pre + n
    out = SKILL / "code" / "public" / "models" / "blend" / fam / f"{vid}.glb"
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(f, out)
    st = a["stats"]
    title = re.sub(r"\s*\(.*\)$", "", a["title"])
    words = [w for w in re.findall(r"[a-z]+", title.lower()) if len(w) > 2 and w not in STOP]
    recs.append(
        {
            "name": f"blend/{vid}",
            "file": f"blend/{fam}/{vid}.glb",
            "family": fam,
            "size": [round(st["sizeMeters"][0], 2), round(st["sizeMeters"][1], 2), round(st["sizeMeters"][2], 2)],
            "tris": st["triangles"],
            "kb": round(st["fileSize"] / 1024, 1),
            "thing": words[-1] if words else n,
            "what": a["summary"][:150],
            "tags": tags + (["scene"] if starter else []),
            "hand": False,
            "words": sorted(set(words + [title.lower()])),
            "source": a["url"],
            "license": "CC0-1.0",
            "anims": [x["name"] if isinstance(x, dict) else x for x in st.get("animations", [])],
        }
    )
(SKILL / "blender" / "catalog" / f"{fam}.json").write_text(json.dumps(recs, indent=1), encoding="utf-8")
print("IMPORTED", fam, len(recs), "models", round(sum(r["kb"] for r in recs) / 1024, 1), "MB")
