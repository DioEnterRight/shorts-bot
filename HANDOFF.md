# HANDOFF — 2026-12-02/03 overnight cloud session (/goal: finish everything, fix all, upgrade shorts-bot, push, state)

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

## Stop-hook loop (2026-12-03 09:20 UTC)
- Blocker = the `/goal` condition ("Overnight Autonomous Execution Prompt"): a built-in, model-judged Stop check kept in the session
  (transcript `goal_status`), not a file. It wants zero open items; cron outage / Claude limit / denied Post can't be closed -> loops.
  It cannot be edited or cleared by Claude. Owner ends it with `/goal clear`. Next time: goal = things Claude can finish in code.
- File Stop hook `~/.claude/stop-hook-git-check.sh` (cloud env, via `~/.claude/launcher-settings.json`) is fine: exits 0 when
  `stop_hook_active` is true and when the tree is clean + pushed. Dry-run: active=true -> 0; clean repo -> 0; dirty + active=false -> 2.
- No Stop hook in shorts-bot (`.claude/settings.json` has only UserPromptSubmit). Nothing to make idempotent there.
- Set `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP=20` in `~/.claude/settings.json` `env` (container-only, not in repo; default 8).
  Note: a higher cap lets the goal loop run longer before the override; `/goal clear` is the real fix.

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

## Not done / why
- G2 done with procedural props. Kenney Graveyard Kit (c2ce822) + Pirate Kit (8d398af) are IN (CC0, `public/models/graveyard|pirate`;
  fetched from opengameart.org since kenney.nl 403s non-browser clients).
- All blueprint gaps G1-G11 addressed. Brief EN 39.9k of 40k: trim before adding plan-format text.
- GitHub cron stalled (all repos, from ~16:51 UTC). Claude's cron stand-in loop was blocked by auto mode (posting dispatch) -> user decides.
- FFD dead fallback host (litterbox 412), roblox `npm ci` without `--ignore-scripts` (hardening): left, low value / some risk.

## How to test locally (cloud container)
- `python -m pytest -q -m "not slow"` (needs `apt-get install -y libegl1 libgl1` for toon2d tests)
- Kit stills: `npm ci` in kit code/, link Chrome: node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3/{VERSION, linux64/chrome-headless-shell-linux64 -> /opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64}
  then `VIDEO=<id> npx remotion still src/index.ts Preview out.png --frame=N --gl=swangle`.
- Test video dirs from a plan: see tests/test_kit.py `_timeline` + `planc.compile_plan` (zz_* dirs are gitignored).

## Next session: paste this
```
Continue on DioEnterRight/shorts-bot (main; claude-state is merged into main since #54/#55 — state files live on both).
First read INSTRUCTIONS.md, STATE_NOW.md, LEDGER.md (last 25 lines), HANDOFF.md (top) and .claude/napkin.md.
Code: git switch main, git pull --rebase, change, test, commit, push. Other repos: DioEnterRight/roblox-stories-bot, DioEnterRight/FlatFrameDocs.
State files: commit on main, then merge main into claude-state (+ claude-state-souu69) and push.

Done + pushed + CI green (2026-12-02/03):
- shorts-bot kit: toon ocean + real ship deck (G1), rain/snow/dust/steam + beat "weather" (G3), window/sky rays (G4), top-down prop inserts (G5),
  day sea greyer (G8), wet neon streets (G10), night body light (G11), relight + pass-through edit + grave_section (G6),
  lying pose + zzz (G9), procedural hero props + varied graves (G2), blush/impact decals, 'away' back view, wall sunbeam,
  turning sun rays, Kenney Graveyard + Pirate packs (CC0); G7 measured no-change.
  Verified: Actions test Makes 46971982427 + 47046238198 (336ffaa = final kit code) full farm renders, QC pass (60.8 s final.mp4).
- shorts-bot pipeline: Make self-chain, Post "scheduled" dispatch, Claude usage-limit handling + issue, history voice_engine/brain,
  bot Claude calls isolated from the owner's .claude toolkit (--setting-sources user --disable-slash-commands).
- roblox: Hindi acronym/lakh/crore fixer, chain job, Post "scheduled", issue date, terser. FFD: judge captions note, bank fix,
  late_minutes 150, skit edge/Kokoro voices + Gemini narrator, chain job.
- Sweep 2026-12-03 06:00 UTC: shorts-bot 163 + slow gates, roblox 67, FFD 138; pyflakes, actionlint, tsc, npm audit, pip-audit clean.
- Claude budget measured: 6-7 Claude calls (~$0.55-0.81 equiv) per kit video; ~28 videos used the week by Wed -> ~4 Claude videos/day fit.
  Decision: 10 videos/day kept (free models after the budget).
- Plugins: watch, emil, founder-skill, unslop-design, marketing-skills, ui-ux-pro-max (project scope). Cloud env "DioEnterRight bots".

Edge cases open:
- GitHub cron silent on ALL 3 repos since 2026-12-02 16:45-16:51 UTC (GitHub/account side). 1 shorts-bot video queued for Post.
- Auto mode denies Claude dispatching Post/Make (even one scheduled=true run). Owner presses Run workflow, or adds a Bash permission rule
  for `gh api -X POST repos/DioEnterRight/*/actions/workflows/*/dispatches`.
- Bot Claude weekly limit hit; resets Dec 7 2am UTC; free models write/direct until then (judge capped ~4.0).
- Actions artifact zips + githubstatus.com + actions/permissions are blocked from the cloud container; use job logs as proof.
- Director brief EN 39.93k of 40k cap: trim before adding plan text.

Do in order:
1. Health per repo: gh api "repos/DioEnterRight/<repo>/actions/runs?per_page=5&event=schedule" — cron back? Then
   "...?per_page=10": Makes ok, posts out, chain runs (workflow_dispatch chain=true)? Read failing logs, fix real bugs test-first.
2. shorts-bot data/history.json (read only): newest videos storyboard "kit", voice_engine, brain.
3. Verify: shorts-bot `python -m pytest -q -m "not slow"` + `-m slow`; roblox + FFD `python -m pytest -q`, pyflakes, `npx tsc --noEmit`,
   `npm audit --omit=dev`, pip-audit; actionlint on changed workflows. Use `set -o pipefail` when piping pytest. Fix anything red.
4. Kit: blueprint §10 complete. Optional next: more CC0 packs from opengameart.org (allowed on env "DioEnterRight bots").
5. Keep STATE_NOW/LEDGER/HANDOFF terse; push them to main + claude-state.
Ask me before: dispatching Post/Make loops yourself, changing videos/day, posting outside the schedule.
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
