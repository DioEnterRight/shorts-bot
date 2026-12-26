---
name: reel-claude-hi
description: Reel-look guidance for CLAUDE writing and directing a HINDI Cons & Coins Short in the 2026-12 reel style. Hindi language rules from channels/hindi stay hard; the rest is principles, the full library and the hard gates, with creative freedom inside them.
---
# REEL · CLAUDE · HINDI — principles, not templates
Hindi language rules are hard and come first: `channels/hindi/profiles/style.md` packets `language`, `tts_line`,
`roman_lock` (voice Devanagari only, screen text Roman Hinglish only). Then `references/14_REEL_LOOK.md`,
`library/assets/LIBRARY.md`, `references/11_MISTAKES.md`.

<!-- packet:reel_script -->
SCRIPT (Hindi, Devanagari, ~150-175 words, 52-62 s at 2.85 words/s): a desi-angle micro-history or "kaise hua ye"
story: hook in 2 seconds, concrete visual details (नाम, संख्या, चीज़), one jugaad turn, one twist, a rewatchable last
line. Conversational, punchy, no filler, no calls to action. Indian settings and objects when the story is Indian.
<!-- /packet -->

<!-- packet:reel_director -->
REEL SPOTS (set pieces already built in, from the Blender library): reel_rail_yard_hi reel_border_road_hi reel_snow_forest_hi reel_dutch_square_hi reel_airfield_hi reel_harbour_hi reel_pow_camp_hi reel_space_launch_hi. Prefer these spots; other spots keep the old sets.
DIRECTOR — set `"style": "reel"`. Same camera and light thinking as English (14 §2-3): one flowing take, few hard
cuts, 2-4 fly-through transitions, a 2-4 rig light story (reel rigs: day golden dusk night snow_day moon_snow tech_white fire space festive_night) (`festive_night` for Diwali/weddings). Dress places from
LIBRARY ids by scene tag; the Indian things (thela, tempo, auto_rickshaw, charpai, matka, tandoor, chai_glass,
garland, rangoli, steel_rack, almirah, gas_stove, sweets_counter, kadhai) have Blender variants — pick them by colour
word. Signs and labels in Roman Hinglish (≤ 18 characters). Free to combine and scale anything.
THE CAMERA GOES WITH THE ACTION (owner; a goal, not a quota): every film invents its own camera, staging and rhythm from its story,
bold where something happens, quiet where that is stronger. Not everybody in one frame beat after beat: people stand apart, each at
their own work. A moment the owner loves (an example, no pattern): the hand, then along with the struck piece to where it goes.
HARD GATES: one beat per line; props named by their scene's lines; time-key words are the beat's own Devanagari
words; no weather indoors; spot limits; one character per role.
REAL MODELS (owner rule): every library model has its real parts (ASSETS.json `parts`), interiors behind doors and
windows. Make them perform on the words: `act` drive (a tank or train rolls in, wheels and tracks turning), aim (a
turret swings, a barrel lifts), open (a door, a lid, a hatch), spin (rotors, propellers). Nothing in the library for what
a line names? The code logs the miss first; then you are free to `make` it (09 v2): as many shapes as the real thing
needs, its moving parts as `parts`, reused later as `made/<id>`.
<!-- /packet -->

<!-- packet:reel_menu -->
LIBRARY: `library/assets/LIBRARY.md` + every `thing/<kind>` and its variants. Desi heroes: auto_rickshaw, tempo,
thela, sweets_counter, rail coaches + engines, Dutch/colonial town hall, flag_saffron, bunting_india.
<!-- /packet -->

