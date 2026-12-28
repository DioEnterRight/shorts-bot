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
LIKED = ("gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3-flash", "qwen3.5-397b", "qwen3.8", "glm-5", "nemotron-3-ultra", "deepseek-v4", "kimi-k2", "minimax", "qwen3-next", "mistral-large", "nemotron-3-super", "gemma-4-31b", "gemini-2.5-flash", "llama-4-maverick", "llama-3.3-70b", "qwen3-32b")      # best first; what is there today decides
WISH = "One wish: make the last line a little warmer. And one question: who is the person in line 2? Change it, let the judge read it again, then show me once more."
RULES = """You are the maker. Below is the skill you follow. The setup is done, you stand in the studio folder. You cannot run anything yourself: every answer is ONE JSON object, one of
{"run": "python studio.py ..."}   {"read": "path of one file"}   {"write": "path of one file", "text": "its whole new content"}   {"say": "what you show or ask the buyer"}   {"done": "one sentence"}
Write a JSON file as text with its quotes escaped. When the judge is needed the studio is answered by a fresh chat for you: go on with what it named.
The work ends when the look picture has passed its judge and the buyer has said yes to it: then answer done. Do not run precheck, draw or package.

THE SKILL:
"""


class Paused(RuntimeError):
    """The free quota of today is used up: the work so far is kept."""


def rest(why: str) -> float:
    """Seconds a refused model rests: what the refusal names; a model without a key or unknown there is out for good."""
    if "usable provider key" in why or ("HTTP 4" in why and "HTTP 429" not in why and "HTTP 408" not in why):
        return 9e6
    m = re.search(r"reset ~(\d+)\s*([smhd])", why)
    return max(20, int(m[1]) * {"s": 1, "m": 60, "h": 3600, "d": 86400}[m[2]]) + 5 if m else 300


def tally(book: dict, model: str, began: float, why: str = "", pics: bool = False) -> None:
    """What each free model really gave today: answers, seconds, pictures read, and what it said when it stopped. The table in guide/free_keys.md rests on it."""
    b = book.setdefault(model, {"answers": 0, "with_pictures": 0, "seconds": 0, "refused": {}, "last_answer": None})
    if not why:
        b.update(answers=b["answers"] + 1, with_pictures=b["with_pictures"] + pics, seconds=round(b["seconds"] + time.time() - began, 1), last_answer=time.strftime("%H:%M", time.gmtime()))
        return
    kind = next((k for k, w in (("no key", "usable provider key"), ("no JSON mode", "response_format"), ("timeout", "timeout"), ("used up or resting", "HTTP 429"), ("used up or resting", "rate_limited")) if w in why), "error of the provider")
    b["refused"][kind] = b["refused"].get(kind, 0) + 1


