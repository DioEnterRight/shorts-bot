#!/bin/bash
# lineup.sh <tag> <ids comma list> [reference image] -> code/out/qa/<tag>.jpg : reference | each model alone in the kit's
# reel look (front 3/4 hero close-up). env: REMOTION_LINEUP_PLACE, REMOTION_ZZ_TOD, LINEUP_FRAME (10 front, 100 low left).
source "$(dirname "$0")/env.sh"
ensure_video zz_lineup
cd "$CODE" || exit 1
T=$1; IDS=$2; REF=$3; FR=${LINEUP_FRAME:-10}; mkdir -p out/qa
IFS=',' read -ra A <<< "$IDS"
for id in "${A[@]}"; do
  lock_take
  REMOTION_LINEUP="$id" VIDEO=zz_lineup timeout 300 npx remotion still src/index.ts Preview "out/qa/${T}__${id}.png" \
    --frame="$FR" --gl=angle 2>&1 | grep -iE "error" | head -3
  lock_free
done
python - "$T" "$REF" "${A[@]}" <<'P'
import os
import sys

from PIL import Image, ImageDraw

t, ref, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
H = 640
ims = [(Image.open(ref).convert("RGB"), "REFERENCE")] if ref and os.path.exists(ref) else []
ims += [(Image.open(f"out/qa/{t}__{i}.png").convert("RGB"), i) for i in ids]
ims = [(i.resize((int(i.width * H / i.height), H)), n) for i, n in ims]
per = 5
rows = [ims[k:k + per] for k in range(0, len(ims), per)]
o = Image.new("RGB", (max(sum(i.width for i, _ in r) for r in rows), len(rows) * (H + 18)), "white")
d = ImageDraw.Draw(o)
for ri, r in enumerate(rows):
    x = 0
    for i, n in r:
        o.paste(i, (x, ri * (H + 18)))
        d.text((x + 4, ri * (H + 18) + H + 3), n, fill="black")
        x += i.width
o.save(f"out/qa/{t}.jpg", quality=86)
print(os.path.abspath(f"out/qa/{t}.jpg"))
P
