#!/usr/bin/env bash
# model_sheet.sh: on a runner (or here): draw the lines of sz/ours/tests/model_sheets.txt and check the models. One line: <name> <page> <stills> <scale> [check]
#   or: hands <id> <mode> = the hands test of a held model (model_lib.py hands), into sz/ws/qc/sheets/hands_<id>/
#   or: door <id> rough|mid = the evidence of that stage of the full-model test (model_lib.py door), into sz/ws/qc/sheets/door_<id>_<stage>/
#   or: round <id> <n> [stills] = one measured round (model_lib.py round), into sz/ws/qc/sheets/round_<id>_<n>/
#   page = props/<id> or sets/<id> of ours (episode with our modules in it), or pack:<page> for the shipped engine's own demo. Output: sz/ws/qc/sheets/<name>/
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"; cd "$ROOT/sz/ws"; P="file://$ROOT/sz/ours/tools/patient.mjs"; bad=0
[ -f episodes/ex-models/main.js ] || node tools/new-episode.mjs ex-models --with props/train.js,props/coach.js,props/car.js,sets/hill_line.js >/dev/null
node ../ours/tools/add-ours.mjs ex-models --force
while read -r name page stills scale check; do [ -z "$name" ] || [ "${name#\#}" != "$name" ] && continue
  if [ "$name" = hands ]; then D=qc/sheets/hands_${page}; mkdir -p "$D"; command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg; } >/dev/null 2>&1; (cd "$ROOT" && timeout 2500 python3 sz/ours/tools/model_lib.py hands "$page" "$stills") < /dev/null > "$D/hands.log" 2>&1 || bad=1; tail -3 "$D/hands.log"
    [ -d "$ROOT/sz/ours/models/proof/$page/hands" ] && cp -r "$ROOT/sz/ours/models/proof/$page/hands" "$D/stage"; continue; fi
  if [ "$name" = door ]; then D=qc/sheets/door_${page}_$stills; mkdir -p "$D"; mkdir -p "$ROOT/sz/ours/models/proof/$page"; (cd "$ROOT" && timeout 2500 python3 sz/ours/tools/model_lib.py door "$page" "$stills") > "$D/door.log" 2>&1 || bad=1; tail -3 "$D/door.log"
    [ -d "$ROOT/sz/ours/models/proof/$page/door/$stills" ] && cp -r "$ROOT/sz/ours/models/proof/$page/door/$stills" "$D/stage"; for k in open walk; do cp "$ROOT/sz/ours/models/proof/$page/$k.json" "$D/" 2>/dev/null; done; continue; fi
  if [ "$name" = round ]; then D=qc/sheets/round_${page}_$stills; mkdir -p "$D"; (cd "$ROOT" && timeout 1500 python3 sz/ours/tools/model_lib.py round "$page" "$stills" --stills "${scale:-0,1,2,3}") > "$D/round.log" 2>&1 || bad=1; tail -3 "$D/round.log"
    cp -r "$ROOT/sz/ours/models/proof/$page/r$stills" "$D/stage"; cp -r "qc/ex-models/$page/r$stills" "$D/full"; continue; fi
  D=qc/sheets/$name; mkdir -p "$D"; html=episodes/ex-models/index.html; m=$page; case $page in pack:*) html=engine/index.html; m=${page#pack:};; esac
  timeout 2400 node --import "$P" tools/render.mjs $html --q "m=$m&s=$scale" --stills "$stills" --dir "$D" > "$D/render.log" 2>&1 || { bad=1; tail -5 "$D/render.log"; }
  # one browser at a time: a whole shop three times over is more memory than a runner has (it died without pictures, 25 December)
  if [ "${check:-}" = check ]; then for k in open walk; do timeout 900 node ../ours/tools/${k}check.mjs $html "$m" --out "$D/$k.json" > "$D/$k.log" 2>&1; done; fi
  echo "$name: $(ls "$D"/*.jpg 2>/dev/null | wc -l) stills; $(tail -qn1 "$D/open.log" "$D/walk.log" 2>/dev/null | tr '\n' ' ')"
  python3 - "$D" <<'P' || bad=1
import sys, glob
from PIL import Image
f = sorted(glob.glob(sys.argv[1] + "/t*.jpg"), key=lambda n: float(n.rsplit("t", 1)[1][:-4]))
im = [Image.open(x).convert("RGB") for x in f]
im = [i.resize((i.width * 1000 // i.height, 1000)) for i in im]
s = Image.new("RGB", (sum(i.width + 6 for i in im) or 1, 1000), "white")
x = 0
for i in im:
    s.paste(i, (x, 0)); x += i.width + 6
s.save(sys.argv[1] + "/sheet.jpg", quality=90)
P
done < "$ROOT/sz/ours/tests/model_sheets.txt"
exit $bad
