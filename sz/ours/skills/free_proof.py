"""Does a FREE MODEL get through a free skill? One free model (FreeLLMAPI) is the maker: it gets the skill's SKILL.md and nothing else of ours, and says one step at a time what it wants to run, read or
write. This file is only its hands, the buyer and the fresh chats of the judge. From the script to the judged look picture (small, the processor draws); nothing is posted.

  python sz/ours/skills/free_proof.py org-free-hindi <skill folder> <studio folder> "<the buyer's answers>"      (in CI: .github/workflows/skill-proof.yml)
"""
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from pipeline import freellm
from pipeline.common import load_config

TURNS, CALLS, TOKENS = 90, 170, 2_500_000      # this proof lives on the same free quota as the daily videos: it stops by itself
LIKED = ("gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3-flash", "qwen3.5-397b", "qwen3.8", "glm-5", "nemotron-3-ultra")      # best first; what is there today decides
WISH = "One wish: make the last line a little warmer. And one question: who is the person in line 2? Change it, let the judge read it again, then show me once more."
RULES = """You are the maker. Below is the skill you follow. The setup is done, you stand in the studio folder. You cannot run anything yourself: every answer is ONE JSON object, one of
{"run": "python studio.py ..."}   {"read": "path of one file"}   {"write": "path of one file", "text": "its whole new content"}   {"say": "what you show or ask the buyer"}   {"done": "one sentence"}
Write a JSON file as text with its quotes escaped. When the judge is needed the studio is answered by a fresh chat for you: go on with what it named.
The work ends when the look picture has passed its judge and the buyer has said yes to it: then answer done. Do not run precheck, draw or package.

THE SKILL:
"""