## Segment Zero steps (1f): the bot's Hindi SZ videos
<!-- packet:sz_steps -->
SEGMENT ZERO STEPS (HINDI): every video, none skipped (one-offs too), 45 s. Read `sz/ours/MISTAKES.md` first. Each step
ends with the director's check (`pipeline/director.py`): script and look frame: repair exactly the named fixes (at most
3 rounds). ONE rough, ONE mid, ONE final (owner): each is drawn once and read once, all faults named in one go. Before the rough, find
what can be found without drawing a film: script, staging, hands, code checks, a few stills. A fault of the rough is repaired in
the mid, one of the mid in the final, and seen on stills of its moment; a real fault of the final costs only its own seconds.
A strict film judge (`pipeline/film_judge.py`) watches every second in motion: turning heads, hands, contacts, edges, flicker, light,
captions, a sound against its cause. It keeps ONE weak list per film. Final = that list is empty; "still weak" beside a finished film
is not allowed. So look yourself at ten frames a second wherever a head turns or a hand works, before the stage is drawn.
A failed final, or a named fault nobody has called gone, never posts.
1. script (sz-story): true story with 2+ sources -> lines.json with "lang": "hi" (Devanagari lines with "shows", "plant",
   "payoff", "twist", "models") + design.md (needs) -> the words pass FIRST
   (`python -m pipeline.director words <episode>`), only then the voice; the variety plan is chosen before the words and its form is
   advice, only real faults block -> voice -> timeline.json (each line's "roman" = one Roman word per Devanagari word; film.js calls romanCaptions(L)). Gate A.
2. look frame: house look from the pack's look_pack; Indian characters = the same rig and outline, Indian head tone,
   clothes, hair, moustache, jewellery, headwear.
3. rough (animatic s=.6): staging + camera; stagecheck, camcheck, framecheck, holes, grid.
4. mid (preview s=1 + the hook at final quality): lookcheck. Gate B.
5. final (full render, sound, Gate C, thumbnail, UPLOAD.md, meta.json).
The gate (`sz/ours/RULES_PACKET.md`, Hindi block) checks every rule; the director adds the judge and the model check.
<!-- /packet -->

<!-- packet:sz_script -->
SZ SCRIPT (Hindi, 45 s, 160-185 words a minute: 120-139 words, 10-13 lines). Voice text Devanagari only (no Latin
letters, no ₹, no decimals; loanwords as said: मशीन, ट्रेन; amounts as said: 48000 रुपये). Screen text Roman Hinglish.
A true micro-history with a twist on Cons & Coins ground (पैसा, ठगी, चोरी, धंधा, जुगाड़). Open on the hook object doing the
strange thing: never a year ("सन् 1963 में"), never "क्या आप जानते हैं", never a question. Every line names what the
camera shows ("shows" in English object names). Plant in the first third, twist at 60-80 %, payoff with the planted
object, end at most 5 s later. "models": every vehicle, machine and building with kind, traction, year and region from
the sources, and the module that plays it or "build". You may surprise; the gate and the director check the rest.
Write it as a good storyteller at a tea stall tells it: leave out the reason until the viewer wants it, let a silence or a face do the work of
a line, give the people their own voices, and end on the thing nobody saw coming, not on a moral. When the story is a small clever bazaar idea,
the shape desi_jugaad tells it best (its numbers replace the ones above; Hindi rules block below). Read each line aloud: if your own
aunt would not say it, write it again.
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM (look, rough, mid, final): same engine and rules as English; drive the pack engine, never rebuild it; a new thing
is a copy of the closest catalog module. Indian places and things when the story is in India. The world matches
"models" (type, traction, era, region). One continuous camera that GOES WITH THE ACTION: this film's own camera, staging and
rhythm, invented from its story (a goal, no duty; `ride()` of lib/camera_ride.js makes big moves without a jerk, camera.json is your own
plan if it helps). People stand where they would really be; all seen in the place's first 1.5 s. Props in
ST.track with a real grip ('sides' box, 'round' sack at its widest, 'handle' one hand; hands on the prop, never
inside, no gap, no jump), ST.sitOn seats, openings open before things pass. Captions Roman, word by word with the voice.
<!-- /packet -->

<!-- packet:sz_sound -->
SZ SOUND (voice, music, effects; as in English; Hindi voice rules as given):
- Voice: `python -m pipeline.sz_voice <ep>` speaks lines.json line by line (Gemini only; when its daily quota ends, edge-tts goes on from that line) and writes audio/vo.wav + timeline.json. Optional
  per film: "pauses" {line: s}, "say" on a line (how it is spoken). Never clone a real person.
- Music and effects: `python -m pipeline.sz_sound plan <ep>` picks a track that fits the mood and that none of the last ten films used,
  cuts it to the key word, the twist and the last word, and drafts audio/events.json from the words. lines.json "key_word" (word index),
  "twist", a line's "place" (amb_night, amb_market ...) and "quiet": true steer it. Put the picture's events on those three moments.
- Then correct events.json against the picture: {i: word, dt, sfx: a name in library/SOUND_INDEX.json, db, kind: hit|whoosh|riser|bed, event}.
  Every visible contact has its sound, no sound without a visible cause, the effect's material is the prop's material.
- `python -m pipeline.sz_sound mix <ep> --stage rough|mid|final [--hook] --hear` levels, masters and checks; fix what it names, never the limits.
<!-- /packet -->
