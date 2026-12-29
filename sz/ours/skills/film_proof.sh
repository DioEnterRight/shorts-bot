#!/usr/bin/env bash
# One whole short with the Claude English skill, on a machine without a graphics card: Claude knows only the skill folder, this file is the buyer. The processor needs minutes for one
# picture of a real final, so here every film is drawn SMALL (.2 of the size, 10 pictures a second): it proves the steps, the judges, the sound and the package, not the final picture's quality.
# Claude works in sittings of up to 150 turns; each new one knows only the skill and the studio folder, like a buyer who comes back the next day. When the plan's usage limit stops it, the state is packed and the job
# ends as PAUSED (exit 75); a later run with "resume": <run id> in proofs.json goes on from there (the state lies in STATE_DIR).
#   film_proof.sh <skill folder> <studio folder> <result folder>
set -euo pipefail
SKILL=$1; HOME_=$2; OUT=$3; T_END=$((SECONDS + ${MINUTES:-300} * 60)); mkdir -p "$OUT"; cd "$HOME_"
if [ -f "${STATE_DIR:-/nowhere}/state.tgz" ]; then tar xzf "$STATE_DIR/state.tgz"
  python3 - "$SKILL" <<'PY'      # the tables of the library: this build's, with the film's own things in them
import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import setup
setup.bring({Path(n): Path(sys.argv[1]) / "studio" / n for n in setup.LISTS}, Path.cwd())
PY
  echo "goes on from the saved state"; fi
python3 - <<'PY'
from pathlib import Path
p = Path("studio.py"); s = p.read_text(encoding="utf-8")
a = 'must("node", "../ours/gpu/render_gpu.mjs", page(ep), "--q", q,'
assert s.count(a) == 1
p.write_text(s.replace(a, 'must("node", "../ours/gpu/render_gpu.mjs", page(ep), "--fps", "10", "--q", "s=.2",').replace('"-crf", "15",', '"-r", "30", "-crf", "15",'), encoding="utf-8")
PY
export CLAUDE_CODE_DISABLE_CLAUDE_MDS=1 CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 BASH_DEFAULT_TIMEOUT_MS=7000000 BASH_MAX_TIMEOUT_MS=14000000
HOW=(--model claude-sonnet-5-6 --effort high --strict-mcp-config --disable-slash-commands --setting-sources "" --permission-mode acceptEdits
 --tools "Read,Write,Edit,Glob,Grep,Bash,WebSearch,Agent" --allowedTools "Bash(python studio.py:*)" "Bash(python3 studio.py:*)" "Bash(ls:*)" "Bash(cd:*)" "Bash(cat:*)" "Bash(head:*)" "Bash(grep:*)" "Bash(node --check:*)" WebSearch Read Write Edit Glob Grep Agent)
