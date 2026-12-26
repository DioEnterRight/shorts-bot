"""Does a FREE MODEL get through a free skill? One free model (FreeLLMAPI) is the maker: it gets the skill's SKILL.md and nothing else of ours, and says one step at a time what it wants to run, read or
write. This file is only its hands, the buyer and the fresh chats of the judge. Script, voice and camera plan; nothing is drawn, nothing is posted.

  python sz/ours/skills/free_proof.py org-free-hindi <skill folder> <studio folder> "<the buyer's answers>"      (in CI: .github/workflows/skill-proof.yml)
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from pipeline import freellm
from pipeline.common import load_config

TURNS, KEEP, CUT = 70, 9, 34000
RULES = """You are the maker. Below is the skill you follow. The setup is done, you stand in the studio folder. You cannot run anything yourself: every answer is ONE JSON object, one of
{"run": "python studio.py ..."}   {"read": "path of one file"}   {"write": "path of one file", "text": "its whole new content"}   {"say": "what you show or ask the buyer"}   {"done": "one sentence"}
Write a JSON file as text with its quotes escaped. When the judge is needed the studio is answered by a fresh chat for you: go on with what it named.
The work ends when the camera plan has passed its judge: then answer done. Do not run look, stills, precheck, draw or package.

THE SKILL:
"""


def main(skill: str, folder: str, home: str, buyer: str) -> int:
    cfg, home, log = load_config(), Path(home).resolve(), []
    cfg["freellm"]["max_calls_per_video"] = 260
    cfg["freellm"]["models"] = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3-flash-preview", "Qwen3.5-397B-A17B"]      # named, so that the proof says what it proves
    budget = freellm.Budget(cfg)
    py = next(p for p in (home / ".venv/bin/python", home / ".venv/Scripts/python.exe") if p.exists())
    chat = lambda msgs: freellm.chat(cfg, msgs, budget)

    def run(args: list[str]) -> tuple[int, str]:
        p = subprocess.run([str(py), *args], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        return p.returncode, (p.stdout + p.stderr)[-6000:]

    def judged(args: list[str]) -> str:
        """The command; every question for a fresh judge goes to a new chat that sees only that file."""
        for _ in range(4):
            rc, out = run(args)
            asks = re.findall(r"Read (\S.*?\.ask\.md) and do", out)
            if rc != 3 or not asks:
                return out
            for q in map(Path, asks):
                j = freellm.extract_json(chat([{"role": "user", "content": q.read_text(encoding="utf-8") + "\n\nYou cannot write files: answer with the JSON object itself."}]))
                q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text(json.dumps(j, ensure_ascii=False), encoding="utf-8")
        return out

    def do(j: dict) -> str:
        if "run" in j:
            a = [x[0] or x[1] or x[2] for x in re.findall(r"\"([^\"]*)\"|'([^']*)'|(\S+)", str(j["run"]))]
            if a[:2] != ["python", "studio.py"] or len(a) < 3 or a[2] in ("look", "stills", "precheck", "draw", "package", "thing"):
                return "Only python studio.py with script, voice and camera steps can be run here."
            out = judged(a[1:])
            named = sorted(set(re.findall(r"^  (l\d+): the script says", out, re.MULTILINE)))
            if a[2] == "voice" and named:       # nobody may wave a word through: a better listener hears the named lines
                _, more = run(["-m", "desk.hear", f"org/ws/episodes/{a[3]}", "--model", "large-v3"])
                out += "\nThe buyer's better listener heard the named lines again:\n" + more
            return out
        name = str(j.get("read") or j.get("write") or "")
        if name:
            p = (home / name).resolve()
            if not p.is_relative_to(home) and not (("read" in j) and p.is_relative_to(Path(folder).resolve())):
                return "That file is outside the studio."
            if "read" in j:
                return p.read_text(encoding="utf-8")[:CUT] if p.is_file() else f"there is no file {name}"
            if p.suffix not in (".json", ".md"):
                return "Only .json and .md files are written in these steps."
            text = j.get("text")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text if isinstance(text, str) else json.dumps(text, ensure_ascii=False, indent=1), encoding="utf-8")
            return f"written: {name}"
        return "The buyer says: yes, go on." if "say" in j else "Answer with one of the five JSON forms."

    system = {"role": "system", "content": RULES + (Path(folder) / "SKILL.md").read_text(encoding="utf-8")}
    talk = [{"role": "user", "content": f"I am the buyer, my answers in advance: {buyer} Pick the voice you suggest. Begin."}]
    end = "ran out of turns"
    for n in range(TURNS):
        try:
            old = [dict(m, content=m["content"][:700] + " ...") if len(m["content"]) > 900 else m for m in talk[1:-KEEP]]
            raw = chat([system, talk[0], *old, *(talk[-KEEP:] if len(talk) > KEEP else talk[1:])])
            j = freellm.extract_json(raw)
        except ValueError as e:
            j, raw = {}, f"(no JSON: {e})"
        got = do(j)
        log.append({"turn": n, "asked": j, "got": got[-3000:]})
        print(f"--- {n}: {json.dumps(j, ensure_ascii=False)[:300]}\n    -> {got[-500:]}", flush=True)
        talk += [{"role": "assistant", "content": raw[:CUT]}, {"role": "user", "content": got[:CUT]}]
        if "done" in j:
            end = str(j["done"])
            break
    passed = {}
    for q in (home / "org/ws/qc").glob("*/director_*.json"):
        if q.stem in ("director_script", "director_camera"):
            passed[q.stem[9:]] = json.loads(q.read_text(encoding="utf-8")).get("verdict")
    voice = [json.loads(p.read_text(encoding="utf-8")) for p in (home / "org/ws/episodes").glob("*/audio/transcript_check.json")]
    res = {"skill": skill, "end": end, "turns": len(log), "script": passed.get("script"), "camera": passed.get("camera"), "voice_heard": [v["similarity"] for v in voice], "models": freellm.month_usage().get("by_model")}
    (home / "free_proof.json").write_text(json.dumps({"result": res, "log": log}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("RESULT " + json.dumps(res, ensure_ascii=False))
    return 0 if passed.get("script") == passed.get("camera") == "pass" and voice and voice[0]["similarity"] >= .99 else 1


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:5]))
