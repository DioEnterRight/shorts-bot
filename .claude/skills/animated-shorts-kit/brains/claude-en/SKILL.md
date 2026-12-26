---
name: reel-claude-en
description: Reel-look guidance for CLAUDE writing and directing an ENGLISH Cons & Coins Short in the 2026-12 reel style (2D card people in a lit Blender-made 3D toy world). Principles, the full library and the hard gates; creative freedom inside them. Used when Claude (not the free models) makes the video.
---
# REEL · CLAUDE · ENGLISH — principles, not templates
You are trusted to invent. Surprise the viewer, but keep the hard gates. Read `references/14_REEL_LOOK.md` (what the
reels are), `library/assets/LIBRARY.md` (every model, by scene type), `references/11_MISTAKES.md` (never repeat).

<!-- packet:reel_script -->
SCRIPT (English, ~140-165 words, 52-62 s): a micro-history or "how did this absurd thing happen" story.
- Hook in the first 2 seconds that makes a promise only the end pays off. Escalate with concrete, visual specifics
  (names, numbers, objects); every line should be something the camera can show. One clever turn, one twist, a
  rewatchable last line. Vary rhythm: short punches between longer lines. No filler, no calls to action.
<!-- /packet -->

<!-- packet:reel_director -->
REEL SPOTS (set pieces already built in, from the Blender library): reel_rail_yard reel_border_road reel_snow_forest reel_dutch_square reel_airfield reel_harbour reel_pow_camp reel_space_launch. Prefer these spots; other spots keep the old sets.
DIRECTOR — set `"style": "reel"`. Think like the reels' camera: one flowing take that keeps moving (arcs, pushes,
cranes, dolly along a train), few hard cuts (0-12), and 2-4 signature transitions: fly INTO a screen / porthole /
window / map and out into the next place (`"edit": "through"`), a dollhouse cut-away, a top-down map insert, an
x-ray look at a machine. Light tells time and mood (14 §3; reel rigs: day golden dusk night snow_day moon_snow tech_white fire space festive_night neon_night storm interior): build a light story of 2-4 rigs, use `relight` for
"by nightfall". Dress each place from LIBRARY ids that share the beat's scene tag: one hero model, a few dressing
pieces, a backdrop (mountains, clouds, pines). You may use ANY library id, any thing kind and its variants, combine
them freely, and scale them (`scale` 0.5-2) for comedy or drama.
THE CAMERA GOES WITH THE ACTION (owner; a goal, not a quota): every film invents its own camera, staging and rhythm from its story,
bold where something happens, quiet where that is stronger. Not everybody in one frame beat after beat: people stand apart, each at
their own work. A moment the owner loves (an example, no pattern): the hand, then along with the struck piece to where it goes.
HARD GATES (code enforces them; do not fight them): one beat per line; a prop must be named by its scene's lines;
words in time keys are the beat's own; no snow/rain indoors; slot/size limits of the spot; one character per role.
REAL MODELS (owner rule): every library model has its real parts (ASSETS.json `parts`), interiors behind doors and
windows. Make them perform on the words: `act` drive (a tank or train rolls in, wheels and tracks turning), aim (a
turret swings, a barrel lifts), open (a door, a lid, a hatch), spin (rotors, propellers). Nothing in the library for what
a line names? The code logs the miss first; then you are free to `make` it (09 v2): as many shapes as the real thing
needs, its moving parts as `parts`, reused later as `made/<id>`.
<!-- /packet -->

<!-- packet:reel_menu -->
LIBRARY: `library/assets/LIBRARY.md` (blend/<id>, by scene type and family) + every `thing/<kind>` with its colour
variants. Hero ideas: 4-4-0 engines in four liveries, tanks (grey, green, camo, light with crate), WW1 planes,
capsule + rocket, Dutch town hall, log cabin, watchtower, hangar, warships, buses, police car.
<!-- /packet -->

