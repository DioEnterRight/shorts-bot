# Expressions and acting

A character without acting is weak even when the drawing is right. Every character in frame acts on the words: the one who does plays the verb, the one who listens reacts. Pose or expression changes every 0.5–1 s. Nobody is ever frozen.

## 1. Faces (`cast/figure.js`)

A face is a set of parameters (unit = head radius): eyes `open`, `wide`, `lidTilt` (+ angry), `squint`, `pinch` ("> <"), `blink`, `lookX`, `lookY`, `cross`; brows `browA` (show), `browY`, `browTilt` (+ angry, − worried), `browAsym`; mouth `mw`, `smile` −1..1, `mopen`, `teeth`, `tongue`, `mouthX`, `puff`; extra `sweat`.

**The 18 named expressions** (`R6.EX`): `calm`, `deadpan`, `smile`, `grin`, `proud`, `smug`, `laugh`, `surprise`, `worry`, `scared`, `angry`, `yell`, `effort`, `strain`, `puff`, `tired`, `think`, `gulp`. A character's def may override any of them (`HERO.EX.calm` is a smirk); always look them up through `exOf(def, name, R6.EX)` so the personal version wins. Mix or override single numbers when a moment needs it (`{ ...exOf(def, 'angry', R6.EX), mopen: .5 }`).

- `R6.exprTrack([[t, name | {…}, duration = .2], …], seed)` → `t → { E, sq }`: brows change first, then the mouth; a big eye change switches inside a blink; the head pops (`sq`). Pass both: `draw({ ...S, E: track(t).E, sq: track(t).sq })`.
- `R6.blink(t, seed)`: natural blinks (when you build E yourself; exprTrack adds them).
- `R6.talkE(t, on, seed)`: a new mouth shape every 2 frames while a character speaks; merge it over the expression (`{ ...E, ...talkE(t, 1, 4) }`). The narrator is not a character: only characters who say a quoted line talk.

Rules from production:
- **A shout with happy eyes reads as laughter.** `yell` = angry brows + open, non-smiling eyes + a big mouth.
- **A scream is a sequence, not one pose:** `surprise` → `scared` (cooler light) → a breath (`strain`, head down) → `yell` with the hat jumping (`hatUp`) and a small shake.
- **The strong trait never covers the face** (a beard, a brim).
- **Big readable expressions in the hook.** At phone size, subtle faces disappear.
- **A face change may land on the word** (it is a drawing); body poses never snap.

## 2. Smooth motion (the house standard)

Viewers read "hold a pose, then jump" as stop-motion. Every pose change is eased:
- blend whole states with `R6.mixS(A, B, ss(seg(t, t0, t1)))` over 0.3–0.5 s, starting ~0.1 s before the word;
- gestures come in and leave through their weight: `A.over(S, A.point(target, { k: ss(seg(t, a, a + .35)) * (1 - ss(seg(t, b, b + .35))) }))`; gestures with a phase `u` (`salute`, `tipHat`, `armsUp`) ease themselves;
- hands move between targets on an arc (`{ mix: [A, B, u] }`), so the elbow never pops;
- idle life is always on: `stand()` breathes and shifts weight; seed each character differently; add a slow head turn or a look every 1–2 s.

Check a caption-free render (`nocap=1`) as a 6 fps strip: no frozen character, no pose jump except a deliberate one.

Traps:
- A fully stretched arm reads stiff: keep targets within ~.5 m of the shoulder or lean the body.
- A prop in the hand during a transition can swing through the head: blades and sticks point away from the head.

## 3. The acting library (`cast/acting.js`)

All functions are pure (same input, same pose). Units: metres, seconds; `u` = 0–1 phase, `s` = metres along a path.

