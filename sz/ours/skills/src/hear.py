"""Hindi: the voice is heard line by line and compared with the script BY SOUND. The free listener writes the same spoken word in another spelling (घड़ी: "गड़ी"), so that
comparing letters fails every good voice. What sounds alike counts as heard and is noted; what does not is named, and the buyer listens to that line.
  python -m desk.hear <episode> [--ok l4,l9]      --ok: the buyer has listened to these lines and says they are right
  python -m desk.hear <episode> --model large-v3  a second, better listener (3 GB, once) for the lines the first one could not match
"""
import difflib
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

ALIKE = .6          # share of the sounds that must be there, in order
SAME = {a: b for group in ("कखगघ", "चछजझसशष", "टठतथ", "डढदधर", "पफबभव") for a in unicodedata.normalize("NFD", group) for b in [group[0]] if a != "\u093c"}
DROP = re.compile("[\u0900-\u0903\u093c-\u094f\u0955-\u0957\u0962-\u0963ङञणनयहअ-औ ]")      # vowels, nasals and breaths: heard differently every time


def bones(text: str) -> str:
    """The hard sounds of a phrase in order, close ones as one."""
    return "".join(SAME.get(c, c) for c in DROP.sub("", unicodedata.normalize("NFD", text)))


def alike(a: str, b: str) -> bool:
    v, w = a.split(), b.split()
    if len(v) == len(w) > 1:       # as many words: each one must sound like its partner, a wrong word must not hide between right ones
        return all(alike(i, j) for i, j in zip(v, w, strict=True))
    x, y = bones(a), bones(b)
    if not x and not y:
        return bool(a) and bool(b)
    return bool(x and y) and difflib.SequenceMatcher(a=x, b=y, autojunk=False).ratio() >= (ALIKE if len(v) == len(w) else .75) and abs(len(a) - len(b)) <= max(3, len(a) // 3)


def compare(line: str, script: list[str], heard: list[str]) -> tuple[list[dict], list[dict]]:
    """-> (sounds alike, does not) of one line."""
    good, bad = [], []
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(a=script, b=heard, autojunk=False).get_opcodes():
        if op != "equal":
            a, b = " ".join(script[a0:a1]), " ".join(heard[b0:b1])
            (good if alike(a, b) else bad).append({"line": line, "script": a, "heard": b})
    return good, bad


def listen(name: str, vo: Path, tl: dict, lines: list, R) -> dict:
    """{line: what this listener hears}, every line cut out and heard alone."""
    import soundfile as sf
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly

    model = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=max(4, (os.cpu_count() or 4) - 2))
    a, sr = sf.read(str(vo), dtype="float32", always_2d=True)
    a, heard = resample_poly(a.mean(axis=1), 16000, sr).astype("float32"), {}
    for x in lines:
        t0, t1 = R.line_span(tl, x["id"])
        segs, _ = model.transcribe(a[int(max(0, t0 - .15) * 16000):int((t1 + .25) * 16000)], language="hi", beam_size=5, condition_on_previous_text=False)
        heard[x["id"]] = " ".join(s.text for s in segs)
    return heard


def main(argv: list[str]) -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "org" / "ours" / "tools"))
    import org_rules as R

    ep, said = Path(argv[0]), set(argv[argv.index("--ok") + 1].split(",")) if "--ok" in argv else set()
    vo, out = ep / "audio" / "vo.wav", ep / "audio" / "transcript_check.json"
    lines, tl = R.lines_of(ep)[0], json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    old = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    if (said or "--model" in argv) and old.get("wav_sha") == R.sha(vo) and "heard" in old:
        heard = old["heard"]
    else:
        heard = listen(R.PROFILES["hi"]["whisper"], vo, tl, lines, R)
    second = argv[argv.index("--model") + 1] if "--model" in argv else ""
    if second and (doubt := {r["line"] for r in old.get("diffs", [])}) and old.get("wav_sha") == R.sha(vo):
        heard = {**old["heard"], **listen(second, vo, tl, [x for x in lines if x["id"] in doubt], R)}
    good, bad = [], []
    for x in lines:
        g, b = compare(x["id"], R.norm_words(x["text"], "hi"), R.norm_words(heard.get(x["id"], ""), "hi"))
        good += [dict(r, why="sounds the same, only spelled differently") for r in g]
        good += [dict(r, why="the buyer listened to this line: right") for r in b if x["id"] in said]
        bad += [r for r in b if x["id"] not in said]
    words = sum(len(R.norm_words(x["text"], "hi")) for x in lines)
    sim = round(1 - sum(max(len(r["script"].split()), len(r["heard"].split())) for r in bad) / max(1, words), 4)
    res = {"similarity": max(0.0, sim), "diffs": bad, "accepted": good, "wav_sha": R.sha(vo), "model": R.PROFILES["hi"]["whisper"] + (f", then {second}" if second else ""), "lang": "hi", "at": R.now(), "heard": heard}
    out.write_text(json.dumps(res, indent=1, ensure_ascii=False), encoding="utf-8")
    for r in bad:
        print(f"  {r['line']}: the script says '{r['script']}', heard '{r['heard']}'")
    print(f"heard: {res['similarity']:.0%} of the words")
    return 0 if not bad or res["similarity"] >= R.SIMILARITY else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
