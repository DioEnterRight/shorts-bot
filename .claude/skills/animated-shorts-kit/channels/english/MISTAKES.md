# MISTAKES — every mistake made on Cons & Coins (Claude's, first to last, then free models'). No model may repeat them.

The DIRECTOR (storyboard / shot plan) reads this BEFORE planning. The JUDGE checks every line of the checklist at
the bottom FIRST, before it scores anything else. A single hit = the video is not done.

Each entry: what went wrong -> the rule now.

## A. Look and characters
- M01 Used the old skill's characters instead of the English reference design -> ONE character design for every
  video (big white ball head, dot eyes, thick brows, stick limbs, bean body). A story changes only clothes/accessories.
- M02 Characters 3D-shaded, later still round 3D balls -> DRAWN 2D cards exactly like the owner's
  animated-shorts-kit Full tier (brush lines, face light) in a lit, painted 3D world.
- M03 Only 4-6 actions/expressions reused for every video -> pick from the full library, the one that fits the words.
- M04 Animations at the wrong time / spammed -> one held pose per beat, at most ONE change, on the action word.
- M05 Random mouth flapping -> mouth moves only for the person whose quoted words are being spoken, shaped by the
  letters of each word; closed in pauses. Listeners keep still mouths, glance and nod.
- M06 Robbers looked like shoppers -> a role must LOOK like its role (robber: dark clothes + eye mask; banker: suit).
- M07 Robber mask hidden under a cap brim -> check the accessory is visible on screen, not just set in data.

## B. World and story picture
- M08 World had only what the script named ("one shop in the whole town") -> every place is full: neighbours, clutter,
  crowd, signs. The named thing is the hero object, not the only object.
- M09 Bank story staged on the street outside the bank -> the shot happens WHERE the narration says (vault -> vault
  room with the vault door, office -> office, lobby -> tellers).
- M10 "Three robbers" shown as one person -> plurals and numbers are literal: "three" = 3 different people, "a gang"
  / "robbers" = at least 3.
- M11 An object beat showed a person ("the bolt slides in" -> the hero standing there) -> when the line is about an
  object, the camera shows THAT object (people: []).
- M12 A word inside another word picked the prop ("cashier" -> cash, "ash" colour) -> match whole words only.
- M13 The variety rule deleted a prop the story needs (the garland heap) -> a prop the script names may recur in
  every scene that talks about it.
- M14 Crowd walked through shops and walls -> walkers use free lanes; nobody stands inside a wall, counter or prop.
- M15 Nobody was named ("He sold banks a lock...") -> the hero is introduced as "Name the Role" the first time
  ("James Sargent the Lockmaker", "Meena naam ki ladki"); important actions say who acts, not "he/she/usne".
- M16 Mute test failed -> with the sound off, every shot must still show what the narrator is saying.

- M59 "In a bank" shown on the town street; a pan between two people showed an empty set; rooms open to the sky ->
  the named place is the place we see (where.json), travels keep a subject in frame, rooms have ceilings.

## C. Light, ink and camera
- M17 Lighting, shadows, focus blur and 3D camera moves weaker than the references -> warm key + cool fill + rim,
  soft shadows, background blur on the subject, a slow move every ~2 s, whip/dissolve on place changes.
- M18 Post effects washed the picture out and blurred everything -> blur only the background, never the subject.
- M19 The blur erased the ink lines -> ink first, blur after.
- M20 Ink painted the whole floor dark -> outlines only on real edges (silhouettes, corners), never on flat floors.
- M21 EN1 too dark, R1 washed out, then crushed blacks / clipped whites -> soft grade inside the references' ranges;
  night = cool blue room + ONE warm glow.
- M22 Close-ups cut heads; a close-up left no room for the speech bubble -> a quoted line is a group / wide shot
  with headroom above the speaker.

## D. Screen (captions, pop-ups, bubbles, tag, outro)
- M23 Pop-ups covered faces -> no card, label, sticker or bubble may sit on a face, ever.
- M24 Pop-up position was decided on its tiny first frame, then it grew onto a face / off the safe zone -> place the
  FULL-size pop-up (including its bounce) first.
