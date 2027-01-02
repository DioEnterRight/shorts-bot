# Notes checklist: review with the owner's eye

The typical notes a viewer or a channel owner gives on a preview, each with its fix and how to check it. **Before the user sees any still, animatic or final, Claude goes through every line** (`SKILL.md` → "Review with the owner's eye"): the automatic checks first (`tools/framecheck.mjs`, `render.mjs --camcheck`, `lookcheck.mjs`, `grid.mjs`), the rest by eye on the stills and a 6 fps strip. Fix what fails, at most 3 rounds, then show the preview with the list of what was checked.

Where an older habit conflicts with today's house standard (for example "cut to a calm wide"), the standard wins: one continuous take, changes hidden in a neutral frame.

**Form:** `- "the note, as the user would say it" → the fix · check: how Claude checks it on the preview`

## Camera and framing
- "Too close, everything is a close-up, I can't see where we are" → step back: a head is at most ~18 % of the frame height (except the first second or a detail that carries the point); 2–3 characters as full figures · check: head height on the key stills
- "The camera stands still in shot 2" → every hold drifts (a push or pull of ~3–5 %/s with a slight arc); moves ease into the drift, never into zero · check: `render.mjs --camcheck`, no standing span
- "The camera is chaotic / jumps / flies through things" → one clear move per sentence, every channel keeps one direction between keys, never through geometry (≥ 0.25 m from surfaces); creative, not chaotic · check: camcheck speed report + a 6 fps strip
- "There's a cut / it jumps to another place" → one continuous take; hide a change of place or light in a neutral frame (the sky in a tilt-up, steam, a dark doorway) · check: camcheck, no unlisted cut
- "It's only a smear, I can't read it" → brake before the target (≥ 13 frames) and hold 0.3–0.5 s on every moment that has to be read · check: stills at each target word
- "Things are cut off at the edges" → everything important inside 10–90 % of the width (phones crop the sides) · check: `grid.mjs` lines on the key stills
- "The caption sits on the main thing" → nothing important in the caption band (62–76 % of the height); signs above ~58 % · check: `grid.mjs` band on the key stills
- "Something is in front of the reveal (a head, a post)" → nothing between the camera and the target for the whole move; start the push from a frame where the target is already visible · check: stills along the move
- "The first frame doesn't show what it's about" → frame 0: the hero and the object of the first sentence in a medium shot with the place visible, then push in ≥ 1.15× by 1 s · check: stills at 0 s and 1 s
- "The hero is too small at the end" → on the payoff the hero is at least ¼ of the frame height, upper two thirds, next to the object of the twist · check: `grid.mjs` ¼ bar on the last still
- "Two characters in profile waste the frame" → the hero toward the camera, the other beside and closer; keep one side of the action · check: the key still

## Focus
- "Everything is equally sharp, I don't know where to look" → a focus column: one sharp subject per sentence, the rest soft · check: camcheck (DOF on except listed shots)
- "Too much at once, I can't take in the detail" → one object of attention per beat; the reveal gets its own moment where that object is alone above the captions · check: the reveal still
- "The focus doesn't follow the story" → pull focus to the key object on its word, back to the face for the reaction · check: stills before and after each pull word
- "I can't read that detail at this size" → show it big and whole (24–60 % of the frame height) for ≥ 1 s, never a cropped board or map · check: the detail still at phone size

## Characters and acting
- "The hammer never touches the spike" → the tool's path first, the hands on it, the body from the hands; the tool lands on the thing, the thing answers, the others react · check: the still at the moment of contact
- "Hands are terrible / floating / not on the prop" → hands reach their props (palm ≤ 1 cm from the grip), short natural reach, never a hand in mid-air · check: stills at each grip
- "Looks like stop-motion / poses jump" → every pose change eased over 0.3–0.5 s; idle life always on (breathing, weight shift, a look every 1–2 s) · check: 6 fps strip of a `nocap=1` render
- "Somebody is frozen / nobody reacts" → every visible character acts or reacts on every sentence, delayed 1–3 frames and a little different each time · check: 6 fps strip
- "The action has no weight" → five phases: wind-up the other way, action, hit with a 2-frame hold, bounce, settle (hat and head a few frames late); feet planted, hips drop · check: strip around the hit
- "The prop teleports into the hand" → the hand reaches first, then a 0.2–0.3 s transfer · check: strip around the handover
- "The face is weak / I can't read it on a phone" → big, readable expressions in the hook; a scream is a sequence (surprise → scared → breath → yell) · check: face crop at phone size
- "He stands inside the wall / car / table" → real openings and clearances, no body through solids · check: stills at the closest moments
- "Feet slide" → feet planted while working; steps tied to distance (0.35–0.45 m) · check: strip of the walk

