# STATE_NOW — 2026-12-03 (overnight cloud run, + morning round). Short. Overwrite freely.
Read with: INSTRUCTIONS.md, LEDGER.md, HANDOFF.md. Owner merged claude-state into main (#54/#55): state files live on both; bot Claude calls skip .claude toolkit (BOT_ISOLATION).

## Live (pushed to main, CI green — see HANDOFF for SHAs)
- shorts-bot: kit ocean (G1), particles rain/snow/dust/steam (G3) + plan beat `weather`, window shafts + sky rays (G4),
  top-down prop inserts (G5), all §10 gaps G1-G11 + polish + Kenney Graveyard/Pirate packs, Make self-chain + Post `scheduled`
  dispatch, Claude-limit handling, Checks skip claude-state*. 10 videos/day.
- VERIFIED 06:40 UTC 12-03: test Make 47046238198 on 336ffaa (final kit code) SUCCESS: gates PASS, farm 3+6 chunks, QC, final.mp4 60.8s.
  Sweep 06:00 UTC: shorts-bot 163 + slow gates, roblox 67, FFD 138; pyflakes, actionlint, tsc, npm audit, pip-audit clean (3 repos).
- roblox: Hindi Latin-leftover auto-fix (CEO/AI/50k), missed-slot issue date, terser advisory, Make chain, Post `scheduled`.
- FFD: judge accepts brand captions, rejected topics stay out of bank, late_minutes 150, skit A/B edge voices (Kokoro when
  edge down) next to Gemini Puck narrator, Make chain.

## Watch first (morning)
- CLAUDE WEEKLY LIMIT hit on the bot's account (CLAUDE_CODE_OAUTH_TOKEN): resets Dec 7, 2am UTC. Until then shorts-bot writes/directs
  with free models (quality drops). Pipeline now names it in the log, skips Claude for the rest of the run, opens one issue.
  Measured: 6-7 Claude calls (~$0.55-0.81 equiv) per kit video; ~28 videos used the week by Wed -> ~4 Claude videos/day fit.
  Decided overnight: keep 10/day unchanged (pipeline already falls back to free models; no live-schedule change). Owner may set 4/day.
- GitHub cron: dead on ALL 3 repos from ~16:51 UTC 12-02 (still dead 08:49 UTC 12-03, 16 h; 2nd gap in 2 days). Check `gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=5&event=schedule"`.
  If still dead: nothing posts. Options for user: wait; or allow a cron stand-in (Claude dispatching `post-video.yml -f scheduled=true`
  + `make-video.yml -f chain=true -f test=false`) — auto-mode blocked Claude from doing it unasked.
- Real Make 46947398893 (dispatched 19:06 UTC, test=false, commit 47bbe9d): Make 46947398893 SUCCESS (19:06-21:03 UTC): kit storyboard via farm (preview 3 jobs x 2 versions 20+12 min, final 6 jobs 36 min), Gemini Puck voice 45.1 s (1 request), music -23.7 dB, queued 20261203-003903-en-term-deposits 'Why Banks Pay You To Wait'. BUT Claude: 'You've hit your weekly limit · resets Dec 7, 2am (UTC)' -> free models wrote + directed, judge capped 4.0 (M06 M13 M15 M28 M59).
- Local full offline E2E (tests/test_render.py slow): Local full offline E2E: plan, gates, preview, judge passed; final CPU render stopped after 54 min (slow single process). Production path proven on Actions (Make 46947398893).
- data/history.json: storyboard "kit", voice_engine gemini/edge.

## Open loops
- [claude] Blueprint §10 complete (G1-G11 + polish + Kenney Graveyard/Pirate packs). Next visual work = new ideas, not gaps.
  Brief EN 39.93k/40k: trim 11_MISTAKES / 09_PLAN_FORMAT before adding plan text.
- [claude] Gemini quota ~10/day shared by 26 videos/day -> most fall to edge. Watch "Gemini TTS failed ... 429".
- [user] FFD IG Page token (never-expiring) via `python tools/add_tokens.py`; post 3 waiting FFD videos by hand.
- [user] claude-mem setup (PC). Plugins (watch, emil, founder-skill, unslop-design, marketing-skills, ui-ux-pro-max) now declared on claude-state. [user decision] Hindi video length (skill 85-128 s vs kit 45-65 s).
- [user] FFD fallback host litterbox.catbox.moe dead (HTTP 412) — harmless middle fallback; remove if wanted.
