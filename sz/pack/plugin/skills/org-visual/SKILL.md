---
name: org-visual
description: The picture of an Outrichguy style Short, made with the shipped production engine - the cast on the character rig, the world from the example sets and kit, light states and grade, the cinematic camera, acting, polish, and the feedback loop with the user up to Gate B and the finished film. Use when the user is at the visual step, wants a camera plan or animatic, works on characters, sets or props, asks why a shot looks flat, chaotic, cheap or lifeless, gives notes on stills or previews, or wants a render.
---

> **Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.**
>
> Channel: @outrichguy | https://outrichguy.com · https://www.youtube.com/@outrichguy

# Visual: the core

This is where the Short is won. The pack ships **the production engine for this edition** (`engine/`, installed by `org-setup` into `<workspace>/engine/`): renderer and post chain, light states, materials, the character rig with acting and costumes, the camera tools, captions, 12 ready characters, four ready worlds, a locomotive and an express train, and an example episode. **Every step below drives that engine. Never rebuild a renderer, a light setup, a post chain or a character system, and never write a "simplified" version of one.** Step 1 is the look targets (reference images): without them the episode's places and props will not get this look.

Before starting, remind the user of the model setting: Max/Ultra → `/model` Fable 5.2 + `/effort xhigh`; Pro → Opus 5.5 + `/effort xhigh`; a short scene (one to three shots) runs well on Opus 5.5 at xhigh on any plan (`org-start` → `references/models-and-usage.md`). **Everything below binds on every model and effort level.** Spend higher effort on detail, light and acting inside the standard, never on redesigning it.

## The locked standard (never improvise these)

| part | locked to | where |
|---|---|---|
| renderer, post, light | the engine: `core/stage.js`, `core/post.js` (AO, height fog and far haze, sun rays, DOF, bloom, grade), light states in `core/layout.js` (`yard`, `summer`, `grey`, `drizzle`, `kitchen`, `hill…`, `moon`, `dawn`, `day`, `studio`); a new place gets a **copy** of the closest state | `references/engine.md`, `references/light-and-grade.md` |
| characters | the rig `cast/figure.js` with costume defs in `cast/costumes.js` (12 ready characters, `?m=cast/costumes_demo&who=all`, plus 75 in the library packs `cast/costumes_military.js` and `cast/costumes_civil.js`, see `CATALOG.md`; copy the closest and change it): **flat 2D cartoon puppets with a bold ink outline in the 3D world, exactly like `look_pack/char_01_hero.jpg`** (round white head, flat costume body, thin black stick limbs, drawn mittens/gloves and boots); never a 3D-shaded egg or capsule figure, also not in look targets | `references/characters.md` |
| acting | `cast/acting.js` (run, climb, hop on, load, lean out, gestures) and the face system (18 expressions, `exprTrack`, `talkE`); new actions in the same style | `references/expressions-and-acting.md` |
| world | **start from `CATALOG.md`** (next to this file): about 100 ready places, props and characters, each with a preview and a "use when" line; use one as it is or dressed before building anything new. The four example worlds: `sets/portal.js` (night mountain line), `sets/depot.js` (railway depot by day), `sets/town.js` (small town square), `sets/kitchen.js` (sunlit interior), each with a `*_demo` / `demo`; new places built like them with `kit/` materials, weathering and lettering, in real metres; never bare grey boxes in front of the user | `references/assets.md` |
| camera | `core/cam.js` splines with keys on word times; one continuous camera is the full-quality default; the hook is one take | `references/camera.md` |
| quality settings | preview `s=1`; final `s=2&mb=6&mbmax=32&sh=.7` (supersampling 2, adaptive motion blur) | `references/engine.md` §3 |
| order | **Step 1 = look targets**; `node tools/gate.mjs <slug>` must pass before the episode's cast step and before any animatic | `references/look-targets.md` |
| first impression | the first things the user sees are the look targets, then the **look frame** (the cast in the lit, dressed set, rendered in the engine), never a grey blocking pass | below |

If a story needs something the engine does not have (a new place, prop, costume, action, light state), **add a module or a copy of the closest example in the same style**; never replace what exists.

## Picture only (no voice yet)

A user may build the picture before the voice (to test a topic, or with the voice still to be paid for). Then `org-story` writes an **estimated** `timeline.json` from a written timing table (`org-story/references/timeline.md`, 230–250 words per minute), with `"film_dur"` if the film runs on after the last word. Everything else is the same: times come through `T(i)`, the captions run from the estimate, the music and the mix wait. When the real voice arrives, its `timeline.json` replaces the estimate and the film follows the new word times with no code change; render the animatic again before the final.

