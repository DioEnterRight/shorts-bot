#!/bin/bash
# hcu.sh <tag> <family>/<id> [frac] -> code/out/qa/hcu/<tag>.jpg : opens every hinge part of a library GLB to frac*hi and
# renders one EEVEE close-up per hinge, looking into the opening (interiors, crew wells, cabins).
source "$(dirname "$0")/env.sh"
T=$1; ID=$2; FR=${3:-1}; OUT="$CODE/out/qa/hcu"; mkdir -p "$OUT"
rm -f "$OUT/${T}"_*.png
blender_bg 600 -P "$BENCH/hatchcu.py" -- "$OUT/$T" "$CODE/public/models/blend/$ID.glb" "$FR" 2>&1 | grep -E "SHOT|Error|Traceback" | head -40
python - "$OUT/$T" <<'P'
import glob
import sys

from PIL import Image, ImageDraw

base = sys.argv[1]
fs = sorted(glob.glob(base + "_*.png"), key=lambda f: int(f.rsplit("_", 1)[1][:-4]))
ims = [Image.open(f).convert("RGB") for f in fs]
W, per = 420, 3
o = Image.new("RGB", (W * min(per, len(ims)), W * ((len(ims) + per - 1) // per)), "white")
for i, im in enumerate(ims):
    o.paste(im, ((i % per) * W, (i // per) * W))
    ImageDraw.Draw(o).text(((i % per) * W + 4, (i // per) * W + 4), str(i), fill="white")
o.save(base + ".jpg", quality=86)
print(base + ".jpg")
P
