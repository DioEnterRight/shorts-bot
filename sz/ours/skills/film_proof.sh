#!/usr/bin/env bash
# One whole short with the Claude English skill, on a machine without a graphics card: Claude knows only the skill folder, this file is the buyer. The processor needs minutes for one
# picture of a real final, so here every film is drawn SMALL (.2 of the size, 10 pictures a second): it proves the steps, the judges, the sound and the package, not the final picture's quality.
#   film_proof.sh <skill folder> <studio folder> <result folder>
set -euo pipefail
SKILL=$1; HOME_=$2; OUT=$3; mkdir -p "$OUT"; cd "$HOME_"
python3 - <<'PY'
from pathlib import Path
p = Path("studio.py"); s = p.read_text(encoding="utf-8")
a = 'must("node", "../ours/gpu/render_gpu.mjs", page(ep), "--q", q,'
assert s.count(a) == 1
p.write_text(s.replace(a, 'must("node", "../ours/gpu/render_gpu.mjs", page(ep), "--fps", "10", "--q", "s=.2",').replace('"-crf", "15",', '"-r", "30", "-crf", "15",'), encoding="utf-8")
PY
export CLAUDE_CODE_DISABLE_CLAUDE_MDS=1 CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 BASH_DEFAULT_TIMEOUT_MS=7000000 BASH_MAX_TIMEOUT_MS=14000000
HOW=(--model claude-sonnet-5-6 --effort high --strict-mcp-config --disable-slash-commands --setting-sources "" --permission-mode acceptEdits
 --tools "Read,Write,Edit,Glob,Grep,Bash,WebSearch,Agent" --allowedTools "Bash(python studio.py:*)" "Bash(python3 studio.py:*)" "Bash(ls:*)" "Bash(node --check:*)" WebSearch Read Write Edit Glob Grep Agent)
# a wrong switch or a missing login shows here in a minute, not after hours
claude -p "Run: python studio.py check. Then answer with the one word READY." "${HOW[@]}" --max-turns 5 | tee "$OUT/ready.txt"; grep -q READY "$OUT/ready.txt"
claude -p "Read $SKILL/SKILL.md and follow it to the end. The setup is done: you stand in the studio folder. I am the buyer; my answers in advance.
Topic: my own made-up story: a clock maker stops his own big clock every day at noon, and nobody in the small town knows why. Language English. Style: surprise me. Mood: funny, sly. Voice: the one you suggest. Pin nothing on me that I did not say.
When you would show me the script, the look picture or the final and its judge has passed it, my answer is: \"yes, go on\". I cannot listen to anything here.
This machine has no graphics card, so everything is drawn small and slowly: run every command in the foreground and wait, a draw can take two hours. Build with what the library has wherever you can.
Go on until the package step is done. Use only this skill. Say little. At the end write PROOF_NOTES.md: every place where the skill was unclear, wrong or slow, one line each." \
 "${HOW[@]}" \
 --max-turns 600 --output-format json > "$OUT/claude.json" 2> "$OUT/claude.err" || echo "claude ended with $?"
cp -r PROOF_NOTES.md OUTPUT "$OUT/" 2>/dev/null || true
for d in org/ws/episodes org/ws/qc; do mkdir -p "$OUT/$d"; (cd "$d" && find . -type f \( -name '*.json' -o -name '*.md' -o -name 'film.js' -o -name '*.jsonl' -o -name 'frame.jpg' \) -not -path '*/node_modules/*' -exec cp --parents {} "$OUT/$d/" \;); done
python3 studio.py next "$(ls org/ws/episodes | head -1)" | tee "$OUT/next.txt"
grep -q "is finished" "$OUT/next.txt"
