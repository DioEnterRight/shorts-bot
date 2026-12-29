"""Three short sketches first, a fresh reader picks the one worth telling, then only that one is written (blind test of 27 December 2026 with Claude Sonnet, twelve topics, four readings each: the picked story was watched
rather in 8 topics of 12, the one written straight away in 3; votes 35 to 13. It was harder to follow, 14 to 33: so the readers also say what is not clear, and that goes to the writer.)

No file, no call in here: the texts and how an answer is read. sz/ours/skills/pick_proof.py is the test."""
from __future__ import annotations

from collections import Counter

HOW_MANY = 3
ASK = """THREE SKETCHES of one 45 second narrated short video, before any script. Topic: {topic}
{kind}
Each sketch: 6 short sentences in {language}, exactly what the viewer hears in order: the strange act, what people think, the clue that looks like something else, how it gets worse, the answer that is SEEN, the last line.
The three differ in {differ} and not only in words. Take the first idea that comes to your mind for none of them: everybody would guess it. The reason is ONE simple reason that a twelve year old understands at once, and the
clue lay open before, called by the same word.{last}"""
OWN = ("It is a made-up story.", "the ANSWER (why it is done)")
TRUE = ("It is a TRUE story: every sentence comes from the facts of the sources, nothing is added.", "WHAT IS HELD BACK (another fact is the clue, another moment is the surprise, another person tells or doubts)")
PICK = """You watch many short story videos on your phone. Three sketches of a 45 second video:

1: {0}

2: {1}

3: {2}

Which one would you rather watch to the end and tell a friend? The end must surprise you, be fair, and be clear at first hearing. Reply with ONLY JSON:
{{"best": 1, "why": "<one sentence>", "unclear": "<what in the best one is not clear at once, or empty>"}}"""


def ask(topic: str, true: bool, language: str, last: list[str] = ()) -> str:
    kind, differ = TRUE if true else OWN
    return ASK.format(topic=topic, kind=kind, differ=differ, language=language, last="\nUnlike the last videos: " + "; ".join(last) + "." if last else "")


def faults(j) -> str:
    """What is wrong with the maker's {"sketches": [...]}; "" = it can be read."""
    three = j.get("sketches") if isinstance(j, dict) else None
    if not isinstance(three, list) or len(three) != HOW_MANY or not all(isinstance(x, str) for x in three):
        return 'three sketches are needed: {"sketches": ["...", "...", "..."]}'
    if short := [i for i, x in enumerate(three, 1) if not 40 <= len(x.split()) <= 160]:
        return f"sketch {', '.join(map(str, short))}: 6 short sentences, 40 to 160 words"
    return "two sketches are the same" if len({" ".join(x.split()).lower() for x in three}) < HOW_MANY else ""


def pick(three: list[str], answers: list[dict]) -> dict:
    """The readers' choice: most votes, the first named one on a tie, and everything unclear about it."""
    votes = [n for a in answers if str(n := a.get("best")).strip() in ("1", "2", "3")]
    if not votes:
        raise ValueError("no reader named a sketch")
    votes = [int(str(v).strip()) for v in votes]
    n = Counter(votes).most_common(1)[0][0]
    mine = [a for a in answers if str(a.get("best")).strip() == str(n)]
    return {"picked": n, "text": three[n - 1], "votes": votes, "why": str(mine[0].get("why") or ""), "unclear": [u for a in mine if (u := str(a.get("unclear") or "").strip()) and u.lower() not in ("empty", "nothing", "none", "no")]}


def chosen(s: dict | None) -> str:
    """For the writer of the script; "" when no sketch was picked."""
    if not (s or {}).get("text"):
        return ""
    return (f"THE STORY IS CHOSEN: a fresh reader picked this sketch out of three ({s.get('why')}). Keep its answer and its clue, tell it as well as you can:\n{s['text']}"
            + ("\nNOT CLEAR AT ONCE for the reader, make it clear: " + "; ".join(s["unclear"]) if s.get("unclear") else ""))
