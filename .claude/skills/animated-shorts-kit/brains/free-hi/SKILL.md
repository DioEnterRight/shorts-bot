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
After each step the director answers pass, fix or reject. "fix" = change ONLY the named things, then run the step
again (at most 3 times). "reject" = make the step again from the start. A final that is not "pass" is never posted.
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
   from the sources; module = a catalog id only if MODEL_FACTS.json matches kind, traction, region and era; else "build".
8. Every line has "roman": the line in Roman Hinglish, ONE Roman word for EACH Devanagari word (vo_edge.py gives every
   timeline word its "roman"; the captions show it). film.js calls romanCaptions(L) (lib/roman.js) first in build.
CHECK: [ ] 120-139 words [ ] Devanagari only [ ] line 1 no year/question [ ] every line has shows
[ ] plant in lines 2-4, same object in payoff [ ] twist at 60-80 % [ ] every vehicle/machine/building in "models" [ ] roman on every word
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM, STRICT (look, rough, mid, final). Same rules as English: catalog modules or a copy of the closest one only;
ST.track for every moving prop with a grip: 'sides' (box, both hands), 'round' (sack, both hands at
its widest), 'handle' (one hand); the hand ON the prop: never inside, no gap, no jump to another face; hand on the camera side; ST.sitOn on a real seat, everyone in the place's first 1.5 s
or walking in, one camera per place (at most 2 cuts, only for a new place or time), things leave containers through
an opened door (ST.doorGate), the model on screen matches "models", every line's "shows" in frame on its words.
Indian story = Indian places, clothes and things; screen text Roman Hinglish only.
<!-- /packet -->

<!-- packet:sz_examples -->
WORKED EXAMPLE (चोरी niche, 45 s; sources: NPR 2011 "The Theft That Made The Mona Lisa A Masterpiece"; Smithsonian Magazine).
{"lang": "hi",
 "lines": [
  {"id": "l1", "text": "एक मज़दूर मोना लीसा को कोट के नीचे छिपाकर म्यूज़ियम से निकल गया।", "roman": "Ek mazdoor Mona Lisa ko coat ke neeche chhipakar museum se nikal gaya.", "shows": ["handyman", "mona_lisa", "smock"]},
  {"id": "l2", "text": "उसी ने वहाँ काँच के डिब्बे बनाए थे, इसलिए वह हर दरवाज़ा जानता था।", "roman": "Usi ne wahan kaanch ke dibbe banaaye the, isliye woh har darwaaza jaanta tha.", "shows": ["handyman", "glass_case"]},
  {"id": "l3", "text": "सुबह उसने तस्वीर को दीवार की चार लोहे की खूँटियों से उतार लिया।", "roman": "Subah usne tasveer ko deewar ki chaar lohe ki khoontiyon se utaar liya.", "shows": ["mona_lisa", "iron_pegs"]},
  {"id": "l4", "text": "भारी फ्रेम उसने पीछे की सीढ़ियों पर छोड़ दिया।", "roman": "Bhaari frame usne peeche ki seedhiyon par chhod diya.", "shows": ["frame", "stairs"]},
  {"id": "l5", "text": "पूरे एक दिन तक किसी ने खाली दीवार पर ध्यान ही नहीं दिया।", "roman": "Poore ek din tak kisi ne khaali deewar par dhyaan hi nahin diya.", "shows": ["iron_pegs", "guard"]},
  {"id": "l6", "text": "दो साल पुलिस ढूँढती रही, तस्वीर उसके कमरे के संदूक में छिपी रही।", "roman": "Do saal police dhoondhti rahi, tasveer uske kamre ke sandook mein chhipi rahi.", "shows": ["trunk", "mona_lisa"]},
  {"id": "l7", "text": "फिर उसने उसे फ़्लोरेंस में एक कला व्यापारी को बेचना चाहा।", "roman": "Phir usne use Florence mein ek kala vyapaari ko bechna chaaha.", "shows": ["handyman", "dealer"]},
  {"id": "l8", "text": "व्यापारी ने म्यूज़ियम को खबर दी, और पुलिस उसके होटल पहुँच गई।", "roman": "Vyapaari ne museum ko khabar di, aur police uske hotel pahunch gayi.", "shows": ["dealer", "police"]},
  {"id": "l9", "text": "लेकिन इस चोरी ने कुछ अजीब कर दिया था।", "roman": "Lekin is chori ne kuch ajeeb kar diya tha.", "shows": ["newspaper"]},
  {"id": "l10", "text": "अख़बारों ने उसका चेहरा दुनिया भर में छापा, लोग खाली खूँटियाँ देखने आए।", "roman": "Akhbaaron ne uska chehra duniya bhar mein chhaapa, log khaali khoontiyan dekhne aaye.", "shows": ["newspaper", "crowd", "iron_pegs"]},
  {"id": "l11", "text": "चोरी से पहले वह बस एक तस्वीर थी, चोरी के बाद दुनिया की सबसे मशहूर तस्वीर।", "roman": "Chori se pehle woh bas ek tasveer thi, chori ke baad duniya ki sabse mashhoor tasveer.", "shows": ["mona_lisa", "crowd"]}],
 "plant": {"line": "l3", "object": "iron_pegs"}, "twist": "l9", "payoff": {"line": "l10", "object": "iron_pegs"},
 "models": [{"what": "Louvre gallery, 1911", "kind": "museum", "traction": "none", "year": 1911, "region": "France", "module": "build"},
            {"what": "a steamer trunk", "kind": "trunk", "traction": "none", "year": 1911, "region": "France", "module": "build"}]}
WHY IT PASSES: Devanagari only in the voice, every line has its Roman "roman" (one Roman word for each word: the captions); line 1 is the object doing the strange thing; every line shows something; the plant
(खूँटियाँ, l3) comes back in the payoff (l10); the twist (l9) sits in the 60-80 % band; no years or names in the voice.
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
<!-- /packet -->
