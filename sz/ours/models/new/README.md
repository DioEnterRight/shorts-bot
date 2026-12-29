# Models of a second maker

How somebody else builds models beside the library session, on the same branch (`wip/lib-en-lead`), without building one twice. The maker works in a worktree of their own; the commands are in `sz/ours/tools/second_maker.sh`.
The lists in section 2 are the ones that count; the library session keeps them up to date. READY.md says what waits for the judge and what came back.

---

## 2. Who builds what

**SAVED, finished (36 of the 60 old ones):** fishing_boat, hangar, town_hall, pier, workshop, bank, fruit_basket, cabin, flag, tin_sauce, log_raft, striped_scarf, umbrella, earth_mound, deer_head, stone_disc, h4_watch_cushion, watch_home, stone_crypt, sentry_box, schoolhouse_clock, auction_clock, stone_cross, border_barrier, clay_pots, mailbox_red, thumb_ruler, ship_cannon, domino, czech_hedgehog, barbed_wire_fence, wall_hooks, park_bench, wallet_card, toaster, house_on_silver.
Also saved, not among the 60: hostel_drone, jeweller_shop, mail_van, bombay_taxi, kattumaram, old_telephone, corner_grocery, cash_register, counter_scale, coffee_mill, carrom_board, hospital_ward with ward_bed, ward_stool, ward_table, ward_tray, ward_tea, class40, gpo_mailbag, br_handlamp.

**THE LIBRARY SESSION'S, started or reserved, do not build:** rocket, fishing_boat (both taken 28 December 14:45), fruit basket, big wall clock.

**FREE FOR CHATGPT: every row without a mark.** Work from top to bottom; the library session takes rows from the end upwards (Dio, 28 December) and marks each one here and with `new/<id>.json` before it starts. All go into the English library.
Measured on the old files: not one of the 19 single models has a picture on its surface (0 textures, flat colours only). The old file is there to see what the films used, never to copy. Path: `.claude/skills/animated-shorts-kit/code/public/models/blend/<file>.glb`.
No real size was looked up yet for any of them. That is your first step. "Type" is a suggestion; check it.

| # | New id | Old file | Old triangles | What a whole one has | Keywords beyond the basic ones |
|---|---|---|---|---|---|
| 1 | `border_barrier` (built by ChatGPT, with the judge) | street/border_barrier_red | 3,018 | boom lifts on its pivot, counterweight, lock, stand; stripes | decals (stripes) |
| 2 | `sentry_box` (**saved, 28 December**) | buildings/sentry_box_czech | 4,586 | door, shelf, bench, stove pipe, window; you can look in | decals (stripes) |
| 3 | `rail_signal` | street/rail_signal | 2,440 | arm drops, lamp with coloured glasses, wires, ladder | emissive lighting, glass |
| 4 | `rowing_boat` | sea/boat_row_white | 14,052 | oars turn in the rowlocks, thwarts, ribs, bilge, bailer | water |
| 5 | `buoy` | sea/buoy_red | 7,920 | lamp in its cage, bell with clappers that swings, algae line, chain | emissive lighting, water |
| 6 | `shopping_cart` | things/shopping_cart__steel | 2,664 | castors turn, child seat unfolds, rear flap swings | instancing (wires), metal reflections |
| 7 | `watchtower` | buildings/watchtower_wood | 9,092 | ladder, cabin you can enter, searchlight turns and tilts, hatch | emissive lighting |
| 8 | `barracks` | buildings/barracks_wood | 17,632 | bunks, stove, table, doors, windows; wood or grey as a setting | soft shadows |
| 9 | `rail_coach` | rail/coach_wood_red | 50,742 | compartments, doors, windows that drop, bogies, lamps | glass, emissive lighting |
| 10 | `country_station` | buildings/station_wood_blue | 24,830 | ticket room, waiting room, clock that runs, doors | glass, emissive lighting |
| 11 | `hatchback` | road/car_hatch_red | 36,734 | five doors, bonnet over an engine, seats, dash, wheels steer | clearcoat, reflections, glass |
| 12 | `double_decker` | road/bus_red | 39,534 | two decks, stairs, seats, doors, cab, wheels | clearcoat, reflections, glass |
| 13 | `biplane` | air/plane_biplane_green | 40,860 | cockpit, wires, propeller, ailerons, rudder, elevator, engine | cloth (doped fabric) |
| 14 | `triplane` | air/plane_triplane_red | 40,506 | as the biplane; share parts between the two | cloth (doped fabric) |
| 15 | `helicopter` | air/heli_red_white | 27,060 | cabin, doors, both rotors, instruments | glass |
| 16 | `space_capsule` | air/capsule_vostok | 14,034 | hatch, seat, instrument panel inside | anisotropic metal, emissive lighting |
| 17 | `rocket` (**TAKEN by the library session, 28 December 16:56: do not build**) | air/rocket_white_red | 27,628 | stages part, fins, nozzles, tanks inside | decals |
| 18 | `hangar` (**TAKEN by the library session, 28 December 16:00: do not build**) | buildings/hangar_grey | 19,830 | sliding doors, trusses, a workshop side | volumetric light |
| 19 | `fishing_boat` (**TAKEN by the library session, 28 December: do not build**) | sea/boat_fishing_blue | 46,878 | wheelhouse, winch, nets, hold with a hatch, engine | water, glass |
| 20 | `pier` (**TAKEN by the library session, 28 December: do not build**) | place "pier" in `.claude/skills/animated-shorts-kit/library/environments/places.json` | not one file | plank deck, piles, rails, ticket booth with an inside; the roller coasters last | instancing, water, fog |

