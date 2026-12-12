# 14 — The REEL look (2026-12 reference: 15 "3D story" reels, segmentzerostories)
Measured from 15 reels (53-71 s, 720x1280, 30 fps) the owner gave on 2026-12-05. Copy the LOOK and the GRAMMAR, never the
channel's name, watermark, "COMMENT ZERO" end card or its stories. Build it with: plan `"style": "reel"`
(`look/style.ts`), the Blender library (`library/assets/LIBRARY.md`, `blender/`), the light rigs and FX below.

## 1. What a reel is
- **2D drawn people in a lit 3D toy world.** People = the kit's card characters (stick limbs, big round heads, simple
  faces, brush outline). The world = smooth, bevelled, saturated toy models with soft real light: **no ink lines on
  the world** (only the people carry outlines). Props are chunky, rounded, clean, slightly glossy; metals have gold /
  steel highlights; glass and screens glow.
- **One topic, one hook, a micro-history story** (WW1/WW2, railways, space race, cities, AI, science) told in 55-70 s.
- **Captions**: 1-2 words at a time, white heavy rounded sans, thin dark outline + soft shadow, at ~68-70 % of the
  height, centred. The kit caption (R-rules in 13) already matches; keep it.
- **Finish**: bloom on lamps/screens/sun, soft depth of field (subject sharp, background melted), warm/cool split
  grade, gentle vignette, mild film grain, AO in corners and under objects, long soft sun shadows.

## 2. Camera grammar (measured)
- **Few hard cuts.** Hard cuts per reel: 0, 0, 1, 2, 2, 3, 4, 5, 11, 12, 17, 21, 22, 32, 46 (median shot by hard cuts
  ~10 s). The rest is ONE flowing camera that keeps moving: slow push-ins, orbit/arc around the subject, crane up/down,
  dolly along a train or a street, fly-over top-downs. Use `move: 'arc'`, `push`, long takes; edits as `through`
  (zoom-through / pass-through) and dissolves rather than hard cuts.
- **Signature transitions**: fly the camera INTO a screen / porthole / phone / window / map and come out in the next
  scene (v02 phone, v03 golden ring, v09 porthole); whip-pan blur; dollhouse cut-away (a building sliced open, rooms
  stacked, v01); x-ray / hologram view of a machine (cyan ghost, v11 v12); top-down map or blueprint insert with an
  animated dashed route; a measuring tape / labels that stretch across the world (v10 "0.9 MILE").
- **Shot sizes**: wide establishing from a high angle (30-60 deg), then medium two-shots of people at eye level, close
  inserts of the object the line names (top-down for props on a table), low hero angle under vehicles.
- **POV hand**: a white rubber-hose glove hand + coloured sleeve holding a phone / object toward camera (v02 v13).

## 3. Scene types and their light (variants to build as presets)
| scene type | sky / key | fill / ambient | fog / atmosphere | grade | kit rig now |
|---|---|---|---|---|---|
| bright day, town/countryside | clear blue sky, white clouds; warm sun 35-50 deg, soft shadows | sky blue | light haze far | warm mids, cyan sky | `day` |
| golden hour | low orange sun 10-20 deg, long shadows, rim light | warm | warm haze, sun rays | orange/teal | `golden` |
| pink/purple dusk | sun gone, pink-violet sky gradient | cool violet | violet haze | magenta | `dusk` / `sunset` |
| snow day | white-blue sky, cool sun, bright snow bounce | strong cool | light snowfall FX | cyan-white, low sat | `snow_day` (+ weather `snow`) |
| snow dusk / moonlight | deep blue sky, big moon, warm campfire / window pools | blue | snowfall, breath | blue + orange practicals | `moon_snow` |
| city night | dark navy sky, lit windows grid, street lamps, neon signs | blue | light fog | blue/orange | `neon_night` / `night` |
| warm interior (cabin, lab, office) | warm lamp / window shaft, dust glints | warm bounce | dust FX | amber | `interior` / `candle` / `workshop` |
| clean white tech / server room | white overhead strips, cool LEDs | white | none | neutral cool | `tech_white` |
| neon arcade / dark game room | dark purple room, glowing screens | purple | none | purple/pink | `neon_night` indoors |
| fire / explosion / burning | orange fire light, black smoke columns, embers | red-orange | smoke | orange, high contrast | `fire` + fire/smoke FX |
| storm / rain | grey sky, flat light, wet ground | grey | rain FX | desaturated | `storm` |
| space | black/blue space, earth glow, hard sun | none | stars | blue | `space` |
| x-ray / hologram | cyan glowing ghost of the object over the normal scene | — | — | cyan emissive | `<Ghost>` (fx_more, §6) |
| blueprint / map insert | flat lit paper or blue blueprint, top-down | flat | none | paper warm / blue | card insert (2D) |

