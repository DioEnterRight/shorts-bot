#!/usr/bin/env python3
"""The studio: one command for every step of a video. The AI runs it, the buyer only answers questions.

  python studio.py check                              is this computer ready?
  python studio.py voices [--samples]                 the free voices (samples: one mp3 of each in OUTPUT/voice_samples)
  python studio.py styles                             story styles, moods and lights to choose from
  python studio.py library [word]                     the people, places and things that are ready
  python studio.py new <video> --topic "..." [--voice edge:NAME|kokoro:NAME|own] [--style ID] [--mood a,b]
  python studio.py next <video>                       what to do now
  python studio.py sketch <video> [--true] [--skip "why"]   three short sketches, fresh readers pick the one worth telling
  python studio.py brief <video> <step>               the rules of a step, written to work/<video>/brief_<step>.md
  python studio.py source <video> <https address> [--file pasted.txt]    keeps a page a true story rests on
  python studio.py swap <video> cast                  an option of the brief does not fit the story: another one
  python studio.py judge <video> script|camera|look|rough|mid|final
  python studio.py approve <video> script|look|final "<the buyer's own words>"
  python studio.py voice <video> [edge:NAME|kokoro:NAME|own] [--second] [--ok l4,l9 --said "..."]
  python studio.py look <video> [--anchor FILE] [--plan]    puts the engine and the library into the video, sets its light picture
  python studio.py words <video>                      every spoken word with its number and its second (film.js is written by them)
  python studio.py stills <video> 0.5,3.2             single pictures, any time
  python studio.py precheck <video>                   hands, seats, framing, camera jumps, library things: without drawing a film
  python studio.py draw <video> rough|mid|final       each is drawn ONCE
  python studio.py repairs <video>                    faults of the rough and mid, looked at on stills: opens the way to the final
  python studio.py thing <video> shoot|judge|save props/x.js [--kind ... --power none --era 1950,2030 --region India --what "..."]
  python studio.py package <video> [--channel @name]  thumbnail, title, description: checks them and fills OUTPUT/<video>/
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from itertools import zip_longest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
if VENV.exists() and Path(sys.prefix).resolve() != (ROOT / ".venv").resolve():      # always the studio's own Python
    raise SystemExit(subprocess.run([str(VENV), str(Path(__file__).resolve()), *sys.argv[1:]], check=False).returncode)
sys.path[:0] = [str(ROOT), str(ROOT / "org" / "ours" / "tools")]
for _s in (sys.stdout, sys.stderr):
    _s.reconfigure(encoding="utf-8", errors="replace")
os.environ["PYTHONUTF8"] = "1"
os.environ.setdefault("ORG_ASR_PYTHON", sys.executable)      # the listener of the film judge is the one the setup loaded


def pencil() -> None:
    """No graphics card: every drawing tool is told to use the processor. What this computer has is asked once and kept in card.txt (delete it after a change)."""
    f = ROOT / "card.txt"
    if not f.exists():
        import setup

        what, real = setup.drawing_device()
        f.write_text("card" if real else "none", encoding="utf-8")
        if real is None:
            print(f"{what} whether it has a graphics card: the processor draws, slowly but surely. It has one? Write the word card into {f}")
    if f.read_text(encoding="utf-8").strip() == "none" or os.environ.get("ORG_SOFT") == "1":
        os.environ["NODE_OPTIONS"] = f"{os.environ.get('NODE_OPTIONS', '')} --import={(ROOT / 'org' / 'ours' / 'gpu' / 'soft.mjs').as_uri()}".strip()
        os.environ["ORG_GPU_FLAGS"] = " "


OURS, WS = ROOT / "org" / "ours", ROOT / "org" / "ws"
TOOLS, OUT = OURS / "tools", ROOT / "OUTPUT"
CFG = {k: v.strip() for k, v in re.findall(r"(?m)^(skill|lang): *(.+)$", (ROOT / "config.yaml").read_text(encoding="utf-8"))}
LANG = CFG["lang"]
CHANNEL = (re.search(r'handle: *"?(@[\w.-]+)', (ROOT / "config.yaml").read_text(encoding="utf-8")) or ("", ""))[1].replace("@mychannel", "")      # the buyer's own, once written there
os.environ.setdefault("ORG_ASR_MODEL", "large-v3-turbo" if LANG == "hi" else "small.en")      # chosen by measuring four listeners on a right voice (6, 2, 1 and 2 of 13 Hindi lines wrongly named)
os.environ.setdefault("ORG_WHISPER_WORDS", os.environ["ORG_ASR_MODEL"])      # the final's sound check hears with the same one, the setup has it
WHO = "free" if "-free-" in CFG["skill"] else "claude"
STEPS = ("script", "camera", "look", "rough", "mid", "final")
APPROVED = ("script", "look", "final")
FULL = "s=2&mb=6&mbmax=32&sh=.7"


def stop(msg: str, code: int = 1):
    print(msg)
    raise SystemExit(code)


def load(p: Path, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def dump(p: Path, d) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def plain(ep: Path) -> None:
    """Windows editors and PowerShell put a mark before a text (UTF-8 with BOM) or write UTF-16; the checkers read plain UTF-8 only and would say that the file is missing."""
    for f in [*ep.glob("*.json"), *ep.glob("*.md"), *ep.glob("*.js")]:
        b = f.read_bytes()
        code = "utf-8-sig" if b.startswith(b"\xef\xbb\xbf") else "utf-16" if b[:2] in (b"\xff\xfe", b"\xfe\xff") else ""
        if code:
            f.write_bytes(b.decode(code, "replace").replace("\r\n", "\n").encode("utf-8"))


def script_form(ep: Path) -> str:
    """What is wrong with the form of lines.json, in words ("" = nothing, or no readable file: written() says that). Every command reads this file, a wrong form stopped all of them, `next` too."""
    j = load(ep / "lines.json")
    if j is None:
        return ""
    rows = j.get("lines") if isinstance(j, dict) else None
    if not isinstance(rows, list) or not rows or not all(isinstance(x, dict) and isinstance(x.get("id"), str) and isinstance(x.get("text"), str) for x in rows):
        return 'it is one object with "lines": a list of objects, each with "id" and "text" ({"lang": "' + LANG + '", "lines": [{"id": "l1", "text": "...", "shows": ["..."]}], ...})'
    if len({x["id"] for x in rows}) < len(rows):
        return "two lines have the same id"
    if str(j.get("lang", "en")) != LANG:
        return f'"lang": "{LANG}" is missing or another one: the rules of the wrong language would be asked'
    if odd := [k for k in ("models", "models_needed") if not isinstance(j.get(k) or [], list) or not all(isinstance(m, dict) for m in j.get(k) or [])]:
        return f'{" and ".join(odd)}: a list of objects like {{"what": "...", "kind": "...", "module": "build"}}'
    p = j.get("pauses") or {}
    if not isinstance(p, dict) or not all(isinstance(v, (int, float)) for v in p.values()):
        return '"pauses" is {"<line id>": <seconds, a number>}'
    if LANG == "hi" and (odd := [x for x in rows if len(str(x.get("roman") or "").split()) != len(x["text"].split())]):
        # word beside word: on 29 Dec a free model was told only "14 for 13", counted wrong ten times and never found the one word
        beside = lambda x: f"{x['id']}: " + ", ".join(f"{n} {a or '(nothing)'} = {b or '(nothing)'}" for n, (a, b) in enumerate(zip_longest(x["text"].split(), str(x.get("roman") or "").split()), 1))
        return ('"roman" has exactly one word for each Devanagari word (split at the spaces). Below each word stands beside its partner: find the first pair that does not say the same, and there join or part the '
                "Roman word as the Devanagari is written. " + "; ".join(map(beside, odd[:4])) + (f"; and {len(odd) - 4} more lines" if len(odd) > 4 else ""))
    return ""


def ep_of(slug: str, there: bool = True) -> Path:
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
        stop("a video's name has small letters, digits and hyphens only, for example lost-watch")
    ep = WS / "episodes" / slug
    if there and not (ep / "answers.json").exists():
        stop(f"there is no video '{slug}' yet: python studio.py new {slug} --topic \"...\"")
    plain(ep)
    if there and (bad := script_form(ep)):
        stop(f"org/ws/episodes/{slug}/lines.json has a wrong form: {bad}. Its form: guide/script.md. Repair that place, then run the same command again")
    return ep


def qc(ep: Path) -> Path:
    return WS / "qc" / ep.name


def work(ep: Path) -> Path:
    return ROOT / "work" / ep.name


def run(*cmd, cwd: Path = WS, quiet: bool = False) -> int:
    p = subprocess.run([str(c) for c in cmd], cwd=cwd, check=False, capture_output=quiet, text=True, encoding="utf-8", errors="replace")
    if quiet and p.returncode:
        print(((p.stdout or "") + (p.stderr or ""))[-1500:])
    return p.returncode


def must(*cmd, **k) -> None:
    if rc := run(*cmd, **k):
        stop(f"stopped: {' '.join(map(str, cmd))[:160]} (exit {rc})")


# ───────────────────────── the judge, told about our steps ─────────────────────────
CAMERA_QUESTIONS = [
    "Does the camera tell THIS story: is it bold where something happens and quiet where that is stronger, and not one safe seat for the whole film?",
    "Does the camera go with what travels (a hand, a thrown or carried thing, a person who leaves) to where it ends?",
    "Do the people stand where they would really be, each at their own work, and not in one row or all in one picture line after line?",
    "Is every line's thing (its shows) in the picture on that line?",
    "Can a viewer always tell where they are: one place at a time, a hard cut only for a new place or time?",
]


def desk():
    """The judges' code with this skill's order of steps: the script is judged and approved before a voice is made, the camera plan is judged by itself."""
    from desk import director, judge_rules, look, variety

    if "camera" not in director.STEPS:
        from desk import film_judge, maker_talk

        talk, stills = maker_talk.talk, film_judge.talk_stills      # both had fixed who answers for the maker before this studio could say who that is
        maker_talk.talk = lambda ep, faults, viewer, call=None: talk(ep, faults, viewer, call or maker_talk.maker)
        film_judge.talk_stills = lambda ep, stage, fixes: stills(ep, stage, fixes, *readers(ep, stage)) if (ep / "out" / f"{stage}.mp4").exists() else fixes
        director.STEPS = {"script": ("story",), "camera": ("voice",), "look": ("look",), "rough": ("animatic",), "mid": ("hook",), "final": ("sound", "final")}
        director.ORDER = tuple(director.STEPS)
        judge_rules.STEP_LINE["camera"] = "This step has words only: findings are about camera, story or other. file = camera.json, where = the line id."
        asked = director.questions_of
        director.questions_of = lambda pk: CAMERA_QUESTIONS if pk.get("step") == "camera" else asked(pk)
        packet = director.step_packet

        def step_packet(ep, step, ev, machine):
            pk = packet(ep, step, ev, machine)
            if step == "look" and look.load_plan(ep) is None:      # a film without a look plan is judged on its own frame too
                own, why = look.own_frames(ep, director.film_sha(ep))
                pk = {k: v for k, v in pk.items() if k not in ("sight", "missing")} | {"files": [str(p) for p in own]} | ({"missing": why} if why else {})
                pk = director.dress(pk, director.qc_dir(ep) / "judge_look")
            if step == "script":       # words only: what only a picture can show (people, place, thing) is asked at the pictures
                pk["variety"] = [r for r in pk.get("variety") or [] if not r.startswith(("cast", "place", "prop"))]
                if "story" in pk and (pages := said_there(ep, load(ep / "lines.json", {}) or {})):
                    pk["story"]["source_texts"] = pages
                if "story" in pk and (load(ep / "lines.json") or {}).get("story") == "own":
                    pk["story"]["own"] = "made up by the buyer: a new detail is no fault, only what goes against another line or these facts"
                if "story" in pk and (was := judged_before(ep, pk["lines"])):
                    pk["story"]["judged_before"] = was
            return pk

        closed = judge_rules.closed_fixes

        def closed_fixes(answer, packet, strict=False):
            fixes, doubts = closed(answer, packet, strict)
            if packet.get("step") == "script":      # "not sure a viewer notices the style" is no fault of a script that has no picture yet
                doubts = [x for x in doubts if "Would a viewer notice this" not in str(x.get("what"))]
            return fixes, doubts

        judge_rules.closed_fixes = closed_fixes

        director.step_packet = step_packet
        variety.BRIEF = variety.BRIEF | {"final": tuple(s for s in variety.BRIEF["final"] if s != "slot")}      # the buyer uploads
        variety.GATES = {"script": tuple(g for g in variety.GATES["script"] if g != "voice"), "mid": ("caption",), "final": ("music", "cues")}      # the buyer chooses the voice
    return director


def page_text(html: str) -> str:
    html = re.sub(r"(?is)<(script|style|nav|footer|noscript|svg)\b.*?</\1>", " ", html)
    html = re.sub(r"(?i)</(p|div|li|h\d|tr)>|<br\s*/?>", "\n", html)
    import html as h

    return "\n".join(x for x in (re.sub(r"\s+", " ", t).strip() for t in h.unescape(re.sub(r"<[^>]+>", " ", html)).split("\n")) if len(x) > 40)


def sources(ep: Path) -> list[dict]:
    return [load(p) for p in sorted((work(ep) / "sources").glob("*.json"))]


def c_source(a) -> int:
    """Fetches and keeps the text of a page a true story rests on. A page that cannot be fetched: the buyer pastes its text into a file, --file."""
    import urllib.request

    ep = ep_of(a.video)
    if not re.match(r"https?://", a.url):
        stop("the address of the page, with https://")
    if a.file:
        text, how = Path(a.file).read_text(encoding="utf-8"), "pasted by the buyer"
    else:
        try:
            with urllib.request.urlopen(urllib.request.Request(a.url, headers={"User-Agent": "Mozilla/5.0 (story research)"}), timeout=40) as r:
                text, how = page_text(r.read(6_000_000).decode(r.headers.get_content_charset() or "utf-8", "replace")), "fetched"
        except (OSError, ValueError) as e:
            stop(f"this page cannot be fetched ({str(e)[:120]}): take another source, or ask the buyer to paste its text into a file, then: python studio.py source {ep.name} {a.url} --file <file>")
    if len(text) < 400:
        stop("there is almost no text on this page: take another source")
    d = work(ep) / "sources"
    d.mkdir(parents=True, exist_ok=True)
    f = d / f"{hashlib.sha256(a.url.encode()).hexdigest()[:8]}.json"
    dump(f, {"url": a.url, "how": how, "text": text[:200000]})
    f.with_suffix(".txt").write_text(text[:200000], encoding="utf-8")
    print(f"kept: {f.with_suffix('.txt')} ({len(text)} letters). Read it: the facts of the script come from here.")
    return 0


def said_there(ep: Path, j: dict, room: int = 7000) -> list[dict]:
    """For the judge: of every kept page the paragraphs that speak about the script's facts."""
    want = {w for w in re.findall(r"\w{4,}", " ".join(map(str, j.get("facts") or [])).lower())}
    out = []
    for s in sources(ep):
        paras = sorted(enumerate(s["text"].split("\n")), key=lambda p: -len(want & set(re.findall(r"\w{4,}", p[1].lower()))))
        got, n = [], 0
        for i, p in paras:
            if n + len(p) > room:
                break
            got, n = [*got, (i, p)], n + len(p)
        out.append({"url": s["url"], "how": s["how"], "text": "\n".join(p for _, p in sorted(got))})
    return out


