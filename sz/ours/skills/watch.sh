#!/usr/bin/env bash
# Silent until every named job of a run has ended, then one line for each: number|name|result. Start it in the background; its end wakes the session.
#   bash sz/ours/skills/watch.sh <run id> <start of a job's name>...
R=${REPO:-DioEnterRight/shorts-bot}; ID=$1; shift
while :; do
  J=$(gh api "repos/$R/actions/runs/$ID/jobs?per_page=100" 2>/dev/null) && S=$(gh api "repos/$R/actions/runs/$ID" --jq .status 2>/dev/null) || { sleep 60; continue; }
  L=$(echo "$J" | python -c "
import json, sys
js = [j for j in json.load(sys.stdin)['jobs'] if any(j['name'].startswith(w) for w in sys.argv[2:])]
print('OPEN' if sys.argv[1] != 'completed' and (not js or any(j['status'] != 'completed' for j in js)) else 'ENDED')
for j in js: print(j['id'], j['name'], j['conclusion'], sep='|')" "$S" "$@")
  [ "$(echo "$L" | head -1 | tr -d '\r')" = ENDED ] && break; sleep 120
done
echo "$L"
