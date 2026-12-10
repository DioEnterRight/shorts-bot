#!/bin/bash
# posestrip.sh <tag> <id> '<pose json>' <frames comma> -> code/out/qa/<tag>.jpg : one library model in the kit (reel look),
# posed per frame with a Model.tsx Pose, e.g. posestrip.sh tank tank_panzer_grey '{"drive":[[0,0],[60,2]]}' 2,60
# env: REMOTION_LINEUP_RY (model yaw, radians; 0 = its front to the camera for buildings), REMOTION_LINEUP_PLACE,
#      REMOTION_ZZ_TOD, REMOTION_LINEUP_SPEC (a made-model spec JSON instead of an id). Frame 100 = low view from the left.
source "$(dirname "$0")/env.sh"
ensure_video zz_lineup
cd "$CODE" || exit 1
T=$1; ID=$2; POSE=$3; IFS=',' read -ra FR <<< "$4"; mkdir -p out/qa
for fr in "${FR[@]}"; do
  lock_take
  REMOTION_LINEUP="$ID" REMOTION_LINEUP_POSE="$POSE" VIDEO=zz_lineup timeout 300 npx remotion still src/index.ts Preview \
    "out/qa/${T}__f$fr.png" --frame="$fr" --gl=angle 2>&1 | grep -iE "error" | head -3
  lock_free
done
python - "$T" "${FR[@]}" <<'P'
import os
import sys

from PIL import Image, ImageDraw

t, frs = sys.argv[1], sys.argv[2:]
H = 640
ims = [(Image.open(f"out/qa/{t}__f{f}.png").convert("RGB"), "frame " + f) for f in frs]
ims = [(i.resize((int(i.width * H / i.height), H)), n) for i, n in ims]
o = Image.new("RGB", (sum(i.width for i, _ in ims), H + 18), "white")
d = ImageDraw.Draw(o)
x = 0
for i, n in ims:
    o.paste(i, (x, 0))
    d.text((x + 4, H + 3), n, fill="black")
    x += i.width
o.save(f"out/qa/{t}.jpg", quality=86)
print(os.path.abspath(f"out/qa/{t}.jpg"))
P
