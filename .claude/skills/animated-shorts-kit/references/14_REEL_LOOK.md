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
| x-ray / hologram | cyan glowing ghost of the object over the normal scene | — | — | cyan emissive | (needs material swap) |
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
dashed route lines on maps, "+100" score pop text. Kit now (`kits/places/fx.tsx`): weather rain, snow, dust; point
emitters steam, smoke (black column), fire (yellow→red flames), sparks (thrown + falling), embers (rising glints) as a
place el `{"el": "fx", "kind": "fire", "x": .., "y": .., "z": .., "n": 1}` (n = density). Still open: explosion
fireball + shock ring, sound rings, speed lines, x-ray material, map route lines.

## 7. How to make a reel with the kit (all languages)
1. Plan `"style": "reel"` → no world ink, Blender library models shaded smooth (PBR-lite), things drawn by their
   Blender variant (`color` = variant word, see LIBRARY.md).
2. Build each place from library ids that share the beat's scene-type tag (LIBRARY.md "By scene type"): 1 hero model
   (vehicle/building) + 3-6 dressing models + nature backdrop; never mix snow and summer tags in one beat.
3. Light per beat from section 3; keep the light story simple (2-3 rigs per video).
4. Camera: long arcs and pushes, 0-12 hard cuts; at least one fly-through transition (`edit: "through"`).
5. Renderer: the Blender final (`studio.renderer: blender`) re-shades with `--shade toon` today; `--shade pbr` for reel
   videos is UNTESTED (see 08). Reel places: `reel_*` spots in places.json (set pieces built in).
