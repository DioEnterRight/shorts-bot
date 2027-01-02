# BIG CHECK, 27 and 28 December 2026

Checked: `main`, `wip/four-skills` (read at 5bbca692, patch made for 8c0ff8ff), `wip/lib-en-lead` (037ed3ef), the proof branches, the four built skills, the GitHub runs. `wip/test-video-en` was not on GitHub.
Nothing on another branch was changed, nothing deleted, nothing posted, no GitHub machine used. **85 faults: 9 blocker, 28 high, 34 mid, 14 low.**
BLOCKER = a buyer or the bot stops there for sure. Every fault is proved; what is only a suspicion stands under "Doubts".

## What to do with it

1. **This branch** repairs what nobody else holds: posting, the Blender check, workflows, and the missing bridge from a finished skill film to the Post queue. It waits for the join at the end.
2. **`big_check/for_four_skills.patch`**: the tested repairs for the session on `wip/four-skills`, all together:
   `git fetch origin dio/vigilant-edison-7onu99 && git show origin/dio/vigilant-edison-7onu99:big_check/for_four_skills.patch | git apply --3way --index`
   Made for 8c0ff8ff. The whole offline suite passes on it (1321 tests, 37 of them new, and the 4 slow skill tests); the last three small repairs ran with their own tests only. The skills' smoke test passes in org-free-english and org-claude-hindi (23 steps each, from the look to thumbnail and end card, small pictures, a tone as voice). The four skills build with 0 leaks and 0 undecided, Hindi 202 -> 91 MB, English 120 -> 92 MB.
3. **`big_check/for_lib_en_lead.patch`**: for the session on `wip/lib-en-lead` (made on 037ed3ef): Indian models from 2027 on, the umbrella, the new models in both library tables. 53 library tests pass. `sz/ours/lib/*/INDEX.json` can also be made new: `python sz/ours/tools/lib_split.py sync`.
4. **`big_check/PLAN_FOR_THE_END.md`** and **`big_check/at_the_cleanup.patch`**: what stays, in which order to join, the backup command, and what posting needs when `make-video.yml` goes. Only for the very end.

## What the owner decides

- Hard cuts: the machine allows 2, the film brief says 3 since 27 December. The patch says 2 (the stricter one).
- Story end: the judge wants 3 to 20 seconds after the payoff, half of the story shapes end on the payoff. Not in the patch.
- Where the finals of the ORG films are drawn when only the four skills stay: free machines are too slow, Modal gives only a small free credit.
- YouTube 11 instead of 10 in 24 hours: still 10 films a day, the eleventh place is only air.
- The red "Dependency audit" stays red until Pillow brings a repaired version; the four-skills session decided to silence nothing.
- Three films ready instead of two costs one extra film once.

## Not proved

- No whole film was made by a skill alone yet; the proof runs of the four-skills session are on it.
- Repairs that ran only in tests or by hand, not with a real film: a moved opening in `repairs`, the final drawn again after a yes, own voice, a real listener for Hindi numbers.
- The bridge and all posting repairs ran only with fakes, never with a real release or post.
- The Hindi ward without its lamp is a stop-gap: the library session gives the ward its own lamp, then the four lines in `build.py` go.


## All faults, worst first

| nr | how bad | fault | where it belongs | now |
|---|---|---|---|---|
| 1 | BLOCKER | Mac buyers can never set the studio up; Windows buyers with the newest Python neither | four-skills | in the patch |
| 9 | BLOCKER | A story with a sack, a bag, a board game (बोरे, बोर्ड गेम) cannot be mixed: the program stops | four-skills | in the patch |
| 10 | BLOCKER | Free skills: after a rough or mid with 3 or more faults the final can never be drawn, and a final can never pass | four-skills | in the patch |
| 11 | BLOCKER | Claude skills: `judge <video> look` stops with an error on the way SKILL.md gives | four-skills | in the patch |
| 23 | BLOCKER | A repair that also moves the opening: the final can never be drawn | four-skills | in the patch |
| 24 | BLOCKER | `repairs`: the reader says "unsure" or leaves it out, and the same answer is read for ever | four-skills | in the patch |
| 49 | BLOCKER | The builder breaks the packed meshes of the skills (buyer gets broken things); after the join it also stops | four-skills | in the patch |
| 68 | BLOCKER | The ORG film maker cannot put its film into the post queue | four-skills | in the patch |
| 69 | BLOCKER | Free GitHub cannot draw the ORG final, and the maker only draws on its own machine | four-skills | text below |
| 3 | HIGH | The Hindi skill carries 108 MB of our proof pictures and GLB copies that nothing opens | four-skills | in the patch |
| 12 | HIGH | A right answer with its reason counts as "no answer", and the skill then finds that same answer for ever | four-skills | in the patch |
| 13 | HIGH | After about 4 to 6 films of one mood there is no music left, and the next film cannot be drawn; "another track is taken" also wipes the maker's cue list | four-skills | in the patch |
| 14 | HIGH | Film judge: a real fault is swallowed by an old "small" one at the same place | four-skills | in the patch |
| 15 | HIGH | A film of 21 parts asks only 5 to 7 readers a turn, and one bad answer throws all 21 away | four-skills | in the patch |
| 16 | HIGH | Hindi: a wrong number in the voice counts as heard right | four-skills | in the patch |
| 17 | HIGH | Every buyer's thumbnail carries the words "MY CHANNEL" | four-skills | in the patch |
| 25 | HIGH | Free skills: a judge who leaves numbered questions out blocks the script for ever | four-skills | in the patch |
| 26 | HIGH | Drawn again after the judge's yes: the new final needs no judge | four-skills | in the patch |
| 27 | HIGH | Hindi skill: without "lang": "hi" the English rules are asked | four-skills | in the patch |
| 28 | HIGH | A slip in lines.json is told as "the online service does not answer, wait" | four-skills | in the patch |
| 29 | HIGH | A wrong form of lines.json stops every command with a Python error, `next` too | four-skills | in the patch |
| 35 | HIGH | Claude Hindi: style desi_jugaad promises its own numbers, neither the maker nor the machine gets them | four-skills | in the patch |
| 36 | HIGH | The script judge asks "3-20 s after the payoff"; half of the story shapes end on the payoff | four-skills | text below |
| 37 | HIGH | Film briefs allow 3 hard cuts, the machine fails the film at 3 | four-skills | in the patch |
| 50 | HIGH | The join of lib into four-skills: 5 conflicts, 3 judged models lose their proof, --strict fails | both  | text below |
| 51 | HIGH | From 1 January 2027 (4 days) the everyday Indian models stop matching | lib-en-lead, four-skills | in both patches |
| 52 | HIGH | Hindi ward set asks for an English library file: the film's render stops | lib-en-lead | stop-gap in the patch |
| 53 | HIGH | New models are not in the library tables: `studio.py library` does not show them; the Hindi table cannot be synced | lib-en-lead | in the library patch |
| 56 | HIGH | A net hiccup of seconds throws away a finished 3-hour film | nobody | repaired on this branch |
| 57 | HIGH | YouTube posts slide 12 min later every day, then one film a week never reaches YouTube | nobody | repaired on this branch |
| 58 | HIGH | One film whose release is gone blocks all posting for ever | nobody | repaired on this branch |
| 60 | HIGH | After the cleanup every post would crash: the post step needs the film workshop | four-skills | in the patch |
| 61 | HIGH | After the cleanup the ticker dies and the numbers stop | nobody | patch for the cleanup |
| 62 | HIGH | A good Blender final is thrown away because the small preview begins with a black picture | nobody | repaired on this branch |
| 70 | HIGH | The maker's memory is never saved on GitHub, so films will repeat | four-skills | text below |
| 74 | HIGH | Checks red on every PR and lib push: pillow advisory with no fixed version | four-skills and lib-en-lead  | text below |
| 75 | HIGH | Daily video is made only as fast as it is posted (Blender 123-171 min, upload every 144 min) | nobody | text below |
| 2 | MID | A buyer who saved one own thing never sees a new model of ours | four-skills | in the patch |
| 4 | MID | A broken download of the offline voice is called ready for ever | four-skills | in the patch |
| 5 | MID | A file saved by PowerShell or Notepad makes the studio ask for sources of a made-up story | four-skills | in the patch |
| 6 | MID | An old camera plan still counts after the script got another line | four-skills | in the patch |
| 7 | MID | A computer that does not tell its graphics card gets no picture at all | four-skills | in the patch |
| 18 | MID | The judge never asks the maker: a fresh reader who knows nothing answers for it | four-skills | in the patch |
| 19 | MID | Hindi and money lines that are right are refused by the machine, and no repair can be right | four-skills | in the patch |
| 20 | MID | The very last command refuses a finished film | four-skills | in the patch |
| 21 | MID | The judge looks at the wrong seconds: the strips stop at 24 and 32 s, a repaired hand is looked for elsewhere | four-skills | in the patch |
| 30 | MID | `new` stopped in the middle: the name is dead | four-skills | in the patch |
| 31 | MID | Windows: a set-up into a folder with Hindi letters ends in an error | four-skills | in the patch |
| 32 | MID | A light name that is not exact gives another light, without a word | four-skills | in the patch |
| 33 | MID | The buyer's own voice: one missing recording is a Python error | four-skills | in the patch |
| 38 | MID | English skills send the AI to a book that is not in the skill | four-skills | in the patch |
| 39 | MID | Free skills: the library index named in the maker's rule does not exist | four-skills | in the patch |
| 40 | MID | Our channel's words reach the buyer: "for the the channel channel", and "the channel ki case file." to copy | four-skills | in the patch |
| 41 | MID | Free plan contradicts itself: hook length against line 1, "every odd line short" against the word list | four-skills | in the patch, a part by hand |
| 42 | MID | Free script brief asks for "intended" entries but never says which words are allowed | four-skills | in the patch |
| 43 | MID | Free final brief fights guide/package.md and speaks of posting | four-skills | in the patch, a part by hand |
| 44 | MID | Each language skill talks about the other one | four-skills | in the patch, a part by hand |
| 45 | MID | The mistakes log in every brief and every judge question is our workshop diary, with broken sentences | four-skills | in the patch |
| 46 | MID | build.py turns real commands and file names in the books into nonsense | four-skills | in the patch, a part by hand |
| 54 | MID | umbrella.js crashes on load (it ships in the English skills) | lib-en-lead | in the library patch |
| 59 | MID | The store of 2 films is too thin; a slot is given up while its film is nearly ready | nobody | repaired on this branch |
| 63 | MID | Watch time is missing for every film after the 200th | nobody | repaired on this branch |
| 64 | MID | A hanging Instagram kills the job before YouTube, again and again | nobody | repaired on this branch |
| 65 | MID | A missing Instagram secret also stops YouTube and the queue | nobody | repaired on this branch |
| 71 | MID | The ORG maker takes its font from the old engine's folder | four-skills | in the patch |
| 72 | MID | A finished ORG video would tell YouTube "altered or synthetic: yes" | four-skills | in the patch |
| 73 | MID | Joining as it is makes main at least 9 times bigger for ever | four-skills, lib-en-lead | text below |
| 76 | MID | The Hindi drone film has no priority anywhere | four-skills, lib-en-lead | text below |
| 77 | MID | Free skill proof dies on the free quota | four-skills | text below |
| 78 | MID | Two paid film proofs run at once; the old one tests a stale commit | four-skills | in the patch |
| 79 | MID | Cloud GPU render (Modal credit) runs on every push of the pull request | four-skills | in the patch |
| 8 | LOW | "Change the two names below" in config.yaml: nobody reads them | four-skills | in the patch |
| 22 | LOW | Four small proven ones | four-skills | in the patch, a part by hand |
| 34 | LOW | Small Python errors a buyer can see | four-skills | in the patch |
| 47 | LOW | Claude briefs demand a true story though made-up ones are allowed, and carry our test note | four-skills | in the patch |
| 48 | LOW | A book the skill points to tells the AI to have the buyer pay other AIs | four-skills | in the patch |
| 55 | LOW | Test scenes and unjudged files are shipped in the skills | four-skills | in the patch |
| 66 | LOW | A new film with an old title is written down as posted, but never uploaded | nobody | repaired on this branch |
| 67 | LOW | Titles over 90 letters are cut, and the check against a second upload then fails | nobody | repaired on this branch |
| 80 | LOW | "Test mode: no keys used" Make spends Modal credit and can die on it | four-skills | in the patch |
| 81 | LOW | Posting job installs unpinned packages beside the upload tokens | nobody | repaired on this branch |
| 82 | LOW | Typed input is pasted into a shell script that holds API keys | all three | repaired on this branch |
| 83 | LOW | Every job of Make video starts with a write token | nobody | repaired on this branch |
| 84 | LOW | A failed model sheet does not say which rule failed | four-skills, lib-en-lead | in the patch |
| 85 | LOW | Skill proof does not rerun when most of the skill's source changes | four-skills | text below |

