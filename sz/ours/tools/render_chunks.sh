#!/usr/bin/env bash
# Resumable full-quality render of one SZ episode on this PC's discrete GPU, in chunks, then joined (no re-encode).
#   bash sz/ours/tools/render_chunks.sh <slug> [chunk seconds = 3]     (run from anywhere; output sz/ws/episodes/<slug>/out/picture.mp4)
set -euo pipefail
SLUG=$1; CH=${2:-3}; cd "$(dirname "$0")/../../ws"
EP=episodes/$SLUG; OUT=$EP/out/chunks; mkdir -p "$OUT"
# the full film renders only after Gate B: the hook passed every rule and is unchanged since (sz_rules.py)
python ../ours/tools/sz_rules.py "$EP" --assert gate-b || { echo "full render refused: Gate B is closed (sz_rules.py $EP --upto hook)"; exit 1; }
DUR=$(node -e "const t=require('./$EP/timeline.json'); console.log(t.film_dur ?? (t.words.at(-1).t1 + .2))")
N=$(python -c "import math;print(math.ceil($DUR/$CH))")
python ../ours/tools/chunk_keep.py "$EP" "$DUR" "$CH"   # a chunk drawn before the film was repaired is no chunk of this film: only the seconds that changed are drawn again
LIST=()
for ((i=0;i<N;i++)); do
  t0=$(python -c "print($i*$CH)"); t1=$(python -c "print(min($DUR,($i+1)*$CH))"); f=$(printf "%s/c%03d.mp4" "$OUT" $i)
  LIST+=("file '$(basename "$f")'")
  [ -s "$f" ] && { echo "skip $f"; continue; }
  [ "$(cat "$OUT/drawn_by.txt" 2>/dev/null)" = account ] && { echo "chunk $i is still on the render account (python -m pipeline.render_account fetch $EP): two kinds of machine do not mix in one film"; exit 1; }
  node ../ours/gpu/render_gpu.mjs "$EP/index.html" --q "s=2&mb=6&mbmax=32&sh=.7" --t0 "$t0" --t1 "$t1" --out "$f.tmp.mp4" 2>&1 | grep -E "s/frame|rror"
  mv "$f.tmp.mp4" "$f"
done
printf '%s\n' "${LIST[@]}" > "$OUT/concat_$$.txt"   # written once at the end (Windows can hold a lock on a file appended in a loop)
ffmpeg -y -loglevel error -f concat -safe 0 -i "$OUT/concat_$$.txt" -c copy "$EP/out/picture.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$EP/out/picture.mp4"
