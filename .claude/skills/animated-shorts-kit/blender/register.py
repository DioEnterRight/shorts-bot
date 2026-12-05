"""Register every generated GLB with the kit (run with plain python after the generators):
- code/public/models/index.json  += "blend/<id>": "blend/<family>/<id>.glb"
- library/assets/ASSETS.json     = all catalog/*.json merged (id, family, thing, what, tags, words, size, tris)
- code/public/models/CATALOG.md  = the '## blend' section rewritten
Additive: other packs' entries are never touched.
"""
import json
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
MODELS = SKILL / "code" / "public" / "models"
recs = []
for f in sorted(x for x in (SKILL / "blender" / "catalog").glob("*.json") if x.name != "thing_models.json"):
    recs += json.loads(f.read_text(encoding="utf-8"))
missing = [r["file"] for r in recs if not (MODELS / r["file"]).exists()]
if missing:
    raise SystemExit(f"missing GLB files: {missing[:5]}")
idx = json.loads((MODELS / "index.json").read_text(encoding="utf-8"))
idx = {k: v for k, v in idx.items() if not k.startswith("blend/")}
for r in recs:
    idx[r["name"]] = r["file"]
(MODELS / "index.json").write_text(json.dumps(idx, indent=0) + "\n", encoding="utf-8")

lib = SKILL / "library" / "assets"
lib.mkdir(parents=True, exist_ok=True)
(lib / "ASSETS.json").write_text(json.dumps({"_about": "Blender-made reel-quality models (blender/gen_*.py). Place with "
    "{\"el\": \"model\", \"name\": \"blend/<id>\", \"x\", \"z\", \"ry\", \"s\"} in a place, or by thing kind. Scale 1 = kit metres "
    "(person card 1.5 m). tags = the scene types a variant is made for; pick the variant whose tags match the beat's light.",
    "assets": recs}, indent=1), encoding="utf-8")

cat = MODELS / "CATALOG.md"
txt = cat.read_text(encoding="utf-8").split("\n## blend")[0].rstrip() + "\n\n"
fam = {}
for r in recs:
    fam.setdefault(r["family"], []).append(r)
lines = [f"## blend ({len(recs)}) — Blender-made, reel quality, scale 1 = kit metres (see library/assets/ASSETS.json)"]
for k, rs in fam.items():
    lines.append(f"- {k}: " + ", ".join(f"{r['name'][6:]} {r['size'][0]}x{r['size'][1]}x{r['size'][2]}" for r in rs))
cat.write_text(txt + "\n".join(lines) + "\n", encoding="utf-8")
tm = SKILL / "blender" / "catalog" / "thing_models.json"   # thing kind -> its Blender variants (engine Thing, 'reel' look)
if tm.exists():
    (MODELS / "thing_models.json").write_text(tm.read_text(encoding="utf-8"), encoding="utf-8")
print("REGISTERED", len(recs), "models in", len(fam), "families")
