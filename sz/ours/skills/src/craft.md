How strong short films are told, as a menu. Our own words and our own examples: no film, line, person or shot order of anybody else is named or copied. build.py puts the parts into the maker's briefs and the judge's rules.

<!-- packet:claude_script -->
THE CRAFT OF THE STORY (a menu, never a form; take what this story wants, drop the rest)
What strong films of this kind have in common:
- They open on an act against the doer's own interest, or on a fact that breaks its own rule, already going on. What happens is clear, only the reason is missing.
- Somebody in the film says the obvious, wrong opinion out loud. The viewer agrees and is turned round together with them.
- The key lies open in the picture early and looks like something else: a joke, a decoration, a bad habit.
- One hero object carries the question and is seen in at least three states.
- The answer is SEEN first. Half a second to a few seconds later the voice gives the reason in one to three plain lines.
- After the answer every line brings a new fact, picture or joke; nothing is said twice. The last line picks up a word, thing or number from the first third.
Shapes to try (write the odd act in one sentence, try it in three shapes, keep the one with the best hidden clue):
- the riddle: the hero says early, in odd words, what will happen, and it does. One trick, two people, the shortest form.
- the silent plan: nobody explains; the clues pass as quirks; the viewer puts them together.
- find and open: equal things are examined one by one until one is different.
- the punished habit: a strange act is repeated and forbidden, and it was a protection.
- the chorus: the same picture returns four to six times with one thing changed; the viewer's own habit is used against him.
- or none of them: told backwards from the damage, the object as the main person, a rule obeyed too exactly, or what only this story can be.
Pressure: three steps and then a break; numbers that shrink; a clock one can see; help thrown away by the one who needs it; an enemy whose proof is right.
Endings: the last words run into the first; thanks instead of a victory; one word that now means something else; a small plain act.
Legend is marked inside the sentence ("they say ..."). A line that explains an INSIDE or how something works wants the picture to open the thing: say so in design.md and with "opens" on the line (guide/film.md, see inside).
VOICE FEELING: give a line "feel" in lines.json when it wants one: plain, fool (the loud wrong opinion: higher, faster), calm (the answer to it: lower, quieter), danger (low, flat, slow), turn (lower AND slower, a pause of
about half a second before it), count (light, on tiptoe), wonder, sad, glad, last (light and plain, no farewell). Feeling comes from pitch, speed and silence. Most lines stay plain; the bully, the calm one and the narrator can
be told apart with closed eyes. Put the longest silence ("pauses") where a face needs the time.
<!-- /packet -->

<!-- packet:free_script -->
THE STORY, STEP BY STEP. Answer these nine questions in design.md first, one short sentence each. Then write the lines.
1. ACT: what does somebody do against their own interest, already in line 1? (or: which rule breaks itself?)
2. WRONG OPINION: who says out loud what everybody would think? This is one line, in quotation marks.
3. CLUE: which thing lies in the picture early and looks like something else (a joke, dirt, a habit)? This is "plant".
4. THREE STATES: how does the main object look at the start, in the middle, at the end?
5. ANSWER SEEN: in which line does the viewer SEE the answer? This is "twist". The next line gives the reason in plain words.
6. AFTER IT: what new thing does each later line bring? A line that repeats is taken out.
7. LAST LINE: which word or thing from the first lines comes back? This is "payoff".
8. INSIDE: for every line: does it explain an inside, or how something works? Then write "opens": "<thing>" on that line of lines.json. The picture will open that thing.
9. FEELING: for every line one word in "feel": plain, fool, calm, danger, turn, count, wonder, sad, glad, last. Most are plain. The wrong opinion = fool. The answer to it = calm. The answer seen = turn, with a pause of 0.5 before it
   in "pauses". The last line = last.
WORKED EXAMPLE (learn the form; its story, place and things are used up):
1 A baker leaves his shop door wide open every night. 2 The policeman: "You are begging to be robbed!" 3 Flour lies all over the floor; the policeman calls it a mess. 4 The floor: white and smooth; one trail of prints; swept clean.
5 In the morning the money box is gone, and white footprints walk down the street to one green door. 6 the thief's shoes; the box is back; the neighbours laugh; the policeman buys flour. 7 "He still never locks the door. He only
sweeps less." 8 no line explains an inside. 9 line 1 plain, the policeman's line fool, the baker's answer calm, the footprints turn, the last line last.
<!-- /packet -->

<!-- packet:claude_camera -->
THE CRAFT OF THE CAMERA (a menu). Choose ONE temper for the film and break it once, on purpose:
- flying along: one long take that whips between a few resting pictures. Chase, trick, comedy.
- passing through: many places, each entered through a thing of the story (a wall, a window, a cloth, smoke, a water line, a pillar that passes the lens). Years, journeys.
- the chamber: few places, slow pushes, faces in layers. Tension, hands, grief.
- the window: one front picture stays while light, calendar and things change in it. Habits, days that pass.
- the shuttle: flies between two opposite poles, and the flight shows how far apart they are.
Move for a place, a number, a chase. Rest for a spoken line, a joke, something to be read, a face that changes: the camera then only drifts, and nothing new enters for one to two and a half seconds.
A fast move lasts about a second at most, passes something near, lands on what is being named, and is followed by a rest. Get there before the person, or put the deciding thing into the frame early and let it happen.
Let a hand or a look start the move. Near = what it means to one person. Far = how many, how far, both sides at once. Above and below, outside and inside in one frame, when the secret is a matter of place.
A thing comes on its word or a moment before it; only the clue comes long before its word.
<!-- /packet -->

