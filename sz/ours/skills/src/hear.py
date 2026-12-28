"""The voice is heard line by line and compared with the script. English: word for word. Hindi: BY SOUND, because the free listener writes the same spoken word in many spellings (घड़ी: "घडी").
A line that does not match is named. Nobody waves it through: a better listener hears it, or the buyer does and says so, or it is written new and spoken again.
  python -m desk.hear <episode>                                     every line
  python -m desk.hear <episode> --second                            the named lines again with the best free listener (large-v3, 3 GB once)
  python -m desk.hear <episode> --ok l4,l9 --said "<the buyer's own words after listening>"
"""
import difflib
import json
import os
import sys
import unicodedata
from pathlib import Path

LANG = "hi" if "lang: hi" in (Path(__file__).resolve().parents[1] / "config.yaml").read_text(encoding="utf-8") else "en"
FIRST, BEST = {"hi": "large-v3-turbo", "en": "small.en"}[LANG], "large-v3"
ALIKE, JOINED = .7, .8          # share of the sounds that must agree: one word against one word, a group of words against a group
SOUNDS = {c: s for group, s in (("कख", "k"), ("गघ", "g"), ("चछ", "c"), ("जझ", "j"), ("सशष", "s"), ("टठतथ", "t"), ("डढदध", "d"), ("पफ", "p"), ("बभव", "b"), ("नणञङ", "n"), ("म", "m"), ("र", "r"), ("ल", "l"), ("ह", "h"),
                                 ("इईिीृ", "i"), ("उऊुू", "u"), ("यएऐेै", "e"), ("ओऔोौॉऑ", "o"), ("अआा", "a"), ("ं", "n")) for c in group}
END = {"g": "k", "j": "c", "s": "c", "d": "t", "b": "p"}      # at the end of a word or before another hard sound the voice gets lost: हिसाब, हिसाप


def sounds(word: str) -> str:
    """The sounds of one word: short and long, breathed and plain are one sound; which vowel it is and how the word ends stay."""
    out = ""
    for c in unicodedata.normalize("NFD", word).rstrip("ंँ"):
        s = SOUNDS.get(c, "")
        out += "" if s and out.endswith(s) else s
    return "".join(END.get(c, c) if i and (i + 1 == len(out) or out[i + 1] not in "aeiou") else c for i, c in enumerate(out))


def alike(a: str, b: str) -> bool:
    v, w = a.split(), b.split()
    if not v or not w:
        return False
    if len(v) == len(w) > 1:       # as many words: each one must sound like its partner, a wrong word must not hide between right ones
        return all(alike(i, j) for i, j in zip(v, w, strict=True))
    if LANG != "hi":
        return a.replace(" ", "") == b.replace(" ", "")
    if any(c.isdigit() for c in a + b):      # a digit has no sound here: 40 and 90 were "the same sound"
        return a.replace(" ", "") == b.replace(" ", "")
    x, y = "".join(map(sounds, v)), "".join(map(sounds, w))
    if not x or not y:
        return a == b
    if len(v) == len(w) == 1 and x and y and x != y:
        vowel = lambda s: s[-1] if s[-1] in "aeiou" else ""
        if vowel(x) and vowel(y) and vowel(x) != vowel(y) or x[0] != y[0] or len(min(x, y, key=len)) < 3:      # मेरा, तेरा: the start too. बोला, बोली: the end is the meaning. A very short word is right or wrong
            return False
    return x == y or difflib.SequenceMatcher(a=x, b=y, autojunk=False).ratio() >= (ALIKE if len(v) == len(w) else JOINED)


def compare(line: str, script: list[str], heard: list[str]) -> tuple[list[dict], list[dict]]:
    """-> (sounds alike, does not) of one line."""
    good, bad = [], []
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(a=script, b=heard, autojunk=False).get_opcodes():
        if op != "equal":
            a, b = " ".join(script[a0:a1]), " ".join(heard[b0:b1])
            (good if alike(a, b) else bad).append({"line": line, "script": a, "heard": b})
    return good, bad


