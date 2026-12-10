---
name: reel-free-en
description: STRICT reel-look rules for the FREE models (FreeLLMAPI) writing and directing an ENGLISH Cons & Coins Short in the 2026-12 reel style (2D card people in a lit Blender-made 3D toy world). Closed lists, fixed numbers, a fill-in plan template and a checklist. Used when brain.py falls back from Claude to the free models.
---
# REEL · FREE MODELS · ENGLISH — follow every line exactly
You are a free model. Do NOT invent. Use ONLY the ids, values and numbers on this page. Anything not listed is
forbidden. When unsure, choose the FIRST allowed option. Reference: `references/14_REEL_LOOK.md`,
`library/assets/LIBRARY.md`, plan format `references/09_PLAN_FORMAT.md`, mistakes `references/11_MISTAKES.md`.

<!-- packet:reel_script -->
SCRIPT (English, 130-160 words, 52-62 seconds):
1. Line 1 = hook question or shocking fact, 6-12 words, names the main object ("How do you LOSE a hydrogen bomb?").
2. Lines 2-4 = setup: who, where, when (one year or decade), one number.
3. Lines 5-9 = the problem gets worse, each line ONE new concrete detail (a name, a number, an object).
4. Lines 10-12 = the clever / absurd solution; line 12 = the twist.
5. Last line = a one-line payoff that makes you want to rewatch. No "subscribe", no "comment".
6. Every line 6-14 words. Every line names something the viewer can SEE (an object from LIBRARY.md words).
7. Forbidden: lists of dates, "in conclusion", rhetorical filler ("you won't believe"), more than 2 numbers per line.
<!-- /packet -->

<!-- packet:reel_director -->
REEL SPOTS (set pieces already built in, from the Blender library): reel_rail_yard reel_border_road reel_snow_forest reel_dutch_square reel_airfield reel_harbour reel_pow_camp reel_space_launch. Prefer these spots; other spots keep the old sets.
DIRECTOR (plan JSON, see template). HARD RULES:
1. Top level MUST contain `"style": "reel"`.
2. Exactly one beat per script line, same order.
3. Each beat picks ONE scene type from: day, golden, dusk, night, snow, interior, tech, city_night, storm, space, fire.
   Light per scene type: day→`day`, golden→`golden`, dusk→`dusk`, night→`night`, snow→`snow_day` + `"weather": "snow"` (snow at night→`moon_snow`),
   interior→`interior`, tech→`tech_white`, city_night→`neon_night`, storm→`storm`, space→`space`, fire/explosion/burning→`fire`.
   At most 3 different lights per video. Change light only on a new spot.
4. Props: 1-3 per beat. Use ONLY `thing/<kind>` (things.json) or `blend/<id>` from the MENU below (or a made model, rule 11) whose tags include
   the beat's scene type. The beat's line MUST say the prop's word (locomotive, tank, plane, car, house, crate…).
   A `thing` with a colour: use only the variant words listed in LIBRARY.md for that kind (e.g. drum: red blue rust green).
5. Camera: 2-3 keys per beat. First key of a new spot: size `WS` or `FS`, angle 20-45, height 6-10.
   Then `MS`/`MCU` on the speaker or `prop:<name>` on the named object. Use `"move": "arc"` on 1 key per beat and
   `"push": 1.04-1.08` on every key. Never `ECU`. Never angle beyond ±60.
6. Edits: hard `cut` at most 6 times per video. Use `"edit": "through"` 2-3 times (into a screen, window or map).
7. People: 1-3 per beat. Expressions only: happy smug shock angry sad tired proud worried grin. Every beat has at
   least one action that matches its verb (point, cheer, run=walk, shout=talk, think, present, eureka, lie).
8. No weather indoors. Snow only with snow-tagged props. Never mix snow and autumn/summer props in one beat.
9. SFX: max 1 per beat, from: whoosh pop thud boom ding step sting.
10. ACT (real models): a prop may `act` on its line's word: `drive` (vehicles: they move, wheels/tracks roll), `aim`
   (tank turret, gun barrel), `open`/`close` (door, lid, hatch), `spin` (rotor, propeller, fan). Only parts the model's
   ASSETS.json `parts` lists; at most 2 acts per prop.
