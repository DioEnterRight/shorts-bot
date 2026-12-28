"""The film maker of the story style: walks one film through script -> look -> rough -> mid -> final, with the director after every step.

    python -m pipeline.sz_make mailed-bank                      a story of sz/ours/tests/variety_live/stories.json
    python -m pipeline.sz_make path/to/story.json --upto rough  a story of your own: slug, lang, niche, mood, topic, facts, sources
    python -m pipeline.sz_make --topic "the bank that came by post" --lang en     Claude first finds the facts and their sources

It writes what a step needs, calls the tools that turn it into files, and hands the step to director.run_step, which runs the machine rules, asks the
judge and sends named fixes back here. A step that does not pass stops the film (Stopped): the next step never starts on a refused one. Run it again and
it goes on at the first step without a pass. It never posts, never queues and never writes to data/ by itself: a finished film lies in <episode>/out/.

Who makes what: words by director.write_step (Claude or the free models, each backing up the other). Pictures (design.md, film.js, the upload text) by
Claude working on the episode's files; the free models have no such maker, so a film whose pictures would have to come from them stops with a plain message.
The picture maker has no shell: it reads and writes files, this program runs the tools. It may change its own episode only (checked after every call).
"""

from __future__ import annotations

import argparse
import importlib
import importlib.util
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from pipeline import director, effects, free_story, intended, judge_rules, look, maker_talk, story_craft, sz_sound, variety
from pipeline.common import log

ROOT = Path(__file__).resolve().parents[1]
WS = ROOT / "sz" / "ws"
TOOLS = ROOT / "sz" / "ours" / "tools"
STORIES = ROOT / "sz" / "ours" / "tests" / "variety_live" / "stories.json"
NEED = ("slug", "niche", "topic", "facts", "sources")
ANSWERS = 3          # tries for an answer that is JSON at all
REPAIRS = 2          # how often a fault of the final may be repaired; each time only its own seconds are drawn again
PICTURE_TOOLS = "Read,Write,Edit,Glob,Grep"
PICTURE_TURNS = 150
PICTURE_TIMEOUT = 5400
MODEL = "opus"       # words and pictures of a story film; the daily video's cheaper model (config.yaml) wrote stiff sentences here (26 December 2026)


class Stopped(RuntimeError):
    """The film ends here: a step was refused, or something it needs does not exist."""


def words(prompt: str) -> str:
    """Claude writes (the script, the search for facts). No hidden hand-over: director.write_step hands over to the free models itself."""
    from pipeline import brain

    if brain.USED.get("limit"):
        raise RuntimeError(f"Claude usage limit this run: {brain.USED['limit']}")
    out = brain._call_claude(prompt, "WebSearch,WebFetch", 20, None, None, director.JUDGE_TIMEOUT, MODEL, None)
    brain.USED["claude"] += 1
    return out


