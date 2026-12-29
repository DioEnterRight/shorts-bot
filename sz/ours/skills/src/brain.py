"""How a judge is asked. No key, no account, no program in between: the question is written to a file, a FRESH reader answers it in another file, and the same
command is run again. A judge that made the film itself is no judge, so the reader must be a new helper or a new chat that knows nothing of the work."""
import hashlib
import json
import re
import shutil
from pathlib import Path

USED = {"claude": 0, "free": 0, "limit": ""}
HERE = {"folder": None, "most": None, "answers": [], "open": [], "maker": []}      # studio.py sets the video's folder; most = pictures one reader can open


class Waiting(SystemExit):
    """The question is written, the answer is not there yet."""

    def __init__(self, ask: Path, answer: Path):
        super().__init__(3)
        self.ask, self.answer = ask, answer


def ask(prompt, files, to="judge"):
    """to = "maker": the judge has a question for whoever made the film; that one is answered by the maker, not by a fresh reader."""
    d = Path(HERE["folder"])
    files = [Path(f) for f in files if Path(f).exists()][: HERE["most"]]
    key = hashlib.sha256((prompt + "|".join(f.name for f in files)).encode("utf-8")).hexdigest()[:12]
    question, answer, pics = d / f"{key}.ask.md", d / f"{key}.answer.json", d / key
    if answer.exists():
        t = answer.read_text(encoding="utf-8-sig")
        m = re.search(r"\{.*\}", t, re.DOTALL)
        try:
            json.loads(m[0])
            HERE["answers"].append(answer)
            return t
        except (TypeError, ValueError):
            answer.replace(answer.with_suffix(".unreadable"))
    d.mkdir(parents=True, exist_ok=True)
    shown = []
    for f in files:
        pics.mkdir(exist_ok=True)
        shutil.copyfile(f, pics / f.name)
        shown.append(str((pics / f.name).resolve()))
    pic = ("\n\nPICTURES. Open every one of them and look, before you answer:\n" + "\n".join(shown)) if shown else ""
    who = ("You are the judge. You did not make this and you know nothing else about it. Read only this file" + (" and the pictures it lists" if shown else "")) if to == "judge" else (
        "You are the maker of this film. The judge named the points below without knowing your plan. Look at your film.js before you answer; an honest \"mistake\" costs nothing, a claim that is not true is found out")
    question.write_text(who
                        + f". Change no other file.\nWrite your answer, the JSON object alone, to: {answer.resolve()}\n" + ("" if shown else 'There are no pictures in this step: write "sight": "none".\n') + f"\n{prompt}{pic}\n", encoding="utf-8")
    if to == "maker":
        HERE["maker"].append(question.resolve())
        raise Waiting(question.resolve(), answer.resolve())
    HERE["open"].append(question.resolve())      # a film is read in parts: every part that still needs a reader
    raise Waiting(question.resolve(), answer.resolve())


def answer_of(prompt, files) -> Path:
    key = hashlib.sha256((prompt + "|".join(f.name for f in [Path(f) for f in files if Path(f).exists()][: HERE["most"]])).encode("utf-8")).hexdigest()[:12]
    return Path(HERE["folder"]) / f"{key}.answer.json"


def forget(one: Path | None = None):
    """The answers used in this run could not be read as a verdict: ask again next time. one: only this answer."""
    if one:
        if one.exists():
            one.replace(one.with_suffix(".refused"))
        HERE["answers"] = [a for a in HERE["answers"] if a != one]
        return
    for a in HERE["answers"]:
        if a.exists():
            a.replace(a.with_suffix(".refused"))
    HERE["answers"].clear()


def call_claude(prompt, **_):
    return ask(prompt, [])


def _call_claude(prompt, *_, **__):
    return ask(prompt, [])
