"""Does one first hearing make a picked story clearer and keep it as good? A fresh reader hears the story once and names what was not clear; the maker changes only that; then blind: changed against straight story.
  python sz/ours/skills/hear_proof.py <pick_proof result> <result.json>"""
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import craft_proof as C

HEAR = """You hear the narration of a 45 second video ONE time, while you do something else:

%s

1. Say in one plain sentence why the main person did it. 2. Where did you have to think back, or not know who or what is meant? Name at most three places: the words, and what was not clear. Nothing unclear: an empty list.
Reply with ONLY JSON: {"why_they_did_it": "...", "unclear": [{"words": "...", "what": "..."}]}"""
MEND = """This is the narration of a 45 second video:

%s

Somebody heard it once. They think the reason is: "%s". Not clear to them:
%s
Is the reason they give the one that is meant? Mend exactly these places: a plainer word, a name instead of "he", the reason said in one simple sentence. Change nothing else, add at most one short line, keep the surprise where
it is (do not give the answer away earlier). Reply with ONLY JSON: {"text": "<the whole narration, one line per sentence as above>"}"""


def main(src: str, out: str) -> int:
    pairs = json.loads(Path(src).read_text(encoding="utf-8"))["pairs"]

    def mend(p: dict) -> dict:
        h = C.js(C.claude(HEAR % p["with"]))
        bad = "\n".join(f"- \"{u.get('words')}\": {u.get('what')}" for u in h.get("unclear") or [])
        return {**p, "picked_text": p["with"], "heard": h, "with": C.js(C.claude(MEND % (p["with"], h.get("why_they_did_it"), bad)))["text"] if bad else p["with"]}

    def read(job: tuple) -> dict:
        p, first = job
        second = "without" if first == "with" else "with"
        a = C.js(C.claude(C.ASK % (p[first], p[second])))
        return {q: {"A": first, "B": second}.get(str(a.get(q)).strip().upper(), "same") for q in C.ASKED} | {"why": a.get("why"), "first": first}

    with ThreadPoolExecutor(3) as pool:
        got = list(pool.map(mend, pairs))
        said = list(pool.map(read, [(p, f) for p in got for f in ("with", "without") * 2]))
    for i, p in enumerate(got):
        p["reader"] = said[i * 4: i * 4 + 4]
    won = {q: Counter(next((k for k in ("with", "without") if sum(r[q] == k for r in p["reader"]) >= 3), "same") for p in got) for q in C.ASKED}
    votes = {q: Counter(r[q] for r in said) for q in C.ASKED}
    Path(out).write_text(json.dumps({"count": won, "votes": votes, "pairs": got}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"HEARD ONCE: {len(got)} topics, {sum(p['with'] != p['picked_text'] for p in got)} mended, against the straight story, topics won: " + "; ".join(f"{q} {c['with']}:{c['without']}" for q, c in won.items())
          + " | votes: " + "; ".join(f"{q} {c['with']}:{c['without']}" for q, c in votes.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:]))