## The first Short: three ways

For the channel's first Short, offer three equal ways and follow the user's choice (`Path:` in `STATUS.md`; details in `references/remix-demo.md`): **remix the demo** (a ready world, ready characters re-dressed, the user's own story, voice, captions and one new prop), **start from an example episode** (`golden-spike` or `town-square`, `node tools/new-episode.mjs --list-examples`; finished 1.2 films whose story, place, cast and props get replaced step by step) or **build from the catalog** (`CATALOG.md`, from Step 1 below). Building a new world from zero comes with a later Short.

## Stage examples and checkpoints

`stages/` holds one small image per stage of the work (references, look frame, cast sheet, animatic still, light, final frame) from a real run. Show the matching image when a stage starts ("this is what we are aiming for at this stage") and, in beginner mode, end each stage with "you should now see …".

## Starting an episode

First read `CATALOG.md` and name the catalog modules the film uses (places, props, characters; also in the design and in every brief). Then:

```bash
node tools/new-episode.mjs <slug>                  # the engine for this episode: core, kit, cast, world and only the sets/props the film imports
node tools/render.mjs episodes/<slug>/index.html --q "s=1" --stills "0.5,2.5" --dir qc/<slug>/r0     # the example hook renders = the copy works
```
Or start from a finished example episode built to the 1.2 rules (`node tools/new-episode.mjs --list-examples`; `node tools/new-episode.mjs <slug> --example golden-spike`): render it, read its `film.js` header, then replace the story step by step. Catalog modules at the start: `node tools/new-episode.mjs <slug> --with sets/fort_tunnel.js,props/lantern.js` (with everything they import). Another ready world or prop later: `node tools/new-episode.mjs <slug> --add sets/town.js` (it brings what the module imports; `--full` copies everything). The example sets stay in `engine/` to read and copy from. Then put the episode's `timeline.json` in place (from `org-sound`, or an estimated one: `org-story/references/timeline.md`) and replace the example `film.js` step by step (set → cast → camera), rendering stills after every step. Episode-specific modules live in the episode folder (`episodes/<slug>/sets/…`, `props/…`, `cast/costumes.js`). Reusable ones go to `packs/` after Gate C.

## Step 1: look targets (reference images), before anything is built

Read `references/look-targets.md` and do it first, for every episode:
1. Show the user a few look-pack images that fit the story (`look_pack/`, a contact sheet) and ask which route makes the episode's images: **A** by hand in Google's Nano Banana (Gemini app or AI Studio; Claude writes the prompts, the user generates and drops the files in) [default], **B** automatically through the Gemini API with the user's own key (**the only fully automatic route**: Claude attaches the pack images from disk every time), **C** ElevenLabs images or the user's own tool. **Say before the user picks C:** "The ElevenLabs connector can't read files on your computer, so once per channel you drag 4 style images into ElevenLabs (2 minutes, picture: `stages/route_c_upload.jpg`); after that I reuse them in every episode." If the upload can't be done, use the official no-upload path (`references/look-targets.md` §1b). Write `Look targets route: …` into `STATUS.md`.
   **Budget first:** the episode's cap is in `STATUS.md` (`Budget cap:`, asked in `org-story` before the voice); if not, ask for it before the first image estimate. Make the reference plan fit what is left (1K/2K, references per image, which rounds) before you show the estimate (`references/look-targets.md` §1c).
2. Make the **style anchor**: 3–4 key frames of the hook in the style (pack images attached as style references). The user picks one → `Style anchor: refs/<file> (approved <date>)` in `STATUS.md`.
3. Then design sheets of the cast, model sheets of hero assets and places, key frames; paint-overs of the animatic stills come after step 5.
4. Every returned image is checked before it is used: characters drawn like `char_01_hero` (flat puppet, ink outline, round white head, stick limbs; a shaded 3D egg or capsule figure is rejected), no text or labels, the style's light; off images are regenerated with a corrected prompt (char_01_hero attached first).
5. `node tools/gate.mjs <slug>` must pass before the episode's cast step and before any animatic.
If the user has no image tool at all, the pack's images and the example episode are the anchors (`Look targets route: none (pack only, paint-overs skipped)`); say plainly that new places and props will be less faithful to the look and the hook will need more note rounds. Never skip this step silently.

## What the user sees first: the look frame

**Before any animation, one stop for the camera (1.1.1):** show the camera plan (one camera idea, the cut list, which should be `none` in full quality, and the focus column) together with **3 stills in the plan's cameras** at key words, each with its focus (depth of field from the focus track) and a soft foreground layer. Wait for the user's OK; this is where "too many cuts" and "everything is sharp" are cheapest to fix. In practice it is shown with the look frame (below).

**Three stops, always, even for a scene of a single shot: look frame → animatic → final.** At each stop show the result, ask for notes and **wait for the user's answer** before the next stage. Never merge them ("Gate B = Gate C for this one-take scene" is wrong): one still costs a minute and catches what a finished render hides (a wall filling the frame, a head across the picture, a hero too small at the payoff). In beginner mode say at each stop what can still change cheaply ("this is the moment to move things; after the final render, changes cost a re-render").

Before any animatic, show **one still of the hook's first composition rendered in the engine**: the episode's cast (rig, costumes, expressions), the hook's place built from the example sets and kit (real materials, the right light state, the light's shape) and **already dressed** (`references/assets.md` §6: no bare cell in the 3×3 test, a soft foreground, life in the back), framed by the rules, at `s=1`. Put it on one sheet next to the style anchor (`tools/sheet.mjs`) and run the frame checks on it first (`references/checks.md`: set density, large surface, sky, `tools/grid.mjs`). For a short scene (one to three shots), add a still of the **last beat** (the payoff) to the same sheet: it must pass the payoff framing. Say what is final and what is not, in one line ("cast and light are the real thing; the room's props get detailed in step 7").