<!-- packet:free_camera -->
THE CAMERA, STEP BY STEP. 1 Choose ONE temper and write it into camera.json as "temper": "flying along" (one long take between resting pictures: chase, joke), "passing through" (from place to place through a door, a cloth, smoke: a
journey), "the chamber" (few places, slow pushes on faces: tension), "the window" (one front picture, light and things change: days pass), "the shuttle" (between two sides: rivals).
2 For every line write what the camera does: MOVES when the line names a place, a number or a chase; RESTS (a slow drift, nothing new for 1 to 2 seconds) when somebody speaks, a joke lands, a face changes or something is read.
3 After every fast move comes a rest. 4 Near when it matters to one person, far when it is about how many or how far. 5 A line with "opens" gets the camera close to the thing before it opens, and it stays until the inside was seen.
EXAMPLE (the baker): temper "the window". l1 rests: the open door in the evening, the baker walks out. l2 near: the policeman's face. l3 slow drift over the white floor. l5 MOVES: along the prints, down the street, to the green
door, then rests on it. Last line: the first picture again, the door open, less flour.
<!-- /packet -->

<!-- packet:claude_film -->
THE CRAFT OF PICTURE AND PEOPLE (a menu)
Which model when: seen near and far through the whole film = one detailed hero model; to be counted or compared = one small thing repeated in a row; a law of nature = first small, with a glass or a candle, then large; many people = a
few real ones in front, simple ones behind, points far away; time = light, snow, a calendar, marks on a wall in the same set; a danger = one sign, one guard; a person at one look = the one thing they brought along. Money and care go into
the hero object, the rest is simple.
SEE INSIDE, when the voice explains an inside or how something works: `kit/xray.js` (a glowing band sweeps along the thing and shows what is in it), or a side wall that goes away, a clean cut through the middle, parts that move
apart and come together again, the camera that flies in. The outside is seen first; ONE glow colour for "inside" in the whole film; at most three helpers (an arrow, a level, a glow); then the thing closes again.
People: one acts, the others hold. A reaction comes 0.2 to 1 second after its cause, in this order: sees, does not understand, understands, looks at us or at the other. Take a smile away in steps. The calm one does something ordinary.
Each main person changes once over the film, and the first face is answered later. Fear comes in sizes, one behind the other. A look into the camera once or twice, no more. Speaking hands: counting, pointing, turning a pocket inside out.
One colour for the thing to follow; every place its own colours; a change of light is an event of the story.
<!-- /packet -->

<!-- packet:free_film -->
PICTURE AND PEOPLE, STEP BY STEP. For every line answer four questions:
1 Who acts? ONE person. The others stand still and react 0.3 to 0.8 seconds later (A.react), each a little differently.
2 Which face? the fool: loud and sure; the calm one: a small smile and something ordinary in the hands; at the answer: first eyes wide, then the mouth, then a look at the other.
3 Does the line have "opens"? Then: show the thing from outside for 1 second; then `kit/xray.js`: `const X = xray.build(ctx); X.shell(thing); X.solid(shapeInside)` and move `X.set({ x, hw, k })` along the thing (k goes from 0 to 1 and
  back to 0); one colour for "inside" in the whole film. No other effect on the same line.
4 Is it about many? One thing three to nine times in a row, one of them different, never nine different things.
EXAMPLE (the baker's money box, "opens: money box"): the box stands on the counter, 1 second; the blue band runs from left to right, three glowing coins are seen inside; the band is gone, the box is a box again.
<!-- /packet -->

<!-- packet:judge_script -->
THE STORY, asked as a viewer (each a note, and blocking only when a real viewer would leave or not understand): Is the opening an act or a fact that makes one ask why, with the reason held back? Does somebody in the film hold the
obvious wrong opinion? Does the clue lie open and look like something else? Is the answer seen before it is explained? Does every line after the answer bring something new? Does the end pick up something from the start? Is the
feeling of the lines ("feel", "pauses") right: the wrong opinion loud, its answer calm, the turn lower and slower, the last line plain? Is a legend told as one? No list has to be ticked off: another strong way to tell it is as good.
<!-- /packet -->

<!-- packet:judge_camera -->
Ask too: What is the one temper of this camera, and where is it broken on purpose? What starts each move, and does it land on what the voice names? Is there a rest after each fast move, and a slow drift where a face or a joke needs
it? Is each change of place made of something that belongs to the story? Is a thing whose inside is explained near enough, before it opens?
<!-- /packet -->

<!-- packet:judge_film -->
Look as a viewer with the sound off: are the act, the wrong opinion, the clue and the answer clear? Does only one person act at a time, and does somebody react within a second? Is the hero object seen in different states? Where the
voice explains an inside, is the inside really seen, in one glow colour, and closed again? These are notes unless a viewer would not understand the story.
<!-- /packet -->
