# Cons & Coins on the Segment Zero engine: every rule, every video

The pack's skills (`sz/pack/plugin/skills/sz-*`) are the standard. This file adds what the first Short (train-robbery,
2026-12-13) showed is needed on top, and the gate that makes every rule a machine check. **Nothing reaches a render,
the user or the bot's Post without `sz/ours/tools/sz_rules.py` passing the stage before it.** The bot's Claude never sees
the skills (`pipeline/brain.py` BOT_ISOLATION), so the code gates and `RULES_PACKET.md` carry the rules into the pipeline.

## 1. The order (one command per stage; it stops at the first failing rule)

| stage | what must exist | gate | command (from the repo root) |
|---|---|---|---|
| story | `design.md`, `lines.json` with `shows` per line, `plant`, `payoff` (and `twist`) | Gate A (with voice) | `python sz/ours/tools/sz_rules.py sz/ws/episodes/<slug> --upto story` |
| voice | `audio/vo.wav`, `timeline.json` at 230–250 wpm (private English narrator 160–185), `audio/transcript_check.json` ≥ 0.99 | Gate A | `… transcribe` then `… --upto voice` |
| look | `refs/` style anchor + `REVIEW.md`; without an image tool: `… look-auto` (pack-only route, said honestly); `camera.json` (where people stand, what the camera follows on every line, why) | pack `gate.mjs`, `tools/camera_plan.py` | `… --upto look` |
| animatic | `film.js` with `subjects(t)`, `contacts(t)`, `cuts`, `staging`; built with `lib/staging.js` | staging check, proofs, one camera, framecheck, camcheck, holes, lookcheck, independent checker | `… review --for animatic` then `… --upto animatic` |
| hook | `out/hook.mp4` in final quality (`render_hook.sh`), `audio/mix_hook.wav` | **Gate B** (+ hook lock stills) | `bash sz/ours/tools/render_hook.sh <slug> <s>`, `… review --for hook`, `… --upto hook` |
| full film | refused unless the animatic stage passed for the **current** `film.js` (the whole film is re-checked after every change) and Gate B's hook is unchanged | `--assert gate-b` (built into `render_chunks.sh`; the Modal path in PR #89 must call it too) | `bash sz/ours/tools/render_chunks.sh <slug>` |
| sound | `audio/music_plan.json` (a real track cut to the story), `audio/events.json`, `audio/mix.wav` | loudness, density, plan, the mixer's own report (music 13-15 LU under the voice, effects in the hook, hits on their words, no file twice, the narrator clear by ESTOI, words heard) | `python -m pipeline.sz_voice <ep>`, `python -m pipeline.sz_sound plan <ep>` then `mix <ep> --hear`, then `… --stage sound` (built into `finish_episode.py`) |
| final | `out/final.mp4` | **Gate C**: format, −14 LUFS, no dark stretch, no glitch, hook unchanged, checker incl. mute test | built into `finish_episode.py` |
| publish | `out/thumb.png`, `UPLOAD.md` filled, `meta.json` = the winner | package | built into `finish_episode.py` |

Gate lines in `STATUS.md` are written **only** by `sz_rules.py`, as `auto-pass` with the hashes it checked. Never type
"approved" to open a gate. A failing machine rule is fixed and the rules run again, at most 3 rounds (sz-visual habit 3; they draw no film). The rough, the mid and
the final are each drawn once and read once (`tools/one_draw.py`): what was named is repaired in the next stage and asked again there by name; what
still fails is reported as open, never hidden.

## 2. Staging and continuity (the train-robbery notes, now `tools/stagecheck.mjs`)

