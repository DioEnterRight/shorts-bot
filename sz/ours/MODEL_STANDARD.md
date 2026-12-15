# Model standard: insides, opening parts, terrain (from the Segment Zero pack)

Every model in `sz/ours/props/` is built to this. The method (brief, rounds, judge, save) stays in `MODELS.md`; this file says
**what a finished model is**. Each rule was read off the pack's own modules (named in brackets; paths under
`sz/pack/plugin/skills/sz-visual/engine/`) and each ends with the check that enforces it. Written 2026-12-15.

Order of work: start with the parts a script would open or look into, then the rest.

## 1. Insides

1. **What opens has an inside; what never opens is a closed solid.** The boxcar's sheathing is one skin and its lining a second
   one 7 cm in, with a floor and a roof underside (`props/car.js`, `dims.inner`). The steam cab has floor boards, window sills,
   gauges, levers, two seats, a lantern (`props/cab.js`). The coach's glazed doors never open, so they are a panel on the end wall
   (`props/coach.js`). There is no third kind: a thin shell somebody can look into is a fault. *Check: opencheck `no shell`.*
2. **Walls have real openings and a thickness.** A door or window is a hole in the wall's shape (`Shape.holes`), never a pane
   laid on a solid: `props/cab.js` cuts its arched windows out of a 6 cm wall, `props/coach.js` likewise, `sets/town_square.js`
   sets windows 17 cm deep in the wall (`RV = .17`). Frame, sill and glass sit in that depth. *Check: `inside`, `no shell`.*
