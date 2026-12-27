#!/usr/bin/env bash
# The rules gate must PASS good work: the green test episode (sz/ours/tests/green_episode) through story, voice (estimated timeline,
# picture only), look (pack-only route) and the animatic stage. The independent checker's verdict is the one external input.
#   bash sz/ours/tests/green_episode.sh            (needs the workspace sz/ws from sz/ours/setup_ws.sh)
#   bash sz/ours/tests/green_episode.sh 1f2        the frozen 14 Dec film (green_1f2/): stagecheck must FAIL the four 1f3 hand rules
#   bash sz/ours/tests/green_episode.sh nearface   the fixed film set down in profile: stagecheck must FAIL hand-on-near-face
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"
EP=episodes/green-test
[ -f "$EP/main.js" ] || node tools/new-episode.mjs green-test --with sets/kitchen.js,props/guard_post.js >/dev/null
if [ "${1:-}" = nearface ]; then   # the fixed film with crate 2 where it was (the nurse sets the parcel down in profile): must fail hand-on-near-face
  cp "$HERE/green_episode/film.js" "$EP/film.js"; node ../ours/tools/add-ours.mjs green-test --force >/dev/null; mkdir -p qc/green-test
  node ../ours/tools/stagecheck.mjs "$EP/index.html" --q "s=.25&bad=nearface" > qc/green-test/stagecheck_nearface.log 2>&1
  grep -q "^FAIL hand-on-near-face " qc/green-test/stagecheck_nearface.log && { echo "ok   nearface fails hand-on-near-face"; exit 0; } || { echo "FAIL nearface does not fail hand-on-near-face"; exit 1; }
fi
if [ "${1:-}" = 1f2 ]; then
  cp "$HERE/green_1f2/film.js" "$EP/film.js"; cp "$HERE/green_1f2/staging.js" "$EP/lib/staging.js"; mkdir -p qc/green-test
  node ../ours/tools/stagecheck.mjs "$EP/index.html" --json qc/green-test/stagecheck_1f2.json > qc/green-test/stagecheck_1f2.log 2>&1; rc=$?
  bad=0; for r in hand-in-surface take-jump hand-snap hand-absent; do grep -q "^FAIL $r " qc/green-test/stagecheck_1f2.log && echo "ok   1f2 fails $r" || { echo "FAIL 1f2 does not fail $r"; bad=1; }; done
  cp "$HERE/green_episode/film.js" "$EP/film.js"; node ../ours/tools/add-ours.mjs green-test --force >/dev/null   # the current film and lib back
  [ $rc -ne 0 ] && exit $bad || exit 1
fi
cp "$HERE/green_episode/film.js" "$HERE/green_episode/lines.json" "$HERE/green_episode/timeline.json" "$HERE/green_episode/design.md" "$EP/"
node ../ours/tools/add-ours.mjs green-test --force >/dev/null
python ../ours/tools/sz_rules.py "$EP" look-auto --anchor world_02_kitchen.jpg
python ../ours/tools/sz_rules.py "$EP" --upto animatic --json "qc/green-test/rules.json"