Before you begin one: `git pull --rebase origin wip/lib-en-lead`, look whether `sz/ours/blender/<id>.py` or `sz/ours/models/new/<id>.json` exists. If yes, somebody has it: take the next one. Then write your `<id>.json` first and share it at once. That is how you claim it.

---

## 3. The files of one model

| File | What it is |
|---|---|
| `sz/ours/blender/<id>.py` | the shapes, a Python script for headless Blender |
| `sz/ours/lib/en/props/<id>_mesh.js` | written by that script. Never edit by hand |
| `sz/ours/lib/en/props/<id>.js` | the module: surfaces, painted pictures, what moves, the camera walk, the demo views |
| `sz/ours/models/new/<id>.json` | its library entry. The library session copies it into the big table |
| `sz/ours/models/proof/<id>/rounds.md` | brief, sources, and one paragraph for every round |
| `sz/ours/models/proof/<id>/r1, r2 …` | the rounds' pictures and measures, written by the tools |
| `sz/ours/models/proof/<id>/door/rough, mid` | the test film's pictures, written by the tools |

**Open these finished ones before you write a line:**
- Small: `sz/ours/blender/toaster.py`, `sz/ours/lib/en/props/toaster.js`, `sz/ours/models/proof/toaster/rounds.md`
- Vehicle with doors, engine, seats: `sz/ours/blender/bombay_taxi.py`, `sz/ours/lib/hi/props/bombay_taxi.js` (all its checks pass; not saved yet)
- Room with furniture: `sz/ours/blender/jeweller_shop.py`, `sz/ours/lib/hi/props/jeweller_shop.js` (all its checks pass; not saved yet)
- The bar for quality: `sz/ours/models/proof/corner_grocery/` (look at every picture)
- Shape helpers: `sz/ours/blender/shapes.py` (box, lathe, cyl, plate, tube, node, part), `ward_parts.py` (sweep, shell, ring, rounded, surface), `ward2_parts.py`

Your module imports `{ kit, own, painted, used, thing, finer, RAD } from '../lib/thing.js'` like the taxi. Not `hand_kit.js`: finished models hang on that file.

**Never edit** (a change makes the proofs of many finished models void, or belongs to somebody else):
`sz/ours/models/INDEX.json`, `sz/ours/lib/*.js`, `sz/ours/lib/en/props/hand_kit.js`, any other model's file, `sz/ours/blender/shapes.py` and the `ward*_parts.py`, `sz/ours/tools/*`, `sz/ours/tests/*`, `sz/ours/ci/*`, `pipeline/*`, `sz/pack/*`. Need a helper of your own? Put it into your own `<id>.py` or `<id>_parts.js`.

**The entry** `sz/ours/models/new/<id>.json`, all fields needed:

```json
{
 "id": "rail_signal",
 "what": "one plain sentence: what it is, what moves (ours, real size)",
 "module": "sz/ours/lib/en/props/rail_signal.js",
 "episode_path": "props/rail_signal.js",
 "demo": "m=props/rail_signal",
 "tags": { "kind": "railway signal", "power": "none", "era": [1900, 1970], "region": "UK", "scale": 1.0 },
 "type": "the exact real type",
 "target_m": [0.9, 7.5, 0.6],
 "source": "built by sz/ours/blender/rail_signal.py for Cons & Coins, <date>",
 "licence": "own work (Cons & Coins) on the Segment Zero engine",
 "proof": "sz/ours/models/proof/rail_signal/",
 "facts": "Real sizes with the page they come from. Everything you assumed is marked [A].",
 "needs": ["sz/ours/lib/en/props/rail_signal_mesh.js", "sz/ours/lib/thing.js", "sz/ours/lib/meshpack.js", "sz/ours/lib/aged.js", "sz/ours/lib/stage.js (demo only)"],
 "film": { "set": "meadow", "at": [0, 0, 14], "yaw": 0, "beside": { "pack": [["guard_post", "0"], ["vault_door", "0"]], "ours": ["t0.00", "t1.00"] } },
 "inside": { "shell": ["outer parts by name"], "works": ["parts that make it work, by name"] }
}
```