| owner's note | rule | check |
|---|---|---|
| "two people at the signal, then suddenly four" | everyone at a place is in the establishing frame (first 1.5 s), or walks in on screen; a reverse-angle cut never reveals people who stood there unseen | `reveal`, `same-place-cut` |
| "the sacks appeared from the air in a second" | a prop comes out of a container or vehicle **through an opening that is open** (a door slides open first, `lib/staging.js doorGate`); it is always on a surface, in a hand, or moving from one hand to the next (`track`) | `pop`, `cut-pop`, `teleport`, `self-moving`, `through` |
| "the camera is not moving too much … everyone is together in one frame only, so no camera is needed … in real life will someone be like that?" (the carrom reel, 26 Dec 2026) | the camera goes with the action: first the hand, then along with the striker to where it lands, then the face; other sides, heights and sizes, each with a reason, no jerk (`lib/camera_ride.js`). People are spread through the room, each at their own work | `camera.json` at the look step; `camera-one-side`, `camera-all-in-one`, `camera-not-followed`, `camera-jerk` (`tools/camera_rules.mjs`). All of it hints, never a gate: "no compulsory everything like camera and all there should be creativity". The judge's eye decides |
| "there was no open train door" | the opening is a modelled, animated part (a sliding door, a hatch, a lid) | `through`, independent checker Q2 |
| "it vanished from their hand and was placed" | putting down = the hands lower the prop onto the surface and stay on it until it lands, then let go (`track` held → rest: grip `'sides'` keeps both hands on it through the set-down; grip `'handle'` keeps it in the hand until the last 0.1 s) | `pop`, `teleport`, `floating` |
| (same note, seen in our own test films) | a one-hand carry (grip `'handle'`) is in the hand on the camera side (`lib/staging.js camSide`); a box goes in both hands (grip `'sides'`): the puppet draws its far arm behind the body, so a prop in that hand hangs beside the body with no hand on it; the holder turns toward the camera to take and set down. A prop is set down only within reach (≤ 15 cm from the hand) | `hidden-hand`, `self-moving` (hand > 15 cm), `contacts(t)` ≤ 1 cm (`trk.contacts`) |
| "the hand clips into what it holds and doesn't hold it like a person" (green_put.jpg) and checker round 3 "the parcel reads unheld" | For every hand that holds or touches something: no clipping into it, no gap, grip like a real person. A box, crate, parcel or sack is held in both hands at its sides' bottom edges (`track` grip `'sides'`, the pack's crate grip from `A.load`): the prop moves on its own path and drives the hands (`trk.pose`), so they stay on it through pick-up, carry, hand-over, set-down and let-go; small things by their handle (grip `'handle'`). No palm inside a prop, none pressed flat on the middle of a face | `hand-in-prop`, `grip-place`, `hand-gap`, `hidden-hand`; fixture modes `covered`, `midface`, `gap`, `farhand`; checker question 6 |
| (checker round 2, green test film) | the rig draws costume fronts (apron, buttons, badges) on the front only: a figure turned to full profile loses them and a turn back pops them in. Hand over and sit at 3/4 to the camera, not in profile, unless the turn is the point | independent checker |
| (pack pitfall) | `A.give` / `A.drink` blend from the base pose for u < .04: right after `A.hold`, u = 0 drops the arm to rest for one frame (the prop falls into whatever is below). Start them at `Math.max(.04, u)` | film lint, `through`, `teleport` |
| (same class) | a prop inside a set or vehicle (a sack in the van) follows the same rules as any other; only mechanisms (doors, wheels, rods) are exempt by name | `self-moving` on nested props |
| "they sat but there was no chair" | sitting only through `sitOn(G, seat)` / `sitDown(G, S0, seat, yaw, u)` (hips back over the seat, then down): no seat object → it throws. Never `R6.sit` directly | `sit-on-air`, film lint |
| (same class) | feet on a surface, no body or prop through solids, no prop at rest in the air | `float`, `through`, `floating` |

Declared exceptions (`staging: { enters, pops, free, air }`) need a `why` each; the report prints them.

## 3. The needs list (write it in `design.md` before building)

For **every action** in the script, name the thing that makes it physically possible: the source (a container, a
vehicle, a shelf), the **opening** it passes through (door, hatch, lid, window) and its open time, the **surface** it ends
on, the **seat** under every sitting figure, the **door** every entrance uses, and the **hand** that holds each prop at
every moment. Then check `sz/pack/plugin/skills/sz-visual/CATALOG.md` for each. A missing one is **built, never faked**:

- Anything that moves, opens or carries text: a three.js module copied from the closest catalog module, in the episode's
  `props/` or `sets/` (pack `assets.md` §8: code is the default). Built so far: `sz/ours/props/mail_van.js` (a mail van with
  a sliding door on each side, `set({ door })`, `doorOpen('R')`, named sacks inside, `anchors.handOut`); `add-ours.mjs` copies it.
- A one-off complex **static** model: Blender (headless `bpy`, or the Blender MCP), exported as GLB, recoloured with the
  kit's materials in a module wrapper (pack `assets.md` §8). Blender never renders the film.
- Seats in the catalog: `props/guard_post.js stool`, `props/office_chair.js`, the kitchen's and the board room's chairs;
  a crate or a sack works as a seat when the shot says so.

## 4. The skipped steps of train-robbery, now enforced