## 4. World and props seen (the library covers these; ids in LIBRARY.md)
Railways (4-4-0 engines teal/red/green/black-snow, tenders, wooden coaches, tracks, signals, stations, coal), WW1 planes
(red triplane, biplanes with roundels), WW2 (grey/green/camo tanks, field guns, anti-tank hedgehogs, barbed wire,
sentry boxes, border barriers, flags, POW barracks, watchtowers, crates "PARCEL"), winter war (snowy pines, log cabin,
red wooden house, ushanka/fur hats, rifles, campfire, sledge), Dutch town (brick gable houses, town hall clock tower,
supermarket, cars, bus, bicycles, bollards), harbour/sea (rowboats, fishing boats, grey warships, buoys, pier),
space (round capsule, rocket, helicopter, snow landing), science lab (bottle shelves, jars, blackboard), AI/tech
(server racks with LEDs, wall terminal screen, big red lever, plug socket, arcade cabinet, boat race pool),
nature (pines plain/snow, round/autumn trees, birch, bushes, rocks, mounds, mountains, clouds, grass, flowers).

## 5. Characters seen (card designs to add; one shared body design, costume = clothes + hat + prop)
WW2 soldier (steel helmet grey / green), Soviet soldier (ushanka with star), Finnish sniper (white fur hat, white
smock), officer (peaked cap, monocle, medals), pilot (leather cap + goggles, scarf), tank crew (black beret / padded
helmet), POW (blue jacket, cap), guard (field cap), astronaut (white suit, round helmet), Soviet official, scientist
(lab coat, round glasses), train driver (striped cap, overalls), conductor, rich industrialist (top hat), granny
(purple cardigan, grey bun), kid (beanie), Dutch commuter (bike), engineer (hard hat), fisherman, sailor, nurse, robot
AI (white capsule body, glowing blue round head). Expressions: big-eye shock with sweat drop, smug half-lid, wide
grin, teeth-gritting fear, sleepy z-z-z, crying. Actions: point, shout, run, salute, ride on a vehicle, lean out of a
cab, shovel, carry crate, vault (gymnast), crawl in tunnel, hide in snow, aim rifle, wave, facepalm.
Status: the kit has 107 card characters and 21 hat kinds. The reel hats are drawn (`chars/card/parts.ts` reelHat:
helmet, padded, ushanka, furhat, peaked, pilot, engineer, beanie, astronaut) and cast as `ww2_soldier`,
`ww2_soldier_green`, `tank_crew`, `officer`, `soviet_soldier`, `finn_sniper`, `pilot`, `train_driver`, `conductor`,
`pow`, `camp_guard`, `astronaut`, `kid_beanie` (CHARACTERS.md; roles.json maps "soldier", "tank crew", "officer",
"pilot", "astronaut", "train driver"... to them). Granny = `grandma`, scientist = `scientist`. Still missing: the robot
AI (glowing round head) and a black tank beret: use the nearest look and say it through props and colour.

## 6. VFX seen (presets to have)
Steam/smoke plumes from stacks, black smoke columns from fires, fire + embers, explosion fireball + debris + shock
ring, sparks (wheels on rails), snow spray / falling snow, dust kicked by vehicles, sound rings (white concentric
rings from a noise), speed lines / motion blur, glints on gold, x-ray cyan ghost, glowing hologram arrows ("pushes"),
dashed route lines on maps, "+100" score pop text. Kit now (`kits/places/fx.tsx` GPU points + `kits/places/fx_more.tsx`
shapes; every one is a pure function of the frame `f`, so any frame renders alone; all skip world ink and the Blender export):
- **Weather** (points, wrap round the camera): `rain`, `snow`, `dust` (warm-room glints).
- **Point emitters**, place el `{"el": "fx", "kind": .., "x", "y", "z", "n": 1}` (place space, `n` = density) or story
  `<Fx kind=.. f={f} origin=[x, y, z] density? seed? />`: `steam` (white puffs), `smoke` (dark lit billow column; place el
  extras `"h": 6, "w": 1, "color", "color2"`; story `<SmokeColumn f origin height=6 width=1 wind=[0.5,0,0.1] color color2
  life=5 density />`), `fire` (yellow→red),
  `sparks` (thrown + falling), `embers` (rising glints). Put `fire` + `smoke` + `embers` at one point for a burning wreck.
