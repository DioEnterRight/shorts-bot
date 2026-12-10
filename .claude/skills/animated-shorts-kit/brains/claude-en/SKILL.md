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