Every later preview (animatic, part previews) renders in the engine's light states and materials, so nothing is ever grey or flat. Never label a preview "placeholder"/"draft" and send it alone: always send it with the current look frame and one line on the next step.

## Order of work

| # | step | output | read |
|---|---|---|---|
| 1 | **Look targets**: route chosen, style anchor approved, cast design sheets, hero asset model sheets, key frames; gate passes | `refs/` + `REVIEW.md`, `STATUS.md` lines | `references/look-targets.md` |
| 2 | **Episode copy of the engine**; example hook renders; timeline in place | `episodes/<slug>/`, `qc/<slug>/r0/` | `references/engine.md` |
| 3 | **Cast**: copy the closest costume def per character, match the design sheets; costume sheet (`?m=cast/costumes_demo&who=…`) next to the sheets | `episodes/<slug>/cast/costumes.js`, `qc/<slug>/cast/` | `references/characters.md`, `references/expressions-and-acting.md` |
| 4 | **Camera plan in words** for the whole film, with one camera idea: one continuous camera in full quality (every hard cut listed with its reason), and the **focus column** (what is sharp on each sentence, the word of each pull) | `camera.md` | `references/camera.md` §1, §3, §3b |
| 5 | **World**: the hook's place from the closest example set and the kit, **dressed to the density rules** (`assets.md` §6: the 3×3 test, three layers, ≥ 6 clusters indoors / ≥ 4 outdoors, life in the back), no large bare surface, a day sky with clouds (`assets.md` §7, `light-and-grade.md` §6), after the key frames, light state copied and tuned → **look frame** next to the anchor; `--holes` on its stills → **STOP: show it with the camera plan and 3 focus stills (camera stop), get notes** | `sets/<place>.js`, `layout.js` state, `qc/<slug>/look/` | `references/assets.md`, `references/light-and-grade.md` |
| 6 | **Animatic** of the hook (then the whole film) on the real voice, in the light state, with the focus track on every shot; `--camcheck` (no standing camera, no unlisted cut, DOF on except listed `noDof`); **paint-overs** of its key stills (route A/B/C) → **STOP: show it, get notes** | `out/animatic_hook.mp4`, `refs/paint_*.jpg` | `references/camera.md`, `references/look-targets.md` |
| 7 | **Build** hero assets and the hook's set against the targets, in the film's cameras | modules + sheets next to targets | `references/assets.md`, `references/builders-and-models.md` |
| 8 | **Light and grade** per shot, measured against the anchor | state tweaks, look check | `references/light-and-grade.md` |
| 9 | **Hook in final quality** (`s=2&mb=6&mbmax=32&sh=.7`) with acting, polish, music and sound (`org-sound`) | `out/hook.mp4`, 6 fps strip, asset sheets | `references/polish.md`, `references/checks.md` |
| | **Gate B**: the user approves the hook; lock it | `out/hook_lock.mp4` + lock stills, `STATUS.md` line | `references/feedback.md` |
| 10 | **Rest of the film** part by part, as takes (`core/take.js`); each new place gets its key frame first; continuity; checks; mute test | full picture | all |
| 11 | Hand over to `org-sound` (full mix) and `org-publish` (final render, Gate C) | | |

