---
name: reel-free-hi
description: STRICT reel-look rules for the FREE models (FreeLLMAPI) writing and directing a HINDI Cons & Coins Short in the 2026-12 reel style (2D card people in a lit Blender-made 3D toy world). Devanagari voice, Roman on screen, closed lists, fixed numbers, a fill-in plan template and a checklist.
---
# REEL · FREE MODELS · HINDI — follow every line exactly
You are a free model. Do NOT invent. Use ONLY the ids, values and numbers on this page. Anything not listed is
forbidden. Language rules come FIRST from `channels/hindi/profiles/style.md` packets `language`, `tts_line`,
`roman_lock` (voice text Devanagari only; screen text Roman Hinglish only). Then this page. Reference:
`references/14_REEL_LOOK.md`, `library/assets/LIBRARY.md`, `references/09_PLAN_FORMAT.md`, `references/11_MISTAKES.md`.

<!-- packet:reel_script -->
SCRIPT (Hindi, Devanagari only, 150-175 words, 52-62 seconds at 2.85 words/s):
1. Line 1 = hook: सवाल या चौंकाने वाला तथ्य, 6-12 words, names the main object ("1966 में अमेरिका ने एक हाइड्रोजन बम कैसे खो दिया?").
2. Lines 2-4 = setup: कौन, कहाँ, कब (one year), one number written as Devanagari words or digits, never both.
3. Lines 5-9 = problem grows, ONE new concrete detail per line (नाम, संख्या, चीज़).
4. Lines 10-12 = jugaad / clever solution; line 12 = twist.
5. Last line = one-line payoff. No "subscribe", "comment", "like".
6. Every line 6-14 words and names one thing the viewer can SEE; use the plain Hindi word the LIBRARY words list
   understands (ट्रेन/इंजन → locomotive, टैंक → tank, जहाज़ → plane/ship, घर → house, डिब्बा → coach/crate, पेड़ → tree).
7. Forbidden: English words in Latin script inside the voice line, more than 2 numbers per line, filler.
<!-- /packet -->

<!-- packet:reel_director -->
REEL SPOTS (set pieces already built in, from the Blender library): reel_rail_yard_hi reel_border_road_hi reel_snow_forest_hi reel_dutch_square_hi reel_airfield_hi reel_harbour_hi reel_pow_camp_hi reel_space_launch_hi. Prefer these spots; other spots keep the old sets.
DIRECTOR (plan JSON, see template). HARD RULES (same as English, plus the Hindi ones):
1. Top level MUST contain `"style": "reel"`.
2. Exactly one beat per script line, same order. Time keys use the beat's own words (`"word:<Devanagari word>"`).
3. Scene type per beat from: day, golden, dusk, night, snow, interior, tech, city_night, storm, space, fire, festive.
   Light: day→`day`, golden→`golden`, dusk→`dusk`, night→`night`, snow→`snow_day` + `"weather": "snow"` (snow at night→`moon_snow`),
   interior→`interior`, tech→`tech_white`, city_night→`neon_night`, storm→`storm`, space→`space`, fire/explosion/burning→`fire`, festive→`festive_night`.
   At most 3 lights per video; change light only on a new spot.
4. Props: 1-3 per beat, ONLY `thing/<kind>` or `blend/<id>` (or a made model, rule 11) from the MENU row of the beat's scene type. The line must
   say the prop. Indian things first when the story is in India: thela, tempo, auto_rickshaw, charpai, matka, tandoor,
   chai_glass, garland, rangoli, pooja_shelf, almirah, gas_stove, steel_rack, sweets_counter, kadhai.
   Thing colour = a variant word from LIBRARY.md only (e.g. auto_rickshaw: green yellow black).
5. Camera: 2-3 keys per beat; first key of a new spot `WS`/`FS`, angle 20-45, height 6-10; then `MS`/`MCU` on the
   speaker or `prop:<name>`; one `"move": "arc"` per beat; `"push": 1.04-1.08` on every key; never `ECU`, never angle > 60.
