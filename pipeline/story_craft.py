"""Story craft: what strong short films do, as a menu for the maker and as questions for the judges (learned from five reference films the owner named on 26 December 2026; the study with its
measurements stays private in shorts-bot-local/story-refs). Craft only: no line, person, title or order of a reference is in here or may be used.

It is advice and choice. Nothing in this file fails a film: the judges answer the questions in words, the answers go to the maker of the next step. Only real faults block.
"""
from __future__ import annotations

SCRIPT = """STORY CRAFT (a menu, no template; choose what THIS true event needs and leave the rest):
- Start from the odd act in one sentence. Try it in three shapes in your head, keep the one with the best disguised clue:
  riddle (the hero says early, in a riddle, what will happen) | silent plan (nobody explains, clues pass as quirks) | find and open (equal things are looked at until one differs) | wrongly accused habit (a strange
  act is punished, then it saves the accuser) | chorus (the same picture returns and one thing changes) | told back from the damage | two rivals who both think they win | a rule obeyed too exactly.
- First sentence: an act against the doer's own interest, or a fact that breaks its own rule, already going on. WHAT happens is clear, WHY is missing.
  The first words already hold the strange thing itself; the second line makes it stranger and explains nothing.
- Easy at first hearing beats clever: one trick, one reason, things one can see. When the answer comes, call the clue by the same plain word as at the start. If a listener has to think back or work it out, it is too much: cut
  a person, a thing or a turn. (Blind test of 27 December 2026: the surprise got better with this menu, but the stories got harder to follow.)
- Somebody inside the story says the obvious, wrong opinion; the viewer agrees and is turned with him.
- The clue lies open early and looks like something else: a joke, a decoration, a habit.
- One hero object carries the question and is seen in several states.
- The answer is seen before a voice explains it, then one to three plain lines. After it every line brings a new fact, picture or joke, or the film ends.
- The last line picks up a word, thing or number of the first third.
- Two tempers in a scene, one calm, one loud. One acts, the others hold and react a moment later.
- What only legend says is marked as legend inside the sentence.
- When a line says what is inside a thing or how it works, let us see it: write the line so that the inside is the picture (and list it in "intended"). Only when the story needs it.
- Over about 70 seconds a second, larger question is needed.
Put your choices into two more keys. "craft": {"shape": "...", "odd_act": "...", "wrong_opinion": "<who and what>", "clue": {"thing": "...", "first_line": "<id>", "pretends_to_be": "...", "paid_line": "<id>"},
"hero_object": ["<state 1>", "<state 2>", "<state 3>"], "change": {"<person>": "<from -> to>"}, "last_line_picks_up": "..."}. In every line: "feel" (how it is said, and how long: see FEELINGS), "faces" (see FEELINGS), "react" (who answers
the line with face or body, how) and "model_at" (the word on which the main thing of the line comes into the picture). "pauses" ({"<line id>": seconds before it}, up to 1.1) where a face or a turn needs silence."""

VOICE = """FEELINGS: every feeling exists short, mid and long, and the moment decides, never a habit. "feel": "<plain|quiet|low|quick|loud|sad|glad|angry|afraid|surprised|wonder|tired|proud|tender> <short|mid|long>" for the voice of the line (plain needs no length; without a length it is mid).
"faces": [{"who": "<person>", "what": "<smile grin proud smug laugh surprise worry scared angry yell effort strain puff tired think gulp deadpan sad cry relief tender doubt>", "size": "short|mid|long", "at": "<word of the line>"}] for whoever
is seen, also when the narrator speaks. short = a flash of under half a second that is gone again (a doubt, a held-back laugh). mid = one thought, about a second. long = it grows in steps, stays, and goes slowly, over three seconds: for the one
or two moments that carry the film; it needs a pause or a quiet line, and a near, still camera. Not two lines in a row with the same feeling in the same length, none where the moment does not ask for one.
How the feelings are used: hook plain, no drama. The wrong opinion of a bully or fool quick or loud, the calm answer right after it quiet. Danger low. The turn is low, not louder, with silence before it.
Never two loud lines without a reason. The last line plain."""

