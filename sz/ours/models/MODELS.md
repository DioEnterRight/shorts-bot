# Models for ORG episodes: the exact type from the library, or build it

What a finished model **is** (real insides, opening parts on their hinges, names, grips, terrain): `sz/ours/MODEL_STANDARD.md`. This
file is the method.

Owner (13 Dec 2026): a model is used only when it is **exactly** the type the video needs — kind, era, region, power. No
near match: an American 1880s steam engine is not "close enough" to the 1963 British mail train's diesel. A missing model
is built by the method below, checked, and saved to the library with its tags, so the next video (Claude's or a free
model's, English or Hindi) can use it. One table: `INDEX.json` (it replaced `MODEL_FACTS.json` on 2026-12-14); the
director's model check (`pipeline/director.py`) reads it.

## 1. The library: `INDEX.json`

Each entry: `id`, `module` (`sz/ours/lib/en/props/<id>.js` or the pack module), `tags` {`kind`, `power`, `era` [first, last
year it fits, from what the module shows], `region`, `scale` (1.0 real size; held hero props 1.3-1.5, the SZ rule)},
`type` (the exact model, e.g. "English Electric Type 4 (Class 40)"), `size_m` and `target_m`, `poly` (triangles), `grips`
(grip points: kind `round` | `sides` | `handle` | `neck`, for lib/staging.js track), `sections` (its rooms), `opens` (every part that works: name, part, kind, `motion`, `limits`, `source`; written by `save`), `source` + `licence`, `facts` (what the
sources say; [A] = assumed), `proof` (this folder's `proof/<id>/`), `glb` (`glb/<id>.glb`).
Pack entries carry the tags 1f read from the module headers and `CATALOG.md`; their poly, size and GLB are not measured.

## 2. Exact match (`director.match`, `tag_diffs`)

- The need (`lines.json` "models": `{what, kind, traction, year, region, module}`; `power` may stand for `traction`) states
  kind, power, year and region. A need that leaves one out is `model:need-tags` (it cannot be matched).
- An entry matches when kind, power and region are equal (case aside) and the year lies inside its era — no slack.
  A need's `type` or `scale`, when stated, must be equal too. A tag the entry does not state is a miss.
- Region `any` (a module with no regional tell-tales) matches only a need whose region is `any`; `generic` (our fictional
  mail van) only `generic`. Decided 2026-12-14: the owner's rule is exact, so a region-neutral entry is not proof for a
  named region.
- A miss returns the build: this method, and the closest entry as the module to **copy from** (rule 18), never as the
  model. `python sz/ours/tools/model_lib.py match '<need json>'` logs misses to `data/model_misses.jsonl`; the director
  logs an episode's misses to `qc/<slug>/model_misses.jsonl`.
- The director rejects a step whose film shows a model that differs from the script (`model:mismatch`, `model:era`), has
  no model for a need (`model:missing`) or uses a module the library does not know (`model:no-facts`).

## 3. Build it (the owner's "Blender-grade" method, kept to this engine)

The engine is three.js 0.170 with the pack's WebGL renderer and look (not r187, no WebGPU/TSL, no 4K maps, no photoreal
post). A new module starts as a copy of the closest catalog module (rule 18). Complex static organic shapes may be built
in Blender and exported as GLB only (never rendered there); everything here was built in three.js code.

1. **Brief** (top of `proof/<id>/rounds.md`): what the story needs it for, the real dimensions in metres, materials,
   moving parts, what the camera sees; the facts from two sources (written into the entry's `facts`).
2. **Spec**: part hierarchy, pivots, grip points, the size the entry's `target_m` states, a triangle budget
   (`director.HELD_POLY` 25k for a held prop, `BIG_POLY` 150k for a vehicle or building, `ROOM_POLY` 30k more for every room past the second).
3. **Blockout** at true scale, then **geometry**: lathes, bevelled extrusions, tubes, trims and seams; never a stack of raw
   boxes and spheres. Moving parts are their own named groups; the grip of a held prop is a part named `handle`, or its
   sides for a `round` grip (`gripUp`, the height of the fists). A held prop's origin is its grip (lib/staging.js `track` grip `handle`).
4. **Materials** from the pack's `kit/mat.js`: physical values, the look card over realism.
5. **Rounds, at least three**: `python sz/ours/tools/model_lib.py round <id> <n> --stills 0,1,2,3` renders the module's
   demo (`world/showcase.js`: four angles, a light strip, its own close-ups), measures it (`model_probe.mjs`: size,
   triangles, parts, grips, GLB) and spec-checks it (`director.spec_check`: >= 3 angles, size within 3 % of `target_m`,
   triangle budget, tags, grip points). Then **open the sheet** and write the round's `defects:` (and what changed) under
   `## r<n>` in `rounds.md`. Never say a still was checked unless it was opened.
6. **Hands** (held props): `python sz/ours/tools/model_lib.py hands <id> <mode>` runs the stage fixture with the model taken,
   carried, passed and set down (`sz/ours/tests/stage_fixture`: `mailbag`, `lamp` must pass stagecheck's hand rules; the
   planted `mailbagin` / `lampgap` must fail them) and crops every grip at full size. A vehicle with grab rails is climbed by a
   figure: modes `climb`, `climbside`, `climbback`, `climbhigh` (`sz/ours/tests/door_test`, stagecheck rule `rail-grip`).
   **What opens** (a model with `opens`): `model_lib.py open <id>` and `walk <id>` (opencheck, walkcheck: rays, no render), then the door-open test film at
   rough, mid and final: `model_lib.py door <id> <stage>` makes the evidence, `python -m pipeline.director door <id> <stage>` judges it;
   each stage needs the one before it on the same module. `model_lib.py beside <id>` puts the pack's closest model next to ours.
7. **Director's pass**: `python -m pipeline.director model <id>`: the machine rows, then Claude on the last round's angles
   and every grip crop (one word per crop: ok / inside / gap / odd / jump), the entry's facts in the packet. A `fix` names
   what to change: make it, run a new round, judge again. The verdict is stamped with the module's hash.
8. **Save**: `python sz/ours/tools/model_lib.py save <id>` (refused without a passed director verdict on the current module)
   copies the GLB to `glb/<id>.glb` and writes poly, size and grips into the entry. `python sz/ours/tools/model_lib.py check
   <id>` lists the machine rows.

**Keywords.** Pick from `sz/ours/MODEL_KEYWORDS.md` only the ones this model needs (owner: "Only which are needed, that keywords only"), note them in the entry as
`"keywords": [{"k": "clearcoat", "where": "the bonnet"}]`, and build and judge on those alone: `python -m pipeline.model_keywords judge`.

**Things in a big model.** Owner: "all models in any mega model like grocery store should be available in spare also like a bottle from grocery everything". A shop, room or
street (`"place": true`) or another model full of things (`"big": true`) lists `"items": [{"name": "milk bottle", "id": "milk_bottle"}, ...]`; each id has its own entry, module and
demo and loads without the big one (several may share a kit module). A thing that cannot be loaded alone, or is missing from the list, keeps the big model from passing (`pipeline/model_spares.py`).

## 4. Known traps (each one cost a round here)

- A mesh whose geometry is already translated rotates about the model's origin, not about itself: place a part with
  `.position` and rotate it there (the mail bag's tag and seal, r3; the Class 40's louvre slats, r6: a 5.44 m wide model).
- A `//` comment added after code on a line that goes on comments out the rest of it (`node --check`: "Unexpected token");
  put the comment on its own line. Hit twice on the Class 40 (r8, r9) and once before in 1f.
- A two-hand prop carried by its narrow neck puts its body in the rig's reach path (hand-in-prop at the take); grip it low on
  its sides (`round`, `gripUp` where the belly is still full, `across: 'short'` for a flattened body): fists up on a broad face
  read as stuck on it. Seen in profile, each holder's far fist hides behind a big round prop: give it a part thin enough
  for a fist (≤ 7 cm) and hold it there, the other hand on the belly on the camera side (grip `neck`, the mail bag since r9).
- A one-hand handle prop (the lamp): `A.take` arrives with an OPEN hand and closes at its pass, so the take crop shows an open
  mitten on the bail. Bring the hand over the handle and down already closed; set the bail in the plane facing the lens (seen
  edge-on, its near leg runs up over the front of the fist); carry it 0.40 m out from the chest (`A.hold({ at })`), or a wide
  prop goes into the holder's body; at a hand-to-hand pass the taker grips the bail's shoulder, not the apex next to the giver's
  fist; set it down inside the support's edge and lift the open hand straight off, never drop it to rest beside the prop.
- The judge decides each finding: a real fault blocks, a note does not, whatever words it uses (owner, 16 Dec). Every grip crop still gets one
  word, and only "ok" passes.

## 5. Honesty (from the owner's file)

Code that compiles is not done; a model is done when its stills were looked at and its director pass is on record. Label
assumptions [A] in `facts` and `rounds.md`. A judge's demand that no source supports (an emblem, an unsourced colour) is
answered in `rounds.md` with the reason, not built.

## 6. Use it in a film

`node ../ours/tools/add-ours.mjs <slug>` copies `sz/ours/lib/en/props/*.js` into the episode; import `./props/<id>.js` in
`film.js` and name it in the need: `{"what": "...", "kind": "locomotive", "traction": "diesel", "year": 1963, "region":
"UK", "module": "class40"}`.

## 7. Models older than the whole-model rule

`MODEL_STANDARD.md` §0 (15 December 2026) holds for every model. Built to it: `class40`, `br_handlamp`, `gpo_mailbag`. Saved before it, so
without `sections`, `opens` with motion data and a walk: `mail_van`, and the pack's modules the library lists (the pack itself
is never edited: a pack model that must open gets its own copy here). Each is rebuilt the next time a script needs it to open or to be
entered; until then a script may show it from outside only.

## Lessons of failed rounds (read before every new model; one line each)
- Never change a real thing to please the judge. What looks wrong and is right gets one sentence in the entry's `facts`: "Looks strange but is right: ..." (its last sentence); the film judge and the model judge read it as the maker's word and check it against the pictures (`tools/lib_film.py`). A school clock's VI to VIII stand on their heads on every real dial; a helper had already turned them round.
- A profile of a few straight pieces looks cut with a knife on anything round and shiny: put 12 and more points on every curve.
- A window that is wound down must go into its door: fold it up at the belt.
- A picture laid by the slope of each face leaves a patchwork where the slope changes: lay it by the place on the thing.
- Clear glass under a bare lamp: roughness near 0 gives a white disc, near .35 a milky pane; .15 to .2 is clear.
- Before you build an effect or a tool, look into the ORG pack (`sz/pack/plugin/skills/sz-visual/engine/kit`, `CATALOG.md`): the x-ray was there already.
- A part that opens ends resting on something: tipped on its hinge edge, or laid down beside. A telephone cover lifted straight off hung in the air (stagecheck: floating; more than 8 cm).
- The times of a walk run through all its legs: the second leg starts after the first has ended. The taxi's started at 0 s, and 13 of 14 parts were "out of the picture". `lib/thing.js` now refuses it.
- A door's hinge line stands just outside the widest place of its skin (car, safe, box): every point then swings back from the frame ahead of it. Behind the skin, the outside of the door swings forward through the wing (taxi round 3: 239 points). The post behind the free edge stands at least 1.5 cm inside the door's inner rim, seats and dash keep clear of its inner card.
- A lid ends in front of whatever stands behind it (the bonnet before the foot of the screen, with the scuttle between).
- One of a real pair or set (one fence of two): say so in "what", "type" and "facts" of the entry, else the model judge blocks it.
- Every round in rounds.md gets a line that starts "- defects:" at once; a round without it does not count, and a finished final cannot be saved.
- The target is the real size from a source, set before building; loose ends (tassels, cords) are in it from the start.
- Finals are drawn on the PC's card: one takes about 10 minutes there. Not on the free runners: tried twice on 26 December (domino); with ffmpeg in place one single frame at full quality took more than 3 minutes without a card, a film has about 300.
