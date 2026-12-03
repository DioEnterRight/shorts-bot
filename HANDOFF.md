# HANDOFF — 2026-12-02/03 cloud session (overnight /goal). Owner's rule: full autonomy, zero questions (INSTRUCTIONS.md).
Plain-words story for the owner: MEMORY.md. Live status + all pending: STATE_NOW.md. Manual runs / dead timer: MANUAL_RUNS.md.

## Goal + result
- /goal (12-02 19:12 UTC): finish all repos, fix all bugs, all green, upgrade shorts-bot to the reference video, push, state, master prompt.
- Code side DONE + pushed + green (tables below). Not closable by code: GitHub timer dead, Claude weekly limit, Post dispatch
  denied by auto mode -> Stop hook looped until `/goal clear` (~09:25 UTC 12-03).

## Pushed tonight (all on main, CI green unless noted)
| repo | sha | what |
|---|---|---|
| shorts-bot | 9861764 | kit G1 toon ocean (`kits/places/ocean.tsx`), ship_deck real deck+hull, sea place calm water, ghat river |
| shorts-bot | e14f54b | channel MISTAKES.md copies synced |
| shorts-bot | 1b79f12 | Checks skip `claude-state*` pushes |
| shorts-bot | 9c48256 | kit G3 particles (`kits/places/fx.tsx`): storm rain, warm-room dust, steam emitters |
| shorts-bot | fe384e6 | Make self-chain while buffer short (input `chain`) |
| shorts-bot | ed1de0c | kit G4 window ray shafts + sky crepuscular rays; no-ink via ref callback |
| shorts-bot | 1e722d0 | day ocean greyer (S 0.79 -> 0.66, ref 0.64); G8 measured OK |
| shorts-bot | fb37e27 | engine gotchas -> 12_TOOLS.md (brief back under cap) |
| shorts-bot | fe5db20 | kit G5 top-down prop inserts (height <= 80 prop-only), EMPTY gate exempts held prop-only keys |
| shorts-bot | e1f606b | plan beat `weather` snow/rain/none (outdoor beats only) |
| shorts-bot | a6abd6b | Post `scheduled` dispatch (timer-like); Make nudges it; issue named by slot day |
| shorts-bot | 7bbd9a2 | CODE_README lists ocean.tsx / fx.tsx |
| shorts-bot | ec2b6cd | Claude usage limit named, skipped for rest of run, one issue; history keeps voice_engine + brain; chain counts NEW ids, dispatch warns |
| shorts-bot | daeb6ff | review: pier sea y -0.9, positive particle seeds, rain/snow fade <= wrap box |
| roblox | b15b7bc | Hindi writer auto-fixes CEO/AI/KPI/Q3/50k in voice text; Devanagari prompt examples |
| roblox | 7345316 | missed-slot issue date; terser 5.51.4 |
| roblox | 044d7dd | Make self-chain |
| roblox | 3cf0567 | start_freellmapi points to SETUP.md |
| roblox | d368af5 | Post `scheduled` dispatch; Make nudges it |
| roblox | 7b38425 | review: chain = own job (actions: write only there), NEW-id count; Hindi fixer only real acronyms + lakh/crore/million |
| roblox | 752adfd | chain job installs pyyaml without the token |
| FFD | 582fb69 | judge told brand captions intended; rejected topics not re-banked |
| FFD | 35eabb3 | late_minutes 170; plain numbers in fact feedback; SECURITY pin note |
| FFD | 9c79991 | Gemini: skit A/B keep own edge voices, levelled to Puck narrator |
| FFD | 1539dc3 | Make self-chain (job-scoped actions: write) |
| FFD | 66a7e8a | edge down -> whole skit on Kokoro, narrator stays Gemini |
| FFD | b8f1ac9 | review: chain = own job, NEW-id count, no token next to pip; late_minutes 150 (no 2 posts 10 min apart) |

## Verified
- Tests: shorts-bot 154 offline + slow kit gates; roblox 66; FFD 138. pyflakes clean (toon2d unused imports left: emergency engine).
  actionlint clean on changed workflows. npm audit 0 (kit, roblox after terser, FFD); pip-audit clean.
- Stills (Preview, swangle) checked by eye: ship deck + sea, sea place day/night/storm/golden, storm rain, kitchen dust + steam + window
  rays, top-down basket insert, snowy night sidewalk. Saturation: night sea 0.90, storm 0.72, night street 0.79, day sea 0.66.
