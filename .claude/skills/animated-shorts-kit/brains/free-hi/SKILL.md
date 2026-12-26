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
   The camera goes with the action (a goal, not a quota): mix these ready keys for THIS story, bold where something happens, quiet where that is stronger.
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

## Segment Zero steps (1f): STRICT rules for the free models, Hindi
<!-- packet:sz_steps -->
SEGMENT ZERO STEPS (HINDI, every video 45 s). Do them in this order. Never skip one. Never start the next step before the director says "pass".
0. Read `sz/ours/MISTAKES.md`. Every line there is a mistake you must not make.
1. script: lines.json ("lang": "hi") + design.md + voice + timeline.json with "roman" on every word (rules: sz_script;
   copy a template from sz_templates).
2. look frame: copy the closest look_pack frame's light state and palette. Indian people = same rig, Indian clothes.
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
SZ SCRIPT (Hindi). Follow every rule exactly:
1. 45 seconds at 160-185 words a minute: 120-139 words. 10-13 lines. Each line 5-17 words.
2. Voice text: Devanagari ONLY. No Latin letters, no ₹, no decimal numbers. English words as said (म्यूज़ियम, ट्रेन).
3. Line 1 = the hook: the main object doing the strange thing. Never a year ("सन् 1963 में"), never "क्या आप जानते हैं", never a question.
4. No years, no dates, no personal names in the voice. Put them on a sign (Roman letters) or in the description.
5. Every line gets "shows": 1-3 English object or figure names that are on screen while the line is said.
6. "plant": {line, object} in lines 2-4. "twist": a line at 60-80 %. "payoff": {line, object} near the end, SAME object.
7. "models": one entry for EVERY vehicle, machine and building: {"what", "kind", "traction", "year", "region", "module"}
   from the sources; module = a library id if lib/hi/INDEX.json matches kind, traction, region and era; else "build".
8. Every line has "roman": the line in Roman Hinglish, ONE Roman word for EACH Devanagari word (vo_edge.py gives every
   timeline word its "roman"; the captions show it). film.js calls romanCaptions(L) (lib/roman.js) first in build.
9. Spoken Hindi, not book Hindi. Wrong -> right:
   उसने दुकानदार को धनराशि प्रदान की। -> उसने पैसे पकड़ा दिए।  |  ग्राहकों द्वारा इसका उपयोग किया गया। -> लोग इसे माँगने लगे।
   उसे एक विचार आया। -> “तो जोड़ी ही तोड़ दो!” (show the idea, never announce it)  |  वह अत्यंत क्रोधित हुआ। -> वो भड़क गया।  |  उसने ऐसा करने का निर्णय लिया। -> उसने ठान ली।
10. If the VARIETY PLAN says STRUCTURE = desi_jugaad, use the numbers printed there. They replace rules 1 and 6 and the template.
CHECK: [ ] 120-139 words [ ] Devanagari only [ ] line 1 no year/question [ ] every line has shows
[ ] plant in lines 2-4, same object in payoff [ ] twist at 60-80 % [ ] every vehicle/machine/building in "models" [ ] roman on every word
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM, STRICT (look, rough, mid, final). Same rules as English: catalog modules or a copy of the closest one only;
ST.track for every moving prop with a grip: 'sides' (box, both hands), 'round' (sack, both hands at
its widest), 'handle' (one hand); the hand ON the prop: never inside, no gap, no jump to another face; hand on the camera side; ST.sitOn on a real seat, everyone in the place's first 1.5 s
or walking in; then the camera TRAVELS and goes with the action (no cut inside a place, at most 2 cuts, only for a new place or time). A goal,
not a quota: mix the ready moves (the look plan, `ride(base, beats)` in lib/camera_ride.js), invent one where the story needs it, stay quiet
where that is stronger; people stand where they would really be, each at their own work (camera.json = your own plan, if it helps); things leave containers through
an opened door (ST.doorGate), the model on screen matches "models", every line's "shows" in frame on its words.
Indian story = Indian places, clothes and things; screen text Roman Hinglish only.
<!-- /packet -->

<!-- packet:sz_sound -->
SZ SOUND, STRICT. Do these in order. Do not invent file names or levels.
0. The words pass first (`python -m pipeline.director words <ep>`). No voice line before that.
1. `python -m pipeline.sz_voice <ep>` -> audio/vo.wav + timeline.json (Gemini only; when its daily quota ends, edge-tts goes on from that line). Never edit vo.wav. Never clone a real person.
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
WORKED EXAMPLES live in `sz/ours/examples/hi.json` (six, one per niche). The director puts ONE into each script brief and another one into the
next (`pipeline/look.py` example_for: your niche first, never a recently shown one). One fixed example made every free script and film alike.
Learn the FORM from it: 12 lines, the word count, one visible action per line, the plant and its payoff. Never its story, its object or its sentences.
<!-- /packet -->

<!-- packet:sz_templates -->
READY SCRIPT TEMPLATES (Hindi; fill every [slot] in Devanagari; keep the line count; 120-139 words).
चोरी (HEIST): l1 [चोर] ने [मामूली चीज़] से [इनाम] उड़ा लिया। | l2 वह कौन था / वहाँ पहरा क्यों था | l3-5 योजना, हर पंक्ति
  में एक दिखने वाला काम (l3 में वह छोटी चीज़ PLANT करो जो उसे पकड़वाएगी) | l6-7 भागना + छिपना | l8 (TWIST) वही छोटी चीज़ लौटती है |
  l9 पुलिस/मालिक देखते हैं | l10 PAYOFF: plant वाली चीज़ + कीमत।
ठगी (SCAM): l1 [ठग] ने [जो उसका नहीं था] [शिकार] को बेच दिया। | l2-3 लालच (शिकार ने क्या देखा) | l4-6 ठगी के कदम (l4 में
  कागज़/चीज़ PLANT) | l7 पैसा हाथ बदलता है | l8 ठग गायब | l9 (TWIST) यह चला क्यों / अगला कौन फँसा | l10-11 PAYOFF वही चीज़।
जुगाड़ / धंधा (LOOPHOLE): l1 [दुकानदार/कंपनी] ने [पैसा बचाने] के लिए [अजीब काम] किया। | l2-3 नियम या खर्च | l4-6 जुगाड़, कदम दर
  कदम (l4 में जुगाड़ की चीज़ PLANT) | l7-8 काम कर गया (आँकड़े साइनबोर्ड पर) | l9 (TWIST) जो किसी ने नहीं सोचा | l10 PAYOFF वही चीज़।
पुरानी तरकीब (OLD TRICK): l1 [आविष्कारक] ने [सादी चीज़] से [मुसीबत] हराई। | l2-3 मुसीबत, दिखाकर | l4-5 नाकाम कोशिश + सादी
  चीज़ (l4 में PLANT) | l6-8 यह कैसे काम करती है | l9 (TWIST) अनोखा इस्तेमाल / किसने नकल की | l10 PAYOFF वही चीज़, आज भी।
MOOD: also write "mood" into lines.json, one to three of calm serious tense sly shock sad grand hopeful curious intimate busy playful funny: the LOOK PLAN
  picks this film's camera, light and acting by it (sz/ours/LOOK_LIBRARY.md), so name what THIS story feels like.
<!-- /packet -->
