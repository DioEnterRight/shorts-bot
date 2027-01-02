# Camera

Contents: 1 two standards · 2 one camera idea · 3 the plan in words · 3b focus (depth of field) · 4 bad and good briefs · 5 the hook · 6 framing · 7 motion rules · 8 keys, splines and layers · 9 explaining with the camera · 10 the animatic · 11 endings and continuity

## 1. Two standards

> **Full quality: one continuous camera.** The film (or at least the hook) is one flowing camera: shots blend with eased moves, every hold drifts slowly, the camera never fully stops, and changes of place are hidden in motivated transitions (a tilt into the sky, steam, a dark doorway). It reads as expensive and keeps the eye moving.
> **Cheaper path: clean cuts.** A clean cut per sentence or clause (~1.5–2.5 s per shot); inside each shot one slow push-in between two keys (fov 1–3° narrower, camera 0.3–0.7 m closer). One hard cut on a blow is fine. No dissolves between different arrangements (faces double), no whip pans, no lens-cover wipes: viewers read them as chaos. The first shot of the hook still gets the fast push-in.
> **You lose:** flow and the "how did they film this" feeling; cuts are easier to build and fix and still look clean.

**Full quality is the default, and it is checked (1.1.1).** In full quality the whole film is one continuous camera (long moves joined by camera moves, like a calm drone flight), not only the hook. A hard cut is allowed only where a change of place or time cannot be hidden in a move, and **every hard cut is listed with its reason**: in the camera plan (`Cuts:` line) and in `film.js` (`cuts: [{ t: L.T(i), why: '…' }]` in the object `build` returns). `render.mjs --camcheck` finds every camera jump and fails on any cut that is not listed (`--mode cheaper` only reports). "Many cuts" is the first thing buyers notice against the films: before adding a cut, try a tilt into the sky, steam, a doorway, a whip into a dark side, or a fly-over that carries the eye to the new place.

## 2. One camera idea carries the film

Decide one idea in the design ("the camera rides ahead of the leading train looking back"; "every scene starts wide on the map table and drops into the place"; "each hill: wide → wheel → face"). The viewer learns it once and then knows where to look. A new trick in every shot reads as chaos even when each shot is pretty.

**Every move is motivated:** it reveals something or follows an action. A move without an event is worse than a short calm shot. Measurements of other people's videos are useful for event timing only, never as choreography to copy: a hook built from measured "stop → fast fly → stop → fast fly" was rejected as chaotic; one motivated move pinned to the object, then a calm push, worked.

## 3. The camera plan, in words (`camera.md`, template `templates/camera-plan.md`)

Before any look target or asset: one row per sentence (or shot), with the word where each move starts or lands.

| column | content |
|---|---|
| words | sentence and word range (`s3, w21–34`) |
| place and light state | where we are |
| who and how big | full figures / medium with environment / the detail that carries the point; head height in % of the frame |
| action on words | the action and the events (glance, flash, hit) on their words |
| camera | start framing → move → end framing; speed character (fast start, long soft finish); what it reveals |
| props and state | what is on screen at the start and end (continuity) |
| sound | the cue on each event (feeds `audio/events.json`) |

| **focus** | what is sharp on this sentence (the subject the words are about) and the word that triggers a pull to the next subject; `wide` / `close` when the shot needs less or more blur; `off: <reason>` only on purpose (§3b) |

Under the table: `Cuts: none` (full quality) or one line per hard cut, `Cut at s5 w41 "Meanwhile": the story jumps 300 km to the harbour; no move can carry it`.

Writing the camera in words is cheap; changing a built shot is not. Plan the route by the **length of the sentences**, not the map: a flight across 220 m in 1.6 s is impossible at a readable speed. Show places one after another, or pull distant things in with the lens.

## 3b. Focus: depth of field on every shot (1.1.1)

In the films nothing is "equally sharp": every sentence has a subject in focus, the foreground and the far plane soften, and the focus **pulls** to the next subject on the word that moves the eye (hero → the object on its word → the old man in the doorway). Everything equally sharp reads as a game engine, not a film. So DOF is **planned per sentence in the camera plan** (the focus column) and **on by default in every film shot**, never added at the end.

