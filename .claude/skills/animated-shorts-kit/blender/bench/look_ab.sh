#!/bin/bash
# look_ab.sh <tag> <family> <id> [id...] -> code/out/qa/ab/<tag>.jpg : before | after for each id at rest pose, HEAD's GLB
# (git show HEAD:...) left, the working GLB right, one EEVEE render each (look_ab.py), stacked into one sheet.
# env: AB_REF (git ref for "before", default HEAD), AB_YAW (camera yaw degrees, default -35), AB_UP (camera height
# as a share of its distance, default 0.32; 1.0+ looks down on roofs).
source "$(dirname "$0")/env.sh"
T=$1; F=$2; shift 2
OUT="$CODE/out/qa/ab"; TMP="$OUT/tmp"; mkdir -p "$TMP"
for id in "$@"; do
  rel=".claude/skills/animated-shorts-kit/code/public/models/blend/$F/$id.glb"
  (cd "$KIT" && git show "${AB_REF:-HEAD}:$rel" > "$TMP/${id}_before.glb") || { echo "no $rel at ${AB_REF:-HEAD}"; continue; }
  blender_bg 600 -P "$BENCH/look_ab.py" -- "$TMP/${T}_${id}.png" "$TMP/${id}_before.glb" "$CODE/public/models/blend/$F/$id.glb" "${AB_YAW:--35}" \
    2>&1 | grep -E "LOOKAB|Error|Traceback" | head -5
done
python - "$OUT" "$T" "$@" <<'P'
import sys

from PIL import Image, ImageDraw

out, t, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
ims = [(Image.open(f"{out}/tmp/{t}_{i}.png").convert("RGB"), i) for i in ids]
W, H = ims[0][0].size
o = Image.new("RGB", (W, (H + 20) * len(ims)), "white")
d = ImageDraw.Draw(o)
for k, (im, n) in enumerate(ims):
    o.paste(im, (0, k * (H + 20)))
    d.text((6, k * (H + 20) + H + 4), f"{n}: before (left) | after (right)", fill="black")
o.save(f"{out}/{t}.jpg", quality=86)
print(f"{out}/{t}.jpg")
P
