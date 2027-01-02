#!/usr/bin/env bash
# The hook first, in final quality (org-visual step 9, before Gate B): renders the first <t1> seconds and records the render query.
#   bash sz/ours/tools/render_hook.sh <slug> <t1 seconds>     -> sz/ws/episodes/<slug>/out/hook.mp4 + out/hook.json
# Then: python sz/ours/tools/sz_rules.py sz/ws/episodes/<slug> review --for hook && python sz/ours/tools/sz_rules.py sz/ws/episodes/<slug> --upto hook
set -euo pipefail
SLUG=$1; T1=$2; cd "$(dirname "$0")/../../ws"
EP=episodes/$SLUG; Q="s=2&mb=6&mbmax=32&sh=.7"; mkdir -p "$EP/out"
python ../ours/tools/sz_rules.py "$EP" --upto animatic || { echo "hook render refused: the animatic stage fails (fix it first)"; exit 1; }
node ../ours/gpu/render_gpu.mjs "$EP/index.html" --q "$Q" --t0 0 --t1 "$T1" --out "$EP/out/hook.mp4.tmp.mp4" 2>&1 | grep -E "s/frame|rror"
mv "$EP/out/hook.mp4.tmp.mp4" "$EP/out/hook.mp4"
printf '{"q": "%s", "t0": 0, "t1": %s}\n' "$Q" "$T1" > "$EP/out/hook.json"
echo "hook: $EP/out/hook.mp4"
