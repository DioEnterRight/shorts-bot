# Model standard: insides, opening parts, terrain (from the Segment Zero pack)

Every model in `sz/ours/lib/en/props/` is built to this. The method (brief, rounds, judge, save) stays in `MODELS.md`; this file says
**what a finished model is**. Each rule was read off the pack's own modules (named in brackets; paths under
`sz/pack/plugin/skills/sz-visual/engine/`) and each ends with the check that enforces it. Written 2026-12-15.

## 0. The hard rule: the whole model (owner, 15 December 2026)

**Every model is built whole, as Segment Zero builds its own: never one room, never a shell.** It wins over every line below.

1. **Every section has a whole inside.** A vehicle or a house is listed section by section (`sections`): each cab, the engine room, each
   nose, each store. A figure or a camera can go into each one and finds walls, floor, ceiling, its own light and at least six things.
2. **Everything a script could use works.** Each door, hatch, lid, window that opens on the real thing, panel, wheel, lever, knob and valve is
   its own group and turns, slides or lifts on its real pivot (`opens`). "Fixed" is allowed only for what is fixed on the real object
   (a windscreen, a riveted plate), and the module says so with the reason (`fixed: { name: why }`).
3. **Every part moves the way the real one does** (owner, 15 December: "every single thing it shows should be workable"). Look the exact type up
   first: a slider slides, a hinge swings, a lever is pulled through its notches, a switch flips, a seat folds only if that type's seat
   folds. Each entry of `opens` says `motion` (how), `limits` (how far, degrees or metres) and `source` (who says the real type has this part
   and works it so; `A` = assumed). A travel no source gives is assumed, and the entry's `facts` say so.
   **An invented motion is as wrong as a missing one:** what no source shows and no such thing does on the real type is taken out.