- **`explosion`** (place el `{"el": "fx", "kind": "explosion", "x", "y": 0, "z", "s": 1, "at": 0.5, "every": 0}`: blast
  at `at` s, repeats every `every` s; story `<Explosion f origin start={frame} scale=1 seed ground=0 debris=14 light />`,
  lasts `EXPLOSION_SECONDS` 4.4 s): white-hot fireball → orange → dark smoke billow rising over ~1.5 s, 14 tumbling debris
  chunks on gravity (5 trail smoke), a ground dust ring and flat shock ring (when the blast is near the ground), a quick
  air-shock ring, a flash glow + an orange point light. `scale` 1 = car-sized (~6 m of smoke); 0.4 for a shell hit.
  Pair it with a camera `KICK` / `FLASH` in takes.ts for the hit.
- **`rings`** = sound rings (place el `{"el": "fx", "kind": "rings", "x", "y": 1, "z", "s": 1.2, "every": 0.42, "arc": 1,
  "dir": 0, "color": "#ffffff"}`; story `<SoundRings f origin start scale every count life width=0.1 arc dir opacity front />`):
  white rings growing from a point and fading, facing the camera, drawn over the scene (`front`). `scale` = outer radius
  (m); `arc` < 1 = only the part of the circle toward screen angle `dir` (rad, 0 = right): a shout to one side.
  Put the origin at the bell / mouth / machine, beside a face, not on it.
- **Speed**: `<SpeedStreaks f origin dir n=18 len=3.5 radius=0.9 width=0.07 speed=1.7 color opacity />` = white streaks
  trailing behind a moving object (origin = its centre this frame, dir = travel); `<SpeedLines f strength=0..1 n=90
  center=[0,0] inner=0.55 step=2 />` = radial anime lines over the whole frame (screen space, new pattern every `step`
  frames); fade `strength` in and out round the beat.
- **X-ray / hologram**: `<Ghost name="blend/tank_panzer_grey" p ry s f mode="xray"|"holo" color="#3ee6ff" edges over glow />`
  draws a library model as a cyan ghost with fresnel rim, edge lines and rising scanlines. `xray` = see-through (inner
  parts show, additive); `holo` = front surface only (v12 "pushes" look, reads best); `over` = drawn over everything
  (the ghost shows through the real model / walls). Draw it INSTEAD of the `<Model>` for the x-ray beat.
- **Map route**: `<RouteLine pts=[[x,y,z],..] f start dur=60 color="#d8322a" width=0.12 dash=0.5 gap=0.45 smooth dot end="x" />`
  = a dashed line along the points (on a map lying flat, y = map top) that draws itself over `dur` frames with a dot at
  its head, then pops an X at the end (v09 "386 KM"). Map paper itself = a textured plane (e.g. `canvasTex`).
Still open: "+100" score pop text, glints on gold, hologram arrows, snow spray / vehicle dust (use `smoke` with a light
grey `color`, small `h` for now).

## 7. How to make a reel with the kit (all languages)
1. Plan `"style": "reel"` → no world ink, Blender library models shaded smooth (PBR-lite), things drawn by their
   Blender variant (`color` = variant word, see LIBRARY.md).
2. Build each place from library ids that share the beat's scene-type tag (LIBRARY.md "By scene type"): 1 hero model
   (vehicle/building) + 3-6 dressing models + nature backdrop; never mix snow and summer tags in one beat.
3. Light per beat from section 3; keep the light story simple (2-3 rigs per video).
4. Camera: long arcs and pushes, 0-12 hard cuts; at least one fly-through transition (`edit: "through"`).
5. Renderer: the Blender final (`studio.renderer: blender`) shades reel plans `pbr` + their HDRI (the dump says
   `style`; tested 2026-12-08, see 08), kit plans toon. Reel places: `reel_*` spots in places.json (set pieces built in).

<!-- reel_spec:begin (generated by reel_spec.py build) -->
## 9. Reel numbers (measured, 15 reels; generated: never edit by hand)
Each cell: p10 / median / p90 across the reels' segments (or whole reels), each value with the reel@seconds it
came from. Specs: `reference/reels/<id>_<topic>/spec.json`; machine copy: `library/style_spec.json`
"reels_2026_12". Score a still of ours against them: `code/src/engine/tools/compare_ref.py` (0-100).