- M25 Speech bubble frozen in one screen spot -> the bubble follows its speaker every frame (walks, camera moves, cuts),
  tail pointing at the speaker's head.
- M26 @outrichguy tag and overlays outside the safe zone -> everything inside x 10-90 %, y 15-85 % of the frame.
- M27 Kept the top-left disclaimer tag the user asked to remove -> no corner disclaimer.
- M28 Generic outro that covered a face -> 3-4 s end card over an empty shot: the story's own comment question, like &
  follow @consandcoins and @outrichguy, the outrichguy.com card ("Want automated storytelling videos or custom
  marketing pipelines like this for your brand? Visit outrichguy.com.").
- M29 Outro voice line longer than the outro -> the spoken end line must fit inside the end card.

## E. Sound and voice
- M30 Hindi voice sounded like a foreigner (Kokoro Hindi) -> a native Indian voice (AI4Bharat Indic-TTS or better).
- M31 Hindi TTS silently dropped numbers -> spell numbers as words for the voice ("30" -> "तीस").
- M32 Bad background music -> music chosen from the story's mood, original, never the same bed for every story.
- M33 Music too loud (~10 dB under the voice) -> music 20-25 dB under the voice while anyone speaks, back up in gaps;
  measured on the exported file.
- M34 Roman Hinglish on screen must never become Devanagari (Devanagari only inside the voice text).

## F. Process (how the work itself went wrong)
- M35 Rendered slow full tests in the cloud -> full renders go to the PC renderer; the cloud only makes stills.
- M36 render.bat closed instantly (parentheses inside an if-block), then an old cached copy was written again ->
  test the launcher once and check the file that actually landed.
- M37 Shipped a Python syntax error (face_avoid.py) and TypeScript type errors -> compile/import every changed
  file before calling it done.
- M38 A re-plan wiped the video's caption-layer and audio links; later a duplicate AUDIO line broke the build ->
  after every re-plan, check the video's set file still has exactly one AUDIO and one LAYER line.
- M39 Ran the checker on an old layer file (the new render had failed in the background) -> confirm the output file
  is new (time/size) before validating it.
- M40 Audio checker fooled by the limiter's delay -> measure with latency-compensated output.
- M41 Said "fixed" after compiling -> nothing is fixed until the rendered frames were looked at and the render
  checker (validate_render.py) passes.
- M60 A patched toon shader (onBeforeCompile) failed with `'#' : invalid character` and the mesh vanished silently:
  text prepended to a three.js shader must END with a newline, or the next `#define` lands mid-line. Remotion does
  not forward page console logs; render with `--log=verbose` and grep `Compiler log`, and look at the still.
- M61 Light shafts got ink outlines although they were registered to skip the ink pass: a `useEffect` registers after
  Remotion already drew the frame. Register in a ref callback (commit phase), like the cards; check the still WITH post FX.

## G. What FREE models get wrong (seen on this channel; applies to every real video, not just tests)
- M42 Broken or wrapped JSON (prose around it, trailing commas, cut off mid-reply) -> reply with ONLY the JSON; code
  extracts and repairs it (autofix), then the validator decides.
- M43 Invented ids (a pose, place, prop, character or sound that is not in the library) -> use only listed ids;
  unknown ids are an error, never "close enough".
- M44 Ignores counts and limits (beat word counts, total length, overlay text length, 1-3 caption words) -> numbers in
  the brief are hard limits.
- M45 Copies the example story or the reference's story instead of writing a new one -> the example shows FORMAT only.
- M46 Same pose / same expression / same camera size beat after beat -> vary; the validator counts repeats.
- M47 Picks a pose for the wrong person (the listener "talks", the narrator's line given to a character) -> only the
  quoted speaker talks; everyone else listens.
- M48 Generic hook and generic end question ("What do you think?") -> the hook is the strangest true fact; the end
  question is about THIS story's twist.
- M49 Invented facts, numbers, dates or names presented as true -> only facts from the idea's checked sources; a
  real person keeps their real name or stays unnamed.
- M50 Devanagari, ₹ or Hindi words leaking into English videos; English sentences leaking into Hindi voice text ->
  each language stays in its own lane.
- M51 The judge rubber-stamps (8/10 for everything) or "sees" things that are not in the frames -> the judge must
  cite a beat and second for every claim; code checks (validate_render.py) outrank the judge's opinion.
- M52 Repair rounds fix one thing and break another -> every repair round is re-validated from scratch.

- M53 Two pop-ups on screen at once overlapped (a ₹ card hid the calendar) -> pop-ups on screen together never
  overlap; the placer moves the later one.
- M54 Hats and cap brims covered the eyes (the face is the acting) -> every hat sits above the brows; check the eyes
  are visible in a close-up still of every hatted character.
- M55 Characters glowed full-bright white at night / in candle light, pasted on the set -> clothes take the time of
  day's light colour (`CHAR_TINT`), faces the kit's face light.
- M56 Gestures snapped on and stopped dead, walks started at full stride -> gestures ease in with a small overshoot
  and settle, the head follows ~0.1 s behind the body, actions cross-fade over 1/3 s, the stride grows with the
  walking speed. Never hand-edit poses to "fix" a pop: fix the timing.
- M57 drei SoftShadows broke every world shader on three 0.187 (purple walls, flat blue floors in shipped videos)
  -> after any light/shadow change render a real CLI clip, not only stills; three's own PCF shadows only.
- M58 Free-model plans dropped crates, chairs and chests anywhere ("a chair as a cart", gold for "millionaire") ->
  code keeps only props a line of the scene names; small things stand on a table; the place dresses the room.
- M59 "He gave her the money" showed money lying on the floor -> a hand-over is a beat `give`: in one hand, across on
  the verb, into the other hand; a handing line without it fails the plan.

## Who enforces what (a free model is never the only check)
- CODE, every real video, before upload: schema + validator (ids, counts, names, plurals, object beats, languages),
  the kit gates (framing, collisions), validate_render.py on the rendered file (safe zone, faces, bubbles, crowd,
  story vs picture, style, cuts, audio). Fail = no upload.
- JUDGE model: only what code cannot see (taste, mute test, acting fits the words) - checklist first, then scores.

## JUDGE CHECKLIST — answer these FIRST (cite the mistake id for every "yes")
1. Does any character look 3D-shaded, off-model, or not like its role (M01, M02, M06, M07)?
2. Does any shot happen somewhere other than where the line says (M09)? Is any object line showing a person (M11)?
3. Are plurals/counts wrong on screen (M10)? Is a named prop missing (M13)? Is a place empty / one-object (M08)?
4. Is anyone inside a wall, counter, prop or another person (M14)?
5. Is a face covered by any pop-up, label, sticker, bubble or the end card (M23, M24, M28)? Is a head cut by the frame (M22)?
6. Does a bubble sit away from its speaker or stay frozen while the speaker/camera moves (M25)?
7. Is any text outside x 10-90 %, y 15-85 %, or is there a corner disclaimer (M26, M27)?
8. Does a mouth move when that person is not speaking, or flap in silence (M05)? Wrong-time or spammed animation (M04)?
9. Is the picture too dark, washed out, blurred on the subject, or are floors inked dark (M18-M21)?
10. Is the hero not introduced by name, or does an important line start with a bare pronoun (M15)?
11. With sound off, is any shot unrelated to its line (M16)?
12. Is the outro missing the story question, either handle, or the outrichguy.com card, or does its voice run past it (M28, M29)?
13. Is music louder than ~20 dB under the voice, the Hindi voice foreign, or a number missing from the voice (M30-M33)?
14. Is Roman Hinglish shown in Devanagari anywhere on screen (M34)?
15. Is the hook or end question generic, a fact invented, or a story copied from the example (M45, M48, M49)?
16. Same pose/expression/framing repeated, or a listener talking (M46, M47)?
17. Do two pop-ups overlap each other (M53)?
18. Is a hat hiding the eyes, or does a character glow white against a dark/warm set (M54, M55)?
19. Is an object no line names in the shot, or is something handed over without hand-to-hand (M58, M59)?
Any "yes" -> list it in "mistakes" with the beat and second, cap overall at 4, and give the fix. Only then score the rest.
