#!/usr/bin/env bash
# The rules gate must PASS good work: the green test episode (sz/ours/tests/green_episode) through story, voice (estimated timeline,
# picture only), look (pack-only route) and the animatic stage. The independent checker's verdict is the one external input.
#   bash sz/ours/tests/green_episode.sh            (needs the workspace sz/ws from sz/ours/setup_ws.sh)
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"
EP=episodes/green-test
[ -f "$EP/main.js" ] || node tools/new-episode.mjs green-test --with sets/kitchen.js,props/guard_post.js >/dev/null
cp "$HERE/green_episode/film.js" "$HERE/green_episode/lines.json" "$HERE/green_episode/timeline.json" "$HERE/green_episode/design.md" "$EP/"
node ../ours/tools/add-ours.mjs green-test --force >/dev/null
python ../ours/tools/sz_rules.py "$EP" look-auto --anchor world_02_kitchen.jpg
python ../ours/tools/sz_rules.py "$EP" --upto animatic --json "qc/green-test/rules.json"
