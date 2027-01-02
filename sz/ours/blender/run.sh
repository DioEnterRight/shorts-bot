#!/usr/bin/env bash
# run.sh <model> [folder]: headless Blender runs sz/ours/blender/<model>.py, which writes its mesh pack beside the module in sz/ours/lib/en/props/
D="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="$(cd "$D/../../.." && pwd -W 2>/dev/null || pwd)"; source "$R/.claude/skills/animated-shorts-kit/blender/bench/env.sh"
L=/tmp/sz_blender_turn; until mkdir "$L" 2>/dev/null; do q=$(cat "$L/pid" 2>/dev/null); [ -n "$q" ] && ! kill -0 "$q" 2>/dev/null && { rm -f "$L/pid"; rmdir "$L" 2>/dev/null; continue; }; sleep 2; done   # one Blender at a time: RAM is short
echo $$ > "$L/pid"; trap 'rm -f "$L/pid"; rmdir "$L"' EXIT
blender_bg 600 --python-exit-code 1 --python-expr "import sys; sys.path.insert(0, r'$R/sz/ours/blender')" -P "$R/sz/ours/blender/$1.py" -- "${2:-$R/sz/ours/lib/en/props}" 2>&1 | grep -E "PACK|Error|error|Traceback|line [0-9]+" ; exit "${PIPESTATUS[0]}"
