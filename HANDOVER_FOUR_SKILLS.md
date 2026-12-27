# Handover: four skills that work alone

For a fresh session that sees only GitHub. Branch `wip/four-skills`, draft pull request [116](https://github.com/DioEnterRight/shorts-bot/pull/116) into `wip/join-trial`. Written 28 Dec 2026.
This file replaces the local state notes for this job. Keep it up to date here: section "Log" at the end, newest line first.

## Who writes

One writer for this branch. Until the user says that the cloud session has started, that is the session on the PC. From then on it is the cloud session alone; the PC session only reads, starts no run, and answers no CI event or timer with a push. When in doubt who has it: look at the last commit and ask the user.

## The job

Four skills for buyers: `org-claude-hindi`, `org-claude-english`, `org-free-hindi`, `org-free-english`. Whoever has only one of these folders can make the same videos as the automation by answering questions.

1. One start file, SKILL.md, step by step. Setup checks the PC and installs what is missing.
2. Questions: topic, language, voice, style. Script: the judge checks, the buyer approves. Camera plan: judge. Look picture: judge and buyer.
3. One rough, one mid, one final. Faults are repaired in the next stage and checked on stills. Never a second rough or mid.
4. Final: judge, buyer approves, then title, thumbnail, description.
5. Inside: video judge and model judge without the automation, only the library of its own language, 62 model keywords, music, effects, free voices, history of the last 10 videos, list of mistakes.
6. Outside: the maker's voice files, automation, posting, keys. The buyer adds an own voice.
7. Claude skills have full creative freedom. Free skills have small freedom: fixed steps, ready choices with solved examples, they invent only what the library lacks.

## Rules that bind this job

- Nothing goes to `main`. No clean-up. Both have their turn later, on the user's word. Order at the end: open jobs and old 3D models, join to main, join everything into the four skills, buyer test, last the clean-up.
- Delete nothing unasked. Never rebase, never force-push `wip/four-skills` (the `-proof-` branches are throw-away and are overwritten by the helper).
- The repository is public: no keys, passwords, voice files, names of people, own folders of the PC. `python sz/ours/skills/outgoing.py` before every push.
- Tests green before a push. Never commit `data/` or state files (STATE_NOW.md, LEDGER.md, HANDOFF.md, MEMORY.md, INSTRUCTIONS.md).
- Every line of a voice equally loud. One voice setting per person: more people than good voices = the good voice with other pitch, tone and speed.
- Feelings short, middle, long: the script decides. What the script wants is right, also when it looks impossible; the judge is told by the line's note.
- Judge tests use pictures nobody can make sense of without the script. Effects follow the film's style.
- The old reel rules are out. No GPT, no Higgsfield. Say "ORG skill", never the old pack name.
- At most 15 GitHub jobs at once for all sessions together; start a new proof only while own runs are at 4 or fewer.
- Speed with every check kept: several commands in one step, silent watchers, no waiting reports, Hindi and English side by side.
- Every 5-hour usage limit (user, 28 Dec): at 95 % used, not earlier and not later, save and stop everything of this job, helpers and judges too. After the reset go on only with what is still yours. A stop from the user always wins.
- GitHub is shared: the Hindi drone film goes first (28 Dec). Cancel only own runs that a newer own run has replaced, never one of another session. A push that changes only text gets `[skip ci]` in its commit message, so that it takes no machine.
- Reports to the user: 2 to 5 plain words a line. The last report ends with the lists Used, Skipped, Blocked.
- Ask the advisor before calling the job done. Never claim a render, a test or a score without the file that proves it.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Proven

| What | Proof |
|---|---|
| Every step after the camera plan runs from the package alone (24 steps), clean Windows Hindi and English, clean Linux | run 52140130675, commit 5bbca692 |
| Strict build of all four: 0 leaks, 0 gaps, 0 undecided files | `build.py --strict` |
| Full test suite on GitHub green for ad8a3cb7 | pull request checks |
| "See inside" (cut-open things) works from the package alone | seen in a proof film |
| The judge knows the script: an odd picture passes with its line and is caught without it | `wanted_proof.py`; eight odd scenes, run 52156722136: with its line 5 of 7 pass, without it 8 of 8 are stopped (any complaint counts here) |
| Eight people from one voice, loudness gap at most 0.4 dB; 14 feelings | `pipeline/persons.py`, `tests/test_persons.py`, `tests/test_story_craft.py` |
| Three sketches, a fresh reader picks one, then the script: better in 8 of 12 topics, worse in 3 | blind test, `pick_proof.py`, `hear_proof.py` |
| New stage rule `sunk` (a figure stands in the floor) is named, the same film without the fault is clean | run 52134699741 |
| Six of eight impossible scenes are drawn as planned (looked at, 28 Dec); the other two: Open, item 3 | run 52154390393 |

The craft text alone (without the three sketches) is not proven better for Claude.

## Open, in this order

1. **One whole small film from the package alone, start to end** (Claude English). Runs below.
2. **Free models up to the look picture** (org-free-hindi, org-free-english). Four keys only; the day's Gemini quota comes back about 08:00 UTC, so a paused run goes on best after that. Seen in run 52138774032: gemma-4-31b (OpenRouter) rests about 2 minutes after a refusal, llama-3.3-70b (OVH) about 29 seconds; glm, deepseek, kimi, minimax and nemotron have no usable key.
3. **The look judge misses a real fault beside a wanted oddity.** Run 52156722136, eight impossible scenes with one real fault each (four sunk in the floor, two hanging above it, two leaning without hold): the fault was named in **2 of 7** pictures (one picture was not read, no judge answered). It often stops the picture, but for another reason. Earlier counts (11 of 12, 8 of 12) took any complaint as caught and were too good; `odd_proof.py` now counts a fault only when it is named, and a picture nobody read as not read. The words it looks for were written after reading this one run: read the judge's full sentences too before trusting the next number.
   - Next: let a machine rule name what a machine can see (`sunk` and `float` in `sz/ours/tools/stagecheck.mjs` do this already, leaning without hold has no rule yet), and hand its findings to the judge together with the picture. An extra question per person did not help (5 of 8 instead of 4 of 8).
   - The two wanted pictures that were stopped have a fault of the drawing itself: a stair-stepped light edge on the brown ceiling (scene 1), and the long man's head ends well below the ceiling although his text says "nearly at the ceiling" (scene 6). Repair both in `odd_proof.py`, draw with `odd-draw`, look, then read with `odd`.
   - Find out why no judge answered twice in scene 7 (six readings at once; limit or time?).
   - `pipeline/persons.py`, `pipeline/story_craft.py`, `pipeline/sz_voice.py`, `sz/ours/lib/feeling.js`, the rule `sunk` in `stagecheck.mjs` and the sketches step were offered to the video judge's session (branch of the train film). One writer per file: ask the user whether it took them before changing them here.
4. **Before/after story test for free models:** `bash sz/ours/skills/proof.sh craft '["craft"]'`.
5. Free models as judges of real pictures (the session of the video judge works on the same question; ask the user for its result before starting an own test).
6. Keep pull request 116 mergeable: merge `wip/join-trial` in when it moves, never rebase.
7. The pull request's `test` is red at the step "Dependency audit" only (Pillow 13.0.0, CVE-2026-137940, no repaired version yet). Leave it, silence nothing; take the first Pillow above 13.0.0. Red at "pytest" is a real fault.
8. When all is proven and `main` has everything: `build.py --strict --zip`, buyer test, advisor, last report, "four skills work alone" into the log here.

## Runs

The checks of the last push are found by its commit: `gh api "repos/DioEnterRight/shorts-bot/actions/runs?head_sha=<full sha>"`.

| Run | Branch | What | If it ends "PAUSED" |
|---|---|---|---|
| 52124562420 | wip/four-skills | whole small film, older package 258aaffe, started 27 Dec 15:11 UTC, ends by itself by 27 Dec 21:10 UTC | not needed when the newer one is through |
| 52152669554 | wip/four-skills-proof-film | whole small film, newest package, started 27 Dec 18:29 UTC | `bash sz/ours/skills/proof.sh film '["film"]' 52152669554` |
| 52152305817 | wip/four-skills-proof-free | free models, both languages, started 27 Dec 18:26 UTC | `bash sz/ours/skills/proof.sh free '["free"]' 52152305817` |

A paused run keeps its state as an artifact for some days (see `retention-days` in the workflow), so go on in time. Sign of life of a film: `gh api repos/DioEnterRight/shorts-bot/commits/<head sha>/statuses` ("film proof").

## Tools and commands

```bash
python sz/ours/skills/build.py --strict --out /tmp/skills [--only org-claude-hindi] [--zip]     # the four folders; stops on leaks and undecided files
python -m pytest -q -m "not slow" tests/test_skills.py tests/test_persons.py tests/test_story_craft.py tests/test_sketches.py tests/test_feeling.py
python sz/ours/skills/outgoing.py                                   # what a push would add: private words?
bash sz/ours/skills/proof.sh <name> '["film"]' [run id]            # one proof on GitHub, without the test suite; prints the run id
bash sz/ours/skills/watch.sh <run id> film                         # silent until the job has ended; start it in the background
gh api --allow-escape-sequences repos/DioEnterRight/shorts-bot/actions/jobs/<job id>/logs > /tmp/job.log     # only after the job has ended
```

- `.github/workflows/skill-proof.yml` runs what `sz/ours/skills/proofs.json` names: `setup`, `smoke`, `listen`, `free`, `craft`, `odd`, `odd-draw` (draws only, look first), `film`. It starts on pushes to `wip/four-skills` (setup and smoke, plus tests) and to `wip/four-skills-proof-*` (only what is named). A push to any other branch name starts nothing.
- Sources: `sz/ours/skills/build.py` (assembles, renames `sz_` to `org_`, `pipeline.` to `desk.`), `sz/ours/skills/src/` (SKILL.md, studio.py, setup.py, guide/), `sz/ours/skills/left_out.json` (what stays out and why), proof tools `*_proof.py`, `film_proof.sh`, `smoke.py`.
- Judges work by files: the studio writes `<key>.ask.md`, a fresh chat that knows nothing else answers into `<key>.answer.json`, exit code 3 means "waiting for that answer". A question of the judge to the maker is headed "THE JUDGE ASKS YOU".
- Secrets the proofs use lie in the repository's settings on GitHub (`CLAUDE_CODE_OAUTH_TOKEN`, `FREELLMAPI_KEYS`); a session never sees or needs them.
- Drawing is done by the processor on GitHub, small. No graphics card is needed for any proof.

## In a cloud session

- Start it on the branch `wip/four-skills` and stay on it.
- `gh` is there and signed in, but only plain REST calls go through: use `gh api`, not `gh pr` or `gh issue`. The two helpers above use `gh api` only.
- The network is limited to package servers and GitHub by default. **Job logs and artifacts lie on `*.blob.core.windows.net`.** Reading them needs that address allowed in the environment's network settings (or full network); the user sets that once. Without it only the state of runs and jobs can be read.
- The machine pauses after idle minutes and loses background watchers and timers. So look at the runs above at the start of every turn. The proofs themselves run on GitHub and do not care.
- `node_modules` of the kit: `npm ci` in `.claude/skills/animated-shorts-kit/code` (`tools/link_node_modules.mjs` needs a store that only the PC has). Needed only for `-m slow`; GitHub does that anyway.
- Auto-fix of pull request 116 has to be switched on again for the cloud session (the user's click, or `/autofix-pr`), and it does not see merge conflicts there: merge `wip/join-trial` in by hand when it moves.
- `ffmpeg` is not listed as installed and `huggingface.co` is not among the allowed addresses: steps that need sound or a voice model run on GitHub, not in the session.
- The user's own settings, skills and memory do not come along. What binds this job stands here and in `CLAUDE.md`.

## Only on the PC

| What | How the cloud session goes on without it |
|---|---|
| List of private names | `outgoing.py` finds keys, mail addresses and own folders. Write no names of people at all. **The full check with the list needs the PC, once, before the join to main.** |
| STATE_NOW.md, LEDGER.md and the other state notes, messages between sessions | The log below. **A session on the PC copies the last lines over**; other sessions are reached through the user. |
| Backups (bundle of the branch, settings) | Everything of the branch is on GitHub. **A last backup on the PC's own disk needs the PC.** |
| Local-only branch with the history before a clean-up | Must never be pushed. Not needed. |
| Built packages and proof results | Built again by `build.py`; new results come from the runs. |
| The maker's voice files | Not needed, they must stay out. The proofs use the free voices. |
| The PC's timers and watchers for this job | See "In a cloud session". |
| A film in full size at normal speed | GitHub draws small on the processor. **A full-size final of a skill needs a machine with a graphics card**, at the buyer test. |
| Clean-up of test folders of this job on the PC | **Needs the PC**, when its turn comes. |

Everything else, repairs, proofs, packages, pull request, runs without the PC.

## Log

- 28 Dec 2026: impossible pictures: eight scenes drawn, looked at and read by the judge: wanted oddities are understood, a real fault beside them is named in 2 of 7 only. Helpers moved into the repository. Free proof waits as long as a refused model asks for and can be paused. Film proof gives a sign of life.
- 27 Dec 2026: base 15b02aea merged. Judge and maker can talk (`notes.json`, question by file). Rule `sunk` proven. Three sketches and a blind pick proven better. Judge v9 is in.
