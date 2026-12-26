#!/usr/bin/env bash
# second_maker.sh: everything a second model maker (ChatGPT, a helper) needs beside the library session, in one command each. Run from the maker's OWN worktree. Rules: sz/ours/models/new/README.md
#   entry <id>            puts sz/ours/models/new/<id>.json into this worktree's INDEX.json (never committed from here: the library session does that)
#   shape <id> [en|hi]    headless Blender runs sz/ours/blender/<id>.py -> props/<id>_mesh.js beside the module (about 20 to 100 s)
#   check <id>            open check and walk check on this PC, no picture (2 to 5 minutes); every FAIL line is printed
#   round <id> <n>        measured round n on GitHub (5 to 15 minutes): pictures, size, triangles, open and walk check
#   look <id> <n>         joins the round's full-size pictures and prints the path: OPEN IT
#   place <id>            is the film's place right? one still, through the card queue (about 1 minute)
#   films <id>            rough and mid of the test film on GitHub, one job each (5 to 20 minutes)
#   share <id> "<words>"  commits only this model's files, takes in the others' work, pushes. Never forces.
#   ready <id>            writes the model into sz/ours/models/new/READY.md and shares it: the library session judges and saves
set -uo pipefail
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"; cd "$R"; BR=wip/lib-en-lead; NEW=sz/ours/models/new; what=${1:?which command}; id=${2:?which model}; lane=c-${id//_/-}; TURN=${RENDER_TURN:-$HOME/shorts-bot-local/tools/render_turn.sh}
case "$(git rev-parse --abbrev-ref HEAD)" in main|$BR) echo "this is not your own worktree: work in a worktree of your own"; exit 2;; esac
[ -f $NEW/$id.json ] || [ "$what" = shape ] || { echo "first write $NEW/$id.json"; exit 2; }
entry(){ python - "$NEW"/*.json <<'P'
import json,sys
p='sz/ours/models/INDEX.json'; raw=open(p,encoding='utf8',newline='').read(); I=json.loads(raw); at={e['id']:k for k,e in enumerate(I['entries'])}
need={'id','what','type','module','episode_path','demo','tags','target_m','source','licence','proof','facts','needs','film'}
for f in sys.argv[1:]:
    e=json.load(open(f,encoding='utf8')); miss=need-set(e)
    if miss: sys.exit(f'{f}: missing {sorted(miss)}')
    e.setdefault('glb',None); e.setdefault('grips',[])
    if e['id'] in at:
        if I['entries'][at[e['id']]].get('glb'): continue   # saved: the library's own entry stands
        I['entries'][at[e['id']]]=e
    else: at[e['id']]=len(I['entries']); I['entries'].append(e)
s=json.dumps(I,indent=1,ensure_ascii=False)+'\n'; open(p,'w',encoding='utf8',newline='').write(s.replace('\n','\r\n') if '\r\n' in raw else s); print('entries in place')
P
}
lang(){ python -c "import json;print('hi' if '/hi/' in json.load(open('$NEW/$id.json',encoding='utf8'))['module'] else 'en')"; }
files(){ ls -d sz/ours/blender/${id}_*.py sz/ours/blender/$id.py sz/ours/lib/en/props/$id.js sz/ours/lib/en/props/${id}_*.js sz/ours/lib/hi/props/$id.js sz/ours/lib/hi/props/${id}_*.js sz/ours/models/proof/$id $NEW/$id.json 2>/dev/null; }
fetch(){ for _ in $(seq 30); do o=$(bash sz/ours/ci/sheets.sh "$1" fetch 2>&1 | grep -v ^warn); echo "$o" | grep -q "^run .*completed" && break; sleep 20; done; echo "$o" | tail -5; }
send(){ local l=$1; shift; for _ in $(seq 60); do o=$(bash sz/ours/ci/sheets.sh "$l" "$@" 2>&1 | grep -v ^warn); echo "$o" | grep -q "^pushed" && break; echo "waiting for a free place on GitHub"; sleep 60; done; echo "$o" | grep -q "^run .*completed" && echo "$o" | tail -5 || fetch "$l"; }
case $what in
  entry) entry;;
  shape) l=${3:-$(lang)}; bash sz/ours/blender/run.sh $id "$(pwd -W)/sz/ours/lib/$l/props" | grep -E "PACK .*_mesh|rror";;
  check) entry; python sz/ours/tools/model_lib.py open $id 2>&1 | grep -E "FAIL|CHECK|rror" | cut -c1-600; python sz/ours/tools/model_lib.py walk $id 2>&1 | grep -E "FAIL|CHECK|rror" | cut -c1-600;;
  round) entry; send $lane "round $id ${3:?which round} ${4:-0,1,2,3}" "${id}_c props/$id 0 .5 check"; python -c "
import json;d=json.load(open('sz/ours/models/proof/$id/r$3/spec.json',encoding='utf8'));print('spec','ok' if d['ok'] else 'FAIL',d['size'],d['triangles'],[r['detail'] for r in d['rows'] if not r['ok']])"; grep -hE "FAIL|CHECK" sz/ws/qc/sheets/${id}_c/open.log sz/ws/qc/sheets/${id}_c/walk.log | cut -c1-500;;
  look) python - $id ${3:?which round} <<'P'
import glob,os,sys
from PIL import Image
i,n=sys.argv[1:3]; L=sorted(glob.glob(f'sz/ws/qc/ex-models/{i}/r{n}/t*.jpg')) or sorted(glob.glob(f'sz/ours/models/proof/{i}/r{n}/t*.jpg')); I=[Image.open(f).convert('RGB') for f in L]; h=1280; I=[x.resize((round(x.width*h/x.height),h)) for x in I]
W=Image.new('RGB',(sum(x.width for x in I),h)); x=0
for q in I: W.paste(q,(x,0)); x+=q.width
o=f'sz/ws/qc/look_{i}_r{n}.jpg'; W.save(o,quality=90); print('open this picture at full size:',os.path.abspath(o))
P
  ;;
  place) entry; bash $TURN python sz/ours/tools/place_check.py $id;;
  films) entry; send $lane-r "door $id rough" & sleep 40; send $lane-m "door $id mid"; wait; for s in rough mid; do python -c "
import json;d=json.load(open('sz/ours/models/proof/$id/door/$s/evidence.json',encoding='utf8'));print('$s',{k:d.get(k) for k in ('opencheck','walkcheck','stagecheck')})" 2>/dev/null || echo "$s: no evidence, read sz/ws/qc/sheets/door_${id}_$s/door.log"; done;;
  share|ready) if [ $what = ready ]; then grep -q "^- $id " $NEW/READY.md 2>/dev/null || echo "- $id  ready for the judge, $(date '+%d %B %H:%M')" >> $NEW/READY.md; fi
    git checkout -q -- sz/ours/models/INDEX.json; git add $(files); [ $what = ready ] && git add $NEW/READY.md
    git commit -qm "${3:-$id: ready for the judge}" -m "Made-by: ${MAKER:-second maker}" || echo "nothing new to commit"; git diff --quiet || { echo "other changed files stand here, not yours to commit:"; git diff --name-only | head; exit 2; }
    for _ in 1 2 3; do git pull -q --rebase origin $BR && git push -q origin HEAD:$BR && ok=1 && break; sleep 5; done; [ -n "${ok:-}" ] && { echo "shared: $(git log --oneline -1)"; entry; } || { git rebase --abort 2>/dev/null; echo "NOT shared: read the message above, never force"; exit 1; };;
  *) sed -n 2,12p "$0"; exit 2;;
esac
