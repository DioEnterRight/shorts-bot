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
   The camera goes with the action (a goal, not a quota): mix these ready keys for THIS story, bold where something happens, quiet where that is stronger.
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

## Segment Zero steps (1f): STRICT rules for the free models
<!-- packet:sz_steps -->
SEGMENT ZERO STEPS (every video 45 s). Do them in this order. Never skip one. Never start the next step before the director says "pass".
0. Read `sz/ours/MISTAKES.md`. Every line there is a mistake you must not make.
1. script: lines.json + design.md + voice + timeline.json (rules: packet sz_script; copy a template from sz_templates).
2. look frame: copy the closest look_pack frame's light state and palette. Do not invent a new look.
3. rough: animatic at s=.6. Fix every stagecheck finding before anything else.
4. mid: preview at s=1 and the hook at final quality. lookcheck must pass.
5. final: full render, sound, thumbnail, UPLOAD.md, meta.json.
After the script and the look frame the director answers pass, fix or reject. "fix" = change ONLY the named things, then ask
again (at most 3 times).
ONE rough, ONE mid, ONE final. Never draw a stage a second time. The judge reads each one once and names all faults.
- before the rough: run every check that draws no film, look at a few stills, repair.
- a fault of the rough: repair it in the mid. A fault of the mid: repair it in the final. Look at a still of that second, not at a new film.
- a real fault of the final: draw only those seconds again.
- a film judge watches every second in motion: turning heads, hands, edges, flicker, light, captions, sound. One weak list per film.
- final = the weak list is empty. "Still weak" beside a finished film is not allowed.
A final that is not "pass", or a named fault that nobody has called gone, is never posted.
<!-- /packet -->

<!-- packet:sz_script -->
SZ SCRIPT (English). Follow every rule exactly:
1. 45 seconds at 230-250 words a minute: 172-188 words. 11-15 lines. Each line 6-20 words.
2. Line 1 = the hook: the main object doing the strange thing. Never start with a year, "In", "Did you know" or a question.
3. No years, no dates, no personal names in the voice. Put them on a sign or in the description.
4. Every line gets "shows": 1-3 object or figure names that are on screen while the line is said.
5. "plant": {line, object} in lines 2-5. "twist": a line at 60-80 % of the script. "payoff": {line, object} = the last or
   second-to-last line, with the SAME object as the plant.
6. "models": one entry for EVERY vehicle, machine and building: {"what", "kind", "traction", "year", "region", "module"}.
   Take kind, traction, year and region from the sources, never from the catalog. module = a catalog id only if
   lib/en/INDEX.json has the same kind, traction and region and an era that holds the year; else "build".
7. Facts: only what 2 sources say. Write the 2 source names in design.md.
8. Forbidden: filler ("amazing", "incredible"), calls to action, [tags], numbers in more than 2 lines.
CHECK before you answer: [ ] 172-188 words [ ] line 1 no year/"In"/question [ ] every line has shows
[ ] plant in lines 2-5, same object in payoff [ ] twist at 60-80 % [ ] every vehicle/machine/building in "models"
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM, STRICT (look, rough, mid, final). Use ONLY catalog modules (sz-visual CATALOG.md) or a copy of the closest one.
1. Every prop that moves: ST.track(ctx, obj, keys, { grip }). grip 'sides' = a box or crate in both hands ({t, by: puppet};
   across 'short' when the taker stands at 90 deg to the giver); 'round' = a sack, ball or barrel, both hands at its widest;
   'handle' = one hand at a handle or neck ({t, hand: [puppet, side]}, origin at the handle). A hand is ON the prop: never a palm
   inside it, never a gap, never a hand that jumps to another face. Never set a prop's position or visible in view. ST.camSide.
2. Every sitter: ST.sitOn(G, seat, yaw) on a real chair, stool, bench, crate or sack. Never R6.sit.
3. Everyone at a place is seen in the first 1.5 s of the place (one wide look, or the camera goes past them), or walks in. Never show people by a cut.
4. One camera that TRAVELS, no cut inside a place. A hard cut only when the place or the time changes. At most 2 cuts in the film.
   The camera goes with the action. A goal, not a quota: mix the ready moves (the look plan, `ride(base, beats)` in lib/camera_ride.js), invent one
   where the story needs it, stay quiet where that is stronger. A moment the owner loves (an example, no pattern): the hand, then along with
   the struck piece to where it goes. People stand where they would really be, each at their own work. camera.json is your own plan, if it helps.