## New ideas (none is in the ORG pack)

**Set-up and size (checked by the lead)**
- Loop ending: the last picture flows into the first one, so a Short plays twice unnoticed (the pack has nothing on it): one line in the camera brief, one question for the final's judge.
- Two hooks, one film: draw only the first 3 s twice (cheap), the buyer posts the second one a week later or tests it.
- One drawing, two languages: who has a Hindi and an English skill gives `lines.json` in the other language to the same `film.js` (all times come from the words already); costs one voice, not one film.
- Topic from comments: the buyer pastes the comments of the last video, the skill offers three next topics out of them.
- Festival clock for Hindi: Makar Sankranti 14 January, Republic Day 26 January, then Holi: `new` offers a fitting topic two weeks before.
- `studio.py report`: one small file (versions, last step, last error, no private words) that a buyer sends when something breaks.
- `studio.py estimate`: draws one still, says how long rough, mid and final take on this computer, before the buyer says yes.
- Quiet test: one fresh reader sees the film without sound and says what happened; when he cannot, the pictures do not tell the story.

**Judges, sound, voice code**
- A test that simulates 60 films of one mood and one style through sound, look and variety: it would have shown fault 5. (Variety 40 to 150 films and look 60 films: run here, never empty.)
- A test that plays one whole video in each BUILT skill with canned judge answers, one of them badly formed, one with reasons: it would have shown 1, 3, 4, 7 and 10.
- `package` also writes captions.srt from timeline.json for the upload (the pack has none): the words and times are there already.
- Tell the reader's progress: "14 of 21 parts read", so a buyer does not think it hangs.
- When an answer cannot be used, write the reason into the next ask file (one line); free models then repair their form.

**The buyer's way, step by step**
- `voices --samples` was silent for 4 minutes on a dead net: say each name as it goes, stop after two silent ones.
- After a fault in the final say the whole way: repairs, draw final, judge final (now only "judge final").
- `next` could show how many steps are left, so the buyer sees the end.

**What the AI reads**
- Add check_words.py's three word lists to build.py's `one()`: ghosts() misses wrong folders (lib/hi/INDEX.json), file names in studio.py messages (CATALOG.md) and ".jsonl".
- Let the free brief print only the MISTAKES section of its step (script reads no hand or light lines): a much shorter read for a weak model.

**Model library**
- Animal kit (dog, cat, cow, buffalo, horse): neither our library nor the ORG CATALOG.md has one; story asks in data/missing_models.jsonl include toy_dog, toy_cat, longhorn, buffalo, golden_bull, fox.
- Small story things asked and found nowhere: mug, gavel, funnel, bathtub, furnace, old microphone, globe.
- A 2-minute "every library page loads" test (the probe used here, lab/library/wsrun/sz/ws/probe_load.mjs) would have caught umbrella and the ward lamp.
- A test that sets the matcher's year to next year for every "present day" model would catch the next year change early.
- After fault 1, let build.py unpack one mesh per skill with node as a last gate.

**Make, upload, post on time**
- Token watch: once a day ask Meta's `debug_token` for the end date and open one issue 14 days before (FlatFrameDocs lost its Instagram that way on 26 Nov).
- Give Instagram the skill's own thumbnail: put thumbnail.png in the release and send it as the Reel's cover.
- Post the skill's "pinned comment" as the first comment, then the owner only taps "pin".
- `take` could also pick up daily films that are in a release but in no history (6-48 h old): it would have saved the film of fault 1.

**The last step: join and cleanup**
- A topic bank job: sz_make needs a story (stories.json has 10); the old pipeline's ideas.py already picks topics and could feed it (ORG has org-niche research text only, no program).
- Make the backup a button (workflow) so it needs no PC and can be repeated before every cleanup step.
- Put the four built skill zips on a GitHub release after the join, so a buyer file is always the tested one.

**GitHub machines and tests**
- Let ticker.py skip a Make start while one is already running: no more red "cancelled" rows.
- skill-proof `tests` job repeats what the PR's Checks already runs (same ~1290 tests): drop it while PR #116 is open, save ~12 machine minutes a push.
- The one Ticker machine runs all day; the Post workflow's own run could check "is Make due" and dispatch it, then the ticker could sleep when GitHub's cron works.
- Run the odd-picture judge reading (not only draw) once on the final commit before calling the four skills done.

## Doubts, not proved

**Set-up and size (checked by the lead)**
- setup.py measures the free disk of the folder you stand in, not of the folder that is chosen.

**Judges, sound, voice code**
- PROVEN, small: word starts of 3 letters ring wrong in the cue draft: card and कारण = car engine, trained = train, portrait = harbour, seat = water, till = cash desk (sz_sound.starts); the maker should correct it, few will.
- The cue rule is counted two ways (mixer: film without its 1.35 s tail; sz_rules: whole film), so 35 cues in 45 s pass the mixer (.802) and fail the final (.778) after everything is drawn. By arithmetic, not run.
- lines.json without "lang" in a Hindi skill is read as English: the story stage passes 8 of 8 without the Hindi tests (run), later the pace asks 230-250 words (not run).
- Free briefs and judge texts are cut at 24000 letters; only the mistakes list is cut today, a longer MISTAKES.md would lose its end silently.
- Not read deeply: hand_measure, opaque_check, opencheck, walkcheck, model_lib, lib_film, look_film (workshop tools). stagecheck, hand_rules, motion_pairs were read, not run: no fault proven.

**The buyer's way, step by step**
- Set-up killed while .venv is made: bin/python is there, pip not; every later set-up would stop at pip. Not tried.
- `judge rough` with the real rules had said nothing after 9 minutes here (no graphics card, busy machine): an AI whose command limit is 10 minutes may never get through.
- `thing ... judge` can meet the same "same answer for ever" as fault 2; not tried.
- An answer with a second {...} after the JSON is put away without a word that it was unreadable; the AI only sees the question again.
- After three readings the text "Stop polishing" stays also when the part was written new.
- Mood words are not checked: "angry,zzz" is accepted.

**What the AI reads**
- guide/camera.md says side 90 = "at their right hand"; camera_plan.py and lib/camera_ride.js say 90 = the +x side. For a person facing +z those look opposite (not run).
- guide/camera.md "about 2.5 words a second" for moves; the English voice is 3.8-4.2 (no run of a film to see the harm).
- `look --anchor look_frames/day_kitchen` (no file name ending) seems to fall back silently to another pack picture (sz_rules.py look_auto), not run.
- english free craft: a weak model may copy the English "proof" example; the Hindi free craft's worked example and "ghost" sample are English too.

**Model library**
- clay_pots, kattumaram "IN", watch models "England" (needs say "India"/"UK"); may be on purpose to keep them in lib/en, then lib_split needs an override.
- hostel_drone, bombay_taxi, jeweller_shop have no GLB yet: director.facts() hides them, so a Hindi drone film using props/hostel_drone gets model:no-facts until it is saved.
- examples/ inside the skill engine import ./core/... that only works when copied to an episode root.
- ward set: other `.catch(() => null)` imports of the same kind would 404 the same way (only this one found by grep of dynamic imports).

**Make, upload, post on time**
- A Post job killed in the middle of the YouTube upload leaves "pending"; the next run marks the film Instagram-only (proven with a fake). It is the safe side against a double upload, so I would leave it.
- The second Instagram way (litterbox) answered HTTP 412 both times it was needed on 14 Dec; maybe it never works.
- Instagram gives up after 2 tries 12 min apart, also on Meta's own "transient" error; `instagram_max_attempts: 4` would have had 48 min (untested).
- Make is near its limit: 133 of 144 min on average. Other branches' renders on the same 20 slots can push it over.
- The Claude token (`setup-token`) should last about a year and the Instagram Page token has no end date in the code's note; I could not see either's real date.

**The last step: join and cleanup**
- UNPROVED: the story job on a GitHub runner may run out of its 330 minutes before a final (not run).
- UNPROVED: 10 films a day with MODEL="opus" (sz_make.py:41) will likely hit the Claude usage limit; free models cannot draw pictures (sz_make.py:151).
- UNPROVED: tests/test_branding.py did not end within 280 s in my slim copy (machine was busy); not judged.
- UNPROVED: main-fsxsn3 and claude-state* add no own file content, but I did not read their commit messages for notes worth keeping.

**GitHub machines and tests**
- Unproved: claude-code 2.1.346 says it does not know `claude-sonnet-5-6` and assumes a 1M window; a long film sitting might overflow.
- A hand-started Make or "Throw away ready videos" can be silently cancelled while another run of the same group waits (13 pending Make runs were cancelled today, all automatic).
- The Hindi "clear voice 0.82 vs 0.83" may repeat on real Hindi films with the free edge voice; seen once, on the test story.
- Render chunks use the live pool in waves; heavy build pushes may stretch a Make past its 180 min farm wait (longest chunk wait 86 min, partly its own max-parallel).

# Every fault with file, line, proof and fix

## Set-up and size (checked by the lead)

### 1. Mac buyers can never set the studio up; Windows buyers with the newest Python neither   [BLOCKER]
- where: wip/four-skills sz/ours/skills/src/setup.py:48 (`>= (3, 11)`, no upper end), src/SKILL.md section 1 (`macOS brew install python`)
- proof: Homebrew's `python` is 3.15 today (homebrew-core Aliases/python -> python@3.15). `pip install --dry-run --only-binary=:all: --python-version 3.15 -r requirements.txt` for macOS arm64 and win_amd64: `No matching distribution found for onnxruntime<2,>=1.14 (from faster-whisper)`. 3.11, 3.12, 3.13 and 3.14 resolve. The offline voice (`kokoro-onnx==0.6.1`) needs Python below 3.14: fails on 3.14 too. `--check` says OK to all of them.
- fix: big_check/for_four_skills.patch (python): the studio looks for 3.13, 3.12 or 3.11 on the computer, `--install-tools` installs one, SKILL.md names `python@3.13`. Tested with 5 versions (test file in 08).
- held by: wip/four-skills

