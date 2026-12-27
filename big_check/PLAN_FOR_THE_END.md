# Plan for the last step: join, backup, cleanup (nothing done yet)

# 1. What is needed (wip/four-skills, 476 MB tracked, 3955 of 6,548 files are "keep")
How: a = every file `build.py` really opened (audit hook, all four built: identical to dist). b = runs live today (post, ticker, daily make, farm). s = needed by the ORG film maker (future daily). c = tests. "-" = none.
Proof of the list: a copy holding ONLY the "keep" rows built all four skills identical to dist (only __pycache__ differed), imported all live modules, and passed schedule, ticker, publish_and_state, merge_state, workflows_and_config, sz_make tests.
Verdicts are for the END state; "remove" is a list for the owner, nothing is to be deleted without a yes.

| path | MB | files | needed by | verdict |
|---|---|---|---|---|
| sz/ours/skills/{build.py,src,left_out.json} | 0.17 | 21 | a (a:20) | keep |
| sz/ours/skills/*proof*.py, smoke.py, film_proof.sh, proofs.json | 0.06 | 10 | c | keep while skill-proof.yml lives |
| sz/pack org-niche | 0.03 | 8 | - | ask owner (pack: keep whole) |
| sz/pack (rest) | 14.32 | 475 | a+s (a:455) | keep (never edit; the engine installer checks hashes) |
| sz/ws/package*.json, .gitignore | 0.04 | 3 | a+s (a:2) | keep |
| sz/ws CHANNEL.md, LESSONS.md, episodes/train-robbery | 0.08 | 9 | - | ask owner |
| sz/ours/lib/SPLIT_PLAN.*, rebuild_decisions, split_overrides | 0.58 | 4 | c | remove at end (with lib_split.py + test_lib_split.py) |
| sz/ours/lib (models, people, places) | 124.10 | 1243 | a+s | keep |
| sz/ours/models/proof | 109.42 | 1830 | c | ask owner (110 MB; tests + saved-model checks read it) |
| sz/ours/models (INDEX, MODELS.md, glb, quality_refs, spares) | 57.36 | 23 | a+s (a:20) | keep |
| sz/ours/{look_frames,variety,examples} | 11.08 | 55 | a+s (a:54) | keep |
| sz/ours/sets (bazaar) | 0.16 | 2 | a+s | keep |
| sz/ours rule books + look_library/effects json | 0.14 | 8 | a+s | keep |
| sz/ours/look_history.json (the maker's memory) | 0.00 | 1 | s | keep, move under data/ (else not saved) |
| sz/ours/{CONTINUITY,DECISION_RENDER,ESTIMATE,README}.md | 0.04 | 4 | - | ask owner (notes; no program reads them) |
| sz/ours/blender (scripts that made the GLBs) | 0.29 | 24 | c | ask owner (source of the 11 GLBs) |
| sz/ours/ci/{chrome,caption_font}.sh | 0.00 | 2 | s | keep |
| sz/ours/ci (rest: farm/bench/sheets) | 0.11 | 10 | c | ask owner (render_account + bench tools) |
| sz/ours/gpu/{render_gpu,soft}.mjs | 0.00 | 2 | a+s | keep |
| sz/ours/gpu/modal_render.py | 0.01 | 1 | s | keep (the only cloud GPU path) |
| sz/ours/gpu (rest: benches, kaggle) | 0.03 | 9 | c | remove at end |
| sz/ours/render_account | 0.01 | 2 | c | ask owner (second render account) |
| sz/ours/sound approved/, mixkit, texture, voices.json | 0.08 | 6 | a+s (a:5) | keep |
| sz/ours/sound (bench/AB tools, film records) | 0.17 | 13 | c | ask owner |
| sz/ours/tools used only by the maker on GitHub | 0.04 | 8 | s | keep |
| sz/ours/tools workshop-only (cast/lib/look benches) | 0.16 | 14 | c | ask owner (needed to build NEW models/people) |
| sz/ours/tools (judges, checks) | 0.38 | 23 | a+s | keep |
| sz/ours/tests/{lib_test,stage_fixture} | 0.05 | 15 | a+c (a:14) | keep (the build ships them) |
| sz/ours/tests/{variety_live/stories.json,look_film} | 0.03 | 2 | s | MOVE out of tests/ (the maker reads them) |
| sz/ours/tests (rest) | 0.41 | 67 | c | keep while tests live |
| sz/ours/{requirements-sz.txt,setup_ws.sh} | 0.00 | 2 | s | keep |
| kit SKILL.md, brains, channels, library, references | 46.19 | 434 | a+b (a:255) | keep while the daily bot uses the kit |
| kit code/ (old Remotion engine, 96 MB) | 96.38 | 1185 | b | keep NOW; remove only after the ORG maker posts daily |
| kit blender/ (model generators) | 1.62 | 72 | c | ask owner |
| kit reference/ (reel measurements) | 1.99 | 47 | c | ask owner |
| toolkit sz-rules, sz-rules-hi | 0.01 | 2 | - | ask owner |
| other .claude/skills (developer toolkit) | 3.95 | 527 | - | ask owner (owner's tools, not the product) |
| napkin, settings.json, skills-lock.json | 0.01 | 3 | - | ask owner |
| workflows post-video, ticker, make-video, render-chunks | 0.03 | 4 | b | keep |
| workflows checks, skill-proof | 0.02 | 2 | c | keep |
| workflows clear-queue, test-freellm, pin-freellmapi | 0.01 | 3 | - | keep (owner's buttons) |
| workflows blender-check, cast-sheets, sz-*, tts-ab | 0.05 | 8 | - | remove at end (ask owner) |
| pipeline render_account.py, runner_capacity.py | 0.04 | 2 | c | ask owner |
| pipeline/clear_queue.py | 0.00 | 1 | b | keep (button) |
| pipeline/ (rest) | 0.91 | 58 | a+b (a:23) | keep |
| toon2d engine, fonts, reference | 1.19 | 21 | a+b (a:2) | keep (fallback film, fonts for end card + thumbnail) |
| tools/sounds (sound library + catalogue) | 0.96 | 37 | b | keep |
| tools: ticker, state, freellm, blender | 0.04 | 7 | b | keep |
| tools/link_node_modules.mjs | 0.01 | 1 | s | keep |
| tools youtube_auth.py, tts_ab.py, voice_check.py | 0.01 | 3 | - | keep youtube_auth.py; tts_* remove at end |
| tests/, pytest.ini, ruff.toml | 2.11 | 137 | c | keep |
| data/ (history, ledgers, made_models) | 1.42 | 71 | b | keep (live state) |
| prompts/ | 0.03 | 8 | b | keep |
| config.yaml, requirements.txt, lock, git files, LICENSE | 0.02 | 7 | b | keep |
| README, GUIDE, FREELLM_SETUP, MANUAL_RUNS, AGENTS, CLAUDE .md | 0.03 | 6 | - | keep (rewrite at end) |
| state files HANDOFF, INSTRUCTIONS, LEDGER, MEMORY, STATE_NOW | 0.06 | 5 | - | ask owner (CLAUDE.md: never commit; old copies stay) |

Totals: keep about 358 MB, ask owner about 118 MB (110 MB is models/proof), remove about 1 MB. After the ORG maker posts daily, kit code/ (96 MB) can also go.

## Hidden needs (names put together at run time; a simple search misses them)
| who reads | what |
|---|---|
| pipeline/publish.py -> sz_gate -> director | sz/ours/tools (one_draw etc.) |
| pipeline/branding.py:23-25 | toon2d/fonts, kit channels/english/tools/outro.py (loaded by path) |
| sz/ours/tools/thumb.py:37-38 | toon2d/fonts, sz/ws/engine (made by setup_ws.sh from sz/pack) |
| sz/ours/tools/add-ours.mjs:17 | kit code/public/fonts (fault above) |
| tools/blender_look.py:29 | kit code/public/textures/hdri |
| pipeline/sz_make.py:34, :275 | sz/ours/tests/variety_live/stories.json; sz/ours/tools/variety_live.py holds the script prompt |
| sz/ours/tools/look_film.py:62 | sets by name (lists in the code) |
| config.yaml languages.* | kit channels/*/NICHE.md, profiles/, prompts/lang_*.md |
| tools/ticker.py:24, pipeline/farm.py:34 | workflow FILE NAMES (make-video, post-video, render-chunks) |
| .gitattributes | data merge driver (tools/merge_state.py); sz/pack kept byte for byte |
| pipeline/director.py:270 | a model is used only if its GLB in sz/ours/models/glb is there |

