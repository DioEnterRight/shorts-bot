#!/usr/bin/env bash
# Starts ONE proof on GitHub without the test suite: pushes what is committed, with proofs.json changed, to wip/four-skills-proof-<name> and prints the run id.
#   bash sz/ours/skills/proof.sh <name> '["film"]' [run id of a paused proof to go on with]
set -e; cd "$(git rev-parse --show-toplevel)"; R=${REPO:-DioEnterRight/shorts-bot}; HERE=$(git branch --show-current)
[ -z "$(git status --porcelain)" ] || { echo "commit first"; exit 1; }
python sz/ours/skills/outgoing.py >&2
python sz/ours/skills/machines.py >&2 || [ -n "$ANYWAY" ] || { echo "GitHub is full or 5 own proofs run: later (ANYWAY=1 starts it all the same)"; exit 1; }
git branch -D tmp-proof -q 2>/dev/null || true; git checkout -q -b tmp-proof
python - "$2" "${3:-0}" <<'P'
import json, sys
from pathlib import Path
p = Path("sz/ours/skills/proofs.json"); d = json.loads(p.read_text(encoding="utf-8")); d.update(run=json.loads(sys.argv[1]), resume=int(sys.argv[2]), round=d["round"] + 1)
p.write_text(json.dumps(d) + "\n", encoding="utf-8", newline="\n")
P
git commit -qam "Proof: $1"; sha=$(git rev-parse HEAD); ok=0; git push -q origin "+HEAD:refs/heads/wip/four-skills-proof-$1" || ok=1; git checkout -q "$HERE"; git branch -D tmp-proof -q; [ $ok = 0 ]
for _ in 1 2 3 4 5 6 7 8; do sleep 6; id=$(gh api "repos/$R/actions/runs?head_sha=$sha" --jq '[.workflow_runs[]|select(.name=="Skill proof")][0].id // empty'); [ -n "$id" ] && break; done; echo "$id"
