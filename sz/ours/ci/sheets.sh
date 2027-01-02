#!/usr/bin/env bash
# sheets.sh: pictures and checks of our models on a GitHub runner, without touching this checkout's branch or index.
#   bash sz/ours/ci/sheets.sh <lane> "<name> <page> <stills> <scale> [check]" ["<line 2>" ...]     push, wait, fetch into sz/ws/qc/sheets/<name>/ (about 5 minutes)
#   a line "door <id> rough|mid" draws that stage of the full-model test there and puts its evidence into sz/ours/models/proof/<id>/door/<stage>/
#   one line "door <id> final" alone: the whole film in four parts, joined there (model-final.yml; hours; SPANS_AT_ONCE=1..4 machines)
#   a line "round <id> <n> [stills]" does one measured round there: proof/<id>/r<n>/, full-size stills and the GLB in sz/ws/qc/ex-models/<id>/
#   bash sz/ours/ci/sheets.sh <lane> fetch                                                       wait for and fetch the lane's last run again
# The pushed branch wip/model-sheets-<lane> is origin/main plus the files listed in PUT (as they stand on disk): nothing else of this checkout leaves the PC. Never a force push.
set -euo pipefail
T=$(cygpath -m "$(mktemp -d)"); trap 'rm -rf "$T"' EXIT   # all temporary files of this run; gone when it ends
export MSYS_NO_PATHCONV=1; R=DioEnterRight/shorts-bot; cd "$(git rev-parse --show-toplevel)"; lane=$1; shift; br=wip/model-sheets-$lane; keep=sz/ws/qc/sheets/.$lane; mkdir -p sz/ws/qc/sheets
if [ "$1" != fetch ]; then
  t=$T/a; mkdir -p "$t"; printf '%s\n' "$@" > "$t/list"; export GIT_INDEX_FILE=$t/index; git read-tree origin/main
  put(){ git update-index --add --cacheinfo "100644,$(git hash-object -w --path "$2" "$1"),$2"; }
  # a long final alone in its run may be drawn in parts side by side: SPANS_AT_ONCE=4 bash sheets.sh <lane> "door <id> final" (not tried on a runner yet)
  w=sz/ours/ci/model-sheets.yml; case "${SPANS_AT_ONCE:+$*}" in "door "*" final") w=$t/final.yml; sed "s/max-parallel: 1/max-parallel: $SPANS_AT_ONCE/" sz/ours/ci/model-final.yml > "$w";; esac
  # all at once: one git call for hundreds of files (one call a file took ten minutes, 26 December)
  many(){ cat > "$t/names"; [ -s "$t/names" ] || return 0; git hash-object -w --stdin-paths < "$t/names" > "$t/shas"; paste -d ' ' "$t/shas" "$t/names" | sed 's/^\([0-9a-f]*\) /100644 \1\t/' | git update-index --add --index-info; }
  put "$w" .github/workflows/model-sheets.yml; put sz/ours/ci/model_sheet.sh sz/ours/ci/model_sheet.sh; put "$t/list" sz/ours/tests/model_sheets.txt
  for f in sz/ours/lib/*.js sz/ours/lib/en/props/*.js sz/ours/lib/hi/props/*.js sz/ours/lib/en/sets/*.js sz/ours/lib/hi/sets/*.js sz/ours/lib/tex/*.jpg sz/ours/tools/{add-ours,opencheck,walkcheck,patient}.mjs sz/ws/package.json sz/ws/package-lock.json; do [ -f "$f" ] && echo "$f"; done | many
  # the full-model test needs its own tools, the director and the library table
  if printf '%s\n' "$@" | grep -Eq '^(door|round|hands) '; then for f in sz/ours/tests/stage_fixture.sh sz/ours/tests/stage_fixture/{film.js,timeline.json} pipeline/*.py sz/__init__.py sz/ours/__init__.py sz/ours/tools/*.{py,mjs} sz/ours/tests/lib_test/{film.js,timeline.json} sz/ours/tests/lib_test/sets/*.js sz/ours/models/INDEX.json; do [ -f "$f" ] && echo "$f"; done | many; fi
  par=$(git ls-remote origin "refs/heads/$br" | cut -f1); [ -n "$par" ] && git fetch -q origin "$br" || par=$(git rev-parse origin/main)
  sha=$(git commit-tree "$(git write-tree)" -p "$par" -m "Model sheets: $lane

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"); unset GIT_INDEX_FILE
  [ -n "${DRY:-}" ] && { echo "$sha"; exit 0; }
  # all sessions share 20 GitHub slots; ours wait only while 15 runs of any kind are going (Dio, 26 December: the old limit of 4 is over)
  for _ in $(seq 1 30); do n=$(gh run list -R $R -L 60 --json status -q '[.[]|select(.status!="completed")]|length' 2>/dev/null || echo 15); [ "$n" -lt 15 ] && break; sleep 15; done; [ "$n" -lt 15 ] || { echo "15 runs still going: start again later"; exit 3; }
  git push -q origin "$sha:refs/heads/$br"; echo "$sha" > "$keep"; echo "pushed $br $sha"
fi
sha=$(cat "$keep"); id=""
for _ in $(seq 1 20); do id=$(gh run list -R $R -w "Model sheets" -c "$sha" -L 1 --json databaseId -q '.[0].databaseId' 2>/dev/null || true); [ -n "$id" ] && break; sleep 6; done
[ -n "$id" ] || { echo "no run found for $sha"; exit 1; }
for _ in $(seq 1 24); do st=$(gh run view "$id" -R $R --json status,conclusion -q '.status+" "+.conclusion' 2>/dev/null || true); case $st in completed*) break;; esac; sleep 20; done
case $st in completed*) ;; *) echo "still $st: run 'bash sz/ours/ci/sheets.sh $lane fetch' again"; exit 3;; esac
t=$T/b; mkdir -p "$t"; gh run download "$id" -R $R -n sheets -D "$t"; cp -r "$t"/. sz/ws/qc/sheets/; for d in "$t"/hands_*/; do [ -d "$d/stage" ] || continue; n=$(basename "$d"); q=sz/ours/models/proof/${n#hands_}/hands; mkdir -p "$q"; cp -r "$d/stage"/. "$q/"; done; for d in "$t"/door_*/; do [ -f "$d/stage/evidence.json" ] || continue; n=$(basename "$d"); n=${n#door_}; s=${n##*_}; i=${n%_*}; q=sz/ours/models/proof/$i; rm -rf "$q/door/$s"; mkdir -p "$q/door"; cp -r "$d/stage" "$q/door/$s"; cp "$d"/{open,walk}.json "$q/"; echo "$i $s: evidence fetched"; done; for d in "$t"/round_*/; do [ -f "$d/stage/spec.json" ] || continue; n=$(basename "$d"); n=${n#round_}; s=${n##*_}; i=${n%_*}; q=sz/ours/models/proof/$i; w=sz/ws/qc/ex-models/$i; rm -rf "$q/r$s" "$w/r$s"; mkdir -p "$q" "$w"; cp -r "$d/stage" "$q/r$s"; cp -r "$d/full" "$w/r$s"; cp "$d/full/$i.glb" "$w/$i.glb"; echo "$i r$s: round fetched"; done; echo "run $id: $st"; for d in "$t"/*/; do n=$(basename "$d"); echo "sz/ws/qc/sheets/$n/sheet.jpg  $(grep -h 'CHECK: ' "$d"/*.log 2>/dev/null | tr '\n' ' ')"; done
