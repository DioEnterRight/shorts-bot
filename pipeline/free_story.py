"""A free model's script gets better without anybody judging it milder (26 Dec 2026: 2 of 10 live stories passed; broken Hindi, a wrong fact in one that passed, and a repair
that wrote the whole script again broke what was right).

  one repair = only the named lines    the model answers with those lines alone, the rest stays letter for letter
  the best version stays               a repair that makes things worse is thrown away, the next one starts from the best again
  a second reader                      another call reads every line against the numbered facts: is it a sentence people say, does it claim what no fact says. Its words are
                                       findings beside the counted ones; it can only add some. The judge of the script step comes after all this, unchanged.
"""
from __future__ import annotations

import copy
import json

KEYS = ("plant", "twist", "payoff")

READ = """You are a strict reader. You did not write this script. Read every line aloud in your head.
FACTS (all that is known):
{facts}
SCRIPT ({language}):
{lines}
For every line answer three things:
clear: yes = a correct, complete sentence that people really say, and a listener who heard the lines before it understands it at once. no = broken grammar, a wrong or odd word, words without sense, or nobody knows who or what is meant.
invents: yes = it claims something that no fact says, says it stronger or bigger than the fact does ("all", "entire", "first", "never"), or goes against a fact. no = the facts carry it, or it is only a feeling or a question of the teller.
why: up to 15 words, only when clear is no or invents is yes: what is wrong, and which fact is right.
Reply with ONLY JSON: {{"l1": {{"clear": "yes|no", "invents": "yes|no", "why": ""}}, ...}} with every line."""

PATCH = """{task}

YOUR SCRIPT SO FAR ({n} words in all; keep it):
{lines}
plant {plant}, twist {twist}, payoff {payoff}

WHAT IS WRONG (nothing else):
- {findings}

Write ONLY the lines that must change so that all of this is right. Every other line stays as it is, so do not send it. Keep each new line about as long as the old one unless a word count is wrong.
Every sentence must be correct {language} that people say aloud, and claim nothing that the facts do not say.
Reply with ONLY JSON: {{"lines": {{"<line id>": {{"text": "..."{roman}, "shows": ["..."]}}}}, "plant": ..., "twist": ..., "payoff": ...}} and leave out plant, twist, payoff when they stay."""


def shown(s: dict) -> str:
    return "\n".join(f"{x['id']} ({len(str(x.get('text', '')).split())} words): {x.get('text', '')}" for x in s.get("lines") or [])


def read(s: dict, facts: list[str], lang: str, call) -> list[str]:
    """The second reader's findings. A reader that gives no usable answer adds nothing (the judge reads later all the same)."""
    from pipeline import freellm

    ids = [x["id"] for x in s.get("lines") or []]
    try:
        got = freellm.extract_json(call(READ.format(facts="\n".join(f"{i}. {f}" for i, f in enumerate(facts, 1)), language="spoken Hindi" if lang == "hi" else "English", lines=shown(s))))
    except Exception as e:  # noqa: BLE001 - no reader today is no verdict
        print(f"free story: the reader gave no answer ({str(e)[:100]})")
        return []
    out = []
    for i in ids:
        r = got.get(i) if isinstance(got, dict) else None
        if not isinstance(r, dict):
            continue
        why = str(r.get("why") or "").strip()
        if str(r.get("clear", "")).strip().lower() == "no":
            out.append(f"{i} is not a clear sentence: {why}")
        if str(r.get("invents", "")).strip().lower() == "yes":
            out.append(f"{i} says what no fact says: {why}")
    return out


def patched(s: dict, p: dict) -> dict:
    """The script with only the sent lines changed. A line it does not have, or one without words, is no change."""
    out, new = copy.deepcopy(s), p.get("lines") if isinstance(p.get("lines"), dict) else {}
    for x in out.get("lines") or []:
        n = new.get(x["id"])
        if isinstance(n, str):
            n = {"text": n}
        if isinstance(n, dict) and str(n.get("text") or "").strip():
            x.update({k: n[k] for k in ("text", "roman", "shows") if n.get(k)})
    ids = {x["id"] for x in out.get("lines") or []}
    for k in KEYS:
        v = p.get(k)
        if v and (v.get("line") if isinstance(v, dict) else v) in ids:
            out[k] = v
    return out


def improve(s: dict, task: str, facts: list[str], lang: str, call, check=None, rounds: int = 5, name: str = "story") -> tuple[dict, list[str], int]:
    """-> (the best version, what is still wrong with it, the repairs used). check(script) -> the counted findings, in words."""
    from pipeline import freellm

    def wrong(x: dict) -> list[str]:
        return [*(check(x) if check else []), *read(x, facts, lang, call)]
    best, bad, n = s, wrong(s), 0
    print(f"{name}: {len(bad)} findings", *bad[:8], sep="\n  ", flush=True)
    while bad and n < rounds:
        n += 1
        try:
            p = freellm.extract_json(call(PATCH.format(task=task, n=sum(len(str(x.get("text", "")).split()) for x in best["lines"]), lines=shown(best), findings="\n- ".join(bad[:12]),
                                                       language="Hindi" if lang == "hi" else "English", roman=', "roman": "..."' if lang == "hi" else "", **{k: json.dumps(best.get(k), ensure_ascii=False) for k in KEYS})))
            new = patched(best, p) if isinstance(p, dict) else best
        except Exception as e:  # noqa: BLE001 - a broken answer is a round, not the end
            print(f"{name} repair {n}: unusable ({str(e)[:100]})")
            continue
        if new == best:
            print(f"{name} repair {n}: nothing changed")
            continue
        now = wrong(new)
        print(f"{name} repair {n}: {len(bad)} -> {len(now)}" + (" (kept the old one)" if len(now) > len(bad) else ""), *now[:8], sep="\n  ", flush=True)
        if len(now) <= len(bad):      # as good counts as a step: the next repair starts from other words
            best, bad = new, now
    return best, bad, n