# 2. If only the four skills stay, what makes the daily films?
Nothing does today. A built skill cannot run alone on GitHub: it waits for the buyer's own words three times (SKILL.md:45,54,65; studio.py c_approve), needs a fresh helper agent as judge (studio.py stops with exit 3), and says "Uploading is the buyer's own" (SKILL.md:66). Keep these rules for buyers.
Advice: ONE maker for the owner = pipeline/sz_make.py (same judges, engine and library as the skills), then remove the kit and keep toon2d fonts.
| missing | where | state |
|---|---|---|
| scheduled ORG job (cron, gate, write permission) | make-video.yml:47-82 (hand only, read only, --test) | not written |
| topic/story picker | sz_make.py:256 story_of needs a slug, file or --topic | not written |
| finished film -> queue | fault 1 | adapter tested, not wired |
| a place to draw the final | fault 2 | owner decides |
| memory and unfinished episodes saved | fault 4 | not written |
| two languages from the slot | schedule.make_list gives the languages; sz_make takes --lang | wire it |
| channel end card, corner tag | finish_episode.py + pipeline/branding.py | works (owner only, not in skills) |
| Instagram + YouTube post | publish.py | works once queued (fault 3 and 7) |
| fallback when the film stops | old job falls back to toon2d; sz_make has none: the slot stays empty | decide |

