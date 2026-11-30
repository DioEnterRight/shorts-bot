# English style — rules as packet blocks
Each `<!-- packet:NAME -->` block is copied verbatim into model prompts by `tools/packet.py`. Numbers and ids live in
`profiles.json`; evidence in `../evidence/`. Deep camera authority: the animated-shorts-kit `references/03_CAMERA_GRAMMAR.md`
(measured on the same Ricks Clips family) — its numbers are restated in the camera block so packets stay self-contained.

<!-- packet:language -->
## How the narration sounds (EN1–EN5, measured 3.26–3.81 words/s, no pauses > 0.3 s)
- Plain spoken American English, short clauses, mostly PRESENT tense for momentum ("His captain grabs him by the collar").
  Third person for tales (EN1, EN2, EN4); second person "you" for system/loophole explainers (EN3, EN5).
- Sentence 1 is the hook, a complete contradiction or strange action, said in 2–5 s. No intro, no year first.
- Dialogue is quoted, short, in the character's voice, one CAPS stress word at most ("…or I'll tear this thing DOWN").
- Grow things in threes; small exact details ("by the Fourth", "six inches", "50 yards behind", "until six").
- "You see," opens the reveal (62–94 % into the video). The mechanism takes 1–3 sentences and one everyday analogy
  (EN4: blowing on soup).
- Last line = callback or twist that flips the hook. End 0.1–0.5 s after the last word.
- Banned: "once upon a time", "did you know", "in this video", "let's dive in", subscribe/like requests, goodbyes,
  vague words ("very", "a lot of", "many").
- English only: no Hindi words, rupees or Indian names/places.
<!-- /packet -->