**One hook shot with everything in it comes before width.** Gate B should come after the first day of work, not after a week.

## The look check (before ANY still or preview reaches the user)

1. `render.mjs` printed `render ok` (no page errors, no missing files).
2. Framing: heads ≤ ~18 % of the frame height except the first second or a deliberate detail; full figures for 2–3 characters; nothing important in the caption band (62–76 % of the height); `tools/framecheck.mjs` passes when the film has `subjects(t)` (every new film from 1.2 does).
3. `node tools/lookcheck.mjs <3+ stills from different shots> --ref refs/<anchor>` passes (brightness, highlights, saturation, local contrast; a flat grey preview fails).
3b. Frame checks on the grid (`node tools/grid.mjs <stills>`): no bare cell, one material fills at most 2 of the 9 cells, a day exterior shows clouds, the hero of the last beat is at least the yellow bar (¼ of the frame height) tall (`references/checks.md`).
4. Side by side with the style anchor (`tools/sheet.mjs`): same head size and outline, same light quality, materials on every surface the camera reads, characters in the scene's light with real shadows.
If any item fails, fix it first. Report the results in one line with the preview.

## Review with the owner's eye (1.2: before EVERY still, animatic or final the user sees)

After the look check, and before showing anything, review the preview the way the channel owner would, with `references/notes-checklist.md` (the owner's typical notes, each with its fix and its check):
1. **Automatic parts:** `node tools/framecheck.mjs episodes/<slug>/index.html` (the doer of every word in 10–90 % of the width, facing the camera, head ≤ ~18 %, out of the caption band; hand ↔ tool ≤ 1 cm, contact ≤ 5 mm, no foot slide) and `node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --camcheck` (no standing camera, no unlisted cut, DOF on, turn speed, windows where the frame barely changes, the camera closer than 1 m to a character). For a still alone, the parts that apply to it.
2. **By eye:** every other line of the checklist that applies to this preview, judged on the stills and a 6 fps strip (`tools/sheet.mjs`) at phone size: acting and reactions, weight of every hit, depth (three layers, the full height of the frame), light, the world's logic, every sentence shown.
3. **Fix what fails and check again, at most 3 rounds.** What still fails after 3 rounds goes into the message as an open point, never hidden. **A camcheck WARN "frame barely changes" counts as a failure here:** fix it before the final (a push-in, an arc, a rise, or a move between the characters), never hand a final over with it; on an animatic it may stay as an open point with the planned fix.
4. **Show the preview with the list:** one line per checklist section (camera and framing, focus, characters and acting, world and light, every sentence shown, sound, captions): passed, fixed in this round (what), not applicable, or open (why). The user should see that the obvious notes were caught before they had to give them.


## Gate B

Say first: "A first hook that needs a few note rounds is normal; that is where the quality comes from." Show: the hook in final quality with music and sound; a 6 fps strip; sheets of every new asset and place (stills in the film's cameras next to their targets); the checks report (`references/checks.md`). Ask the feedback questions in `references/feedback.md` §asking. Expect a few note rounds. On a clear OK: write `Gate B: approved` to `STATUS.md`, render the hook lock, and keep the hook pixel-identical unless the user asks to change it.

## Ten habits of this step

1. Look targets first, then the look frame, then animatic, then final, with a stop for notes after each, also for a one-shot scene; one shot before many.
2. Every round in a new folder (`qc/<slug>/<topic>/r1`, `r2`…); view images downscaled.
3. Times are word indices (`L.T(i)`), never seconds.
4. Judge colour and look only in the film's camera and light, next to the anchor or target.
5. Measure (look check, camera check, image difference) instead of judging by eye.
6. Every shot sets its full state, so any frame renders alone exactly as in sequence.
7. Read a module's header before using it; copy the closest example before writing anything new.
8. Ask for notes after every round; map every note to a cause before fixing (`references/feedback.md`).
9. An independent checker reviews each finished part before the user sees it.
10. A new kind of mistake becomes a line in `LESSONS.md` and, when cheap, an automatic check.
11. Stuck after two tries, or the user asks "why": if `CHANNEL.md` names a `Guide for Claude` file, `grep -n` it for the topic and read ~60 lines around the hit (never the whole file).

## Cheaper path (per chapter in the references)

Clean cuts instead of one continuous camera; one session builds everything at high effort; fewer look-target rounds; own costumes only for the hero and the rival; final quality only for the hook, `s=1.5&mb=4&mbmax=16` for the rest. The engine and the locked standard are never part of the cheaper path.
