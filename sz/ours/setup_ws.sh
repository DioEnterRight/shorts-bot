#!/usr/bin/env bash
# Build the channel workspace sz/ws/ from the shipped pack (sz/pack), the way the org-setup skill does (§2, §4, §5b):
# npm deps from the committed lock, the GPU test page under tools/test-render/, then install-engine.mjs and the caption font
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
node "$SKILLS/org-setup/scripts/install-engine.mjs"
bash "$ROOT/sz/ours/ci/caption_font.sh"
# The doctor exits 1 on a MISSING line; its table is the record either way.
node "$SKILLS/org-setup/scripts/doctor.mjs" || echo "doctor: at least one MISSING line (see the table above)"