<!-- packet:story -->
## Story formula (all five references share it; the chosen reference sets the person, length and reveal position)
1. hook (2–5 s): contrast (EN1 silent vs clacking), shock (EN2 buried alive with a bell), paradox (EN3 illegal yet
   everywhere; EN5 can't be fired yet worse), strange action (EN4 pouring oil into the sea).
2. escalation: people react — mockery, an angry boss/captain quote, neighbours arguing; stakes rise in threes.
3. contrast / obvious fix: the sensible move is refused or the opposite is done (EN1 adds MORE teeth; EN4 steers INTO the storm).
4. cliff: the danger peaks right before the reveal (chain snaps, wave rises, the guy vanishes).
5. reveal: "You see, …" — the real mechanism/law/motive in 1–3 sentences + an analogy.
6. callback/twist: one line that makes the hook land again (EN1 rival now clacks; EN4 wave drops on the pirates;
   EN2 every debt buried with him; EN5 nobody can do nothing forever).
The story must be TRUE (mechanism, law, history). A dramatised scene is fine; invented facts are not. Legends say "legend says".
<!-- /packet -->

<!-- packet:facts -->
## Facts (machine-checked shape, human/Claude-checked content)
List every factual claim the video relies on in `facts`: {claim, sources:[{url, publisher, quote}]}. The central claim
needs ≥ 2 independent sources; every other ≥ 1. Use primary/reputable sources (museums, universities, government,
encyclopedias, established newspapers/magazines, scholarly books). Never: find-a-grave, goodreads, quora, reddit,
fandom, pinterest, blogs, social media. `quote` is a ≤ 25-word excerpt that supports the claim. If you cannot cite it,
cut the claim. Free models without web access: only use ideas whose facts come pre-checked in the input.
<!-- /packet -->

<!-- packet:cast -->
## Cast (Western/global cartoon people; costume = identity)
Flat 2D characters inside a 3D world: big round WHITE or light-peach ball heads with a thick dark ink outline, simple
dot eyes (big white eyes when screaming), short brows that carry the emotion, toothy grins, egg torsos, stick legs and
arms with small hands. Hair is a flat shape (side part, bob, bun with stripes, moustache) and hats/uniforms do the rest:
chef hat (cook), bicorne + blue coat + moustache (captain), bandanas (pirates/crew), boater + white suit + red bow tie
(rich rival), flat cap + blue coat (stubborn owner), suit + red tie + grey hair (Japanese boss), office lanyard (worker),
nightcap (neighbour), purple dress + striped bun (widow), police cap (cop). Faces turn red when furious.
Use role ids from the library; pair each with a kit character id when the kit has one (banker, cop, mechanic, oldman…).
<!-- /packet -->

<!-- packet:world -->
## World and light (richly lit 3D toon; the hero object is the most detailed thing)
Detailed 3D sets with painterly textures and ink edges: wooden coaster trestles on a pier, galleon decks and huge
stylised waves, a graveyard with bell posts, a Japanese office floor, a neon pachinko street. Light tells the mood:
hard sun with long shadows (day), golden hour, blue-violet storm with rain, neon night with wet reflections, warm candle
or lamp interiors. Close shots have shallow depth of field (blurred foreground/background); everything carries bloom on
bright lights and a gentle vignette. Text lives INSIDE the world (signs, labels on tins, certificates, buttons) — EN2–EN5
use no floating overlays at all; EN1 adds yellow labels + arrows and CLACK starbursts.
<!-- /packet -->

<!-- packet:camera -->
## Camera (measured on this family: kit references/03 + EN1–EN5)
- ONE camera travels; it is moving > 10 %/s about 77 % of the time and drifting 97 % of the time; it never holds still.
- A move every ~2.2 s, each 0.6–1.5 s, velocity peak at ~40 % of the move (soft start, longer settle). Push-in 53 %,
  pull-back (reveal) 22 %, tilt/crane 13 %, pan/truck/arc 12 %. Moves land ON the word that names the subject.
- Edits: 0–2 hard cuts per video (mood switch or punchline). Place or time changes use 3–6-frame cross-dissolves.
  A whip hides an unavoidable staging change. Average shot (between edits) 3.2–5.0 s.
- Angles: aerial crane for scale, low angles on people, macro ECU on the mechanism for the reveal, POV down a track.
<!-- /packet -->

<!-- packet:overlays -->
## Overlays (only if the chosen reference uses them)
- EN1 only: `label` — 1–2 CAPS words, heavy rounded font, yellow fill + dark outline, beside the object with a red
  (problem) or green (solution) arrow; `sticker` — comic starburst for a sound word ("CLACK!") on the sound;
  `bubble` — white speech bubble for a quoted line with one CAPS stress word.
- EN2–EN5: no overlays. Put the text in the world instead (`diegetic_text`: a sign, a label, a certificate).
<!-- /packet -->

<!-- packet:captions -->
## Captions
1–2 words per chunk in normal sentence case exactly as written (EN4: "The captain", "the oil."; punctuation kept), white heavy rounded sans (Poppins ExtraBold),
soft dark drop shadow and a thin dark edge, centred at 70 % of height, ~3 % of frame height, hard switch (no fade, no
highlight), word-synced to the voice.
<!-- /packet -->

<!-- packet:audio -->
## Audio
One male American storyteller (edge-tts en-US-AndrewNeural; Kokoro am_michael fallback) at the reference's pace
(3.3–3.8 words/s), brisk, dry, a smile on the twist. A music bed that never stops, 10–15 dB under the voice, with
playful/mysterious orchestral or light percussive colour that follows the mood (darker in the storm/cliff, brighter on
the payoff). SFX on every sound word and impact (clack, clang, snap, splash, boom, bell), whoosh on dissolves, sting on
the twist. −14 LUFS, −1 dBTP.
<!-- /packet -->

<!-- packet:publish -->
## Post text
- title_line = the video's question or paradox in ≤ 70 chars, title case ("Why Bank Vaults Lock Out Their Own Bankers").
  Reference titles: "Why Sailors Carried Storm Oil", "The Job Nobody Wants in Japan" — short, curious, no clickbait lie.
- caption_primary: the title, then 1–3 short sentences that restate the hook and stop BEFORE the reveal, then
  "Follow Cons & Coins and @outrichguy", then 3–6 hashtags (#animation first).
- description: 1–3 sentences incl. the true context (who/where/when) + the follow line + hashtags.
- pinned_comment: a question about the mechanism or "which story next?".
<!-- /packet -->

<!-- packet:pitch -->
## Pitch rules
- A TRUE strange action, rule, loophole, invention, scam or business decision with a visible mechanism and a twist.
  Cons & Coins topics: money, scams, heists, business, the psychology behind them.
- One-sentence hook in the reference's style (contrast / shock / paradox / strange action).
- Never these (the references already made them): roller-coaster clack, grave bell, storm oil, Japan gambling window,
  Japan "do-nothing" job.
- Each pitch names the reference whose shape fits (EN1 rivalry+mechanism, EN2 dark twist, EN3 legal loophole in 2nd
  person, EN4 old trick + physics, EN5 workplace/system in 2nd person) and lists 2+ sources for its central claim.
<!-- /packet -->
