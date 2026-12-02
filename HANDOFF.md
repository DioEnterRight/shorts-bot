# HANDOFF — 2026-12-02 session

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