| skipped | now |
|---|---|
| look targets before building | `look` stage (pack `gate.mjs`); `look-auto` records the pack-only route honestly when no image tool runs |
| twist object planted in the first third | `plant` in `lines.json`; `voice` (timing) and `animatic` (on screen) stages |
| one continuous camera | `same-place-cut` + at most 3 cuts (2 until 26 December 2026: a pan from a shop into the next yard read as one place), and only at a change of place or time |
| framecheck, holes, lookcheck, grid, notes checklist | `animatic` stage runs each; grid + notes go to the independent checker |
| transcript ≥ 0.99, pace 230–250 wpm (private English narrator 160–185) | `voice` stage (`transcribe` uses faster-whisper, `sz/ours/requirements-sz.txt`) |
| music cut to the story | `sound` stage: `music_plan.json` with a real track, downbeat on the key word, hole under the twist, final hit on the last word |
| Gates A/B/C and the hook-only render first | gate lines by the tool; the full render refuses without Gate B |
| thumbnail and `UPLOAD.md` | `publish` stage |
| picture proves narration | `shows` for every line, each in the frame on ≥ 50 % of its words (`not-shown`) |

## 5. Tests

- `python -m pytest -q tests/test_sz_rules.py` (offline rules).
- `bash sz/ours/tests/stage_fixture.sh` (browser): the fixture passes clean and fails each planted mistake (14 modes): a sack out of the
  mail van passes with the door open, fails `through` with it shut and `self-moving` when nobody throws it; a parcel in the far hand
  fails `hidden-hand` (CI: `sz-stagecheck.yml`).
- `bash sz/ours/tests/green_episode.sh`: a clean episode passes every machine rule through the animatic stage; the independent
  checker (a separate agent given only `packet.json`; `review --for animatic`, or `--verdict <raw answer file>` for a checker run outside
  the tool) has the last word. Its raw answer is kept (`qc/<slug>/checker_<stage>_raw.txt`) and the gate row names its source.
  Round 1 (2026-12-13) found 8 notes; the tighter checks above (`hidden-hand`, the 15 cm hand reach, the give-frame lint) now catch the
  first of them by machine.
- The gate records hash the whole film (film.js, index.html, lines.json, timeline.json and every module in props/, sets/, cast/, lib/,
  world/ …): changing a sack in props/ reopens the gates like a change to film.js.
- `node ../ours/tools/stagecheck.mjs episodes/train-robbery/index.html` (from `sz/ws`) must keep failing on the 2026-12-13
  version: it is the regression record of the owner's notes.

## 6. English and Hindi, and the four skills (owner, 2026-12-13)

- Two separate skills over one gate: `.claude/skills/sz-rules` (English) and `.claude/skills/sz-rules-hi` (Hindi). The
  staging rules (this file, `stagecheck.mjs`, `lib/staging.js`) are shared; the language rules live in `sz_rules.py`
  profiles chosen by `lines.json` `"lang"`: English = the pack (230–250 wpm (private English narrator 160–185), `small.en`); Hindi = the Hindi channel
  (Devanagari-only voice, Roman Hinglish captions via a `roman` spelling on every timeline word, 160–185 wpm, multilingual
  Whisper with language `hi`). The bot gets them as text: `pipeline/sz_gate.rules_packet("en" | "hi")`.
- Next, as the owner planned (not built yet): four skills, Claude-English, Claude-Hindi, free-English, free-Hindi.
  The free ones get many more worked examples and ready scripts and stricter instructions so free models reach Claude's
  quality; on free runs Claude only builds the models the library lacks. Claude is the director and the judge at the three
  stops (rough, mid, final) with its own large directing/judging skill: it compares the video with the reference images,
  names what differs and what is weak, and the film is fixed. The director and the judge write every mistake (which brain
  made it, what, where) to a file, and each new video's prompt carries the mistakes found so far. Today's pieces to build on:
  the independent checker (`sz_rules.py review`, blocking vs note findings, raw answers kept), `LESSONS.md`, and
  `rules_packet()` as the place where the mistake list joins the prompt.


### Private English voice

On a provisioned machine, normal English episodes and the daily producer share one local Chatterbox actor. Configuration lives outside the checkout under ~/shorts-bot-local/voice/english.json or SHORTS_NARRATOR_PROFILE. The JSON gives absolute paths for python, models, actor, asr_python and whisper, plus the actor file sha256. Keep this trusted local configuration, actor and adjacent takes directory off Git and out of uploads. An explicit stock engine still selects a stock benchmark. Machines without the profile retain their existing engines. A broken configured profile must fail visibly instead of changing narrators.

The director reads style, mood, niche, genre, theme, topic and story text. It respects pauses, twist, payoff, outro and emphasis. A line can supply style (mystery, playful, warm, action, reflective or curious) or beat (hook, build, turn, payoff or outro). The director never rewrites lines. It records the actor ID and each reading in audio/voice.json. The final transcript check is still required. The procedural daily adapter uses the same timing for captions. Confirm cold and cached output in both formats after a model update.
