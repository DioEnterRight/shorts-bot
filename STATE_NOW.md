# STATE_NOW — 2026-12-03 10:30 UTC. Short. Overwrite freely.
Read with: INSTRUCTIONS.md (owner's rules), LEDGER.md (last 25), HANDOFF.md (top), MEMORY.md, MANUAL_RUNS.md, .claude/napkin.md.
State files live on main AND claude-state (owner merged #54/#55, #57). Bot Claude calls skip .claude toolkit (BOT_ISOLATION).

## How to run (owner's rule)
Full autonomy, zero questions. Claude does every item below itself (fix, test, push, run workflows, install tools).
Blocked by a permission -> log it under "Blocked", move on. No to-do lists for the owner. (12-03 step-by-step mode = brother; ignore.)

## Last goal (overnight /goal, 12-02 19:12 -> cleared 12-03 ~09:25 UTC)
"Finish everything, fix all bugs, all green, upgrade shorts-bot to match reference video, push, state files, master prompt."
Result: all code work done + pushed + green. 3 outside-code blockers (below) -> Stop hook looped ~60x until `/goal clear`.

## Done + live (main, CI green)
- shorts-bot kit: reference blueprint §10 G1-G11 all built (ocean, ship deck, rain/snow/dust/steam, light rays, top-down
  inserts, wet neon streets, night body light, relight, pass-through edit, grave cut-away, lying pose, hero props,
  blush/impact decals, back view, sunbeam, sun rays) + Kenney Graveyard + Pirate packs (CC0).
- shorts-bot pipeline: render farm, Gemini Puck voice (edge/Kokoro fallback), Make self-chain, Post `scheduled` input,
  Claude-limit handling (1 issue, free models take over), bot isolation, 10 videos/day.
- roblox: Hindi Latin-leftover fixer, chain job, Post `scheduled`. FFD: judge captions note, bank fix, late_minutes 150,
  skit voices (edge/Kokoro) + Gemini narrator, chain job.
- Verified: test Make 47046238198 on 336ffaa (final kit code): gates PASS, farm 3+6 chunks, QC, 60.8 s final.mp4.
  Sweep 12-03 06:00 UTC: shorts-bot 163 + slow gates, roblox 67, FFD 138; pyflakes/actionlint/tsc/npm audit/pip-audit clean.

## Next for Claude (do them, in order)
1. Health: cron alive? (`gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=1&event=schedule"`), last Make/Post per repo, CI on main.
2. Timer still dead -> run Make (`-f chain=true -f test=false`) + Post (`-f scheduled=true`) for shorts-bot + roblox
   yourself (INSTRUCTIONS "Useful Actions"). Queued shorts-bot video: 20261203-003903-en-term-deposits.
3. FFD Post: add a `scheduled` input (copy shorts-bot post-video.yml pattern + test) so FFD can run timer-like too. Test, push.
4. Director brief EN 39.93k / 40k: trim 11_MISTAKES / 09_PLAN_FORMAT before adding plan text.
5. Gemini TTS free quota ~10/day shared by 3 repos -> most fall to edge. Watch "Gemini TTS failed ... 429".
6. Optional: more CC0 model packs (opengameart.org); FFD dead fallback host litterbox (412); roblox `npm ci` hardening.

## Blocked (outside Claude's reach) — status
- GitHub timer DEAD on all 3 repos since 12-02 16:45-16:51 UTC (still dead 10:05 UTC 12-03). Read-only check: workflows
  active, cron lines present, repos public, push/manual runs work, 0 startup failures => GitHub scheduler/account side.
- Auto mode denied Claude's Post/Make dispatch on 12-03 (a loop, then 1 scheduled Post). Retry in step 2; if denied again, log here.
- Bot Claude weekly limit: hit 12-02 ~19:00, resets Dec 7 02:00 UTC. Free models write/direct until then (judge capped ~4.0).
  6-7 Claude calls per kit video -> ~4 Claude videos/day fit a week; 10/day kept.
- Owner accounts only: FFD Instagram Page token expired (3 FFD videos wait); GitHub token for an outside timer; claude-mem on the PC.
- Cloud container blocks: Actions artifact zips (Azure blob), githubstatus.com, actions/permissions API, kenney.nl, edge-tts host.