def main(skill: str, folder: str, home: str, buyer: str) -> int:
    cfg, home, log = load_config(), Path(home).resolve(), []
    f = freellm.settings(cfg)
    ranked: list[str] = []

    def look_again() -> None:
        """The models that are ready now, best first. A used-up one is missing in the list until its day begins, so it is read again whenever all others rest."""
        with urllib.request.urlopen(urllib.request.Request(f["base_url"] + "/models?available=true", headers={"Authorization": "Bearer " + f["key"]}), timeout=60) as r:
            there = [m["id"] for m in json.loads(r.read())["data"] if "gpt" not in m["id"].lower()]
        now = list(dict.fromkeys(m for want in LIKED for m in [*there, *ranked] if want in m.lower() and "lite" not in m.lower()))
        if now != ranked:
            print("free models now:", now, "| the others:", [m for m in there if m not in now], flush=True)
            ranked[:] = now

    look_again()
    cfg["freellm"]["max_calls_per_video"] = 9999      # refused calls are no calls; the answers are counted below
    budget = freellm.Budget(cfg)
    py = next(p for p in (home / ".venv/bin/python", home / ".venv/Scripts/python.exe") if p.exists())

    book: dict = {}
    pause, heard, answers = {}, [time.time()], [0]      # model -> not before; a refused model rests, another one goes on
    last = time.time() + 60 * float(os.environ.get("FREE_MINUTES") or 330)      # after that the work is put away and goes on in a later run

    def chat(msgs):
        if answers[0] >= CALLS:
            raise RuntimeError(f"stopped by this proof: {CALLS} answers used")
        while True:
            for m in ranked:
                if pause.get(m, 0) > time.time():
                    continue
                cfg["freellm"]["models"], began = [m], time.time()
                try:
                    text = freellm.chat(cfg, msgs, budget, attempts=1)
                    tally(book, m, began, pics=isinstance(msgs[-1]["content"], list))
                    answers[0], heard[0] = answers[0] + 1, time.time()
                    return text
                except RuntimeError as e:
                    tally(book, m, began, str(e))
                    pause[m] = time.time() + rest(str(e))
            look_again()
            if any(m not in pause for m in ranked):
                continue
            ready = min(pause.values(), default=0)      # a free key pauses for minutes or for the day; a buyer waits too
            if time.time() - heard[0] > 3600:      # an hour without one answer: give the machine back (counted refusals gave up after minutes: one round over all models is 16 of them)
                raise Paused(f"no answer for an hour, start again after 08:00 UTC, when the Gemini day begins")
            if ready > last:
                raise Paused(f"every free model rests until {time.strftime('%d %b %H:%M', time.gmtime(ready))} UTC")
            print(f"all free models rest, {max(0, ready - time.time()) / 60:.0f} minutes", flush=True)
            time.sleep(min(600, max(5, ready - time.time())))

    def run(args: list[str]) -> tuple[int, str]:
        p = subprocess.run([str(py), *args], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        return p.returncode, (p.stdout + p.stderr)[-60000:]

    def asked_json(msgs: list) -> dict:
        """A judge's answer. One without JSON is asked again: on 28 Dec such an answer ended the whole proof after 14 good turns."""
        for _ in range(4):
            try:
                return freellm.extract_json(chat(msgs))
            except ValueError as e:
                print(f"a judge answered without JSON ({e}), asked again", flush=True)
        raise Paused("a judge answered four times without JSON")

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
                j = asked_json([{"role": "user", "content": [{"type": "text", "text": text + "\nThe pictures are attached in this order: " + ", ".join(p.name for p in pics)}, *see] if see else text}])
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
                return "Only .json, .md and .js files inside org/ws/episodes/<video>/ are written. Every file of yours belongs there."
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
        if j:      # a free maker often sends the content of the file alone
            return 'NOTHING WAS WRITTEN: the content alone is no step. Send it again as {"write": "path of the file", "text": "its whole content"}.'
        return "Answer with one of the five JSON forms."

    system = {"role": "system", "content": RULES + (Path(folder) / "SKILL.md").read_text(encoding="utf-8")}
    talk = [{"role": "user", "content": f"I am the buyer, my answers in advance: {buyer} Pick the voice you suggest. Begin."}]
    end, saved = "ran out of turns", home / "free_state.json"
    if saved.is_file():
        old = json.loads(saved.read_text(encoding="utf-8"))
        talk, log, asked, answers = old["talk"], old["log"], old["asked"], old["answers"]
        print(f"goes on after turn {len(log)}", flush=True)
    def keep() -> None:
        saved.write_text(json.dumps({"talk": talk, "log": log, "asked": asked, "answers": answers}, ensure_ascii=False), encoding="utf-8")

    used = lambda: sum(int(freellm.month_usage().get(k, 0)) for k in ('prompt_tokens', 'completion_tokens'))
    start = used()
    for n in range(len(log), TURNS):
        if used() - start > TOKENS:
            end = f'stopped by this proof: {TOKENS:,} tokens used'
            break
        try:
            raw = chat([system, *talk])
            try:
                j = freellm.extract_json(raw)
            except ValueError as e:
                j, raw = {}, f"(no JSON: {e})"
            got = do(j)      # a step that stopped in the middle is asked again in the next run
        except Paused as e:
            end = f"PAUSED: {e}"
            break
        log.append({"turn": n, "asked": j, "got": got[-3000:]})
        print(f"--- {n}: {json.dumps(j, ensure_ascii=False)[:300]}\n    -> {got[-500:]}", flush=True)
        talk += [{"role": "assistant", "content": raw}, {"role": "user", "content": got}]
        keep()
        if "done" in j:
            end = str(j["done"])
            break
    keep()
    passed = passed_steps()
    voice = [json.loads(p.read_text(encoding="utf-8")) for p in (home / "org/ws/episodes").glob("*/audio/transcript_check.json")]
    res = {"skill": skill, "end": end, "turns": len(log), "script": passed.get("script"), "camera": passed.get("camera"), "look": passed.get("look"), "buyer_wish": bool(asked), "voice_heard": [v["similarity"] for v in voice], "models": freellm.month_usage().get("by_model")}
    (home / "free_proof.json").write_text(json.dumps({"result": res, "log": log}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("MEASURED " + json.dumps(book))
    print("RESULT " + json.dumps(res, ensure_ascii=False))
    if end.startswith("PAUSED"):
        return 75
    return 0 if len(passed) == 3 and voice and voice[0]["similarity"] >= .99 else 1


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:5]))
