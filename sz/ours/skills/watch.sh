#!/usr/bin/env bash
# Silent until every named job of a run has ended, then one line for each: number|name|result. Start it in the background; its end wakes the session.
#   bash sz/ours/skills/watch.sh <run id> <start of a job's name>...
R=${REPO:-DioEnterRight/shorts-bot}; ID=$1; shift
while :; do
  J=$(gh run view "$ID" -R "$R" --json status,jobs 2>/dev/null) || { sleep 60; continue; }
  L=$(echo "$J" | python -c "
import json, sys
d = json.load(sys.stdin); js = [j for j in d['jobs'] if any(j['name'].startswith(w) for w in sys.argv[1:])]
print('OPEN' if d['status'] != 'completed' and (not js or any(j['status'] != 'completed' for j in js)) else 'ENDED')
for j in js: print(j['databaseId'], j['name'], j['conclusion'], sep='|')" "$@")
  [ "$(echo "$L" | head -1 | tr -d '\r')" = ENDED ] && break; sleep 120
done
echo "$L"