4. **No fake flat face.** A door, window, grille or dial is never a picture or a plane laid on a solid: it has a hole, a depth, two sides.
   What is paint or paper on the real thing (a number, a notice, a dial's card) may be flat and is listed (`drawn: { name: what }`).
5. **The full-model test** (§7) runs on every model before it is saved: the camera goes through every section, every opening part is
   opened in view, and the director judges it at rough, mid and final: no empty shell, no gap, no fake flat face.

6. **Every thing in a big model is also a model of its own** (owner, 25 December 2026: "all models in any mega model like grocery store should be available in
   spare also like a bottle from grocery everything"). It holds for every shop, house, train, street and bazaar, English and Hindi. One source, no copies: the
   big model and the spare one load the same shapes. How: a table `props/<model>_part.js` (example: `props/grocery_part.js`) says where each thing comes from
   (a maker, or `take` / `cut` out of the big model); `tools/spares.mjs` measures every thing and writes one small module each (`props/grocery_milk_bottle.js`);
   `tools/spares_index.py <model>` lists them in `INDEX.json` with `tags.part_of`. Each spare stands at real size on y = 0, front to +Z, and what moves in
   the big model moves in the spare one. *Check: opencheck and walkcheck on every spare (`api.plain` = one thing, no rooms); the big model's own checks and picture stay as they were.*

Order of work: start with the parts a script would open or look into, then the rest. All of it before the model is saved.

## 1. Insides

1. **Two skins, and an inside between every wall.** The boxcar's sheathing is one skin and its lining a second
   one 7 cm in, with a floor and a roof underside (`props/car.js`, `dims.inner`). The steam cab has floor boards, window sills,
   gauges, levers, two seats, a lantern (`props/cab.js`). A thin shell somebody can look into is a fault; a solid block where the
   real thing has a room is one too (the pack's coach door is a panel on its end wall: for our library that is not enough, §0).
   *Check: opencheck `no shell`, `section`.*
2. **Walls have real openings and a thickness.** A door or window is a hole in the wall's shape (`Shape.holes`), never a pane
   laid on a solid: `props/cab.js` cuts its arched windows out of a 6 cm wall, `props/coach.js` likewise, `sets/town_square.js`
   sets windows 17 cm deep in the wall (`RV = .17`). Frame, sill and glass sit in that depth. *Check: `inside`, `no shell`.*
3. **The inside is dressed like a small set:** at least six things with their own shape and shadow, the ones a story uses being
   separate named parts (the cab's sand lever, fire door, gauges), each at a height a figure can reach.
   *Check: `inside`: three named parts or more seen through the opening, at three depths or more.*
4. **The inside has its own light and colours.** Warm painted walls and a lamp, or it reads as a black hole in daylight
   (`props/cab.js`: cream dials, brass, a lantern with a small light; `sets/barn.js`: inside materials darker than the yard, but lit).
5. **A hollow too small for a camera still has its things in it:** cells in a battery box, a wick in a burner, a neck under a filler cap.
   A dark disc or a black box (`props/money_bag.js`, `props/tiger.js`) is the pack's shortcut for a background prop, not for a library model.
6. **Sized round the figure.** Rooms and vehicles in real metres; where a figure must fit or reach, the inside follows the figure,
   never the other way (`references/assets.md` §2). The rig: 1.84 m to the top of the head, hips .76 m, arms .57 m, so a hand
   standing on the ground reaches a grip up to 1.35 m at arm's length, about 1.6 m leaning close; a step rises .37 m at most.

7. **The working inside can be shown.** Where a real thing works by an inside worth showing (telephone, engine, gun, toaster; not a bench or a rule), every part that makes it work is a mesh with a name of its own, and
   the library entry names both sides: `"inside": { "shell": [...], "works": [...] }`. A film shows it with the pack's own x-ray band first (`kit/xray.js`: a glowing band sweeps along the thing); `lib/see_inside.js` is only for what that one cannot do: a thing cut open by a plane, or one where a band along the X axis does not fit. Which effect a film uses is chosen by its video style, never the same one every time; the model's proof has one such picture (Dio, 26 December 2026).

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
8. **Wheels, levers, knobs and bogies turn about their own axis:** a wheel, a fan, a bogie about its middle (the axle, the king pin), a
   lever about its foot. Geometry moved to its place inside a group at 0, 0, 0 swings round the model's origin: build it round 0 and
   place the group. *Check: kind `turn`: `pivot` (`at: 'middle' | 'end'`), `moves`, `no clip`.* A button, a pedal or a plunger is pushed
   a few millimetres along its axis (kind `push`).
9. **The declared travel is the real travel.** *Check: `limits`: the part must move exactly as far as its `limits` say (within 4 %, 1.5° or 1 mm).*
   Parts that the real thing couples (a knob and the shade under it) name each other in `linked`.
10. **What is fixed on the real thing is listed with its reason** (`fixed`); nothing else may be fixed (§0). *Check: `whole`.*

## 3. Names, splits, the API

- `build(ctx, o)` returns `{ group, set, anchors, dims, grips, opens }`; `demo(ctx)` returns `{ model: group, api }`.
- **`set(p)` is a pure function of its arguments**: 0 = shut … 1 = open, only the passed fields change
  (`props/car.js set({ wheel, door })`, `props/cab.js set({ lever, fire, lamp, roof })`). Never hide a part in view to "open" it.
- **Split by what moves and what a hand or a shot needs, not by material.** Everything fixed is merged per material into a few
  meshes (`props/car.js`: five; `props/cab.js`: one per material); each moving part, control and grip is separate and named
  in plain words: `cab door 1R`, `driver's seat 1`, `handle cab1 Ra`. A name with door / hatch / lid tells stagecheck it is a
  mechanism; a held prop has exactly one part whose name holds `handle`.
- **`opens`** lists every part that works: `{ name, part, kind: 'hinge' | 'slide' | 'soft' | 'turn' | 'push', axis, outline (4 corners),
  eye (a point in front of it), inside: [names], motion, limits: { deg | m: [from, to] }, source, set: k => … }`, in the model's frame; a `turn` (wheel, lever, knob, bogie, fan) has
  `at: 'middle' | 'end'` and `min` degrees, and no outline.
- **`sections`** lists every room: `{ name, box: [[x, y, z], [x, y, z]], eye, parts: [names] }`. **`fixed`** and **`drawn`**: see §0.
- **`walk`** is the camera's way through all of it for the full-model test: `{ for: seconds of one motion, legs: [{ name, keys: [[t, x, y, z,
  look x, y, z, fov], …] }, …], at: { name: seconds } }` (a cut between two legs). `lib/walk.js` plays it, in the film and in the check; a part
  not timed in `at` works when it stands largest in the picture; `walkcheck.mjs --plan` measures the best times.
- **`grips`** lists where a hand goes: `{ name, part, kind, at }`. A rail has room for a fist behind it (≥ 4 cm) and starts low
  enough to reach from where the figure stands.
- Two modules of one machine share their constants, and the double skin is dropped where they meet
  (`props/express.js cabPart`: the cab's walls and the engine's would flicker in the same plane).
- Triangles: 25,000 for a held prop, 150,000 for a vehicle or building, and 30,000 more for each section after the second
  (`director.HELD_POLY`, `BIG_POLY`, `ROOM_POLY`): a whole inside costs triangles, and only the model on screen pays them.

## 4. Hands on the model

A hand closes **round** a bar (rail, bail, gathered neck); it never lies flat on a face. The rig draws a gripping fist 3.5 cm in
front of the bar it holds, from any camera, so **a bar up to 7 cm thick always shows the fist; a thicker body hides the far one**.
Two-handed things therefore get one hand on a thin part and one under the belly on the camera side (`lib/staging.js track` grip
`neck`). *Checks: stagecheck hand rules, `rail-grip` for a fixed rail, the judge's answer per crop.*

## 5. What the camera may see

- The camera keeps ≥ 25 cm from any surface in a film shot (`references/camera.md` §7; ≥ 5 cm on the walk through a doorway or a narrow gangway, 2.5 cm round a hand-held model).
  It may look in through an open door or the glass, **and it may go in**: every section has room for it.
- Every face a film camera can reach is closed: undersides, the back of a leaf, the top of a step (`render.mjs --holes`, no red).
- The module gives the look-in camera as `anchors.look<Opening>` / `eye`, as `props/cab.js` gives `cam` and `look`.
- Glass is see-through enough to show the inside and dark enough to read as glass (`kit/mat.js glass`, opacity .62). Behind every
  window is the room it belongs to; a dark blind behind a pane is a fake face (§0).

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

## 7. The full-model test

```
python sz/ours/tools/model_lib.py open <id>                   # opencheck.mjs: every row below, on every opening and every section
python sz/ours/tools/model_lib.py walk <id>                   # walkcheck.mjs: the camera through every room, every part at work in the picture
python sz/ours/tools/model_lib.py beside <id>                 # the pack's closest model beside ours
python sz/ours/tools/model_lib.py door <id> rough|mid|final   # the evidence of one stage: opencheck, walkcheck, stagecheck, the pictures
python -m pipeline.director door <id> rough|mid|final         # the director's check of that stage
```
- **opencheck.mjs** measures with rays, so it needs no render. Per opening: `part`, `pivot`, `moves`, `limits`, `shut`, `inside`, `no shell`, `no clip`.
  Per section: `section` (from inside it, with everything shut, no ray leaves and none meets the back of a face; six named things or more).
  For the model: `whole` (every part named door, hatch, lid, window, panel, wheel, lever, knob, cap, valve … works or is `fixed` with a
  reason) and `flat face` (no opaque plane that is not listed as `drawn`).
- **walkcheck.mjs** runs the film's camera without rendering it: `rooms` (it goes into every room and sees six of its things), `clear` (it
  touches nothing), `backs` (no back of a face on the way), `works` (every part of `opens` is in the picture while it moves, with nothing before it).
- **motion_pairs.mjs** draws each kind of part twice from one camera, at rest and moved, for the judge (two moments of the film do not show it: the
  camera walks on in between). It found a filler cap that swung out of sight when it opened.
- The planted faults must be caught: `opencheck --plant empty|centre|gap|stuck|short|undeclared|flat|hole`, `walkcheck --plant shut|aside|skip|blank`.
- The films are `sz/ours/tests/door_test/film.js`: the **walk** of every model (`walk` in its module), and for a model a figure
  uses (the Class 40) the **climb** with its grips. **rough** = stills at half size and the checks, **mid** = full-size stills and strips,
  **final** = the rendered films. Each stage needs the one before it, on the same model.
- The judge sees our frames beside the pack's own closest module and answers whether ours looks as good, not only whether it works.
- In the climb every grip crop is judged with one word (only "ok" passes); any other finding blocks when the judge calls it a real fault, not
  because it names a hand or a gap (owner, 16 Dec); the hands of the lamp and the bag are judged on the stage
  fixture (`model_lib.py hands`).
- **Open or broken** (owner, 16 Dec; on the judge's checklist): a see-through gap is right only when it is a real open part of the
  design: the background shows through it, its edges are clean, and it matches Segment Zero or the real thing (the meadow seen through
  a bogie frame). It is a failure when a solid part has a missing face, a hole or a tear, or when something clips through it.
- A hand that lets go drops past the hip with its back outwards; it never bends to the small of the back with the palm to the camera
  (owner, 16 Dec). `hand_probe.mjs` gives the numbers of a hand that looks wrong: elbow and wrist bend, where the palm is and looks, and
  its distance to the bar it holds.
- `save` writes every part's motion, limits and source into `INDEX.json`, so a script can ask what a model can do.
- A model is saved only with the test passed on its current file (`director.model_rows`, row `opens`). The models saved before this rule are
  not touched here: they get it when they are next rebuilt (list: `models/MODELS.md` §7).
