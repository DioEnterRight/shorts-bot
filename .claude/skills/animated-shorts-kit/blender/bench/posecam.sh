#!/bin/bash
# posecam.sh <tag> <family>/<id> '<poses json list>' '<camera json>' -> code/out/qa/pose/<tag>.jpg : the GLB posed per entry
# from one fixed camera in headless Blender (posecam.py), frames side by side. Judge rods, props, rudders, sashes in place.
source "$(dirname "$0")/env.sh"
T=$1; ID=$2; OUT="$CODE/out/qa/pose"; mkdir -p "$OUT"
rm -f "$OUT/${T}"_*.png
blender_bg 900 -P "$BENCH/posecam.py" -- "$OUT/$T" "$CODE/public/models/blend/$ID.glb" "$3" "$4" 2>&1 | grep -E "POSECAM [0-9]|Error|Traceback" | head -20
python - "$OUT/$T" "$3" <<'P'
import glob
import json
import sys

from PIL import Image, ImageDraw

base, poses = sys.argv[1], json.loads(sys.argv[2])
fs = sorted(glob.glob(base + "_*.png"), key=lambda f: int(f.rsplit("_", 1)[1][:-4]))
ims = [Image.open(f).convert("RGB") for f in fs]
W, H = ims[0].size
o = Image.new("RGB", (W * len(ims), H + 18), "white")
d = ImageDraw.Draw(o)
for i, im in enumerate(ims):
    o.paste(im, (i * W, 0))
    d.text((i * W + 4, H + 3), json.dumps(poses[i])[:80], fill="black")
o.save(base + ".jpg", quality=86)
print(base + ".jpg")
P