def judged_before(ep: Path, lines: list) -> dict | None:
    """What the last reader named, and which lines are still word for word the same: so that every new reader does not start from nothing."""
    was, old = load(qc(ep) / "director_script.json", {}) or {}, load(qc(ep) / "script_read.json", {}) or {}
    if not was or not old:
        return None
    return {"named": [{k: f.get(k) for k in ("where", "what", "fix")} for f in was.get("fixes") or []],
            "unchanged_lines": [x["id"] for x in lines if old.get("lines", {}).get(x["id"]) == x.get("text")]}


def c_swap(a) -> int:
    """One option of the brief does not fit this story: another one for the same place of the plan, the others stay."""
    from desk import variety

    ep = ep_of(a.video)
    plan, tried = variety.load_plan(ep), load(work(ep) / "swapped.json", {}) or {}
    now = variety.ids(plan)
    if a.slot not in now or a.slot == "structure":
        stop("swap one of: " + ", ".join(k for k in now if k != "structure"))
    if len(tried.get(a.slot, [])) >= 3:
        stop("swapped three times already: take this one's nearest meaning")
    gone = [*tried.get(a.slot, []), now[a.slot]]
    ans = load(ep / "answers.json")
    m = variety.menus()
    people = a.people or len((load(ep / "lines.json", {}) or {}).get("cast") or [])
    pool = [k for k, o in m[a.slot].items() if k not in gone and variety.fits(o, "any", LANG)]
    if a.slot == "cast":
        if not people:
            stop(f"say how many people the story has: python studio.py swap {ep.name} cast --people 1")
        pool = [k for k in pool if m["cast"][k]["p"]["people"][0] <= people]
    pool.sort(key=lambda k: (-len(set(m[a.slot][k].get("moods", [])) & set(ans["mood"])), hashlib.sha256(f"{ep.name}{k}".encode()).hexdigest()))
    if not pool:
        stop("there is no other one: take its nearest meaning")
    plan[a.slot] = {"id": pool[0], "p": m[a.slot][pool[0]]["p"]}
    dump(ep / "variety" / "plan.json", plan)
    dump(work(ep) / "swapped.json", tried | {a.slot: gone})
    print(f"{a.slot} is now {pool[0]}: {m[a.slot][pool[0]]['what']}\nRead the brief again: python studio.py brief {ep.name} script")
    return 0


def judges() -> dict:
    from desk import brain

    brain.HERE["most"] = 8 if WHO == "free" else None

    def whole(prompt, files):
        """A free judge's answer that leaves numbered questions out is no verdict. Kept, the same file would be read again for ever, and its "reject" would stay on this input."""
        t = brain.ask(prompt, files)
        asked = re.findall(r"(?m)^(\d+)\. ", prompt.split("\n\nQUESTIONS:\n", 1)[1].split("\n\n", 1)[0]) if "\n\nQUESTIONS:\n" in prompt else []
        said = json.loads(re.search(r"\{.*\}", t, re.DOTALL)[0]).get("answers")
        if asked and not (isinstance(said, dict) and all(str(said.get(n) or "").strip() for n in asked)):
            f = brain.HERE["answers"].pop()
            f.replace(f.with_suffix(".refused"))
            print("The last answer left questions out: a fresh reader is needed who answers every numbered question.")
            return brain.ask(prompt, files)
        return t
    return {"claude": brain.ask if WHO == "claude" else None, "free": whole if WHO == "free" else None}


def rules(ep: Path, stage: str):
    """The machine rules of a stage. The slow ones are kept for the same film, so that waiting for a judge never draws anything twice."""
    from desk import org_gate as gate

    if stage in ("story", "voice", "look"):
        return gate.run(ep, stage, only=True)
    d = desk()
    h = hashlib.sha256((d.film_sha(ep) + stage).encode())
    for f in (qc(ep) / f"checker_{stage}.json", *(ep / x for x in ("out/hook.mp4", "out/final.mp4", "audio/mix.wav", "audio/mix_hook.wav", "audio/events.json", "audio/music_plan.json"))):
        h.update(f"{f.name}{int(f.stat().st_mtime) if f.exists() else 0}{f.stat().st_size if f.exists() else 0}".encode())      # whole seconds: a studio packed and unpacked on another machine keeps no finer ones
    keep, now = qc(ep) / f"rules_{stage}.json", h.hexdigest()
    old = load(keep, {})
    if old.get("key") == now:
        return old["ok"], old["rep"]
    ok, rep = gate.run(ep, stage, only=True)
    dump(keep, {"key": now, "ok": ok, "rep": rep})
    return ok, rep


def lines_sha(ep: Path) -> str:
    j = load(ep / "lines.json", {}) or {}
    return hashlib.sha256(json.dumps([x.get("text") for x in j.get("lines", [])], ensure_ascii=False).encode()).hexdigest()[:12]


def passed(ep: Path, step: str) -> bool:
    r = load(qc(ep) / f"director_{step}.json", {}) or {}
    if step == "script" and r.get("lines_sha") != lines_sha(ep):
        return False
    if step == "camera" and {str(x.get("line")) for x in (load(ep / "camera.json", {}) or {}).get("lines") or [] if isinstance(x, dict)} != {x["id"] for x in (load(ep / "lines.json", {}) or {}).get("lines", [])}:
        return False      # the script got another line since, and the plan has no camera for it
    if step == "final" and r.get("film") != film_mark(ep):      # drawn again after the judge's pass: nobody has seen this one
        return False
    if step == "final" and desk().open_faults(ep):      # one list from stage to stage: a final counts only when it is empty
        return False
    return r.get("verdict") == "pass" or (step in ("rough", "mid") and r.get("judge") in ("claude", "free-strict"))


def film_mark(ep: Path) -> str:
    """The finished film itself: a yes to one film is no yes to the next one."""
    f = ep / "out" / "final.mp4"
    return hashlib.sha256(f.read_bytes()).hexdigest()[:16] if f.exists() else ""


def voiced(ep: Path) -> bool:
    """The voice speaks the words of the script as it is now, and every line was heard as written."""
    said, now = {}, {x["id"]: x.get("text", "").split() for x in (load(ep / "lines.json", {}) or {}).get("lines", [])}
    for w in (load(ep / "timeline.json", {}) or {}).get("words", []):
        said.setdefault(w["line"], []).append(w["w"])
    from desk import persons

    try:
        cast = persons.cast(load(ep / "lines.json", {}) or {"lines": []})
    except ValueError:
        return False
    return (ep / "audio" / "vo.wav").exists() and bool(now) and said == now and (load(ep / "audio" / "voice.json", {}) or {}).get("voices", {}) == cast and (load(ep / "audio" / "transcript_check.json", {}) or {}).get("similarity", 0) >= .99


