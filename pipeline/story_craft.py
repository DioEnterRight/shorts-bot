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
"hero_object": ["<state 1>", "<state 2>", "<state 3>"], "change": {"<person>": "<from -> to>"}, "last_line_picks_up": "..."}. In every line: "feel", "size" and "faces" (see EVERY FEELING HAS THREE LENGTHS), "react" (who answers
the line with face or body, how) and "model_at" (the word on which the main thing of the line comes into the picture). "pauses" ({"<line id>": seconds before it}, up to 1.1) where a face or a turn needs silence."""

VOICE = """How the feelings are used: hook plain, no drama. The wrong opinion of a bully or fool quick or loud, the calm answer right after it quiet. Danger low. The turn is low, not louder, with silence before it.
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
              "Does each main person change once: how?", "Where a line explains an inside or how a thing works: do we see it, and is it clear at once?", "Which thing comes too late or too early for its word?", "Without sound: are act, wrong opinion, clue and answer clear?",
              "Which feeling has the wrong length for its moment (short, mid, long), measured by what the script asks for, or do all have the same length?"),
    "final": ("Without sound: are act, wrong opinion, clue and answer clear?", "What makes one look at the beginning again after the end?", "What stands in the picture that is neither clue, mood nor joke?"),
}
ASK = """STORY CRAFT (answers in "craft"): thoughts for the maker of the next step. One short sentence each. They never change the verdict, and a film that does it another way on purpose is right.
"""

FEEL = {      # what a feeling does to the finished voice of a line: speed and pitch (small: the words must stay clear; never the loudness: every line is equally loud, owner, 27 December 2026)
    "plain": (1.0, 1.0), "quiet": (.95, .98), "low": (.92, .94), "quick": (1.08, 1.06), "loud": (1.03, 1.03),
    "sad": (.91, .95), "glad": (1.06, 1.05), "angry": (1.05, .96), "afraid": (1.09, 1.07), "surprised": (1.03, 1.08), "wonder": (.94, 1.04), "tired": (.89, .96), "proud": (.96, .97), "tender": (.93, 1.02)}
SIZES = {"short": .6, "mid": 1.0, "long": 1.35}      # how much of a feeling a moment gets: the script decides (owner, 27 December 2026: every emotion, every expression, in every length)
REST = .35                                            # seconds of silence after a line with a long feeling: the face is still seen
SEEN = "smile grin proud smug laugh surprise worry scared angry yell effort strain puff tired think gulp deadpan sad cry relief tender doubt"      # the faces of sz/ours/lib/feeling.js
FACES = """EVERY FEELING HAS THREE LENGTHS, and the moment decides which: short (a flicker, under half a second: a blink of doubt, one laugh through the nose), mid (about a second, comes and goes in steps), long (over three seconds:
it grows, stays, fades; the camera is near and still, the voice waits for it). That holds for every feeling, in the voice and in the faces. Not one length for a whole film, not the same feeling in the same length in two lines
in a row, none where the moment does not ask for one; long ones are for the one or two moments that carry the film.
In every line that has one: "feel" (the voice: {}), "size" (short, mid or long: how strongly the voice carries its "feel"; after a long one there is a short silence) and "faces": [{{"who": "<person>", "what": "<{}>",
"size": "short|mid|long", "at": "<word it starts on>"}}], also for people we only see while the narrator speaks.""".format(", ".join(FEEL), "|".join(SEEN.split()))


def feeling(ln: dict) -> tuple[float, float, float]:
    """Speed and pitch of a line, and the silence after it: its feeling, as much of it as the script gives this moment. An unknown word is plain."""
    size = str(ln.get("size"))
    (quick, pitch), k = FEEL.get(str(ln.get("feel")), FEEL["plain"]), SIZES.get(size, 1.0)
    return round(1 + (quick - 1) * k, 4), round(1 + (pitch - 1) * k, 4), REST if size == "long" and str(ln.get("feel")) in FEEL and ln["feel"] != "plain" else 0.


def asked(ln: dict) -> str:
    """The expressions a line asks for, for the film judge: their length is the script's choice, never a fault."""
    out = [f"{f.get('who')} {f.get('what')}, {f['size']}" + (f", from \"{f['at']}\"" if f.get("at") else "") for f in ln.get("faces") or [] if isinstance(f, dict) and f.get("size") in SIZES and f.get("what")]
    return f" (the script asks for: {'; '.join(out)}; that length is right)" if out else ""


def rows(step: str) -> list[str]:
    return list(QUESTIONS.get(step, ()))


def thoughts(record: dict | None, step: str) -> list[str]:
    """The judge's answers of a step, for the maker of the next one."""
    said = ((record or {}).get("answer") or {}).get("craft")
    return [f"{q} {said[f'c{i}']}" for i, q in enumerate([*rows(step), "The effects, do they fit and are they new?"], 1) if str(said.get(f"c{i}") or "").strip()] if isinstance(said, dict) else []
