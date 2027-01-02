# Feedback: the hardest part, and how to do it well

## Say this to the user (once, before the first animatic)

"This step decides how good the Short gets, and it depends on your notes. I can check numbers (speed, light, framing, reach), but only you can tell me that something *feels* flat, chaotic or cheap. After every round I'll show you stills or a short preview and ask a few questions. Short notes with a time and what you want are perfect. Expect a few rounds on the hook; that is normal and it is where the quality comes from."

## What the user sees first

The first visual the user sees decides how they judge the whole method. After the look targets it is always the **look frame**: the real cast in a lit, dressed set in the engine, next to the style anchor (`SKILL.md`). Never send a grey or "placeholder" preview on its own; every preview renders in the engine's light states and materials and comes with one line on what is final and what comes next. If the user judges an early preview harshly, show the example episode's frame (`qc/smoke/`) and the step plan again before arguing about details.

## How the user gives a note (template: `templates/notes.md`)

One note per line:
```
<time or frame or still name> · <what is wrong> · <what you want instead> · [crop / reference]
1.4 s · camera too close, I can't see where we are · wider, show the whole jetty · —
r2/t3.20.jpg · his face is flat and dull · more light on the face, like frame 0 · crop attached
whole hook · feels slow in the middle · something should happen on "never" · —
```
- A **time** (or a still's file name) is the most useful single thing.
- "What you want" can be vague ("more alive"); Claude turns it into a change.
- A crop of the frame or a reference image (the user's own still, the approved target) makes a note precise.
- Notes may be in any language; Claude restates each note in one line before fixing it ("I read note 2 as: the key light on the hero's face is too weak at 3.2 s").

## Asking (after every round)

Do not just ask "OK?". Ask 3–5 concrete questions about this round, for example:
1. In the first 2 seconds, is it clear what the story is about?
2. Is any moment confusing (where are we, who is doing what)?
3. Does any shot feel too close, too far, too fast or too slow?
4. Do the characters feel alive, and do their faces read on your phone?
5. Is there a frame that looks cheap or unfinished? Which one?
Send the preview at **phone size** and suggest watching it on the phone.

## The vocabulary: note → cause → fix

Map every note to a cause **before** fixing. Most notes fall into these:

| the user says | usual cause | first fix |
|---|---|---|
| "flat", "like an animatic", "a draft before lighting" | frontal or high sun, too much ambient, no light shape | sun low and from the side/side-back of this camera; key : ambient up (sun ~9, env ~.4); a graphic light shape; then grade numbers (`light-and-grade.md`) |
| "chaotic", "I don't know where to look", "it jumps" | too many moves, direction reversals in the spline, fast moves without events, whip pans | one motivated move per shot; mono spline check; brake before targets; replace a swing with one continuous motivated move (a single clean cut only on the cheaper path or a blow); one camera idea |
| "too many cuts", "choppy", "yours flow, mine jumps" | the film built as clean cuts (cheaper-path habit) or a cut wherever the place changes | full quality = one continuous camera (`camera.md` §1): join shots with motivated moves (fly-over, tilt to the sky, steam, a doorway), keep only cuts no move can carry, list each with its reason (`cuts` in `film.js`); `render.mjs --camcheck` shows every jump |
| "everything is sharp", "no focus", "like a video game" | no depth of field: the shot never set a focus | a focus track on every shot (`camera.md` §3b, `focusTrack` in `core/cam.js`): the subject of each sentence sharp, a pull on the word that moves the eye, a soft foreground object near the lens; `--camcheck` must show DOF on in every sample |
| "looks flat", "less cinematic than yours" | usually several at once: no DOF, no soft foreground, cuts instead of one flowing camera, frontal light, no haze | in this order: focus track + soft foreground layer (§3b) → continuous camera → light shape and key : ambient (row "flat" above) → haze on the far plane; show the same 3 stills before/after on one sheet |
| "too close", "everything is a close-up" | head > ~18 % of the frame, no environment | back-off/widen layer (`camera.md` §8); full figures with 2–3 characters; medium with environment for one |
| "where am I?", "I don't see the place" | no establishing context, the place's landmark missing | frame 0 medium with the place visible; a pull-back that shows the landmark; place signs above the caption band |
| "sparse", "empty", "bare", "looks like a test scene" | an undressed place: bare walls and floor, nothing in the back, no foreground, nobody at work | dress by zone to `assets.md` §6 (3×3 test, ≥ 6 clusters indoors, life in the back, a soft foreground); place only what the cameras see; re-render the same stills and compare on one sheet |
| "cheap", "looks like a game", "plastic" | low detail density, single-colour blocks, default text, wrong scale, shiny or soapy materials | detail density in the brief; build part by part; materials and weathering; measure against the target; real lettering |
| "lifeless", "dead", "nobody reacts" | frozen poses, no listener reactions, empty sound | idle life on; a reaction on every sentence; small events every 0.4–0.6 s in the hook; ambience and character sounds |
| "stop-motion", "5 fps", "jerky" | pose snaps, holds and jumps | spring transitions, layered timing (`expressions-and-acting.md` §2); a 6 fps strip (`tools/sheet.mjs --video`) |
| "his arm is weird", "legs are somewhere else", "floating" | targets out of reach, no world target, wrong scale | an arm pointing past its target; give every hand/foot a target; move the prop; check scale |
| "the face doesn't read", "is he laughing or shouting?" | expression too subtle, happy eyes on a yell, brim over the eyes | named expression with bigger values; angry brows on a yell; move the hat up |
| "the colours are off", "too yellow / too blue" | albedo too saturated, sky light tinting shadows, post overridden by a module | greyer albedo; warm hemisphere; lower env; post only in light states; measure |
| "too dark" / "washed out" | exposure set by the wrong area | per-shot exposure keys; darker big areas; grade numbers |
| "the intro is weak" | frame 0 shows a face, not the thing and its promise; no push-in; quiet sound | show the object and the promise; fast push-in (growth ≥ 1.15); SFX layer up in the first 5 s |
| "it drags at the end" | > 3–5 s after the payoff | cut sentences (script) or shots; end on the loop |
| "I don't get the ending" | the cause-and-effect is not in the picture or the words | plain words already used in the story; show the cause and the effect on screen (mute test) |

If a note does not fit, ask one clarifying question with two options ("Too close as in the camera, or the character is too big in the frame?").

## Round cadence

| round | what the user sees | typical notes |
|---|---|---|
| 1 | camera plan in words + hook animatic (placeholders, real voice) | where, how close, how fast, what happens on which word |
| 2 | look targets (anchor, sheets, paint-overs) | style, cast, colour |
| 3 | hook stills in final quality (sheet with guides) | look, light, faces |
| 4 | hook in final quality with music and sound → **Gate B** | feel, timing, sound |
| 5+ | each later part, then the whole film | continuity, pace, ending |

Show something within the first hour of the visual step. Send new sheets as soon as they exist instead of batching. Keep each round small enough that a note round costs minutes, not a whole render.

## Hook lock

After Gate B, render the approved hook once more as `out/hook_lock.mp4` and its lock stills into `out/hook_lock/`. Before every later export, re-render the hook's lock stills (`--stills` at 6–8 times, `nocap=1`) and compare them with the approved ones (`tools/diff.mjs`, SAME = mean < 0.5/255). Any change to shared code (engine, rig, a world module) that alters the hook is either intended (the user asked) or a bug to fix. Find out what the film's cameras actually see in the hook (a visibility map) before rebuilding parts of a world: often the hook sees only a small part of it.

## An independent checker

Before the user sees a finished part, start **one checker subagent** (or a fresh session) with only: the part's preview, the strips, the camera plan and the checks list. It looks for what the director misses: swings, zoom pumping, a cut that reads as a jump, a key word without its object, a face cut by the edge, a prop passing through a hand, a character walking through furniture. In production, an independent check found 11 serious errors after the director's own check had passed. Fix its findings, then show. Zero findings = done.

Tell the user when a checker runs (it costs usage).

## Lessons

After every note round: one line per new lesson in `LESSONS.md` ("2026-12-03 ep2: user said 'flat' at 2.1 s → frontal sun; rule: sun side-back for every hero close shot"). When a kind of mistake repeats, add an automatic check for it.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