## World and light
- "It's empty / looks cheap" → the 3 × 3 test: every cell that shows the set holds something with its own shape and shadow; no single material fills more than 2 of 9 cells · check: `grid.mjs` on every key still and the last shot
- "The sky is plain" → a day sky gets big cloud heaps where the eye goes (behind the hero, above the landmark), not cut by the caption band · check: key stills with sky
- "No depth" → three layers in every shot: a soft foreground element, the action, something far · check: key stills
- "The world is illogical, the road leads nowhere / two tracks cross" → draw the top-down plan first; every visible end leads somewhere (a portal, a town, a buffer) · check: the top view
- "Flat, like a draft before lighting" → a low sun (21–31°) from the side or behind the subject, not behind the camera; lit and shaded sides, shadows toward the viewer, rims · check: `lookcheck.mjs` against the look frame
- "Washed out / milky / burnt" → less haze and bloom, contrast and colour measured against the look frame, not by eye · check: `lookcheck.mjs`
- "Texture through texture / the cars drive through the wall / a hollow wall" → move or remove the part, keep every moving thing on its path, close every surface the camera sees · check: holes check + stills along the move
- "The prop looks like a strange object" → model hero props in parts from real photos; check side, top and front views · check: the prop sheet
- "Something appears from nowhere / sits there too early" → hide objects until their sentence; start a reveal from a frame where the object is already in place · check: stills before its sentence

## Every sentence, shown
- "The voice says it, but I don't see it (the piano isn't there)" → every claim gets the picture that proves it, on its word · check: for each sentence, name what in the frame proves it
- "The first seconds don't show the promise" → the promise of the first sentence is on screen in the first seconds (the busy crossing shows its traffic, the tallest tower gets a pull-back with something small for scale) · check: stills of the first sentence
- "A number on screen doesn't match the voice" → numbers and labels on screen say exactly what the sentence says · check: read every label against the script
- "The payoff doesn't show the twist" → the last frame holds the hero next to the thing the twist is about · check: the last still
- "Too long after the punchline" → at most 3–5 s after the payoff, then end (or loop back to frame 0) · check: time from the payoff word to the end
- "The ending just stops / freezes" → the last shot keeps moving to the end; end right after the payoff with the music on its peak · check: the last second as a strip
- "One sentence turned into five tiny shots" → one action per sentence beat; fix it in the script if the sentence has too many actions · check: the camera plan

## Sound and voice
- "The voice catches / a word is doubled or split" → put every inserted pause in a real gap of the take and check the energy at every cut · check: energy at each pause edge
- "Sound effects are weak" → big hits clearly above the music, strong effects in the first 5 s · check: the effects layer alone
- "The world isn't alive" → ambience under every shot, effort and footsteps, about one sound a second · check: listen with the voice muted
- "The sound comes late" → align hits by their peak to the picture event · check: the mix log
- "The music is an empty intro / ends badly" → music from frame 0, cut to the story, ending on the story's peak · check: the ending
- "The voice screams or whispers all the way" → clean text without delivery tags, one natural delivery · check: listen to the first take

## Captions and text
- "Too much text at the start" → only captions in the first 3 s · check: stills 0–3 s
- "Text overflows its frame" → measure the longest line, shrink, break at the comma · check: stills of every label
- "Something covers the text" → labels and stamps get their own free space · check: stills of every label

---

> Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