| function | does |
|---|---|
| `run(G, path, s, o)` | run along `path(s)`: flight phase, high knees, bent arms, planted feet |
| `walk(G, path, s, o)` | walk cycle with planted feet (steps match the ground covered) |
| `climb(G, lad, y, o)` + `climbEnd(lad)` | climb a ladder (`lad = { rungs, normal, foot?, top? }`), hands and opposite feet alternate |
| `stepOff(G, lad, u, o)` | leave the ladder over the top onto a ledge |
| `hopOn(G, grab, step, u, o)` | run beside a moving vehicle, grab the handle, swing onto the step, ride |
| `load(G, crate, deck, u, o)` | squat, lift a crate with the legs, carry, throw it onto a deck; returns `S.crate` to place the prop |
| `leanOut(G, win, k, o)` / `slipHang(G, win, u, o)` / `yankBack(G, win, u, o)` | a character in a window: lean out on the sill, slip and hang by one hand, get pulled back |
| `salute(u, o)`, `tipHat(u, o)`, `wave(t, o)`, `point(target, o)`, `armsUp(u, o)`, `pocket(o)`, `hips(o)`, `yell(t, o)` | gestures (partial states); `o.side`, `o.k` weight |
| `hold(o)`, `give(u, o)`, `take(u, o)` | a prop in hand (1.1.1): held at the chest; handed over at the world point `o.to` (`handoff(a, b)` gives the point between two characters); a giver and a taker driven by the **same `u`** pass it at `o.pass` (.5) |
| `drink(u, o)` | vessel to the mouth, head back while it tips, swallows at `u` .45 and .62 (cue the gulp sound there; `S.sip`), down again; `o.two` = both hands on a jug or bowl; sets a drinking face |
| `toast(u, o)` (= `raise`) | raise the vessel high with a short pump, or to a clink point `o.to` shared by two characters |
| `laugh(t, o)` | head back, shaking, laughing face with an opening mouth; `o.belly` = hands on the belly |
| `nod(u, o)` | `o.n` nods over `u` (replaces the head pitch) |
| `wave(t, { low: true })` | a friendly wave beside the head (the default `wave` is above the head) |
| `inHand(p, null, obj, S)` | after `p.draw(S)`: puts a THREE object into the hand that `S.hand` names, tilted by `S.vessel`, hidden while `S.holds` is false |
| `over(S, gesture)` | layer a gesture over any base pose; the gesture hand starts from the base hand |
| `REST` | a relaxed hand target |

`cast/figure_demo.js` shows every one of them (`?m=cast/figure_demo`, frames 0–9); `cast/props_demo.js` shows the moves with props (`?m=cast/props_demo`, frames 0–3: hand over, drink/toast/laugh/nod/wave, a clink, drinking close).

