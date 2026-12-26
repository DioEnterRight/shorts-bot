#!/usr/bin/env bash
# hand_test.sh: sets up the hand test film (tests/hand_test/film.js) in the workspace: episodes/hand-test
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"; EP=episodes/hand-test
[ -f "$EP/main.js" ] || node tools/new-episode.mjs hand-test --with sets/kitchen.js >/dev/null
cp "$HERE/hand_test/film.js" "$HERE/hand_test/timeline.json" "$EP/"; node ../ours/tools/add-ours.mjs hand-test --force >/dev/null; echo "hand-test ready"
