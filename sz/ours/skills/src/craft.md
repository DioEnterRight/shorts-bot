The story craft as fixed steps with one worked example, for free models only. The craft itself is the automation's (desk/story_craft.py, desk/effects.py, desk/intended.py); a Claude maker reads it there as a
free menu. Here the same words and choices stand as small questions. Our own example: no film, line, person or shot order of anybody else.

<!-- packet:free_script -->
THE STORY, STEP BY STEP. Answer these eleven questions in design.md first, one short sentence each. Then write the lines.
1 ACT: what does somebody do against their own interest, already in the first words of line 1? (or: which rule breaks itself?) Line 2 makes it stranger and explains nothing.
2 WRONG OPINION: who says out loud what everybody would think? This is one line, in quotation marks.
3 CLUE: which thing lies in the picture early and looks like something else (a joke, dirt, a habit)? This is "plant".
4 THREE STATES: how does the main thing look at the start, in the middle, at the end?
5 ANSWER SEEN: in which line does the viewer SEE the answer? This is "twist". The next line gives the reason in plain words and calls the clue by the same word as in 3. One trick, one reason: does a listener have to
work it out? Then take a person or a thing out of the story.
6 AFTER IT: what new thing does each later line bring? A line that repeats is taken out.
7 LAST LINE: which word or thing from the first lines comes back? This is "payoff".
8 INSIDE: ask it for every line: does this line explain an inside, or how something works? Yes: one entry in "intended" with "what": "see-inside".
9 UNREAL: ask it for every line: does this line say something that would look broken or impossible in a picture (a ghost, flying, a giant, upside down, bursting, a missing part, vanishing, a dream)? Yes: one entry in "intended". "what" is exactly one of: ghost, see-inside, floating, frozen, size, upside-down, broken, missing-part, magic, dream.
10 FEELING, first the voice: every line gets "feel": plain, quiet, low, quick, loud, sad, glad, angry, afraid, surprised, wonder, tired, proud or tender. Most are plain. The wrong opinion = loud. The answer to it = quiet.
The answer seen = low, with 0.5 before it in "pauses". The last line = plain. Then "size", one question: how big is this moment? A small thing by the way = short. A thought = mid. The one moment the film is about = long.
Then the faces: who is seen in this line, which face, which length, on which word? "faces": [{"who": "policeman", "what": "surprise", "size": "long", "at": "prints"}]. Never the same feeling with the same length in two lines in a row. At
most two long ones in a film.
11 WHO SPEAKS: ask it for every line: do these words come out of a person's own mouth? Yes: "who": "<person>", and that person gets one setting in "voices". No: "who": "narr". At most three people speak, one or two are better.
"intended" of lines.json, when 8 or 9 said yes (else an empty list). "proof" = two or more words of that very line, letter for letter:
[{"what": "ghost", "who": "the old baker", "line": "l4", "proof": "his ghost still sweeps", "looks": "see-through and pale, he glides, the broom is solid"}]
The judge must say yes to it now; later nothing can be added. Without the entry a ghost is a mistake of the film.
WORKED EXAMPLE (learn the form; its story, place and things are used up):
1 A baker leaves his shop door wide open every night. 2 The policeman: "You are begging to be robbed!" 3 Flour lies all over the floor; the policeman calls it a mess. 4 The floor: white and smooth; one trail of prints; swept clean.
5 In the morning the money box is gone, and white footprints walk down the street to one green door. 6 the thief's shoes; the box is back; the neighbours laugh; the policeman buys flour. 7 "He still never locks the door. He only
sweeps less." 8 no. 9 no: "intended": []. 10 line 1 plain, the policeman loud, the baker's answer quiet, the footprints low and long and the policeman's face there: surprise long, the last line plain and the baker's face: smile short. 11 the policeman's line "who": "policeman", all others "narr"; "voices": {"policeman": "big"}.
<!-- /packet -->

<!-- packet:free_camera -->
THE CAMERA, STEP BY STEP. 1 Choose ONE temper and write it into camera.json as "temper": "flying witness" (one long take between resting pictures: chase, joke), "passing through" (from place to place through a door, a cloth, smoke: a
journey), "chamber" (few places, slow pushes on faces: tension), "theatre window" (one front picture, light and things change: days pass), "shuttle" (between two sides: rivals).
2 For every line write what the camera does: MOVES when the line names a place, a number or a chase; RESTS (a slow drift, nothing new for 1 to 2 seconds) when somebody speaks, a joke lands, a face changes or something is read.
3 After every fast move comes a rest. 4 Near when it matters to one person, far when it is about how many or how far. 5 A line with "see-inside" gets the camera close to the thing before it opens, and it stays until the inside was seen.
EXAMPLE (the baker): temper "theatre window". l1 rests: the open door in the evening, the baker walks out. l2 near: the policeman's face. l3 slow drift over the white floor. l5 MOVES: along the prints, down the street, to the
green door, then rests on it. Last line: the first picture again, the door open, less flour.
<!-- /packet -->

<!-- packet:free_film -->
PICTURE AND PEOPLE, STEP BY STEP. For every line answer six questions:
1 Who acts? ONE person. The others stand still and react 0.3 to 0.8 seconds later (A.react), each a little differently.
2 Which face? the fool: loud and sure; the calm one: a small smile and something ordinary in the hands; at the answer: first eyes wide, then the mouth, then a look at the other.
3 Is it about many? One thing three to nine times in a row, one of them different, never nine different things.
4 Does the line have an "intended" entry? Then make it clearly meant, as its "looks" says. See-inside: show the thing from outside for 1 second, open it on its word, one glowing colour for the inside, then close it again.
5 An effect? FIRST the style of the whole film (its mood), THEN this line. The list below has the five that fit this mood best. Take one only when the line needs it, most lines need none, and never the same set as the last film.
6 Would a stranger call something in this line a mistake, although you made it on purpose (it hangs, flies, falls, bursts, flashes)? Yes: one note in notes.json. No: nothing. No note at all: [].
EXAMPLE (the baker, mood playful, sly): l5 the flour dust in the morning light; no other effect in the whole film.
THREE SOLVED NOTES (learn the form; thing and cause are names in film.js):
{"by": "movement", "from": 12.0, "to": 15.5, "thing": "cup", "looks": "the cup hangs in the air", "why": "it hangs on a thin thread from the lamp", "cause": "thread"}
{"by": "movement", "from": 20.1, "to": 21.4, "thing": "shard", "looks": "pieces fly together by themselves", "why": "the clock runs backwards and the vase is whole again", "cause": "vase"}
{"by": "light", "from": 31.0, "to": 31.4, "thing": "room", "looks": "the whole picture turns white", "why": "the baker takes a photo, one hears the click", "cause": "camera_box"}
NOT a note: a cut fist, a cup beside the hand, a wrong word, a missing person, a foot in the floor. Repair these.
When the judge asks you later: say "mistake" when it is one. "meant" only with a claim that the scene really does.
<!-- /packet -->

<!-- packet:judge_camera -->
Ask too: What is the one temper of this camera, and where is it broken on purpose? What starts each move, and does it land on what the voice names? Is there a rest after each fast move, and a slow drift where a face or a joke needs
it? Is each change of place made of something that belongs to the story? Is a thing whose inside is explained near enough, before it opens?
<!-- /packet -->
