Texts that only the skills have (the bot's own versions live in brains/ and talk about its programs). build.py puts them into studio/brain/.

<!-- packet:steps_claude -->
THE STEPS (none skipped): script -> camera plan -> look picture -> ONE rough -> ONE mid -> ONE final -> title, thumbnail, description.
A fresh judge reads every step. Script, camera plan and look picture: repair exactly the named faults, at most three repairs. Rough, mid and final are each drawn once and
read once: a fault of the rough is repaired in the mid, one of the mid in the final, and seen on stills of its moment, never on a second film. A real fault of the final costs
only its own seconds. Before the rough, find what can be found without drawing a film (`studio.py precheck`, `studio.py stills`).
YOUR FREEDOM: everything that is not a fact, a hand, a hole or a number of the rules is yours. The camera, the staging, the light, the rhythm and the invention come from this
story. Go with the action, make big moments, let people stand apart at their own work. None of that is compulsory: where the story is stronger in stillness, be still.
Anything the library lacks may be built (guide/new_thing.md).
<!-- /packet -->

<!-- packet:steps_free -->
THE STEPS. Do them in this order. Never skip one. Never start the next before `studio.py next` names it.
1. script  2. camera plan  3. look picture  4. ONE rough  5. ONE mid  6. ONE final  7. title, thumbnail, description.
RULES OF WORK
- The mistakes at the end of your brief: every line there is a mistake you must not make.
- Use only: the options in your brief, the people, places and things of `studio.py library`, the light and the moves of the LOOK PLAN. A normal video mixes ready choices.
- Only when a line needs a thing that the library does not have: build that ONE thing (guide/new_thing.md), the judge looks at it, save it. Nothing else is invented.
- A judge's "fix": change ONLY the named things, then ask again, at most 3 times. "reject": make the step again.
- Never draw a stage a second time. A fault of the rough: repair it in the mid. A fault of the mid: repair it in the final. Look at a still of that second.
- An answer of the studio names what it wants: a missing file, a line, a command. Do exactly that one thing. The same answer came twice? Then you did something else: read it again.
- Never answer the judge's question yourself. Never write the buyer's yes yourself.
<!-- /packet -->

<!-- packet:sound -->
SOUND. The studio makes it; you correct it.
1. `studio.py draw` writes audio/music_plan.json (a track that fits the mood and that none of the last ten videos used, cut to the key word, the twist and the last word) and a draft
   audio/events.json. lines.json steers it: "key_word" (index of the hook's most important word), "twist", "pauses" {line: seconds}, on a line "quiet": true and "place": one of
   amb_street amb_market amb_harbour amb_night amb_rain amb_birds amb_factory amb_station amb_kitchen amb_room amb_wind.
2. Read events.json next to the picture. Take a cue out when nothing on screen makes that sound. Add one when a hand, a foot or a thing touches something and there is none:
   {"i": word index, "dt": seconds after that word starts, "sfx": a name in sound/SOUND_INDEX.json, "db": -9 (close, heavy) to -17 (small, far), "kind": "hit" | "whoosh" | "riser" | "bed",
   "event": "what the viewer sees"}. The effect has the thing's material. No file twice in one film.
3. A line that says FAIL names its repair. Do that repair. Never change a limit, never edit vo.wav, never copy the voice of a real person who did not say yes.
<!-- /packet -->

<!-- packet:step_camera -->
STEP camera plan (words only, no picture exists yet and none is missing). PACKET.story.camera_plan says where everybody stands and what the camera does on every line;
hints_of_the_ruler are measured hints, never faults by themselves: a quiet view with a reason is as good as a flight. Ask: would a viewer watch this to the end? Does the camera
go with what happens, with a moment that is remembered? Can every line's thing be seen? Blocking: a line whose thing cannot be in the picture; people placed where nobody would
be; a move that cannot be followed or that passes through a wall; the same safe view line after line without a reason. Style alone is a note.
PACKET.story.seconds = how long each line lasts: a move that does not fit in it is a fault. PACKET.story.judged_before = what was named last time: see that it is repaired; what was only a
note then stays a note now, and nothing old that nobody named becomes blocking, unless it breaks a rule above.
<!-- /packet -->

<!-- packet:script_again -->
PACKET.story.judged_before (if there): what the last reader named, and the lines that have not changed since. First see that the named faults are repaired. An unchanged line that nobody named passed
once: block it only for a wrong fact, a contradiction or a broken rule above; another wording you would like better is a note. One clear good script is the aim, not the tenth polish.
FIRST HEARING: read the lines once, from top to bottom, as a viewer hears them, and then say to yourself in one sentence why the person did it. You had to go back? Write a note that names the line and the word that was not clear. You
cannot tell at all: that is a blocking finding (about: story).
<!-- /packet -->

<!-- packet:hindi -->
HOW HINDI SOUNDS HERE
- An Indian storyteller talking to friends: simple everyday Hindi, short clauses joined by "और", "लेकिन", "तभी", "पर", "यानी". The story in the past tense (what still happens today in the present), unless the brief's VOICE says otherwise.
- Every number exact and in words ("इक्कीस दिन", "पाँच सौ रुपये"); never "बहुत सारे". Never a sign, a digit with a point, "%" or "/": say रुपये, प्रतिशत.
- Quoted speech is short, in the speaker's own voice. Set phrases ("पासा पलटा", "दिल बैठ गया", "खेल बदल गया") are welcome, a new one every time.
- Not: textbook words when a common one exists (पैसा, not धनराशि; मुनाफ़ा, not लाभांश), "दोस्तों", "आज हम", asking for likes or subscribers, goodbyes.
- English words Indians use are written as they are said: मशीन, मॉडल, पैकेट, ऑर्डर. An abbreviation letter by letter: सी ई ओ.
- ROMAN (what the viewer reads: captions, title, description; never Devanagari there): the same words in the same order, one Roman word for each. Long vowels doubled where Indians type them
  (aadmi, khaali, poora). Fixed: mein, hai, hain, nahi, kya, kyun, aur, par, bhi, sirf, kuch, bahut, yeh, woh, unhe, usne, uska, unka, apna, raha, gaya, diya, liya, karo, tha, thi, the.
  English loan words keep their English spelling (machine, packet, order). No diacritics.
<!-- /packet -->

<!-- packet:film_faults -->
STRICT. This stage is drawn once and read once: go through every picture and every second and name ALL faults now, each with its second. Real faults always block, however short they are:
a head, hair or body that goes see-through or loses a part for a moment (look hardest at turning heads and at fast camera moves); odd, missing or sunk-in hands; a person or thing cut off
that should be whole; something that floats, jumps, flickers or passes through something; captions that are wrong, cut off or hide a face; a sound that is missing, wrong or late.
Taste never blocks: it is a note. EARLIER (if there) lists the faults of the stages before: say of each one if it is gone. A final passes only when that list is empty.
<!-- /packet -->
