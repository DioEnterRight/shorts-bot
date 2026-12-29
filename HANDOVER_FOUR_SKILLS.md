# Handover: four skills that work alone

For a fresh session that sees only GitHub. Branch `wip/four-skills`, draft pull request [116](https://github.com/DioEnterRight/shorts-bot/pull/116) into `wip/join-trial`. Written 28 Dec 2026.
This file replaces the local state notes for this job. Keep it up to date here: section "Log" at the end, newest line first.

## Who writes

One writer for this branch: the cloud session (since 27 Dec 2026, 19:41 UTC, said by the user); the PC session only reads, starts no run, and answers no CI event or timer with a push. When in doubt who has it: look at the last commit and ask the user.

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
- **Weekly limit (user, 28 Dec, 17:18 UTC): at 80 % of the week stop everything and report.** Save, push, no helper, no GitHub job that asks Claude; it holds after a 5-hour reset too, go on only on the user's word. Look at it at every milestone, from 77 % at every step (64 % at 17:19 UTC).
- GitHub is shared: the Hindi drone film goes first (28 Dec). Cancel only own runs that a newer own run has replaced, never one of another session. A push that changes only text gets `[skip ci]` in its commit message, so that it takes no machine.
- Reports to the user: 2 to 5 plain words a line. The last report ends with the lists Used, Skipped, Blocked.
- Ask the advisor before calling the job done. Never claim a render, a test or a score without the file that proves it.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Proven

| What | Proof |
|---|---|
| Every step after the camera plan runs from the package alone (24 steps), clean Windows Hindi and English, clean Linux | run 52140130675, commit 5bbca692 |
| Setup on clean Windows, Hindi and English, with the newest setup.py | run 52231776563 |
| Strict build of all four: 0 leaks, 0 gaps, 0 undecided files | `build.py --strict` |
| Full test suite, smoke and both listeners on GitHub green with the big check's repairs (base b1deedf5 merged) | run 52234600917 |
| **Buyer test, machine part: all four skills from the zip alone, no repository there** (Windows, macOS, Linux; 24 of 24 steps each) | run 52274811205 |
| "See inside" (cut-open things) works from the package alone | seen in a proof film |
| The judge knows the script: an odd picture passes with its line and is caught without it | `wanted_proof.py`; eight odd scenes, run 52156722136: with its line 5 of 7 pass, without it 8 of 8 are stopped (any complaint counts here) |
| Eight people from one voice, loudness gap at most 0.4 dB; 14 feelings | `pipeline/persons.py`, `tests/test_persons.py`, `tests/test_story_craft.py` |
| Three sketches, a fresh reader picks one, then the script: better in 8 of 12 topics, worse in 3 | blind test, `pick_proof.py`, `hear_proof.py` |
| New stage rule `sunk` (a figure stands in the floor) is named, the same film without the fault is clean | run 52134699741 |
| Six of eight impossible scenes are drawn as planned (looked at, 28 Dec); the other two: Open, item 3 | run 52154390393 |

The craft text alone (without the three sketches) is not proven better for Claude.

## Open, in this order

1. **One whole small film from the package alone, start to end** (Claude English). Runs below.
2. **Free models up to the look picture** (org-free-hindi, org-free-english). Four keys only; the day's Gemini quota comes back about 08:00 UTC, so a paused run goes on best after that. A start at another hour gets next to nothing (run 52152305817: 0 and 7 turns). The proof now reads the list of ready models again while it waits and gives the machine back after an hour without an answer. Seen in run 52138774032: gemma-4-31b (OpenRouter) rests about 2 minutes after a refusal, llama-3.3-70b (OVH) about 29 seconds; glm, deepseek, kimi, minimax and nemotron have no usable key.
3. **Faults beside a wanted oddity: caught 8 of 8** (run 52163200233, before 2 of 7). The machine names all eight (`sunk`, `float`, `lean`, `sit-on-air` of `stagecheck.mjs`, now also at the look step: row "everybody stands on something" in `sz_rules.py`), the judge alone still 2 of 8. Without a line 8 of 8 are stopped. Wanted oddities pass 5 of 8; read why: one answer left out (the real studio asks again, the proof now does too), "the man in the kurta" wears no visible kurta (now "the customer"), a curtain rod read as a debug line.
   - Second reading (run 52187846033): again 8, 8 and 5 of 8, with other misses. None of them refuses the oddity itself: a complaint about the seller's hand; "he" for a figure that reads as a small woman (the text now says "small as a doll"); the glass man, a real gap in the code: the judge answered "meant i1" and was heard as "not answered", because `magic` did not know see-through (`intended.py`, repaired, test there).
   - Third and last reading (run 52191736135): real faults 8 of 8, without a line 8 of 8, wanted oddities 6 of 8; glass man and tiny man pass now. The two misses: man five really touches the chair (fault of the test scene), and taste about a bare ceiling. **Closed.** What stays true: the judge's own eye names only 2 of 8; the machine carries this.
   - "No judge answered" in scene 7 was the proof's own mistake (a kind `hangs` that does not exist), not a limit.
   - The video judge's session took over `sunk`, feelings and persons (base 732da5d7) and asks about hanging THINGS by name; people who hang, sink or lean are done here (`lean`, moved cards, the look row): offer them to it.
4. **Before/after story test for free models:** `bash sz/ours/skills/proof.sh craft '["craft"]'`.
5. Free models as judges of real pictures (the session of the video judge works on the same question; ask the user for its result before starting an own test).
6. Keep pull request 116 mergeable: merge `wip/join-trial` in when it moves, never rebase.
7. The pull request's `test` is red at the step "Dependency audit" only (Pillow 13.0.0, CVE-2026-137940, no repaired version yet). Leave it, silence nothing; take the first Pillow above 13.0.0. Red at "pytest" is a real fault.
8. When all is proven and `main` has everything: `build.py --strict --zip`, buyer test, advisor, last report, "four skills work alone" into the log here.

## The join, tried dry (28 Dec 2026; the real one waits for the user's word)

Branch `wip/join-dry` (commit 3e271976, a trial, never merge it as it is: the lines of work move on). It holds, in this order:

| Step | Branch | Clashes | What to do |
|---|---|---|---|
| 1 | `main` | none | only `data/` moved |
| 2 | `dio/vigilant-edison-7onu99` (117, big check) | `pipeline/publish.py` | keep both: its `try` round the download, then our `post_ok` gate |
| 3 | `Dio/blender-black-frame` (95) | none | |
| 4 | `codex/handover-rules` (98) | none | `AGENTS.md` stays ours: the other one is old and names a folder of the PC |
| 5 | `wip/voice-farm` (112), off by default | none | two test words look like keys: rename them |
| 6 | `wip/lib-en-lead` (model library) | 20 files | helper `big_check/join/library.py` on the trial branch, its steps stand at its top: three tables entry by entry, old pack name out, proofs moved to the new fingerprints |

Result: strict build 0 leaks in all four; 1413 tests pass, 2 fail, build and tests for one reason only: `wip/lib-en-lead` lists `hangar` and `rocket`, whose files are not there yet (red on that branch too). So: **the library session finishes or takes out these two before the join.**
Not in the trial: `wip/unique-looks` (100; clash in `lib/look.js`) and `wip/music-from-library` (113; `config.yaml`, `sz_sound.py`): the user decides; 92 and 94 (free runners) wait for the decision where finals are drawn.
Order around it: `big_check/PLAN_FOR_THE_END.md` on the big check's branch (backup, all sessions stop, `paused: true`, one join, Post once by hand).

## Runs

The checks of the last push are found by its commit: `gh api "repos/DioEnterRight/shorts-bot/actions/runs?head_sha=<full sha>"`.

| Run | Branch | What | If it ends "PAUSED" |
|---|---|---|---|
| 52124562420 | wip/four-skills | whole small film, older package: ended PAUSED at the look (usage limit), replaced by the next one | do not resume |
| 52278047561 | wip/four-skills-proof-film | the small film's ONE final, goes on from 52230655662 (mid judged), with the repaired package, started 28 Dec 2026 about 10:42 UTC | `bash sz/ours/skills/proof.sh film '["film"]' 52278047561` |
| 52262328281 | wip/four-skills-proof-free | free models: both PAUSED, free quota used up (English 26 turns, Hindi 5) | the next start is the new runner `free_run.py`, after 08:00 UTC, one language a day |

A paused run keeps its state as an artifact for some days (see `retention-days` in the workflow), so go on in time. **Never cancel a running film:** its state is packed only when it ends by itself; at the usage limit it waits or ends PAUSED. Sign of life of a film: `gh api repos/DioEnterRight/shorts-bot/commits/<head sha>/statuses` ("film proof").

## Tools and commands

```bash
python sz/ours/skills/build.py --strict --out /tmp/skills [--only org-claude-hindi] [--zip]     # the four folders; stops on leaks and undecided files
python -m pytest -q -m "not slow" tests/test_skills.py tests/test_persons.py tests/test_story_craft.py tests/test_sketches.py tests/test_feeling.py
python sz/ours/skills/outgoing.py                                   # what a push would add: private words?
python sz/ours/skills/machines.py                                   # who holds how many GitHub machines; proof.sh asks it and refuses at 15. A push of code takes about 8, so push code seldom
bash sz/ours/skills/proof.sh <name> '["film"]' [run id]            # one proof on GitHub, without the test suite; prints the run id
bash sz/ours/skills/watch.sh <run id> film                         # silent until the job has ended; start it in the background
gh api repos/DioEnterRight/shorts-bot/actions/jobs/<job id>/logs > /tmp/job.log     # only after the job has ended
```

- `.github/workflows/skill-proof.yml` runs what `sz/ours/skills/proofs.json` names: `setup`, `smoke`, `listen`, `free`, `craft`, `odd`, `odd-draw` (draws only, look first), `film`. It starts on pushes to `wip/four-skills` (setup and smoke, plus tests) and to `wip/four-skills-proof-*` (only what is named). A push to any other branch name starts nothing.
- Sources: `sz/ours/skills/build.py` (assembles, renames `sz_` to `org_`, `pipeline.` to `desk.`), `sz/ours/skills/src/` (SKILL.md, studio.py, setup.py, guide/), `sz/ours/skills/left_out.json` (what stays out and why), proof tools `*_proof.py`, `film_proof.sh`, `smoke.py`.
- Judges work by files: the studio writes `<key>.ask.md`, a fresh chat that knows nothing else answers into `<key>.answer.json`, exit code 3 means "waiting for that answer". A question of the judge to the maker is headed "THE JUDGE ASKS YOU".
- Secrets the proofs use lie in the repository's settings on GitHub (`CLAUDE_CODE_OAUTH_TOKEN`, `FREELLMAPI_KEYS`); a session never sees or needs them.
- Drawing is done by the processor on GitHub, small. No graphics card is needed for any proof.

## In a cloud session

- Start it on the branch `wip/four-skills` and stay on it.
- `gh` is there and signed in, but only plain REST calls go through: use `gh api`, not `gh pr` or `gh issue`. The two helpers above use `gh api` only.
- The network is limited to package servers and GitHub by default. **Artifacts (pictures, state files) lie on `*.blob.core.windows.net`** and cannot be read until the user allows that address. Job logs can be read (`gh api repos/.../actions/jobs/<id>/logs`, after the job has ended, without `--allow-escape-sequences`).
- The machine pauses after idle minutes and loses background watchers and timers. So look at the runs above at the start of every turn. The proofs themselves run on GitHub and do not care.
- `node_modules` of the kit: `npm ci` in `.claude/skills/animated-shorts-kit/code` (`tools/link_node_modules.mjs` needs a store that only the PC has). Needed only for `-m slow`; GitHub does that anyway.
- Auto-fix of pull request 116 has to be switched on again for the cloud session (the user's click, or `/autofix-pr`), and it does not see merge conflicts there: merge `wip/join-trial` in by hand when it moves.
- `ffmpeg`, Chrome and node are there. A skill builds and sets itself up in half a minute, a still takes 5 seconds, `stage_fixture.sh <mode>` 5 seconds with `CHROME_PATH=$PWD/sz/ours/ci/chrome.sh` (first `bash sz/ours/setup_ws.sh`; the caption font's servers are blocked: copy `Montserrat.ttf` out of a built studio's `org/ws/engine/core`). Single tools of a studio need `ORG_SOFT=1` through `studio.py`, else they wait for a graphics card.
- `huggingface.co` is blocked: steps that need a voice model or the listener run on GitHub.
- The usage limit can be read: `list_events` of the own session, kind `rate_limit_event`, field `five_hour.utilization`.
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

- 29 Dec 2026, 09:05 UTC (cloud): **free Hindi run 52478337655 failed at the script** after 9 minutes (12 calls: sketch 2, script 10; 117,455 tokens in, 22,715 out). Cause: the gateway (pinned and newest image alike, run 52481552884): of about 40 listed models 6 answered, every long answer cut at 60 s, so only gemini-2.5-flash-lite wrote and miscounted the Roman words ten times. Repaired: (1) `script_form` shows each Devanagari word beside its Roman one; (2) **no gateway any more**: `free_run.py` reads `FREE_KEYS` and asks each provider itself (`PROVIDERS`: live lists, only `:free` names of OpenRouter, each provider's own day); `start_free_models.sh` is gone, `free-video.yml` hands the secret over. Proven live with the real keys (`proof.sh gate '["gate"]'`, run 52484345876): google 48 models, nvidia 24, ovh 22, openrouter 14, groq 4; 8 answered a one-word question, one long text whole in 93 s; Google's big Flash models said 503 (overloaded) at that hour. `proof.sh free '["free-hindi"]'` or `free-english` = one language alone. OPEN: a free video past the script. The film's final is drawn (run 52472452782), its judge works. Week at 79 %.
- 29 Dec 2026, 07:25 UTC (cloud): film run 52432024406 ended PAUSED after five hours with the repairs **passed** (`JUDGED noon-clock repair pass`): the three repairs of the skill work. Only the final is missing (draw it, judge it whole). Goes on from the saved state in run **52472452782** (watch job `film`; read its log for `JUDGED noon-clock final`). Week at 77 %: at 80 % cancel this run and stop everything (a cancelled run saves no state: go on from 52432024406, repairs passed).
- 29 Dec 2026, 02:18 UTC (cloud): film run 52385138227 ended PAUSED after five hours, before its final, but the last look at the repairs named only **one** place as open, and one group got no judge's answer (time over). Three faults of the SKILL kept it from ending, repaired: (1) faults about captions were looked at on pictures without captions, so the reader always said "unsure" and no repair could close them: `repairs` now draws those places with the captions (`qc/<video>/repair_words/`); (2) one reader got 50 and more pictures, reached its limit and its answer was thrown away: now 20 at most (`director.REPAIR_ROOM`); (3) the film proof did not carry the film's own model over to the next run, and a free video unpacked in a newer studio brought its old library table with it: both now keep the new table with the film's own things in it. origin/wip/join-trial (film hash covers more files) merges without a clash, **taken in only after this film's final**, because a new hash could reopen its gates. 1379 tests, four skills 0 leaks. The film goes on in run **52432024406** with these repairs, up to about 07:50 UTC. Week 73 % at 02:09 UTC.
- 28 Dec 2026, 21:10 UTC (cloud): film run 52331301034 ended PAUSED after five hours, still before its final. The repairs go on: of about 60 named places of the mid about 15 are open (people cut by the picture's edge, the girl's hands on the ladder, the clockmaker's legs at the hatch, small dark hands of the mayor and the clockmaker, the mayor never looks at the pillow). One group of the last look got no judge's answer before the time was over. Goes on in run **52385138227** with the shorter camera check, up to about 02:30 UTC. Week 69 %.
- 28 Dec 2026, 18:22 UTC (cloud): **the check before a draw is minutes shorter without a graphics card.** The camera check drew 5 pictures a second only to read the focus; `sz/ours/tools/undrawn.mjs` lets it read without drawing: the same report to the letter, 31 instead of 157 seconds for a film of 12 s (the small film repeats its precheck about every 11 minutes). In every place that runs the check. The film run 52331301034 still has the old one; its next resume gets the new one. 1377 tests, four skills 0 leaks. Dio's word 17:51 UTC: go on; week 65 %.
- 28 Dec 2026, 17:20 UTC (cloud): film run 52331301034 goes on; with the kept stills one whole look at the repairs took 47 minutes, before more than 2 hours. Order: the film's final first; free run 29 Dec 08:03 UTC (Hindi) only while the week is under 80 %; no other new test before that.
- 28 Dec 2026, 16:45 UTC (cloud): **a small free model on GitHub's own machine: yes, one.** Run 52314968456, `small_proof.py` (16 planted faults, 65 right lines, 6 choices of a sketch; English and Hindi): qwen3.5:9b 14 named, 3 wrongly accused, 6 of 6, at most 3 minutes: good enough. gemma4:e4b (15 named, 15 accused), qwen3.5:4b (16, 40), qwen3:8b (10, 2), gemma3:12b (11, 5): not. Built in: `github/start_local_model.sh`, asked only for small questions, only while the other small models rest, never for writing or judging a film; a machine under 14 GB goes without it. The whole workflow is still not tried on GitHub. Base 05395c91 merged (new fixtures hat, board, paintbrush, stub green).
- 28 Dec 2026, 16:00 UTC (cloud): film run 52278047561 ended PAUSED, **still before its final**: 2 h 45 min of repairs with prechecks, 50 min machine rules, then the repair stills: a judge answers by file, so the same command runs twice or more, and every time all stills were drawn again (30 min each on a processor). Repaired in `pipeline/director.py`: stills of the same film are kept (`drawn_already`), and a fault a judge saw gone is asked again only when its own pictures changed (`qc/<slug>/repair_gone.json`). Two tests. The film goes on from its state.
- 28 Dec 2026, 15:35 UTC (cloud): **join tried dry**, see "The join, tried dry". It found one real fault of ours, repaired here: with the big library the writer's brief went over a free model's cap (40,000 letters), because every chisel of the workshop stood in the list of models. Now a place stands there, not its things; and the script brief no longer holds the mistakes of look, mix and upload. 1373 fast tests green. Running: `small` (run 52314968456), can a small model on GitHub's own machine answer the small questions (`small_proof.py`, planted faults).
- 28 Dec 2026, 13:00 UTC (cloud): **the free skills have a runner of their own**, `free_run.py` (in the built studio folder; source `sz/ours/skills/src/free_run.py`), with `github/free-video.yml`, `github/start_free_models.sh` and `guide/github.md`. The program walks the steps; every question to a model stands alone (no growing chat). Counted offline for one 48 s English video: 85 calls at best, about 155 with three repair rounds (before about 170 and a chat of millions of tokens). Quota empty: saves, prints one PAUSED line, goes on by schedule 08:10 UTC; time over: starts itself again. Proven with a fake model server and a stand-in studio (`tests/test_free_run.py`), **not yet** with a real free model, nor its workflow on GitHub (a schedule runs only from a default branch). `free_proof.py` is now a thin wrapper round it; states of older free runs cannot be resumed. Without a graphics card a film is drawn in small kept pieces; a final that was begun keeps its size of pieces. **Honest limit:** measured here 67 s for one picture of the final on 4 cores, so about 26 hours for a 47 s film: more than a private repository's free minutes; the guide says so and shows the way over the buyer's own computer. Base 577d9c51 merged. 1371 fast tests, strict build of all four green.
- 28 Dec 2026, about 11:00 UTC (cloud): free providers researched: `sz/ours/skills/src/guide/free_keys.md` (free skills only). The provider sites were not reachable from the cloud, so most numbers come from search summaries; Google's daily numbers are not official. First real numbers: the `MEASURED` line of the next free run.
- 28 Dec 2026, 10:55 UTC (cloud): buyer test, machine part, run 52274811205: org-claude-english (Windows), org-free-english and org-free-hindi (Linux) green from the zip alone; org-claude-hindi (macOS) still in its last step. Free run 52262328281, English: 26 turns, quota used up; its script was refused four times because every new detail of its OWN made-up story stood in no fact. Repaired: a made-up story is read for contradictions only (`director.OWN_STORY`, `studio.second_reader`); a true story as strictly as before. In work: `free_run.py` (runner of the free skills, a helper in an own worktree), the table of free providers (a helper). Every message to Dio: very short.
- 28 Dec 2026, 10:41 UTC, order from Dio (card allowed), AFTER the small film's final and the buyer test: **the free skills on GitHub without Claude**. 1. Quota empty: save, pause, one plain line when it goes on; it starts BY ITSELF after the new quota (08:00 UTC) from the saved step until the video is finished; the state lives for days. 2. Far fewer AI calls: code checks what code can; one call for what takes several now; never the same question twice; small free models for simple questions, the best only for script, scenes, judging. 3. All providers whose free keys are there, one empty = the next; list of providers with sign-up steps in the setup guide (a helper researches it, result: scratchpad free_providers.md). 4. Measure: calls a step, calls a video, days a video with 4 keys and with more (`MEASURED` line of `free_proof.py`, from 29 Dec). 5. Try a free model that runs on the GitHub machine for the simple questions; keep it only when good enough. Same quality, no check dropped, keys never in a chat or log.
- 28 Dec 2026, 10:39 UTC, order of work while Dio is away: 1. the small film's final, judged whole; real faults: repair the SKILL, draw only those seconds again; clean: write SMALL FILM DONE here with its place. 2. Buyer test until all four pass, again only what failed. 3. Free models from 29 Dec, 08:00 UTC, one language a day. 4. Prepare the join: what each branch (films, judge, 3D models, voice) brings into main and into the skills, order, clashing files; only the list and a dry trial on an own branch (start from `big_check/PLAN_FOR_THE_END.md` on dio/vigilant-edison-7onu99). The real join waits for the films and the 60 models.
- 28 Dec 2026, 10:40 UTC (cloud): free run 52262328281, Hindi: 5 turns, then no answer for an hour: the day's free quota is used (every Gemini model rests), no fault of the skill. Two models were never asked at all: the gateway says "cannot honor response_format" with 429, not 400 (`freellm.chat` repaired). Next start right after 08:00 UTC, ONE language a day. Order from Dio's main session: the film's final first, no big run between 12:30 and 13:30 UTC (two other films draw their finals), few tokens.
- 28 Dec 2026, 10:35 UTC (cloud): **the skill alone has drawn and judged its MID** (run 52230655662, older package, 340 minutes, ended PAUSED; script, camera and look passed, rough "fix", mid "reject" only because of the number of faults, about 60). Next is its ONE final; no second mid. Repaired from its list and notes: one fault seen in many pictures counts once (a pillow counted 11 times in `gaps`; grid and strip pictures are no longer asked), the judge names the thing that is stuck; the guide says where captions stand and that signs, cards and clocks stay above them, how a ladder is climbed, how soft things lie; `studio.py words` lists every word with its second; a precheck fault names its word; a browser that dies in the precheck is started again; brief and rule agree on the end (at most 20 s after the payoff).
- 28 Dec 2026, 10:21 UTC (cloud): the big check gone through again: what belongs to the four skills and was not in its patch. Repaired: the story's end the judge asks for (0-20 s before the end; half of the story shapes end on the payoff, a free judge refused them; in `build.py` only, the bot's own `brains/director` still says 3-20 s), `RULES_PACKET.md` says 3 cuts like the rule (the patch had made it 2), camera side 90 is the LEFT hand of a person (guide said right), the cue rate counted in `sz_rules` like in the mixer (35 cues in 45 s passed there and failed after the draw), wrong cues (card = car, seat = sea, कारण = कार, trained, portrait), an unknown mood is named at `new`, setup measures the disk of the chosen folder, dead commands and file names in MODEL_STANDARD and LOOK_LIBRARY, the Hindi rules no longer speak of the English skill, order of the description. Not ours: 53, 54 (wip/lib-en-lead), 69, 70, 73, 75, 76 (the automation, the join). **Buyer test prepared: `sz/ours/skills/BUYER_TEST.md`**, its machine part is the new proof `buyer` (four zips on Windows, macOS and Linux without a checkout).
- 28 Dec 2026, about 09:40 UTC (cloud): base 3ffcf652 merged (PR 116's conflict in `stagecheck.mjs`: the base's `hop` taken, it does the same as ours). Our script guide allowed two hard cuts, the rule three: guide repaired. Fixtures, tests and the strict build of all four green. Before a shared file is repaired: look at the newest wip/join-trial first.
- 28 Dec 2026, 09:05 UTC (cloud): run 52253109372 read: both free models write sketches, design and script now. Hindi (14 turns) died of ONE judge answer without JSON, English (19 turns) gave up after minutes. Repaired: such an answer is asked again; the talk is kept after every turn; it gives up after an hour without an answer, no longer after 40 refusals (one round over all models is 16). Three things lost turns in both languages and now stand at the end of the script brief: `"story": "own"`, the allowed niches, the word limit. A "no" of the free judge reaches the maker with its reason and place (`director.reason`, `judge_rules.form`). The word table of the lines missed the word limit by one in 107 of 5376 plan mixes (`hooked`). Base 5039018a merged. Fast tests: 1337 passed.
- 28 Dec 2026, 05:30 UTC (cloud): the big check's patch taken in (branch dio/vigilant-edison-7onu99, `BIG_CHECK.md` numbers the faults): finals that could never be drawn or passed (10, 23, 24), answers read for ever (12, 24, 25), lost music (13), swallowed faults (14), wrong Hindi numbers (16), Python 3.14 (1), Indian models that stop matching on 1 January (era end), wrong forms of `lines.json` told in words (27 to 29), 108 MB less in the Hindi skill (3), and more. **Left out on purpose, the bot's own files, for whoever holds them:** `make-video.yml`, `sz-cloud-render.yml`, `tts-ab.yml`, `sz_make.py` (`--queue`), `sz_gate.py`, `model_sheet.sh`, `test_sz_make.py`. The free brains' library path is rewritten in `build.py`, not in the brains (the bot reads them too). Backup before it: local tag `backup/before-big-check-1228` = the commit before on GitHub. The film run 52230655662 still has the older package: if it stops before or at the final, resume it, the new package then holds the repairs.
- 28 Dec 2026, 05:20 UTC (cloud): the small film passed its rough (run 52191256724) and left 21 notes as a buyer. **Worst find: our own word cleaner in `build.py` changed letters inside packed 3D shapes ("/sz/" in base64), so six of eight packed things of the English library were broken for every buyer** (barrel and all shop goods, shop front and inside, counter scale, coffee mill, cash register); the leak finder read the same data as words. Repaired, test over both libraries, drawn and looked at. Also: `precheck` now runs all three checks as the stage's rules read them, plus the library check, prints faults only and keeps the logs (before, a camera jump or an unsaved thing came up after the only rough); the look step makes its folder; a camera jump tells its limit; `CATALOG.md` ships with the English skill; guide lines for `railGrips`, doors, ladders, fonts, the judge's rounds and time. Not taken up: the listener's "supko" (one wrong word of one listener), camera plan read six times (the judge's own limit of three stands in SKILL.md).
- 28 Dec 2026, 04:46 UTC (cloud): base b1deedf5 merged (depot, ink pad, wall calendar; the stamp's gap is the base's 16 cm now). `stage_fixture/film.js` still differs from the base on purpose: our scenes lean, leanwall, leanbow, cardup live there. **Never take the base's whole file.** Proven here: 1296 offline tests, strict build of all four, 9 fixtures. A manual full run (`workflow_dispatch` of `skill-proof.yml`) holds at most 5 machines at once and takes 7 to 17 minutes.
- 28 Dec 2026, 02:13 UTC (cloud): base 947a0c06 merged (one conflict, `stage_fixture.sh`: both sides' modes kept). Proven here only: 1296 offline tests, strict build of all four (0 leaks, 0 undecided), 16 staging fixtures. `stampgap` was red in the base too: since the stamp is held at its neck, 8 cm lower only puts the knob into the palm; the planted gap is 14 cm now, the checker is untouched. Full GitHub run of this state green (52224232326). For whoever holds the ticket counter props: the base can take our `stampgap` line in `stage_fixture/film.js` as it is. The cloud session cannot write to PC sessions (needs the user's yes on a trusted device), so read this log.
- 28 Dec 2026, 00:00 UTC (cloud): base 732da5d7 merged (backup: local tag before-base-merge-1228, commit 7c1778a4 on GitHub). The base's `sunk` was our older one: ours stays, one rule per fault; feelings, persons, sketch texts stand once. Found while merging: in the skills the judge's question to the maker went to a fresh stranger, never to the maker (Python had fixed the default before studio.py could change it); both ways repaired and tested (`readers()` in studio.py).
- 27 Dec 2026, 23:45 UTC (cloud): on the processor one round of the rough's machine rules took 65 minutes; its camera check drew half-size pictures nobody looks at: now tiny ones, same report word for word, 56 to 23 seconds here. The film proof tells its notes, refusals and verdicts in the log.
- 27 Dec 2026, 20:10 UTC (cloud): the machine names who sinks, hangs or leans at the look picture already; cards that a film moves after the draw are measured where the viewer sees them; stagecheck no longer dies when somebody comes back into a film; a newer skill's setup updates an existing studio and leaves the buyer's own changes (`.shipped.json`). Cloud can draw stills and run the staging fixtures itself.
- 28 Dec 2026: impossible pictures: eight scenes drawn, looked at and read by the judge: wanted oddities are understood, a real fault beside them is named in 2 of 7 only. Helpers moved into the repository. Free proof waits as long as a refused model asks for and can be paused. Film proof gives a sign of life.
- 27 Dec 2026: base 15b02aea merged. Judge and maker can talk (`notes.json`, question by file). Rule `sunk` proven. Three sketches and a blind pick proven better. Judge v9 is in.