def approved(ep: Path, step: str) -> bool:
    a = (load(ep / "approvals.json", {}) or {}).get(step)
    return bool(a) and (step != "script" or a["lines_sha"] == lines_sha(ep)) and (step != "final" or a.get("film") == film_mark(ep))


def settle_models(ep: Path, step: str) -> None:
    """A thing that is not built yet waits in models_needed; in a finished film every one of them has its module."""
    j = load(ep / "lines.json", {}) or {}
    if step in ("script", "camera", "look"):
        late = [m for m in j.get("models") or [] if m.get("module") in (None, "", "build")]
        if late or "models" not in j:
            j["models_needed"] = [*(j.get("models_needed") or []), *late]
            j["models"] = [m for m in j.get("models") or [] if m not in late]
            dump(ep / "lines.json", j)
    elif left := j.get("models_needed"):
        stop("these things still need their model (guide/new_thing.md), then move their rows to \"models\" in lines.json: " + ", ".join(str(m.get("what")) for m in left))


def need(ep: Path, *what: str) -> None:
    """what: "script" = judged, "script!" = judged and approved by the buyer."""
    for w in what:
        s = w.rstrip("!")
        if not passed(ep, s):
            stop(f"first: python studio.py judge {ep.name} {s}")
        if w.endswith("!") and not approved(ep, s):
            stop(f"first show the buyer the {s} and wait for their yes, then: python studio.py approve {ep.name} {s} \"<their words>\"")


# ───────────────────────── commands ─────────────────────────
def c_check(a) -> int:
    return run(sys.executable, ROOT / "setup.py", "--check", cwd=ROOT)


def c_voices(a) -> int:
    v = load(OURS / "sound" / "voices.json")[LANG]["choices"]
    for e, names in v.items():
        print({"edge": "FREE, ONLINE (edge)", "kokoro": "FREE, OFFLINE (kokoro; once: python setup.py --offline-voice)"}[e])
        for n, what in names.items():
            print(f"  {e}:{n}   {what}")
    print("YOUR OWN VOICE\n  own   put l1.wav, l2.wav ... (one file per line) into work/<video>/my_voice/ (guide/voice.md)")
    if a.samples:
        import asyncio

        import edge_tts

        line = "एक आदमी ने पुराना ताला ख़रीदा, और उसके अंदर एक चिट्ठी निकली।" if LANG == "hi" else "A man bought an old lock, and inside it he found a letter."
        d = OUT / "voice_samples"
        d.mkdir(parents=True, exist_ok=True)
        silent = []
        for n in v["edge"]:
            for wait in (0, 6, 20):      # the free online service refuses many requests in a row for a while
                time.sleep(wait or 1.2)
                try:
                    asyncio.run(edge_tts.Communicate(line, n).save(str(d / f"{n}.mp3")))
                    break
                except Exception:  # noqa: BLE001 - whatever the service answers: once more, then without this sample
                    (d / f"{n}.mp3").unlink(missing_ok=True)
            else:
                silent.append(n)
        print(f"samples: {d}")
        if silent:
            print(f"no sample now of {', '.join(silent)}: the online service did not answer. Try again in a few minutes, or use an offline voice (python setup.py --offline-voice).")
    return 0


def menus() -> tuple[dict, dict]:
    return load(OURS / "variety" / "structure.json")["options"], load(OURS / "look_library.json")


def c_styles(a) -> int:
    shapes, looks = menus()
    print("STORY STYLES (--style)\n  surprise   the story chooses (default)")
    for k, o in shapes.items():
        print(f"  {k}   {o['what']}")
    print("MOODS (--mood, one to three)\n  calm serious tense sly shock sad grand hopeful curious intimate busy playful funny")
    print("LIGHTS (ready light pictures; look --anchor look_frames/<file>)")
    for k, o in looks["light"].items():
        print(f"  {k}   {o['what']}   {', '.join(sorted(p.name for p in (OURS / 'look_frames').glob(k + '.*')))}")
    return 0


def c_library(a) -> int:
    from collections import defaultdict

    rows = defaultdict(list)
    for e in load(OURS / "lib" / "INDEX.json")["entries"]:
        t = e.get("tags") or {}
        rows[f"{e['kind']}, {'ready' if e['status'] == 'ready' else 'simple (small or far away in the picture; for a close-up build it better, this one is the start to copy)'}"].append(
            f"{'/'.join(Path(e['path']).parts[-2:])}  {t.get('kind', e['name'])}" + (f", {t.get('power')}, {t.get('region')}, {'-'.join(map(str, t.get('era', [])))}" if t else ""))
    cast = next(iter((OURS / "lib" / LANG / "cast").glob(f"cast_{'in' if LANG == 'hi' else 'en'}.js")), None)
    if cast:
        m = re.search(r"export const CAST_\w+ = \{([^}]*)\}", cast.read_text(encoding="utf-8"))
        rows[f"people of cast/{cast.name}"] = re.findall(r"(\w+):", m[1]) if m else []
    for k in sorted(rows):
        got = [r for r in rows[k] if not a.word or a.word.lower() in r.lower()]
        if got:
            print(f"{k.upper()} ({len(got)})\n  " + "\n  ".join(got))
    if LANG == "en":
        print("All pictures and 'use when' lines: org/pack/plugin/skills/org-visual/CATALOG.md")
    return 0


def last_videos() -> list[str]:
    films = load(OURS / "variety_history.json", {}) or {}
    names = load(ROOT / "last_videos.json", {}) or {}
    return [f"{f['slug']}: {names.get(f['slug'], {}).get('topic', '')} | style {(f.get('plan') or {}).get('structure') or names.get(f['slug'], {}).get('style', '-')} | light {names.get(f['slug'], {}).get('light', '-')}"
            for f in (films.get("films") or [])[-10:]]


def c_new(a) -> int:
    from desk import variety

    ep = ep_of(a.video, there=False)
    if (ep / "answers.json").exists():
        stop(f"'{a.video}' is there already: python studio.py next {a.video}")
    shapes, _ = menus()
    if a.style != "surprise" and a.style not in shapes:
        stop(f"no style '{a.style}': python studio.py styles")
    eng, _, nm = a.voice.partition(":")
    ready = load(OURS / "sound" / "voices.json")[LANG]["choices"]
    if eng != "own" and nm not in ready.get(eng, {}):
        stop(f"no voice '{a.voice}': python studio.py voices")
    mood = [m.strip().lower() for m in (a.mood or "").split(",") if m.strip()]
    if wrong := [m for m in mood if m not in variety._moods()]:
        stop(f"no mood '{wrong[0]}'. One to three of: {' '.join(variety._moods())}")
    ep.mkdir(parents=True, exist_ok=True)      # a `new` that was stopped in the middle, or a file written before it
    work(ep).mkdir(parents=True, exist_ok=True)
    d = desk()
    d.start_video(ep)
    if WHO == "free" or (a.style != "surprise" and "own" in shapes[a.style]["p"]):      # the free maker follows a plan; the Claude maker gets the chosen style as an idea (c_brief)
        variety.plan_episode(ep, LANG, WHO, {"niche": a.niche, "mood": mood or ["curious"], "topic": a.topic}, structure=None if a.style == "surprise" else a.style)
    dump(ep / "answers.json", {"topic": a.topic, "voice": a.voice, "style": a.style, "mood": mood, "lang": LANG})      # last: this file says that the video is there
    print(f"'{a.video}' is ready.")
    return c_next(a)


def c_sketch(a) -> int:
    """Three sketches, fresh readers pick one, the script is written from it."""
    from desk import brain, sketches

    ep = ep_of(a.video)
    ans, f, out = load(ep / "answers.json"), ep / "sketches.json", ep / "story.json"
    if a.skip:
        dump(out, {"skipped": a.skip})
        return c_next(a)
    j = load(f)
    if j is None or (bad := sketches.faults(j)):
        p = work(ep) / "brief_sketch.md"
        p.parent.mkdir(parents=True, exist_ok=True)
        true = any((work(ep) / "sources").glob("*")) or bool(a.true)
        p.write_text(sketches.ask(ans["topic"], true, "Hindi (Devanagari)" if LANG == "hi" else "English", last_videos()) + f"\nMood: {', '.join(ans['mood']) or 'choose what the story needs'}\n\nWrite org/ws/episodes/{ep.name}/sketches.json as "
                     '{"sketches": ["...", "...", "..."]}' + f" and run again: python studio.py sketch {ep.name}\n", encoding="utf-8")
        here = f"org/ws/episodes/{ep.name}/sketches.json"
        print(f"{here}: {bad}" if j is not None else f"{here} is there but it is no valid JSON: a quotation mark inside a text needs a backslash" if f.exists() else
              f"read: {p}\nThen write this one file: {here}, and run again: python studio.py sketch {ep.name}")
        return int(f.exists())
    brain.HERE["folder"] = qc(ep) / "judge"
    q, got, wait = sketches.PICK.format(*j["sketches"]), [], None
    for n in range(1, 4 if WHO == "claude" else 2):
        try:
            got.append(json.loads(re.search(r"\{.*\}", brain.ask(f"(reader {n})\n{q}", []), re.DOTALL)[0]))
        except brain.Waiting as w:
            wait = w
    if wait:
        return waiting(wait, f"python studio.py sketch {ep.name}")
    try:
        s = sketches.pick(j["sketches"], got)
    except ValueError as e:
        brain.forget()
        stop(f"{e}: run the same command again and give the question to another fresh reader")
    dump(out, s)
    print(f"SKETCH {s['picked']} (votes {s['votes']}): {s['why']}" + "".join(f"\n  not clear at once: {u}" for u in s["unclear"]))
    return c_next(a)


FILES = {"script": (("design.md", "the pictures, thought out before the words", "script"), ("lines.json", "the script itself: every spoken line; design.md alone is no script", "script")),
         "camera": (("camera.json", "the camera plan, one entry for every line", "camera"),), "look": (("film.js", "the film's page, built up to its first scene", "film"),)}


def written(ep: Path, step: str) -> None:
    """Every file of the step is there and can be read. The answer names the one that is missing: a free model once wrote design.md again and again, because it was only told to "write the script"."""
    for name, what, guide in FILES.get(step, ()):
        p, form = ep / name, "" if (ep / name).suffix == ".js" else f" Its form: guide/{guide}.md."
        if not p.exists() or not p.read_text(encoding="utf-8-sig").strip():
            there = [n for n, *_ in FILES[step] if n != name and (ep / n).exists()]
            stop(f"MISSING FILE: org/ws/episodes/{ep.name}/{name} ({what})." + (f" {', '.join(there)} is there, leave it as it is." if there else "") + form
                 + f" Write this one file now, then: python studio.py judge {ep.name} {step}")
        if p.suffix == ".json":
            try:
                json.loads(p.read_text(encoding="utf-8-sig"))
            except ValueError as e:
                stop(f"org/ws/episodes/{ep.name}/{name} is no valid JSON ({e}). Often a quotation mark inside a text without a backslash, or a comma too much. Repair that place, then: python studio.py judge {ep.name} {step}")


