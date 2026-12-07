#!/bin/bash
# clip.sh <family> <id> [id...] : sweep-collision test (rv_clip.py). Poses every hinge/slide part at v=0.5 and v=1 and
# lists the body triangles it passes through away from its hinge line (a casement into a bunk, a door into a shelf).
# Acceptance: no hits except floor / threshold contact. Prints RVCLIP lines.
source "$(dirname "$0")/env.sh"
F=$1; shift
args=(); for g in "$@"; do args+=("$CODE/public/models/blend/$F/$g.glb"); done
blender_bg 900 -P "$BENCH/rv_clip.py" -- "${args[@]}" 2>&1 | grep RVCLIP