The numbers in this example are only an example. `target_m` = width (x), height (y), depth (z) in metres of everything that is drawn. Film sets: `meadow` (outdoors, on grass, beside a railway), `street` (town square, pavement 12 cm above the road), `rail` (y 0 = the rail head), `shop_counter`, `small_counter`, `shop_wall`, `shop_floor`, `kitchen`. Read the first lines of `sz/ours/tests/lib_test/sets/<set>.js` before you choose. `inside` only where the real thing works by an inside worth showing.

---

## 4. From nothing to "ready for the judge"

`M` stands for `bash sz/ours/tools/second_maker.sh`. The times were measured on 26 December.

1. **Claim and research.** Look the real thing up on the web: type, sizes, how each part moves. Write sources and sizes into `rounds.md` under `## Brief` and into the entry's `facts`. **Set `target_m` from the real size before you build.** Then `M share <id> "<id>: brief"`.
2. **Shapes.** Write `<id>.py`. Every moving part is its own `S.node(name, pivot)`, every working part a mesh with its own name. `M shape <id>` (20 to 100 seconds).
3. **Module.** Write `<id>.js`: surfaces, moves, walk, 3 to 5 demo views.
4. **`M check <id>`** (2 to 5 minutes, no picture; it prints nothing until it is done, so give it 10 minutes). Repeat until it prints `OPENCHECK: pass` and `WALKCHECK: pass`. Do this BEFORE every round on GitHub: it saves 10 minutes a time.
5. **`M round <id> 1`** (5 to 15 minutes on GitHub), then **`M look <id> 1`** and open that picture at full size. Write under `## r1` one line that starts exactly with `- defects:`. Repair. Round 2, round 3. **At least three rounds.** The last one must have spec, open and walk passed, and no defect you would be ashamed of.
6. **`M place <id>`** (about 1 minute). It must say `ok`. Open its still: the front must stand in the light.
7. **`M films <id>`** (5 to 20 minutes). Rough and mid of the test film. Both must say open, walk and stage check true. Open the pictures.
8. **`M share <id> "<id>: round 3, rough and mid"`**, then **`M ready <id>`**.
9. Stop there with this model. Take the next one.

**What the checks want, in numbers**
- Size: within 3 % of `target_m` on each axis.
- Triangles: at most 150,000 for a model, 30,000 more for every room after the second. Small hand things: stay under 100,000. A model built to be carried in the hand (scale above 1): 25,000.
- Pictures: at least 3 angles in every round.
- A door or lid turns at least 60 degrees, a wheel, lever or knob at least 30, or give `min` with the reason. Declared travel is met within 4 %, 1.5 degrees or 1 mm.
- The hinge sits within 6 cm of the part's edge.
- Nothing that moves passes through anything fixed. Not one point.
- Shut means shut: no ray gets past. Open: at least 3 named inside parts, at 3 depths, on 35 % of the rays.
- From inside a room no ray leaves except through glass; at least 6 named parts are seen.
- Every part named like something that works (door, lid, window, panel, wheel, lever, knob, cap, valve) opens, or stands in `fixed` with the true reason.
- The walk's camera stays 5 cm away from everything (2.5 cm at small things) and sees each part while it moves, at 3 of 5 moments.
- Nothing stands in the air: a moved part ends at most 8 cm above what is below it.

**Who does what after "ready"**: the library session draws the final film on the PC's card (about 10 minutes each), makes the hand test where a person holds or turns the thing, asks the judge, and saves it into the big table with its 3D file. If the judge sends it back, the reasons go into your model's `rounds.md` under `## back from the judge` and its line in `sz/ours/models/new/READY.md` changes to `back`. Read READY.md each time you finish something: models that came back go first.

**You never judge your own model.** No pass, no score, no "done", no "same quality". You write "ready for the judge" and what you saw.

---

## 5. What went wrong with ours, and the right way