def second_reader(ep: Path) -> list[dict]:
    """A free model's words: one more fresh reader goes through every line against the facts, before the judge (the automation does the same, pipeline of the free stories)."""
    from desk import brain, free_story

    j = load(ep / "lines.json")
    q = free_story.READ.format(facts="\n".join(f"{i}. {f}" for i, f in enumerate(j.get("facts") or [], 1)), language="spoken Hindi" if LANG == "hi" else "English", lines=free_story.shown(j))
    own = j.get("story") == "own"
    if own:      # on 28 Dec a free model lost four rounds because its own made-up details stood in no fact
        q = re.sub(r"(?m)^invents: .*$", "invents: yes = it goes against a fact or against another line. no = everything else: this story is made up, a new detail is no fault.", q)
    got = json.loads(re.search(r"\{.*\}", brain.ask(q, []), re.DOTALL)[0])
    out = []
    for x in j["lines"]:
        r = got.get(x["id"]) if isinstance(got.get(x["id"]), dict) else {}
        bad = [w for k, v, w in (("clear", "no", "not a sentence people say, or nobody knows what is meant"), ("invents", "yes", "it goes against the story itself" if own else "it says more than the facts")) if str(r.get(k, "")).lower().startswith(v)]
        if bad:
            out.append({"where": x["id"], "what": "; ".join(bad) + f": {r.get('why', '')}", "fix": "write this one line again, all others stay as they are"})
    return out


def kept_lines(ep: Path) -> str:
    """After a judge's repair only the named lines may be different: a repair that writes everything again breaks what was right."""
    was, named = load(qc(ep) / "script_read.json", {}) or {}, load(qc(ep) / "script_named.json", []) or []
    ids = {i for f in named for i in re.findall(r"\bl\d+\b", f"{f.get('where')} {f.get('what')} {f.get('fix')}")}
    if load(qc(ep) / "script_machine.json"):      # code has counted something since (words, rhythm): that may need any line
        return ""
    now = {x["id"]: x.get("text") for x in (load(ep / "lines.json") or {}).get("lines", [])}
    if not ids or set(now) != set(was.get("lines", {})):
        return ""
    return "\n".join(f"  {i}: {was['lines'][i]}" for i in now if now[i] != was["lines"][i] and i not in ids)


def for_step(step: str, text: str) -> str:
    """The brief without what belongs to other steps (a shorter read, the same rules): no FILM rules while writing, no STORY rules while drawing, never the old gate order."""
    story = step == "script"
    text = re.sub(r"on\s+the channel ground \([^)]*\)", "on the buyer's topic", text)
    text = text.replace(" (camera.json = your own plan, if it helps)", "")
    text = re.sub(r"(?m)^- camera\.json \(if it helps you.*\n?", "- camera.json is the camera plan the judge has passed: film it. A better idea while building is welcome when the story gains.\n", text)
    text = re.sub(r"(?m)^ORDER: .*\n?", "", text)
    text = re.sub(r"Made and checked by `python -m desk\.org_sound`[^.]*\.?", "`studio.py draw` makes and checks it.", text)
    text = re.sub(r"(?ms)^FILM \(film\.js.*?(?=^MISTAKES ALREADY)" if story else r"(?ms)^STORY \(lines\.json.*?(?=^FILM \(film\.js)", "", text)
    for head in ("Staging", "Look", "Sound") if story else ("Story",):
        text = re.sub(rf"(?ms)^## {head}\b.*?(?=^## |^[A-Z]{{4,}}|\Z)", "", text)
    return text


def notes_faults(ep: Path) -> list[str]:
    """What is wrong with the form of the maker's notes (desk/maker_talk.py). Whether a note is true is checked on the scene when the judge asks."""
    j = load(ep / "notes.json")
    if not isinstance(j, list):
        return ["notes.json is missing or no list: [] when nothing in the film looks strange (the brief says how a note is written)"]
    code, end, out = (ep / "film.js").read_text(encoding="utf-8") if (ep / "film.js").exists() else "", seconds(ep), []
    for n, e in enumerate(j, 1):
        e = e if isinstance(e, dict) else {}
        if short := [k for k in ("looks", "why") if len(str(e.get(k) or "").split()) < 2]:
            out.append(f"note {n}: say more in {', '.join(short)}")
        t = [e.get("from"), e.get("to")]
        if not all(isinstance(x, (int, float)) for x in t) or not 0 <= t[0] < t[1] <= end + .1:
            out.append(f"note {n}: from and to are seconds of the film (0 to {end:.1f}), from before to")
        out += [f"note {n}: \"{e.get(k)}\" ({k}) is no name in film.js" for k in ("thing", "cause") if e.get(k) and str(e[k]) not in code]
    return out


def craft(part: str, ep: Path) -> str:
    """How strong films are told: the automation's own story craft, effects and "intended" list. Claude gets them as a free menu, a free model as steps with an example (brain/<maker>/RULES.md)."""
    from desk import effects, intended, look, maker_talk, persons, story_craft

    j, d = load(ep / "lines.json", {}) or {}, desk()
    if WHO == "free":
        out = [d.packets(f"{WHO}-{LANG}")[f"org_craft_{part}"].strip()] + ([persons.MAKER] if part == "script" else [])
    else:
        out = [story_craft.SCRIPT + "\n" + story_craft.VOICE + "\n\n" + story_craft.FACES + "\n\n" + persons.MAKER + "\n\n" + intended.MAKER] if part == "script" else [story_craft.CAMERA]
    if part == "film":
        menu = effects.menu(look.moods(j) or load(ep / "answers.json")["mood"], ep.name)
        head, *rows = menu.split("\n- ")
        out.append("\n- ".join([head, *(rows if WHO == "claude" else sorted(rows, key=lambda r: " of the last " in r)[:5])]))
        for before in ("script", "look", "rough"):
            if said := story_craft.thoughts(load(qc(ep) / f"director_{before}.json"), before):
                out.append(f"WHAT THE JUDGE OF THE {before.upper()} THOUGHT (no duty, use what makes the film stronger):\n- " + "\n- ".join(said))
        if wanted := [intended.row(e) for e in intended.approved(ep) if "t0" in e]:
            out.append("WANTED BY THE SCRIPT ALTHOUGH IT LOOKS BROKEN (approved; make it clearly meant):\n- " + "\n- ".join(wanted))
        if passed(ep, "look"):
            out.append("WHAT LOOKS STRANGE BUT IS RIGHT: go through the film line by line and ask: would somebody who does not know the story call something here a mistake? Before every draw write or bring up to date " + maker_talk.NOTES
                       + " Nothing of the kind: []. The judge looks first without your notes, then asks you once.")
        else:
            out.append(intended.MAKER + "\nThis is the last moment to add one: after the look picture nothing can be excused any more. \"match\": a part of the name the thing has in film.js.")
    return "\n\n".join(out)


def hooked(vp: dict, words: list) -> list:
    """Line 1 has the hook's own length; the other lines, the longest or shortest first, take the difference: the sum stays inside the counted limit."""
    h = ((vp.get("hook") or {}).get("p") or {}).get("words")
    if not h:
        return words
    out = [min(max(words[0], h[0]), h[1]), *words[1:]]
    while len(out) > 1 and (gap := sum(words) - sum(out)):
        i = (min if gap > 0 else max)(range(1, len(out)), key=out.__getitem__)
        out[i] += 1 if gap > 0 else -1
    return out


def counted(ep: Path, d, vp) -> list[str]:
    """What the script step counts before a judge reads, in the maker's words."""
    out = ['a made-up story says "story": "own", "sources": ["own story"], and "facts" lists everything that happens in it; a true story needs two pages really read: python studio.py source ' + ep.name + " <https address>"]
    if WHO == "free":
        from desk import variety

        lo, hi = (variety.own(vp) or {}).get("words") or d.TEMPLATE_WORDS[LANG]
        out += [f'"niche" is one of these words and no other: {", ".join(d.TEMPLATE_PLANT)} (the nearest one, for any subject)', f"all lines together have {lo} to {hi} words"]
    return out


def c_brief(a) -> int:
    from desk import look, variety

    ep, d = ep_of(a.video), desk()
    j = load(ep / "lines.json", {}) or {}
    ans = load(ep / "answers.json")
    if a.step == "script":
        t = d.step_brief("script", LANG, WHO == "claude", seed=ep.name, niche=None, variety_plan=variety.load_plan(ep))
        from desk import sketches

        t = "\n\n".join(x for x in (sketches.chosen(load(ep / "story.json")), craft("script", ep), t) if x)
    elif a.step == "camera":
        sec = line_seconds(ep)
        t = craft("camera", ep) + "\n\n" + (ROOT / "guide" / "camera.md").read_text(encoding="utf-8") + "\n\nTHE LINES (seconds, what is said, what must be seen; use these names):\n" + "\n".join(
            f"{x['id']}  {sec.get(x['id'], '?')} s  {x['text']}  [{', '.join(x.get('shows') or [])}]" + "".join(f"  {k}: {x[k]}" for k in ("who", "feel", "size", "faces", "react", "model_at") if x.get(k))
            for x in j.get("lines", []))
        if wanted := j.get("intended"):
            t += "\n\nWanted although it looks broken: " + "; ".join(f"{e.get('line')}: {e.get('what')}, {e.get('who')}" for e in wanted if isinstance(e, dict))
        t += f"\n\nPeople of the story: {', '.join(j.get('cast') or []) or 'see design.md'}" + ("" if sec else "\nThere is no voice yet: python studio.py voice first, it gives the seconds.")
    else:
        t = craft("film", ep) + "\n\n" + d.step_brief(a.step, LANG, WHO == "claude", j.get("models"), seed=ep.name, plan=look.load_plan(ep), variety_plan=variety.load_plan(ep))
    if WHO == "claude" and ans["style"] != "surprise" and a.step in ("script", "camera"):
        how = menus()[0][ans["style"]]
        t = f"THE STYLE THE BUYER CHOSE: {ans['style']}: {how['how']}\nTake its idea, not its numbers: where this story wants something else, the story wins.\n\n" + t
    if a.step == "script" and (vp := variety.load_plan(ep)) and "tempo" in vp and "lines" in (vp.get("structure") or {}).get("p", {}):
        n = vp["structure"]["p"]["lines"][0]
        t += (f"\n\nWORDS OF EACH LINE ({n} lines, this is the TEMPO of the plan worked out; two words more or less are fine): "
              + ", ".join(f"l{i} {w}" for i, w in enumerate(hooked(vp, variety.beat_words(vp["tempo"]["p"]["pattern"], n, 130 if LANG == "hi" else 180)), 1))
              + f"\nAn option that this story has no person, rule or thing for: python studio.py swap {ep.name} angle|hook|tempo|voice|cast|place|prop gives another one. Never bend the story to an option.")
    faults = d.open_faults(ep) if a.step in ("mid", "final") else []
    head = [f"# {a.step.upper()} of {ep.name}", f"Topic: {ans['topic']}", f"Style: {ans['style']}  Mood: {', '.join(ans['mood']) or 'choose what the story needs'}",
            "THE LAST TEN VIDEOS (make this one unlike them):\n" + ("\n".join("- " + x for x in last_videos()) or "- none yet")]
    if faults:
        head.append("NAMED BY THE JUDGE IN THE STAGE BEFORE, repair these first:\n" + "\n".join(f"- {f.get('where')}: {f.get('what')} -> {f.get('fix')}" for f in faults))
    if a.step == "script":      # both free models forgot the kind of story and one invented a niche (28 Dec): three turns lost before a judge had read a word
        t += "\n\nCHECKED BY THE MACHINE BEFORE ANYBODY READS IT, all in lines.json:\n" + "\n".join("- " + x for x in counted(ep, d, variety.load_plan(ep)))
    if a.step in FILES:
        t += "\n\nWRITE NOW, in org/ws/episodes/" + ep.name + "/, in this order: " + "; ".join(f"{i}. {n} ({w})" for i, (n, w, _) in enumerate(FILES[a.step], 1)) + f". Then: python studio.py judge {ep.name} {a.step}"
    f = work(ep) / f"brief_{a.step}.md"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("\n\n".join(head) + "\n\n" + for_step(a.step, t) + "\n", encoding="utf-8")
    print(f"read: {f}")
    return 0