CAMERA = """CAMERA AND ACTING CRAFT (a menu; pick one temper for the film and break it once on purpose):
- Tempers: flying witness (one take, fast flights between a few fixed resting pictures) | passing through (many places, each reached through a thing of the story) | chamber (few stages, plain cuts, slow pushes) |
  theatre window (one front picture stays, light and objects change in it) | shuttle (flies between two opposite sides).
- The camera follows the action: it arrives with the word or just before it, then rests on a slow drift so that the thing can be read. A fast move lands on what is being named and about a second of rest follows.
- Rest for a spoken line, a joke, a face that is changing. Run for a place, a number, a chase. Near = what it means to one person, far = how many, how far.
- Get there before a person and show what waits for them; or put the deciding thing into the frame early and let it happen.
- A change of place is made of something that belongs to the story (a wall, cloth, smoke, water, a passing pillar), or it is a plain cut for a new chapter.
- Models: one detailed hero object for the whole film; equal small things in a row when the viewer counts; an open side when the viewer must see inside; a thing the voice compares with is real for a second and gone.
  A thing comes on its word ("model_at") or a blink before it; the clue comes long before. What was added in a ladder stays.
- People: each main person changes once over the film. The cause first, the reaction 0.2 to 1 second later; a surprise is: sees, does not understand, understands, looks at the other. A smile goes in steps. The faces of lines.json
  come with their length: `lib/feeling.js` (feelings) does short, mid and long. The calm one does
  something ordinary. A crowd is one body with a small delay. Guilt shows before the deed.
- SEE INSIDE, when a line explains an inside or how a thing works (never as decoration, seldom twice in a film): the side wall gone, clean edges with real thickness; an x-ray band that travels along the thing
  (we have it: see EFFECTS); a cut through the middle; the parts float apart in their order and close again; the camera goes in through a real
  opening. The outside is known first, the same thing opens on its word, one glowing colour marks the part that matters, at most three helpers beside it, everything else goes darker; it closes or the camera leaves when the line
  ends. Enter it in "intended" of lines.json (what: see-inside) with the words of the line, now, at the look: later it counts for nothing.
- One colour for the thing to follow. A change of light is an event of the story."""

QUESTIONS = {
    "script": ("Which act against the doer's own interest, or which broken rule, opens the film, and is the reason hidden?", "Who says the obvious wrong opinion?",
               "Where is the clue, and what does it pretend to be?", "Is the answer seen before it is explained?", "Which line after the answer brings nothing new?",
               "Which early word, thing or number does the last line pick up?", "Which line explains an inside or how a thing works, and could we see it there instead of only hearing it?",
               "Would another shape tell this event better: which, and why?"),
    "look": ("What is the one temper of the camera, and where is it broken on purpose?", "What is the hero object, and in which states will it be seen?", "Which colour does the eye follow?",
             "Which line explains an inside: how will we see it?"),
    "rough": ("Which camera move has no reason, or lands on something that is not being named?", "Where is a rest missing after a fast move, or for a face?", "Where does an act get no reaction, or everybody acts at once?",
              "Does each main person change once: how?", "Where a line explains an inside or how a thing works: do we see it, and is it clear at once?", "Which thing comes too late or too early for its word?", "Without sound: are act, wrong opinion, clue and answer clear?"),
    "final": ("Without sound: are act, wrong opinion, clue and answer clear?", "What makes one look at the beginning again after the end?", "What stands in the picture that is neither clue, mood nor joke?"),
}
ASK = """STORY CRAFT (answers in "craft"): thoughts for the maker of the next step. One short sentence each. They never change the verdict, and a film that does it another way on purpose is right.
"""

FEEL = {      # what a feeling does to the finished voice of a line: speed and pitch (small: the words must stay clear; never the loudness)
    "plain": (1.0, 1.0), "quiet": (.95, .98), "low": (.92, .94), "quick": (1.08, 1.06), "loud": (1.03, 1.03),
    "sad": (.91, .95), "glad": (1.06, 1.05), "angry": (1.05, .96), "afraid": (1.09, 1.07), "surprised": (1.03, 1.08), "wonder": (.94, 1.04), "tired": (.89, .96), "proud": (.96, .97), "tender": (.93, 1.02)}
SIZE = {"short": (.6, 0.), "mid": (1., 0.), "long": (1.35, .35)}      # how strong it is, and the silence after the line, in which the face is still seen


def feeling(text) -> tuple[float, float, float]:
    """"sad long" -> (speed, pitch, silence after the line). An unknown word is plain."""
    name, _, size = str(text or "plain").strip().lower().partition(" ")
    (quick, pitch), (k, rest) = FEEL.get(name, FEEL["plain"]), SIZE.get(size.strip(), SIZE["mid"])
    return 1 + (quick - 1) * k, 1 + (pitch - 1) * k, rest


def rows(step: str) -> list[str]:
    return list(QUESTIONS.get(step, ()))


def thoughts(record: dict | None, step: str) -> list[str]:
    """The judge's answers of a step, for the maker of the next one."""
    said = ((record or {}).get("answer") or {}).get("craft")
    return [f"{q} {said[f'c{i}']}" for i, q in enumerate([*rows(step), "The effects, do they fit and are they new?"], 1) if str(said.get(f"c{i}") or "").strip()] if isinstance(said, dict) else []