- **The helper** (`core/cam.js`): `const FT = focusTrack([[0, heroHead], [L.T(i), lever, { pull: .5 }], [L.T(j), t => trainFront(t), { look: 'wide' }]]);` and in `update(ts, tc)` after the characters are drawn: `focus(ctx, FT, tc, camAt(tc));`. Targets are points, distances or functions of time (a moving head, the front of a train). The shipped `film.js` (the demo) uses it: sharp on the express at the portal, a pull to the hero when he turns on line 2.
- **Presets** (`FOCUS`): `full` (default; max 3 px blur, the sharp zone ±30 % of the focus distance), `wide` for establishing shots and big landscapes (max 1.2 px, so the place still reads), `close` for medium-close shots and details (max 4.5 px). Real films used about 1–4.5 px: more turns into a miniature look.
- **Pull timing:** start the pull on the word, over 0.4–0.8 s (smoothstep). A pull before the word reads as the camera guessing; after it, as late.
- **A soft foreground layer** sells depth most: a lamp, a crate edge, a branch, a doorframe close to the lens in the soft zone (`assets.md` §6 "three layers").
- **No DOF only on purpose,** with the reason in the plan and in `film.js` (`noDof: [{ t0, t1, why: 'map insert, everything must read' }]`). `render.mjs --camcheck` samples DOF every 0.2 s and fails on frames without it that are not listed.
- Asset sheets and module demos stay without DOF (`ctx.setFocus(…, { max: 0 })`): they are for judging the model.

## 4. Bad and good briefs

| bad | why it fails | good |
|---|---|---|
| "Cinematic shot of the harbour, dynamic camera." | no subject, word or size; "dynamic" becomes random orbits | "s3, w21–34, harbour day. Start: medium shot, the keeper at ~1/3 of the frame height on the jetty, lighthouse behind left. On 'every' pull back and up like a drone (~20 m back, 8 m up) until all twelve boats and the lighthouse are in frame; the keeper stays visible as a small figure for scale. Drift continues into s4; no cut." |
| "Zoom in on the letter." | no target size, no hold | "On 'letter' (w52) fly in over ~2 s, fast start, long soft finish, to the letter on the desk; text readable on a phone (letter 30–40 % of the frame height, above the caption band); hold 0.5 s with a slow push before the next move." |
| "Show the explosion." | from where, how big, what it proves | "s9, w88 'gone': side-on wide from 40 m, the depot left third, the hero's cart right third leaving the gate; flash and plume on 'gone'; the camera keeps its slow pull-out; nothing flies toward the lens." |
| "Close-up of his face for emotion." | hides where we are and who reacts | "Medium two-shot, both full figures inside 10–90 %; on 'never' the guard turns to the hero (smooth 0.3 s turn), sweat drop; the camera arcs 5° toward the guard." |
| "Fast camera to make it exciting." | speed without an event reads as chaos | "Speed only where something arrives: the fly-in lands on the key noun, then the camera slows into a drift." |

## 5. The hook (first take)