def told(ep: Path, step: str, res: dict) -> int:
    v = res["verdict"]
    print(f"\n{step.upper()}: {v.upper()}  (judge: {res.get('judge')})")
    for f in res.get("fixes") or []:
        print(f"- {f.get('where') or f.get('kind')}: {f.get('what')}\n    fix: {f.get('fix')}")
    for n in (res.get("notes") or [])[:6]:
        print(f"  note: {n.get('where', '')}: {n.get('what', '')}")
    for n in (res.get("advice") or [])[:4]:
        print(f"  the plan's form, only advice: {n.get('what', '')}")
    if res.get("judge") == "none":
        from desk import brain

        brain.forget()
        print("The answer could not be used. Run the same command again and give the question to another fresh reader.")
    elif step in ("rough", "mid") and passed(ep, step):
        print("Read once, never drawn again: every fault named here is repaired in the next stage." if res.get("fixes") else "")
        c_next(argparse.Namespace(video=ep.name))
    elif v == "pass":
        c_next(argparse.Namespace(video=ep.name))
    else:
        n = (load(qc(ep) / "tries.json", {}) or {}).get(step, 0)
        if n >= 3:
            print(f"This was reading {n}. Stop polishing: the idea of the named part is wrong. Tell the buyer so in one sentence, write that part new and simpler, then: python studio.py judge {ep.name} {step}")
        else:
            print(f"Repair exactly these, keep the rest, then: python studio.py judge {ep.name} {step}")
    return 0 if v == "pass" else 1


def line_seconds(ep: Path) -> dict:
    """{line id: seconds}, from the start of its first word to the start of the next line."""
    t = load(ep / "timeline.json", {}) or {}
    start = {}
    for w in t.get("words", []):
        start.setdefault(w["line"], w["t0"])
    ids = list(start)
    return {k: round((start[ids[i + 1]] if i + 1 < len(ids) else t["dur"]) - start[k], 1) for i, k in enumerate(ids)}


def judge_camera(ep: Path, d) -> dict:
    import camera_plan
    from desk import look

    lines = (load(ep / "lines.json") or {}).get("lines", [])
    plan = load(ep / "camera.json")
    _, r1 = rules(ep, "story")
    _, r2 = rules(ep, "voice")
    run(sys.executable, TOOLS / "org_rules.py", ep, "--upto", "voice", quiet=True)      # writes Gate A
    ev = d.evidence(ep, "camera", [*r1["rows"], *r2["rows"]], 0, WHO)
    machine = d.machine_verdict(ev)
    tips = camera_plan.problems(plan, lines)
    broken = [t for t in tips if plan is None or t.startswith(("no camera row", "no places")) or " lacks " in t or "belong to no place" in t]
    if broken:
        machine = dict(machine, verdict=d.worst(machine["verdict"], "fix"), fixes=machine["fixes"] + [{"kind": "camera:plan", "what": t, "where": "camera.json", "fix": t} for t in broken])
    if machine["verdict"] != "pass":
        return dict(machine, judge="machine")
    lp, was = look.load_plan(ep), load(qc(ep) / "director_camera.json", {}) or {}
    pk = {"episode": ep.name, "step": "camera", "stage": None, "film_sha": hashlib.sha256((json.dumps(plan) + lines_sha(ep)).encode()).hexdigest()[:16], "files": [], "grips": [], "style_refs": [],
          "lines": lines, "needs": ev.get("needs"), "questions": CAMERA_QUESTIONS, "machine": {"verdict": "pass", "fixes": []}, "ev": ev,
          "story": {"camera_plan": plan, "hints_of_the_ruler": [t for t in tips if t not in broken], "look_plan": look.brief(lp) if lp else None,
                    "seconds": line_seconds(ep), "judged_before": {k: [{x: f.get(x) for x in ("where", "what")} for f in was.get(k) or []] for k in ("fixes", "notes")}}}
    if WHO == "free":
        pk["work"] = "free"
    return d.judge(pk, machine, **judges(), store=qc(ep) / "director_camera_answers.jsonl", primary=WHO)


def counted_right(ep: Path, d) -> bool:
    """Everything a machine counts in the script is right: only then a reader is asked (a wrong number of words once cost a free model's call first)."""
    ok, rep = rules(ep, "story")
    return ok and d.machine_verdict(d.evidence(ep, "script", rep["rows"], 0, WHO))["verdict"] == "pass"


def c_judge(a) -> int:
    from desk import brain

    ep, d, step = ep_of(a.video), desk(), a.step
    brain.HERE["folder"] = qc(ep) / "judge"
    before = {"camera": ("script!",), "look": ("camera",), "rough": ("look!",), "mid": ("rough",), "final": ("mid",)}
    need(ep, *before.get(step, ()))
    written(ep, step)
    settle_models(ep, step)
    if step == "script" and WHO == "free" and not a.anyway and (old := kept_lines(ep)):
        stop(f"You also changed lines that nobody named. Put these back word for word (or run it with --anyway when a named line needs it):\n{old}")
    if step == "script" and (load(ep / "lines.json") or {}).get("story") != "own" and len(sources(ep)) < 2:
        stop(f"a true story needs two sources that were really read: python studio.py source {ep.name} <https address of the page>, for each. (A made-up story says \"story\": \"own\" in lines.json.)")
    try:
        if step == "camera":
            res = judge_camera(ep, d)
            res.update(round=0, worker=WHO, work=WHO)
            d.write_record(ep, step, res, d.film_sha(ep))
        elif step == "script" and WHO == "free" and counted_right(ep, d) and (weak := second_reader(ep)):
            res = {"verdict": "fix", "judge": "second reader", "fixes": weak, "notes": []}
        else:
            res = d.run_step(ep, step, runner=rules, primary=WHO, worker=WHO, film=watch, **judges())
        if left_open := d.only_unanswered(res):      # every named row is a question the reader left open: the same words would find the same answer file for ever
            brain.forget()
        if step == "script":
            dump(qc(ep) / "script_machine.json", res.get("fixes") if res.get("judge") == "machine" else [])
        if step == "script" and res.get("judge") not in ("none", "machine"):
            dump(qc(ep) / "script_named.json", res.get("fixes") or [])
            dump(qc(ep) / "script_read.json", {"lines": {x["id"]: x.get("text") for x in (load(ep / "lines.json") or {}).get("lines", [])}})
        if step == "script" and res["judge"] != "second reader":
            r = load(qc(ep) / "director_script.json")
            dump(qc(ep) / "director_script.json", dict(r, lines_sha=lines_sha(ep)))
        if step in ("script", "camera", "look") and res.get("judge") not in ("none", "machine"):
            tries = load(qc(ep) / "tries.json", {}) or {}
            tries[step] = 0 if res["verdict"] == "pass" else tries.get(step, 0) + 1
            dump(qc(ep) / "tries.json", tries)
    except brain.Waiting as w:
        return waiting(w, f"python studio.py judge {ep.name} {step}")
    if step == "final" and res["verdict"] == "pass":
        dump(qc(ep) / "director_final.json", dict(load(qc(ep) / "director_final.json"), film=film_mark(ep)))
        note_last(ep)
    rc = told(ep, step, res)
    if left_open and rc and not (step in ("rough", "mid") and passed(ep, step)):
        print("The reader left a question open, nothing else is named. Run the same command again and give it to another fresh reader; open again: make that place clear.")
    return rc


def readers(ep: Path, stage: str) -> tuple:
    """(who looks at pictures of this film, who answers for its maker), both by file. The film's own mark stands in every question: an answer about an older drawing is never used again."""
    from desk import brain, maker_talk

    sha = hashlib.sha256((ep / "out" / f"{stage}.mp4").read_bytes()).hexdigest()[:12]

    once: set = set()

    def asked(prompt, files, **to):
        q = f"(film {sha})\n{prompt}"
        if q in once:      # asked twice in one run: that one answer could not be used, only it is asked anew
            brain.forget(brain.answer_of(q, files))
        once.add(q)
        return json.loads(re.search(r"\{.*\}", brain.ask(q, files, **to), re.DOTALL)[0])

    maker_talk.maker = lambda prompt: asked(prompt, [], to="maker")
    return asked, maker_talk.maker


def watch(ep: Path, stage: str, out: Path, again: bool = False) -> dict:
    """The whole film in motion, every second, read in parts by fresh readers (desk/film_judge.py): one weak list that goes from stage to stage."""
    from desk import film_judge

    if not (ep / "out" / f"{stage}.mp4").exists():
        stop(f"there is no {stage} film yet: python studio.py draw {ep.name} {stage}")
    return film_judge.for_director(ep, stage, out, again, asker=readers(ep, stage)[0])


def waiting(w, again: str) -> int:
    from desk import brain

    if brain.HERE["maker"]:
        q = brain.HERE["maker"][-1]
        print(f"THE JUDGE ASKS YOU, the maker, about points that may be right although they look wrong. No helper this time:\n\n  Read {q} and answer it yourself, honestly. A script checks what you say on the scene.\n\n"
              f"When {w.answer.name} is written, run again: {again}")
        return 3
    asks = sorted({str(q) for q in brain.HERE["open"]})
    if len(asks) > 1:
        print(f"{len(asks)} FRESH JUDGES ARE NEEDED, each for its own part of the film. Start one new helper for each file (several at the same time), and tell each only:\n\n"
              + "\n".join(f"  Read {q} and do exactly what it says." for q in asks) + f"\n\nWhen every .answer.json is written, run again: {again}")
        return 3
    print("A FRESH JUDGE IS NEEDED. " + ("Start a new helper that knows nothing of this work" if WHO == "claude" else "Start a new helper, or open a new chat" + (" that can see pictures" if w.ask.with_name(w.ask.name.split(".")[0]).is_dir() else ""))
          + f", and tell it only this:\n\n  Read {w.ask} and do exactly what it says.\n\nWhen {w.answer.name} is written, run again: {again}")
    return 3