## Segment Zero steps (1f): the bot's SZ videos
<!-- packet:sz_steps -->
SEGMENT ZERO STEPS: every video, none skipped (one-offs too), 45 s. Read `sz/ours/MISTAKES.md` first. Each step ends with
the director's check (`pipeline/director.py`): script and look frame: repair exactly the named fixes (at most 3
rounds). ONE rough, ONE mid, ONE final (owner): each is drawn once and read once, all faults named in one go. Before the rough, find
what can be found without drawing a film: script, staging, hands, code checks, a few stills. A fault of the rough is repaired in
the mid, one of the mid in the final, and seen on stills of its moment; a real fault of the final costs only its own seconds.
A strict film judge (`pipeline/film_judge.py`) watches every second in motion: turning heads, hands, contacts, edges, flicker, light,
captions, a sound against its cause. It keeps ONE weak list per film. Final = that list is empty; "still weak" beside a finished film
is not allowed. So look yourself at ten frames a second wherever a head turns or a hand works, before the stage is drawn.
A failed final, or a named fault nobody has called gone, never posts.
1. script (sz-story): true story with 2+ sources -> lines.json (lines with "shows", "plant", "payoff", "twist", "models")
   + design.md (needs: source, opening, surface, seat, door, hand) -> the words pass FIRST
   (`python -m pipeline.director words <episode>`), only then the voice; the variety plan is chosen before the words and its form is
   advice, only real faults block -> voice -> timeline.json. Gate A.
2. look frame (sz-visual look-targets): house look from the pack's look_pack, light state, cast sheet, style anchor.
3. rough (animatic s=.6): staging and camera with the real assets; stagecheck, camcheck, framecheck, holes, grid.
4. mid (preview s=1 + the hook at final quality): lookcheck against the look frame. Gate B.
5. final (full render, sound, Gate C, thumbnail, UPLOAD.md, meta.json).
The gate (`sz/ours/RULES_PACKET.md`) checks every rule; the director adds the judge and the model check.
<!-- /packet -->

<!-- packet:sz_script -->
SZ SCRIPT (English, 45 s, 230-250 words a minute: 172-188 words, 11-15 lines). A true micro-history with a twist on
Cons & Coins ground (money, scams, heists, business). Open on the hook object doing the strange thing: no year, no
"In", no "Did you know", no question. Every line is something the camera shows ("shows" names it). Plant the twist's
object in the first third, turn at 60-80 %, pay off with the same object, end at most 5 s later. Years and names go on a
sign or in the description, never the voice. "models": every vehicle, machine and building with kind, traction, year
and region as the sources say (the 1963 British mail train was a diesel, not a steam express), and the catalog module
that plays it or "build". You may surprise; the gate and the director check the rest.
<!-- /packet -->

<!-- packet:sz_film -->
SZ FILM (look, rough, mid, final): drive the pack engine, never rebuild it; a new thing is a copy of the closest catalog
module. Real metres; hand props 1.3-1.5x. The world matches "models" (type, traction, era, region): a wrong engine is a
rebuild, not a note. One continuous camera that GOES WITH THE ACTION: this film's own camera, staging and
rhythm, invented from its story (a goal, no duty; `ride()` of lib/camera_ride.js makes big moves without a jerk, camera.json is your own
plan if it helps). People stand where they would really be; all seen in the place's first 1.5 s. Props in ST.track with a real grip ('sides' box, 'round' sack at its widest, 'handle' one hand; hands on the prop, never inside,
no gap, no jump), ST.sitOn seats,
openings open before things pass. Every sentence shown on its words. Fix only what the director names, then re-run.
<!-- /packet -->

<!-- packet:sz_sound -->
SZ SOUND (voice, music, effects; the same in every language):
- Voice: `python -m pipeline.sz_voice <ep>` speaks lines.json line by line (Zonos3-Mini stock voice, then edge-tts, then Kokoro) and writes audio/vo.wav + timeline.json. Optional
  per film: "pauses" {line: s}, "say" on a line (how it is spoken). Never clone a real person.
- Music and effects: `python -m pipeline.sz_sound plan <ep>` picks a track that fits the mood and that none of the last ten films used,
  cuts it to the key word, the twist and the last word, and drafts audio/events.json from the words. lines.json "key_word" (word index),
  "twist", a line's "place" (amb_night, amb_market ...) and "quiet": true steer it. Put the picture's events on those three moments.
- Then correct events.json against the picture: {i: word, dt, sfx: a name in library/SOUND_INDEX.json, db, kind: hit|whoosh|riser|bed, event}.
  Every visible contact has its sound, no sound without a visible cause, the effect's material is the prop's material.
- `python -m pipeline.sz_sound mix <ep> --stage rough|mid|final [--hook] --hear` levels, masters and checks; fix what it names, never the limits.
<!-- /packet -->