# a wrong switch or a missing login shows here in a minute, not after hours
claude -p "Run: python studio.py check. Then answer with the one word READY." "${HOW[@]}" --max-turns 5 | tee "$OUT/ready.txt"; grep -q READY "$OUT/ready.txt"
BUYER="I am the buyer; my answers in advance.
Topic: my own made-up story: a clock maker stops his own big clock every day at noon, and nobody in the small town knows why. Language English. Style: surprise me. Mood: funny, sly. Voice: the one you suggest. Pin nothing on me that I did not say.
When you would show me the script, the look picture or the final and its judge has passed it, my answer is: \"yes, go on\". I cannot listen to anything here.
This machine has no graphics card, so everything is drawn small and slowly: run every command in the foreground and wait, a draw can take two hours. Build with what the library has wherever you can.
Go on until the package step is done. Use only this skill. Say little. Keep PROOF_NOTES.md: every place where the skill was unclear, wrong or slow, one line each."
video() { ls org/ws/episodes 2>/dev/null | head -1; }
finished() { local v; v=$(video); [ -n "$v" ] && python3 studio.py next "$v" > "$OUT/next.txt"; cat "$OUT/next.txt"; grep -q "is finished" "$OUT/next.txt"; }
end=1
for n in $(seq 1 12); do
  if finished; then end=0; break; fi
  left=$((T_END - SECONDS)); if [ $left -lt 1200 ]; then end=75; break; fi
  START="Read $SKILL/SKILL.md and follow it to the end. The setup is done: you stand in the studio folder."
  [ -z "$(video)" ] || START="Read $SKILL/SKILL.md. The video $(video) is begun: python studio.py next $(video) says where it stands. Go on from there to the end."
  k="$OUT/claude_$(date +%m%d_%H%M%S)"
  timeout "$left" claude -p "$START $BUYER" "${HOW[@]}" --max-turns 150 --output-format json > "$k.json" 2> "$k.err" || echo "sitting $n ended with $?"
  wait=$(python3 - "$k.json" <<'PY'
import datetime, json, re, sys
try:
    d = json.load(open(sys.argv[1], encoding="utf-8"))
except ValueError:
    print("no answer: time over", file=sys.stderr)
    sys.exit(print(99999))
print(f"SITTING {d.get('num_turns')} turns, {round((d.get('duration_ms') or 0) / 60000)} min, {round(d.get('total_cost_usd') or 0, 2)} dollars of quota, {len(d.get('permission_denials') or [])} refused: {str(d.get('result'))[-300:]}", file=sys.stderr)
if d.get("api_error_status") != 429:
    sys.exit(print(0))
m, now = re.search(r"resets (\d+)(?::(\d+))?(am|pm) \(UTC\)", str(d.get("result"))), datetime.datetime.now(datetime.timezone.utc)
at = now.replace(hour=int(m[1]) % 12 + 12 * (m[3] == "pm"), minute=int(m[2] or 0), second=0) if m else None
print(int((at - now).total_seconds() % 86400) + 120 if m else 99999)      # a limit that ends while this job still has time: wait for it
PY
)
  if [ "$wait" -gt $((T_END - SECONDS - 3600)) ]; then end=75; break; fi
  [ "$wait" = 0 ] || { echo "the usage limit ends in $((wait / 60)) minutes: waiting"; sleep "$wait"; }
done
OWN=$(python3 -c 'import json; print(*[e["path"] for e in json.load(open("org/ours/lib/INDEX.json"))["entries"] if e["id"].startswith("own:")])' 2>/dev/null || true)
tar czf "$OUT/state.tgz" --exclude=node_modules --exclude='*.part.mp4' $(ls -d org/ws/episodes org/ws/qc work OUTPUT PROOF_NOTES.md org/ours/variety_history.json last_videos.json org/ours/lib/INDEX.json org/ours/models/INDEX.json $OWN 2>/dev/null)
cp -r PROOF_NOTES.md OUTPUT "$OUT/" 2>/dev/null || true
# the log tells it too: who cannot open the artifact reads here what was unclear, what was refused and what every judge said
python3 - "$OUT" <<'PY' || true
import json, sys
from pathlib import Path
for p in sorted(Path(sys.argv[1]).glob("claude_*.json")):
    try:
        no = json.loads(p.read_text(encoding="utf-8")).get("permission_denials") or []
    except ValueError:
        continue
    for x in no:
        print("REFUSED", x.get("tool_name"), str((x.get("tool_input") or {}).get("command") or x.get("tool_input"))[:300].replace("\n", " / "))
for p in sorted(Path("org/ws/qc").glob("*/director_*.json")):
    d = json.loads(p.read_text(encoding="utf-8"))
    print("JUDGED", p.parent.name, p.stem[9:], d.get("verdict"), "by", d.get("judge"), *(f"\n   - {f.get('kind')} {f.get('where')}: {str(f.get('what'))[:300]}" for f in d.get("fixes") or []))
if (notes := Path("PROOF_NOTES.md")).exists():
    print("PROOF NOTES\n" + notes.read_text(encoding="utf-8")[:20000])
print("OUTPUT", *(f"{f.relative_to('OUTPUT')} {f.stat().st_size}" for f in sorted(Path("OUTPUT").rglob("*")) if f.is_file()), sep="\n   ")
PY
[ $end = 0 ] || finished > /dev/null || true      # where it stands now
[ $end = 0 ] || echo "PAUSED or not finished ($end): $(tail -1 "$OUT/next.txt" 2>/dev/null)"
exit $end
