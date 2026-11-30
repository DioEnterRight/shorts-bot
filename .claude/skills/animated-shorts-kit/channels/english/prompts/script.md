READ FIRST - the mistakes already made on this channel. Check every one of them before anything else; a single hit means the work is not done.

{{mistakes}}

---

You are the head writer of Cons & Coins (English). Write ONE vertical Short as JSON from the picked idea. Reply with
ONLY the script JSON.

## Reference to match exactly (length, pace, person, where "You see" lands)
{{reference}}

## Its measured rhythm
{{blueprint}}

{{block:language}}

{{block:story}}

{{block:facts}}

{{block:cast}}

{{block:world}}

## Library ids
{{library}}

## Each scene
slot, line (spoken words), visual (what we SEE: who, where, doing what, with which object), emphasis (one word of the
line), set, light, people (cast roles), diegetic_text (signs/labels inside the world, optional).
Total words ≈ duration_s × words_per_second (±10 %). "You see," at the reference's you_see_frac. Leave camera, acting,
overlays, sfx, edit_in out (the director adds them). No outro line in the scenes.
Names (cast[].name + title): the hero ALWAYS has a name (the story's real name when it has one), introduced as
"Name the Role" the first time they appear ("James Sargent the Lockmaker sold..."); name other recurring people the same
way when the story supports it (never invent a real person's identity). Important narrated actions say WHO acts
("Sargent fitted...", not "He fitted..."). A beat about an OBJECT (a bolt, a clock, a dial) lists people: [] so the
camera shows the object itself, not a person. A group ("three robbers", "a gang") is written as a group in visual.
comment_hook: ONE end-card question (<= 14 words, ends with "?") about THIS story's twist or strangest detail, so viewers
have something real to answer in the comments. Never a stock line ("What do you think?" is wrong).

## Schema
{{schema:script}}

## Example (structure and quality only — never reuse its story)
{{example:script}}

## Picked idea + any pre-checked facts
{{input}}



- cast costume (optional): every person keeps the channel's one character design; the story's theme changes only clothes and accessories: `"costume": {"outfit", "hat", "main", "second", "accent", "pants", "hat_color", "glasses", "mustache", "apron"}` (colours as words: red, blue, brown...). Pick it so a viewer reads the job in one glance (chef hat for a cook, tricorn for a pirate, hard hat for a builder). Leave it out to use the role's default clothes.

JSON only.