- **Frame 0:** the hero and the object of the first sentence in a **medium shot with the place visible**: not an establishing wide, not a macro. The first seconds show **the thing the sentence is about and its promise**, not only a face.
- **The first second pushes in fast** onto the object: apparent scale at 1 s ≥ **1.15×** frame 0 (measure the subject's height on the two stills). No pull-back in the first ~1.6 s.
- **One continuous take, no cut.** If a flight would pass through a character or a wall, add a waypoint.
- **One clear action**, readable from the hand to where it lands; nothing else flies around competing.
- **The picture proves every claim of the first sentence:** "the busiest crossing in town" needs a frame where the traffic is visible; "the tallest tower" needs a pull-back from height with a small known object for scale.
- An **event every 0.4–0.6 s** in the first 3 s (a glance, a flash, a step, a sound).
- **Only captions** on screen in the first 3 s. Big, readable expressions.
- If the picture needs more time than the first sentence gives, slow the first sentence of the voice (`org-story` → timeline) instead of compressing the move.

## 6. Framing

- Show **where we are and who does what**: with 2–3 characters, full figures; with one, a medium shot with the environment. A head is at most ~18 % of the frame height, except in the first second and for a detail that carries the point. Too-close framing is the most frequent note ("too close, everything a close-up"); when in doubt, step back.
- **The doer of each beat** (whoever plays the verb) is inside 10–90 % of the width, faces the camera or three-quarter, head at most ~18 % of the frame height (the rule above) and never cut, and out of the caption band. **Never film the key action from behind or at the frame edge.** `tools/framecheck.mjs` checks this for every word without a render (1.2).
- **Use the full height of the frame (1.2).** Our films stage the action in depth from the bottom to the top: a foreground in the bottom part (below the caption band: a hero prop, a rail, a spike, a tool on the ground), the action in the middle, the goal or the place at the top. A low camera (0.6–1.2 m) gets there; a camera at eye height over a flat ground leaves the bottom 35–40 % as bare ground.
- **Hero props are drawn bigger than life (1.2):** 1.3–1.5× the real size (cartoon scale), their silhouette against a clean, darker or lighter background, the swing plane across the view (never toward the lens). A real-size hammer head (12 cm) disappears at phone size: `props/hammer.js` is built for this.
- **Everything important between 10 and 90 % of the width** (phones crop the sides; the engine already renders 12.5 % wider, compose for what the film writes).
- **Nothing important in the caption band** (62–76 % of the height): faces, the hero prop, labels; signs in the scene sit above ~58 %.
- A character not acting in a wide is fully inside or fully outside, never half a head in a corner.
- A detail the twist needs fills 24–60 % of the frame height and stays readable ≥ ~1 s.
- Two full figures 1.3 m apart need the camera ~5 m away at fov ~50; interiors in 9:16 often need fov ~60.
- Machines from the front-side, never nose-on (a barrel pointing at the lens shrinks to a dot).
- Compose into the safe zone **while keying**, not at the end.
- **The payoff must be readable on a phone (1.2):** the key text or prop of the payoff (a headline, a sign, a label, the object of the twist) is readable at phone size, lettering at least ~3 % of the frame height; bring the camera closer or turn the prop toward the camera.
- **Payoff framing (1.1.1).** The hero of the last beat (the payoff, the final word) is **at least ¼ of the frame height** from hat to boots (the yellow bar of `tools/grid.mjs`), placed where the eye ends (upper two thirds, outside the caption band), with the object of the twist next to them. The last shot gets the same 3×3 test as the hook: no bare cell, one material in at most 2 cells. A wide that ends on a small figure on an empty stage with sky (40 % of the frame bare) loses the payoff: push in or step the camera down to the hero's level before the last word.

## 7. Motion rules

- **The camera never stops.** Every hold drifts (push or pull ~3–5 %/s with a slight arc); moves ease into the drift, not into zero. The last key of a section keeps moving.
- **Fly-ins** to the key noun take ~2 s: fast start, long soft finish (ease-out), not a symmetric smoothstep.
- **Brake before a target:** slow down over ≥ 13 frames, then a short hold (~9 frames) so the viewer sees the target before the hit.
- **Pull-backs** for size and quantity: drone-like from moderate height, with a known small object for scale (very high angles expose the simple background).
- **Never through geometry**, and not grazing it: keep ≥ 0.25 m from surfaces (a near-plane slice of a hill flashes the inside of the mesh). Check every key camera **with the full world**, not the placeholders: cameras end up inside houses, tree crowns, behind pillars once the world is built.
- **Hide changes of place or light** in a neutral frame: the sky during a tilt-up, a burst of steam, the dark inside of a doorway, a flight into a lamp flame. A short exposure dip in the same camera reads as "time passed".
- **Shorten long distances in staging** so a move between places never becomes a whip pan.
- **Motion blur needs holds**: a key the camera only passes becomes a smear; every moment to be read gets 0.3–0.5 s.
- **Shake** on impacts is scaled by distance (a few mm in a macro is already 5 % of the frame); 2 frames are enough (`A.shake(t, tHit)` added to the camera position and target in `camAt`).
- **Never static on screen (1.2).** A camera that moves 0.5 m/s while 15 m from the subject reads as a locked-off wide. In every 1.5 s window the frame must change visibly: the focus subject moves at least ~3 % of the frame on screen, or the camera's distance to it changes by ≥ 5 %. Use push-ins (~6 %), small arcs (~10°), rises with the action. `render.mjs --camcheck` reports the windows that barely change, the angular speed (°/s) and any moment the camera comes closer than 1 m to a character.
- **On an impact (1.2):** finish the camera move about 0.2 s before the hit (soft landing), then the 2-frame shake of ~1.2 cm; the focus sits on the contact point at the hit and pulls to the reacting face within 0.3–0.5 s.
- **A change of place without a cut (1.2).** When the story moves to another place, the camera carries the viewer there in one take: tilt up into the sky or down into the dark of a doorway, fly into a lamp flame or a puff of steam, and come out at the new place; or close in on a detail that exists in both places (a sign, a coin, a map) and pull back from its twin. `kit/transitions.js` has the three ready ones: a dip to dark, a flash on the point of an object, and a binocular ring (the view through a spyglass). Each lasts 0.4–0.8 s and sits between two words, never on the key noun. A hard cut stays an exception that `--camcheck` must list. **A camera jump under a transition is still a cut for `--camcheck`:** when the camera moves to the new place on the frames the white or dark covers, write that moment into the film's `cuts: [{ t, why: 'place change under the flash' }]` (the example is in the header of `kit/transitions.js`). Otherwise camcheck reports it as a hard cut not in the plan and fails.
- **Speed limits** (`render.mjs --camcheck` reports speed and standing spans): scene speed near the subject and zoom rate stay readable; no zoom pumping (in-out-in), no 9× zoom dives.

## 8. Keys, splines and layers

- Camera keys are tied to **word times** (`L.T(i) + .2` where `i` is the word's index in `timeline.json`) and to **what the camera travels with** (the track, the hero's vehicle): a choreography change is a few numbers.
- `spline(keys, { mono: true })`: **every channel (x, y, z, target x/y/z, fov) must keep one direction between keys**; only height and distance may have one peak. A channel that reverses makes the camera stop and come back, which reads as a jump. Write the value sequence per channel and check it before rendering. Replace "swing to a detail and back" with one move that shows the detail on the way.
- Tension ~0.9 on the key before a fast section, or the curve swings the wrong way first.
- **Back-off / widen layer** instead of re-keying when the user says "too close": move the camera back along its view axis by b metres or widen the lens by k from a table in time; never back into a wall or furniture (clamp by the set's inner box; widen instead when something stands behind the camera).
- **Camera as a function** for tele shots of moving subjects: compute the subject's exact position for the same t inside the shot, so a 3° lens never loses it.
- A camera pinned to a moving object jumps with every small move of that object; detach it **before** the object's last quick move and blend over ~15 frames.

## 9. Explaining with the camera

- **Diegetic explainers:** a map, a blueprint, a cross-section, a sand table, a gauge, a counter, a calendar, a thought bubble drawn above a head. No graphics laid over the picture.
- **Exploded view instead of x-ray:** the machine comes apart on a beat and the camera explains the parts; it reassembles (or fails to) as the payoff.
- **A static wide during an action is weak** even if things move in it: stack the action in depth so it fills the vertical frame, send departures along the view axis, and let the camera sink toward the moving parts so they grow and pass the lens.
- An action the sentence names gets its own side-on view: leaving, travelling, landing.
- Each number gets an object on its exact word.
- **Effects with meaning:** fireworks in three colours that form the traffic light, not random sparks; the camera stays still while the effect plays.
- **Worlds are one logical network:** before building, draw the floor plan (where each road or track goes, junctions, what climbs where); every visible end of a road or track is a portal, a station or a turn out of view. A top-down map and a visibility map (what the film's cameras actually see) show both the logic errors and the parts that need no detail.

## 10. The animatic (before any final asset)

1. The episode folder (`node tools/new-episode.mjs <slug>`) with stand-ins at real size for every module, **built from the shipped modules and `kit/mat.js` materials in the right light state**, so the animatic already shows the style.
2. `film.js` with the camera from `camera.md`, keys at word times (`core/cam.js`: a key is `[t, x, y, z, tx, ty, tz, fov, tension?]`):
```js
import * as L from './core/layout.js';
import { spline, place } from './core/cam.js';
const W = L.WORDS.findIndex(w => /light/i.test(w.w));          // index of a word in timeline.json
const HOOK = spline([
  [0,              2.1, 1.6, 6.5,  0.4, 1.1, 0,   46],          // frame 0: hero + object, medium, place visible
  [L.T(W) + .2,    0.9, 1.3, 3.2,  0.3, 1.2, 0,   42],          // fast push-in lands on the object on its word
  [L.T(W + 6),    -6,   9,   24,   0,   1,  -10,  50],          // drone pull-back proves the claim
], true);                                                         // mono: no overshoot between keys
// in update(ts, tc): place(ctx, HOOK(ts));  camAt: t => HOOK(t)
```
3. Render the hook animatic with the real voice at low quality, in the light state with the grade on (`node tools/render.mjs episodes/<slug>/index.html --q "s=.6&sm=2048" --out episodes/<slug>/out/animatic.mp4`): it renders in about real time, so 3–4 camera rounds cost less than one final still round.
4. Show the animatic and a still sheet with the 10/90 % guides, **together with the current look frame** and one line on what changes next. Agree the camera before building final assets (this is the first half of Gate B). Then the whole-film animatic before building the other parts.

> **Full quality:** camera plan for the whole film, animatic of the hook, then of the whole film, each approved.
> **Cheaper path:** animatic of the hook only.
> **You lose:** camera problems in later parts are found on final assets, where each fix costs a final render.

## 11. Endings and continuity

- **The final picture mirrors frame 0** (same place and direction) and shows who won; the picture continues ~1.35 s after the last word under the end card. A smooth loop into frame 0 is even better.
- **Continuity:** a prop at the end of one part is in the same place and state at the start of the next; each shot sets its own state.
- After a change of timing, side characters' entrances move too: check stills of the whole shot so nobody walks 2 m in front of the lens.
- After the payoff, only proof and the loop (≤ 3–5 s).

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
