"""Exact casting, no guesses: the people a narration names get the cast ids made for them.

library/characters/roles.json maps the words a script uses ("the banker", "three robbers", "chaiwala") to cast ids of
that language's table (CHARACTERS.md). Code, not the director model, decides who plays them:
  needs(script, lang)      -> [{"word", "ids", "beat"}]  one row per person-word the narration says (first beat it is said)
  brief(need)              -> the lines the director is given ("cast exactly these")
  enforce(plan, script, lang) -> (plan, fixes, problems)
      a plan role named like the word gets the right id (never the hero: a hero named by the word IS that person);
      a person the plan still lacks is reported: a plan problem in strict mode, a CAST warning in hint mode.
"""

import json
import unicodedata

from .common import ROOT

ROLES = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "library" / "characters" / "roles.json"
NUMBERS = {
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "couple": 2,
    "pair": 2,
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
    "do": 2,
    "teen": 3,
    "char": 4,
    "paanch": 5,
    "दो": 2,
    "तीन": 3,
    "चार": 4,
    "पांच": 5,
    "पाँच": 5,
}
HERO_ROLES = {"hero", "narrator", "main", "protagonist"}


def _tokens(text):
    """words as lowercase tokens; Devanagari keeps its vowel signs (category M), punctuation splits"""
    out, cur = [], []
    for ch in str(text or "").lower():
        if unicodedata.category(ch)[0] in "LMN":
            cur.append(ch)
        else:
            if cur:
                out.append("".join(cur))
            cur = []
    if cur:
        out.append("".join(cur))
    return out


def _find(tokens, phrase):
    """start indexes where the phrase's tokens appear as whole words"""
    p = _tokens(phrase)
    return [i for i in range(len(tokens) - len(p) + 1) if p and tokens[i : i + len(p)] == p]


def table(lang):
    return json.loads(ROLES.read_text(encoding="utf-8"))["hi" if lang == "hi" else "en"]


ARTICLES = {"the", "a", "an", "his", "her", "their", "our", "my", "your", "its", "one", "that", "this", "every", "each", "no"}


def _matches(toks, rows, needs_article):
    """(row index, form, token start, is_plural) per mention. The longest phrase wins its words ("construction worker"
    is one builder, not a builder and a worker); a word that is also a verb ("judge", "cook") counts only after an article"""
    found = []
    for k, row in enumerate(rows):
        for many, forms in ((False, row.get("one", [])), (True, row.get("many", []))):
            for w in forms:
                n = len(_tokens(w))
                for i in _find(toks, w):
                    if w in needs_article and (i == 0 or toks[i - 1] not in ARTICLES):
                        continue
                    found.append((n, i, k, w, many))
    taken, out = set(), []
    for n, i, k, w, many in sorted(found, key=lambda m: (-m[0], m[1])):
        span = set(range(i, i + n))
        if not span & taken:
            taken |= span
            out.append((k, w, i, many))
    return out


# a person said as absent, compared, or as what someone IS/BECOMES ("not one single shopper", "no banker would", "like a
# pirate", "he became a doctor", "एक भी customer नहीं") is not a separate person to show: those mentions are skipped
# (a skipped hint costs nothing; a false one puts a wrong person on screen)
NOT_PRESENT_BEFORE = {
    "no",
    "not",
    "nobody",
    "never",
    "without",
    "none",
    "nor",
    "neither",
    "like",
    "unlike",
    "zero",
    "भी",
    "bhi",
    "बिना",
    "bina",
    "न",
    "ना",
    "नहीं",
    "nahi",
    "nahin",
}
COPULAS = {"is", "was", "are", "were", "am", "be", "been", "being", "become", "became", "becomes", "becoming"}  # "he was a
# banker" = the same person; "there was a banker" = a new one
NOT_PRESENT_AFTER = {"जैसा", "जैसे", "जैसी", "jaisa", "jaise", "jaisi", "बना", "बनी", "बने", "bana", "bani", "bane", "बनना", "banna"}


