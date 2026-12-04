"""Word-by-word check that a Roman Hinglish caption says the same words, in the same order, as the Devanagari voice line.

Both sides are reduced to a consonant skeleton (vowels, aspiration and the s/sh/ch/j/z family are merged because Roman
Hinglish spells them loosely, and English loan words keep English spelling on screen: मशीन ↔ machine, बिज़नेस ↔
business). The tokens are aligned with Needleman-Wunsch; every token on each side must pair with a similar token on the
other, in order. Numbers must match exactly.
CLI: python3 tools/translit.py "<devanagari line>" "<roman caption>"
"""

import difflib
import re
import sys

from common import PUNCT

CONS = {
    "क": "k",
    "ख": "kh",
    "ग": "g",
    "घ": "gh",
    "ङ": "n",
    "च": "ch",
    "छ": "chh",
    "ज": "j",
    "झ": "jh",
    "ञ": "n",
    "ट": "t",
    "ठ": "th",
    "ड": "d",
    "ढ": "dh",
    "ण": "n",
    "त": "t",
    "थ": "th",
    "द": "d",
    "ध": "dh",
    "न": "n",
    "प": "p",
    "फ": "ph",
    "ब": "b",
    "भ": "bh",
    "म": "m",
    "य": "y",
    "र": "r",
    "ल": "l",
    "व": "v",
    "श": "sh",
    "ष": "sh",
    "स": "s",
    "ह": "h",
    "ळ": "l",
}
NUKTA = {"क": "q", "ख": "kh", "ग": "g", "ज": "z", "ड": "r", "ढ": "rh", "फ": "f", "य": "y"}
VOWELS = {"अ": "a", "आ": "aa", "इ": "i", "ई": "ii", "उ": "u", "ऊ": "uu", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ॲ": "e"}
MATRAS = {"ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e", "ं": "n", "ँ": "n", "ः": "h"}
DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def dev_to_roman(word):
    out, i = [], 0
    w = word.translate(DIGITS)
    while i < len(w):
        c = w[i]
        nxt = w[i + 1] if i + 1 < len(w) else ""
        if c in CONS:
            if nxt == "़":
                out.append(NUKTA.get(c, CONS[c]))
                i += 1
                nxt = w[i + 1] if i + 1 < len(w) else ""
            else:
                out.append(CONS[c])
            if nxt not in MATRAS and nxt != "्":
                out.append("a")
        elif c in VOWELS:
            out.append(VOWELS[c])
        elif c in MATRAS:
            out.append(MATRAS[c])
        elif c in ("्", "़"):
            pass
        else:
            out.append(c)
        i += 1
    return "".join(out)


RULES = [
    ("ph", "f"),
    ("bh", "b"),
    ("kh", "k"),
    ("gh", "g"),
    ("jh", "s"),
    ("th", "t"),
    ("dh", "d"),
    ("chh", "s"),
    ("sh", "s"),
    ("ch", "s"),
    ("ck", "k"),
    ("x", "ks"),
    ("q", "k"),
    ("w", "v"),
    ("z", "s"),
    ("j", "s"),
    ("c", "s"),
    ("y", ""),
    ("h", ""),
]


def skeleton(word):
    w = word.lower()
    if re.search(r"[ऀ-ॿ]", w):
        w = dev_to_roman(w)
    w = re.sub(r"[^a-z0-9]", "", w)
    if w.isdigit():
        return w
    for a, b in RULES:
        w = w.replace(a, b)
    w = re.sub(r"[aeiou]", "", w)
    return re.sub(r"(.)\1+", r"\1", w)


def similar(a, b):
    sa, sb = skeleton(a), skeleton(b)
    if sa.isdigit() or sb.isdigit():
        return sa == sb
    if sa == sb:
        return True
    if not sa or not sb:
        return len(sa) + len(sb) <= 1
    return difflib.SequenceMatcher(None, sa, sb).ratio() >= 0.5


def toks(text):
    return [t.strip(PUNCT) for t in text.replace("—", " ").split() if t.strip(PUNCT)]


def align(line, caption):
    """-> list of problems (empty = every word pairs in order)."""
    a, b = toks(line), toks(caption)
    n, m = len(a), len(b)
    score = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        score[i][0] = -i
    for j in range(1, m + 1):
        score[0][j] = -j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            score[i][j] = max(score[i - 1][j - 1] + (2 if similar(a[i - 1], b[j - 1]) else -2), score[i - 1][j] - 1, score[i][j - 1] - 1)
    i, j, problems = n, m, []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and score[i][j] == score[i - 1][j - 1] + (2 if similar(a[i - 1], b[j - 1]) else -2):
            if not similar(a[i - 1], b[j - 1]):
                problems.append(f"'{a[i - 1]}' ≠ '{b[j - 1]}'")
            i, j = i - 1, j - 1
        elif i > 0 and score[i][j] == score[i - 1][j] - 1:
            problems.append(f"voice word '{a[i - 1]}' missing in caption")
            i -= 1
        else:
            problems.append(f"caption word '{b[j - 1]}' not spoken")
            j -= 1
    return list(reversed(problems))


if __name__ == "__main__":
    p = align(sys.argv[1], sys.argv[2])
    print("\n".join(p) if p else "OK: same words, same order")
    sys.exit(1 if p else 0)
