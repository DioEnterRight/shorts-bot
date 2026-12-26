#!/usr/bin/env bash
# Build the channel workspace sz/ws/ from the shipped pack (sz/pack), the way the org-setup skill does (§2, §4, §5b):
# npm deps from the committed lock, the GPU test page under tools/test-render/, then install-engine.mjs --font
# (engine/, tools/, look_pack/ + the Montserrat caption font, SIL OFL). Safe to run again: an existing engine/ is kept.
# Ends with the org-setup doctor (its report goes to sz/ws/qc/doctor_report.md). Used on the PC and in CI.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SKILLS="$ROOT/sz/pack/plugin/skills"
cd "$ROOT/sz/ws"
# On the owner's PC the worktrees share one install (exit 2 = no shared store here: CI, cloud, Linux).
if node "$ROOT/tools/link_node_modules.mjs" sz; then :; elif [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
mkdir -p tools
cp -R "$SKILLS/org-setup/scripts/test-render" tools/
# the font server answers 503 now and then: wait and ask again
for k in 1 2 3 4 5; do node "$SKILLS/org-setup/scripts/install-engine.mjs" --font && break; [ "$k" = 5 ] && exit 1; sleep $((k * 15)); done
# The doctor exits 1 on a MISSING line; its table is the record either way.
node "$SKILLS/org-setup/scripts/doctor.mjs" || echo "doctor: at least one MISSING line (see the table above)"
