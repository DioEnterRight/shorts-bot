#!/bin/bash
# inside_ab.sh <tag> <family> <views.json> -> code/out/qa/ab/<tag>.jpg : one inside still per building, before (git
# ${AB_REF:-HEAD}) | after (working GLB) from the same camera (inside.py). views.json = {"<id>": {"cam": [x,y,z],
# "tgt": [x,y,z], "lens": 18, "open": {"window": 1}}, ...} in generator coords (metres, Z up).
source "$(dirname "$0")/env.sh"
T=$1; F=$2; V=$3
OUT="$CODE/out/qa/ab"; TMP="$OUT/tmp"; mkdir -p "$TMP"
ids=$(python -c "import json,sys; print(' '.join(json.load(open(sys.argv[1]))))" "$V")
for id in $ids; do
  rel=".claude/skills/animated-shorts-kit/code/public/models/blend/$F/$id.glb"
  (cd "$KIT" && git show "${AB_REF:-HEAD}:$rel" > "$TMP/${id}_before.glb") || { echo "no $rel at ${AB_REF:-HEAD}"; continue; }
  view=$(python -c "import json,sys; print(json.dumps(json.load(open(sys.argv[1]))[sys.argv[2]]))" "$V" "$id")
  blender_bg 600 -P "$BENCH/inside.py" -- "$TMP/${T}_${id}.png" "$TMP/${id}_before.glb" "$view" "$CODE/public/models/blend/$F/$id.glb" \
    2>&1 | grep -E "INSIDE|Error|Traceback" | head -5
done
python - "$OUT" "$T" $ids <<'Q'
import sys

from PIL import Image, ImageDraw

out, t, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
rows = [(Image.open(f"{out}/tmp/{t}_{i}_0.png").convert("RGB"), Image.open(f"{out}/tmp/{t}_{i}_1.png").convert("RGB"), i) for i in ids]
W, H = rows[0][0].size
o = Image.new("RGB", (W * 2 + 8, (H + 20) * len(rows)), "white")
d = ImageDraw.Draw(o)
for k, (a, b, n) in enumerate(rows):
    o.paste(a, (0, k * (H + 20)))
    o.paste(b, (W + 8, k * (H + 20)))
    d.text((6, k * (H + 20) + H + 4), f"{n}: inside, before (left) | after (right), same camera", fill="black")
o.save(f"{out}/{t}.jpg", quality=86)
print(f"{out}/{t}.jpg")
Q