**Props in hand (1.1.1).** Almost every story hands something over or drinks: use these moves, never hand-made poses. Build the prop with its origin at the grip (a jug's handle, the side of a cup), +X = forward, +Z toward the holding hand, the body on the −Z side (`props_demo.js` → `jug()` is the pattern). Each frame: `const S = A.over(R6.stand(G, pos, yaw, t), A.give(u, { to }))`, `p.draw(S)`, `A.inHand(p, null, jug, S)`; the taker runs `A.take(u, { to, side: 'L' })` with the same `u` and its own copy of the prop, so exactly one copy is visible at any frame. Raise or clink with the **upstage hand** (the one away from the camera), so the arm never crosses the face. Time the phases on words: the reach on the verb ("hands", "pays"), the pass on the object's word, the swallow on the next beat. New actions (sit at a desk and write, push a cart, pull a lever) are written **in the same way** in the episode's `cast/acting.js`: key poses with body weight (hips, crouch, lean, twist) as a pure function of `u`, hands on world targets, feet planted; the prop is placed from the solved hands (`hero.grip('R')`, `hero.palm('R')`) after `draw`.

**Walking through a set:** route walks through waypoints (a path function), never a straight line through furniture; check a sheet with a still every 0.3 s across the walk.

## 3b. Actions with a tool or a prop (1.2)

**The object drives the motion.** For any strike, push, pull, throw, catch or crank: animate the tool's path first (handle end, head, contact point), derive the hand grips from it (`kind: 'grip'` with `bar` = the handle and `p` = the hand's place on it; while held, a hand never drifts more than 1 cm from the tool), and only then the body. Ready for this (1.2, `cast/acting.js`): `A.strike` (a two-hand blow with a long tool, all five phases below), `A.stance` (a planted wide stance that breathes), `A.stepInto` (from the last walk pose into the stance, one foot at a time, no sliding), `A.react` (a bystander's reaction to a hit), `A.hop` (a prop near the impact jumps a few mm), `A.shake` (the 2-frame camera shake) and the big tool `props/hammer.js` (a sledgehammer at cartoon scale with a readable head). Demo: `?m=cast/strike_demo`.

**Five phases, every action:**
1. **Anticipation** (opposite direction, 0.25–0.5 s): the hips go first, back and down (`hipOff` back 0.06–0.10 m, `crouch` .90–.94), the spine arches back, chin up, eyes on the target. On a long handle the upper hand slides up toward the head. **Never a frozen hold:** at the top of a wind-up keep a slow creep (the tool keeps rising 5–10°), breathing and a blink.
2. **Action** (accelerates, 4–6 frames): hips forward, the torso folds (`lean` .35–.5), the upper hand slides down to the lower one; the last 3–4 frames are the fastest (ease-in, cubic).
3. **Impact:** the tool's head on the contact point (≤ 5 mm), **held 2 frames**, the body compressed (`crouch` ≈ .88, knees bent), head squash `sq` .93, effort face (teeth).
4. **Rebound:** the tool bounces 0.12–0.18 m off a hard surface (bigger on a comic miss); the target answers (sparks, a 1–2 cm jolt, dust: `kit/impact_sparks.js`, `kit/dust.js`); camera shake 2 frames, ~1.2 cm (`A.shake`).
5. **Settle (overlap):** hat, cap, hair and loose props land 1–3 frames after the body; the tool settles; an exhale.

**Weight:** while working the feet stand wide and never slide; steps are tied to distance (0.35–0.45 m per step). A walk that ends in a working stance goes through `A.stepInto`, never a blend of the two poses (a blend slides the feet ~2 cm per frame).

**Reactions:** on every hit everyone in frame reacts, 1–3 frames late and each differently (flinch = shoulders up + head ducks; eyes pinched; a jump; leaning in): `A.react(S, kind, t, tHit + k / 30)` with kind `'flinch' | 'duck' | 'jump' | 'lean'` for a hit, `'gasp'` for a surprise (hands to the chest, head back) and `'cheer'` for joy (arms up, a bounce, a laughing face). A crowd does the same with `crowd.react({ at, kind, near })` (`cast/crowd.js`, off unless you call it): `kind` can be a list, so the figures do not move as one, and figures farther than 12 m from `near` react at a quarter strength. **Laughing** is a gesture, not a reaction kind: `A.over(S, A.laugh(t, { belly: true }))` on one figure; for a laughing crowd draw the figures yourself with `crowd.state(f.i, t)` plus `A.laugh`, each with its own time offset (the recipe is in the header of `cast/crowd.js`). Props near the impact hop a few mm (`A.hop`).

**Life:** eyes follow the action (`lookAt` the tool, then the target, then a colleague), blinks, expressions change brows first, then the mouth.

**Check before the look frame:** `node tools/framecheck.mjs episodes/<slug>/index.html` samples at 60 fps: hand ↔ handle ≤ 1 cm while held; tool head ↔ contact ≤ 5 mm on impact frames; foot slide = 0 while the foot supports (the film lists them in `api.contacts(t)` and `api.subjects(t)`, `references/checks.md`). Write the numbers in the episode `STATUS.md`.

## 4. Acting on the words (plan it in the camera plan)

Each sentence gets: who does the verb (pose key on the verb's word), who reacts (face key + a look), and one small event every 0.4–0.6 s in the hook (a glance, a blink, a step). Example:

| words | hero | rival |
|---|---|---|
| s3 "…stamped the paper **'approved'**" | arm down onto the desk on "approved", body leans, `effort` → `smug` | looks at the stamp (`lookAt`), `worry` on "approved", `gulp` 0.4 s later |

## 5. Checklist before showing acting

- Every visible character acts or reacts on every sentence.
- No frozen character, no pose jump (6 fps strip of a `nocap=1` render).
- Feet planted (no sliding in the strip of a walk).
- Hands reach their props (no arm pointing past its target); with a tool, the `framecheck.mjs` numbers of §3b pass.
- Every hit has all five phases and a reaction from everyone in frame (§3b).
- Faces readable at phone size; the hook has big expressions.
- Characters take the scene's light; shadows match their shape.

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