def listen(name: str, vo: Path, tl: dict, lines: list, R) -> dict:
    """{line: what this listener hears}, every line cut out and heard alone, without a word of the script given away."""
    import soundfile as sf
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly

    model = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=max(4, (os.cpu_count() or 4) - 2))
    digits = [i for t, i in model.hf_tokenizer.get_vocab().items() if any(c in "0123456789" for c in t) and not t.startswith("<|")]      # चालीस, not 40 (as desk/org_voice.py hear does it)
    a, sr = sf.read(str(vo), dtype="float32", always_2d=True)
    a, heard = resample_poly(a.mean(axis=1), 16000, sr).astype("float32"), {}
    for x in lines:
        t0, t1 = R.line_span(tl, x["id"])
        segs, _ = model.transcribe(a[int(max(0, t0 - .15) * 16000):int((t1 + .25) * 16000)], language=LANG, beam_size=5, condition_on_previous_text=False,
                                   suppress_tokens=[-1] if any(c.isdigit() for c in x["text"]) else [-1, *digits])
        heard[x["id"]] = " ".join(s.text for s in segs)
    return heard


def main(argv: list[str]) -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "org" / "ours" / "tools"))
    import org_rules as R

    ep = Path(argv[0])
    after = lambda k: argv[argv.index(k) + 1] if k in argv and argv.index(k) + 1 < len(argv) else ""
    ok, said = {x for x in after("--ok").split(",") if x}, after("--said").strip()
    if ok and not said:
        print('--ok needs --said "<what the buyer said after listening>"')
        return 2
    vo, out = ep / "audio" / "vo.wav", ep / "audio" / "transcript_check.json"
    lines, tl = R.lines_of(ep)[0], json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    old = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    known = old if old.get("wav_sha") == R.sha(vo) and old.get("rule") == 2 else {}
    heard, best, buyer = known.get("heard") or {}, known.get("best") or {}, known.get("buyer") or {}
    if set(heard) != {x["id"] for x in lines}:
        heard, best, buyer = listen(FIRST, vo, tl, lines, R), {}, {}
    words = lambda t: R.norm_words(t, LANG)

    def read() -> tuple[list, list]:
        good, bad = [], []
        for x in lines:
            i, want = x["id"], words(x["text"])
            g, b = compare(i, want, words(heard.get(i, "")))
            if b and i in best:
                g, b = compare(i, want, words(best[i]))
                g = g or [{"line": i, "script": x["text"], "heard": best[i], "listener": BEST}]
            if b and i in buyer:
                g, b = g + [dict(r, why=f"the buyer listened: {buyer[i]}") for r in b], []
            good += [{"why": "the same sound in another spelling", **r} for r in g]
            bad += b
        return good, bad

    good, bad = read()
    if "--second" in argv and bad:
        doubt = {r["line"] for r in bad}
        best |= listen(BEST, vo, tl, [x for x in lines if x["id"] in doubt], R)
    if ok:
        buyer |= dict.fromkeys(ok & {r["line"] for r in bad}, said)
    good, bad = read()
    total = sum(len(words(x["text"])) for x in lines)
    sim = max(0.0, round(1 - sum(max(len(r["script"].split()), len(r["heard"].split())) for r in bad) / max(1, total), 4))
    if bad:
        sim = min(sim, .98)      # one word that nobody heard right is one too many
    res = {"rule": 2, "similarity": sim, "diffs": bad, "accepted": good, "wav_sha": R.sha(vo), "model": FIRST, "lang": LANG, "at": R.now(), "heard": heard, "best": best, "buyer": buyer}
    out.write_text(json.dumps(res, indent=1, ensure_ascii=False), encoding="utf-8")
    for r in bad:
        print(f"  {r['line']}: the script says '{r['script']}', heard '{r['heard']}'")
    print("every line is heard as the script says it" if not bad else f"{len(bad)} places are not heard as written")
    return int(bool(bad))


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
