# Channel: Cons & Coins

The channel keeps its own name, end card and signature; never the SEGMENT ZERO name or logo.
Niche, look, narrator, captions and signature live in the bot (`config.yaml`, `NICHE.md`, the kit skill); later
prompts fill those sections here when the Segment Zero engine takes over the picture.

## Setup
- Date: 2026-12-12   OS: Windows 11 (build 26300, x64)   Claude plan: owner's (bot runs headless on GitHub Actions)
- Engine: Segment Zero style 1.2.0 public edition (`sz/pack`), installed by `sz/ours/setup_ws.sh` (install-engine --font)
- GPU (test render, PC): ANGLE (Intel UHD Graphics 0x9BC4, Direct3D11)   seconds per frame (test, s=1): 0.095
- Demo shot (PC, 139 frames): preview s=1 → 0.461 s/frame; final s=2&mb=6&mbmax=32&sh=.7 → 8.740 s/frame
  (5 one-second chunks, 25.6 min wall); a 60 s film ≈ 4.4 h of final render on this PC
- CI (ubuntu-24.04, no GPU): Chrome through `sz/ours/ci/chrome.sh` (SwiftShader), 1 s of the demo at s=1 per PR
  (`.github/workflows/sz-demo.yml`, seconds per frame in the step summary)
- Caption font: Montserrat (SIL OFL), downloaded by install-engine --font from the Google Fonts repository
- Voice: Gemini TTS (owner decision), edge-tts tail on quota — not the pack's ElevenLabs connector
- Images: Gemini images (owner key) within the free daily quota, look targets only
- Music/SFX: free libraries with commercial licences (researched in the sound prompt) — not Epidemic
- Auto-upload: the bot's own pipeline (`pipeline/`), not sz-publish's API module
- Guide for Claude: ../ours/CONTINUITY.md (every rule of the pack as a check: sz/ours/tools/sz_rules.py; staging: stagecheck.mjs)
- Accepted warnings: no workspace `.venv` (audio tools come with the voice/sound prompt); no Remotion `studio/`
  (the engine draws the post layer itself; the bot's kit has its own Remotion); no guide file (no guide tier)

## Decisions (dated)
- 2026-12-12 Pack lives in shorts-bot `sz/` (public edition); our work in `sz/ours/`; `sz/pack` is never edited.
- 2026-12-13 Every Segment Zero rule is a machine check (sz/ours/tools/sz_rules.py, stage by stage); the gates are written only by it (auto-pass + hashes), the full render refuses without Gate B. Owner's notes on train-robbery made into the staging check (stagecheck.mjs).
