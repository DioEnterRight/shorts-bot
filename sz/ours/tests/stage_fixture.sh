#!/usr/bin/env bash
# Regression test of tools/stagecheck.mjs: the staging fixture must pass clean and fail each planted mistake with its rule.
#   bash sz/ours/tests/stage_fixture.sh [mode …]      (default: every mode; needs the workspace sz/ws from sz/ours/setup_ws.sh)
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$HERE/../../ws"
EP=episodes/stage-fixture
[ -f "$EP/main.js" ] || node tools/new-episode.mjs stage-fixture --with sets/kitchen.js,props/guard_post.js,props/train.js >/dev/null
cp "$HERE/stage_fixture/film.js" "$HERE/stage_fixture/timeline.json" "$EP/"
node ../ours/tools/add-ours.mjs stage-fixture --force >/dev/null
declare -A RULE=([clean]=pass [pop]=pop [cutpop]=cut-pop [reveal]=reveal [sit]=sit-on-air [float]=float [sunk]=sunk [lean]=lean [leanwall]=nolean [leanbow]=nolean [cardup]=float [selfmove]=self-moving [floating]=floating [through]=through [teleport]=teleport [vanopen]=pass [vanclosed]=through [vannofree]=self-moving [farhand]=hidden-hand [covered]=hand-in-prop [midface]=grip-place [gap]=hand-gap [bucket]=pass [sack]=pass [sackgap]=hand-gap [sackin]=hand-in-prop [jump]=hand-jump [surface]=hand-in-surface [takejump]=take-jump [snap]=hand-snap [brush]=hand-absent [nearmiss]=hand-absent [mailbag]=pass [mailbagleft]=pass [mailbagright]=pass [mailbagin]=hand-in-prop [lamp]=pass [lampgap]=hand-gap [stamp]=pass [stampgap]=hand-gap [ticket]=pass [ticketgap]=hand-gap [hat]=pass [hatgap]=hand-gap [board]=pass [paintbrush]=pass [paintbrushgap]=hand-gap [stub]=pass [stubgap]=hand-gap [hung]=nofloating [hungoff]=floating)
MODES=("$@"); [ ${#MODES[@]} -eq 0 ] && MODES=(clean pop cutpop reveal sit float sunk lean leanwall leanbow cardup selfmove floating through teleport vanopen vanclosed vannofree farhand covered midface gap bucket sack sackgap sackin jump surface takejump snap brush nearmiss mailbag mailbagleft mailbagright mailbagin lamp lampgap stamp stampgap ticket ticketgap hat hatgap board paintbrush paintbrushgap stub stubgap hung hungoff)
# fist-cut (a warning without --fist-cut): one film, two windows. fistcut = A lifts the parcel facing the camera, its edge cuts his fist; fistclean = the pass, the box at 3/4 to the lens
RULE[fistcut]=fist-cut; RULE[fistclean]=pass; [ $# -eq 0 ] && MODES+=(fistcut fistclean)
# what the script wants (pipeline/intended.py): the parcel in the air is right on its own line; the same list for another thing, or after the line, excuses nothing
RULE[wantfloat]=nofloating; RULE[wantother]=floating; RULE[wantlate]=floating; [ $# -eq 0 ] && MODES+=(wantfloat wantother wantlate)
want() { local e="{\"what\":\"floating\",\"who\":\"$1\",\"line\":\"l1\",\"proof\":\"puts it down\",\"looks\":\"hangs in the air\"}"; echo "{\"lines\":[],\"intended\":[$e]}" > "$EP/lines.json"; echo "{\"rows\":[$e]}" > qc/stage-fixture/intended.json; }
mkdir -p qc/stage-fixture; bad=0
for m in "${MODES[@]}"; do
  case $m in clean) q="s=.25";; vanopen) q="s=.25&scene=van";; vanclosed) q="s=.25&scene=van&bad=closed";; vannofree) q="s=.25&scene=van&bad=nofree";; *) q="s=.25&bad=$m";; esac
  x=(); case $m in fistcut) q="s=.25"; x=(--fist-cut --t0 1.1 --t1 1.7);; fistclean) q="s=.25"; x=(--fist-cut --t0 2.2 --t1 3.5);; esac
  rm -f "$EP/lines.json" qc/stage-fixture/intended.json
  case $m in want*) q="s=.25&bad=floating"; x=(--no-proofs --t0 3.6 --t1 5.1); want parcel;; esac
  case $m in wantother) want cup;; wantlate) x=(--no-proofs --t0 3.6);; esac
  node ../ours/tools/stagecheck.mjs "$EP/index.html" --q "$q" "${x[@]}" > "qc/stage-fixture/$m.log" 2>&1; rc=$?
  if [ "${RULE[$m]}" = pass ]; then ok=$([ $rc -eq 0 ] && grep -q "STAGECHECK: pass" "qc/stage-fixture/$m.log" && echo 1 || echo 0)
  elif [ "${RULE[$m]}" = nofloating ]; then ok=$(grep -q "^STAGECHECK" "qc/stage-fixture/$m.log" && ! grep -q "^FAIL floating " "qc/stage-fixture/$m.log" && echo 1 || echo 0)      # its jump into the air stays a finding
  elif [ "${RULE[$m]}" = nolean ]; then ok=$(grep -q "^STAGECHECK" "qc/stage-fixture/$m.log" && ! grep -q "^FAIL lean " "qc/stage-fixture/$m.log" && echo 1 || echo 0)      # how B gets there is not the question
  else ok=$([ $rc -ne 0 ] && grep -q "^FAIL ${RULE[$m]} " "qc/stage-fixture/$m.log" && echo 1 || echo 0); fi
  extra=$(grep "^FAIL" "qc/stage-fixture/$m.log" | awk '{print $2}' | sort | uniq -c | tr '\n' ' ')
  if [ "$ok" = 1 ]; then echo "ok   $m (expects ${RULE[$m]}) · findings: ${extra:-none}"; else echo "FAIL $m (expects ${RULE[$m]}) · findings: ${extra:-none} · log qc/stage-fixture/$m.log"; bad=1; fi
done
rm -f "$EP/lines.json" qc/stage-fixture/intended.json
exit $bad
