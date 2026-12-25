# Segment Zero rules packet (for the bot's own prompt: the bot's Claude never loads the skills)

Paste this block into any prompt that writes a Segment Zero episode (`lines.json`, `design.md`, `film.js`). The gate
`sz/ours/tools/sz_rules.py` checks every line; a failing rule stops the video.

<!-- packet:sz-rules -->
STORY (lines.json, design.md)
- First words: never a year, "In", "Did you know" or a question. No years or personal names in the voice. No [tags].
- Every line has "shows": the figure/object names that prove the sentence on screen on its words (the names you give obj.name or the cast).
- Top level: "plant": {line, object} in the first third of the film, "payoff": {line, object} (same object), "twist": line at 60-80 %. At most 5 s after the payoff.
- design.md has a needs list: for every action the source, the OPENING it passes through (and when it opens), the surface it ends on, the seat under every sitting figure, the door of every entrance, the hand holding each prop.
VOICE: 230-250 wpm (stock English), 160-185 wpm (private English narrator or Hindi); transcript of vo.wav must match lines.json at >= 0.99.
FILM (film.js, built from the pack engine; import './lib/staging.js' as ST)
- One continuous camera. A hard cut only where the place or the time changes (at most 2), listed in cuts with why; a time jump says so ("days later") or skip: true.
- Everyone at a place is in the first 1.5 s of that place, or walks in on screen. Never reveal people by a cut.
- Props: ST.track(ctx, obj, keys, { grip }) - always on a surface, in hands, or passing between hands; never set a prop's position yourself. A box, crate, parcel or sack: grip 'sides', keys [{t, rest}, {t, by: puppet}, ..., {t, rest}], and each frame before drawing H = trk.pose(t, [[a, SA], [b, SB]]); SA = H.apply(a, SA) (the prop moves, both hands grip its sides at the bottom edge). A small thing with a handle (a jug, a lantern, a tool, built with its origin at the handle): grip 'handle', keys {t, hand: [puppet, side]}, pose A.take / A.give toward trk.reach(t).
- HANDS (owner): For every hand that holds or touches something: no clipping into it, no gap, grip like a real person. No hand inside a prop or pressed flat on the middle of a face; a box is held at its sides' bottom edges, its corners or from underneath, in both hands; the hand stays on it from the pick-up to the let-go (stagecheck hand-in-prop, grip-place, hand-gap; checker question 6).
- A one-hand carry ('handle') is in the hand on the camera side: side = ST.camSide(pos, yaw, cameraPos). The puppet draws its far arm behind the body, so a prop in that hand hangs in the air. Take and set down facing the camera, within reach (the hand within 15 cm of the prop). Start A.give / A.drink at Math.max(.04, u).
- Things come out of a container through an open opening: the door/hatch is a modelled part that opens first (ST.doorGate).
- Sitting: ST.sitOn(G, seatObject, yaw) only (a chair, stool, bench, crate, sack). Never R6.sit.
- Feet on surfaces; no body or prop through a wall, a closed door, a vehicle or a table.
- api: subjects(t), contacts(t), cuts, noDof, staging { enters, pops, free, air } (each exception with why). Name every prop (obj.name).
- Missing model: build it (moving/opening parts = a three.js module copied from the closest catalog module; complex static = Blender GLB); never fake an action without its object.
SOUND: a real track cut to the story (music_plan.json: downbeat on the hook's key word, ~1.4 s hole under the twist, final hit on the last word); ~1 cue per second, >= 3 in the first 5 s; mix -14 LUFS, true peak <= -2 dBTP. Made and checked by `python -m pipeline.sz_sound` (plan, mix --hear): the gate wants its final report on the current voice with every check ok.
ORDER: story -> voice -> look -> animatic -> hook (final quality, Gate B) -> full film -> sound -> final (Gate C) -> publish (thumbnail, UPLOAD.md, meta.json). Gates are written only by sz_rules.py.
<!-- /packet:sz-rules -->

<!-- packet:sz-rules-hi -->
HINDI EPISODE (lines.json "lang": "hi"; the Cons & Coins Hindi channel rules on top of everything above)
- Voice text in Devanagari only: no Latin letters, no ₹, no decimal numbers; English loanwords as said (मशीन, सप्लाई), amounts as said (48000 रुपये).
- First words: never a year ("सन् 1963 में"), "क्या आप जानते हैं" or a question.
- Pace 160-185 words a minute (the Hindi channel's 2.78-2.97 words/s), not the English 230-250.
- Screen text is Roman Hinglish only: every line has "roman" (one Roman word per Devanagari word; vo_edge.py copies it onto each timeline word); film.js calls romanCaptions(L) from lib/roman.js first in build, so the captions show the Roman words.
- Transcript check with the multilingual Whisper model, language hi.
- "shows" keep the scene's object names (English obj.name); the staging and film rules are the same as English.
- Hands, the same as English: For every hand that holds or touches something: no clipping into it, no gap, grip like a real person.
<!-- /packet:sz-rules-hi -->