# ───────────────────────── tools: each turns the maker's text into files ─────────────────────────
def sh(*cmd, cwd: Path = ROOT, timeout: int = 7200) -> str:
    r = subprocess.run([str(c) for c in cmd], cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
    if r.returncode:
        raise Stopped(f"{Path(str(cmd[1] if len(cmd) > 1 else cmd[0])).name} failed: {(r.stdout + r.stderr).strip()[-900:]}")
    return r.stdout


def tool(name: str):
    """A module of sz/ours/tools."""
    sys.path.insert(0, str(TOOLS))
    try:
        return importlib.import_module(name)
    finally:
        sys.path.remove(str(TOOLS))


def voice(ep: Path) -> None:
    from pipeline import sz_voice

    sz_voice.make(ep)


def listen(ep: Path) -> None:
    """What a listener hears in the finished voice (audio/transcript_check.json, a machine rule of the script step). Without a speech model here the rule says so itself."""
    here = importlib.util.find_spec("faster_whisper") is not None
    ear = Path(os.environ.get("SZ_ASR_PYTHON", "D:/sz_sound1v/venv/Scripts/python.exe"))      # this PC's listener lives in an environment of its own
    r = subprocess.run([sys.executable if here or not ear.exists() else str(ear), str(TOOLS / "sz_rules.py"), str(ep), "transcribe"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    if r.returncode:
        log(f"{ep.name}: nobody listened to the voice ({(r.stdout + r.stderr).strip()[-160:]})")


DESIGN = """

Think the pictures out BEFORE you write the words, and put them into one more key, "design": a list with one text for every sentence ("l1: ..."), 15 to 40 words each: the place, who is there, where every
thing of that line's "shows" lies or stands (use the same names), what the hands do (from where they take a thing, on what surface it ends), the light, what the camera goes to."""


def write_design(ep: Path, story: dict, plan: dict | None, said) -> None:
    """The film's design (the pack's step 2) in the maker's own words. Nothing is made up here: without them sz_rules calls it a stub and the step goes back. The look step writes the full one over it."""
    said = said if isinstance(said, list) else [said] if said else []
    if said:
        (ep / "design.md").write_text(f"# {ep.name}: design\n\nStory: {story['topic']}\n\n" + "\n".join(f"- {x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)}" for x in said)
                                      + "\n\nPlan: " + ", ".join(f"{k} {v.get('id')}" for k, v in (plan or {}).items() if isinstance(v, dict) and v.get("id")) + "\n", encoding="utf-8")


def workspace(ep: Path) -> None:
    """The engine, and our library's models and people, go into the episode (nothing that is already there is overwritten)."""
    if not (ep / "main.js").exists():
        sh("node", "tools/new-episode.mjs", ep.name, "--with", ",".join(tool("look_film").MODULES), cwd=WS)      # every place a look plan can name
        sh("node", "../ours/tools/add-ours.mjs", ep.name, cwd=WS)


def style_target(ep: Path) -> None:
    sh(sys.executable, TOOLS / "sz_rules.py", ep, "look-auto")


def hook(ep: Path) -> None:
    """The first seconds in final quality, with their sound."""
    script, tl = sz_sound.script_of(ep), json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    sh("bash", TOOLS / "render_hook.sh", ep.name, f"{sz_sound.hook_end(script, tl):.2f}")
    hook_sound(ep)


def hook_sound(ep: Path) -> None:
    sz_sound.mix(ep, "mid", hook=True)


def film(ep: Path) -> None:
    """The whole picture, the mix, the channel's own marks, the director's final verdict and the upload checks (finish_episode.py)."""
    sh("bash", TOOLS / "render_chunks.sh", ep.name, timeout=6 * 3600)
    sz_sound.mix(ep, "final")
    r = subprocess.run([sys.executable, str(TOOLS / "finish_episode.py"), str(ep), str(ep / "meta.json")], cwd=ROOT, check=False)
    if r.returncode and not (ep / "out" / "final.mp4").exists():
        raise Stopped("finish_episode.py made no final.mp4 (its message is above)")


DO = {"voice": voice, "listen": listen, "workspace": workspace, "style_target": style_target, "hook": hook, "hook_sound": hook_sound, "film": film}


# ───────────────────────── the picture maker ─────────────────────────
def changed() -> set[str]:
    """Files of the repository that differ from the last commit, the episodes apart."""
    out = subprocess.run(["git", "status", "--porcelain", "--untracked-files=all", "--", ".", ":(exclude)sz/ws/episodes", ":(exclude)sz/ws/qc"], cwd=ROOT, capture_output=True, text=True, check=False).stdout
    return set(out.splitlines())


def draw(ep: Path, prompt: str) -> None:
    """Claude works on the episode's files."""
    from pipeline import brain

    if brain.USED.get("limit"):
        raise Stopped(f"Claude usage limit this run: {brain.USED['limit']}; the free models have no picture maker")
    before = changed()
    brain._call_claude(prompt, PICTURE_TOOLS, PICTURE_TURNS, None, str(WS), PICTURE_TIMEOUT, MODEL, None)
    brain.USED["claude"] += 1
    if out := changed() - before:
        raise Stopped("the picture maker changed files outside its episode: " + ", ".join(sorted(out)[:5]))


PICTURE = {
    "look": """Write design.md (the visual plan: every sentence's place, people, things, light and camera), camera.json (your own camera plan, if it helps, form in the rules: this film's own camera, staging and rhythm, invented from its story) and film.js up to the FIRST FRAME of the film in its real light: place, people, key prop.
Models and people come from the library the episode already holds (props/, cast/, sets/); build only what it lacks, and say so: every module you build new stands in lines.json "models" under its OWN name (never under a library name), because it goes through the model pass before the rough.""",
    "rough": """This is the ONE rough, it is drawn and read once: check everything you can before you write the last line. Finish film.js: the whole film from the first to the last word, every sentence shown, people acting, the camera on the LOOK PLAN's move with the beats of camera.json riding on it (`ride(base, beats)`, lib/camera_ride.js), contacts(t) for everything a hand holds.""",
    "mid": """The hook is drawn once and read once. First repair, in film.js, whatever the rough's reading named (below, if anything). The hook gets its last polish in film.js: hands, faces, light and small movements of the first seconds, and what the notes of the rough named. Check audio/events.json: every visible event of the hook has its sound.""",
    "final": """The picture is finished: do not touch film.js unless a fix below names the picture. Write UPLOAD.md ("## Title", "## Description", at least three #hashtags, "## Pinned comment", no <placeholders>)
and meta.json (title = the one in UPLOAD.md, description, hashtags as a list, comment_hook, language) in the TITLE and DESC options of the VARIETY PLAN, from the facts below only.
Write thumb.json: {{"t": <second of a clean frame>, "hero": [x, y, w, h], "prop": [x, y, w, h], "words": "<up to four words, one in *stars*>"}}, boxes as fractions of that frame; look at the key stills in qc/{slug}/key first.""",
}


def ready(lang: str) -> list[str]:
    """What our own library holds for this language, finished and accepted: the people of cast_en.js / cast_in.js with their row of CHARACTER_STANDARD.md, then the saved models."""
    ours, half, name = ROOT / "sz" / "ours", "hi" if lang == "hi" else "en", "in" if lang == "hi" else "en"
    accepted = re.search(rf"export const CAST_{name.upper()} = \{{([^}}]*)\}}", (ours / "lib" / half / "cast" / f"cast_{name}.js").read_text(encoding="utf-8"))[1]
    standard = (ours / "CHARACTER_STANDARD.md").read_text(encoding="utf-8")
    who = {r[0]: f"{r[1].replace('*', '')}: {r[2]}" for r in re.findall(r"(?m)^\| `(\w+)` \| ([^|]+) \| [^|]+ \| ([^|]+) \|", standard)}
    out = [f"person `{i}` (cast/cast_{name}.js): {who.get(i, i).strip()}" for i in re.findall(r"(\w+):", accepted)]
    for e in json.loads((ours / "lib" / half / "INDEX.json").read_text(encoding="utf-8"))["entries"]:
        if e["source"] == "ours" and e["status"] == "ready" and (g := e.get("tags")):
            out.append(f"model {'/'.join(Path(e['path']).parts[-2:])}: {g['kind']}, {g['region']}, {'-'.join(map(str, g['era']))}")
    return out


def camera_tips(ep: Path, step: str) -> list[str]:
    """What the camera's helpers would look at again: before the rough the plan (camera.json), after it the film itself (qc/<slug>/camera_check.json)."""
    if step == "rough":
        return tool("camera_plan").hints(ep, json.loads((ep / "lines.json").read_text(encoding="utf-8")).get("lines", [])) if (ep / "lines.json").exists() else []
    p = WS / "qc" / ep.name / "camera_check.json"
    return [f"{w['t']} s: {w['msg']}" for w in json.loads(p.read_text(encoding="utf-8")).get("warn", [])[:5]] if p.exists() else []


def picture_task(ep: Path, step: str, story: dict, brief: str, fixes: list | None = None) -> str:
    out = [brief, f"TASK: you work on ONE film, in the folder episodes/{ep.name} (you stand in the workspace; change nothing outside that folder). Read lines.json, timeline.json and design.md there first. The words, "
           "facts and timing are approved: never change them (in lines.json you may only add to shows and models).",
           PICTURE[step].format(slug=ep.name), "FACTS OF THE STORY (nothing else is a fact):\n- " + "\n- ".join(story["facts"])]
    if step in ("look", "rough"):
        out.append("READY IN OUR LIBRARY (accepted; use one where the story's country, year and role fit it, else the pack's own cast and parts; never bend the story to them):\n- " + "\n- ".join(ready(story.get("lang", "en"))))
    if step in ("look", "rough", "mid"):
        out.append(story_craft.CAMERA + "\nThe script's own choices are in lines.json: craft, and feel, react and model_at of every line.")
        before = director.ORDER[director.ORDER.index(step) - 1]
        if said := story_craft.thoughts(director.record(ep, before), before):
            out.append("WHAT THE JUDGE THOUGHT ABOUT THE STORY (no duty, use what makes the film stronger):\n- " + "\n- ".join(said))
    if step in ("look", "rough"):
        out.append(effects.menu(look.moods(director.load_json(ep / "lines.json")), ep.name))
    if step == "look":
        out.append(story_craft.FACES + "\nThe voice is spoken: leave \"size\" as it is. Lines without \"faces\" get them now, in lines.json; the film then acts them in just that length.")
        out.append(intended.MAKER + "\nThe entries of the script stay as they are; add yours. match: a part of the name the thing has in film.js; it holds a word of who, so name the object that way.")
    elif wanted := intended.approved(ep):
        out.append("WANTED BY THE SCRIPT ALTHOUGH IT LOOKS BROKEN (approved; make it clearly meant, so that nobody takes it for a mistake; nothing can be added now):\n- " + "\n- ".join(intended.row(e) for e in wanted if "t0" in e))
    if step in ("rough", "mid", "final"):
        out.append("WHAT LOOKS STRANGE BUT IS RIGHT: write or bring up to date " + maker_talk.NOTES)
    if step in ("rough", "mid") and (tips := camera_tips(ep, step)):
        out.append("ABOUT THE CAMERA (hints for a second look, no duty: keep what is quiet on purpose):\n- " + "\n- ".join(tips))
    if fixes:
        out.append("FIX EXACTLY THESE, keep the rest:\n" + "\n".join("- " + (f if isinstance(f, str) else json.dumps(f, ensure_ascii=False)) for f in fixes))
    out.append("You have no shell: write the files, the program runs and checks them.")
    return "\n\n".join(out)


def thumb(ep: Path) -> None:
    """out/thumb.png from the maker's thumb.json, on a clean still of the film."""
    j = json.loads((ep / "thumb.json").read_text(encoding="utf-8"))
    d = WS / "qc" / ep.name / "thumb"
    sh("node", "tools/render.mjs", f"episodes/{ep.name}/index.html", "--q", "nocap=1&s=2", "--stills", f"{float(j['t']):.2f}", "--dir", f"qc/{ep.name}/thumb", cwd=WS)
    still = max(d.glob("*.*"), key=lambda p: p.stat().st_mtime)
    sh(sys.executable, TOOLS / "thumb.py", ep, "--still", still, "--hero", ",".join(map(str, j["hero"])), "--prop", ",".join(map(str, j["prop"])), "--words", j["words"])


DO["thumb"] = thumb


# ───────────────────────── the story and its script ─────────────────────────
FIND = """Find the facts of a true story for a 45 second Short: {topic}
Read at least two independent sources. Take only what they agree on; leave out what one source alone claims. Answer with ONE JSON object, no other text:
{{"slug": "<two or three words-with-hyphens>", "lang": "{lang}", "niche": "<heist | scam | loophole | business | invention | trick>", "mood": ["<one to three moods>"], "topic": "<one sentence>",
 "facts": ["<six to ten facts>"], "sources": [{{"name": "...", "url": "https://..."}}]}}"""


def answer_json(ask, prompt: str) -> tuple[dict, str]:
    """ask(prompt) -> (text, who); a broken answer is asked for again."""
    from pipeline import freellm

    why = ""
    for _ in range(ANSWERS):
        text, who = ask(prompt)
        try:
            got = freellm.extract_json(text)
        except Exception as e:  # noqa: BLE001 - whatever is wrong with the answer, the next try is the cure
            why = str(e)[:200]
            continue
        if isinstance(got, dict):
            return got, who
        why = "not one JSON object"
    raise Stopped(f"no usable answer in {ANSWERS} tries: {why}")


def story_of(what: str | None, topic: str | None, lang: str, claude=words) -> dict:
    if topic:
        s = answer_json(lambda p: (claude(p), "claude"), FIND.format(topic=topic, lang=lang))[0]
    elif what and Path(what).is_file():
        s = json.loads(Path(what).read_text(encoding="utf-8"))
    else:
        s = next((x for x in json.loads(STORIES.read_text(encoding="utf-8")) if x["slug"] == what), None)
        if s is None:
            raise Stopped(f"no story {what!r} in {STORIES.name}")
    if lack := [k for k in NEED if not s.get(k)]:
        raise Stopped(f"the story lacks {', '.join(lack)}")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", s["slug"]):
        raise Stopped(f"the story's slug is not a plain folder name: {s['slug']!r}")
    if len(s["sources"]) < 2:
        raise Stopped("a true story needs two sources")
    return {"mood": [], "lang": lang, **s}


def script_task(story: dict, plan: dict) -> str:
    v = tool("variety_live")
    hi = story["lang"] == "hi"
    return v.SCRIPT.format(language="Hindi" if hi else "English", lang=story["lang"], topic=story["topic"], niche=story["niche"], facts="\n- ".join(story["facts"]),
                           words=v.own_words(plan) or v.WORDS[story["lang"]], roman='"roman": "...", ' if hi else "")


# ───────────────────────── the walk ─────────────────────────
def named(res: dict) -> str:
    return "; ".join(str(f.get("what", f) if isinstance(f, dict) else f) for f in (res.get("fixes") or [])[:4]) or str(res.get("verdict"))


def told(ep: Path) -> list:
    """What the script step and the voice settled. The picture maker may add to lines.json (what a line shows, the models), never change this."""
    j, tl = (json.loads(p.read_text(encoding="utf-8")) if p.exists() else {} for p in (ep / "lines.json", ep / "timeline.json"))
    return [[(x.get("id"), x.get("text")) for x in j.get("lines", [])], *(j.get(k) for k in ("lang", "facts", "sources", "plant", "twist", "payoff")), tl]


class Film:
    def __init__(self, ep: Path, story: dict, primary=None, claude=words, free=director._free_only, pictures=draw, do=None, run=director.run_step, judges=None, check=director.repairs):
        self.ep, self.story, self.claude, self.free, self.pictures, self.run = Path(ep), story, claude, free, pictures, run
        self.check = check
        self.do, self.primary, self.judges = {**DO, **(do or {})}, primary or director.first("maker"), judges or {}
        self.lang = story["lang"]

    def script(self, brief: str | None = None, fixes: list | None = None) -> str:
        """lines.json: the words, nothing spoken yet."""
        ep, plan = self.ep, variety.load_plan(self.ep)
        task = script_task(self.story, plan) + DESIGN + "\n\n" + story_craft.SCRIPT + "\n" + story_craft.VOICE + "\n" + story_craft.FACES + "\n\n" + intended.MAKER
        if fixes:
            task += "\n\nYOUR LAST ANSWER:\n" + (ep / "lines.json").read_text(encoding="utf-8") + "\n\nFIX EXACTLY THESE, keep the rest:\n- " + "\n- ".join(f if isinstance(f, str) else json.dumps(f, ensure_ascii=False) for f in fixes)
        got, who = answer_json(lambda p: director.write_step("script", p, self.lang, self.primary, self.claude, self.free, niche=self.story["niche"], variety_plan=plan), task)
        if who == "free" and got.get("lines"):      # named lines only, the best version stays, a second reader checks every line against the facts
            got, _, _ = free_story.improve(got, script_task(self.story, plan), self.story["facts"], self.lang, self.free, rounds=3, name=ep.name)
        write_design(ep, self.story, plan, got.pop("design", None))
        got.update(lang=self.lang, niche=self.story["niche"], facts=self.story["facts"], sources=self.story["sources"])
        (ep / "lines.json").write_text(json.dumps(got, ensure_ascii=False, indent=1), encoding="utf-8")
        return who

    def speak(self) -> None:
        self.do["voice"](self.ep)
        self.do["listen"](self.ep)

    def words_then_voice(self) -> dict:
        """The director passes the words first; only then a voice line is made (owner's order, 26 December 2026). After that the whole step, now with its voice."""
        ep, primary = self.ep, self.judges.get("primary")
        worker = self.script()
        res = self.run(ep, "script", maker=lambda s, brief, fixes: self.script(brief, fixes), worker=worker, primary=primary, words=True, **self.asked())
        if res["verdict"] != "pass":
            return res
        self.speak()

        def again(s, brief, fixes):      # a voice rule asks for other words (pace, length)
            who = self.script(brief, fixes)
            self.speak()
            return who
        return self.run(ep, "script", maker=again, worker=worker, primary=primary, **self.asked())

    def picture(self, step: str, brief: str | None = None, fixes: list | None = None) -> str:
        ep = self.ep
        if self.pictures is None:
            raise Stopped("no picture maker: the free models cannot write a film's pictures yet")
        if step == "look":
            self.do["workspace"](ep)
        brief = brief or director.step_brief(step, self.lang, True, director.needs_of(ep), seed=ep.name, niche=self.story["niche"], plan=look.load_plan(ep), variety_plan=variety.load_plan(ep))
        said = told(ep)
        self.pictures(ep, picture_task(ep, step, self.story, brief, fixes))
        if told(ep) != said:
            raise Stopped("the picture maker changed the approved words, their facts or their timing")
        if step == "look":
            self.do["style_target"](ep)
        return "claude"

    def step(self, step: str) -> dict:
        """Make the step, then the director. One rough, one mid, one final (owner, 26 Dec): the script, the look frame and the machine rules may take rounds, they draw no film;
        the rough and the mid are drawn once and read once, and what was named goes on to the next stage."""
        ep = self.ep
        if step == "script":
            return self.words_then_voice()
        if step == "mid":      # the faults of the rough are repaired with the hook's polish, the machine rules pass, then the hook is drawn, once
            worker = self.picture("mid", None, judge_rules.for_maker(director.open_faults(ep, "mid")) or None)
            res = self.hold("mid", look_at=False)
            if res["verdict"] != "pass":
                return res
            self.do["hook"](ep)

            def mend(s, brief, fixes):     # only a machine rule asks here (the mix, say): the sound is made again, the hook is not drawn again
                film0, who = director.film_sha(ep), self.picture("mid", brief, fixes)
                if director.film_sha(ep) != film0 and (res := self.hold("mid", look_at=False))["verdict"] != "pass":
                    raise Stopped(f"the hook's repair broke a machine rule: {named(res)}")
                self.do["hook_sound"](ep)
                return who

            return self.run(ep, "mid", maker=mend, worker=worker, primary=self.judges.get("primary"), **self.asked())
        worker = self.picture(step)
        return self.run(ep, step, maker=self.picture, worker=worker,
                        primary=self.judges.get("primary"), **self.asked())

    def asked(self) -> dict:
        return {k: v for k, v in self.judges.items() if k in ("claude", "free")}

    def hold(self, step: str, look_at: bool = True) -> dict:
        """The film as it is now passes the machine rules, and every named fault is gone on stills of its moment. Nothing is drawn as a film."""
        for n in range(director.MAX_ROUNDS + 1):
            res = self.check(self.ep, primary=self.judges.get("primary"), look_at=look_at, **self.asked())
            log(f"{self.ep.name} {step}, repairs seen {n}: {res['verdict']}")
            if res["verdict"] == "pass" or n == director.MAX_ROUNDS or res.get("judge") == "none":
                return res
            self.picture(step, None, judge_rules.for_maker(res.get("fixes")) or res.get("fixes"))
        return res

    def final(self) -> dict:
        """The faults of the mid are repaired and seen on stills, then the film is drawn once and read once. A real fault of the final costs its own seconds only (render_chunks.sh keeps
        every chunk that still shows the film), REPAIRS times at the most. finish_episode.py asks the director itself."""
        ep, res = self.ep, {}
        for n in range(REPAIRS + 1):
            faults = director.open_faults(ep)
            self.picture("final", None, judge_rules.for_maker(faults) or None)
            if faults or not director.passed_upto(ep, "mid")[0]:
                res = self.hold("final")
                if res["verdict"] != "pass":
                    return res
            self.do["thumb"](ep)
            director.shelve_final(ep)                               # a verdict of an earlier render never counts for this one
            self.do["film"](ep)
            res = director.record(ep, "final") or {"verdict": "reject", "fixes": [{"what": "the final render has no verdict of the director"}]}
            log(f"{ep.name} final {n + 1}: {res['verdict']}")
            if res["verdict"] == "pass" or not director.one_draw.read(res):
                return res
        return dict(res, verdict="reject")

    def open_steps(self, upto: str) -> list[str]:
        """The steps still to make. A final of a picture that has changed since is no final."""
        steps = list(director.ORDER[: director.ORDER.index(upto) + 1])
        for i, s in enumerate(steps):
            ok = director.may_post(self.ep)[0] if s == "final" else s in director.done_steps(self.ep)
            if not ok:
                return steps[i:]
        return []

    def make(self, upto: str = "final") -> dict:
        ep = self.ep
        ep.mkdir(parents=True, exist_ok=True)
        if not (director.qc_dir(ep) / "director_start.json").exists():
            director.start_video(ep)
        choose = self.free if self.primary == "free" else None
        if variety.load_plan(ep) is None:
            variety.plan_episode(ep, self.lang, self.primary, {k: self.story[k] for k in ("niche", "mood", "topic")}, choose=choose)
        said: dict = {}
        try:
            return self.walk(said, self.open_steps(upto), choose)
        except Stopped as e:
            return self.report(said, next((s for s in director.ORDER if s not in said or said[s] != "pass"), "final"), str(e))

    def walk(self, said: dict, todo: list[str], choose) -> dict:
        ep = self.ep
        for step in todo:
            if step == "look" and look.load_plan(ep) is None:
                look.plan_episode(ep, self.primary, choose=choose)
            res = self.final() if step == "final" else self.step(step)
            said[step] = res["verdict"]
            log(f"{ep.name}: {step} {res['verdict']}")
            if res["verdict"] != "pass" and (step == "final" or step not in director.done_steps(ep)):     # a rough or a mid that was read goes on with its faults
                return self.report(said, step, named(res))
        return self.report(said, None, "")

    def report(self, said: dict, stopped: str | None, why: str) -> dict:
        ok, post = director.may_post(self.ep)
        out = {"slug": self.ep.name, "steps": said, "passed": director.done_steps(self.ep), "stopped_at": stopped, "why": why, "may_post": ok, "may_post_why": post}
        (director.qc_dir(self.ep) / "make.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
        return out


def own_memory(folder: Path) -> None:
    """Copies of the channel's three memories; this run writes to the copies."""
    folder.mkdir(parents=True, exist_ok=True)
    for name, mod in (("LOOK", look), ("VARIETY", variety), ("SOUND", sz_sound)):
        src, dst = mod.history_path(), folder / f"{name.lower()}_history.json"
        if src.exists():
            dst.write_bytes(src.read_bytes())
        os.environ[f"SZ_{name}_HISTORY"] = str(dst)
    from pipeline import common

    common.DATA = folder / "data"      # the free models' token ledger of a test stays out of data/
    common.DATA.mkdir(exist_ok=True)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("story", nargs="?", help="slug in stories.json, or a story file")
    ap.add_argument("--topic")
    ap.add_argument("--lang", default="en", choices=("en", "hi"))
    ap.add_argument("--upto", default="final", choices=director.ORDER)
    ap.add_argument("--test", action="store_true", help="a test film: the channel's memory of looks, sounds and stories is read but not written")
    a = ap.parse_args(argv)
    if not (a.story or a.topic):
        ap.error("a story or a --topic is needed")
    if not (WS / "engine" / "main.js").exists() or not (WS / "tools" / "new-episode.mjs").exists():
        print("the workspace has no engine: run bash sz/ours/setup_ws.sh first")
        return 2
    os.environ.setdefault("SZ_FINDINGS_LOG", str(WS / "qc" / "sz_findings.jsonl"))      # a film made by hand or in a test leaves data/ alone
    if a.test:
        own_memory(WS / "qc" / "test_memory")
    try:
        story = story_of(a.story, a.topic, a.lang)
        out = Film(WS / "episodes" / story["slug"], story).make(a.upto)
    except Stopped as e:
        print(f"STOPPED: {e}")
        return 1
    print(json.dumps(out, ensure_ascii=False, indent=1))
    return 0 if out["stopped_at"] is None else 1


if __name__ == "__main__":
    sys.exit(main())