def _absent(toks, i, n):
    """the mention at toks[i:i+n] is negated, a comparison or a predicate (3 words before, 1 after)"""
    before = set(toks[max(0, i - 3) : i])
    return bool(before & NOT_PRESENT_BEFORE or (before & COPULAS and not before & {"there", "here"}) or set(toks[i + n : i + n + 1]) & NOT_PRESENT_AFTER)


def needs(script, lang):
    """the people the narration names, in order of first mention, with how many ids each needs"""
    data = json.loads(ROLES.read_text(encoding="utf-8"))
    rows, needs_article = table(lang), set(data.get("needs_article", {}).get("hi" if lang == "hi" else "en", []))
    out = {}
    for b, sc in enumerate(script.get("scenes") or []):
        toks = _tokens(" ".join(str(sc.get(k) or "") for k in ("line", "caption")))
        for k, w, i, many in _matches(toks, rows, needs_article):
            row = rows[k]
            if _absent(toks, i, len(_tokens(w))):
                continue
            if many and row.get("crowd"):  # a plural crowd = the scene's extras
                continue
            said = NUMBERS.get(toks[i - 1]) if many and i else None
            n = min(len(row["ids"]), said or row.get("plural", 2)) if many else 1
            if k not in out:
                out[k] = {"word": w, "ids": row["ids"][:n], "beat": b, "pos": i, "words": row.get("one", []) + row.get("many", [])}
            elif n > len(out[k]["ids"]):
                out[k]["ids"] = row["ids"][:n]
    result, seen = [], set()
    for x in sorted(out.values(), key=lambda x: (x["beat"], x["pos"])):  # in the order the narration says them;
        x["ids"] = [i for i in x["ids"] if i not in seen]  # two rows asking for the same id ("boy", "kid") need it once
        seen.update(x["ids"])
        if x["ids"]:
            result.append(x)
    return result


def brief(need):
    if not need:
        return ""
    lines = [
        f"- \"{x['word']}\" (said in beat {x['beat'] + 1}) = cast id{'s' if len(x['ids']) > 1 else ''} "
        f"{', '.join(x['ids'])}" + (f" ({len(x['ids'])} different people)" if len(x["ids"]) > 1 else "")
        for x in need
    ]
    return (
        "CAST EXACTLY THESE (code matched them to the narration; every one of them must be in \"cast\" with this id "
        "and be SHOWN, at least in the beat that names them; when the word names the HERO, e.g. \"Raghav the farmer\", "
        "the hero gets that id and no second person is added):\n" + "\n".join(lines) + "\n\n"
    )


def enforce(plan, script, lang):
    if not isinstance(plan, dict) or not isinstance(plan.get("cast"), dict):
        return plan, [], []
    need = needs(script, lang)
    wanted = {i for x in need for i in x["ids"]}
    cast, fixes, problems = dict(plan["cast"]), [], []
    hero = next(iter(cast), None)
    is_hero = lambda r: r == hero or r.lower() in HERO_ROLES
    for x in need:
        names = {t for w in x["words"] for t in _tokens(w)[-1:]}
        named = [r for r in cast if set(_tokens(r.replace("_", " "))) & names]
        if any(is_hero(r) for r in named):  # the hero IS this person ("Goldman the inventor"): their own look stays
            continue
        for want in x["ids"]:
            if want in cast.values():
                continue
            role = next((r for r in named if cast[r] not in wanted and not is_hero(r)), None)
            if role:
                fixes.append(f"FIX cast {role}: {cast[role]} -> {want} (the narration says \"{x['word']}\")")
                cast[role] = want
            else:
                problems.append(f"beat {x['beat'] + 1} says \"{x['word']}\": cast a role as {want} and show them in that beat")
    return {**plan, "cast": cast}, fixes, problems
