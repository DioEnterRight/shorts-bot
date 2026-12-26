# Segment Zero rules packet (for the bot's own prompt: the bot's Claude never loads the skills)

Paste this block into any prompt that writes a Segment Zero episode (`lines.json`, `design.md`, `film.js`). The gate
`sz/ours/tools/sz_rules.py` checks every line; a failing rule stops the video.

<!-- packet:sz-rules -->
STORY (lines.json, design.md)
- First words: never a year, "In", "Did you know" or a question. No years or personal names in the voice. No [tags].
- Every line has "shows": the figure/object names that prove the sentence on screen on its words (the names you give obj.name or the cast).
- Top level: "plant": {line, object} in the first third of the film, "payoff": {line, object} (same object), "twist": line at 60-80 %. After the payoff only lines with something new (3-20 s).
- design.md has a needs list: for every action the source, the OPENING it passes through (and when it opens), the surface it ends on, the seat under every sitting figure, the door of every entrance, the hand holding each prop.
VOICE: 230-250 wpm (stock English), 160-185 wpm (private English narrator or Hindi); transcript of vo.wav must match lines.json at >= 0.99.
FILM (film.js, built from the pack engine; import './lib/staging.js' as ST)
- One continuous camera. A hard cut only where the place or the time changes (at most 2), listed in cuts with why; a time jump says so ("days later") or skip: true.
- THE CAMERA GOES WITH THE ACTION (owner; a goal, not a quota: choose the moves this story deserves, quiet where that is stronger): nobody watches the whole film from one seat. Every film invents its own camera, staging, light and rhythm from its story. A moment the owner loves, as an example and no pattern: first the hand, then along with the struck striker, all the way to where it goes. Big moves, no jerk nobody meant: `camAt = ride(base, beats)` (lib/camera_ride.js) puts the beats on the look plan's move.
- PEOPLE STAND WHERE THEY WOULD REALLY BE: each at their own work, spread through the room, some near, some far, some turned away. A row before the camera with everybody in one picture is the lazy default; choose it only when it is the point.
- camera.json (if it helps you, at the look step; sz/ours/tools/camera_plan.py): "places" [{lines, people: {name: [x, z]}}] and for every line {line, side (degrees round the action), size (close, medium, wide), in_picture, follow (what the camera goes with, or null), move (start, way, end), why}. Your own working plan: no duty, no gate, only hints.
- Everyone at a place is seen in its first 1.5 s, in one wide look or as the camera goes past them, or walks in on screen; then the camera leaves the group for the one who acts. Never reveal people by a cut.
- Props: ST.track(ctx, obj, keys, { grip }) - always on a surface, in hands, or passing between hands; never set a prop's position yourself. A box, crate, parcel or sack: grip 'sides', keys [{t, rest}, {t, by: puppet}, ..., {t, rest}], and each frame before drawing H = trk.pose(t, [[a, SA], [b, SB]]); SA = H.apply(a, SA) (the prop moves, both hands grip its sides at the bottom edge). A small thing with a handle (a jug, a lantern, a tool, built with its origin at the handle): grip 'handle', keys {t, hand: [puppet, side]}, pose A.take / A.give toward trk.reach(t).
- HANDS (owner): For every hand that holds or touches something: no clipping into it, no gap, grip like a real person. No hand inside a prop or pressed flat on the middle of a face; a box is held at its sides' bottom edges, its corners or from underneath, in both hands; the hand stays on it from the pick-up to the let-go (stagecheck hand-in-prop, grip-place, hand-gap; checker question 6).
- A one-hand carry ('handle') is in the hand on the camera side: side = ST.camSide(pos, yaw, cameraPos). The puppet draws its far arm behind the body, so a prop in that hand hangs in the air. Take and set down facing the camera, within reach (the hand within 15 cm of the prop). Start A.give / A.drink at Math.max(.04, u).
- Things come out of a container through an open opening: the door/hatch is a modelled part that opens first (ST.doorGate).
- Sitting: ST.sitOn(G, seatObject, yaw) only (a chair, stool, bench, crate, sack). Never R6.sit.
- Feet on surfaces; no body or prop through a wall, a closed door, a vehicle or a table.
- api: subjects(t), contacts(t), cuts, noDof, staging { enters, pops, free, air } (each exception with why). Name every prop (obj.name).
- Missing model: build it (moving/opening parts = a three.js module copied from the closest catalog module; complex static = Blender GLB); never fake an action without its object. Pick its keywords from sz/ours/MODEL_KEYWORDS.md: only the few it needs, noted in "models".
SOUND: a real track cut to the story (music_plan.json: downbeat on the hook's key word, ~1.4 s hole under the twist, final hit on the last word); ~1 cue per second, >= 3 in the first 5 s; mix -14 LUFS, true peak <= -2 dBTP. Made and checked by `python -m pipeline.sz_sound` (plan, mix --hear): the gate wants its final report on the current voice with every check ok.
ORDER: story -> voice -> look -> animatic -> hook (final quality, Gate B) -> full film -> sound -> final (Gate C) -> publish (thumbnail, UPLOAD.md, meta.json). Gates are written only by sz_rules.py.
<!-- /packet:sz-rules -->

<!-- packet:sz-rules-hi -->
HINDI EPISODE (lines.json "lang": "hi"; the Cons & Coins Hindi channel rules on top of everything above)
- Voice text in Devanagari only: no Latin letters, no ₹, no decimal numbers; English loanwords as said (मशीन, सप्लाई), amounts as said (48000 रुपये).
- First words: never a year ("सन् 1963 में"), "क्या आप जानते हैं" or a question.
- Pace 160-185 words a minute (the Hindi channel's 2.78-2.97 words/s), not the English 230-250; shape desi_jugaad: 120-158 with its pauses.
- Screen text is Roman Hinglish only: every line has "roman" (one Roman word per Devanagari word; vo_edge.py copies it onto each timeline word); film.js calls romanCaptions(L) from lib/roman.js first in build, so the captions show the Roman words.
- Transcript check with the multilingual Whisper model, language hi.
- "shows" keep the scene's object names (English obj.name); the staging and film rules are the same as English.
- Hands, the same as English: For every hand that holds or touches something: no clipping into it, no gap, grip like a real person.
- HOW PEOPLE TALK (every Hindi script): write what is said at home and in the bazaar, never what a newspaper prints. First think the
  scene in Hindi; never write English and translate. One act per line. Verb pairs carry the life: पकड़ा दी, निकल गया, रख दिया, हँस पड़ा.
  People words: चाचा, भैया, दीदी, साहब, माली, कबाड़ी, हलवाई; place words: ठेला, मोहल्ला, नुक्कड़, दुकान. People in the story speak in 1-6
  words, each as that person would, and never explain the story. Joining words as spoken: और, पर, फिर, तभी, बस, तो.
  sz_rules "everyday Hindi" stops office words (द्वारा, हेतु, प्राप्त, उपयोग, व्यक्ति, समस्या ...).
- STORY SHAPE desi_jugaad (one of the shapes in variety/structure.json, never the only one): odd picture, back in time, small idea, offer,
  proof, sums on a page, joke as the very last line. It has its OWN numbers (26-38 lines of 1-8 words, 130-165 words, 60-72 s, 120-158 words
  a minute with the pauses, 3-7 silent moments in "pauses", "sums"); only a film whose variety/plan.json names it may use them.
- True stories stay true: facts and sums only from the sources; what people say is dramatised and the description says so. A story of our own
  carries "story": "own", names no real person, place or firm, and the description says it is made up.
<!-- /packet:sz-rules-hi -->
