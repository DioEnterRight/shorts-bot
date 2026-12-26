---
name: org-free-en
description: The rules for the FREE models making a ENGLISH ORG style video for the bot, small freedom, fixed steps, ready choices. pipeline/director.py reads the packets; the skill that works alone without the bot is built by sz/ours/skills/build.py.
---
# ORG · FREE MODELS · ENGLISH

<!-- packet:sz_steps -->
ORG STEPS (every video 45 s). Do them in this order. Never skip one. Never start the next step before the director says "pass".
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
7. Facts: only what 2 sources say; write the 2 source names in design.md. A made-up story: only what its own "facts" list says.
8. Forbidden: filler ("amazing", "incredible"), calls to action, [tags], numbers in more than 2 lines (unless the VOICE of the plan counts).
CHECK before you answer: [ ] 172-188 words [ ] line 1 no year/"In"/question [ ] every line has shows
[ ] plant in lines 2-5, same object in payoff [ ] twist at 60-80 % [ ] every vehicle/machine/building in "models"
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM, STRICT (look, rough, mid, final). Use ONLY catalog modules (org-visual CATALOG.md) or a copy of the closest one.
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
