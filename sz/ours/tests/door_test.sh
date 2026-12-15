#!/usr/bin/env bash
# Build the door-open test film's episode (sz/ws/episodes/door-test) from sz/ours/tests/door_test: the pack's engine, the hill line, our models and helpers.
#   bash sz/ours/tests/door_test.sh                    build only (then: python sz/ours/tools/model_lib.py door <id> rough|mid|final)
#   bash sz/ours/tests/door_test.sh climb railgap shut   build, then run stagecheck: climb must pass, the two planted faults must fail with their own rule
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"
EP=episodes/door-test
[ -f "$EP/main.js" ] || node tools/new-episode.mjs door-test --with sets/hill_line.js,sets/hill_meadow.js,sets/kitchen.js,props/train.js,props/guard_post.js >/dev/null
cp "$HERE"/door_test/*.js "$HERE"/door_test/timeline.json "$EP/"
node ../ours/tools/add-ours.mjs door-test --force >/dev/null
echo "door-test ready: $EP"
declare -A RULE=([climb]=pass [railgap]=rail-grip [shut]=through); bad=0
mkdir -p qc/door-test
for m in "$@"; do
  want="${RULE[$m]:?unknown mode $m}"; log="qc/door-test/$m.log"; rc=0
  node ../ours/tools/stagecheck.mjs $EP/index.html --q "s=.25&part=class40&bad=$m" >"$log" 2>&1 || rc=$?
  if [ "$want" = pass ]; then [ $rc = 0 ] && grep -q "STAGECHECK: pass" "$log" && ok=ok || ok=FAIL; else [ $rc != 0 ] && grep -q "^FAIL $want" "$log" && ok=ok || ok=FAIL; fi
  echo "$ok   $m (expects $want)"; [ $ok = ok ] || bad=1
done
exit $bad
