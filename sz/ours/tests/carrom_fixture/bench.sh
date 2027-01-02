#!/usr/bin/env bash
# bench.sh: the episode sz/ws/episodes/ex-carrom with the current files. From the workspace root (sz/ws): bash ../ours/tests/carrom_fixture/bench.sh
set -e
[ -f episodes/ex-carrom/main.js ] || node tools/new-episode.mjs ex-carrom --with cast/costumes_civil.js,cast/costumes_military.js >/dev/null
node ../ours/tools/add-ours.mjs ex-carrom --force >/dev/null
cp ../ours/tests/carrom_fixture/film.js ../ours/tests/carrom_fixture/timeline.json episodes/ex-carrom/
