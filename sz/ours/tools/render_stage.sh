#!/usr/bin/env bash
# The whole film once as rough or mid, for the film judge (pipeline/film_judge.py): every second is read as motion, not as a few stills.
#   bash sz/ours/tools/render_stage.sh <slug> rough|mid     -> sz/ws/episodes/<slug>/out/rough.mp4 (half size) or out/mid.mp4 (full size, plain samples). No second drawing: what is there stays.
set -euo pipefail
cd "$(dirname "$0")/../../ws"; EP=episodes/$1; O=$EP/out/$2.mp4
case $2 in rough) Q="s=.5";; mid) Q="s=1&sh=.7";; *) echo "rough or mid"; exit 2;; esac
[ -s "$O" ] && { echo "$O is drawn already: repairs go into the next stage"; exit 0; }
mkdir -p "$EP/out"; node ../ours/gpu/render_gpu.mjs "$EP/index.html" --q "$Q" --out "$O.tmp.mp4" 2>&1 | grep -E "s/frame|rror" || true
[ -s "$O.tmp.mp4" ] || { echo "no $2 film was drawn"; exit 1; }
mv "$O.tmp.mp4" "$O"; echo "$2: $O"
