---
name: cons-coins-master
description: The one rulebook for every Cons & Coins Short (English and Hindi). Exact numbers measured on the English reference videos, strict DO / DO NOT rules for free models, and copy-paste JSON templates for script, direction and checks. Read this before any other kit file.
---

# Cons & Coins — Master Skill (v1, 2026-12-01)

This file is the single source of truth for how a Cons & Coins Short must look, sound and move. It is written for
the smallest model that will ever run the pipeline. Every rule is a number or a yes/no test. If another file in the
kit disagrees with this one, this file wins, except `11_MISTAKES.md`, which is read FIRST and is never overridden.

How to read it:
- **DO** = required. **DO NOT** = forbidden. A rule with a number is checked by code (section 11).
- `[M]` = measured with code on the reference videos. `[S]` = the owner's spec or a pipeline contract.
  `[E]` = an estimate (judged by eye, or carried over from earlier work). Never change an `[M]` or `[S]` number.
- English and Hindi share every visual, timing, caption-layout and sound rule. Only the language layer differs
  (section 9).

---

## 0. The target in one paragraph

A 45–65 s vertical story Short, 1080×1920, 30 fps. Flat 2D drawn characters (near-white ball heads, dot eyes, thick
brows, bean bodies, thin black stick limbs) stand inside a lit, ink-outlined, detailed 3D toon world. One camera keeps
travelling and lands every move on the word that names what it shows. Soft 3–6 frame dissolves, not hard cuts, change
the place or time. One- or two-word white captions sit at 70 % of the frame height. A single narrator tells a true,
strange story: the strange result first, the hidden reason ("You see,") late, a twist as the last line. Music sits
far under the voice. The master is −14 LUFS.

---

## 1. Reference card (the numbers every video is checked against)

Measured on the four English reference videos the owner supplied (Grave Bell, Storm Oil, Japan Gambling Window,
Job Nobody Wants), plus the kit's earlier deep study of three more in the same style (Ancient Jar, Perfect Railroads,
Storm Oil).

| what | value | source |
|---|---|---|
| frame | 1080×1920, 30 fps, H.264 | [M] all 4 |
| length | 45.0–64.6 s (aim 55–62 s) | [M] |
| speech rate | 3.26–3.81 words/s (aim 3.6) | [M] blueprints EN1–EN5 |
| integrated loudness | −14.0 to −14.2 LUFS | [M] all 4 |
| loudness range (LRA) | 1.8–2.4 LU (a very even level) | [M] |
| hard cuts | 1–4 per video (most have 1) | [M] blueprints EN1–EN5 |
| soft edits (3–6 frame dissolves, whips) | 8–20 per video | [M] |
| average shot between edits | 2.9–7.2 s (mean 4.2 s) | [M] |
| camera moving > 10 % of frame width/s | 77–92 % of frames | [M] |
| camera fast > 60 %/s | 27–54 % of frames | [M] |
| median camera speed | 23–68 % of frame width/s | [M] |
| move types | push-in 53 %, pull-back 22 %, tilt/crane 13 %, pan/truck/arc 12 % | [M] |
| move length | median 1.3 s (0.6–1.5 s) | [M] |
| hold between moves | median 0.4 s, and the hold still creeps | [M] |
| move easing | speed peaks at 40 % of the move; soft start, longer settle | [M] |
| brightness (YAVG, signalstats) | mean 90–130 per video; 10th–90th percentile 64–163 | [M] |
| saturation (SATAVG, signalstats) | mean 22–42 per video | [M] |
| caption centre | 0.703 of frame height from the TOP | [M] all 4 |
| words per caption | 1.03–1.24 (one word, two short words at most) | [M] |
| caption glyph box height | 0.029–0.032 of frame height (55–62 px at 1920) | [M] |
| caption widest | 0.62 of frame width (one long word) | [M] |
| caption change | every 0.2–0.3 s (median) | [M] |
| caption case | sentence case, keeps the script's punctuation ("Japan.", "inside,") | [M] |
| "You see," reveal position | 62–94 % of the runtime | [M] blueprints |
| hook length | first sentence, ends by 3–5 s | [M] |

---

## 2. The pipeline (do the steps in this order; never skip a check)

| # | step | who | output | check (must PASS before the next step) |
|---|---|---|---|---|
| 1 | Topic + facts | model | `ideas.json` | `validate.py ideas` |
| 2 | Script | model | `script.json` (story only) | `validate.py script --stage story` |
| 3 | Direction | model, beat chunks of 6 | `script.json` + camera, edits, acting, props, sfx, light | `validate.py script` |
| 4 | Voice | code | `voice.wav`, `words.json` | `validate.py words` |
| 5 | Timeline | code | `timeline.json` (frames, captions, outro) | `validate.py timeline` |
| 6 | Picture | engine | 3D render + caption layer | kit gates (`npm run gates`), solver |
| 7 | Sound | code | `mix.wav` | `validate_audio.py` (20–25 dB duck, −14 LUFS) |
| 8 | Final QA | code + vision judge | `judge.json` | `validate_render.py` PASS, judge ≥ 80, 0 mistake hits |
| 9 | Publish | model | `publish.json` | `validate.py publish` |

Every model reply goes through `autofix.py` first, then the validator. Only the errors that remain go back to the
model (`packet.py repair`, at most 3 rounds), then to the next stronger model. Models never write timestamps, frame
numbers or file paths: code makes those.