def main(skill: str, folder: str, home: str, buyer: str) -> int:
    cfg, home, log = load_config(), Path(home).resolve(), []
    cfg["freellm"]["max_calls_per_video"] = CALLS
    f = freellm.settings(cfg)
    with urllib.request.urlopen(urllib.request.Request(f["base_url"] + "/models?available=true", headers={"Authorization": "Bearer " + f["key"]}), timeout=60) as r:
        there = [m["id"] for m in json.loads(r.read())["data"] if "gpt" not in m["id"].lower()]
    cfg["freellm"]["models"] = [m for want in LIKED for m in there if want in m.lower() and "lite" not in m.lower()][:12]
    print("free models of today:", cfg["freellm"]["models"], "of", len(there), there[:60], flush=True)
    cfg["freellm"]["models"].append("auto:smart")      # whatever free model answers when the good ones have used up their day
    budget = freellm.Budget(cfg)
    py = next(p for p in (home / ".venv/bin/python", home / ".venv/Scripts/python.exe") if p.exists())

    def chat(msgs):
        for wait in (0, 90, 420, 600, 900):      # a free key pauses for minutes; a buyer waits too
            time.sleep(wait)
            try:
                return freellm.chat(cfg, msgs, budget)
            except RuntimeError as e:
                if "every model failed" not in str(e) or wait == 900:
                    raise
                print("all free models pause, waiting", flush=True)

    def run(args: list[str]) -> tuple[int, str]:
        p = subprocess.run([str(py), *args], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        return p.returncode, (p.stdout + p.stderr)[-60000:]

    def judged(args: list[str]) -> str:
        """The command; every question for a fresh judge goes to a new chat that sees only that file."""
        for _ in range(4):
            rc, out = run(args)
            asks = re.findall(r"Read (\S.*?\.ask\.md) and do", out)
            if rc != 3 or not asks:
                return out
            for q in map(Path, asks):
                text, pics = q.read_text(encoding="utf-8") + "\n\nYou cannot write files: answer with the JSON object itself.", sorted(q.with_name(q.name.split(".")[0]).glob("*.*"))
                see = [{"type": "image_url", "image_url": {"url": f"data:image/{'png' if p.suffix == '.png' else 'jpeg'};base64,{base64.b64encode(p.read_bytes()).decode()}"}} for p in pics]
                j = freellm.extract_json(chat([{"role": "user", "content": [{"type": "text", "text": text + "\nThe pictures are attached in this order: " + ", ".join(p.name for p in pics)}, *see] if see else text}]))
                q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text(json.dumps(j, ensure_ascii=False), encoding="utf-8")
        return out

    asked: list[int] = []

    def passed_steps() -> dict:
        got = {q.stem[9:]: json.loads(q.read_text(encoding="utf-8")).get("verdict") for q in (home / "org/ws/qc").glob("*/director_*.json") if q.stem in ("director_script", "director_camera", "director_look")}
        return {k: v for k, v in got.items() if v == "pass"}

    def do(j: dict) -> str:
        if "run" in j:
            a = [x[0] or x[1] or x[2] for x in re.findall(r"\"([^\"]*)\"|'([^']*)'|(\S+)", str(j["run"]))]
            if a[:2] != ["python", "studio.py"] or len(a) < 3 or a[2] in ("precheck", "draw", "package"):
                return "Only python studio.py, up to the look step, can be run here."
            out = judged(a[1:])
            if a[2] == "voice" and "Every line named above is open" in out and "--second" not in a:       # nobody may wave a word through: the better listener hears the named lines
                out += "\nThe better listener (--second) heard them again:\n" + judged(["studio.py", "voice", a[3], "--second"])
            return out
        name = str(j.get("read") or j.get("write") or "")
        if name:
            p = (home / name).resolve()
            if not p.is_relative_to(home) and not (("read" in j) and p.is_relative_to(Path(folder).resolve())):
                return "That file is outside the studio."
            if "read" in j:
                return p.read_text(encoding="utf-8") if p.is_file() else f"there is no file {name}"
            if p.suffix not in (".json", ".md", ".js") or "episodes" not in p.parts:
                return "Only .json, .md and .js files inside org/ws/episodes/<video>/ are written."
            text = j.get("text")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text if isinstance(text, str) else json.dumps(text, ensure_ascii=False, indent=1), encoding="utf-8")
            return f"written: {name}"
        if "say" in j:      # a buyer like a real one: one wish and one question at the first script he is shown, then yes
            script = "script" in passed_steps() and not asked
            if script:
                asked.append(1)
                return "The buyer says: " + WISH
            return "The buyer says: yes, go on. (I have listened to nothing; a line that is named stays open.)"
        return "Answer with one of the five JSON forms."

    system = {"role": "system", "content": RULES + (Path(folder) / "SKILL.md").read_text(encoding="utf-8")}
    talk = [{"role": "user", "content": f"I am the buyer, my answers in advance: {buyer} Pick the voice you suggest. Begin."}]
    end = "ran out of turns"
    used = lambda: sum(int(freellm.month_usage().get(k, 0)) for k in ('prompt_tokens', 'completion_tokens'))
    start = used()
    for n in range(TURNS):
        if used() - start > TOKENS:
            end = f'stopped by this proof: {TOKENS:,} tokens used'
            break
        try:
            raw = chat([system, *talk])
            j = freellm.extract_json(raw)
        except ValueError as e:
            j, raw = {}, f"(no JSON: {e})"
        got = do(j)
        log.append({"turn": n, "asked": j, "got": got[-3000:]})
        print(f"--- {n}: {json.dumps(j, ensure_ascii=False)[:300]}\n    -> {got[-500:]}", flush=True)
        talk += [{"role": "assistant", "content": raw}, {"role": "user", "content": got}]
        if "done" in j:
            end = str(j["done"])
            break
    passed = passed_steps()
    voice = [json.loads(p.read_text(encoding="utf-8")) for p in (home / "org/ws/episodes").glob("*/audio/transcript_check.json")]
    res = {"skill": skill, "end": end, "turns": len(log), "script": passed.get("script"), "camera": passed.get("camera"), "look": passed.get("look"), "buyer_wish": bool(asked), "voice_heard": [v["similarity"] for v in voice], "models": freellm.month_usage().get("by_model")}
    (home / "free_proof.json").write_text(json.dumps({"result": res, "log": log}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("RESULT " + json.dumps(res, ensure_ascii=False))
    return 0 if len(passed) == 3 and voice and voice[0]["similarity"] >= .99 else 1


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:5]))
