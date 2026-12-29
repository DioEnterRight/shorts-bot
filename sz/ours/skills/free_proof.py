"""Does a free skill bring a video through with FREE MODELS alone? This file only starts what a buyer gets, free_run.py of the built skill, up to the judged look picture (small, the processor draws), and
counts: every step's calls, words in and out, seconds, and what each model said when it stopped. Nothing is posted.

  python sz/ours/skills/free_proof.py org-free-hindi <skill folder> <studio folder> "<the buyer's answers>"      (in CI: .github/workflows/skill-proof.yml)
"""
import json
import re
import subprocess
import sys
from pathlib import Path


def answers(buyer: str) -> list[str]:
    """The buyer's answers in one text ("Topic: ... Language ... Style: ... Mood: ...") as the runner's options. What the skill does not know as a mood or a style is left to it."""
    part = lambda k: (re.search(rf"(?s)\b{k}: *(.+?)\.?\s*(?=(?:Topic|Language|Style|Mood|Voice)\b|$)", buyer) or ("", ""))[1].strip()
    style, moods = part("Style"), "calm serious tense sly shock sad grand hopeful curious intimate busy playful funny".split()
    mood = [m for m in moods if re.search(rf"\b{m}\b", part("Mood"))][:3]
    return ["--topic", part("Topic"), *(["--style", style] if re.fullmatch(r"[a-z_]+", style) else []), *(["--mood", ",".join(mood)] if mood else [])]


def counted(st: dict) -> tuple[dict, dict]:
    """-> ({step: calls}, {step: everything that was measured})"""
    c = st.get("count", {})
    return {k: x["calls"] for k, x in c.items()}, c


def main(skill: str, folder: str, home: str, buyer: str) -> int:
    home = Path(home).resolve()
    py = next((p for p in (home / ".venv/bin/python", home / ".venv/Scripts/python.exe") if p.exists()), sys.executable)
    old = json.loads((home / "free_state.json").read_text(encoding="utf-8")) if (home / "free_state.json").is_file() else None      # unpacked before: that video goes on
    how = answers(buyer) if old is None else ["--again"] if old.get("end") == "stuck" else []
    p = subprocess.Popen([str(py), "-u", "free_run.py", "--yes", "--until", "look", *how], cwd=home, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
    end = ""
    for line in p.stdout:
        print(line, end="", flush=True)
        end = line.strip() or end
    rc = p.wait()
    saved = home / "free_state.json"
    st = json.loads(saved.read_text(encoding="utf-8")) if saved.is_file() else {}
    qc, ep = home / "org/ws/qc" / st.get("video", "-"), home / "org/ws/episodes" / st.get("video", "-")
    read = lambda f: json.loads(f.read_text(encoding="utf-8")) if f.is_file() else {}
    passed = {k: v for k in ("script", "camera", "look") if (v := read(qc / f"director_{k}.json").get("verdict"))}
    heard = read(ep / "audio/transcript_check.json").get("similarity")
    calls, steps = counted(st)
    res = {"skill": skill, "end": end, "calls": sum(calls.values()), **{k: passed.get(k) for k in ("script", "camera", "look")}, "voice_heard": heard, "models": {m: b["answers"] for m, b in st.get("book", {}).items() if b["answers"]}}
    (home / "free_proof.json").write_text(json.dumps({"result": res, "steps": steps, "models": st.get("book")}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("CALLS " + json.dumps(calls))
    print("STEPS " + json.dumps(steps))
    print("MEASURED " + json.dumps(st.get("book", {})))
    print("RESULT " + json.dumps(res, ensure_ascii=False))
    if rc in (75, 76):
        return 75
    return 0 if rc == 0 and list(passed.values()) == ["pass"] * 3 and (heard or 0) >= .99 else 1


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:5]))