---

## 3. Step 1 — Topic and facts

DO:
1. Pick a TRUE story where a strange, visible result has a hidden mechanism (a law loophole, a trick, a scam, a science
   quirk, a historical workaround). Money, cons, business and psychology fit the channel.
2. One central character or object, one mechanism, at least one exact number, at least one physical object you can
   build and show (a bell, a jar, a can of oil, a window, a desk).
3. Back the central claim with 2 independent strong sources (museum, university, archive, encyclopedia, established
   publication). Store each as `{url, publisher, quote}`; the quote is ≤ 200 characters.
4. Hedge anything disputed: "about", "almost all", "legend says". If a detail is unknown, leave it out.

DO NOT:
- Invent a fact, a name, a number, a source or a quote.
- Retell a story the references already told (Grave Bell, Storm Oil, Gambling Window, Job Nobody Wants, Ancient Jar,
  Railroads, Roller Coaster Clack) or reuse their titles or phrases.
- Pick a topic whose only visual is people talking.

Good: "England taxed every window above ten, so owners bricked their own windows up." (one rule, one trick, one
object you can show: a bricked window). Bad: "The history of money." (no single mechanism, nothing to build).

---

## 4. Step 2 — The script

### 4.1 Length
- Words = target seconds × 3.6 (English) [M]. 55 s → 198 words. Allowed 3.3–3.8 words/s.
- Hindi: words = target seconds × 2.9 (Hindi TTS speaks slower) [M Hindi refs]. Length: see 9.2 (the Hindi validator
  still wants its reference's length ±15 %).
- Never change the voice speed to make a script fit. Add or cut a sentence instead.

### 4.2 Structure (always this order)
One script line = one beat = one `scenes[]` entry. The `slot` names are the validator's exact enum
(English: hook context stakes taunt contrast escalation quote cliff explain reveal twist karma callback).

| part | slots to use | share of runtime | what it does | example |
|---|---|---|---|---|
| Hook | `hook` | first sentence, ends by 3–5 s | the strange result as a flat fact, no setup | "In England, people once bricked up their own windows. On purpose." |
| Setting | `context`, `stakes` | next 1–2 sentences | who, where, when, one concrete detail; the hero named as "Name the Role" | "In seventeen fifty, Thomas the Innkeeper counted his windows. Twenty-three." |
| Escalation | `escalation`, `taunt`, `quote`, `contrast`, `cliff` | 3 beats, each bigger | doubt, mockery, a run of "then… then…", one exact number, 1–3 quoted lines | "One window went dark. Then five. Then half the street." |
| Pivot | `explain` (starts with "You see,") | starts at 62–94 % | the hidden rule, with one everyday comparison | "You see, the tax was not on the house. It was on every window." |
| Execution | `explain`, `reveal` | 1–2 sentences | the trick plays out | "So Thomas filled six with bricks, and paid for seventeen." |
| Payoff | `twist`, `karma` or `callback` | last sentence, 5–12 words | twist, irony or callback; the video ends 0.1–0.5 s after it | "The law wanted his money. It got his sunlight." |

### 4.3 Sentence rules
DO:
- 8–16 words per sentence, with very short punches ("Not really.") between long ones.
- Present tense for the action; "you" where it fits.
- At least one list of three, one everyday comparison for the hard part, one exact number.
- Introduce the hero once as "Name the Role" ("James Sargent the Lockmaker"). After that "he/she" is fine only when
  there is one person on screen.
- 1–3 short quoted lines from a doubter or rival ("You're ruining my store!"). They get a speech bubble and lip-sync.
- English: write numbers as words in the voice line ("fifty coins"); captions show digits later.

DO NOT:
- Open with a year, "Once upon a time", "Have you ever wondered", "In this video", or any greeting.
- Use: delve, tapestry, testament, realm, unleash, game-changer, moreover, furthermore, in today's world, let's dive
  in, buckle up, "and that's why", "like and subscribe".
- Describe what the viewer already sees ("Here we see a man").
- End with a summary or a call to action. The comment question lives only in the outro (section 8.6).

### 4.4 `script.json` story template (step 2 output)
```json
{
  "reference": "EN2", "lang": "en", "topic": "the English window tax",
  "canonical_en": "From 1696 England taxed houses by their number of windows, so owners bricked windows up to pay less.",
  "hook_type": "strange_action",
  "title": "Why English Houses Have Bricked Windows", "description": "A tax made people wall up their own light.",
  "hashtags": ["#animation", "#history", "#tax"], "mood": "mystery",
  "facts": [{"claim": "England's window tax (1696-1851) charged householders by the number of windows.", "central": true,
             "sources": [{"url": "https://...", "publisher": "...", "quote": "..."}, {"url": "https://...", "publisher": "...", "quote": "..."}]}],
  "hero": {"name": "Thomas", "role_id": "owner"},
  "cast": [{"role": "owner", "role_id": "owner", "name": "Thomas", "title": "the Innkeeper"},
           {"role": "taxman", "role_id": "official"}],
  "scenes": [
    {"slot": "hook", "line": "In England, people once bricked up their own windows.", "visual": "Thomas lays bricks into a window of his inn, mortar bucket at his feet", "set": "street", "light": "golden", "people": ["owner"], "emphasis": "bricked"},
    {"slot": "contrast", "line": "On purpose.", "visual": "a whole row of houses with bricked windows", "set": "street", "light": "golden", "people": [], "emphasis": "purpose", "diegetic_text": ["THE RED LION INN"]}
  ],
  "comment_hook": "Which window would you brick up first?"
}
```
(Shortened: a real script has 9–30 scenes. Source quotes are real quotes of 10–200 characters.)

Rules for the fields:
- `scenes`: 9–30 entries, one per spoken line, in order. No outro line in the scenes.
- `slot`: the enum in 4.2. `set`: a place id from section 6.3 for this language. `light`: a light id from 6.4.
- `visual` (10–320 characters): who, where, doing what, with which object. Code builds props from it, so name the
  objects. A beat about an OBJECT lists `"people": []` so the camera shows the object.
- `emphasis`: ONE word of the line (a string, not a list): the noun or verb the camera lands on.
- `people`: cast roles only. A group ("three robbers") is written as a group in `visual`.
- `diegetic_text` (optional): signs and labels inside the world, ≤ 30 characters each.
- `comment_hook`: ≤ 14 words, ends with "?", about THIS story's twist or strangest detail, a choice or an opinion.
  Never a stock line ("What do you think?") and never "comment below". It is shown and spoken only in the outro.

---

## 5. Step 3 — Direction (camera, edits, acting, props, sound cues)

Direction is done in chunks of 6 beats. Add only these fields to each beat: `camera`, `edit_in`, `acting`, `props`,
`sfx`, `diegetic_text`. Change nothing else. Reply with JSON only: `{"scenes": [...]}`.

### 5.0 Where — the place the narrator names is the place we see
- A line that names a place (bank, vault, office, court, factory, store, temple, dukaan, farm...) is shown AT that place,
  INSIDE unless the line says outside / in front / bahar: "in a bank" = `bank_lobby` (banker -> `bank_office`, vault ->
  `bank_vault`; Hindi `bank_branch`), never the town sidewalk `bank`, never `street`. Living / drawing room -> `home_hall`
  / `living_room` (bare home / ghar is not a place), kitchen / rasoi, school, hospital / clinic, station, chai tapri, ghat, chhat, sarkari daftar, halwai,
  kirana all have their own room or set. Words -> spots: `library/environments/where.json`.
- A line that names no place stays where the story already is. `street` (town centre) only for street / crowd / town lines.
- Only place NOUNS count, never objects or people (flowers, cashier, home did not move a shot).
- Code enforces all three (plan.py normalize: FIX lines). Travels between two subjects widen the lens so somebody is
  always in frame (gate EMPTY). Every room has three walls, a ceiling, wainscot and a lamp: no sky over a wall.

### 5.1 Camera — the rules
1. **The camera always moves.** Every beat has 1–3 keys (English max 4). A beat longer than 3.5 s has at least 2 keys.
   Keys are at least 0.8 s apart.
2. **Land on the word.** A key's `at` is `"start"` or `"word:<w>"`: the word where the move ENDS, the noun or verb that
   names what we see ("word:bell", "word:stamps"). Never land on "the", "a", "and", "of".
3. **Move mix per video** [M]: push 53 %, pull 22 %, tilt/crane 13 %, pan/arc/track 12 %. Default = push.
   Pull = a reveal (the scale, the consequence, the twist). Tilt = follow something falling or rising.
   Allowed `move` (English): push pull arc pan tilt crane track creep whip. A key with `whip` becomes a whip edit.
4. **Move length** 0.6–1.5 s; the code eases it (speed peak at 40 %, soft start, longer settle). Between moves the
   camera creeps 0.22 % of the distance per frame and never stops.
5. **Shot sizes** (`shot`): EWS WS FS MS MCU CU ECU insert aerial pov. Order for a video: hook MS or MCU → WS reveal →
   two-shot FS/MS → MCU reaction → CU or `insert` on the key prop → … → payoff push-in.
   Mix per video [E]: about one third of the runtime has no person as the main subject (a prop `insert`, an `aerial` or
   an empty place); about one fifth CU/ECU/insert; about one third WS/EWS/aerial; the rest MS/MCU.
6. **Groups**: 3+ people = FS, never WS (WS makes them tiny). The 9:16 frame is narrow: at 6 m with a 38° lens it is
   only about 2.3 m wide, so people stand in depth, not side by side.
7. **Quoted lines are group shots.** The speaker of a quoted line is framed WS or FS with headroom above the head for
   the bubble. Never MCU/CU on a quoted line.
8. **No same-direction moves twice in a row**, and no move on a shot shorter than 1 s.

Key template (English):
```json
{"at": "word:stamps", "shot": "MCU", "move": "push", "on": "cop"}
```
`on` is ONE cast role that is in this beat's `people`. To show an OBJECT: give the beat `"people": []` and the object
in `props`/`visual` (the camera frames the prop), or use shot `insert` (the camera frames the first person WITH the
first prop). Never put a prop name in `on`.

### 5.2 Edits
- `edit_in` (one per beat): `"none"` (the camera travels; the default inside one place), `"dissolve"` (place or time
  changes; 4 frames, 3–6 allowed), `"whip"` (only to hide a staging change; at most 4 per video), `"cut"` (at most the
  reference's count: EN1 4, EN2 1, EN3 2, EN4 1, EN5 1; a mood switch or a punchline).
- A time jump ("next morning", "years later") = dissolve + a light change. A white flash only for a big jump, ≤ 0.9 white.
- Aim for a soft edit every 4 s on average (2.9–7.2 s allowed) [M].

### 5.3 Light per beat
- Every beat names a light from 6.4. Neighbouring places differ clearly in colour (hue ≥ 40° apart) [E].
- The light follows the story's clock: day → golden → sunset → night. A memory or explanation may switch to night-blue;
  the twist may switch the light.
- About 13 colour changes per 60 s (one every ~5 s) and about 7 places per 60 s [E].

### 5.4 Acting
DO:
- One held pose per person per beat. At most ONE entry per person, on the word that names the action or feeling
  ("word:laughs", "word:refuses"). No such word → no acting entry; code holds the natural pose.
- Reactions land 0–3 frames BEFORE their word (code does this; you give the word).
- Only the person whose quoted words are spoken moves the mouth. Listeners stay still, glance and nod.
- Peak expressions (rage, shock, grin, laugh, scream) only on the emotional peak word.

DO NOT:
- Re-pose every person every beat.
- Put a neutral face on an emotional line.
- Make a listener talk, or a narrator line move a character's mouth.

Template: `"acting": [{"who": "owner", "at": "word:laughs", "pose": "laugh", "expression": "laugh"}]`

English `pose`: angry arms_crossed beckon bounce bow carry cheer clap count cross dance dig eureka facepalm flex grab
hands_up headhands hold_up idle jump kneel knock laugh lean lookSide namaste nod peek phone point pour present proud
pull push run salute scared scratch shake shrug sit slump sneak stop talk think thumbs tired tiredWalk walk wave wheel
wink write.
English `expression`: angry bored calm closed confused cry determined disgust dizzy embarrassed fake furious grin happy
laugh love nervous neutral proud rage sad scared scream shock sly smile smirk smug surprised thinking tired wink worried.
(Hindi lists: section 9.)

### 5.5 Props
- 0–3 props per beat (aim 0–2), only the objects the line names. Money → `cash`; a deal → `desk`; a heist → `safe`.
  No filler crates or barrels unless the line is about them. CODE drops every prop no line of its scene names
  (things.json `words`, model name parts): the place already dresses the room; props are the story's objects.
- A prop sits where such a thing really is: small things (cash, phone, padlock, packet) on a small table (code adds
  it), big things in back slots, never in front of a face, never floating. One copy, not a pile of the same thing.
- **Hand-overs are shown hand to hand.** "He gave her the money" = beat `give` {from, to, item, at the verb}: the
  item is in the giver's hand, crosses on the word, stays in the receiver's hand. Never the item lying in the world,
  never a cut that skips the hand-over. A line that hands something over without `give` fails the plan.
- Template: `"props": [{"thing": "bell", "color": "brass", "label": "LOT 7"}]`. `color` is a colour word (≤ 16
  characters). `label` ≤ 18 characters, only `A-Z a-z 0-9 space & + - . , ! % /`.
- Allowed `thing`: every kind in `library/environments/things.json` (its `words` = what a line must say for it to
  appear; `hand` = can be held and handed over).
- A story prop may recur in every scene that talks about it. Any other model appears in at most 2 scenes.
- Text belongs in the world: `"diegetic_text": ["WINDOW TAX"]` (≤ 30 characters each).

### 5.6 Sound cues
- `sfx`: up to 4 per beat, `[["word:stamps", "thud"]]`.
- English names: whoosh pop thud tick clack clang snap boom ding sting splash creak crowd bell rain wind.
- One cue every 1.5–3 s at most: on every impact (thud/boom/clang), every reveal (ding), the twist (sting), sound words
  in the line (bell, rain, splash). Code adds a quiet whoosh on every whip by itself. Never a cue on every word.

### 5.7 Directed beat — full example (English)
```json
{"slot": "explain", "line": "You see, the tax was not on the house. It was on every window.",
 "visual": "the taxman counts Thomas's windows with a pointing stick and writes in a ledger",
 "set": "street", "light": "day", "people": ["taxman", "owner"], "emphasis": "window",
 "camera": [{"at": "start", "shot": "FS", "move": "pull", "on": "taxman"},
            {"at": "word:house", "shot": "WS", "move": "tilt", "on": "owner"},
            {"at": "word:window", "shot": "MCU", "move": "push", "on": "taxman"}],
 "edit_in": "dissolve",
 "acting": [{"who": "taxman", "at": "word:window", "pose": "point", "expression": "smug"}],
 "props": [{"thing": "board", "color": "brown", "label": "TAX 23"}],
 "sfx": [["word:window", "ding"]],
 "diegetic_text": ["WINDOW TAX"]}
```
Check before sending: every `word:` exists in the line; 3 keys ≤ 4; one acting entry for `taxman`; 1 prop ≤ 3;
1 sfx ≤ 4; every id is from the lists above; `on` names a role that is in `people`.
(This example only shows the format. Never copy its story; check its facts before using the topic.)

## 6. The look (engine values; the director never changes these)

### 6.1 Characters — one design for every video
| part | value |
|---|---|
| drawing | every character is DRAWN like the owner's animated-shorts-kit "Full" tier (`chars/card/`: ported `chars_full` parts + face light): painted 2D parts on camera-facing cards, posed joint-to-joint by our rig3d skeleton (52 actions, lip-sync, gaze unchanged); side / back views for walkers; 3/4 face turn toward the gaze |
| ink | the kit's brush line weight on every drawn part (heavy lower-right, thin upper-left, hand wobble, tapered brows / mouths / folds); world ink never draws over a character (ink pass reads world-only depth) |
| head | warm skin ball `#f6dcbc`, height:width 0.95–1.10 (egg, slightly narrower at the chin), no nose, no neck |
| proportions | head ≈ 23 % of total height; body ≈ 2.0 head diameters tall and ≈ 1.15 wide; legs ≈ 1.45 head diameters [M, measured on a standing adult in Grave Bell] |
| face | painted decal, features in the middle 60 % of the ball; eyes about ±0.43 R from the centre [E] |
| eyes | small black dots or ovals; half-lid bars for calm/smug; wide white rings only for shock |
| brows | short thick wedges (blunt inner end, pointed tip); their angle carries the mood |
| mouth | small (10–15 % of head width), often off-level; big toothy grin/laugh only at peaks |
| moustache | about one third of the face width |
| body | bean/capsule; clothes painted on; costume = identity (hat, vest, apron, tie, cap with badge) |
| limbs | thin black sticks (limb radius 0.021 m); hands small balls (0.033 m, ≈ 1.6× limb) |
| paint | the kit's painted fills; clothes take the scene light colour (`CHAR_TINT`), faces the kit's face light |
| hats | sit ABOVE the brows; eyes always visible |
| skin | Hindi videos may use warm brown faces for Indian characters; the head stays a light, flat, inked ball |

Rig values (`rig3d.tsx SK3`, set to the reference proportions on 2026-12-01): head radius 0.235 m, body 0.84 m tall
(BODY_B −0.08 → BODY_T 0.76) and 0.43 m wide, legs 0.29 + 0.29 + 0.04 m, arms 0.29 + 0.27 m, drawn parts are laid joint to joint on these bones. Total ≈ 1.8 m; head ≈ 26 % of the height.

Character light colour per time of day = `look.ts CHAR_TINT` (day #ffffff, golden #ffe6c4, night #aeb8e8, candle #ffcc96 ...).
Lights: day / indoor = the kit's Colour-v2 day rig, golden = its golden rig, workshop = its interior scaling;
the kit's premium world layer (`look/premium.ts`: painted macro variation, wall-base contact, sun patches) and AO pass run on every set.

### 6.2 Motion (code timings, all pure functions of the frame)
| motion | value |
|---|---|
| gesture in | eases over 0.25 s with a 5 % overshoot, then settles |
| action cross-fade | 10 frames (1/3 s) |
| head follow-through | head lags the body by 0.1 s (40 % blend) |
| idle | breathing bob 0.006 m (3.4 s period) + slow weight shift (7.3 s period); never frozen ≥ 4 frames |
| blink | 4 frames, every 0.5–2.3 s, seeded per person |
| walk | stride grows with speed; feet planted (phase = distance); 1.1–1.5 m/s; step ≈ 13 frames |
| expression change | settles in 4 frames |
| mouth | visemes from the quoted words only; closed in pauses |
| anticipation → action → settle | 3–6 frames wind-up, action, 6–10 frames settle |
| impacts | sudden contact, 2-frame squash (y 0.85, x 1.12), camera kick 7 frames, dust puff, SFX on the exact frame |
| falls | gravity arcs (1 m drop ≈ 13 frames), never constant speed |

### 6.3 World
DO:
- Build from the kit's places only (`set` ids):
  English: street bank grocery_front grocery_inside workshop diner cafe jeweler newspaper office pier ship_deck sea
  galley graveyard bedroom neon_street prize_hall alley courtroom factory house_porch.
  Hindi: bazaar_street dhaba_row workshop_yard nursery colony_street construction_site village_house field mandi_shed
  temple_stall cold_storage desk_insert, and the full Indian world (2026-12-01): rooms kirana_inside home_hall
  home_kitchen sarkari_office classroom clinic bank_branch sweet_shop; outdoors railway_platform chai_tapri city_road
  ghat rooftop park. English adds living_room kitchen diner_inside hospital_room classroom train_station park rooftop.
  Each language's director brief lists ONLY its own world (studio.world_spots). Indian rooms carry the Indian vibe:
  ceiling fan, wall calendar, steel utensils, plastic chairs, tube-light walls in plaster / tile colours.
  (Code maps a bank story to bank_branch (Hindi) or bank_lobby / bank_vault / bank_office (English) by itself.)
- Dense, readable detail: 12–20 story objects per view (signs with words, calendars, lamps, notes), on clean flat
  surfaces. One theme prop repeats across the video.
- Every surface has an ink outline; 3–4 strong colours per set; one dominant colour + one accent per scene.
- Depth in every frame: a foreground object, the subject, a background (an open door, a window, a street).
- Every light has a visible source (sun, lamp, window, fire, neon).

DO NOT:
- Show an empty wall, an empty floor, or a sky band wider than 20 % of the frame.
- Put the camera inside a wall, a prop or under the floor; let a post, rail or lamp cord cross a face.
- Make anything float, sink or pass through a wall; two surfaces closer than 1 cm (they flicker).

Post = the kit's "Full" look (`look/kitGrade.ts`): bloom only on real highlights (0.33 / 0.92), neutral tone map,
hue-aware colour, the kit's fitted tone curve + split tint + vignette per day / golden / workshop (night blends to the
kit's night grade), 3.5 % grain; faces take the kit's per-frame face light (`chars/card/faceLight.ts`).

Sets are PAINTED, never flat colour (`kits/places/paint.ts`): plank floors with grain, seams and nails; tiles with grout;
mottled concrete; walls by `paper` = plaster | wallpaper | panel | brick | steel | tile, with grime at the foot; board
ceilings; window light lies on the floor as soft pane shapes plus a faint shaft (warm by day, moon-blue at night).
Every room is closed: 3 walls + ceiling + cornice + wainscot + pendant lamp.

### 6.4 Lights (`look.ts LOOK_LIGHTS`)
Night, neon, festive, candle and dusk add ONE warm practical (`#ffb366` point light beside the action). Grade after
the lights: lift blacks (+0.05 toward `#3a3450`), soft highlight shoulder from 0.74, bloom threshold 0.78 / radius 0.72,
vignette 0.42. Targets [M, measured on the references]: frame mean 90–130, p5 luma 25–50, p95 ≤ 228.

Allowed `light` ids — English: day golden sunset night storm neon_night interior candle.
Hindi: day golden dusk night festive_night sunset interior.

| id | sun colour | sun intensity | sky fill | ground fill | fog colour, near–far (m) |
|---|---|---|---|---|---|
| day | warm white | 2.7 | — | — | #e8eff4, 40–140 |
| golden | #ffc27a | 3.6 | #a8b8e8 | #d8a070 | #f8d8a0, 35–130 |
| sunset | #ff9a5a | 3.0 | #8a7ab8 | #c87a5a | #f6b878, 30–120 |
| dusk | #ffb08a | 1.6 | #7a7ab8 | #8a6a7a | #8a6a9a, 25–100 |
| night | #9ab8ff | 1.4 | #4a6ac0 | #34345a | #1e2c60, 24–100 |
| festive_night | #ffd0a0 | 0.9 | #5a4aa8 | #4a2a3a | #2a1a5a, 20–90 |
| neon_night | #c0a0ff | 0.8 | #6a3aa8 | #3a2a4a | #1a1040, 18–80 |
| storm | #c8d0e0 | 1.4 | #7a8290 | #4a4a52 | #5a6270, 12–60 |
| interior | #ffe8c8 | 1.4 | #d8d0c0 | #a8906a | none |
| candle | #ffb060 | 0.8 | #4a3a5a | #3a2a20 | none |

Post chain (fixed): ink pass (depth silhouettes + normal creases, never on flat floors) → depth of field (background
blur on close and medium shots, subject sharp, wides sharp) → bloom only on real lights → grade. Soft shadows (PCSS) +
contact shadows under every person and prop. The final picture must stay inside YAVG 90–130 and SATAVG 22–42 [M].

---

## 7. Step 4 — Voice

### 7.1 Cleaning order (the voice tools must do exactly this; same for both languages)
1. Normalise to 48 kHz mono, −16 LUFS.
2. Get word timestamps, find pauses.
3. Pauses longer than 0.26 s become 0.28 s. Up to 4 dramatic pauses keep their length (max 1.2 s): after the hook,
   before "You see,", before the twist, before the last line.
4. The first word starts within 0.15 s; the voice ends 0.12 s after the last word.
5. A voice slower than 3.2 words/s (English) may be sped up at most 1.15×, pitch kept. Never slow a voice down.
6. Take the final word timestamps from the CLEANED audio. Picture, captions and sound use only these.

### 7.2 Engines
- English: edge-tts `en-US-AndrewNeural` or Kokoro, one steady warm narrator.
- Hindi: a native Indian voice (AI4Bharat Indic-TTS, or edge-tts `hi-IN-MadhurNeural`). Never Kokoro for Hindi.
- Character quoted lines may use a second voice; the narrator voice never changes inside a video.

---

## 8. Screen — captions, pop-ups, bubbles, tag, outro

### 8.1 Safe zone [S]
Everything drawn on top of the picture stays inside x 0.10–0.90 W and y 0.15–0.85 H. Nothing covers a face, ever.

### 8.2 Captions (identical for English and Hindi)
| property | value |
|---|---|
| words | 1 word; 2 only when both are short and spoken within 0.25 s ("a bell", "tied to") [M] |
| timing | each caption is on screen exactly while its words are spoken (about 0.2 s per word) |
| position | centre at 0.703 H from the top (y = 1350 px at 1920); centred in x [M] |
| font | heavy rounded sans (Poppins ExtraBold, or Nunito Black); white `#ffffff` fill |
| size | glyph box ≈ 0.030 H (≈ 58 px at 1920) [M]; font size ≈ 88 px at 1920 [E] |
| outline | solid black, 8 px at 1080 wide (6–10 allowed), outside the letters; no box, no shadow, no highlight colour |
| case | sentence case with the script's punctuation [M] |
| entrance | pop-in over 4 frames: scale 0.80 → 1.08 → 1.03 → 1.00 |
| width | ≤ 0.86 W; a longer word gets rephrased |
| numbers | digits on screen ("50 coins"), words in the voice |
| face rule | if a face sits in the caption band when a caption starts, that caption moves up to 0.44 H from the bottom (decided per caption, never mid-word) |

### 8.3 Pop-ups (cards, labels, stickers)
- Placed by `face_avoid.py`: the FULL-size card, including its bounce, is checked against every face box and moved
  off faces. Pop-ups stay inside x 0.10–0.90 W and y 0.15–0.66 H (above the caption band). Two pop-ups never overlap.
- Prefer diegetic text (inside the world). Floating overlays only when the reference profile uses them (EN1).

### 8.4 Speech bubbles
- Only on quoted lines. The bubble follows its speaker every frame (walks, camera moves, cuts); the tail points at the
  speaker's head; no tail when there is no room. It never covers any face.

### 8.5 Corner tag
- `@consandcoins` small, inside the safe zone (x ≤ 0.90 W, y ≥ 0.15 H); hidden during the outro.

### 8.6 Outro (shorts-bot only) [S]
- 3–4 s after the last word, over an EMPTY shot (no faces), in this order: the story's own `comment_hook` question,
  like & follow @consandcoins and @outrichguy, then the outrichguy.com card with exactly: "Want automated storytelling
  videos or custom marketing pipelines like this for your brand? Visit outrichguy.com."
- The spoken outro fits inside the card time.

---

## 9. Bilingual parity (English ⇄ Hindi)

| layer | English | Hindi |
|---|---|---|
| characters, world, light look, ink, DOF, acting rules, props rules | sections 5.4–6 | identical |
| caption layout, font, size, position, outline, pop-in | section 8.2 | identical |
| caption text | the spoken words | Roman Hinglish, word by word, aligned to the Devanagari voice line (`translit.py`); never Devanagari on screen. Same `en_ref` style, 1–2 words, min 0.2 s on screen (`profiles.json`) |
| voice line | English; numbers as words | Devanagari only; English loanwords written as said (मशीन, प्रॉफिट); numbers as Hindi words (तीस); no Latin letters, no ₹, no digits in the voice text (`tts_text.py`) |
| speech rate | 3.3–3.8 words/s | 2.8–3.0 words/s [M Hindi refs] |
| reveal line | "You see," | "दरअसल," / "असल में," (caption "Darasal," / "Asal mein,") |
| hero intro | "Name the Role" | "<नाम> नाम का <काम>" (caption "Meena naam ki ladki") |
| lip-sync | word timings of the voice, quoted speaker only | identical (timings from the Devanagari audio) |
| title, description, hashtags | English | Roman Hinglish |
| cast & places | Western period cast; English `set` ids | Indian cast; Hindi `set` ids |

### 9.1 Hindi contract (what the Hindi validator accepts today)
- `slot`: hook context stakes hero offer taunt silence struggle turn process market scale price revenue cost net
  mistake crisis insight action karma callback moral.
- Camera per beat is ONE `shot` (EWS WS FS MS MCU CU ECU insert aerial) + ONE `move` (static push pull drift truck pan
  tilt crane arc whip), not a list of keys.
- `pose`: angry arms_crossed arms_up beckon bounce bow carry cheer clap count cross dance dig eureka facepalm flex
  hand_hip head_scratch headhands hold_up idle jump kneel knock laugh lookSide namaste nod peek phone point pour present
  proud pull push run salute scared scratch shake shrug sit slump sneak stop talk think thumbs tired tiredWalk walk wave
  wheel wink write.
- `expression`: angry bored calm_closed closed confused cry determined disgust dizzy embarrassed fake grin happy laugh
  love nervous neutral proud rage sad scared shock shout sly smile smirk smug surprised thinking tired wink worried.
- `sfx`: whoosh pop thud tick shutter scribble boom ding paper step sting cash crowd_laugh.
- Every spoken rupee amount is a ledger number (revenue = quantity × unit price; net = revenue − cost − loan).

### 9.2 Parity gap (read this; it is not fixed by this file)
Captions are already identical (both languages use the `en_ref` look, 1–2 words). The Hindi validator still enforces
the Hindi reference format for the rest: 85–128 s long, hard cuts, one shot per beat. The English
reference format is 45–65 s, soft dissolves, 1–3 camera keys per beat. Until the Hindi schemas and `timeline.py` are
migrated, a Hindi video follows the Hindi validator for length, edit type and camera fields, and THIS file for
everything else (look, captions, acting, sound, checks). Do not send English-format camera keys to the Hindi
validator: they fail.

## 10. Step 7 — Sound

| property | value |
|---|---|
| master | −14 LUFS integrated (±0.5), true peak ≤ −1 dBTP, LRA ≈ 2 LU [M] |
| voice | always on top; untouched except the cleaning in 7.1 |
| music | original bed (compose_bed.py, soundfont instruments), mood from the script; ducked 22 dB under speech, 12 dB in gaps; measured 19–26.5 dB under speech or the build fails [S] |
| music arc | hook: a clear colour; escalation: energy rises; pivot: drops sparse; payoff: lands on a resolved chord or stops for the twist |
| SFX | peaks ≤ 0.7× the voice peak, at least 6 dB under the voice; on events only (section 5.6) |
| silence | allowed only on purpose, ≤ 1.3 s, before a reveal |

---

## 11. Step 8 — Checks (code decides; a single FAIL blocks shipping)

| check | pass when |
|---|---|
| size / fps | 1080×1920, 30 fps |
| length | English 45–65 s (Hindi: its reference ±15 %, see 9.2); ends 0.1–0.5 s after the last word, then the outro |
| hard cuts | English: ≤ the reference's count (1–4), soft edits 8–20. Hindi: hard cuts (9.2) |
| average shot | 2.9–7.2 s |
| camera moving | > 10 %/s on ≥ 75 % of frames; no frozen span ≥ 0.4 s |
| captions | centre 0.703 H ± 0.02; outline 6–10 px; ≤ 2 words; never on a face |
| brightness / saturation | YAVG 90–130, SATAVG 22–42 (signalstats over all frames) |
| black / white | no black frames; no pure-white frame (flash ≤ 0.9) |
| loudness | −14 ± 0.5 LUFS; true peak ≤ −1 dBTP; music 19–26.5 dB under speech |
| faces | no face cut by the frame edge, hidden ≥ 5 frames, or covered by a prop, person, caption, pop-up or bubble |
| logic | nobody walks through a person, wall, prop; feet on the floor; carried things stay in the hand |
| story | every line's picture shows what the line says (mute test) |
| mistakes | 0 hits on the `11_MISTAKES.md` judge checklist (any hit caps the score at 4) |

Tools: `npm run gates` (logic + framing), `validate_render.py` (safe zone, faces, bubbles, crowd, story, style, cuts,
audio), `validate_audio.py`, and `tools/measure_ref.py <video> out.json` (the same measurements as the reference card,
for any video, ours or a new reference).

Never render a full video in the cloud sandbox: stills only. Full renders run on GitHub Actions or the owner's PC.

---

## 12. Rules for free models (read before every reply)

1. Reply with ONE JSON object, nothing before or after it. No markdown fences unless the packet asks for them.
2. Use only the allowed ids (places, lights, actions, expressions, things, sounds, shot sizes, moves) listed in the
   packet's schema and library.
   An unknown id is an error, not a creative choice.
3. Every `"word:<w>"` must be a word that appears in THAT beat's line. A repeated word uses `#2`, `#3`.
4. Never write times, frames, file paths, colours in hex, or coordinates (code makes them), except inside a prop's `make`.
5. Never invent a fact, a source, a URL, a quote or a name. If you do not know, leave the field out.
6. Never repeat a previous video's title, hook, hero name or mechanism (the packet lists them).
7. Keep every list inside its limits (1–3 camera keys, ≤ 1 acting change per person per beat, 0–3 props, ≤ 4 sfx per beat,
   hard cuts ≤ the reference's count, ≤ 4 whips per video).
8. PLACE: every scene happens at ONE named spot from the brief's list. The spot the line names wins; a story that
   happens indoors (home, shop, office, bank, school, clinic) uses the INSIDE spot, never a street. Hindi videos use only
   Indian spots, English videos only English ones. Same place for consecutive lines unless a line names a new one.
9. OBJECTS: props only for objects the line names, small ones on a table; anything handed over ("gave", "handed",
   "thamaya") is a beat `give` {from, to, item, at the verb}, never a prop lying around. A named object the library
   lacks: `make` it like the real one (its door/lid a part), never a lookalike.
10. Before you answer, run this self-check and fix anything that fails:
   - [ ] JSON parses; every required field is present.
   - [ ] Every id is from the allowed lists.
   - [ ] Every word reference exists in its beat.
   - [ ] The hook is the strangest image. English: the pivot starts with "You see," at 62–94 %. Hindi: the slots follow
         the reference's order.
   - [ ] The hero is introduced as "Name the Role" the first time.
   - [ ] No banned phrase; no greeting; no call to action in the story.
   - [ ] Quoted lines are FS/WS with headroom; nobody else's mouth moves.
   - [ ] Props are only the objects the lines name; every hand-over line has its `give`.
   - [ ] Every scene's spot is in the list and matches the place its line names (inside when indoors).

---

## 13. What comes from where (provenance)

| rule group | from |
|---|---|
| reference card numbers | `tools/measure_ref.py` on the owner's 4 reference videos (2026-12-01) + `03_CAMERA_GRAMMAR.md` |
| script structure, banned words, voice cleaning, caption pop, safe face rule | RicksClips-Engine 3.0.1 (`script.md`, `voice.md`, `captions.md`, `scene-direction.md`, `qa/thresholds.json`) |
| hook/idea fields, anticipation → overshoot → settle, idle/blink, camera kicks, light-per-beat, white flash ≤ 0.9 | cartoon-audio-short, ANIMATION MASTER ENGINE |
| detail density, complete fixtures, impact squash, falls with gravity, light sources | cartoon-shorts-kit `AGENTS.md` |
| no unwanted shake, physics/continuity checklist, anti-template ledger | Stick3D-Pack v4 |
| word-anchored actions, nothing blocks the subject, no empty sky > 20 % | BEEFR Clips |
| monotone-cubic camera time warp, in-world labels, 0.4 s location dip | animated-3d-story-video |
| character shapes, variable ink, premium light method | animated-shorts-kit v2 (`04_SHAPE_GUIDE.md`, `08_PREMIUM_LIGHT.md`) |
| outro, safe zone, ducking 20–25 dB, face protection, named heroes | the owner's SHORTS-BOT master spec |

Rejected on purpose (they conflict with the references or the spec): music at −6 dB under the voice and "no captions"
(cartoon-audio-short, Playbook v2), hard cuts every 3–4 s (ANIMATION MASTER ENGINE; the references cut 1–4 times),
720×1280 output (Stick3D), Blender/Modal GPU renders and ElevenLabs/paid voices (BEEFR; the bot is free and runs on
GitHub Actions), image-generator workflows (Google Flow prompts).