5. A thing leaves a container only through a door or hatch that opens first (ST.doorGate).
6. The model on screen must match "models" (kind, traction, era, region). If it does not, build the right one.
7. Every line's "shows" objects are in frame on its words.
<!-- /packet -->

<!-- packet:sz_sound -->
SZ SOUND, STRICT. Do these in order. Do not invent file names or levels.
0. The words pass first (`python -m pipeline.director words <ep>`). No voice line before that.
1. `python -m pipeline.sz_voice <ep>` -> audio/vo.wav + timeline.json (Zonos3-Mini stock voice, then edge-tts, then Kokoro). Never edit vo.wav. Never clone a real person.
2. `python -m pipeline.sz_sound plan <ep> --work free` -> sound_plan.json, music_plan.json, a draft events.json. Keep the track it chose: it fits the
   mood and none of the last ten films had it. If it says no track fits, run it with --again.
3. lines.json must name "key_word" (the index of the hook's most important word), "twist" and, for a line at a new place, "place": one of amb_street
   amb_market amb_harbour amb_night amb_rain amb_birds amb_factory amb_station amb_kitchen amb_room amb_wind.
4. Read events.json line by line next to the picture. Delete a cue when nothing on screen makes that sound. Add a cue when a hand, foot or prop
   touches something and there is no cue. Form: {"i": word index, "dt": seconds after that word starts, "sfx": a name in library/SOUND_INDEX.json,
   "db": -9 (close, heavy) to -17 (small, far), "kind": "hit" | "whoosh" | "riser" | "bed", "event": "what the viewer sees"}.
5. rough: `sz_sound mix <ep> --stage rough`; mid: `--stage mid` and `--stage final --hook`; final: `--stage final --hear`.
6. A line that says FAIL names its fix. Do only that fix and mix again. Never change a limit, never hide a cue in "ambience".
CHECK: [ ] a sound on every visible contact [ ] no sound without a cause on screen [ ] no file twice [ ] every mix line says ok
<!-- /packet -->

<!-- packet:sz_examples -->
WORKED EXAMPLES live in `sz/ours/examples/en.json` (twelve, two per niche). The director puts ONE into each script brief and another one into the
next (`pipeline/look.py` example_for: your niche first, never a recently shown one). One fixed example made every free script and film alike.
Learn the FORM from it: 12 lines, the word count, one visible action per line, the plant and its payoff. Never its story, its object or its sentences.
<!-- /packet -->

<!-- packet:sz_templates -->
READY SCRIPT TEMPLATES (fill every [slot]; keep the line count; check the word count 172-188).
HEIST:  l1 [thief] [took/stopped] [the prize] with [an ordinary object]. | l2-3 who they were + why it was guarded |
  l4-6 the plan, one visible action per line (PLANT the small object that will betray them in l4 or l5) |
  l7-8 the getaway + where they hid | l9 the waiting | l10 (TWIST, 60-80 %) the small object turns up |
  l11 the police/owner see it | l12 PAYOFF: the plant object + the cost ("[number] years for [plant object]").
SCAM:   l1 [con man] sold [something he did not own] to [victim]. | l2-3 the bait (what the victim saw) |
  l4-6 the steps of the con (PLANT the paper/prop that proves it in l4) | l7-8 the money changes hands |
  l9 the con man disappears | l10 (TWIST) why it worked / who it fooled next | l11-12 PAYOFF with the plant prop.
LOOPHOLE / BUSINESS DECISION: l1 [company/person] did [absurd thing] to [save/make money]. | l2-3 the rule or the cost |
  l4-6 the trick, step by step (PLANT the object of the trick in l4) | l7-9 it works, numbers on a sign |
  l10 (TWIST) the side effect nobody expected | l11-12 PAYOFF: the plant object, now the proof.
OLD TRICK / INVENTION: l1 [inventor] beat [problem] with [simple thing]. | l2-3 the problem, shown |
  l4-6 the try that failed + the simple thing (PLANT it in l4) | l7-9 how it works, one part per line |
  l10 (TWIST) the surprise use / who copied it | l11-12 PAYOFF: the simple thing, still in use.
MOOD: also write "mood" into lines.json, one to three of calm serious tense sly shock sad grand hopeful curious intimate busy playful funny: the LOOK PLAN
  picks this film's camera, light and acting by it (sz/ours/LOOK_LIBRARY.md), so name what THIS story feels like.
<!-- /packet -->