| It came back because | Right way |
|---|---|
| The pictures were called good without being opened | Open every picture at full size. Write down what is wrong, not what is right |
| The target size was changed until the model fitted | Real size first, from a source. Then the model follows |
| Flat things without thickness (paper, blades, ribs) | Everything has real thickness, even a playing card |
| Something was put on the `drawn` list as an excuse | `drawn` is only for real paint, print and paper |
| A cover lifted straight up hung in the air | It tips on its edge or lies down beside. At most 8 cm of air under a part |
| Doors swung through post, wing, seat and dashboard | The hinge line stands just outside the widest place of the door's skin. Inner parts stay 3 to 5 cm away from the hinge edge |
| 13 of 14 parts "out of the picture" | Times of a walk run through all legs: leg 2 starts after leg 1 has ended, never at 0 |
| White glare on shiny parts or on the floor | Metal with roughness .25 to .5, no wavy surface picture on polished metal. Move the camera off the line to the sun |
| The side away from the sun was black | Turn the model (`yaw`) or keep the walk on the sunny side |
| Round metal looked cut in flats | 96 to 128 segments on shiny round things, a rounded profile, no hard edge where the real one is round |
| Three rings on a stone that no source shows | Nothing invented. If a source does not show it, it does not go on |
| A carved hollow read as a loose plate | Sloping walls, about 10 mm deep, light on one wall |
| A handset sat too high on its rests | Things lie IN their holder, not on its tips. Compare with a photograph |
| A chimney's foot showed through the open roof | Look at every part from behind and from below when it opens |
| The film died: model 1 cm over the ground, 12 cm in the pavement, camera through a wall | `M place` before every film |
| One of a real pair was judged as the whole | Say "one of two" in `what`, `type` and `facts` |
| A round without the line `- defects:` | Write that line at once, for every round |
| Random scribble as an engraving | Real patterns: symmetrical, following the rim |
| Milky glass that washes out what is behind it | Glass: opacity .03 to .06, weak reflections |
| Something from another time on a sign (a later quality mark) | Check every word and mark against the year |
| A shiny black car all in the shade | Demo views from the sunny side; pass `sun: [x, y, z]` to the stage |
| The judge calls a real thing wrong | Never change the real thing. Last sentence of the entry's `facts`: "Looks strange but is right: ..." with the reason; the judge reads it |
| The same small fault three times | Change the way it is built, don't turn the same screw again |

---

## 6. What Dio calls good

His hard rule, section 0 of `sz/ours/MODEL_STANDARD.md`: **every model is built whole, never one room, never a shell.**
- Every section has a whole inside: walls, floor, ceiling, its own light, at least six things.
- Everything a script could use works: each door, hatch, lid, window, wheel, lever, knob turns or slides on its real pivot, the way and as far as the real one does.
- An invented motion is as wrong as a missing one.
- No fake flat face: no picture of a door, no plane as a grille.
- Every loose thing in a big model must be usable on its own later. Give each its own node and name.
- New, 26 December: films will show insides (x-ray, cut open). Where a thing works by its inside, model the working parts and name them.

His words about bad ones: boxes, frames, still, not even close. **The bar is the corner grocery.** Rounded edges, worn paint, screws, seams, handles, labels, dust in the corners, things lying a little crooked.
No real brand, maker, hospital or person's name on a model. Invent one.

**His keywords are a menu. Take only what this model needs, and write in `rounds.md` which ones and where:**
procedural modeling, noise displacement, domain warping, fractal branching, instancing, batchedmesh, procedural architecture, procedural terrain, L-systems, wave function collapse, raymarched CSG booleans, destructible geometry fracture, PBR materials, weathering, ambient occlusion, GTAO, SSS micro-surface, subsurface scattering, translucency, parallax occlusion mapping, anisotropy, clearcoat, sheen, iridescence, dispersion, flakes texture, triplanar mapping, emissive lighting, volumetric light, global illumination, SSGI, physical sky atmosphere, rayleigh mie scattering, aerial perspective, shadow mapping, contact shadows, soft shadows, water shader, water refraction, caustics, gerstner waves, particle systems, wind simulation, curl noise, verlet integration, fur hair foliage, depth of field, cinematic DOF lens optics, bokeh, bloom, color grading, ACES AgX tone mapping, chromatic aberration, vignette, film grain, motion blur, skeletal morph procedural animation, GPU compute physics, audio-reactive FFT, performance GPU culling, LOD, frustum culling.
Every model has these: PBR materials, weathering, ambient occlusion, real size, whole inside, all parts that move. Camera, sky and picture keywords belong to the films, not to a model. The engine is three.js 0.170 with WebGL; node materials do not run.