| look (segment middle frames, picture rows, 540 px) | p10 / median / p90 |
|---|---|
| luma_mean | 67.7 (v04@36.3) / 121.6 (v13@33.22) / 181.3 (v01@24.13) |
| luma_contrast_std | 32.0 (v08@49.43) / 52.2 (v13@55.82) / 73.9 (v09@27.85) |
| sat_mean | 0.211 (v10@36.93) / 0.388 (v04@9.47) / 0.626 (v15@8.32) |
| value_mean | 0.39 (v02@48.88) / 0.572 (v04@17.43) / 0.812 (v03@14.5) |
| cct_k | 3356 (v05@39.13) / 5581 (v11@6.07) / 12563 (v12@46.67) |
| warm_cool | -0.191 (v06@23.17) / 0.039 (v04@49.82) / 0.297 (v15@4.68) |
| edge_density | 0.01 (v08@39.03) / 0.042 (v04@24.52) / 0.084 (v06@38.1) |
| sharpness | 58.9 (v06@63.15) / 283.8 (v07@13.68) / 755.9 (v07@21.27) |
| dof_ratio | 0.32 (v09@25.85) / 1.75 (v15@23.58) / 7.89 (v11@43.05) |
| highlight_frac | 0.0 (v10@21.27) / 0.003 (v04@52.12) / 0.051 (v15@10.78) |
| vignette | 0.528 (v03@35.18) / 0.938 (v10@31.7) / 1.531 (v02@3.7) |
| haze | 0.524 (v13@15.87) / 0.901 (v14@13.77) / 1.17 (v10@28.55) |

| edit / camera / audio (whole reels) | p10 / median / p90 |
|---|---|
| edit.median_shot_s | 1.13 (v02@0-63.12) / 2.37 (v14@0-55.21) / 4.92 (v10@0-68.39) |
| edit.cuts_per_10s | 0.0 (v07@0-59.65) / 1.18 (v08@0-59.31) / 4.98 (v09@0-60.25) |
| edit.shots | 6 (v10@0-68.39) / 19 (v05@0-53.42) / 35 (v15@0-60.23) |
| edit.ffmpeg_scene_changes_04 | 0 (v10@0-68.39) / 4 (v08@0-59.31) / 31 (v09@0-60.25) |
| edit.seen_edits | 3 (v10@0-68.39) / 12 (v08@0-59.31) / 29 (v15@0-60.23) |
| edit.seen_edits_per_10s | 0.44 (v10@0-68.39) / 2.02 (v08@0-59.31) / 4.81 (v15@0-60.23) |
| edit.seen_relights | 0 (v08@0-59.31) / 1 (v03@0-59.86) / 4 (v14@0-55.21) |
| camera.median_pct_w_s | 11.6 (v06@0-71.27) / 19.1 (v05@0-53.42) / 45.3 (v03@0-59.86) |
| camera.moving_gt10pct_share | 0.52 (v06@0-71.27) / 0.71 (v05@0-53.42) / 0.81 (v03@0-59.86) |
| camera.fast_gt60pct_share | 0.18 (v05@0-53.42) / 0.25 (v12@0-64.2) / 0.43 (v03@0-59.86) |
| audio.lra_lu | 1.4 (v11@0-61.82) / 1.9 (v10@0-68.39) / 2.1 (v09@0-60.25) |
| audio.integrated_lufs | -14.2 (v03@0-59.86) / -14.1 (v06@0-71.27) / -14.1 (v14@0-55.21) |
| audio.onsets_per_s | 5.26 (v04@0-57.17) / 5.54 (v02@0-63.12) / 6.15 (v08@0-59.31) |

| shares of segments (seen) | |
|---|---|
| shot_size | ECU 2%, CU 14%, MCU 3%, MS 30%, MFS 6%, FS 8%, WS 33%, EWS 4% |
| angle | dutch 1%, eye 54%, high 19%, low 19%, top 8%, worm 1% |
| dof | deep 28%, medium 50%, shallow 22% |
| transition | continuous 26%, cut 37%, dissolve 12%, flash 5%, match 1%, relight 7%, start 4%, through 4%, whip 4%, zoom_cut 0% |
| lens mm (estimated) | 28 (v02@22.05) / 35 (v05@42.8) / 50 (v04@33.52) |
| model height / nearest person | 0.4 (v01@48.7) / 1.27 (v06@38.1) / 3.3 (v11@10.07) |
<!-- reel_spec:end -->