def note_last(ep: Path) -> None:
    from desk import look

    p, ans = ROOT / "last_videos.json", load(ep / "answers.json")
    d = load(p, {}) or {}
    plan = look.load_plan(ep)
    d[ep.name] = {"topic": ans["topic"], "style": ans["style"], "light": (plan or {}).get("light", {}).get("id") or ans.get("anchor", "-"), "voice": ans["voice"]}
    dump(p, d)


def c_approve(a) -> int:
    ep = ep_of(a.video)
    if not a.words.strip():
        stop("write the buyer's own words, never your own")
    if not passed(ep, a.step):
        stop(f"the judge comes first: python studio.py judge {ep.name} {a.step}")
    d = load(ep / "approvals.json", {}) or {}
    d[a.step] = {"words": a.words, "at": time.strftime("%Y-%m-%d %H:%M"), "lines_sha": lines_sha(ep)} | ({"film": film_mark(ep)} if a.step == "final" else {})
    dump(ep / "approvals.json", d)
    if a.step == "script" and WHO == "free":      # these worked examples are used up: the next video gets others
        from desk import look, variety

        plan = variety.load_plan(ep)
        if not variety.own(plan):
            look.note_example(LANG, look.example_for(LANG, ep.name, None))
        if plan:
            variety.note_shown(plan, "script", LANG)
    return c_next(a)


def own_voice(ep: Path):
    def speak(lines, s, lang, ear=None):
        from desk import org_voice as V

        ids = [x["id"] for x in load(ep / "lines.json")["lines"]]
        out = []
        for i in ids:
            f = next((p for p in sorted((work(ep) / "my_voice").glob(f"{i}.*")) if p.suffix.lower() in (".wav", ".mp3", ".m4a", ".flac", ".ogg", ".opus")), None)
            if not f:
                raise RuntimeError(f"your recording of line {i} is missing: work/{ep.name}/my_voice/{i}.wav")
            tmp = qc(ep) / "my_voice" / f"{i}.wav"
            tmp.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(f), "-ar", "48000", "-ac", "1", str(tmp)], check=True)
            import soundfile as sf

            x, sr = sf.read(str(tmp), dtype="float32")
            out.append((V.trim(V.to_sr(x, sr)), None))
        return out
    return speak


def spoken_once(ep: Path, V) -> dict:
    """The online voice, line by line; a spoken line is kept: when the free service stops in the middle, the same command goes on from there. The feeling of a line ("feel") is put on it afterwards, the same way
    for every voice (desk/story_craft.py FEEL)."""
    from desk import story_craft

    rows = load(ep / "lines.json")["lines"]
    if odd := sorted({str(x["feel"]) for x in rows if x.get("feel")} - set(story_craft.FEEL)) + sorted({str(x["size"]) for x in rows if x.get("size")} - set(story_craft.SIZES)):
        stop(f"no such feeling or length: {', '.join(odd)}. \"feel\" is one of: {', '.join(story_craft.FEEL)}; \"size\": {', '.join(story_craft.SIZES)}")

    def edge(lines, s, lang, ear=None):
        import numpy as np

        out, keep = [], work(ep) / "voice_lines"
        keep.mkdir(parents=True, exist_ok=True)
        for t in lines:
            p = keep / (hashlib.sha256(json.dumps([t, s["voice"], s.get("rate")]).encode()).hexdigest()[:16] + ".npz")
            if not p.exists():
                time.sleep(1.2 if out else 0)
                x, marks = V.speak_edge([t], s, lang)[0]
                np.savez(p, x=x, marks=json.dumps(marks))
            with np.load(p) as z:
                out.append((z["x"], [tuple(m) for m in json.loads(str(z["marks"]))]))
        return out
    return {"edge": edge, "kokoro": V.speak_kokoro}


def named(ep: Path, bad: int) -> None:
    if bad:
        print(f"""Every line named above is open. You never say yes to it yourself. One of these:
  python studio.py voice {ep.name} --second                                  a better listener hears these lines (3 GB, once)
  python studio.py voice {ep.name} --ok <the lines, like l1,l2> --said "..."   the buyer has listened to them; his own words
  or write that word another way in lines.json, judge the script again, make the voice again""")


def c_voice(a) -> int:
    from desk import org_voice as V

    ep = ep_of(a.video)
    need(ep, "script!")
    ans = load(ep / "answers.json")
    if a.ok or a.second:      # the voice stays, only the listening goes on
        named(ep, run(sys.executable, "-m", "desk.hear", ep, *(["--ok", a.ok, "--said", a.said or ""] if a.ok else ["--second"]), cwd=ROOT))
        return c_next(a)
    if a.voice:
        if a.voice != "own" and a.voice.partition(":")[0] not in ("edge", "kokoro"):
            stop("no such voice: python studio.py voices")
        ans["voice"] = a.voice
        dump(ep / "answers.json", ans)
    eng, _, nm = ans["voice"].partition(":")
    st = V.settings(LANG)
    from desk import persons

    try:
        cast = persons.cast(load(ep / "lines.json"))
    except ValueError as e:
        stop(f"{e} (lines.json: \"who\" and \"voices\", see the script brief)")
    if eng == "own":
        st["own"] = {}
        try:
            V.make(ep, "own", engines={"own": own_voice(ep)}, st=st)
        except (OSError, RuntimeError, ValueError, KeyError, subprocess.SubprocessError) as e:
            stop(f"your recordings could not be used: {str(e)[:300]}\nguide/voice.md says how they are named. Then: python studio.py voice {ep.name} own")
    elif eng in ("edge", "kokoro"):
        if nm:
            if nm not in st["choices"][eng]:
                print(f"{nm} is not in the list of tried voices; it is used all the same")
            st[eng]["voice"] = nm
        try:
            V.make(ep, eng, engines=spoken_once(ep, V), st=st)
        except (ValueError, KeyError, TypeError) as e:      # the voice answered, the script has a slip: waiting never helps
            stop(f"lines.json has a slip: {str(e)[:300]}\nRepair that place, then: python studio.py voice {ep.name}")
        except Exception as e:  # noqa: BLE001 - a buyer needs the way out, not our error list
            if "no voice could speak" not in str(e):
                stop(f"the listener could not be loaded: {str(e)[:200]}\nIt comes once from huggingface.co and needs the internet. Then: python studio.py voice {ep.name}")
            stop(f"the voice could not be made: {str(e)[:200]}\n" + ("The free online service does not answer now. Wait a few minutes and run the same command again, the lines spoken so far are kept, or take an offline voice: python setup.py --offline-voice, then "
                                                                    f"python studio.py voice {ep.name} kokoro:{next(iter(st['choices']['kokoro']))}" if eng == "edge" else "Is the offline voice there? python setup.py --offline-voice"))
    else:
        stop("no such voice: python studio.py voices")
    if (long := seconds(ep) + 3.4) > 89:      # marks.measure refuses it, and would say so only when everything is drawn
        stop(f"the film would be {long:.0f} s long with its end card, 89 s is the most: shorten the script, judge it again, then the voice again")
    print("the voice is made; now it is heard once and compared with the script (up to 10 minutes on a slow computer: let it run in the background)", flush=True)
    named(ep, run(sys.executable, "-m", "desk.hear", ep, cwd=ROOT))
    OUT.joinpath(ep.name).mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ep / "audio" / "vo.wav", OUT / ep.name / "voice.wav")
    print(f"voice: {OUT / ep.name / 'voice.wav'} (let the buyer listen)" + "".join(f"\n  {p} speaks as \"{v}\"" for p, v in cast.items()))
    return c_next(a)


def c_look(a) -> int:
    from desk import look

    ep = ep_of(a.video)
    need(ep, "camera")
    if a.anchor and a.anchor.startswith("look_frames/") and not (OURS / a.anchor).is_file():      # else another light is taken without a word, and the film is measured against it
        stop(f"there is no light picture {a.anchor}: python studio.py styles names them, for example look_frames/{next(iter(sorted(p.name for p in (OURS / 'look_frames').glob(Path(a.anchor).name.split('.')[0] + '*'))), 'sun_shafts.level.jpg')}")
    if not (ep / "main.js").exists():
        import look_film

        mods = [m for m in look_film.MODULES if (WS / "engine" / m).exists()]
        must("node", "tools/new-episode.mjs", ep.name, "--with", ",".join(mods), quiet=True)
        must("node", "../ours/tools/add-ours.mjs", ep.name, quiet=True)
    anchor = a.anchor
    if WHO == "free" or a.plan:
        plan = look.load_plan(ep) or look.plan_episode(ep, WHO)
        anchor = anchor or look.anchor(plan)
        print(look.brief(plan))
    must(sys.executable, TOOLS / "org_rules.py", ep, "look-auto", *(["--anchor", anchor] if anchor else []))
    ans = load(ep / "answers.json")
    dump(ep / "answers.json", dict(ans, anchor=anchor or "-"))
    return c_brief(argparse.Namespace(video=ep.name, step="look"))


def page(ep: Path) -> str:
    return f"episodes/{ep.name}/index.html"


def piece() -> float:
    """Seconds of film in one kept piece of the best quality. Without a graphics card one picture of it takes a minute or more: a piece of three seconds would be longer than many machines stay on."""
    return .5 if os.environ.get("ORG_GPU_FLAGS") == " " else 3