11. MAKE only when NO menu id and NO thing kind is what the line names. First the code logs the miss; then add `make`
   (09_PLAN_FORMAT v2) with 8-40 shapes: body, trim, handle and details, real sizes in metres (a kettle 0.25 m tall,
   a door 2 m), 2+ materials (colour + rough/metal; metal parts metal 0.8+), its moving parts (lid, door) in `parts`.
   Never make what the library has. Later beats reuse it as `"model": "made/<id>"`.
<!-- /packet -->

<!-- packet:reel_menu -->
MENU (blend/<id>; full list + sizes: library/assets/LIBRARY.md). Pick from the row of the beat's scene type only.
PROPS go in a beat's `props` (slot-sized; the line must name them). SET PIECES (buildings, big vehicles, backdrops) are too big for a
prop slot (the compiler shrinks them): use them ONLY through a place's `model` els; never as props.
- day/town: PROPS bike_basket bench_wood | SET PIECES house_dutch_brick house_dutch_cream town_hall_brick supermarket_red car_hatch_red car_hatch_teal bus_red tree_oak_green lamp_post_green
- day/countryside+railway: PROPS grass_flowers | SET PIECES loco_440_teal loco_440_green tender_teal coach_wood_red rail_track telegraph_pole house_red_wood fence_rail_wood tree_oak_dark mountain_green
- golden: PROPS grass_dry | SET PIECES loco_440_teal tank_tiger_camo tree_autumn_orange tree_autumn_yellow cloud_pink house_yellow_wood
- border/WW2 day: PROPS czech_hedgehog sentry_box_czech | SET PIECES tank_panzer_grey tank_t34_green field_gun_grey border_barrier_red flag_czech fence_barbed telegraph_pole tree_autumn_orange
- camp: PROPS crates__parcel | SET PIECES barracks_wood watchtower_wood fence_barbed tree_birch pine_mid mound_dirt
- snow: PROPS rock_snow capsule_scorched | SET PIECES loco_440_snow tender_snow rail_track_snow cabin_log_snow_lit house_red_wood_snow pine_snow_mid pine_snow_tall tank_light_crate mound_snow mountain_winter heli_red_white
- night/dusk: PROPS - | SET PIECES house_dutch_white_lit town_hall_night coach_night_lit lamp_post_iron watchtower_lamp cabin_log_snow_lit car_police car_taxi_yellow
- sea/harbour: PROPS buoy_red | SET PIECES boat_row_white boat_fishing_blue warship_grey
- sky: PROPS - | SET PIECES plane_triplane_red plane_biplane_green plane_biplane_tan bomber_silver cloud_white
- space: PROPS capsule_vostok | SET PIECES rocket_white_red
- interior (things): PROPS table desk bookshelf sofa fridge kitchen_counter safe tv shelf lamp crates sacks drum
<!-- /packet -->

<!-- packet:reel_check -->
CHECK before you answer (fix, then answer):
[ ] `"style": "reel"` present  [ ] beats == script lines  [ ] every prop word is in its beat's line
[ ] every blend id is in the MENU row of that beat's scene type  [ ] ≤3 lights  [ ] ≤6 hard cuts, 2-3 `through`
[ ] every key has push 1.04-1.08  [ ] first key of each new spot is WS/FS  [ ] no ECU, no angle > 60
[ ] no snow indoors, no snow + autumn mix  [ ] only listed expressions and actions  [ ] JSON only, no prose
<!-- /packet -->

## Template (fill the <...>)
```json
{"style": "reel", "cast": {"hero": "<character id>", "other": "<character id>"},
 "beats": [
  {"spot": "<spot>", "light": "<light from rule 3>", "why": "hook",
   "people": [{"role": "hero", "at": "center", "look": "cam", "acts": [["start", "idle", "shock"]]}],
   "props": [{"name": "<word said in the line>", "model": "blend/<id from MENU>", "at": "back_left", "turn": 0, "scale": 1}],
   "camera": [{"at": "start", "on": ["hero"], "size": "WS", "angle": 30, "height": 8, "push": 1.05},
              {"at": "word:<word>", "on": ["prop:<name>"], "size": "MS", "angle": -20, "height": 3, "move": "arc", "push": 1.06}]}
 ]}
```