3. **The inside is dressed like a small set:** at least six things with their own shape and shadow, the ones a story uses being
   separate named parts (the cab's sand lever, fire door, gauges), each at a height a figure can reach.
   *Check: `inside`: three named parts or more seen through the opening, at three depths or more.*
4. **The inside has its own light and colours.** Warm painted walls and a lamp, or it reads as a black hole in daylight
   (`props/cab.js`: cream dials, brass, a lantern with a small light; `sets/barn.js`: inside materials darker than the yard, but lit).
5. **A hollow nobody can enter may be a short dark box:** `props/tiger.js` puts wall, floor and seats just under the turret ring;
   `props/money_bag.js` closes its ruffled neck with a dark disc 4 cm down. Use this only where the film never goes closer.
6. **Sized round the figure.** Rooms and vehicles in real metres; where a figure must fit or reach, the inside follows the figure,
   never the other way (`references/assets.md` §2). The rig: 1.84 m to the top of the head, hips .76 m, arms .57 m, so a hand
   standing on the ground reaches a grip up to 1.35 m at arm's length, about 1.6 m leaning close; a step rises .37 m at most.

## 2. Opening parts

1. **Each moving part is its own named group whose origin is its hinge,** so turning it is one rotation. `props/vault_door.js`:
   `pivot.position.set(-w / 2, …)`, the leaf drawn from x = 0 outwards, `setOpen(k)` turns it 100°. `props/loco.js`: group
   `sandLid`, "pivot = hinge at the rear of the seat". `props/cab.js`: `cab_fireDoor` on its hinge with its own lined back face.
   `sets/barn.js makeLeaf`: "hinge axis = origin, the leaf runs along dir × X". *Check: `pivot` (the hinge line at most 6 cm from
   the leaf's edge, and still while it turns).*
2. **A slide moves along its rail and clears the opening:** the boxcar leaf travels 1.75 m over a 1.70 m opening, with rail, rollers,
   guide and stops (`props/car.js`). *Check: `moves` ≥ 70 % of the opening.*
3. **Shut means shut.** The leaf overlaps its frame or sits in a rebate, so no light passes (the boxcar leaf is 1.80 m wide for a
   1.70 m hole). *Check: `shut`.*
4. **Nothing is passed through while it moves:** leave the room behind the leaf empty. *Check: `no clip`.*
5. **A leaf has two sides and a thickness:** boards outside, ledges and a brace inside (`sets/barn.js`), handle on both faces.
6. **Soft things open by their shape,** not by a hinge: a bag's mouth is one profile blended into another, with the cloth drawn on
   both sides (`props/money_bag.js`) and its contents inside. *Check: `moves`: the mouth widens ≥ 1.6×.*
7. **Mechanism comes with the part:** hinges, latch, handle, rail. The hand goes to the handle (§4).
8. **A part that does not open is listed as fixed** in the module header (the Class 40's nose doors), so no script counts on it.

## 3. Names, splits, the API

- `build(ctx, o)` returns `{ group, set, anchors, dims, grips, opens }`; `demo(ctx)` returns `{ model: group, api }`.
- **`set(p)` is a pure function of its arguments**: 0 = shut … 1 = open, only the passed fields change
  (`props/car.js set({ wheel, door })`, `props/cab.js set({ lever, fire, lamp, roof })`). Never hide a part in view to "open" it.
- **Split by what moves and what a hand or a shot needs, not by material.** Everything fixed is merged per material into a few
  meshes (`props/car.js`: five; `props/cab.js`: one per material); each moving part, control and grip is separate and named
  in plain words: `cab door 1R`, `driver's seat 1`, `handle cab1 Ra`. A name with door / hatch / lid tells stagecheck it is a
  mechanism; a held prop has exactly one part whose name holds `handle`.
- **`opens`** lists each opening for the test: `{ name, part, kind: 'hinge' | 'slide' | 'soft', axis, outline (4 corners),
  eye (a point outside), inside: [names], set: k => … }`, in the model's frame.
- **`grips`** lists where a hand goes: `{ name, part, kind, at }`. A rail has room for a fist behind it (≥ 4 cm) and starts low
  enough to reach from where the figure stands.
- Two modules of one machine share their constants, and the double skin is dropped where they meet
  (`props/express.js cabPart`: the cab's walls and the engine's would flicker in the same plane).
- Triangles: 25,000 for a held prop, 150,000 for a vehicle with its insides (`director.HELD_POLY`, `BIG_POLY`).

## 4. Hands on the model

A hand closes **round** a bar (rail, bail, gathered neck); it never lies flat on a face. The rig draws a gripping fist 3.5 cm in
front of the bar it holds, from any camera, so **a bar up to 7 cm thick always shows the fist; a thicker body hides the far one**.
Two-handed things therefore get one hand on a thin part and one under the belly on the camera side (`lib/staging.js track` grip
`neck`). *Checks: stagecheck hand rules, `rail-grip` for a fixed rail, the judge's answer per crop.*

## 5. What the camera may see

- The camera stays outside the walls, ≥ 25 cm from any surface (`references/camera.md` §7); to look in, it goes to the open door
  or through the glass, or the roof comes off on purpose (`props/cab.js set({ roof: false })` with its `camTop` / `lookTop`).
- Every face a film camera can reach is closed: undersides, the back of a leaf, the top of a step (`render.mjs --holes`, no red).
- The module gives the look-in camera as `anchors.look<Opening>` / `eye`, as `props/cab.js` gives `cam` and `look`.
- Glass is see-through enough to show the inside and dark enough to read as glass (`kit/mat.js glass`, opacity .62); a window with
  nothing modelled behind it gets a dark blind 2 cm behind the pane and is listed as fixed.

## 6. Terrain and sets

- **The ground is one height function,** finer near the action, coarser to the horizon, so there is no seam between near and far
  (`sets/polder_ground.js`, `sets/hill_line.js groundY(x, z)`); models are put on it, never sunk or hung. A track brings its own
  ballast, sleepers and slopes; nothing stands closer than 3.2 m to its axis (`sets/hill_line.js`).
- **Three depths:** dressed foreground (tufts, flowers, a fence), the place, a far plane with haze: fields, hedges, hills to
  3.5 km (`sets/hill_valley.js`). One bare material fills at most 2 of the 9 grid cells (`references/assets.md` §7), and an
  exterior needs clouds.
- A set says where things may stand and where cameras work (`spots`, `cams`, "camera corridor" in the headers) and stays outside
  the corridor itself. Openings in a set follow §2 (`sets/barn.js`, `sets/fort_tunnel.js set({ open })`).
- A model's demo may stand on a plain stage; **a judged film frame may not**.

## 7. The door-open test

```
python sz/ours/tools/model_lib.py open <id>                   # opencheck.mjs: every row above, on every opening
python sz/ours/tools/model_lib.py beside <id>                 # the pack's closest model beside ours
python sz/ours/tools/model_lib.py door <id> rough|mid|final   # the evidence of one stage: opencheck, stagecheck, the pictures
python -m pipeline.director door <id> rough|mid|final         # the director's check of that stage
```
- `sz/ours/tools/opencheck.mjs` measures with rays, so it needs no render; `--plant empty|centre|gap|stuck` breaks the model on
  purpose and must fail (`inside`, `pivot`, `shut`, `moves`).
- The film is `sz/ours/tests/door_test/film.js`: **rough** = stills at half size and the staging check, **mid** = full-size stills
  and a strip of the opening, **final** = the rendered film itself. Each stage needs the one before it, on the same model.
- The judge sees our frames beside the pack's own closest module and answers whether ours looks as good, not only whether it works.
- In a film with a figure (the Class 40's climb) every grip crop is judged and any note about a hand blocks; the lamp and the bag open by
  themselves there, their hands are judged on the stage fixture (`model_lib.py hands`).
- A model with `opens` is saved only with the test passed on its current file (`director.model_rows`, row `opens`).
