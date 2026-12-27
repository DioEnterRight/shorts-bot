"""Three short sketches first, a fresh reader picks the one they would watch, then only that one is written: does it beat one story written straight away? The straight ones are those of craft_proof.py ("without").
  python sz/ours/skills/pick_proof.py <studio folder> <result.json> <craft result> [<craft result> ...]"""
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import craft_proof as C

SKETCH = """Topic: my own made-up story: %s
Three sketches for a 45 second narrated short video about this topic. Each: 6 short sentences, exactly what the viewer hears in order: the strange act, what people think, the clue that looks like something else, how it gets
worse, the answer that is SEEN, the last line. The three must differ in the ANSWER (why it is done) and not only in words. Take the first answer that comes to your mind for none of them: everybody would guess it. Each answer
is one simple reason that a twelve year old understands at once, and the clue lay open before.
Reply with ONLY JSON: {"sketches": ["...", "...", "..."]}"""
PICK = """You watch many short story videos on your phone. Three sketches of a 45 second video:

1: %s

2: %s

3: %s

Which one would you rather watch to the end and tell a friend? The end must surprise you, be fair, and be clear at first hearing. Reply with ONLY JSON: {"best": 1, "why": "<one sentence>", "unclear": "<what in the best one is not clear at once, or empty>"}"""


def main(home: str, out: str, *old: str) -> int:
    pairs = [p for f in old for p in json.loads(Path(f).read_text(encoding="utf-8"))["pairs"]]
    briefs = json.loads((Path(home) / "craft_briefs.json").read_text(encoding="utf-8"))
    base = briefs[0]["with"]

    def write(p: dict) -> dict:
        three = C.js(C.claude(SKETCH % p["topic"]))["sketches"][:3]
        said = [C.js(C.claude(PICK % tuple(three))) for _ in range(3)]
        n = Counter(int(x["best"]) for x in said).most_common(1)[0][0]
        note = "; ".join(x["unclear"] for x in said if int(x["best"]) == n and x.get("unclear"))
        text = base.replace(C.NEW[0], p["topic"]) + f"\n\nTHE STORY IS CHOSEN: a fresh reader picked this sketch. Keep its answer and its clue, tell it as well as you can:\n{three[n - 1]}\n" + (f"Not clear at once for the reader: {note}\n" if note else "")
        j = C.js(C.claude(text + "\n\nYou have no tools here. Answer with ONLY the JSON object of lines.json (design.md is not asked for now)."))
        return {**p, "sketches": three, "picked": n, "with": "\n".join((f"{x['who']}: " if str(x.get("who") or "narr").lower() not in ("narr", "narrator") else "") + x["text"] for x in j["lines"])}

    def read(job: tuple) -> dict:
        p, first = job
        second = "without" if first == "with" else "with"
        a = C.js(C.claude(C.ASK % (p[first], p[second])))
        return {q: {"A": first, "B": second}.get(str(a.get(q)).strip().upper(), "same") for q in C.ASKED} | {"why": a.get("why"), "first": first}

    assert C.NEW[0] in base
    with ThreadPoolExecutor(3) as pool:
        got = list(pool.map(write, pairs))
        said = list(pool.map(read, [(p, f) for p in got for f in ("with", "without") * 2]))
    count = {q: Counter() for q in C.ASKED}
    for i, p in enumerate(got):
        p["reader"] = said[i * 4: i * 4 + 4]
        for q in C.ASKED:
            most = [k for k in ("with", "without") if sum(r[q] == k for r in p["reader"]) >= 3]
            count[q][most[0] if most else "same"] += 1
    votes = {q: Counter(r[q] for r in said) for q in C.ASKED}
    Path(out).write_text(json.dumps({"count": count, "votes": votes, "pairs": got}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"PICK: {len(got)} topics, picked against straight, topics won: " + "; ".join(f"{q} {c['with']}:{c['without']}" for q, c in count.items()) + " | single votes: " + "; ".join(f"{q} {c['with']}:{c['without']}" for q, c in votes.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:]))