# 3. What the ORG pack already does and our code does again
| job | ORG (sz/pack/plugin/skills) | ours, second time | the skills use |
|---|---|---|---|
| visual engine, people, sets | org-visual/engine | kit code/ (96 MB, Remotion) and toon2d/ (live daily) | ORG |
| contact sheet | org-visual/tools/sheet.mjs | sz/ours/tools/sheet.py, kit code/src/engine/tools/sheet.py, kit blender/sheet.py | ORG |
| set-up + doctor | org-setup/scripts/{install-engine,doctor}.mjs | skills/src/setup.py own check, sz/ours/setup_ws.sh | install-engine (ORG) + own check |
| thumbnail | org-publish post-layer doc (Remotion still / ffmpeg, no program) | sz/ours/tools/thumb.py, toon2d cover | thumb.py |
| end card / watermark | org-publish post-layer doc | pipeline/branding.py + channels/*/tools/outro.py; skills' desk/marks.py | marks.py |
| upload | org-publish/references/upload-api.md (instructions, YouTube private only) | pipeline/youtube.py, instagram.py, publish.py | none (buyer uploads) |
| final checks | org-publish/references/final-checks.md (commands) | pipeline/qc.py, sz_rules.py final, marks.measure | sz_rules + marks |
| stage/frame checks | gate.mjs, framecheck, lookcheck, render --camcheck | stagecheck, walkcheck, opencheck (extra checks, not copies) | both |
| mix | org-sound/references/mix.md (text only) | pipeline/sz_sound.py, sz_loud.py (the only program) | ours |
| voice + word times | org-story refs (ElevenLabs, paid; tools/vo.py to be written) | sz_voice.py, narration (free) | ours |
True double work in the skills: little (set-up check). The big double is the old engines in the live bot.

# 4. Branches (255 now; analysed 252 heads from a clone made for this)
Test used: "contained" = its last commit is inside main, four-skills or lib-en-lead. "own content" = a file version that was never in those three.
| group | n | what it holds | at cleanup |
|---|---|---|---|
| main, four-skills, lib-en-lead, join-trial | 4 | the lines of work | keep till joined |
| contained: 53 cast-sheets-*, cast-1g4a, carrom-cast, bazaar-people, us-cast, model-rebuild, lib-split-final, sound-intake, voice-music, Dio/{advisor-fable,blender-check-frames,look1f4-films2,render-lane-main,suspicious} (70 with the line above) | 66 | nothing own | safe after backup |
| claude-state, claude-state-souu69, main-fsxsn3 | 3 | no own file content | safe after backup |
| cast-sheets not contained | 3 | 3 small test files | safe after backup |
| wip/model-sheets-* (157, new ones still coming) | 157 | job branches; 33 draft model files under sz/ours/lib that are nowhere else (mill_*, desk kit, fruit_basket, deer_head, striped_scarf, crush_depot...) | lib session says which drafts matter, then safe |
| wip/look-draw-35/36/42 (+48 new) | 3 | films nimbu and hostel-drone, look-draw.yml, hostel set | LIVE work: ask the film session |
| wip/four-skills-proof-{film,free,odd,smoke} | 4 | proof trigger edits | ask four-skills session |
| wip/full-test, full-test-frozen, slow-test | 3 | one workflow each | safe after backup |
| wip/music-from-library (#113), voice-farm (#112), voice-bench | 3 | optional features, off by default, nowhere else | owner: join or drop |
| Dio/cranky-solomon (#92), github1e3 (#94), github1e3-ref2 | 3 | free-runner render lane (lavapipe, github_render.py), nowhere else | KEEP until fault 2 is decided |
| Dio/blender-black-frame (#95) | 1 | real fix | join |
| codex/handover-rules (#98) | 1 | AGENTS.md lines | owner |
| wip/unique-looks (#100) | 1 | stagings, sz/ours/lib/look.js differs (1 clash) | ask lib session |
Full list: lab/inventory/branches.json (+ lost.json = own files per branch).

Open PRs: 18. Inside four-skills already: #89 #90 #99 #103 #107 #108 #110 #111 #114 #115 #116. Not inside: #92 #94 #95 #98 #100 #112 #113.

## Safe order of the join (only with the owner's yes)
0. Backup (below) and check it. 1. All other sessions push and stop. 2. main -> four-skills (clean today: only data/).
3. wip/lib-en-lead <-> four-skills (5 clashes, fault 8). 4. Apply faults 3 and 5; decide the proof folders (fault 9); tests green.
5. ONE join into main (never PR by PR: the chain #89..#116 is stacked and would be joined many times). The live bot runs from main: set `paused: true` in config.yaml for the join, run Post once by hand, then unpause.
6. #95 (clean). #100 (1 clash). 7. Close the contained PRs by hand (a squash does not mark them merged); then ask about #92 #94 #98 #112 #113. 8. Only then delete branches, group by group as above.

## Backup, ready to paste (cloud session or runner, no PC). Clone and bundle tried here: 43 s, bundle 1.26 GB, verify ok, 501 refs = ls-remote 501. The upload lines were NOT run.
```bash
# needs about 2.6 GB free disk
set -euo pipefail
D=backup-$(date -u +%Y%m%d); mkdir $D && cd $D
git clone --mirror https://github.com/DioEnterRight/shorts-bot.git repo.git
git -C repo.git fsck --full
git -C repo.git bundle create ../shorts-bot-all.bundle --all
git -C repo.git bundle verify ../shorts-bot-all.bundle
diff <(git -C repo.git bundle list-heads ../shorts-bot-all.bundle | awk '{print $1" "$2}' | sort) <(git ls-remote https://github.com/DioEnterRight/shorts-bot.git | grep -v '\^{}' | awk '{print $1" "$2}' | sort)   # empty = complete (a moving branch may differ: run again)
sha256sum shorts-bot-all.bundle | tee shorts-bot-all.bundle.sha256
# keep it on GitHub (one file may be 2 GB; survives branch deletion):
gh release create $D shorts-bot-all.bundle shorts-bot-all.bundle.sha256 -R DioEnterRight/shorts-bot --prerelease --title "Full backup $D" --notes "git bundle of every ref" --target main
# restore: git clone --mirror shorts-bot-all.bundle restored.git
```
Not in a bundle: PR talk, issues (19 open), secrets, release files (146 releases, 6.3 GB of queued/posted videos; posting deletes them after 14 days). There is 1 fork of this public repo.

# 5. Size
- GitHub says 1.2 GB, but **main is not 1.2 GB**: main history 80 MB (tip 125 MB, 96 MB of it kit code/). The rest (1,182 MB) sits on branches: models/proof 511 MB, lib/en 214, cast/proof 137, lib/hi 137, models/glb 93, sound library 43.
- Old files in main history: 31 MB (kit code 18, session-files/clips 7). Not worth a history rewrite.
- Big in wt/four and needed by no program that makes or posts: sz/ours/models/proof 109 MB (1,830 files; tests and the model pass read it), kit reference/ 2 MB, kit blender/ 1.6 MB, lib/SPLIT_PLAN.json 0.5 MB, developer toolkit .claude/skills 4 MB.