### 2. A buyer who saved one own thing never sees a new model of ours   [MID]
- where: wip/four-skills 409dc363 sz/ours/skills/src/setup.py bring(); studio.py c_thing "save" writes into both library tables
- proof: the update of an old studio was repaired by the four-skills session itself today (de20444f). One gap is left: `thing save` changes lib/INDEX.json and models/INDEX.json, so bring() takes them for the buyer's own files and leaves them for ever. New models arrive as files, but in no table, and `studio.py library` never shows them.
- fix: for_four_skills.patch: these two tables are joined (ours new, the buyer's own things kept). Tested, also twice in a row.
- held by: wip/four-skills

### 3. The Hindi skill carries 108 MB of our proof pictures and GLB copies that nothing opens   [HIGH]
- where: wip/four-skills sz/ours/skills/build.py:218 (the tree of lib/hi takes cast/proof/ along), :237-239 (GLB)
- proof: 202 MB built, of it `lib/hi/cast/proof` 70 MB and `models/glb` 38 MB; no .js, .py or .mjs of the skill opens one while a film is made (only model_lib.py, the workshop's saver). The comment in build.py itself says "our proof folders are not shipped".
- fix: for_four_skills.patch (slim). Hindi 202 -> 91 MB, English 120 -> 92 MB (zip 77 MB), 0 leaks, 0 undecided; `director.facts()` gives exactly the same table before and after for both languages.
- held by: wip/four-skills

### 4. A broken download of the offline voice is called ready for ever   [MID]
- where: wip/four-skills sz/ours/skills/src/setup.py offline_voice()
- proof: a test server that cuts after 1000 bytes: run 1 error, run 2 error, run 3 `offline voice ready`, both files 1000 bytes. Nothing ever loads them again.
- fix: for_four_skills.patch (download): loads into `.part`, gives the real name only at the end. Tested.
- held by: wip/four-skills

### 5. A file saved by PowerShell or Notepad makes the studio ask for sources of a made-up story   [MID]
- where: wip/four-skills sz/ours/skills/src/studio.py load() (utf-8) against written() (utf-8-sig)
- proof: lines.json with `"story": "own"` saved as UTF-8 with BOM: `a true story needs two sources that were really read ...`. The file is accepted by one function and read as missing by the other. The buyer's AI has no way to see why.
- fix: for_four_skills.patch (bom): ep_of() writes the video's .json, .md and .js files plain once (also UTF-16). Tested.
- held by: wip/four-skills

### 6. An old camera plan still counts after the script got another line   [MID]
- where: wip/four-skills sz/ours/skills/src/studio.py passed(): only the script's pass is tied to its words
- proof: camera passed, then a line l99 added and the script passed again: `passed("camera")` stays True, `next` goes on to the look, and l99 has no camera.
- fix: for_four_skills.patch: a pass counts only while the plan has a row for each line. Tested: False after the new line, True as long as only words change (no extra judge for a changed word).
- held by: wip/four-skills

### 7. A computer that does not tell its graphics card gets no picture at all   [MID]
- where: wip/four-skills sz/ours/skills/src/studio.py pencil(); setup.py drawing_device()
- proof: on a machine without `lspci` the answer is None, card.txt says "card", every drawing ends in "Error creating WebGL context". With the processor (ORG_SOFT=1) the same drawing works.
- fix: for_four_skills.patch: no answer = the processor draws, and one line says how to switch the card on. A set-up stopped half way (.venv without pip) is made new too. The first is tested, the second not.
- held by: wip/four-skills

### 8. "Change the two names below" in config.yaml: nobody reads them   [LOW]
- where: wip/four-skills sz/ours/skills/build.py desk() (config.yaml text); src/studio.py package `--channel`
- proof: only `skill` and `lang` are read (studio.py CFG). A buyer writes the channel once, and the film leaves without it.
- fix: for_four_skills.patch (channel): `package` takes the handle from config.yaml when no `--channel` is given. Tested.
- held by: wip/four-skills

## Judges, sound, voice code

One patch for everything marked "in the patch": `for_four_skills.patch` (16 files, 699 lines, `git apply --check` on wip/four-skills 5bbca692 = ok).
Tested in lab/desk: built copies of the skills with the patch, a clean build of org-free-hindi (0 leaks), and with the patch the tests of director, director_1f3, film_judge, judge_rules, one_draw, camera_plan, intended,
maker_talk, judge_quality, look, variety(+wiring), sz_rules, sz_sound, sound_approved, sz_reviewed_audio, skills, persons: all pass. No limit and no question was loosened. The patch adds no new tests.
All paths are on wip/four-skills. Every "proof" ran the BUILT desk (dist/org-*/studio) or the same file copied to lab.

### 9. A story with a sack, a bag, a board game (बोरे, बोर्ड गेम) cannot be mixed: the program stops   [BLOCKER]
- where: wip/four-skills pipeline/sz_sound.py:585 (`from .sound_library import reviewed_audio`); sound_library is in `left_out.json`, not in the skills
- proof: 12-line story with "sacks" / "बोरे", `python -m desk.org_sound plan` puts an approved sound into events.json, then `... mix --stage mid` in org-claude-english and org-claude-hindi:
  `ModuleNotFoundError: No module named 'desk.sound_library'`. All four skills carry the same file and the same approved list, so rough, mid and final all stop at the mix. The approved words are sack, bag, mailbag, बोरे, बोरी, piece, board, game, बोर्ड, गेम.
- fix: in the patch: move the import into the `else:` branch, the only place that needs it. Tested: mid and final mix run through in both.
- held by: wip/four-skills

### 10. Free skills: after a rough or mid with 3 or more faults the final can never be drawn, and a final can never pass   [BLOCKER]
- where: pipeline/director.py:1298 (`repairs`), :1410 (`earlier` of the final), :1221 (`dress`); sz/ours/skills/src/studio.py:265 (a free reader gets the first 8 pictures)
- proof (a): 7 open faults of 1 s each: the ask file asks about 7 faults but lists 7 stills, t2.00 to t14.00, so only 3 faults have a picture. An honest reader ("gone" where it sees, "unsure" where it does not) -> `reject, 4 fixes: nobody said whether this is repaired`. Again -> the same. `mid_repaired.json` is never written, so Gate B stays shut.
  (b) final: pictures given = sight, t1.78, t1.78_grid, t12.59, t12.59_grid, t16.09, t16.09_grid, t19.59; asked about faults at 22 s and 36 s -> `reject`, again -> `reject`, `passed(final)` False.
- fix: in the patch: `repairs` asks in groups whose stills fit (no fault without its picture, also none left out past MAX_EARLIER 30); the grid copies go last, so 7 different moments are seen, not 4; what `repairs` called gone on this very film is not asked again
  without a picture (free only). Tested: 7 faults = 4 asks, each with its pictures, -> pass; the final -> pass.
- held by: wip/four-skills

### 11. Claude skills: `judge <video> look` stops with an error on the way SKILL.md gives   [BLOCKER]
- where: pipeline/look.py:598 `jpg.write_bytes(...)`; called for a film without a look plan by sz/ours/skills/src/studio.py:144
- proof: real engine and real Chrome in lab: episode made exactly as `studio.py look` does it, folders afterwards: cast core kit lib props refs sets tex world, no `look/`. The still is drawn, then
  `FileNotFoundError: .../episodes/fresh2/look/frame.jpg`. (With `--plan`, and in the free skills, plan.json makes the folder, so it is not seen there.)
- fix: in the patch: `jpg.parent.mkdir(exist_ok=True)` before it. Tested with the same run: frame.jpg is there.
- held by: wip/four-skills

### 12. A right answer with its reason counts as "no answer", and the skill then finds that same answer for ever   [HIGH]
- where: pipeline/judge_rules.py:345,353,360,371 and pipeline/director.py:541 (whole string must be the bare word), director.py:918; studio.py c_judge forgets an answer only when judge = "none"
- proof: real `studio.py judge bori script` (org-claude-hindi). The question says "Name each line that sounds translated", the reader answers `"o2": "no: l3 and l9 sound like a school book"` ->
  `variety question 2 is not answered ... fix: judge this one again`. The lines l3 and l9 are lost, no new reader is asked, runs 3 to 5 print the same and then "Stop polishing: the idea of the named part is wrong". At a picture step it is stuck at once:
  `"v01": "none, all things are closed"` -> fix, fix, fix. Same for "gone: repaired", "ok: fist round the handle", "yes, it fits". And `{"verdict":"fix","answers":{"w1":"no: the captain appears after the cut"}}` is thrown away as unreadable.
- fix: in the patch: `closed()` takes the first word when a stop follows it (as `said()` does for yes/no since 25 Dec); a "no" on a Hindi question keeps the judge's own words; c_judge calls `brain.forget()` when only questions stayed open. Tested.
- held by: wip/four-skills

### 13. After about 4 to 6 films of one mood there is no music left, and the next film cannot be drawn; "another track is taken" also wipes the maker's cue list   [HIGH]
- where: pipeline/sz_sound.py:256 (a track rests 10 films, no way out), :472 (`plan --again` writes a new draft events.json); studio.py `final_sound` runs `--again` by itself
- proof: 14 tracks on disk are not "noisy". 60 films simulated with S.plan: without mixkit.co 52 to 56 of 60 fail in every mood set tried, the first one at film 4 to 6 (`no track fits scene l1 (sad ...)`); with it: sad 54, grand+shock 51, calm+hopeful 19, all moods mixed 0.
  A failed film never enters the history, so that mood stays shut. `ensure()` only logs it; the mix reads music_plan.json without a check.
  Cue list: 47 cues marked as corrected by the maker, after `plan --again`: 0.
- fix: in the patch: rest 10, else 6, 3, 1, 0 films; mood, noise and length stay as strict. `--again` changes only the music. Tested: 0 of 60 fail in all 12 runs.
- held by: wip/four-skills

### 14. Film judge: a real fault is swallowed by an old "small" one at the same place   [HIGH]
- where: pipeline/film_judge.py:680
- proof: real `look()` on a 6 s film. Rough: "one finger is thin", noticed "frame" -> F1 small. Final: the reader names "the whole hand has come off the arm and floats" at the same person and seconds -> `F1 small, open 0, dropped []`. The final passes and the new fault stands nowhere: small ones are never asked again.
- fix: in the patch: only an OPEN old fault may stand for a new one; the second look decides; the small one closes when the new one is open. Tested: `F1 gone, F2 open`.
- held by: wip/four-skills

### 15. A film of 21 parts asks only 5 to 7 readers a turn, and one bad answer throws all 21 away   [HIGH]
- where: pipeline/film_judge.py:435,456,469,546,594,658 (`ex.map` cancels the waiting jobs when the first one raises "waiting"); sz/ours/skills/src/brain.py `forget()`
- proof: 42 s film in org-free-english: `fresh readers asked: 7`, the next turn 6, and so on; every turn takes all pictures out of the film again. With all answers there and ONE of them `{"fault": "none"}`: `answers thrown away: 21 kept: 0`, `asked again: 21` (measured with only the ex.map part repaired).
  Also `{"F1": "real"}` instead of an object: `AttributeError: 'str' object has no attribute 'get'`, the same loss.
- fix: in the patch: `every()` lets each job write its question; an answer asked twice in one run is put aside alone. Tested: 21 asked at once, one bad answer -> `waits for 1` -> read.
- held by: wip/four-skills

### 16. Hindi: a wrong number in the voice counts as heard right   [HIGH]
- where: sz/ours/skills/src/hear.py:44 (digits have no sound in SOUNDS, so "" == ""), :68 (digits are not switched off, org_voice.hear does it)
- proof: `compare("उसने 40 बोरे उठाए", "उसने 90 बोरे उठाए")` -> alike [('40','90')], named []. `48000 रुपये` against `500 रुपये` -> alike. The story rule itself tells the writer to use digits ("48000 रुपये"). The other way round "चालीस" heard as "40" is named as wrong.
- fix: in the patch: with a digit on either side both must be the same number; the listener writes numbers as words unless the line has digits. `compare` tested; the listener part NOT tested (no speech model here).
- held by: wip/four-skills

### 17. Every buyer's thumbnail carries the words "MY CHANNEL"   [HIGH]
- where: sz/ours/tools/thumb.py:36 `MARK = "CONS & COINS"`, drawn always; build.py:40 turns it into "MY CHANNEL"; studio.py c_package never passes the name
- proof: `compose()` of the built thumb.py: the picture shows a small plate "MY CHANNEL", also with `package --channel @name`. (The dead line in config.yaml is known; this is what the viewers see.)
- fix: in the patch: `--mark`, studio.py passes `--channel`; no channel = no plate. The automation keeps its own mark as default. Tested: "@lostwatch" and empty.
- held by: wip/four-skills

### 18. The judge never asks the maker: a fresh reader who knows nothing answers for it   [MID]
- where: pipeline/maker_talk.py:243 `call=maker` is bound when the file is read, so studio.py:759 `maker_talk.maker = ...` changes nothing
- proof: `studio.watch` with one "floating" fault: `asked as maker: False | asked as judge: True | "You are the judge. You did not make this and you know nothing else about it ..."`, and under it the text for the maker.
- fix: in the patch: `call=None`, then `call or maker`. Tested: `asked as maker: True`.
- held by: wip/four-skills

### 19. Hindi and money lines that are right are refused by the machine, and no repair can be right   [MID]
- where: sz/ours/tools/sz_rules.py:53 and :295; pipeline/intended.py:41; pipeline/director.py YEAR (line 98)
- proof: `bookish("रोटी जल गई।")` -> ['जल'], told to write पानी (it burnt). "उसने 1500 रुपये दिए।", "He paid 2000 dollars", "भीड़ में 2000 लोग थे।" -> "years in the voice text". `intended` proof "भूत था" for the line "कमरे में एक भूत था।" -> "do not stand in line l1" (the danda
  sticks to the word). design.md with "1080 x 1920, 1500 rupees" gives the story years 1920 and 1500; `model_check` then says "the wrong scooter for its time" = reject.
- fix: in the patch: जल before गई, रहा, उठ ... is a verb; a number with रुपये, लोग, dollars, people ... behind it is no year; the danda is no letter. Tested: 1963, सन् 1975, १९७५, "वह 2010 में आया" are still caught. (Not solved: पूर्व as east, राशि as star sign.)
- held by: wip/four-skills

### 20. The very last command refuses a finished film   [MID]
- where: sz/ours/skills/src/marks.py:110 (10 to 89 s) and :89; studio.py:1010
- proof: (a) `marks.measure` of a 95 s film -> "95.0 s long: a Short has 10 to 89 s"; I found no earlier length check, and the end card adds 3.4 s, so 86 s of story is too long, told after all drawing and three yeses.
  (b) ffprobe prints the path; `text=True` without encoding reads it as cp1252 on Windows: the real ffprobe output for a folder "राम प्रसाद" does not decode (`can't decode byte 0x8d`), shown by decoding it here, not on Windows.
  (c) film length = n x 3 s plus less than 1/60 s: the last chunk has 0 pictures, ffmpeg exits with 187, `draw final` stops each time (about 1 film in 180).
- fix: in the patch: the length is told right after the voice; bytes decoded as UTF-8; no chunk under half a picture. Compiles and test_skills passes; (a) and (c) have no test of their own.
- held by: wip/four-skills

### 21. The judge looks at the wrong seconds: the strips stop at 24 and 32 s, a repaired hand is looked for elsewhere   [MID]
- where: sz/ours/tools/sz_rules.py:709 (tile 12x12 at 6 a second = 24 s), :713 (8x8 at 2 a second = 32 s); sz/ours/tools/one_draw.py:66
- proof: 45 s film with a clock: the last picture of mute_2fps.jpg is 31.73 s, but the question is "Mute test: from the twist to the END". Strip at 4 a second is whole. `one_draw.times({"where": "g00_t30.90.jpg right hand"})` -> [1.5, 13.5, 25.5, 37.5], wanted [30.9] (no word edge before "t" after "_").
- fix: in the patch: rows from the film's length; `(?:\b|_)t(...)`. Tested: last picture 44.73 s; [30.9].
- held by: wip/four-skills

### 22. Four small proven ones   [LOW]
- where / proof / fix:
  - studio.py c_brief, free skills: nobody notes the worked example that was shown (`note_example`, `note_shown` are only called in director.write_step, which the skills do not use), and once lines.json has a niche the brief always shows that niche's ONE example: 12 videos "trick" = 12 x potato-guards. In the patch: noted at the buyer's yes. Not run end to end.
  - pipeline/judge_quality.py:59, `thing ... judge --quality`: both rounds have the same words, so round 2 finds the answer of round 1 for pictures in another order; the scores land on the wrong pictures (advice only). In the patch: the round is named. Tested.
  - sz/ours/tools/camera_plan.py: `"people": ["a","b","c"]` -> AttributeError, `"line": ["l1","l2"]` -> TypeError: a free model's small slip gives a program error in place of a hint. In the patch, tested.
  - origin/wip/four-skills-proof-odd and -film, sz/ours/skills/odd_proof.py, scene 7: kind "hangs" is not in intended.WHAT, so the judge is never really asked and the answer is always reject: "must pass" is always WRONG and "real fault" always right without a look. Fix: `("floating", "the man in the kurta", ...`. Not run with a real judge.
- held by: wip/four-skills, last one film/judge branches

## The buyer's way, step by step

All fixes are in for_four_skills.patch. "Not tested" below is the helper's word from before; what ran since then stands at the top of BIG_CHECK.md.
What was real, what was faked: set-up, new, sketch, brief, script and camera judge, look, stills and thing ran for real. From the rough on the drawn picture was a test pattern, and the machine's film rules,
the precheck and the final's sound check counted as passed; need / passed / approved, repairs, Gate B and package were the real ones. No voice passed the listening step: huggingface.co is blocked here
(speech.platform.bing.com gave no samples either), so timeline and voice were made with a tone. All judge answers were written by a script, no real reader.
Left out, because the patch has it (I met them too): judge look stops with an error, MY CHANNEL on the thumbnail, one bad film answer throws all away, ffprobe text on Windows, open Claude questions in `judge`.

### 23. A repair that also moves the opening: the final can never be drawn   [BLOCKER]
- where: wip/four-skills pipeline/director.py:1306-1313 (repairs) against sz/ours/tools/sz_rules.py:838 (mid_repaired); studio.py:1004
- proof: one open fault at 40.0 s, camera start changed as well. `repairs a4` -> "REPAIRS: pass". `draw a4 final` -> "GATE B: closed ... the hook's stills are not shown to be the same as in the judged mid, and no named
  fault of the hook was repaired ... the final waits for the repairs of the mid: python studio.py repairs a4". Again repairs: pass, again draw: refused. A second mid is refused too. Any repair in a shared thing (light, a prop, a hand) can do this.
- fix: the patch, director.py: repairs compares the opening first; when it moved, it is shown to the judge as one more named place. The gate stays as strict. Not tested.
- held by: wip/four-skills
### 24. `repairs`: the reader says "unsure" or leaves it out, and the same answer is read for ever   [BLOCKER]
- where: wip/four-skills sz/ours/skills/src/studio.py:1025-1038 (the patch repairs only c_judge)
- proof: answer "earlier": {"e01": "unsure"}; 4 times the same command -> 4 times "nobody said whether this is repaired ... fix: judge this one again", no new question. Only a changed film gets a new reader.
- fix: the patch, c_repairs: that answer is put away, a fresh reader is asked. Not tested.
- held by: wip/four-skills
### 25. Free skills: a judge who leaves numbered questions out blocks the script for ever   [HIGH]
- where: wip/four-skills sz/ours/skills/src/studio.py:262-266; pipeline/director.py:588-596
- proof: `judge ride script` with "answers": {} -> "REJECT ... free judge unsure or no answer on 8 question(s)", which ones is not said. The second reader got a new file, from the third run on no question any more, the same
  REJECT and then "Stop polishing: the idea of the named part is wrong". the patch does not catch it: for free work the kind is "doubt", not ":unanswered".
- fix: the patch, judges(): a missing answer is no verdict, that file is put away before it is counted and a fresh reader is asked. A spoken "unsure" still rejects as before. Not tested.
- held by: wip/four-skills
### 26. Drawn again after the judge's yes: the new final needs no judge   [HIGH]
- where: wip/four-skills sz/ours/skills/src/studio.py:293-299 (passed) and 1018-1022
- proof: from the lines: passed("final") reads the old verdict and never compares the film (approved() does). Seen: with a pass on record, `draw a4 final` answered "NEXT: SHOW THE BUYER THE FINAL", not "judge final".
  That run had the same film.js; the run with a changed film.js was stopped before its draw. The publish stage of sz_rules.py looks only at thumbnail, UPLOAD.md and meta.json.
- fix: the patch: the pass is written with the mark of the film it was given for. Finals passed before the change are asked for once more. Not tested.
- held by: wip/four-skills
### 27. Hindi skill: without "lang": "hi" the English rules are asked   [HIGH]
- where: wip/four-skills studio.py:499-511 (written); sz/ours/tools/sz_rules.py takes meta.get("lang", "en")
- proof: skill_script_hi.json with English text, no "lang", no "roman" -> no machine fault, a judge is asked. Also with "lang" right: all "roman" missing, or 3 Roman words for 11 -> no machine fault at the script.
- fix: the patch, script_form(): the language, and one Roman word for each Devanagari word, are checked before a judge or the buyer reads it. Not tested.
- held by: wip/four-skills
### 28. A slip in lines.json is told as "the online service does not answer, wait"   [HIGH]
- where: wip/four-skills studio.py:891-895
- proof (online voice replaced by a working stand-in): "roman" too short -> 'l1: "roman" has 3 words, the Devanagari text 11 ... The free online service does not answer now. Wait a few minutes and run the same command again'.
  The same with a pause written as "long". Waiting never helps. Kokoro was installed, the listener could not load -> "Is the offline voice there? python setup.py --offline-voice" (wrong cause).
- fix: the patch: a slip, a missing listener and a silent service get three different answers. Not tested.
- held by: wip/four-skills
### 29. A wrong form of lines.json stops every command with a Python error, `next` too   [HIGH]
- where: wip/four-skills studio.py:288-290 (lines_sha), 331 (settle_models); pipeline/director.py step_packet
- proof: {"lines": "abc"}, {"lines": ["a"]} -> next, sketch, judge: AttributeError; a list at the top: brief too. "models": ["watch"] and "models_needed": {...} -> error in judge. The AI gets no word about what to repair.
- fix: the patch, script_form() in ep_of(): one place, every command, says what the form is. Not tested.
- held by: wip/four-skills
### 30. `new` stopped in the middle: the name is dead   [MID]
- where: wip/four-skills studio.py:444-449
- proof: folder there, no answers.json: `next k1` -> "there is no video 'k1' yet: ... new k1", `new k1` -> FileExistsError. Stopped a moment later (no director_start.json) -> every script judge says "MISTAKES.md was not read
  (director.start_video)", and no command does that. (Both states were made by hand, not by a real kill.)
- fix: the patch: the folder may be there, answers.json is written last. Not tested.
- held by: wip/four-skills
### 31. Windows: a set-up into a folder with Hindi letters ends in an error   [MID]
- where: wip/four-skills setup.py:114
- proof: PYTHONIOENCODING=cp1252, folder "मेरा वीडियो/free en" -> all is installed, then "print(f"\nREADY: {target}...") UnicodeEncodeError", exit 1. The AI believes that it failed.
- fix: the patch: the same two lines studio.py has. Not tested.
- held by: wip/four-skills
### 32. A light name that is not exact gives another light, without a word   [MID]
- where: wip/four-skills studio.py:906-925; sz_rules.py look_auto
- proof: `look a4 --anchor look_frames/sun_shafts` (the name `styles` shows) and `look_frames/nope` -> exit 0, "refs/film_01_town_soldiers.jpg". Only look_frames/sun_shafts.level.jpg works. The rough's lookcheck measures against that picture.
- fix: the patch: it stops and names a real file. Not tested.
- held by: wip/four-skills
### 33. The buyer's own voice: one missing recording is a Python error   [MID]
- where: wip/four-skills studio.py:883-885
- proof: `voice a2 own` without l1.wav -> RuntimeError "your recording of line l1 is missing", not caught. A nonsense voice (foo:bar) is written into answers.json before it is refused.
- fix: the patch. Not tested.
- held by: wip/four-skills
### 34. Small Python errors a buyer can see   [LOW]
- where: wip/four-skills studio.py:1105-1111, 1059; setup.py:148
- proof: thumb.json as a list, "t": "12.4 s", no "hero", "hero" as text -> TypeError, ValueError, KeyError. `thing ... --era now` or `--era 1950` -> ValueError, IndexError. `setup.py --words-only` without a folder -> StopIteration.
- fix: the patch. Not tested.
- held by: wip/four-skills

## What the AI reads

Source checked: wip/four-skills 5bbca692, and the four built skills in dist (copied to lab/guides/dist).
Ready diff for faults 1-3, 5-10 (parts noted per fault): `for_four_skills.patch` (`git apply --check` passes on wt/four).
With it: build of 4 skills = 0 leaks, 0 undecided; 254 tests passed (skills, variety, director, sz_rules, judge_rules), 4 slow ones not run.
Scripts: `lab/guides/run_briefs.sh`, `check_words.py`, `check_examples.py`, `check_pack.py`, `apply.py`.
Good news: all 20 worked examples (brief + examples/*.json) pass our own story checker; both guide JSON blocks parse; every `studio.py` command and flag named in the texts exists; 62 keywords is right.
Below, K = `.claude/skills/animated-shorts-kit/brains`.

### 35. Claude Hindi: style desi_jugaad promises its own numbers, neither the maker nor the machine gets them   [HIGH]
- where: wip/four-skills K/claude-hi/SKILL.md:39; sz/ours/skills/src/studio.py:450
- proof: brief says "(its numbers replace the ones above; Hindi rules block below)". The Claude script brief has no such block (grep "26-38|130-165" = 0). Claude gets no variety/plan.json, so sz_rules.py:333 keeps 160-185 wpm, 45 s; the shape's own pace is 120-158. The style note says "Take its idea, not its numbers". ek_kamra is the same.
- fix (studio.py c_new, tested: brief then carries the numbers and the whole example script):
```
-    if WHO == "free":
+    if WHO == "free" or (a.style != "surprise" and "own" in shapes[a.style]["p"]):
```
  Not tested: a full Claude film with that plan (the novelty checks then also apply to it, as in the bot, sz_make.py:421).
- held by: wip/four-skills

### 36. The script judge asks "3-20 s after the payoff"; half of the story shapes end on the payoff   [HIGH]
- where: wip/four-skills K/director/SKILL.md:50
- proof: "payoff with the planted object and 3-20 s after it". structure.json has "payoff": 1 (last line) in rule_then_hole, object_road, laughed_at, late_bomb, how_to, mirror, desi_jugaad, ek_kamra, and the free plan orders the maker to follow it (0 s after). The machine only limits the top (sz_rules.py:74, max 20). The Claude maker is told "end at most 5 s later". A free judge with "unsure = reject" can fail a script that did what it was told.
- fix (tested, fits the judge-brief size test; a longer wording broke test_director by 17 characters):
```
-60-80 %, payoff with the planted object and 3-20 s after it; 45 s; ...
+60-80 %, payoff with the planted object, 0-20 s before the end; 45 s; ...
```
- held by: wip/four-skills

### 37. Film briefs allow 3 hard cuts, the machine fails the film at 3   [HIGH]
- where: wip/four-skills sz/ours/RULES_PACKET.md:14
- proof: brief: "A hard cut only where the place or the time changes (at most 3)". sz_rules.py:542: `len(cuts) <= 2`. guide/camera.md, script.md and MISTAKES M21 all say two.
- fix (tested): `(at most 3)` -> `(at most 2)`
- held by: wip/four-skills

### 38. English skills send the AI to a book that is not in the skill   [MID]
- where: wip/four-skills sz/ours/skills/src/studio.py:420; build.py:214-217
- proof: `studio.py library` prints "All pictures and 'use when' lines: org/pack/plugin/skills/org-visual/CATALOG.md"; no such file in org-claude-english or org-free-english (build ships folders only). engine.md, assets.md and light-and-grade.md point to it too.
- fix (build.py, in library() before `story = ...`, tested: file is there, 0 leaks):
```
+    if s.lang == "en":
+        s.put(vis / "CATALOG.md", "studio/org/pack/plugin/skills/org-visual/CATALOG.md")
```
- held by: wip/four-skills

### 39. Free skills: the library index named in the maker's rule does not exist   [MID]
- where: wip/four-skills K/free-hi/SKILL.md:36, K/free-en/SKILL.md:36
- proof: "module = a library id if lib/hi/INDEX.json matches ..." (en: lib/en/INDEX.json). The skill has only org/ours/lib/INDEX.json. A weak model will look, find nothing, and say "build" or stop.
- fix (tested): `lib/hi/INDEX.json` and `lib/en/INDEX.json` -> `org/ours/lib/INDEX.json`
- held by: wip/four-skills

### 40. Our channel's words reach the buyer: "for the the channel channel", and "the channel ki case file." to copy   [MID]
- where: wip/four-skills sz/ours/skills/build.py:40 (and rules(), variety files); sz/ours/variety/desc.json:7
- proof: director/RULES.md and the judge's question file: "one ORG style Short for the the channel channel"; film brief: "the the channel Hindi channel rules". Free final brief, DESC good example: "@..." line reads "the channel ki case file." / "the channel: the small print that paid." A free model copies it into the buyer's description.
- fix (tested):
```
# build.py WORDS, before the CONS & COINS rule
+    (r"(?i)\bthe \*{0,2}cons ?& ?coins\*{0,2}(?= (?:hindi )?channel)", "the"),
# build.py rules(), variety loop: instead of d = json.loads(f.read_text(...))
+        raw = f.read_text(encoding="utf-8").replace("Cons & Coins", "@yourchannel")
```
- held by: wip/four-skills

### 41. Free plan contradicts itself: hook length against line 1, "every odd line short" against the word list   [MID]
- where: wip/four-skills sz/ours/skills/src/studio.py:626; sz/ours/variety/tempo.json:579
- proof: one brief: HOOK worth_more "words": [10, 18] and "WORDS OF EACH LINE ... l1 6" ("two more or less are fine" = 8). TEMPO ping_pong says odd short, even long; for 13 lines the list is 6,13,8,12,9,11,10,9,11,8,12,7,13 (lines 7-9 are reversed; also wrong for 11, 14, 15 lines). Its "good" example is long-short, the opposite of the rule.
- fix (tested: l1 becomes 10, text no longer false; the reversed example is not changed):
```
# studio.py
+def hooked(vp, words):
+    h = ((vp.get("hook") or {}).get("p") or {}).get("words")
+    return [min(max(words[0], h[0]), h[1]), *words[1:]] if h else words
# c_brief: wrap variety.beat_words(...) in hooked(vp, ...)
# tempo.json ping_pong "how": "Alternate: every odd line short, every even line long."
#   -> "Short and long lines take turns (with a brief, the words of each line stand at its end)."
```
- held by: wip/four-skills

### 42. Free script brief asks for "intended" entries but never says which words are allowed   [MID]
- where: wip/four-skills sz/ours/skills/src/craft.md:15
- proof: step 9 lists "a giant, bursting, vanishing..." and shows only "ghost". desk/intended.py why_not() refuses any "what" outside ghost, see-inside, floating, frozen, size, upside-down, broken, missing-part, magic, dream; grep "missing-part" in the free script brief = 0.
- fix (tested in build): after `Yes: one entry in "intended".` of step 9 add:
  ` "what" is exactly one of: ghost, see-inside, floating, frozen, size, upside-down, broken, missing-part, magic, dream.`
- held by: wip/four-skills

### 43. Free final brief fights guide/package.md and speaks of posting   [MID]
- where: wip/four-skills sz/ours/variety/slot.json:7, thumb.json:7, desc.json:7; sz/ours/skills/src/guide/package.md
- proof: brief: "Set the upload time to 16:48 India time ... upload it" (also in the English skill; the skill says uploading is the buyer's own). THUMB: "run org/ours/tools/thumb.py" while SKILL and guide say thumb.json + `studio.py package`. DESC: "Six paragraphs: first 'Case:' ..." while package.md shows a different UPLOAD.md form.
- fix:
```
# studio.py desk() (tested: no SLOT in the brief)
+        variety.BRIEF = variety.BRIEF | {"final": tuple(s for s in variety.BRIEF["final"] if s != "slot")}
# build.py rules(), variety loop (tested: 0 "thumb.py" in the brief)
+        raw = re.sub(r"Render a clean still \(nocap=1&s=2\), measure the boxes of hero and prop, run sz/ours/tools/thumb\.py: it does the layout\.", "Write thumb.json (guide/package.md): studio.py package does the layout.", raw)
# guide/package.md, under UPLOAD.md (not tested):
+If your final brief names a DESC option, its order of paragraphs wins over the form above.
```
- held by: wip/four-skills

### 44. Each language skill talks about the other one   [MID]
- where: wip/four-skills sz/ours/variety/{hook,voice,desc,music,tempo}.json; sz/ours/RULES_PACKET.md:12; K/free-hi/SKILL.md:48, K/claude-hi/SKILL.md:44
- proof: English free brief: "In Hindi use जो or जिस", "(Hindi 'क्या जिगरा है!')", "Words S/L ... English (Hindi)"; English RULES_PACKET.md ships the whole "HINDI EPISODE" block. Every brief of all four: "160-185 wpm (private English narrator or Hindi)". Hindi film brief: "Same rules as English: catalog modules or a copy" (Hindi skill has no catalog).
- fix: in the patch (tested for variety files and RULES_PACKET: no "In Hindi"/"(Hindi" left in English variety, one VOICE line per language). By hand, not tested: K/free-hi "Same rules as English: catalog modules or a copy of the closest one only" -> "A library thing or a copy of the closest one only"; K/claude-hi "same engine and rules as English; " -> delete.
- held by: wip/four-skills

### 45. The mistakes log in every brief and every judge question is our workshop diary, with broken sentences   [MID]
- where: wip/four-skills sz/ours/skills/build.py:266; sz/ours/MISTAKES.md
- proof: brief and judge file carry "where: train-robbery ...", "PR #90", "logged by the bot in data/org_findings.jsonl" (no such file), and tidy() text "where: train-robbery, the workshop's", "the release's meta.json carries it and the workshop's refuses". The history fields are about 2.5 KB of the 15 KB log in each brief; a Hindi skill reads about an English train film.
- fix (tested):
```
-            edit = lambda t: re.sub(r"(?m)^- .*\| kind: process:.*\n", "", t)
+            edit = lambda t: "# Mistakes already made\n\nRead at the start of every video. `check` names what catches each one.\n\n" + re.sub(r" \| where: [^|]*(?=\|)", " ", re.sub(r"(?m)^- .*\| kind: process:.*\n", "", t[t.index("## "):]))
```
- held by: wip/four-skills

### 46. build.py turns real commands and file names in the books into nonsense   [MID]
- where: wip/four-skills sz/ours/skills/build.py:246-248 (book), tidy()
- proof: built MODEL_STANDARD.md section 7 is five lines "python studio.py thing ..." (one ends "...|mid|final"); LOOK_LIBRARY.md says the LOOK PLAN is made by "python studio.py thing ..."; motion table "pack the workshop's: nod" (source: pack acting.md). `studio.py thing ...` is an argparse error.
- fix (first part tested in build):
```
# build.py book(), first line
+    t = re.sub(r"python -m (?:pipeline|desk)\.look plan <episode>", "python studio.py look <video> --plan", t)
# not tested: cut MODEL_STANDARD section 7's code block; in LOOK_LIBRARY.md "pack acting.md" -> "pack expressions-and-acting.md"
```
- held by: wip/four-skills

### 47. Claude briefs demand a true story though made-up ones are allowed, and carry our test note   [LOW]
- where: wip/four-skills K/claude-hi/SKILL.md:32, K/claude-en/SKILL.md:29; pipeline/story_craft.py:15
- proof: "A true micro-history with a twist on the buyer's topic" vs SKILL.md "A story of their own is fine too and is told as made up"; script brief says "(Blind test of 27 December 2026: the surprise got better with this menu, but the stories got harder to follow.)".
- fix (not tested): "A true micro-history with a twist on" -> "A story, true or the buyer's own, with a twist on"; delete the "(Blind test ...)" sentence, keep "Easy at first hearing beats clever".
- held by: wip/four-skills

### 48. A book the skill points to tells the AI to have the buyer pay other AIs   [LOW]
- where: wip/four-skills sz/ours/skills/build.py:214 (ships org-visual/references/look-targets.md, feedback.md)
- proof: SKILL.md: "the engine's own books | .../org-visual/references/". look-targets.md offers "Gemini API ... enables billing (... prepay starts at $5)" and the ElevenLabs connector, and names nb.mjs, CHANNEL.md, LESSONS.md, none in the skill. No studio step uses these two books.
- fix (not tested): `s.tree(vis / d, ..., lambda r: r not in ("nb.mjs", "look-targets.md", "feedback.md"))`, and MISTAKES M40 "look targets first (org-visual look-targets; ...)" -> "studio.py look first".
- held by: wip/four-skills

## Model library

Lab: scratchpad/lab/library/ (merged/ = real merge tree a2332e80 + lib versions on the 5 conflicts; ready diffs fix_build_data.diff, build_glb.diff, fix_umbrella.diff).

### 49. The builder breaks the packed meshes of the skills (buyer gets broken things); after the join it also stops   [BLOCKER]
- where: wip/four-skills sz/ours/skills/build.py:55 `clean()` (the name words run over base64 mesh data) and `leaks()`
- proof: base64 holds "+SZ2", "/sz/" etc, rewritten to "M2", "org". In the skills built now (dist/) 13 mesh files differ: atob() throws for coffee_mill, corner_grocery_front, counter_scale, shop_goods (en), carrom_board, ward_drip, ward_locker, ward_table, ward_water, sets/hospital_ward (hi); wrong bytes in cash_register (114 of 120 parts), corner_grocery_inside (51/53), ward_bed (37/56). After the join: 33 files, and `build.py --strict` prints "10 leaks" (hi) / "8 leaks" (en), rc=1 ("Dio" inside base64); test_a_whole_skill_is_built_without_a_leak fails.
- fix (tested: --strict 0 leaks, data of all 94 built mesh files equal to source):
```diff
+DATA = re.compile(r"[A-Za-z0-9+/=]{200,}")      # packed meshes and pictures: never words, one changed letter breaks them
+
 def clean(t: str) -> str:
+    held: list[str] = []
+    t = DATA.sub(lambda m: f"\x02{held.append(m[0]) or len(held) - 1}\x02", t)
     t = t.replace("\\n", "\\n\x01")      # a word after an escaped line break is a word too
     for a, b in WORDS:
         t = a.sub(b, t)
-    return t.replace("\x01", "")
+    return re.sub("\x02(\\d+)\x02", lambda m: held[int(m[1])], t.replace("\x01", ""))
@@ in leaks()
-            t = f.read_text(encoding="utf-8", errors="replace")
+            t = DATA.sub("", f.read_text(encoding="utf-8", errors="replace"))
```
  Add to the leak test: for every built `org/ours/lib/*/*/*_mesh.js`, `B.DATA.findall(built) == B.DATA.findall(source)`.
- held by: wip/four-skills

### 50. The join of lib into four-skills: 5 conflicts, 3 judged models lose their proof, --strict fails   [HIGH]
- where: merge base 7e426883; lib/en/props/{barbed_wire_fence,czech_hedgehog,park_bench}.js, models/proof/corner_grocery/{open,walk}.json
- proof: `git merge-tree` = those 5 conflicts. On the merged tree test_the_saved_builds_carry_their_proof FAILS (passes on lib): corner_grocery, cash_register, counter_scale have a new module hash, only because four changed one header comment ("Segment Zero engine" -> "ORG engine"). Strict build: UNDECIDED sz/ours/tools/place_check.py, second_maker.sh.
- fix (tested: test_model_library 36 passed, strict build rc=0 with fault 1 fixed):
  `git checkout origin/wip/lib-en-lead -- sz/ours/lib/en/props/{barbed_wire_fence,czech_hedgehog,park_bench,corner_grocery,shop_goods,cash_register,counter_scale,coffee_mill}.js sz/ours/models/proof/corner_grocery/{open,walk}.json sz/ours/models/proof/coffee_mill`
  left_out.json: add "second_maker.sh" to ours["sz/ours/tools/"], "place_check.py" to bench["sz/ours/tools/"].
- held by: both (do at the join)

### 51. From 1 January 2027 (4 days) the everyday Indian models stop matching   [HIGH]
- where: wip/lib-en-lead and wip/four-skills sz/ours/models/INDEX.json ("era": [x, 2026], 9 rows on lib, 20 on four and 20 in its Hindi table); wip/four-skills sz/ours/skills/src/studio.py:1194 (and :22, guide/new_thing.md:18)
- proof: built Hindi skill, director.match of in_tiffin: year 2026 -> "in_tiffin", year 2027 -> None ("era 1950-2026 (needs 2027)"). Same for tiffin, kettle, jhola, cricket bat, samosa, caps... (YEAR_SLACK = 0).
- fix (tested: tiffin matches 2027, test_lib_split + test_cast_in pass): in models/INDEX.json replace regex `("era": \[\s*\d{4},\s*)2026(\s*\])` with `\g<1>2030\2`; studio.py:1194 default "1950,2026" -> "1950,2030", same numbers in :22 and new_thing.md.
- held by: wip/lib-en-lead, wip/four-skills

### 52. Hindi ward set asks for an English library file: the film's render stops   [HIGH]
- where: both branches sz/ours/lib/hi/sets/hospital_ward.js:83 `await import('../props/grocery_part.js').catch(() => null)`
- proof: the Hindi skill has no grocery_part.js. Loading sets/hospital_ward without it (headless Chrome): READY, then "HTTP 404 /episodes/hin/props/grocery_part.js". org-visual/tools/render.mjs pushes every status >= 400 into errors and exits "Page errors"; .catch does not help. PLAN has `board`, so the default set asks for it.
- fix (not tested): move the `stock_lamp` maker out of grocery_part.js into a small shared lib/stock_lamp.js (copying grocery_part for Hindi would drag the whole 14.7 MB grocery). Stop-gap in build.py for hi: swap that import for `null` (film then has no board lamp, so not the owner's output).
- held by: wip/lib-en-lead

### 53. New models are not in the library tables: `studio.py library` does not show them; the Hindi table cannot be synced   [HIGH]
- where: wip/lib-en-lead sz/ours/lib/{en,hi}/INDEX.json (not touched by lib); sz/ours/models/INDEX.json:12091 jeweller_shop "region": "IN"
- proof: 81 models of models/INDEX are in no lib table. Built merged skills: `python studio.py library` misses 26 English (umbrella, flag, kattumaram, border_barrier...) and 7 Hindi (hostel_drone, bombay_taxi, jeweller_shop...). `lib_split.py sync` -> "REFUSED: in lib/hi but tagged for the other library: jeweller_shop". "IN" also never matches a need with region "India".
- fix (tested: sync runs, 0 models unlisted, test_lib_split passes): jeweller_shop "region": "India", then `python sz/ours/tools/lib_split.py sync` and commit both tables.
- held by: wip/lib-en-lead

### 54. umbrella.js crashes on load (it ships in the English skills)   [MID]
- where: wip/lib-en-lead sz/ours/lib/en/props/umbrella.js:65-82
- proof: ?m=props/umbrella: "ReferenceError: Cannot access 'R' before initialization" (thing() calls after() -> pose() before `const R` / `let seen`). Not judged yet (no GLB), so the matcher hides it.
- fix (tested: page READY): move these above `const K = thing('umbrella', {`: `const R = [], T = [], G = [], tips = []; let seen = -1;` and leave only `const dir = ...` at the old place (lab/library/fix_umbrella.diff).
- held by: wip/lib-en-lead

### 55. Test scenes and unjudged files are shipped in the skills   [LOW]
- where: wip/four-skills build.py:228
- proof: built English skill has corner_grocery_inside_test.js, stage_test.js, swatch_aged.js, see_inside_show.js (nothing imports them); br_pos_van*, sentry_box are in no lib table / waiting for the judge.
- fix (tested: --strict passes): in that lambda `not r.endswith(("_demo.js", "_test.js", "swatch_aged.js", "see_inside_show.js"))`. br_pos_van: lib lead decides (judge or leave out).
- held by: wip/four-skills

## NUMBERS
- lib branch, 816 MB checked out: model proof 372 (3,634 jpg), .claude 150, GLB 137, lib en+hi+tex 136, rest 21. None of proof/ goes into a skill.
- Skill weight now -> after join (zip): Hindi 197 -> 216 MB (177), English 117 -> 266 MB (182). With the GLB fix 177 / 168.
- Clean: no double ids, no missing paths/GLB/proof folders, no empty licence or source, textures all present and hashes right, all modules link (names, imports) except fault 4 (examples/ are overlays).
## CHECKS RUN
- lib offline tests (cast, lib, model, spares files): 86 passed. Merged + fault-1 fix, same + skills: 171 passed, 1 failed (fault 2).
- Page load in headless Chrome without card: 79 of our model and set pages (many small ward and grocery parts not loaded); only umbrella fails to build. mail_van/class40/br_pos_van demos want engine props/train.js (demo only; br_pos_van not rechecked with it). opencheck/walkcheck need > 3 min each with SwiftShader: NOT completed, only umbrella's crash seen.

## Make, upload, post on time

Checked 27 Dec 2026, 18:55 UTC. Main at 6f5a1b4e. Lab: `lab/posting/`. Patches: `lab/posting/patches/`, bridge: `lab/posting/bridge/`.
Every patch is a git diff against wt/main with a test that fails without it and passes with it. All 9 + the bridge + the cleanup patch together: 89 tests of this area pass (whole suite not run). Nobody has run them on GitHub.

## What really happens (GitHub runs, job logs, data/)
- **Works.** 80 films posted 20-27 Dec, all 80 on YouTube and Instagram. No double post, no YouTube error, no pause since the ledger starts (27 Nov): 278 inserts, 278 ok.
- **On time?** 10 slots a day. Finished (both platforms) 23 Dec: 26 min late on average, 24 Dec 35, 25 Dec 41 (worst 61), 26 Dec 3, 27 Dec 7. Instagram goes out first, it is YouTube that waits (fault 2).
- **Missed slots:** 2 in the last 10 days (19 Dec 02:24 = fault 1; 26 Dec 00:00 = fault 4), 14 ever.
- **Queue:** 0 ready at the snapshot, 1 more finished at 18:37 UTC. Nothing is stuck. The wanted 2 ready films are often 0 or 1: a Make takes 133 min on average (64-193), a slot comes every 144 min.
- **Make 52144585922 cancelled:** normal. One Make runs, GitHub keeps only ONE waiting run per queue, the ticker's next one (18:23) replaced it. No film was lost. 124 of the last 200 Make runs are such replaced waiting runs.
- **Make 52151880161:** waited for 52131405030 (180 min), then the chain replaced it with 52153570452, which runs now. **Ticker 52149867921:** the next ticker, it waits until the present one ends. Correct.
- **GitHub's cron is nearly dead:** about 4 of 24 Make starts and 4 of 120 Post starts a day. The ticker starts the rest, about 1-2 min after each 10-min grace. Without the ticker nothing would be on time.
- **Tokens:** all work today. The YouTube refresh token has lived over 4 weeks, so it is not the 7-day test kind. Nothing warns BEFORE a token ends; after it, one "post by hand" issue per film (up to 10 a day). See IDEAS.
- **Owner's hand:** issue #91 is open since 14 Dec: "Black Friday Was Never About Profit" never went to Instagram (two Meta errors 12 min apart).

### 56. A net hiccup of seconds throws away a finished 3-hour film   [HIGH]
- where: main tools/save_state.sh:16-25
- proof: Make 50343528131, 18 Dec 20:02:33: `fatal: ... Failed to connect to github.com port 443` then `##[error]Rebase conflict while saving bot state`, exit 1 on the FIRST try. Any failed `git pull` counts as a conflict, so the retry loop is never used. Film `vid-20261218-222748-en-bunko-kelly-and-the-wooden-s` still lies in the releases and in no history; the next slot (19 Dec 02:24) was missed.
- fix: patches/01-save-state-retries-a-dead-net.patch: only a really open rebase is a conflict; otherwise 7 tries over about 5 min. Tested with real git and a dead pull (3 tests).
- held by: nobody (same file in wip/four-skills, the patch applies there too)

### 57. YouTube posts slide 12 min later every day, then one film a week never reaches YouTube   [HIGH]
- where: main config.yaml:197 (`youtube_channel_daily_cap: 10`) with 10 slots a day
- proof: cap 10 per rolling 24 h = 10 slots a day, so each slot must wait until yesterday's same upload is 24 h old; Post looks every 12 min. Log 25 Dec, slot 19:12: Instagram 19:16, `YouTube waits for the channel cap ... room again at 19:49`, uploaded 20:00. That slot from 20 to 25 Dec: 2, 7, 16, 26, 37, 48 min late. After 60 min the film is skipped on YouTube: 11 and 18 Dec (ledger `rejected`; 4 Dec too). On 26 Dec a missed slot gave one spare, and every later post was on time again.
- fix: patches/02-youtube-cap-has-one-spare.patch: 11 + a test that the cap is above the slots a day. The repo's own simulation (28 days, 20 seeds): cap 10 = 1.95 skips a week, cap 11 = 0. Still 10 uploads a day; the config note asks for a week without pauses before raising, there was a month.
- held by: nobody

### 58. One film whose release is gone blocks all posting for ever   [HIGH]
- where: main pipeline/publish.py:194-196 and 240
- proof: a half-posted film always goes first; if `gh release download` fails, the run ends before anything is counted. Test with a fake gh: every run dies on the same film, the ready film behind it never posts. (Not seen live yet.)
- fix: patches/03-a-missing-release-does-not-block-the-queue.patch: after 5 failed runs (about 1 h) the film becomes "blocked" with one issue, the next one posts.
- held by: nobody. publish.py in wip/four-skills differs near line 241, there the patch needs a hand merge.

### 59. The store of 2 films is too thin; a slot is given up while its film is nearly ready   [MID]
- where: main config.yaml:43 (`make_ahead: 2`), pipeline/schedule.py:21,125 (45 min)
- proof: 25 Dec: seven Makes in a row of 156-192 min. Post 51835277882 at 00:49 IST: `No video ready for 2026-12-26 00:00`; the film was ready at 00:54.
- fix: patches/06-a-slow-make-costs-no-slot.patch: make_ahead 3, wait 70 min (hourly slots keep 45). Simulated with the 56 real Make times: 0.61 missed slots a week -> 0.05. Costs one extra film once, not per day. Apply it after the Hindi drone film, it uses the farm in the idle gaps.
- held by: nobody

### 60. After the cleanup every post would crash: the post step needs the film workshop   [HIGH]
- where: wip/four-skills pipeline/sz_gate.py:70-75, called by pipeline/publish.py:242 for EVERY film
- proof: post_ok() imports pipeline/director.py, which imports `one_draw` from sz/ours/tools. Run without `sz/`: `ModuleNotFoundError: No module named 'one_draw'` even for a plain film. With `sz/` there it works (tested with exactly the packages the Post job installs).
- fix: patches/for-wip-four-skills/plain-films-post-without-the-workshop.patch (2 lines: a film that is not `engine: sz` returns before the import). Tested: `(True, 'not an ORG video')` without `sz/`.
- held by: wip/four-skills

### 61. After the cleanup the ticker dies and the numbers stop   [HIGH]
- where: main tools/ticker.py:24,32,87; .github/workflows/make-video.yml:120-129
- proof: repo with only the posting files: `python tools/ticker.py --once` -> `FileNotFoundError: ... make-video.yml`. Without the ticker posting hangs on GitHub's cron (4 of 120 starts a day). And the only place that runs `pipeline.analytics` (stats + language per slot) is a step of Make video.
- fix: patches/at-the-cleanup/posting-without-make.patch (after bridge.patch): the ticker skips a workflow that is gone, the stats step moves into Post, once a day. Tested. Use it only when make-video.yml goes, otherwise the stats run twice.
- held by: nobody

### 62. A good Blender final is thrown away because the small preview begins with a black picture   [HIGH]
- where: main pipeline/blender_render.py check(), studio.py:748
- proof: the last 11 Blender finals (26 to 28 Dec): 2 refused, Make 51915047791 "SSIM vs the preview min 0.460 ... least alike at 0s" and 52160289288 "min 0.452 ... 0s, 44s", then "rendering this video with Remotion". The pictures in both logs: the PREVIEW is black at second 0, the Blender final is right. Each refused final is about 10 to 14 machine-hours, the film then gets the lesser picture, and the Make takes longer. The parked repair (PR #95) looks for black pictures in the Blender part only, so it would not have helped here.
- fix: a moment where only the preview is black is compared 0.1 s later, the floor stays 0.75; a black final still fails, another picture still fails. PR #95 is taken over too (the same black picture can hit the Blender side). 17 tests pass, 2 of them new. Not seen on GitHub yet. Why the browser's first picture is black at all is not found.
- held by: nobody

### 63. Watch time is missing for every film after the 200th   [MID]
- where: main pipeline/youtube.py:179 (`ids[:200]`, oldest first)
- proof: data/analytics.json, films with `yt_avg_view_pct` per 50: 47, 48, 50, 50, 0, 0, 0. So 122 of 322, all the newest, have none, and the idea writer learns from old films only.
- fix: patches/08-watch-time-for-all-films.patch: asks in groups of 200. Tested with 322.
- held by: nobody

### 64. A hanging Instagram kills the job before YouTube, again and again   [MID]
- where: main pipeline/instagram.py:214-224 and 250-272; post-video.yml:28 (30 min)
- proof: 4 ways x 40 checks x 15 s = 41 min of waiting, the job has 30. The try is counted only after all ways, so the next run starts over. Shown with a fake clock. (Not seen live: normal processing takes 3 checks.)
- fix: patches/05-a-hanging-instagram-leaves-time-for-youtube.patch: no new way after 9 min.
- held by: nobody

### 65. A missing Instagram secret also stops YouTube and the queue   [MID]
- where: main pipeline/common.py:81 (`sys.exit` inside `env()`)
- proof: SystemExit passes every `except Exception` in publish.py. Test without IG_USER_ID: no YouTube upload, no counted try, the same film for ever.
- fix: patches/04-a-missing-secret-does-not-stop-the-other-platform.patch: raises RuntimeError. Then YouTube posts and Instagram becomes "by hand" after 2 tries.
- held by: nobody

### 66. A new film with an old title is written down as posted, but never uploaded   [LOW]
- where: main pipeline/publish.py:115-120
- proof: history has 3 films (20261127-043518, 20261130-032547, 20261201-044359) with the YouTube id of an older film of the same title.
- fix: patches/07-same-title-is-not-the-same-film.patch: an id that already belongs to another film does not count. The check after lost state stays.
- held by: nobody

### 67. Titles over 90 letters are cut, and the check against a second upload then fails   [LOW]
- where: main pipeline/youtube.py:42-44, publish.py:115
- proof: the skills allow 100 letters (guide/package.md). A 93-letter title goes up as 90 letters + #shorts, and `_norm` of both is no longer equal. The daily films reach 64 letters at most, so only skill films are hit.
- fix: patches/09-long-titles-stay-whole.patch. Tested for 20, 90, 92, 93 and 100 letters.
- held by: nobody

## THE BRIDGE: a finished skill film -> the queue
No branch I could see has one: `UPLOAD.md` is only written and checked, sz_make.py:9 says "never posts, never queues", and skills end with "Uploading is the buyer's own". (Searched the 9 branches fetched here; only pipeline/produce.py queues anything. Branches not fetched here were not searched.)
What OUTPUT/<video>/ lacks for publish.py: a GitHub Release with final.mp4 + meta.json; in meta.json `id`, `caption`, `duration`, the two AI-label switches; a line in data/history.json (id, tag, language, status queued, created).
Language comes from the studio's config.yaml (`lang: hi|en`). Both languages use the same single YouTube and Instagram account. The slot is the next one of that language.

Files: `bridge/bridge.patch` (= `pipeline/skill_film.py`, `tests/test_skill_film.py`, 1 line in post-video.yml + its test). No service, no key, no new workflow.
1. Where the film was made (PC or cloud), after `studio.py package`, in a clone of the repo with `gh` signed in:
   `python -m pipeline.skill_film send <skill's studio folder> <video>`
   It stops unless: the final has the person's yes for exactly this file, it was packed after the last draw, title 1-100 letters without < >, title not used before, size / 30 fps / codecs / length pass. Then it makes the release `org-<lang>-<video>`.
2. The Post run (every 12 min) does `skill_film take`: a sent film joins the queue and posts like any other, once.
Tested offline: send -> take -> take again -> both platforms once, a GitHub hiccup, sent twice, broken releases, a path with a space and Hindi letters, a real 12 s mp4 through the real ffprobe check. Not tested: a real skill film, a real release, a real post.
Not carried: thumbnail.png and the pinned comment (publish.py has no place for them today).

**What must stay for posting after the cleanup:** pipeline/{__init__,common,publish,audience,instagram,schedule,youtube,yt_guard,qc,analytics,clear_queue,skill_film}.py, tools/{ticker.py,save_state.sh,merge_state.py}, .gitattributes, config.yaml, data/, workflows post-video, ticker, clear-queue. Tried as a bare folder: imports, gate, take and (with the patch of fault 6) the ticker run; no real post.
**Must change then:** config.yaml `every_minutes` to the real number of films (with 10 slots and no daily Make: 10 red runs a day), and the tests that import produce.py.

## The last step: join and cleanup

Base: wt/four = wip/four-skills 5bbca692, wt/lib = 037ed3ef, main f1537dfb. Lab and scripts: lab/inventory/.

### 68. The ORG film maker cannot put its film into the post queue   [BLOCKER]
- where: wip/four-skills pipeline/sz_make.py:127-138 (film), :461 (main); sz/ours/tools/finish_episode.py:75,84; pipeline/produce.py:183-203; .github/workflows/make-video.yml:47-52,82
- proof: nothing in sz_make/finish_episode calls produce.queue. produce.queue() on finish_episode's meta.json (upload stubbed): `KeyError 'id'`. Daily job runs pipeline.produce (old kit, make-video.yml:236-238); the ORG maker runs only by hand, contents: read, --test.
- fix: new adapter, TESTED in lab (row "queued", both files handed to the release, synthetic_youtube False; upload stubbed). Then a scheduled ORG job must call it (not written):
```python
def queue_org(ep, story):   # pipeline/sz_make.py, after Film.make() passed, never with --test
    from pipeline import produce
    from pipeline.common import load_config, load_history, now_ist, slugify
    f = ep / "out" / "meta.json"
    m = json.loads(f.read_text(encoding="utf-8"))
    first = json.loads((ep / "lines.json").read_text(encoding="utf-8"))["lines"][0]["text"]
    meta = {**m, "id": f"{now_ist():%Y%m%d-%H%M%S}-{story['lang']}-{slugify(story['topic'], 28)}", "topic": story["topic"], "canonical_en": story["topic"],
            "language": story["lang"], "theme": "story", "category": story.get("niche", ""), "hook_type": "story", "hook_line": first,
            "storyboard": "org", "studio_error": None, **produce.disclosure(load_config())}
    f.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    produce.queue(load_history(), ep / "out", meta, {}, None)
```
- held by: wip/four-skills

### 69. Free GitHub cannot draw the ORG final, and the maker only draws on its own machine   [BLOCKER]
- where: wip/four-skills pipeline/sz_make.py:129; sz/ours/tools/render_chunks.sh:18; sz/ours/DECISION_RENDER.md:3; sz/ours/ESTIMATE.md:47-53; config.yaml schedule.every_minutes: 144
- proof: film() runs render_chunks.sh -> node render_gpu.mjs locally. DECISION_RENDER.md: "Decision: No for the final" on free runners (32-43 h wall per heavy video). The only cloud GPU path, pipeline/render_hosts.py (Modal, paid above its free credit), is never called by sz_make. config asks for 10 uploads a day.
- fix: owner must choose (no diff): (1) accept the lavapipe sky difference and build a GitHub final backend; or (2) Modal with far fewer films a day; before the old engine is removed. Not tested.
- held by: wip/four-skills

### 70. The maker's memory is never saved on GitHub, so films will repeat   [HIGH]
- where: wip/four-skills tools/save_state.sh:9; pipeline/look.py:274, variety.py:196, sz_sound.py:104
- proof: save_state.sh does `git add data` only; the three histories are sz/ours/look_history.json, variety_history.json, history.json (under sz/ours). A runner is thrown away after the run.
- fix: in the job that will make ORG films (not tested): env `SZ_LOOK_HISTORY: ${{ github.workspace }}/data/sz_look_history.json`, same for SZ_VARIETY_HISTORY and SZ_SOUND_HISTORY; copy sz/ours/look_history.json there once. The episode folder (sz/ws/episodes) also needs saving, or a stopped film cannot go on next run.
- held by: wip/four-skills

### 71. The ORG maker takes its font from the old engine's folder   [MID]
- where: wip/four-skills sz/ours/tools/add-ours.mjs:17; sz/ours/skills/build.py:255
- proof: line reads '.claude/skills/animated-shorts-kit/code/public/fonts/Poppins-ExtraBold.ttf'. Removing kit code/ (96 MB) breaks the maker. toon2d/fonts has the same file (sha1 dd3b4a76 both).
- fix: TESTED (node --check ok, build ok, shipped add-ours.mjs identical). In add-ours.mjs AND in the swap() string of build.py:255 use
  `path.join(OURS, '..', '..', 'toon2d', 'fonts', 'Poppins-ExtraBold.ttf')`
- held by: wip/four-skills

### 72. A finished ORG video would tell YouTube "altered or synthetic: yes"   [MID]
- where: wip/four-skills sz/ours/tools/finish_episode.py:75; pipeline/youtube.py:94
- proof: finish_episode writes no synthetic_youtube; youtube.py: `meta.get("synthetic_youtube", True)`; config.yaml says youtube_synthetic: false.
- fix: covered by the adapter above (`**produce.disclosure(load_config())`), tested there.
- held by: wip/four-skills

### 73. Joining as it is makes main at least 9 times bigger for ever   [MID]
- where: the join of wip/four-skills + wip/lib-en-lead into main
- proof: full clone: main history 80 MB; after a join of both about 1150 MB with history, 727 MB squashed; squashed without any */proof/ folder about 303 MB (proof pictures alone are 423 MB packed).
- fix: decide before the join: keep proof folders on a side branch or release file, then SQUASH. tests/test_model_library.py and test_lib_split.py read proof files, so they move with it. Not tested.
- held by: wip/four-skills, wip/lib-en-lead

## GitHub machines and tests

## PROVEN TODAY / STILL OPEN (the four skills)
- Tests PROVEN on 5bbca692: 1287 passed, 4 skipped (run 52140137985); Skill proof test parts 417+427+438 and 4 slow skill tests + `build.py --strict` passed (run 52140130675).
- Windows setup PROVEN for org-free-hindi and org-free-english (run 52140130675): check, install ffmpeg by winget, full setup into "my videos" (space in path), offline voice install, voice list, new, brief, 24 steps after the camera plan, `failed: []`.
- Windows OPEN: both Claude skills never set up there; Python, Node, Chrome were already on the runner (their install never ran); no Hindi letters in path; no non-English Windows.
- Linux: org-claude-english 24 steps pass (52140130675); org-claude-hindi set up and drawn only (odd job, 52152522068).
- Listener PROVEN for free Hindi and free English on 8f176811 and 586d1eec (52134074466, 52138091712). Earlier English fail (258aaffe) = 4 lines off their pitch, more than 2 allowed.
- Voice Hindi OPEN: in the Windows Hindi smoke the test story got `FAIL clear voice 0.82, wants >= 0.83` (words heard 1.0). Offline Hindi voices are listed, no run judged them.
- Free model OPEN: never finished. 52124562420 (every model 429/503), 52133434828 (request cap, repaired later), 52138774032 (`no free model answered for half an hour`). 52152305817 running. Even a pass stops at the look picture.
- Whole film OPEN: none finished. 51966734064 (26 Dec) stopped at camera plan (`claude ended with 1`). 52124562420 (old commit) and 52152669554 running. A pass draws small (s=.2), so final picture quality stays unproven.
- Judge on odd pictures OPEN: last real reading 52131491882 got 4 of 12 wrong (exit 4). The later "success" runs (52152522068, 52154390393) only DRAW (`odd-draw`), no judge read.
- "Model sheets" failures: ha1 52139254714 = `model_lib.py round` exit 1 (model missed its measured spec, not a CI bug), passed at 643a10a0. hb4 52138713352 = `timeout waiting for READY` on log_raft (page never loaded), passed at f40b5a3e. scf 52152896014 = same spec exit on striped_scarf round 3, still red (newest).
- wip/full-test newest (52136178076): 1248 passed, 2 skipped, on an older tree (16:16, before 5bbca692).
- Note for joining: proof branches are 3-4 commits ahead of wip/four-skills (skill-proof.yml, free_proof.py, odd_proof.py).

## WHERE MACHINES GO (job minutes, runs created today until 18:43; 580 jobs, peak 25 at once)
- Total 8113. main 5823 (72%), wip/four-skills* 1016, wip/model-sheets-* 799, other 359 (slow-test), join/full-test/look/lib 115.
- By workflow: Render chunks 4312, Model sheets 799, Skill proof 767, Make video 740 (mostly waiting for the farm), Ticker 728 (+ yesterday's run not counted: in truth one machine all day), Slow test 359, Checks 100, SZ PR jobs 208, Post 43.
- One Blender final = 613-845 job minutes; a Remotion final = 126. Today 8 videos.
- Posting today was on time (slot + 2 to 13 minutes).

### 74. Checks red on every PR and lib push: pillow advisory with no fixed version   [HIGH]
- where: wip/four-skills, wip/lib-en-lead, main .github/workflows/checks.yml:34
- proof: run 52140137985: `1287 passed` then step "Dependency audit (Python)": `pillow 13.0.0 CVE-2026-137940` (Fix Versions empty), exit 1. Same on 52129777077, 52124090825, 52137000260, 52124567366, 52130692689. PyPI newest pillow = 13.0.0. Not a bug in our code: it is in ImageMath integer divide, and `grep -rn ImageMath *.py` finds nothing.
- fix (tested with pillow==13.0.0 only: audit passes on four and lib, the guard fails on a planted `ImageMath` import; actionlint ok). It hides one named hole only while ImageMath is unused; owner should know:
```
        run: |
          if grep -rn --include='*.py' "ImageMath" pipeline tools sz/ours .claude/skills/animated-shorts-kit; then echo "ImageMath is used: CVE-2026-137940 applies"; exit 1; fi
          pip-audit -r requirements.txt --progress-spinner off --ignore-vuln CVE-2026-137940   # no fixed pillow yet
```
- held by: wip/four-skills and wip/lib-en-lead (main has the same line)

### 75. Daily video is made only as fast as it is posted (Blender 123-171 min, upload every 144 min)   [HIGH]
- where: main config.yaml:34 (`every_minutes: 144`), config.yaml:138 (`renderer: blender`), .github/workflows/render-chunks.yml:33 (`max-parallel: 8`), make-video.yml (`group: shorts-make`, one at a time)
- proof: today's `make` jobs: Blender 123, 144, 148, 171 min (average 146); Remotion 64, 80. `make_ahead: 2`; data/history.json had 1 queued at 18:43. One slower day or one failed Make and a slot goes out late.
- fix (not tested; owner picks): render-chunks.yml `max-parallel: 8` -> `12` (24 chunks in 2 waves, not 3: about 25-30 min sooner, same minutes, 4 more machines while it runs). Or config.yaml `renderer: remotion` (half the time, a fifth of the machines, but the final look changes).
- held by: nobody (main only)

### 76. The Hindi drone film has no priority anywhere   [MID]
- where: all .github/workflows/*.yml on wt/four, wt/lib, wt/main; sz/ours/ci/sheets.sh (only rule: 4 slots for the library)
- proof: no workflow, variable or slot rule names it; commit search "drone" = 0 hits. It queues behind whatever is pushed: Checks waited up to 29 min today, Model sheets 21, Post 10.
- fix (syntax checked with actionlint on model-sheets; skip behaviour not tested): add to the `draw` job of sz/ours/ci/model-sheets.yml and cast-sheets.yml, and to `plan` and `tests` of skill-proof.yml: `if: vars.HOLD_BUILD != 'true'` (combine with `&&` where an `if:` exists). Owner sets the repo variable HOLD_BUILD=true in the web settings while the film renders. A skipped push must be pushed again.
- held by: wip/four-skills, wip/lib-en-lead

### 77. Free skill proof dies on the free quota   [MID]
- where: wip/four-skills sz/ours/skills/free_proof.py (chat), secret FREELLMAPI_KEYS
- proof: run 52138774032 log: `running ... with 4 provider key(s)`, `All models exhausted: 1 route checked ... Add more API keys`, `cooldown reset ~15h`, then `no free model answered for half an hour`. The live bot uses the same secret.
- fix (not tested): owner adds more free provider keys to the secret (in GitHub settings, never in chat), and the free proof runs once after the quota resets. 989f539a ("patient") already waits longer; running now.
- held by: wip/four-skills

### 78. Two paid film proofs run at once; the old one tests a stale commit   [MID]
- where: wip/four-skills .github/workflows/skill-proof.yml:19 (`group: skill-proof-${{ github.sha }}`)
- proof: run 52124562420 (258aaffe, film job since 15:11) and 52152669554 (39d7327f, film since 18:29) both in_progress at 18:49, both on the owner's Claude quota.
- fix (actionlint ok): under `film:` add `concurrency: {group: skill-proof-film, cancel-in-progress: false}`. Today: the film session decides whether to cancel 52124562420 (it stops itself by about 20:50).
- held by: wip/four-skills

### 79. Cloud GPU render (Modal credit) runs on every push of the pull request   [MID]
- where: wip/four-skills .github/workflows/sz-cloud-render.yml:10-15 (`pull_request: paths:`)
- proof: commit 5bbca692 changed only tests/test_skills.py, yet run 52140137930 rendered on Modal: GitHub matches paths against the whole PR diff (PR #116 holds sz/ours/gpu/soft.mjs). 8 such runs today, about USD 0.03 each (the file's own number).
- fix (not tested): replace the trigger by `push: {branches: [...], paths: [same list]}` (push paths look only at the pushed commits), or set the job `if: vars.CLOUD_CHECK == 'true'`.
- held by: wip/four-skills

### 80. "Test mode: no keys used" Make spends Modal credit and can die on it   [LOW]
- where: wip/four-skills .github/workflows/make-video.yml:9 and :176-185
- proof: step "Cloud GPU render check" has `if: env.TEST == 'true'` with MODAL_TOKEN_ID/SECRET, no `continue-on-error`, and stands before the video is made; its guard refuses at 80 % of the credit.
- fix (actionlint ok): add `continue-on-error: true` to the step and change the input text to "nothing posted; one small cloud render check".
- held by: wip/four-skills

### 81. Posting job installs unpinned packages beside the upload tokens   [LOW]
- where: main .github/workflows/post-video.yml:68 (also :59)
- proof: `pip install -q requests pyyaml google-api-python-client google-auth`, then `python -m pipeline.publish` with IG_PAGE_TOKEN and YT_REFRESH_TOKEN. Every 12 minutes a new release could break or poison posting.
- fix (versions = PyPI newest today; not run in a post job): `pip install -q requests==2.34.2 pyyaml==6.0.5 google-api-python-client==2.204.1 google-auth==2.63.7`
- held by: nobody (main only)

### 82. Typed input is pasted into a shell script that holds API keys   [LOW]
- where: main .github/workflows/tts-ab.yml:50; wip/four-skills and wip/lib-en-lead :110
- proof: `TTS_LINEUP="${{ inputs.lineup }}" python tools/tts_ab.py`; lab: input `"; echo INJECTED-RAN; "` ran the echo. Only people with write access can dispatch it.
- fix (tested): add `LINEUP: ${{ inputs.lineup }}` to the step `env:` and write `TTS_LINEUP="$LINEUP"`.
- held by: all three

### 83. Every job of Make video starts with a write token   [LOW]
- where: main .github/workflows/make-video.yml:31-34 (workflow `permissions: contents/issues/actions: write`), :75-76 (GH_TOKEN for all steps of `make`)
- proof: `gate` has no own `permissions`, so it installs pyyaml with contents: write; checkout keeps the token on disk; in `make` npm/pip installs and the Claude calls (WebSearch, WebFetch) run with it.
- fix (actionlint ok): under `gate:` add `permissions: {contents: read, actions: write}` and `persist-credentials: false` on its checkout. Moving GH_TOKEN to single steps needs a test run first.
- held by: nobody (main only; same on four and lib)

### 84. A failed model sheet does not say which rule failed   [LOW]
- where: wip/four-skills and lib sz/ours/ci/model_sheet.sh, the `round` line (`tail -3 "$D/round.log"`)
- proof: runs 52139254714 and 52152896014 show only "open .../sheet.jpg and write the defects" and "exit code 1"; the failed rows are in the artifact only.
- fix (not tested): after that `tail`, add `grep -B1 -A2 '"ok": false' "$D/round.log" | head -30`
- held by: wip/four-skills, wip/lib-en-lead

### 85. Skill proof does not rerun when most of the skill's source changes   [LOW]
- where: wip/four-skills .github/workflows/skill-proof.yml:16
- proof: `paths: ['sz/ours/skills/**', ...]`, while sz/ours/skills/build.py also copies pipeline/, sz/pack, sz/ours/{lib,tools}, the kit and toon2d/fonts (build.py:23-24, :175, :271, :330).
- fix (not tested; costs Windows machines, so better: run it by hand once before the join): `gh workflow run skill-proof.yml` on the final commit, or add those folders to `paths`.
- held by: wip/four-skills