def draw(ep: Path, q: str, t0: float, t1: float, out: Path) -> None:
    """One film. With a graphics card in one go; without one in pieces that are kept, so that the same command goes on where it was stopped."""
    ch = piece() if q == FULL else 3
    if os.environ.get("ORG_GPU_FLAGS") != " " or t1 - t0 <= ch + .01:
        return draw_one(ep, q, t0, t1, out)
    d = out.parent / f"{out.stem}_{desk().film_sha(ep)[:12]}"      # another film, other pieces
    d.mkdir(parents=True, exist_ok=True)
    n = max(1, int(-(-(t1 - t0 - 1 / 60) // ch)))
    for i in range(n):
        if not (f := d / f"c{i:03d}.mp4").exists():
            draw_one(ep, q, t0 + i * ch, min(t1, t0 + (i + 1) * ch), f)
            print(f"{out.stem}: piece {i + 1} of {n}", flush=True)
    join(d, n, out)


def join(d: Path, n: int, out: Path) -> None:
    (d / "list.txt").write_text("".join(f"file 'c{i:03d}.mp4'\n" for i in range(n)), encoding="utf-8")
    must("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", d / "list.txt", "-c", "copy", out)


def draw_one(ep: Path, q: str, t0: float, t1: float, out: Path) -> None:
    tmp = out.with_suffix(".part.mp4")
    out.parent.mkdir(parents=True, exist_ok=True)
    must("node", "../ours/gpu/render_gpu.mjs", page(ep), "--q", q, "--t0", f"{t0:.3f}", "--t1", f"{t1:.3f}", "--out", tmp.relative_to(WS).as_posix())
    tmp.replace(out)


def c_stills(a) -> int:
    ep = ep_of(a.video)
    d = f"qc/{ep.name}/stills_{time.strftime('%H%M%S')}"
    must("node", "tools/render.mjs", page(ep), "--q", "s=1", "--stills", a.times, "--dir", d)
    print(f"open them: {WS / d}")
    return 0


def c_words(a) -> int:
    ep, line = ep_of(a.video), None
    tl = load(ep / "timeline.json") or stop(f"there is no voice yet: python studio.py voice {a.video}")
    for i, w in enumerate(tl["words"]):
        if w.get("line") != line:
            line = w.get("line")
            print(f"\n{line}:", end="")
        print(f"  {w.get('i', i)} {w['w']} {w['t0']:.2f}", end="")
    print(f"\n\nthe last word ends at {tl['words'][-1]['t1']:.2f} s")
    return 0


def spoken_at(ep: Path, text: str) -> str:
    """" (word 57 "lever", l9)" for the first second a fault names: the film is written by words, not by seconds."""
    words, m = (load(ep / "timeline.json", {}) or {}).get("words") or [], re.search(r"(\d+\.\d+)(?:-[\d.]+)? ?s\b", text)
    at = [(i, w) for i, w in enumerate(words) if m and w["t0"] <= float(m[1])]
    return f"   (word {at[-1][1].get('i', at[-1][0])} \"{at[-1][1]['w']}\", {at[-1][1].get('line')})" if at else ""


def c_precheck(a) -> int:
    """All that a machine can name before a film is drawn: hands and seats, framing, the camera's jumps, things that are not in the library. The stage's own rules read them the same way,
    so nothing of it comes up for the first time after the only rough. Faults are printed, everything else lies in a log."""
    import org_rules as R

    ep, d, bad = ep_of(a.video), desk(), 0
    qc(ep).mkdir(parents=True, exist_ok=True)
    checks = (("stagecheck", ["../ours/tools/stagecheck.mjs", page(ep), "--json", f"qc/{ep.name}/stagecheck.json", "--stills", f"qc/{ep.name}/stagecheck"], None),
              ("framecheck", ["tools/framecheck.mjs", page(ep)], R.framing),
              ("camcheck", R.camcheck(page(ep)), R.camera_faults))
    for name, cmd, read in checks:
        rc, out = R.node(ep, *cmd)
        if rc and re.search(r"TargetCloseError|Target closed|Protocol error", out):      # the browser died, that is no fault of the film
            rc, out = R.node(ep, *cmd)
        log = qc(ep) / f"precheck_{name}.log"
        log.write_text(out, encoding="utf-8")
        if read:
            ok, why = read(out, rc)
            lines = [] if ok else [f"FAIL {why}"]
        else:
            ok, lines = rc == 0, [x for x in out.splitlines() if x.startswith("FAIL ")] or ([] if rc == 0 else out.strip().splitlines()[-6:])
        bad += not ok
        print("\n".join([f"{name}: {'pass' if ok else 'FAIL'}   (all of it: {log})", *("  " + x + spoken_at(ep, x) for x in lines)]))
    things = d.model_check(d.needs_of(ep), d.modules_of(ep), None, d.story_years(ep), d.modules_of(ep, direct=True), None, d.own_builds(ep))
    print("\n".join([f"things: {'FAIL' if things else 'pass'}", *(f"  FAIL {f['what']}\n       fix: {f['fix']}" for f in things)]))
    return 1 if bad or things else 0


def seconds(ep: Path) -> float:
    tl = load(ep / "timeline.json")
    return float(tl.get("film_dur") or tl["words"][-1]["t1"] + .2)


def mux(ep: Path, picture: Path, mix: Path, out: Path) -> None:
    must("ffmpeg", "-v", "error", "-y", "-i", picture, "-i", mix, "-map", "0:v", "-map", "1:a", "-vf", "scale=1080:1920:in_range=full:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "15",
         "-preset", "slow", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out)


def final_sound(ep: Path) -> None:
    """The final's mix, before a single picture is drawn. A track that does not fit is changed by itself, up to three times; everything else is told with its repair."""
    for turn in range(4):
        if not run(sys.executable, "-m", "desk.org_sound", "mix", ep, "--stage", "final", "--hear", cwd=ROOT):
            return
        bad = [c for c in (load(ep / "audio" / "mix_report.json", {}) or {}).get("checks", []) if not c["ok"]]
        if not bad or turn == 3 or not all("--again" in c["fix"] for c in bad):
            break
        print("another track is taken")
        must(sys.executable, "-m", "desk.org_sound", "plan", ep, "--work", WHO, "--again", cwd=ROOT)
    stop("the sound is not right yet. Repair this, then the same command again:\n" + "\n".join(f"- {c['check']}: {c['got']}, wanted {c['want']}\n    fix: {c['fix'].replace('(plan --again)', '(another key_word or mood in lines.json)')}" for c in bad))


def c_draw(a) -> int:
    from desk import org_sound as S

    ep, st = ep_of(a.video), a.stage
    need(ep, *{"rough": ("look!",), "mid": ("rough",), "final": ("mid",)}[st])
    mark = qc(ep) / f"drawn_{st}.json"
    if mark.exists() and st != "final":
        stop(f"the {st} is drawn already, there is no second one: repair its faults in the next stage and look at them with `stills`")
    settle_models(ep, st)
    if bad := notes_faults(ep):
        stop("the maker's notes first (they tell the judge what is meant):\n" + "\n".join("- " + x for x in bad))
    d, dur = desk(), seconds(ep)
    S.ensure(ep, WHO)
    if c_precheck(a):      # before every draw: the check also writes down where every thing is, the judge's talk with the maker needs it (desk/maker_talk.py)
        stop(f"repair these first; the {st} is drawn only once")
    if st == "rough":
        draw(ep, "s=.6", 0, dur, ep / "out" / "rough_picture.mp4")
        S.mix(ep, "rough")
        mux(ep, ep / "out" / "rough_picture.mp4", ep / "audio" / "mix.wav", ep / "out" / "rough.mp4")
    elif st == "mid":
        t1 = S.hook_end(S.script_of(ep), load(ep / "timeline.json"))
        draw(ep, "s=1&sh=.7", 0, dur, ep / "out" / "mid_picture.mp4")      # the whole film, so that every second is read once before the final
        S.mix(ep, "mid")
        mux(ep, ep / "out" / "mid_picture.mp4", ep / "audio" / "mix.wav", ep / "out" / "mid.mp4")
        draw(ep, FULL, 0, t1, ep / "out" / "hook.mp4")
        (ep / "out" / "hook.json").write_text(json.dumps({"q": FULL, "t0": 0, "t1": round(t1, 2)}), encoding="utf-8")
        S.mix(ep, "mid", hook=True)
    else:
        if run(sys.executable, TOOLS / "org_rules.py", ep, "--assert", "gate-b"):
            stop(f"the final waits for the repairs of the mid: python studio.py repairs {ep.name}")
        final_sound(ep)
        parts = ep / "out" / "chunks"
        ch = load(parts / "film.json", {}).get("form", {}).get("ch") or piece()      # a final that was begun keeps its size of pieces: another size would draw all of them again
        parts.mkdir(parents=True, exist_ok=True)
        must(sys.executable, TOOLS / "chunk_keep.py", ep, dur, ch)
        n = max(1, int(-(-(dur - 1 / 60) // ch)))      # a rest of less than half a picture is no chunk: it would be a film without a picture
        for i in range(n):
            f = parts / f"c{i:03d}.mp4"
            if not f.exists() or not f.stat().st_size:
                draw(ep, FULL, i * ch, min(dur, (i + 1) * ch), f)
        join(parts, n, ep / "out" / "picture.mp4")
        mux(ep, ep / "out" / "picture.mp4", ep / "audio" / "mix.wav", ep / "out" / "final.mp4")
    dump(mark, {"film": d.film_sha(ep), "at": time.strftime("%Y-%m-%d %H:%M")})
    OUT.joinpath(ep.name).mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ep / "out" / f"{st}.mp4", OUT / ep.name / f"{st}.mp4")
    print(f"{st}: {OUT / ep.name / (st + '.mp4')}")
    return c_next(a)


def c_repairs(a) -> int:
    from desk import brain

    ep, d = ep_of(a.video), desk()
    need(ep, "mid")
    brain.HERE["folder"] = qc(ep) / "judge"
    try:
        res = d.repairs(ep, runner=rules, primary=WHO, **judges())
    except brain.Waiting as w:
        return waiting(w, f"python studio.py repairs {ep.name}")
    if any(str(f.get("kind")) == "doubt" or str(f.get("kind")).endswith(":unanswered") for f in res.get("fixes") or []):      # the reader could not say it: the same words would find the same answer file for ever
        brain.forget()
        print("The reader left a question open. Run the same command again and give it to another fresh reader; still open: draw that place so that it is clearly seen.")
    for f in res.get("fixes") or []:
        print(f"- {f.get('where')}: {f.get('what')}\n    fix: {f.get('fix')}")
    print(f"REPAIRS: {res['verdict']}")
    return 0 if res["verdict"] == "pass" else 1


def c_thing(a) -> int:
    """A thing the library lacks: built in the video, looked at by the judge, saved for the next videos."""
    from desk import brain, judge_quality, model_keywords

    ep, d = ep_of(a.video), desk()
    src, mid = ep / a.module, Path(a.module).stem
    if not src.exists() or Path(a.module).parts[0] not in ("props", "sets", "cast"):
        stop(f"build it as episodes/{ep.name}/props/<name>.js (or sets/, cast/) first: guide/new_thing.md")
    shots, rec = qc(ep) / "things" / mid, qc(ep) / "things" / mid / "record.json"
    if a.do == "shoot":
        must("node", "tools/render.mjs", page(ep), "--q", f"m={a.module.removesuffix('.js')}&s=1", "--stills", "0,1,2,3", "--dir", shots.relative_to(WS).as_posix())
        print(f"open them and look: {shots}")
        return 0
    entry = load(rec, {}) or {}
    if a.do == "judge":
        if not a.kind:
            stop("say what it is: --kind \"pressure cooker\" --power none --era 1960,2026 --region India --what \"...\"")
        if not re.fullmatch(r"\d{4},\d{4}", a.era):
            stop("--era is two years: --era 1960,2026")
        entry = {"id": mid, "what": a.what or a.kind, "type": a.what or a.kind, "module": f"org/ours/lib/{LANG}/{a.module}", "episode_path": a.module, "demo": f"m={a.module.removesuffix('.js')}",
                 "tags": {"kind": a.kind, "power": a.power, "era": [int(x) for x in a.era.split(",")], "region": a.region, "scale": a.scale}, "copy_for": f"org/ours/lib/{LANG}/{a.module}", "grips": [], "opens": [],
                 "facts": a.facts or "[A] = assumed", "source": f"own work, made for {ep.name}", "licence": "own work",
                 "keywords": [dict(zip(("k", "where"), (x.strip() for x in (p + "=").split("=")[:2]), strict=True)) for p in a.keywords.split(";") if p.strip()]}
        pics = [str(p) for p in sorted(shots.glob("t*.jpg"))]
        if len(pics) < 3:
            stop(f"first: python studio.py thing {ep.name} shoot {a.module}")
        if bad := model_keywords.problems(entry) if entry["keywords"] else []:
            stop("keywords: " + "; ".join(bad))
        brain.HERE["folder"] = qc(ep) / "judge"
        sha = hashlib.sha256(src.read_bytes()).hexdigest()[:16]
        pk = {"episode": mid, "step": "model", "stage": None, "gaps": True, "film_sha": sha, "files": pics, "grips": [], "style_refs": [str(p) for p in sorted(d.LOOK_PACK.glob("film_*.jpg"))[:2]], "needs": None,
              "lines": [{"id": "facts", "text": entry["facts"]}], "questions": d.model_questions(entry), "machine": {"verdict": "pass", "fixes": []}}
        try:
            res = d.judge(d.dress(pk, shots / "judge"), {"verdict": "pass", "fixes": [], "strict": False}, **judges(), store=shots / "answers.jsonl", primary=WHO)
            if res["verdict"] == "pass" and a.quality:
                print("built as well as the library? (advice, no gate)", json.dumps(judge_quality.check(pics, a.module.startswith("sets/"), call=lambda q, f: brain.ask(f"(made as {sha})\n{q}", f)), ensure_ascii=False)[:900])
        except brain.Waiting as w:
            return waiting(w, "the same command")
        dump(rec, {"entry": entry, "sha": sha, "verdict": res["verdict"]})
        for f in res.get("fixes") or []:
            print(f"- {f.get('where')}: {f.get('what')}\n    fix: {f.get('fix')}")
        print(f"THING {mid}: {res['verdict']}" + (f"\nnow: python studio.py thing {ep.name} save {a.module}" if res["verdict"] == "pass" else ""))
        return 0 if res["verdict"] == "pass" else 1
    if entry.get("verdict") != "pass" or entry.get("sha") != hashlib.sha256(src.read_bytes()).hexdigest()[:16]:
        stop("only a thing that the judge passed, unchanged since, goes into the library")
    e, dst = entry["entry"], ROOT / entry["entry"]["module"]
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.read_bytes() != src.read_bytes():
        stop(f"the library has another {a.module}: give yours a new name")
    shutil.copyfile(src, dst)
    for p, row in ((OURS / "models" / "INDEX.json", e), (OURS / "lib" / "INDEX.json", {"id": f"own:{mid}", "name": mid, "kind": "places" if a.module.startswith("sets/") else "cast" if a.module.startswith("cast/") else "props",
                                                                                                                  "source": "ours", "path": e["module"], "tags": e["tags"], "status": "ready"})):
        j = load(p)
        j["entries"] = [x for x in j["entries"] if x["id"] != row["id"]] + [row]
        dump(p, j)
    print(f"saved: {a.module} is in the library for every next video")
    return 0


def c_package(a) -> int:
    ep = ep_of(a.video)
    need(ep, "final!")
    j = load(ep / "thumb.json")
    box = lambda b: isinstance(b, list) and len(b) == 4 and all(isinstance(v, (int, float)) for v in b)
    if j and not (isinstance(j, dict) and isinstance(j.get("t"), (int, float)) and box(j.get("hero")) and box(j.get("prop")) and isinstance(j.get("words"), str)):
        stop('thumb.json has a wrong form: {"t": 12.4, "hero": [x, y, w, h], "prop": [x, y, w, h], "words": "ONE *WORD*", "option": "..."}, numbers without quotation marks (guide/package.md)')
    if not j or not (ep / "UPLOAD.md").exists() or not (ep / "meta.json").exists():
        stop("write thumb.json, UPLOAD.md and meta.json first: guide/package.md")
    d = f"qc/{ep.name}/thumb"
    must("node", "tools/render.mjs", page(ep), "--q", "nocap=1&s=2", "--stills", f"{float(j['t']):.2f}", "--dir", d, quiet=True)
    still = max((WS / d).glob("t*.*"), key=lambda p: p.stat().st_mtime)
    kinds = load(OURS / "variety" / "thumb.json")["options"]
    if j.get("option") not in kinds and (j.get("option") or not (ep / "variety" / "plan.json").exists()):
        stop("choose the thumbnail's layout, \"option\" in thumb.json: " + "; ".join(f"{k} ({o['what']})" for k, o in kinds.items()))
    opt = ["--option", j["option"]] if j.get("option") else []
    must(sys.executable, TOOLS / "thumb.py", ep, "--still", still, "--hero", ",".join(map(str, j["hero"])), "--prop", ",".join(map(str, j["prop"])), "--words", j["words"], "--mark", a.channel, *opt)
    if run(sys.executable, TOOLS / "org_rules.py", ep, "--stage", "publish"):
        return 1
    from desk import marks

    o, film = OUT / ep.name, ep / "out" / "final.mp4"
    if a.channel:
        q = str((load(ep / "meta.json") or {}).get("comment_hook") or "").strip()
        if not q:
            stop('the end card asks the viewers something: write "comment_hook" (one short question about the story) into meta.json')
        film = ep / "out" / "final_channel.mp4"
        marks.apply(ep / "out" / "final.mp4", film, a.channel, q)
        shutil.copyfile(ep / "out" / "final.mp4", o / "final_without_channel.mp4")
    if bad := marks.measure(film):
        stop("the finished file is not right: " + "; ".join(bad))
    for f, n in ((film, "final.mp4"), (ep / "out" / "thumb.png", "thumbnail.png"), (ep / "UPLOAD.md", "UPLOAD.md")):
        shutil.copyfile(f, o / n)
    print(f"READY: {o}\nfinal.mp4, thumbnail.png and UPLOAD.md (title, description, hashtags, pinned comment). Uploading is the buyer's.")
    return 0


def c_next(a) -> int:
    ep = ep_of(a.video)
    s = ep.name
    py = "python studio.py"
    judged = lambda x: passed(ep, x)
    drawn = lambda x: (qc(ep) / f"drawn_{x}.json").exists()
    todo = [
        (judged("script") or (ep / "lines.json").exists() or (ep / "story.json").exists(),
         f"THREE SKETCHES. {py} sketch {s}, read the file it names, write the three, run it again: fresh readers pick one" + ("" if WHO == "free" else f" (the buyer brought a finished story: {py} sketch {s} --skip \"why\")")),
        (judged("script"), f"SCRIPT. {py} brief {s} script, read it, write org/ws/episodes/{s}/design.md and lines.json, then {py} judge {s} script"),
        (approved(ep, "script"), f"SHOW THE BUYER THE SCRIPT (only the lines, numbered, and the sources). Wait. On their yes: {py} approve {s} script \"<their words>\""),
        (voiced(ep),
         f"VOICE. {py} voice {s} (it is not done before every line was heard as the script says it: guide/voice.md)"),
        (judged("camera"), f"CAMERA PLAN. {py} brief {s} camera, write org/ws/episodes/{s}/camera.json, then {py} judge {s} camera"),
        ((ep / "main.js").exists() and (ep / "refs").exists(), f"LOOK, part 1. {py} look {s}" + ("" if WHO == "free" else " --anchor look_frames/<the light you want> (python studio.py styles)")),
        (judged("look"), f"LOOK, part 2. Write film.js up to its first scene in its real light, then {py} judge {s} look"),
        (approved(ep, "look"), f"SHOW THE BUYER THE LOOK PICTURE (org/ws/episodes/{s}/look/frame.jpg). On their yes: {py} approve {s} look \"<their words>\""),
        (drawn("rough"), f"ROUGH, the only one. {py} brief {s} rough, finish film.js, {py} precheck {s}, look at stills, then {py} draw {s} rough"),
        (judged("rough"), f"{py} judge {s} rough"),
        (drawn("mid"), f"MID, the only one. {py} brief {s} mid, repair what the rough's judge named, look at stills, then {py} draw {s} mid"),
        (judged("mid"), f"{py} judge {s} mid"),
        (drawn("final"), f"FINAL. {py} brief {s} final, repair what the mid's judge named, {py} repairs {s}, then {py} draw {s} final"),
        (judged("final"), f"{py} judge {s} final (a named fault: repair it, draw final again draws only its seconds)"),
        (approved(ep, "final"), f"SHOW THE BUYER THE FINAL (OUTPUT/{s}/final.mp4). On their yes: {py} approve {s} final \"<their words>\""),
        ((OUT / s / "thumbnail.png").exists(), f"TITLE, THUMBNAIL, DESCRIPTION. guide/package.md, then {py} package {s}"),
    ]
    print("NEXT: " + next((t for done, t in todo if not done), f"nothing: '{s}' is finished, see OUTPUT/{s}/"))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def add(cmd, fn, *args, **opts):
        p = sub.add_parser(cmd)
        p.set_defaults(fn=fn)
        for x in args:
            p.add_argument(x[0], **x[1]) if isinstance(x, tuple) else p.add_argument(x)
        for k, v in opts.items():
            p.add_argument(f"--{k}", **v)

    one = {"nargs": "?", "default": ""}
    add("check", c_check)
    add("voices", c_voices, samples={"action": "store_true"})
    add("styles", c_styles)
    add("library", c_library, ("word", one))
    add("new", c_new, "video", topic={"required": True}, voice={"default": "edge:" + load(OURS / "sound" / "voices.json")[LANG]["edge"]["voice"]}, style={"default": "surprise"}, mood={"default": ""},
        niche={"default": "trick", "choices": ["heist", "scam", "loophole", "business", "invention", "trick"]})
    add("next", c_next, "video")
    add("sketch", c_sketch, "video", skip={"default": ""}, true={"action": "store_true"})
    add("brief", c_brief, "video", ("step", {"choices": STEPS}))
    add("judge", c_judge, "video", ("step", {"choices": STEPS}), anyway={"action": "store_true"})
    add("approve", c_approve, "video", ("step", {"choices": APPROVED}), "words")
    add("source", c_source, "video", "url", file={"default": None})
    add("swap", c_swap, "video", "slot", people={"type": int, "default": 0})
    add("voice", c_voice, "video", ("voice", one), ok={"default": None}, said={"default": None}, second={"action": "store_true"})
    add("words", c_words, "video")
    add("look", c_look, "video", anchor={"default": None}, plan={"action": "store_true"})
    add("stills", c_stills, "video", "times")
    add("precheck", c_precheck, "video")
    add("draw", c_draw, "video", ("stage", {"choices": ("rough", "mid", "final")}))
    add("repairs", c_repairs, "video")
    add("thing", c_thing, "video", ("do", {"choices": ("shoot", "judge", "save")}), "module", kind={"default": ""}, power={"default": "none"}, era={"default": "1950,2030"},
        region={"default": "India" if LANG == "hi" else "any"}, what={"default": ""}, facts={"default": ""}, keywords={"default": ""}, scale={"type": float, "default": 1.0}, quality={"action": "store_true"})
    add("package", c_package, "video", channel={"default": CHANNEL})
    a = ap.parse_args()
    if a.fn in (c_look, c_stills, c_precheck, c_draw, c_repairs, c_thing, c_package) or (a.fn is c_judge and a.step not in ("script", "camera")):
        pencil()
    return a.fn(a)


if __name__ == "__main__":
    raise SystemExit(main())
