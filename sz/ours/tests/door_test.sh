#!/usr/bin/env bash
# Build the door-open test film's episode (sz/ws/episodes/door-test) from sz/ours/tests/door_test: the pack's engine, the hill line, our models and helpers.
#   bash sz/ours/tests/door_test.sh          then render it, or: python -m pipeline.director door <id> rough|mid|final
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"
EP=episodes/door-test
[ -f "$EP/main.js" ] || node tools/new-episode.mjs door-test --with sets/hill_line.js,sets/hill_meadow.js,sets/kitchen.js,props/train.js,props/guard_post.js >/dev/null
cp "$HERE"/door_test/*.js "$HERE"/door_test/timeline.json "$EP/"
node ../ours/tools/add-ours.mjs door-test --force >/dev/null
echo "door-test ready: $EP"
