"""Turn a Devanagari narration line into the exact text the Hindi voice reads. Deterministic; fails fast.

Why: Kokoro's Hindi front-end (espeak) reads Latin words with English phonemes and spells capitals letter by letter,
and it silently DROPS the ₹ sign ("₹1,60,000" -> "ek laakh saath hazaar", no "rupaye"). So the voice line must be
Devanagari-only and money must carry the word रुपये.
CLI: python3 tools/tts_text.py "<line>"   |   import: tts_text(line) -> str (raises ValueError)
"""

import re
import sys

from common import LATIN

REPLACE = [
    (r"₹\s?(\d[\d,]*)\s*(लाख|करोड़)", r"\1 \2 रुपये"),
    (r"₹\s?(\d[\d,]*)", r"\1 रुपये"),
    (r"(\d)\s*%", r"\1 प्रतिशत"),
    (r"\s*×\s*", " गुणा "),
    (r"(\d)\s*/\s*(किलो|ईंट|पैकेट|माला|महीना|दिन)", r"\1 प्रति \2"),
    (r"(\d+)-(\d+)\b", r"\1 से \2"),
    (r"[…]", ","),
    (r"\.\.\.", ","),
]


def problems(line):
    out = []
    if LATIN.search(line):
        out.append(
            "Latin letters in the voice line ("
            + ", ".join(sorted(set(re.findall(r"[A-Za-z]+", line))))
            + ") — write English words in Devanagari as spoken (मशीन, सप्लाई)"
        )
    if re.search(r"\d\.\d", line):
        out.append("decimal number — write it in full Indian grouping (2,46,000 not 2.46 लाख)")
    if re.search(r"[$€£@#&*_=<>\[\]{}|\\^~`]", line):
        out.append("symbol the voice cannot say")
    return out


def tts_text(line):
    p = problems(line)
    if p:
        raise ValueError("; ".join(p))
    t = line
    for a, b in REPLACE:
        t = re.sub(a, b, t)
    return re.sub(r"\s+", " ", t).strip()


if __name__ == "__main__":
    try:
        print(tts_text(sys.argv[1]))
    except ValueError as ex:
        print(f"E tts: {ex}")
        sys.exit(1)
