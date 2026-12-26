---
name: org-free-hi
description: The rules for the FREE models making a HINDI ORG style video for the bot, small freedom, fixed steps, ready choices. pipeline/director.py reads the packets; the skill that works alone without the bot is built by sz/ours/skills/build.py.
---
# ORG · FREE MODELS · HINDI

<!-- packet:sz_steps -->
ORG STEPS (HINDI, every video 45 s). Do them in this order. Never skip one. Never start the next step before the director says "pass".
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
8. Every line has "roman": the line in Roman Hinglish, ONE Roman word for EACH Devanagari word (the voice step gives every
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