- Make 46947398893 SUCCESS (19:06-21:03 UTC): kit storyboard via farm (preview 3 jobs x 2 versions 20+12 min, final 6 jobs 36 min), Gemini Puck voice 45.1 s (1 request), music -23.7 dB, queued 20261203-003903-en-term-deposits 'Why Banks Pay You To Wait'. BUT Claude: 'You've hit your weekly limit · resets Dec 7, 2am (UTC)' -> free models wrote + directed, judge capped 4.0 (M06 M13 M15 M28 M59).
- Local full offline E2E: plan, gates, preview, judge passed; final CPU render stopped after 54 min (slow single process). Production path proven on Actions (Make 46947398893).

## Morning round (2026-12-03)
| repo | sha | what |
|---|---|---|
| shorts-bot | 57e907f | G10 wet night streets (gloss + neon reflection streaks) |
| shorts-bot | defd7fa | bot Claude calls isolated from the owner's merged toolkit (#54/#55); main green again |
| shorts-bot | ccfe295 | G11 night body light on drawn characters |
| shorts-bot | a77b068 | G6 in-beat relight; G7 measured (no change) |
| shorts-bot | 9407905 | G9 lying pose + zzz (shared skeleton, gates agree) |
| shorts-bot | 09f2117 | G2 hero props built: pachinko, cubicle, vending machine, maneki-neko; varied gravestones |
| shorts-bot | c2ac17f | G6 pass-through edit + grave_section cut-away place |
| shorts-bot | 2fc12c3 | polish: blush, impact lines, 'away' back view, wall sunbeam, turning sun rays |
| shorts-bot | c2ce822 | Kenney Graveyard Kit (CC0) as graveyard set dressing |
| shorts-bot | 8d398af | Kenney Pirate Kit (CC0) on sea sets; sea boat is a 'ride' thing |
- Verified: Actions test Make 46971982427 (9553544) + 47046238198 (336ffaa, all tonight's kit code: gates PASS, farm 3+6 chunks, QC 60.8s final.mp4); local full-res segments for G10/G11.
- Environment "DioEnterRight bots" created (kenney.nl allowed, setup script installs libegl/libgl + deps; unproven until a fresh session).

## Review
- Independent review agent read every commit: nothing serious; its 8 findings fixed (chain count/isolation, pier waves, seeds, wrap pop,
  Hindi all-caps words, dispatch failure = warning, FFD late window).

## Stop-hook loop (2026-12-03 09:20 UTC)
- Blocker = the `/goal` condition: model-judged Stop check kept in the session (transcript `goal_status`), not a file. Wanted zero
  open items; 3 outside blockers -> ~60 blocked stops. Claude cannot edit or clear it; owner did `/goal clear`.
- File Stop hook `~/.claude/stop-hook-git-check.sh` (cloud env, via `~/.claude/launcher-settings.json`) is fine: exits 0 when
  `stop_hook_active` is true and when the tree is clean + pushed. Dry-run: active=true -> 0; clean -> 0; dirty + active=false -> 2.
- No Stop hook in the repo (`.claude/settings.json` = UserPromptSubmit only). `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP=20` set in the
  cloud container's `~/.claude/settings.json` only (default 8).

## After the goal (owner's brother drove a step-by-step session — not the owner's way)
- 7587c08 HANDOFF Kenney line fixed (both packs IN).
- Cron diagnosis (read-only): workflows active, cron lines present, repos public, push/dispatch runs work, 0 startup failures,
  all 3 repos stopped within 6 min -> GitHub scheduler/account side. Still dead 10:05 UTC 12-03.
- MANUAL_RUNS.md: phone Run workflow steps + cron-job.org stand-in with exact dispatch API calls. Not set up.
- State files rewritten + MEMORY.md; then rewritten again to the OWNER's rules (full autonomy, no owner to-do lists).

## Open (full list: STATE_NOW.md "Next for Claude" + "Blocked")
- Claude does next: health check; run Make/Post itself while the timer is dead (queued 20261203-003903-en-term-deposits);
  FFD Post `scheduled` input; trim director brief (EN 39.93k/40k); watch Gemini 429s.
- Blocked: GitHub timer (all 3 repos, GitHub side) | bot Claude limit to Dec 7 02:00 UTC | auto mode denied Post dispatch 12-03 |
  owner-account items (FFD IG token, outside-timer token, claude-mem on PC).
- Left on purpose: FFD dead fallback host (litterbox 412), roblox `npm ci` hardening, toon2d unused imports (emergency engine).

## How to test
- Local Windows (PowerShell): `$env:PYTHONUTF8='1'; python -m pytest -q -m "not slow"`. Local-only fails = no python3/ffprobe; CI = truth.
- Cloud: same + `apt-get install -y libegl1 libgl1` for toon2d tests. Slow kit gates: `npm ci` in kit `code/`, then `-m slow`.
- Kit stills (cloud): see INSTRUCTIONS.md "Cloud container notes".

## Next session: paste this (new LOCAL Claude Code session)
```
You are in my local clone C:\Users\Asus\shorts-bot (Windows, PowerShell). Full autonomy, zero questions: do everything you can
yourself (fix, test, commit, push, run workflows, install any skill/tool). Don't give me to-do lists. If a permission blocks
something, don't work around it: log it in STATE_NOW "Blocked" and continue. Talk caveman-short; work professional.
First: git switch main; git pull --rebase. Read INSTRUCTIONS.md, STATE_NOW.md, LEDGER.md (last 25 lines), HANDOFF.md (top),
MEMORY.md, MANUAL_RUNS.md, .claude/napkin.md. Head skill: .claude/skills/animated-shorts-kit/SKILL.md (read references/11_MISTAKES.md first).

Context (2026-12-03):
- Done + pushed + CI green: kit reference blueprint G1-G11 + polish + Kenney Graveyard/Pirate packs; render farm; Gemini Puck voice;
  Make self-chain; Post `scheduled` input (shorts-bot, roblox); Claude-limit handling; bot isolation. Test Make 47046238198 on
  336ffaa passed (60.8 s final.mp4). Sweep 12-03 06:00 UTC: shorts-bot 163 + slow gates, roblox 67, FFD 138, linters/audits clean.
- Blocked: GitHub timer dead on all 3 repos since 2026-12-02 16:45-16:51 UTC (GitHub side); bot Claude weekly limit until
  Dec 7 02:00 UTC (free models meanwhile; 10/day kept). 1 shorts-bot video queued (20261203-003903-en-term-deposits).

Do, in order, without asking:
1. Health per repo: cron alive? `gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=1&event=schedule" --jq '.workflow_runs[0].created_at'`;
   last Make + Post; latest push CI on main; failing logs -> fix real bugs test-first.
2. Timer still dead: `gh workflow run make-video.yml -R DioEnterRight/<repo> -f chain=true -f test=false` and
   `gh workflow run post-video.yml -R DioEnterRight/<repo> -f scheduled=true` for shorts-bot + roblox-stories-bot.
3. FlatFrameDocs post-video.yml: add a `scheduled` input (same pattern as shorts-bot), tests, push; then run it like step 2.
4. Verify: shorts-bot `$env:PYTHONUTF8='1'; python -m pytest -q -m "not slow"`; roblox + FFD `python -m pytest -q`; pyflakes,
   `npx tsc --noEmit`, `npm audit --omit=dev`, actionlint on changed workflows. Fix anything red.
5. Director brief under 40k (EN 39.93k) before any new plan text. Then more kit quality vs the reference videos.
6. Update STATE_NOW/LEDGER/HANDOFF/MEMORY (terse; MEMORY in plain words), push main, merge main into claude-state, push.
Rules: never commit data/; git pull --rebase before push; free models only in FFD + roblox; Claude only in shorts-bot;
minimal safe changes to the 3 live pipelines, test first. Other repos: C:\Users\Asus\roblox-stories-bot, C:\Users\Asus\FlatFrameDocs.
```

---
# (previous) HANDOFF — 2026-12-02 session

## Goal
User /goal: 9 directives across shorts-bot, FlatFrameDocs and roblox-stories-bot:
- Gemini TTS evaluation
- fix every repo
- Hindi niche routing
- reference-video blueprint, skill upgrades and 3D assets
- repair FlatFrameDocs
- optimisation
- regression tests
- storage cleanup
- anti-context-rot state files (CLAUDE.md, STATE_NOW.md, LEDGER.md, HANDOFF.md)

## Status
| Repo | State | Proof |
|---|---|---|
| shorts-bot | PASS, pushed (d5501f9); Checks green | `pytest -m "not slow"` (PowerShell, PYTHONUTF8=1, ffmpeg on PATH): 123 passed, 3 failed + 16 errors. All failures are from the Windows setup (`python3` exits 9009, no `ffprobe`), and the same tests fail on unchanged main. Two real regressions were found and fixed (brief-size cap, workflow rules). New tests: test_farm.py (4), test_niche_routes_by_language_skill. The render farm has not run on Actions yet. |
| FlatFrameDocs | PASS, pushed (0263c4b). Instagram fails until a new token is stored | 121 passed (was 116); +2 tests for the too-short rewrite. pyflakes, tsc and pip-audit clean. npm audit: 6 high -> 0. Root cause seen in the Actions logs: Graph error 190/463, expired token. |
| roblox-stories-bot | PASS, pushed (6d3cf67) | 51 passed, +1 strict-language test. The new tests failed before the fix and pass after. tsc, npm audit and pip-audit clean. A real plan.mjs and a stills render work. |
| Account | Actions scheduler gap on every repo from 2026-12-01 20:48 to 12-02 16:05 UTC; it resumed by itself | `gh run list` |

## Files
**shorts-bot**
- New:
  - `pipeline/farm.py`
  - `.github/workflows/render-chunks.yml`
  - `tests/test_farm.py`
  - `tools/tts_ab.py`
  - `.claude/skills/animated-shorts-kit/references/13_REFERENCE_BLUEPRINT.md`
  - `.github/workflows/tts-ab.yml` (manual voice test)
  - `STATE_NOW.md`, `LEDGER.md`, `HANDOFF.md` — local only, never committed (`.git/info/exclude`)
- Modified:
  - `pipeline/studio.py`, `pipeline/languages.py`, `pipeline/ideas.py`
  - `config.yaml`, `.github/workflows/make-video.yml`
  - kit `SKILL.md`, `channels/english/SKILL.md`, `channels/hindi/SKILL.md`
  - kit `code/package.json` + lockfile
  - `tests/test_script_and_language.py`, `tests/test_workflows_and_config.py`
  - `CLAUDE.md`, `.gitignore`

**FlatFrameDocs**
- `flatframe/instagram.py`, `flatframe/publish.py`, `tools/add_tokens.py`
- `engine/package.json` + lockfile
- `tests/test_publish.py`, `tests/test_repo.py`

**roblox-stories-bot** (new local clone at `C:\Users\Asus\roblox-stories-bot`)
- `pipeline/compiler.py`, `pipeline/llm.py`
- `engine/remotion/package.json` + lockfile
- `tests/test_branding.py`, `tests/test_llm.py`

**Code graph**
- `graphify-out/graph.json`, `graph.html`, `GRAPH_REPORT.md`: code structure only, 4999 nodes, gitignored.
- Rebuild with `python -m graphify update .`. Community labels need GEMINI_API_KEY.

**Global**
- `~/.claude/settings.json`: a "check skills first" hook that runs on every prompt (UserPromptSubmit), plus the plugins.
- `~/.claude/skills/*`
- Memory: `~/.claude/projects/C--Users-Asus/memory/`
- Desktop: `Memory-updated-2026-12-02.txt`

## Changes
**Kit render timeouts (shorts-bot)**
- Cause: the 1080x1920 final render on one runner took over 60 min (about 4x the ~20 min preview), so the kit fell back to toon2d.
- Fix:
  - On Actions, the preview renders as 3 parallel jobs and the final as 6.
  - The pieces are joined with ffmpeg without re-encoding, and the frame count is checked.
  - Renders are `--muted`, because sound.finish only takes the video stream.
- Switches:
  - It runs only when `RENDER_FARM=1`, which only the Make job sets. Checks and local runs never start one.
  - A chunk counts only once it has fully uploaded.
  - Render jobs install ffmpeg and the GL libraries the same way Make does.
  - It needs `actions: write`, which was added.

**Hindi niche routing**
- `languages.hi.skill` points at the Hindi channel skill.
- Hindi runs take three things from it:
  - the niche: its pitch, story and ledger sections
  - the language rules: Devanagari-only voice, Roman Hinglish on screen
  - the voices
- Script length still uses the config's `words_per_second`.
- This fixes a real conflict: the old `prompts/lang_hi.md` told writers to put English words in Latin letters, which the Hindi skill forbids.

**Reference blueprint**
- The 4 reference Shorts were measured. `13_REFERENCE_BLUEPRINT.md` holds 36 rules, a gap table and a CC0 asset list.
- The director brief now carries the part of the rules a shot plan controls: R4, R5, R11, R20, R22, R24, R34, R35.
- R9 (constant fast motion) is left out on purpose, because it fights the calm-motion spec. The brief is 39.4k characters, under the 40k cap.
- The blueprint is linked from the kit index and both channel skills; the Hindi skill takes only its visual rules.

**TTS**
- `tools/tts_ab.py` makes English, Hindi and Hinglish clips with edge and with Gemini (`gemini-3.1-flash-tts-preview`), and measures latency.
- `tts-ab.yml` runs it on Actions with the Google key from FREELLMAPI_KEYS. Run 46933069971 worked; clips are in
  `out/tts_ab_actions/`. Time to make each clip: EN edge 5.6 s / Gemini 5.5 s, HI 1.0 / 5.2, Hinglish 1.5 / 4.0.
- Not wired in: your listening decides. Gemini gives no word timings, which the captions need, so it would need an
  alignment step before it could be the main voice.

**User decisions (applied)**
- roblox: `render_timeout_minutes` 200, `make_ahead` 3, `strict_languages: true` (a slot never gets the other language).
- FlatFrameDocs: a script under `words_min` gets a full rewrite with a LENGTH target, not a line patch; the script
  prompt now says about 17-22 lines.

**npm advisory**
- ws <= 8.22.2 (GHSA-37g9-w4hg-h9qr) is fixed in all 3 repos by overriding `ws`.
- This is what failed Checks on shorts-bot dependabot PR #52.

**FlatFrameDocs:** an expired token is now detected, opens one clear issue, and a new token is checked before it is saved.

**roblox-stories-bot**
- The outro ding used the raw shot reference, so plan.mjs refused every model plan since commit 44a00bc. Fixed.
- A model that returns 404 is skipped for the rest of that video.

**Cleanup**
- Deleted: npm cache 3.1 GB, pip cache, about 730 MB of session temp clones and frames.
- Sent to the Recycle Bin: 3 old Nov-16 renders.
- Free space on C: 25 -> about 28.6 GB.

**Tools**
- Skills: humanizer, caveman, i-have-adhd, ponytail, karpathy-guidelines, arena, find-skills, book-to-skill, the superpowers set, napkin, wifi-optimizer, geo-sleuth, graphify.
- Plugins: claude-code-setup, watch, emil (includes apple-design), founder-skill, unslop, marketing-skills, ui-ux-pro-max.
- Command-line tools:
  - graphify
  - headroom
  - billion-context: use `bili claude` in a terminal only; its plugin mode breaks desktop sessions.
  - claude-mem: installed with setup deferred; its browser setup leaves the choices to you.

## Failed / not done
- **roblox Hindi scripts** still fail the Latin-letter check and fall back to the offline script bank (prompt fix open).
- **Hindi video length:** the Hindi skill's references are 85-128 s against the kit's 45-65 s; left at config.
- **3D assets and engine gaps** (ocean shader, particles, top-down camera, light shafts, Kenney/Quaternius packs): written up in 13 §10 only, not built.
- **Render farm:** test run 46933073714 (Make video, test=true) is in progress; not proven until it finishes.
- **token-optimizer:** the plugin marketplace keeps failing to clone over the network. Its licence is PolyForm-Noncommercial.
- **Agent Reach:** skipped; it copies your Chrome cookies, so it needs your decision.
- **Earshot:** not installed; it needs pip plus about 1.1 GB of models.
- **Real SFX:** not installed; no repo with that name exists.
- **Repo-wide optimisation refactor:** skipped on purpose. These are three live posting pipelines, so changes were kept minimal.

## Since then (2026-12-02 evening)
- Gemini Flash TTS, voice Puck, primary in all 3 repos: 1 request per video, split at longest pauses, line+pace
  checks, any failure -> whole video edge-tts -> Kokoro. Verified live on shorts-bot (voice_check run 46935522757:
  EN 12 lines 179 wpm, HI 12 lines 201 wpm). Pushed: shorts-bot c94e937, roblox 48f56a5, FlatFrameDocs b88b6e4.
- shorts-bot 10 videos/day (every 144 min from 00:00 IST, Hindi 19:12).
- PR #52 npm bump rebased + merged. No open PRs.
- Render farm preview leg SUCCESS on Actions; final leg running (see STATE_NOW.md).

## Next
- See STATE_NOW.md "Running now" + "Open loops". Start there.
