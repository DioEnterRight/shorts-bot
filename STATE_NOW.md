# STATE_NOW — 2026-12-03. Short. Overwrite freely.
Read with: INSTRUCTIONS.md, LEDGER.md, HANDOFF.md (this branch: claude-state).

## Live (all pushed to main, CI green)
- shorts-bot: render farm, Hindi niche from Hindi skill, blueprint rules in director, Gemini Puck voice (edge fallback), 10 videos/day.
- FlatFrameDocs: Gemini Puck voice, expired-IG-token fail-fast, short scripts -> full rewrite.
- roblox-stories-bot: ding bug fixed, Gemini Puck voice, strict EN/HI slots, make_ahead 3, render timeout 200.

## Verified
- Render farm WORKS: Make test 46933073714 SUCCESS. Preview 1809 frames / 3 jobs = 16.8 min; final 1080x1920 / 6 jobs
  = 27.4 min (was >60 -> toon2d). Video finished with the kit look.

## Open loops
- [claude] watch next real Make runs: storyboard "kit" (not toon2d) in data/history.json, voice_engine gemini/edge.
- [claude] watch Gemini quota: shorts-bot 10/day + FFD 8 + roblox 8 share ~10 free req/day -> many edge fallbacks expected. Log line "Gemini TTS failed ... 429".
- [claude] FFD: skit A/B voices all Puck under Gemini (was 2 edge voices). Option: Gemini multi-speaker in the same 1 request.
- [claude] roblox Hindi scripts fail Latin-letter check -> offline bank. Fix prompt.
- [claude] 3D gaps: 13_REFERENCE_BLUEPRINT.md §10 (ocean G1, particles G3 first). One at a time, test render each.
- [user] FFD Instagram token (never-expiring Page token) via `python tools/add_tokens.py`; post 3 waiting FFD videos by hand.
- [user] claude-mem setup: `npx claude-mem install --setup browser` (local PC only).
- [user decision] Hindi video length (skill refs 85-128 s vs kit 45-65 s).
- token-optimizer plugin never installed (network); licence non-commercial.
