"""Which free listener hears a right voice as right? The same two scripts (tests/fixtures) are spoken once by the skills' own free voices and heard by every listener: how many lines does each one name
although the voice is right, how long does it take, how much memory. Then the same lines are spoken by eight people made from the one voice (desk/persons.py): does each setting really sound different, is every
line equally loud, and does the listener still understand every word? The first listener of the setup (setup.py) and the second one (desk/hear.py BEST) are chosen by these numbers.
  python listen_proof.py <built skill's studio folder with .venv> <script.json>"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

HOME, SCRIPT = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
os.chdir(HOME)
sys.path[:0] = [str(HOME), str(HOME / "org/ours/tools")]


def heard_by(name: str, where: str) -> None:
    import org_rules as R
    from desk import hear

    ep = HOME / "org/ws/episodes" / where
    lines, tl, t = json.loads((ep / "lines.json").read_text(encoding="utf-8"))["lines"], json.loads((ep / "timeline.json").read_text(encoding="utf-8")), time.time()
    got = hear.listen(name, ep / "audio/vo.wav", tl, lines, R)
    named = {x["id"]: hear.compare(x["id"], R.norm_words(x["text"], hear.LANG), R.norm_words(got[x["id"]], hear.LANG))[1] for x in lines}
    named = {k: [(b["script"], b["heard"]) for b in v] for k, v in named.items() if v}
    try:
        import resource

        mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    except ImportError:
        mb = 0
    print("LISTENER " + json.dumps({"name": name, "voices": "one" if where == "listen" else "eight people", "lang": hear.LANG, "named": len(named), "of": len(lines), "seconds": round(time.time() - t), "MB": mb, "what": named}, ensure_ascii=False), flush=True)


def pitch(ep: Path, tl: dict, lines: list, low: int = 70) -> dict:
    """The middle pitch (Hz) of every line, by autocorrelation on its voiced moments: is a feeling really spoken? low = the deepest pitch it
    looks for: 45 hears the big and the deep person, but it also takes a breath for a voice now and then, too rough for the small step of a feeling."""
    import numpy as np
    import org_rules as R
    import soundfile as sf

    x, sr = sf.read(str(ep / "audio/vo.wav"), dtype="float32", always_2d=True)
    x, out = x.mean(1)[:: sr // 12000], {}
    sr = sr / (sr // 12000)
    for ln in lines:
        t0, t1 = R.line_span(tl, ln["id"])
        y, got, n = x[int(t0 * sr):int(t1 * sr)], [], int(.06 * sr)
        for i in range(0, len(y) - n, n // 2):
            w = y[i: i + n] * np.hanning(n)
            if (w ** 2).mean() < .08 * (y ** 2).mean():
                continue
            c = np.correlate(w, w, "full")[n - 1:]
            a, b = int(sr / 420), int(sr / low)
            k = a + int(c[a:b].argmax())
            if c[k] > .45 * c[0]:
                got.append(sr / k)
        out[ln["id"]] = float(np.median(got)) if got else 0.
    return out


def main() -> int:
    if len(sys.argv) > 3:
        heard_by(sys.argv[3], sys.argv[4])
        return 0
    import studio as S
    from desk import org_voice as V
    from desk import story_craft

    ep = S.WS / "episodes/listen"
    ep.mkdir(parents=True, exist_ok=True)
    spec = json.loads(SCRIPT.read_text(encoding="utf-8"))
    tones: dict = {}
    for name in ("plain", "felt"):      # the same lines twice: everybody plain, then every line with a feeling
        for i, x in enumerate(spec["lines"]):
            x["feel"], x["size"] = ("plain", "mid") if name == "plain" else (list(story_craft.FEEL)[1:][i % (len(story_craft.FEEL) - 1)], ("long", "mid", "short")[i % 3])
        (ep / "lines.json").write_text(json.dumps(spec, ensure_ascii=False), encoding="utf-8")
        V.make(ep, "edge", engines=S.spoken_once(ep, V), st=V.settings(S.LANG))
        tl = json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
        tones[name] = pitch(ep, tl, spec["lines"])
        tones.setdefault("deep", pitch(ep, tl, spec["lines"], 45))      # of the plain voice
    wrong = []
    for x in spec["lines"]:
        a, b, want = tones["plain"][x["id"]], tones["felt"][x["id"]], story_craft.feeling(x)[1]
        print("FEELING " + json.dumps({"lang": S.LANG, "line": x["id"], "feel": x["feel"], "plain_hz": round(a), "felt_hz": round(b), "asked": want}), flush=True)
        if abs(want - 1) >= .03 and a and b and (b / a - 1) * (want - 1) <= 0:
            wrong.append(x["id"])
    print(f"FEELINGS {S.LANG}: {len(wrong)} lines moved the wrong way {wrong}", flush=True)
    loose = people(S, V, spec, tones["deep"])
    from desk import hear

    for where in ("listen", "listen_people"):
        for name in (hear.FIRST, hear.BEST):
            subprocess.run([sys.executable, __file__, str(HOME), str(SCRIPT), name, where], check=False)      # each in its own process: the memory is its own
    return int(len(wrong) > 1 or loose)


def people(S, V, spec: dict, plain: dict) -> bool:
    """Every line by another person, all from the one voice."""
    import numpy as np
    import soundfile as sf
    from desk import persons

    ep, names = S.WS / "episodes/listen_people", list(persons.SETTINGS)
    ep.mkdir(parents=True, exist_ok=True)
    for i, x in enumerate(spec["lines"]):
        x.update(feel="plain", who=names[i % len(names)])
    her = {"en": "en-US-AvaNeural", "hi": "hi-IN-SwaraNeural"}[S.LANG]      # "man" is made from a woman's voice: from a man's it only gets muddy
    spec["voices"] = {n: f"edge:{her} man" if n == "man" else n for n in names}
    (ep / "lines.json").write_text(json.dumps(spec, ensure_ascii=False), encoding="utf-8")
    V.make(ep, "edge", engines=S.spoken_once(ep, V), st=V.settings(S.LANG))
    now = pitch(ep, json.loads((ep / "timeline.json").read_text(encoding="utf-8")), spec["lines"], 45)
    x, sr = sf.read(str(ep / "audio/vo.wav"), dtype="float32")
    db = [20 * np.log10(V.loud(x[int(k["start"] * sr):int(k["end"] * sr)])) for k in json.loads((ep / "kit_timeline.json").read_text(encoding="utf-8"))]
    off = []
    for ln in spec["lines"]:
        a, b, want = plain[ln["id"]], now[ln["id"]], persons.setting(ln["who"])[0]
        got = 12 * np.log2(b / a) if a and b else 0.
        print("PERSON " + json.dumps({"lang": S.LANG, "line": ln["id"], "who": ln["who"], "narrator_hz": round(a), "hz": round(b), "moved": round(float(got), 1), "asked": want}), flush=True)
        off += [ln["id"]] if ln["who"] != "man" and abs(got - want) > 1.5 else []
    print(f"PEOPLE {S.LANG}: rubberband {persons.has_rubberband()}, {len(off)} lines off their pitch {off}, loudest against quietest line {max(db) - min(db):.2f} dB", flush=True)
    return len(off) > 2 or max(db) - min(db) > 1


if __name__ == "__main__":
    raise SystemExit(main())