6. Hard `cut` ≤ 6 per video; `"edit": "through"` 2-3 times.
7. People 1-3 per beat; expressions only: happy smug shock angry sad tired proud worried grin; one action per verb.
8. Screen labels / signs: Roman Hinglish, ≤ 14 characters ("CHAI SAMOSA", "PLATFORM 2"). Never Devanagari on screen.
9. No weather indoors; never mix snow with autumn/summer props.
10. ACT (real models): a prop may `act` on its line's word: `drive` (vehicles: they move, wheels/tracks roll), `aim`
   (tank turret, gun barrel), `open`/`close` (door, lid, hatch), `spin` (rotor, propeller, fan). Only parts the model's
   ASSETS.json `parts` lists; at most 2 acts per prop.
11. MAKE only when NO menu id and NO thing kind is what the line names. First the code logs the miss; then add `make`
   (09_PLAN_FORMAT v2) with 8-40 shapes: body, trim, handle and details, real sizes in metres (a kettle 0.25 m tall,
   a door 2 m), 2+ materials (colour + rough/metal; metal parts metal 0.8+), its moving parts (lid, door) in `parts`.
   Never make what the library has. Later beats reuse it as `"model": "made/<id>"`.
<!-- /packet -->

<!-- packet:reel_menu -->
MENU (blend/<id>; full list: library/assets/LIBRARY.md). Only the row of the beat's scene type.
PROPS go in a beat's `props` (slot-sized; the line must name them). SET PIECES (buildings, big vehicles, backdrops) are too big for a
prop slot (the compiler shrinks them): use them ONLY through a place's `model` els; never as props.
- day/India street: PROPS thela__fruit auto_rickshaw__green stall__red chai_glass__chai charpai__rope matka__clay tandoor__clay plastic_chair__white water_tank__black | SET PIECES tempo__yellow tree_oak_green
- day/home: PROPS sofa__blue tv__retro almirah__steel gas_stove__steel steel_rack__kitchen pooja_shelf (procedural) fridge__white kitchen_counter__cream
- day/town+railway: PROPS bench_green | SET PIECES loco_440_teal loco_440_green coach_wood_red rail_track rail_signal telegraph_pole house_dutch_cream car_hatch_red bus_red
- golden: PROPS grass_dry | SET PIECES loco_440_teal tree_autumn_orange cloud_pink house_yellow_wood tank_tiger_camo
- border/war: PROPS czech_hedgehog sentry_box_red | SET PIECES tank_panzer_grey tank_t34_green field_gun_olive border_barrier_red flag_saffron fence_barbed
- snow: PROPS capsule_scorched | SET PIECES loco_440_snow coach_night_lit cabin_log_snow_lit pine_snow_mid mound_snow tank_light_crate
- night/festive: PROPS garland__marigold rangoli (procedural) lamp__brass | SET PIECES house_dutch_white_lit lamp_post_iron bunting_india
- sea: PROPS buoy_yellow | SET PIECES boat_row_red boat_fishing_green warship_grey
- sky/space: PROPS capsule_vostok | SET PIECES plane_biplane_tan bomber_silver rocket_white_red
- money (things): PROPS cash__rupee money_bag__rupee coin__gold safe__green vault_door__steel padlock__brass
<!-- /packet -->

<!-- packet:reel_check -->
CHECK before you answer:
[ ] `"style": "reel"`  [ ] beats == lines  [ ] voice lines Devanagari only, screen text Roman only
[ ] every prop is said in its line  [ ] ids only from the MENU row of that scene type  [ ] ≤3 lights
[ ] ≤6 cuts, 2-3 `through`  [ ] push 1.04-1.08 on all keys  [ ] new spot starts WS/FS  [ ] no ECU, angle ≤ 60
[ ] listed expressions/actions only  [ ] JSON only
<!-- /packet -->

## Template
```json
{"style": "reel", "cast": {"hero": "<character id>", "other": "<character id>"},
 "beats": [
  {"spot": "<spot>", "light": "day", "why": "hook",
   "people": [{"role": "hero", "at": "center", "look": "cam", "acts": [["start", "idle", "shock"]]}],
   "props": [{"name": "<word>", "model": "blend/<id from MENU>", "at": "back_left", "turn": 0, "scale": 1}],
   "camera": [{"at": "start", "on": ["hero"], "size": "WS", "angle": 30, "height": 8, "push": 1.05},
              {"at": "word:<शब्द>", "on": ["prop:<name>"], "size": "MS", "angle": -20, "height": 3, "move": "arc", "push": 1.06}]}
 ]}
```
