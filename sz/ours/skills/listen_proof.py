"""Which free listener hears a right voice as right? The same two scripts (tests/fixtures) are spoken once by the skills' own free voices and heard by every listener: how many lines does each one name
although the voice is right, how long does it take, how much memory. The first listener of the setup (setup.py) and the second one (desk/hear.py BEST) are chosen by these numbers.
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


def heard_by(name: str) -> None:
    import org_rules as R
    from desk import hear

    ep = HOME / "org/ws/episodes/listen"
    lines, tl, t = json.loads((ep / "lines.json").read_text(encoding="utf-8"))["lines"], json.loads((ep / "timeline.json").read_text(encoding="utf-8")), time.time()
    got = hear.listen(name, ep / "audio/vo.wav", tl, lines, R)
    named = {x["id"]: hear.compare(x["id"], R.norm_words(x["text"], hear.LANG), R.norm_words(got[x["id"]], hear.LANG))[1] for x in lines}
    named = {k: [(b["script"], b["heard"]) for b in v] for k, v in named.items() if v}
    try:
        import resource

        mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    except ImportError:
        mb = 0
    print("LISTENER " + json.dumps({"name": name, "lang": hear.LANG, "named": len(named), "of": len(lines), "seconds": round(time.time() - t), "MB": mb, "what": named}, ensure_ascii=False), flush=True)


def main() -> int:
    if len(sys.argv) > 3:
        heard_by(sys.argv[3])
        return 0
    import studio as S
    from desk import org_voice as V

    ep = S.WS / "episodes/listen"
    ep.mkdir(parents=True, exist_ok=True)
    (ep / "lines.json").write_text(SCRIPT.read_text(encoding="utf-8"), encoding="utf-8")
    V.make(ep, "edge", st=V.settings(S.LANG))
    for name in (("small", "medium", "large-v3-turbo", "large-v3") if S.LANG == "hi" else ("small.en", "medium.en", "large-v3-turbo", "large-v3")):
        subprocess.run([sys.executable, __file__, str(HOME), str(SCRIPT), name], check=False)      # each in its own process: the memory is its own
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
