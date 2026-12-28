"""Every step of a free film is chosen, remembered and compared (1f5): the look library's idea (pipeline/look.py, 1f4) for the steps beyond the look.

Fifteen steps, one menu file each (sz/ours/variety/<step>.json, read by id: a brief only ever holds the options that were chosen):
  script  angle hook structure tempo voice | world  cast place prop | film  caption | sound  music cues | packaging  title thumb desc slot

  PLAN     plan_film(): code ranks every menu by the story's niche and mood, leaves out what rests, and keeps three plans that share few options with
           any of the last ten films (sz/ours/variety_history.json). A model may choose one of the three by number; it never invents an option.
  BRIEF    brief(plan, step, lang): the chosen options in words, each with ONE worked example, another one every time it is shown.
  FOLLOW   off_plan(plan, made): did the maker do what the plan says? Counted, never guessed.
  NOVELTY  novelty(plan, made, last): the plan AND the finished text, sound, picture and packaging against the last ten films. Too close = a fix
           that names the step to change. It never loosens a quality rule. Free work keeps further apart than Claude's.

"made" is what exists of the film so far: {"script": lines.json, "title", "desc", "caption", "slot", "music", "cues", "thumb"}; a missing part is not
compared. Everything here is code: no model call, no network, the same input gives the same answer.

  python -m pipeline.variety check [step ...]        are the menu files complete and inside the pack's limits?
  python -m pipeline.variety plan <episode> [--again] [--lang hi]
  python -m pipeline.variety gate <episode>          the novelty and follow checks of what the episode holds now
"""

from __future__ import annotations

import difflib
import json
import os
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OURS = ROOT / "sz" / "ours"
MENUS = OURS / "variety"
STEPS = ("angle", "hook", "structure", "tempo", "voice", "cast", "place", "prop", "caption", "music", "cues", "title", "thumb", "desc", "slot")
BRIEF = {   # director step -> the menu steps its maker reads (the cast, place and prop shape the story, so the script reads them too)
    "script": ("angle", "hook", "structure", "tempo", "voice", "cast", "place", "prop"),
    "look": ("cast", "place", "prop"), "rough": ("cast", "place", "prop", "caption"), "mid": ("caption",),
    "final": ("music", "cues", "caption", "title", "thumb", "desc", "slot"),
}
NICHES = ("heist", "scam", "loophole", "business", "invention", "trick")
LANGS = ("en", "hi")
KEEP, WINDOW = 60, 10
MIN_OPTIONS, MIN_FIT = 8, 5     # options a menu holds; options that every niche can take in every language


# ───────────────────────── the menus and their limits ─────────────────────────
def _rng(lo, hi):
    return lambda v: isinstance(v, list) and len(v) == 2 and all(isinstance(x, (int, float)) for x in v) and lo <= v[0] <= v[1] <= hi


def _one(*allowed):
    return lambda v: v in allowed


def _box(v) -> bool:     # x, y, w, h as fractions of the 9:16 frame
    return isinstance(v, list) and len(v) == 4 and v[0] >= 0 and v[1] >= 0 and v[2] > 0 and v[3] > 0 and v[0] + v[2] <= 1.0001 and v[1] + v[3] <= 1.0001


def _text_box(v) -> bool:   # the pack's post layer: 110 px from the sides, below the top icons, never in the bottom 22 %
    return v is None or (_box(v) and v[0] >= .10 and v[0] + v[2] <= .9001 and v[1] >= .135 and v[1] + v[3] <= .7801)


def _langs(check):
    return lambda v: isinstance(v, dict) and set(v) == set(LANGS) and all(check(x) for x in v.values())


def _words(v) -> bool:
    return isinstance(v, list) and bool(v) and all(isinstance(x, str) and x.strip() for x in v)


def _str(v) -> bool:
    return isinstance(v, str) and bool(v.strip())


BEATS = ("hook", "setup", "rise", "twist", "payoff")
BLOCKS = ("story", "names", "facts", "dramatised", "channel", "hashtags")
SLOTS = ("00:00", "02:24", "04:48", "07:12", "09:36", "12:00", "14:24", "16:48", "19:12", "21:36")   # config schedule: ten uploads a day
SPEC = {   # step -> {key of "p": its limit}. The limits are the pack's and the channel's rules: an option outside them is no option
    "angle": {"eye": _one("doer", "victim", "object", "rule", "money", "crowd", "rival", "finder", "helper", "place"), "question": _str},
    "hook": {"first": _one("person", "object", "place", "rule", "number", "claim", "quote", "money", "crowd"), "words": _rng(6, 20)},
    "structure": {"lines": _rng(11, 15), "plant": _rng(2, 5), "twist": _rng(.60, .80), "payoff": _one(1, 2),
                  "beats": lambda v: isinstance(v, list) and len(v) >= 5 and all(len(b) == 2 and _str(b[0]) and b[1] >= 1 for b in v) and 11 <= sum(b[1] for b in v) <= 15},
    "tempo": {"pattern": lambda v: isinstance(v, str) and len(v) == 12 and set(v) <= set("SML") and len(set(v)) >= 2, "breath": _one("hook", "rise", "twist", "payoff")},
    "voice": {"rate": lambda v: .97 <= v <= 1.03, "asides": _rng(0, 3), "spoken": _rng(0, 4), "you": _rng(0, 2), "pause": _one("hook", "twist", "payoff", "both")},
    "cast": {"people": _rng(1, 6), "shape": _str, "roles": _langs(_words)},
    "place": {"inside": lambda v: v in (True, False), "kinds": _langs(_words), "lights": _words},
    "prop": {"role": _one("carrier", "container", "paper", "tool", "food", "costume", "vehicle", "decoy", "trace", "sign", "money", "toy"),
             "size": _one("hand", "two_hands", "table", "big"), "grip": _one("sides", "round", "handle", "none"), "ideas": _langs(_words)},
    "caption": {"size": lambda v: 66 <= v <= 84, "y": lambda v: .66 <= v <= .74, "weight": lambda v: 600 <= v <= 900, "pop": _one("scale", "rise", "fade", "drop", "none"),
                "key": _one("none", "accent", "bigger", "underline"), "accent": lambda v: v is None or bool(re.fullmatch(r"#[0-9a-fA-F]{6}", str(v)))},
    "music": {"bpm": _rng(50, 190), "family": _str, "tags": _words,
              "arc": lambda v: isinstance(v, dict) and set(v) == set(BEATS) and all(x in (0, 1, 2, 3) for x in v.values()) and v["twist"] <= 1 <= v["hook"]},
    "cues": {"signature": lambda v: _words(v) and 2 <= len(v) <= 4, "density": _rng(1.0, 1.8), "quiet": _one("setup", "rise", "twist", "payoff")},
    "title": {"lead": _one("object", "person", "paradox", "number", "place", "rule", "why", "price"), "shape": _langs(_str), "chars": _rng(24, 62)},
    "thumb": {"scale": _one("detail", "close", "half", "full", "wide"), "hero": _box, "prop": _box, "text": _text_box, "words": _rng(0, 4), "marker": _one("ring", "arrow", "none")},
    "desc": {"order": lambda v: isinstance(v, list) and sorted(v) == sorted(BLOCKS) and v[-1] in ("hashtags", "channel"), "opener": _str, "sentences": _rng(1, 3)},
    "slot": {"ist": _one(*SLOTS)},
}


# A structure option may bring its OWN form ("own" in its p): a film told in many very short lines cannot keep the numbers of a 45 s film with 12 long ones.
OWN = {"line_words": _rng(1, 9), "mean": _rng(3, 7), "words": _rng(100, 200), "wpm": _rng(110, 185), "spoken": _rng(0, 20), "quiet": _rng(0, 8), "sums": _one(True, False),
       "ask": lambda v: _words(v) and len(v) <= 6}
OWN_LINES = {"lines": _rng(16, 40), "plant": _rng(1, 14), "beats": lambda v: isinstance(v, list) and len(v) >= 5 and all(len(b) == 2 and _str(b[0]) and b[1] >= 1 for b in v)}
TAKES = ("hook", "tempo", "voice")      # menu steps such a structure decides itself: they are neither planned, briefed nor checked beside it
QUIET = .7                              # seconds without a word that a viewer notices (lines.json "pauses")


def own(plan: dict | None) -> dict | None:
    """The numbers of the plan's structure when it brings its own form, else None (every other film keeps the channel's numbers)."""
    s = (plan or {}).get("structure")
    return ((s.get("p") or {}).get("own") if isinstance(s, dict) else None) or None


def _moods() -> tuple:
    from pipeline import look

    return look.MOODS


def menu_file(step: str, folder: Path | None = None) -> dict:
    return json.loads((Path(folder or MENUS) / f"{step}.json").read_text(encoding="utf-8"))


def menus(folder: Path | None = None) -> dict:
    """{step: {option id: option}} of every menu file."""
    return {s: menu_file(s, folder)["options"] for s in STEPS}


def fits(o: dict, niche: str, lang: str) -> bool:
    return lang in o["langs"] and (o["niches"] == ["any"] or niche in o["niches"] or niche not in NICHES)


def menu_problems(step: str, options: dict) -> list[str]:
    """What is missing or outside the limits in one menu (empty = fine). The makers of the menus run this until it is empty."""
    out = [] if len(options) >= MIN_OPTIONS else [f"{len(options)} options, at least {MIN_OPTIONS}"]
    seen: dict = {}
    for oid, o in options.items():
        def bad(t, oid=oid):
            out.append(f"{oid}: {t}")

        if not re.fullmatch(r"[a-z][a-z0-9_]{2,30}", oid):
            bad("the id is lower case words with _")
        for k, cap in (("what", 130), ("how", 460), ("not", 200), ("from", 200)):
            if not _str(o.get(k)) or len(o[k]) > cap:
                bad(f'"{k}" missing or over {cap} characters')
        if not o.get("langs") or set(o["langs"]) - set(LANGS):
            bad('"langs" = ["en", "hi"] or one of them')
        if not o.get("niches") or (o["niches"] != ["any"] and set(o["niches"]) - set(NICHES)):
            bad(f'"niches" = ["any"] or some of {NICHES}')
        if not o.get("moods") or set(o["moods"]) - set(_moods()):
            bad("moods from look.MOODS")
        p, spec = dict(o.get("p") or {}), dict(SPEC[step])
        mine = p.pop("own", None) if step == "structure" else None
        if mine is not None:
            spec.update(OWN_LINES)
            for k in sorted(set(OWN) | set(mine)):
                if k not in OWN or k not in mine or not OWN[k](mine[k]):
                    bad(f"p.own.{k} = {mine.get(k)!r} is outside the limits")
            if p.get("beats") and sum(b[1] for b in p["beats"]) != (p.get("lines") or [0])[0]:
                bad("the beats do not add up to the first number of lines")
        if set(p) != set(spec):
            bad(f"p has {sorted(p)}, needs {sorted(spec)}")
        for k, ok in spec.items():
            try:
                fine = k in p and ok(p[k])
            except (TypeError, ValueError, KeyError, IndexError):
                fine = False
            if not fine:
                bad(f"p.{k} = {p.get(k)!r} is outside the limits")
        for lang in o.get("langs") or []:
            ex = (o.get("worked") or {}).get(lang) or []
            if len(ex) < 2:
                bad(f"{len(ex)} worked examples in {lang}, at least 2")
            for e in ex:
                if not all(_str(e.get(k)) for k in ("src", "good", "bad", "why")):
                    bad(f"a worked example ({lang}) needs src, good, bad and why")
                    continue
                if lang == "hi" and step in ("hook", "voice", "tempo", "structure", "angle") and not re.search(r"[ऀ-ॿ]", e["good"]):
                    bad("a Hindi example of spoken text is Devanagari")
                key = re.sub(r"\s+", " ", e["good"].lower()).strip()
                if key in seen:
                    bad(f"the same worked example as {seen[key]}")
                seen[key] = oid
    for niche in NICHES:
        for lang in LANGS:
            n = sum(1 for o in options.values() if o.get("langs") and o.get("niches") and fits(o, niche, lang))
            if n < MIN_FIT:
                out.append(f"{niche}/{lang}: {n} options fit, at least {MIN_FIT}")
    return out


# ───────────────────────── history ─────────────────────────
def history_path() -> Path:
    """sz/ours/variety_history.json; SZ_VARIETY_HISTORY names another file (tests and test runs never write the channel's)."""
    return Path(os.environ.get("SZ_VARIETY_HISTORY") or OURS / "variety_history.json")


def _file(path: Path | None = None) -> dict:
    p = Path(path or history_path())
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"films": [], "shown": []}


def history(path: Path | None = None) -> list[dict]:
    return _file(path).get("films", [])


def _write(d: dict, path: Path | None = None) -> None:
    p = Path(path or history_path())
    p.parent.mkdir(parents=True, exist_ok=True)
    d = {"about": "What the last Segment Zero films chose at every step and what came out, newest last (pipeline/variety.py). shown = the worked examples shown last.",
         "films": d.get("films", [])[-KEEP:], "shown": d.get("shown", [])[-400:]}
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def remember(slug: str, lang: str, plan: dict | None, made: dict, work: str = "", path: Path | None = None) -> list[dict]:
    """The film goes into the history when its final passed. A film is in it once: a new final replaces the old entry."""
    d = _file(path)
    d["films"] = [f for f in d.get("films", []) if f.get("slug") != slug] + [{"slug": slug, "lang": lang, "work": work, "plan": ids(plan), "sig": signature(made)}]
    _write(d, path)
    return d["films"][-KEEP:]


def ids(plan: dict | None) -> dict:
    """{step: option id} of a plan (or of an id map)."""
    return {s: (plan[s].get("id") if isinstance(plan[s], dict) else plan[s]) for s in STEPS if plan and plan.get(s)}


def shared(a: dict, b: dict) -> list[str]:
    a, b = ids(a), ids(b)
    return [s for s in STEPS if a.get(s) and a.get(s) == b.get(s)]


# ───────────────────────── the PLAN ─────────────────────────
MAX_SHARED = {"claude": 6, "free": 4}      # of the fifteen steps, with any one of the last ten films
FORM = ("hook", "structure", "tempo", "voice", "caption", "title", "thumb", "desc")      # how it is told: seen as "the same again" even in another story
REST = {"claude": (2, 2), "free": (4, WINDOW)}      # films an option rests after it was used: a story step, a form step (less where a small menu would run dry)


def _pool(options: dict, step: str, niche: str, lang: str, want: list[str], last: list[dict], work: str, rnd: random.Random) -> list[str]:
    """The options of one step that fit the story and are rested, best first: the story's moods, how long ago each was used, and the seed."""
    fit = [o for o, v in options.items() if fits(v, niche, lang)]
    rest = min(REST.get(work, REST["free"])[step in FORM], max(0, len(fit) - 3), len(last))
    tired = {ids(f.get("plan")).get(step) for f in last[len(last) - rest:]}
    scored = []
    for o in fit:
        if o in tired:
            continue
        s = sum(4 - i for i, m in enumerate(want[:4]) if m in options[o]["moods"]) + 3 * rnd.random()
        for ago, f in enumerate(reversed(last)):
            if ids(f.get("plan")).get(step) == o:
                s -= max(.5, 5 - ago / 2)
        scored.append((-s, o))
    return [o for _, o in sorted(scored)]


def _clash(c: dict, all_menus: dict) -> bool:
    """Options that do not go together: an option's own "never": {other step: [ids]}."""
    return any(c.get(st) in bad for s, o in c.items() for st, bad in (all_menus[s][o].get("never") or {}).items())


def shortlist(story: dict | None, seed: int | str, lang: str, last: list[dict] | None = None, work: str = "free", all_menus: dict | None = None, n: int = 3,
              tried: list | None = None) -> list[dict]:
    """n plans that fit the story, share at most MAX_SHARED options with any of the last ten films and are unlike each other. Deterministic."""
    from pipeline import look

    m = all_menus or menus()
    away = (history() if last is None else last)[-WINDOW:] + [{"plan": t} for t in tried or []]
    niche, want = str((story or {}).get("niche", "")).lower(), look.moods(story)
    rnd = random.Random(f"{seed}|{niche}|{lang}|{work}|{len(tried or [])}")
    pools = {s: _pool(m[s], s, niche, lang, want, away, work, rnd) for s in STEPS}
    empty = [s for s, p in pools.items() if not p]
    if empty:
        raise ValueError(f"no option left for {', '.join(empty)} ({niche or 'no niche'}, {lang})")
    limit, picked = MAX_SHARED.get(work, 4), []
    for k in range(4000):      # mostly the best six fits, never always the first; the longer nothing goes together, the further down the menu
        c = {s: p[int(rnd.random() ** 2 * min(len(p), 6 + k // 400))] for s, p in pools.items()}
        if m["structure"][c["structure"]]["p"].get("own"):
            c = {s: o for s, o in c.items() if s not in TAKES}
        if _clash(c, m) or any(len(shared(c, f.get("plan") or {})) > limit for f in away) or any(len(shared(c, p)) > limit for p in picked):
            continue
        picked.append(c)
        if len(picked) >= n:
            break
    return picked


def plan_film(story: dict | None, seed: int | str, lang: str = "en", last: list[dict] | None = None, work: str = "free", choose=None, all_menus: dict | None = None,
              tried: list | None = None) -> dict:
    """The VARIETY PLAN of one film. choose(menu text) -> 1, 2 or 3 (a model's choice); anything else = the first plan."""
    m = all_menus or menus()
    cands = shortlist(story, seed, lang, last, work, m, tried=tried)
    if not cands:
        raise ValueError("no plan keeps far enough from the last ten films: the menus need more options for this niche and language")
    k, by = 0, "code"
    if choose is not None and len(cands) > 1:
        try:
            got = re.fullmatch(r"\W*([1-9])\W*", str(choose(menu(cands, story, m))).strip())
            if got and int(got.group(1)) <= len(cands):
                k, by = int(got.group(1)) - 1, "model"
        except Exception as e:  # noqa: BLE001 - no answer: the code's first choice stands
            print(f"variety: no choice from the model ({str(e)[:120]}): the first plan stands")
    return {**{s: {"id": cands[k][s], "p": m[s][cands[k][s]]["p"]} for s in STEPS if s in cands[k]}, "lang": lang, "seed": str(seed), "work": work, "by": by,
            "others": [c for i, c in enumerate(cands) if i != k]}


def menu(cands: list[dict], story: dict | None, all_menus: dict | None = None) -> str:
    """The three plans in words, for the model that chooses (only what shapes the story: the packaging follows)."""
    m = all_menus or menus()
    rows = [f"{i}. " + " | ".join(f"{s}: {m[s][c[s]]['what']}" for s in ("angle", "hook", "structure", "tempo", "cast", "place", "prop", "title") if s in c) for i, c in enumerate(cands, 1)]
    about = str((story or {}).get("topic") or "") or " ".join(str(x.get("text", "")) for x in (story or {}).get("lines") or [] if isinstance(x, dict))
    return ("VARIETY PLAN. Three ways to tell one true story, none used lately. Choose the one that tells THIS story best. Answer with the number only: 1, 2 or 3.\n"
            + "\n".join(rows) + "\n\nSTORY:\n" + about)


# ───────────────────────── the BRIEF ─────────────────────────
def example_for(step: str, oid: str, lang: str, seed: int | str, shown: list[str] | None = None, options: dict | None = None) -> tuple[str, dict]:
    """ONE worked example of the option, never the one shown last for it while another is left. -> (its key, the example)"""
    pool = (options or menu_file(step)["options"])[oid]["worked"][lang]
    shown = _file().get("shown", []) if shown is None else shown
    keys = [f"{lang}:{step}:{oid}:{i}" for i in range(len(pool))]
    ages = {k: max((i for i, s in enumerate(shown) if s == k), default=-1) for k in keys}
    oldest = min(ages.values())
    k = random.Random(f"{seed}|{step}|{oid}").choice([x for x in keys if ages[x] == oldest])
    return k, pool[int(k.rsplit(":", 1)[1])]


def brief(plan: dict, step: str, lang: str | None = None, shown: list[str] | None = None, all_menus: dict | None = None) -> str:
    """The plan for the maker of one director step: the chosen options only, one worked example each."""
    lang, rows = lang or plan.get("lang", "en"), []
    for s in BRIEF.get(step, ()):
        oid = ids(plan).get(s)
        o = (all_menus[s] if all_menus else menu_file(s)["options"]).get(oid) if oid else None
        if not o:
            continue
        _, ex = example_for(s, oid, lang, plan.get("seed", ""), shown, all_menus[s] if all_menus else None)
        p = {k: (v[lang] if isinstance(v, dict) and set(v) == set(LANGS) else v) for k, v in o["p"].items() if k != "own"}
        rows.append(f"- {s.upper()} = {oid}: {o['how']} Not: {o['not']}\n  numbers: {json.dumps(p, ensure_ascii=False)}\n  good: {ex['good']}\n  bad: {ex['bad']} ({ex['why']})")
    if not rows:
        return ""
    if step == "script" and own(plan):
        rows.append(own_rules(own(plan)))
        rows += whole_script(ids(plan)["structure"], lang, plan.get("seed", ""))
    return ("VARIETY PLAN OF THIS FILM (variety/plan.json; chosen so that this film is unlike the last ten). Do exactly these options; do not swap one and do not fall back on "
            "the usual way. The examples show the FORM only: never copy their story, object or words. Every quality rule stays as it is and wins over an option. "
            "The number of lines and the place of the plant come from STRUCTURE here, not from a template or an example.\n" + "\n".join(rows))


def whole_script(oid: str, lang: str, seed: int | str) -> list[str]:
    """One whole script of such a structure (sz/ours/examples/<lang>_kahani.json): a form of 30 tiny lines cannot be learnt from three of them."""
    p = OURS / "examples" / f"{lang}_kahani.json"
    if not p.exists() or oid != "desi_jugaad":
        return []
    e = random.Random(f"{seed}|{oid}").choice(json.loads(p.read_text(encoding="utf-8"))["examples"])
    s = e["script"]
    text = "\n".join(f"  {x['id']} {x['text']}" + (f"   [{s['pauses'][x['id']]} s without words before it]" if x["id"] in s["pauses"] else "") for x in s["lines"])
    return [f"- ONE WHOLE SCRIPT IN THIS FORM (learn the form; its story, place, object, people and jokes are used up):\n{text}\n"
            f"  plant {s['plant']['line']}, twist {s['twist']}, payoff {s['payoff']['line']}; sums {json.dumps(s['sums'], ensure_ascii=False)}"]


def own_rules(o: dict) -> str:
    """The numbers of a structure with its own form, in words: they replace the numbers of the 45 second film."""
    r = "{0[0]}-{0[1]}".format
    return (f"- THIS STRUCTURE HAS ITS OWN NUMBERS. They replace the word count, the line length, the pace and the 45 seconds of every other rule here: {r(o['words'])} words in all, "
            f"each line {r(o['line_words'])} words (on average {r(o['mean'])}), {r(o['spoken'])} short lines spoken by the people of the story, in “ ”, {r(o['wpm'])} words a minute with the pauses. "
            f"\"pauses\": {{\"<line id>\": seconds}} = silence BEFORE that line; {r(o['quiet'])} of them last {QUIET}-3.5 seconds, where the picture tells the story alone."
            + (' "sums": {"unit": "...", "rows": [{"what": "...", "n": 6, "each": 500, "sign": "+"}, {... "sign": "-"}], "left": <the result>} = the page with the sums; the voice says '
               'the same numbers in words. In a true story every number comes from the sources.' if o["sums"] else ""))


def note_shown(plan: dict, step: str, lang: str | None = None, path: Path | None = None) -> None:
    """These examples were shown: the next film that takes the option gets another one."""
    lang, d = lang or plan.get("lang", "en"), _file(path)
    was = d.get("shown", [])
    d["shown"] = was + [example_for(s, ids(plan)[s], lang, plan.get("seed", ""), was)[0] for s in BRIEF.get(step, ()) if ids(plan).get(s)]
    _write(d, path)


# ───────────────────────── what came out: the signature ─────────────────────────
SMALL = {"en": set("a an the in on of to at by for with from into and or but so if then than that this these those who whom whose which what when where why how is are was were be been has had have do "
                   "does did not no never only just his her its their he she it they you your my our we i as up out off over under after before until every all one".split()),
         "hi": set("का की के को से में पर ने और या तो भी ही है हैं था थी थे हो हुआ हुई गया गई गए कर करके एक यह वह ये वे इस उस इन उन जो जब तब कि क्या क्यों कैसे कौन कहाँ नहीं न मत सिर्फ़ हर "
                   "अपने अपना अपनी फिर लेकिन वाला वाली वाले तक साथ बिना".split())}
SMALL["hinglish"] = set("ka ki ke ko se mein me par pe ne aur ya toh to bhi hi hai hain tha thi the ho hua hui hue gaya gayi gaye kar karke ek yeh ye woh wo wahi yahi is us in un jo jab tab kya kyun kyon kaise kaun kahan "
                        "nahi nahin na mat sirf har apne apna apni phir lekin wala wali wale tak saath bina uska uski uske jiska jiski jiske".split())
HINGLISH = SMALL["hinglish"] - SMALL["en"] - {"me", "hi", "ho", "na", "par", "pe", "us", "mat", "tab", "ya"}      # words that no English title has
WORD = re.compile(r"[ऀ-ॿ]+|[A-Za-z]+(?:'[a-z]+)?|\d[\d,.]*")


def words(text: str) -> list[str]:
    return WORD.findall(str(text or ""))


def small(text: str) -> set[str]:
    """The small words of the text's language; Roman Hinglish (Hindi titles and descriptions) is known by its own particles."""
    return SMALL["hinglish"] if any(w.lower() in HINGLISH for w in words(text)) else SMALL["en"] | SMALL["hi"]


def skeleton(text: str) -> list[str]:
    """The form of a sentence: its small words stay, numbers become #, everything else _ ("The Baker Who Never Opened" -> the _ who never _)."""
    out, few = [], small(text)
    for w in words(text):
        lw = w.lower()
        t = "#" if w[0].isdigit() else lw if lw in few else "_"
        if t != "_" or not out or out[-1] != "_":
            out.append(t)
    return out


def _content(text: str) -> list[str]:
    few = small(text)
    return sorted({w.lower()[:6] for w in words(text) if not w[0].isdigit() and w.lower() not in few})


def _line_of(v):
    return v.get("line") if isinstance(v, dict) else v


def rhythm(lines: list[dict], n: int = 12) -> list[float]:
    """Words per line against the film's own mean, resampled to n places: the tempo a viewer hears."""
    c = [len(words(x.get("text", ""))) for x in lines]
    if not any(c):
        return []
    mean = sum(c) / len(c)
    pos = [i * (len(c) - 1) / (n - 1) for i in range(n)]
    return [round((c[int(p)] * (1 - p % 1) + c[min(len(c) - 1, int(p) + 1)] * (p % 1)) / mean, 3) for p in pos]


def beat_words(pattern: str, n: int, total: int) -> list[int]:
    """How many words each of n lines gets so that the film has this rhythm and keeps its total."""
    at = [i * (len(pattern) - 1) / max(1, n - 1) for i in range(n)]
    b = [BEAT[pattern[int(a)]] * (1 - a % 1) + BEAT[pattern[min(len(pattern) - 1, int(a) + 1)]] * (a % 1) for a in at]
    return [max(1, round(total * x / sum(b))) for x in b]


QUOTED = re.compile(r"[\"“‘][^\"“”‘’]{3,}[\"”’]")
YOU = re.compile(r"\b(?:you|your)\b|(?<![ऀ-ॿ])(?:आप|आपका|आपकी|आपके|आपको|आपने|तुम)(?![ऀ-ॿ])", re.IGNORECASE)


def signature(made: dict) -> dict:
    """What the film really is at every step, small enough for the history. Only the parts that exist."""
    out: dict = {}
    j = made.get("script") or {}
    lines = [x for x in j.get("lines") or [] if isinstance(x, dict)]
    if lines:
        text, at = " ".join(x.get("text", "") for x in lines), {x.get("id"): i for i, x in enumerate(lines)}

        def frac(v):
            return round((at[_line_of(v)] + 1) / len(lines), 3) if _line_of(v) in at else None

        sents = [s for s in re.split(r"[.!?।]+", text) if s.strip()]
        out["angle"] = {"topic": _content(text)[:80], "things": sorted({w for x in lines for s in x.get("shows") or [] for w in re.split(r"[\W_]+", str(s).lower()) if w}), "niche": j.get("niche")}
        out["hook"] = {"form": skeleton(lines[0].get("text", "")), "n": len(words(lines[0].get("text", "")))}
        out["structure"] = {"lines": len(lines), "plant": frac(j.get("plant")), "twist": frac(j.get("twist")), "payoff": frac(j.get("payoff")), "last": skeleton(lines[-1].get("text", ""))}
        out["tempo"] = {"rhythm": rhythm(lines)}
        out["voice"] = {"sentence": round(len(words(text)) / max(1, len(sents)), 2), "commas": round(text.count(",") / len(lines), 2), "spoken": len(QUOTED.findall(text)), "you": len(YOU.findall(QUOTED.sub(" ", text))),
                        "openers": [(words(x.get("text", "")) or [""])[0].lower() for x in lines]}
        plant = j.get("plant")
        out["prop"] = {"hero": plant.get("object") if isinstance(plant, dict) else None, "shows": sorted({str(s).lower() for x in lines for s in x.get("shows") or []})}
        ms = [x for x in (j.get("models") or []) if isinstance(x, dict)]
        if ms:
            out["place"] = {"kinds": sorted({str(x.get("kind", "")).lower() for x in ms}), "regions": sorted({str(x.get("region", "")).lower() for x in ms})}
        if j.get("cast"):
            out["cast"] = {"roles": sorted(str(x.get("role", x) if isinstance(x, dict) else x).lower() for x in j["cast"])}
    if made.get("title"):
        out["title"] = {"form": skeleton(made["title"]), "topic": _content(made["title"]), "n": len(made["title"])}
    if made.get("desc"):
        out["desc"] = {"order": desc_blocks(made["desc"]), "form": skeleton(re.split(r"[.!?।\n]", made["desc"].strip())[0])}
    if made.get("caption"):
        out["caption"] = {k: made["caption"].get(k) for k in SPEC["caption"]}
    if made.get("slot"):
        out["slot"] = {"ist": made["slot"]}
    mu = made.get("music") or {}
    if mu.get("track"):
        out["music"] = {"track": str(mu["track"]).lower(), "bpm": mu.get("bpm"), "tags": sorted(map(str, mu.get("tags") or []))}
    if made.get("cues"):
        out["cues"] = {"sfx": sorted({str(c.get("sfx", c.get("name", ""))).lower() for c in made["cues"]}), "n": len(made["cues"])}
    if made.get("effects"):      # for the next films' choice (pipeline/effects.py), no step of the plan
        out["effects"] = made["effects"]
    if made.get("thumb"):
        th = thumb_signature(made["thumb"])
        if th:
            out["thumb"] = th
    return out


def desc_blocks(text: str) -> list[str]:
    """The order of the description's blocks, read from its paragraphs."""
    out: list[str] = []
    for part in [p.strip() for p in re.split(r"\n+", str(text)) if p.strip()]:
        low = part.lower()
        b = ("hashtags" if re.match(r"#\w", part) else "facts" if re.search(r"https?://|\bsources?\b|\bfacts?\b|\bsrot\b", low) else "dramatised" if re.search(r"dramati[sz]ed|re-?enact|natakiya", low)
             else "channel" if re.search(r"cons\s*(?:&|and)\s*coins", low) else "names" if re.search(r"\b1[5-9]\d\d\b|\b20\d\d\b", low) else "story")
        if not out or out[-1] != b:
            out.append(b)
    return out


def thumb_signature(path: Path | str) -> dict | None:
    """A thumbnail as a 9 x 16 map of light and colour: where the weight of the picture sits."""
    from PIL import Image

    try:
        with Image.open(path) as im:
            px = im.convert("YCbCr").resize((9, 16), Image.Resampling.BOX).tobytes()
    except OSError:
        return None
    y = [v / 255 for v in px[0::3]]
    mean = sum(y) / len(y)
    sd = (sum((v - mean) ** 2 for v in y) / len(y)) ** .5 or 1
    return {"light": [round((v - mean) / sd, 2) for v in y], "cb": round(sum(px[1::3]) / len(y) / 255, 3), "cr": round(sum(px[2::3]) / len(y) / 255, 3)}


# ───────────────────────── distance ─────────────────────────
def _apart(a, b) -> float:
    return 1 - difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()


def _sets(a, b) -> float:
    a, b = set(a or []), set(b or [])
    return 1 - len(a & b) / len(a | b) if a | b else 0.0


def _num(a, b, unit) -> float | None:
    return None if a is None or b is None else min(1.0, abs(a - b) / unit)


def _mean(*v) -> float:
    v = [x for x in v if x is not None]
    return sum(v) / len(v) if v else 0.0


def step_distance(step: str, a: dict, b: dict) -> float:
    """0 = the same, 1 = nothing in common, for one step of two films."""
    if step == "angle":     # the things on screen tell a story apart better than its words: the share of the shorter list that the other film does not have
        x, y = set(a.get("things") or []), set(b.get("things") or [])
        return 1 - len(x & y) / min(len(x), len(y)) if x and y else _sets(a["topic"], b["topic"])
    if step == "hook":
        return _apart(a["form"], b["form"])
    if step == "title":
        return .7 * _apart(a["form"], b["form"]) + .3 * _sets(a["topic"], b["topic"])
    if step == "structure":     # the places only: another last line does not hide the same order of beats
        return _mean(_num(a["lines"], b["lines"], 3), _num(a["plant"], b["plant"], .2), _num(a["twist"], b["twist"], .15), _num(a["payoff"], b["payoff"], .1))
    if step == "tempo":     # do the long and the short lines come in the same places?
        return min(1.0, max(0.0, 1 - _corr(a["rhythm"], b["rhythm"])))
    if step == "voice":
        return _mean(_num(a["sentence"], b["sentence"], 6), _num(a["commas"], b["commas"], .8), _num(a["spoken"], b["spoken"], 3), _num(a["you"], b["you"], 3), _apart(a["openers"], b["openers"]))
    if step == "prop":
        return _mean(float(a["hero"] != b["hero"]), _sets(a["shows"], b["shows"]))
    if step == "place":
        return _mean(_sets(a["kinds"], b["kinds"]), _sets(a["regions"], b["regions"]))
    if step == "cast":
        return _sets(a["roles"], b["roles"])
    if step == "music":
        return 0.0 if a["track"] == b["track"] else _mean(1.0, _num(a.get("bpm"), b.get("bpm"), 40), _sets(a["tags"], b["tags"]) if a["tags"] and b["tags"] else None)
    if step == "cues":
        return _sets(a["sfx"], b["sfx"])
    if step == "desc":
        return _mean(_apart(a["order"], b["order"]), _apart(a["form"], b["form"]))
    if step == "caption":
        return sum(a.get(k) != b.get(k) for k in SPEC["caption"]) / len(SPEC["caption"])
    if step == "slot":
        return float(a["ist"] != b["ist"])
    if step == "thumb":     # 1.13 = the mean gap of two unrelated pictures with mean 0 and spread 1
        return min(1.0, sum(abs(x - y) for x, y in zip(a["light"], b["light"])) / len(a["light"]) / 1.13 + 2 * abs(a["cb"] - b["cb"]) + 2 * abs(a["cr"] - b["cr"]))
    raise KeyError(step)


def distances(a: dict, b: dict) -> dict:
    return {s: round(step_distance(s, a[s], b[s]), 3) for s in STEPS if a.get(s) and b.get(s)}


# ───────────────────────── the gates ─────────────────────────
# How far a step stays from the SAME step of each of the last ten films. sz/ours/variety/limits.json holds the measured numbers (Claude's own films against each
# other, sz/ours/tools/variety_same.py); these are the starting values for a step it does not name. slot has no gate: a video never waits for its hour.
APART = {"angle": .60, "hook": .30, "structure": .10, "tempo": .25, "voice": .10, "prop": .45, "place": .20, "cast": .20, "music": .10, "cues": .35, "title": .30, "desc": .15, "caption": .15, "thumb": .20}
STRICTER = 1.25      # free work keeps this much further apart
TEXT = ("hook", "voice", "title", "desc")          # words: compared with the last ten films of the same language
PLANNED = ("structure", "tempo", "caption")        # the option IS the result: when the plan brings one back after its rest, the film is not stopped for it


def limits(lang: str = "en") -> dict:
    """{step: how far apart}; "apart_hi" holds the steps where Hindi has its own number."""
    p = MENUS / "limits.json"
    d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    return {**APART, **d.get("apart", {}), **d.get(f"apart_{lang}", {})}


def novelty(plan: dict | None, made: dict | None, last: list[dict] | None = None, work: str = "free", only: tuple | None = None) -> dict:
    """Is this film new at every step? The plan's options and what came out against the last ten films -> {ok, fixes, nearest, compared}.
    only: the menu steps to look at (the ones the director's step just made). lines.json "twin_of": the same story in the other language: that film is left out."""
    script = (made or {}).get("script") or {}
    lang = (plan or {}).get("lang") or script.get("lang") or "en"
    films = [f for f in (history() if last is None else last) if f.get("slug") != script.get("twin_of")]
    last, own = films[-WINDOW:], [f for f in films if f.get("lang", lang) == lang][-WINDOW:]
    fixes, nearest, most, got = [], {}, MAX_SHARED.get(work, 4), ids(plan)
    if plan is None and work == "free":
        fixes.append({"kind": "variety:no-plan", "what": "free-model work has no variety plan", "where": "variety/plan.json",
                      "fix": "make the plan first (python -m pipeline.variety plan <episode>) and write the step from it"})
    for f in last:
        same = shared(plan or {}, f.get("plan") or {})
        if len(same) > most:
            fixes.append({"kind": "variety:repeat", "what": f"the plan takes {len(same)} of the same options as {f['slug']} ({', '.join(same)}), at most {most}",
                          "where": "variety/plan.json", "fix": "plan again (python -m pipeline.variety plan <episode> --again)"})
    sig, lim = signature(made or {}), limits(lang)
    for s in STEPS if only is None else only:
        if s not in sig or s not in lim:
            continue
        need = min(.95, lim[s] * (STRICTER if work == "free" else 1))
        near = sorted((step_distance(s, sig[s], f["sig"][s]), f["slug"]) for f in (own if s in TEXT else last)
                      if (f.get("sig") or {}).get(s) and not (s in PLANNED and got.get(s) and got[s] == ids(f.get("plan")).get(s)))
        if near:
            nearest[s] = {"film": near[0][1], "apart": round(near[0][0], 3), "needs": round(need, 3)}
            if near[0][0] < need:
                fixes.append({"kind": f"variety:same-{s}", "what": f"the {s} is too close to {near[0][1]}: {near[0][0]:.2f} apart, needs {need:.2f}", "where": s,
                              "fix": f"make the {s} again from its option in the variety plan; change its form, not only its words; every quality rule stays"})
    return {"ok": not fixes, "fixes": fixes, "nearest": nearest, "compared": len(last)}


def _corr(a: list[float], b: list[float]) -> float:
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    da, db = [x - ma for x in a], [x - mb for x in b]
    den = (sum(x * x for x in da) * sum(x * x for x in db)) ** .5
    return sum(x * y for x, y in zip(da, db)) / den if den else 0.0


BEAT = {"S": .65, "M": 1.0, "L": 1.35}      # a short, middle and long line against the film's own mean
FOLLOWS = .35                               # the least correlation of the lines with the tempo pattern


def beat_match(plan: dict | None, lines: list[dict]) -> str:
    """The measured tempo in one sentence for the script judge; empty without a tempo option or when the lines miss it (off_plan names that)."""
    pat = (((plan or {}).get("tempo") or {}).get("p") or {}).get("pattern")
    n = [len(words(x.get("text", ""))) for x in lines]
    if not pat or not any(n):
        return ""
    r = _corr(rhythm(lines), [BEAT[c] for c in pat])
    return (f"Measured by code: words per line {', '.join(map(str, n))}; match with the pattern {pat} spread over {len(n)} lines {r:.2f} (needs {FOLLOWS}). "
            "Do not count words again; answer whether the change of gear is heard.") if r >= FOLLOWS else ""


def off_plan(plan: dict | None, made: dict | None) -> list[dict]:
    """Did the maker do what the plan says? Only what code can count; whether it is GOOD stays with the judge."""
    out: list[dict] = []
    if not plan:
        return out
    made, got = made or {}, ids(plan)
    p = {s: plan[s].get("p", {}) for s in STEPS if isinstance(plan.get(s), dict)}

    def add(step, what, fix):
        out.append({"kind": f"variety:off-plan-{step}", "what": what, "where": step, "fix": fix})

    j = made.get("script") or {}
    lines = [x for x in j.get("lines") or [] if isinstance(x, dict)]
    at = {x.get("id"): i + 1 for i, x in enumerate(lines)}
    if lines and p.get("structure"):
        s, (lo, hi) = p["structure"], p["structure"]["lines"]
        if not lo <= len(lines) <= hi:
            add("structure", f"{len(lines)} lines, the {got['structure']} structure has {lo}-{hi}", f"write {lo}-{hi} lines, beat by beat as the option lists them")
        k = at.get(_line_of(j.get("plant")))
        if not k or not s["plant"][0] <= k <= s["plant"][1]:
            add("structure", f"the plant is in line {k}, this structure plants in {s['plant'][0]}-{s['plant'][1]}", "move the planted object into that line")
        k, slack = at.get(_line_of(j.get("twist"))), .5 / len(lines)
        if not k or not s["twist"][0] - slack <= k / len(lines) <= s["twist"][1] + slack:
            add("structure", f"the twist is at {k / len(lines):.0%} of the lines" if k else "no twist line", f"put it at {s['twist'][0]:.0%}-{s['twist'][1]:.0%}")
    if lines and own(plan):
        out += off_own(own(plan), j, lines)
    if lines and p.get("hook"):
        n, (lo, hi) = len(words(lines[0].get("text", ""))), p["hook"]["words"]
        if not lo <= n <= hi:
            add("hook", f"the hook has {n} words, this hook {lo}-{hi}", "write the first line again in the form of the option")
    if any(words(x.get("text", "")) for x in lines) and p.get("tempo"):
        r = _corr(rhythm(lines), [BEAT[c] for c in p["tempo"]["pattern"]])
        if r < FOLLOWS:
            add("tempo", f"the lines do not follow the rhythm {p['tempo']['pattern']} (match {r:.2f}, needs {FOLLOWS})", "change how many words the lines have, the word total stays. Now -> wanted: " + ", ".join(
                f"{x.get('id')} {len(words(x.get('text', '')))} -> {k}" for x, k in zip(lines, beat_words(p["tempo"]["pattern"], len(lines), sum(len(words(x.get("text", ""))) for x in lines)), strict=True)))
    if lines and p.get("voice"):
        v = signature({"script": j})["voice"]
        for key, name in (("spoken", "spoken lines in quotes"), ("you", "words that speak to the viewer")):
            lo, hi = p["voice"][key]
            if not lo <= v[key] <= hi:
                add("voice", f"{v[key]} {name}, this voice has {lo}-{hi}", f"{lo}-{hi} {name}")
    if made.get("title") and p.get("title"):
        n, (lo, hi) = len(made["title"]), p["title"]["chars"]
        if not lo <= n <= hi:
            add("title", f"the title has {n} characters, this form {lo}-{hi}", "write the title again in the form of the option")
    if made.get("desc") and p.get("desc"):
        have = desc_blocks(made["desc"])
        if [b for b in p["desc"]["order"] if b in have] != have:
            add("desc", f"the blocks come as {', '.join(have)}, the option orders {', '.join(p['desc']['order'])}", "put the blocks in the option's order, each once")
        missing = [b for b in ("story", "facts", "hashtags") if b not in have]
        if missing:
            add("desc", f"no {', '.join(missing)} block", "a description always has the story, the facts with their sources and the hashtags")
    if made.get("caption") and p.get("caption"):
        diff = [k for k in SPEC["caption"] if made["caption"].get(k) != p["caption"][k]]
        if diff:
            add("caption", f"the caption style differs from the plan in {', '.join(diff)}", "draw the captions with the plan's own numbers")
    if made.get("slot") and made["slot"] not in SLOTS:      # the plan's time is a wish: a video never waits for it
        add("slot", f"{made['slot']} is no upload time", f"one of {', '.join(SLOTS)}")
    if made.get("cues") and made.get("dur") and p.get("cues"):
        rate, lo = len(made["cues"]) / made["dur"], p["cues"]["density"][0]
        if rate < lo:
            add("cues", f"{rate:.2f} cues a second, this cue plan needs {lo}", "a sound on every visible event")
    return out


SHAPE = ("structure", "hook", "tempo", "voice", "title", "caption")


def advice(f: dict) -> bool:
    """The form a film took against the form its plan proposed (how many lines, where the twist stands, the rhythm, how long the title is) is advice and never stops a film
    (owner, 26 December 2026: "no compulsory everything ... there should be creativity"). A sum that does not add up, missing facts or no such upload time are faults."""
    return f.get("where") in SHAPE and not str(f.get("what", "")).startswith("the sums:")


def off_own(o: dict, j: dict, lines: list[dict]) -> list[dict]:
    """A structure with its own form: its numbers, counted on the script."""
    out: list[dict] = []

    def add(what, fix):
        out.append({"kind": "variety:off-plan-structure", "what": what, "where": "structure", "fix": fix})

    n = [len(words(x.get("text", ""))) for x in lines]
    (lo, hi), mean, total = o["line_words"], sum(n) / len(n), sum(n)
    wrong = [f"{x.get('id')} ({k})" for x, k in zip(lines, n) if not lo <= k <= hi]
    if wrong:
        add(f"lines with too many or too few words: {', '.join(wrong[:8])}", f"{lo}-{hi} words a line: one act, then a new line")
    if not o["mean"][0] <= mean <= o["mean"][1]:
        add(f"{mean:.1f} words a line on average", f"{o['mean'][0]}-{o['mean'][1]} on average")
    if not o["words"][0] <= total <= o["words"][1]:
        add(f"{total} words in all", f"{o['words'][0]}-{o['words'][1]} words")
    said = signature({"script": j})["voice"]["spoken"]
    if not o["spoken"][0] <= said <= o["spoken"][1]:
        add(f"{said} spoken lines", f"{o['spoken'][0]}-{o['spoken'][1]} short lines that people in the story say, in “ ”")
    known = {x.get("id") for x in lines}
    still = [k for k, v in (j.get("pauses") or {}).items() if k in known and isinstance(v, (int, float)) and QUIET <= v <= 3.5]
    if not o["quiet"][0] <= len(still) <= o["quiet"][1]:
        add(f"{len(still)} moments without words", f"{o['quiet'][0]}-{o['quiet'][1]} pauses of {QUIET}-3.5 s in \"pauses\", each before the line that follows a picture")
    if _line_of(j.get("payoff")) != lines[-1].get("id"):
        add("the payoff is not the last line", "the last line is the joke with the planted object; nothing comes after it")
    if o["sums"]:
        why = sums_wrong(j.get("sums"))
        if why:
            add(f"the sums: {why}", "put the page into \"sums\" (rows with n, each and sign, and left) and make it add up")
    return out


def sums_wrong(s) -> str:
    """'' = the page adds up."""
    try:
        rows = [(float(r["n"]) * float(r["each"]), r["sign"]) for r in s["rows"]]
        left = float(s["left"])
    except (TypeError, KeyError, ValueError):
        return "no page, or a row without n, each and sign"
    if {x for _, x in rows} != {"+", "-"}:
        return "the page needs what comes in and what goes out"
    got = sum(v if x == "+" else -v for v, x in rows)
    return "" if abs(got - left) < 1e-6 else f"the rows give {got:g}, the page says {left:g}"


# ───────────────────────── an episode ─────────────────────────
def _json(p: Path):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def load_plan(ep: Path) -> dict | None:
    return _json(Path(ep) / "variety" / "plan.json")


def made_of(ep: Path) -> dict:
    """What the episode holds now, from its own files (a part that does not exist yet is left out)."""
    ep = Path(ep)
    out: dict = {"script": _json(ep / "lines.json")}
    up = (ep / "UPLOAD.md").read_text(encoding="utf-8") if (ep / "UPLOAD.md").exists() else ""

    def section(head):
        m = re.search(rf"^## {head}[^\n]*\n(.*?)(?=^## |\Z)", up, re.MULTILINE | re.DOTALL)
        return m.group(1).strip() if m else ""

    out["title"], out["desc"] = section("Title").split("\n")[0].strip(), section("Description")
    ev = _json(ep / "audio" / "events.json") or _json(ep / "events.json")
    out["cues"] = ev.get("events") if isinstance(ev, dict) else ev
    out["music"], out["caption"] = _json(ep / "audio" / "music_plan.json"), _json(ep / "variety" / "caption.json")
    out["thumb"] = next((str(p) for p in (ep / "out" / "thumb.png", ep / "out" / "thumb.jpg") if p.exists()), None)
    from pipeline import effects

    out["effects"] = effects.used(ep)
    tl = _json(ep / "timeline.json") or {}
    if tl.get("words"):
        out["dur"] = tl["words"][-1]["t1"]
    return {k: v for k, v in out.items() if v}


def plan_episode(ep: Path, lang: str | None = None, work: str = "free", story: dict | None = None, choose=None, again: bool = False, structure: str | None = None) -> dict:
    """The PLAN step: writes <episode>/variety/plan.json (the seed is the episode's name, so a second run gives the same plan). It comes BEFORE the
    script: story = {"niche", "mood", "topic"} of the idea; with a script on disk that one is read. again: the gate said too close. structure: the story shape is
    given (Claude or the owner wants this one), everything else is chosen around it."""
    ep, old = Path(ep), load_plan(ep)
    j = story or _json(ep / "lines.json") or {}
    tried = [*old.get("tried", []), ids(old)] if again and old else []
    last = [f for f in history() if f.get("slug") != ep.name]
    m = menus()
    if structure:
        m["structure"] = {structure: m["structure"][structure]}
    plan = plan_film(j, ep.name, lang or str(j.get("lang", "en")), last, work, choose, m, tried=tried[-3:])
    if tried:
        plan["tried"] = tried
    (ep / "variety").mkdir(parents=True, exist_ok=True)
    (ep / "variety" / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    return plan


GATES = {"script": ("angle", "hook", "structure", "tempo", "voice", "prop", "place", "cast"), "mid": ("caption",), "final": ("music", "cues", "title", "thumb", "desc", "slot")}


def evidence(ep: Path, step: str, work: str | None) -> dict | None:
    """The director's row for one step: the menu steps that this director step made. Claude's work without a plan is judged as before (None)."""
    plan, only = load_plan(ep), GATES.get(step)
    if only is None or (plan is None and work != "free"):
        return None
    made = made_of(ep)
    out = novelty(plan, made, [f for f in history() if f.get("slug") != Path(ep).name], work or "claude", only)
    off = [f for f in off_plan(plan, made) if f["where"] in only]
    out["fixes"] += [f for f in off if not advice(f)]
    out["advice"] = [f for f in off if advice(f)]
    out["ok"] = not out["fixes"]
    return out


def main(argv: list[str] | None = None) -> int:
    import argparse

    ap = argparse.ArgumentParser(description="Choose, remember and compare every step of a Segment Zero film beyond its look.")
    ap.add_argument("cmd", choices=("check", "plan", "gate"))
    ap.add_argument("what", nargs="*", help="check: menu steps (none = all); plan and gate: the episode's folder")
    ap.add_argument("--lang", choices=LANGS)
    ap.add_argument("--work", default="free", choices=("claude", "free"))
    ap.add_argument("--again", action="store_true", help="the last plan was too close to another film: plan another one")
    ap.add_argument("--structure", help="this story shape (an id of structure.json), the rest is chosen around it")
    a = ap.parse_args(argv)
    if a.cmd == "check":
        bad = 0
        for s in a.what or STEPS:
            try:
                probs = menu_problems(s, menu_file(s)["options"])
            except (OSError, ValueError, KeyError) as e:
                probs = [f"cannot read it: {e!r}"]
            bad += len(probs)
            print(f"{s}: {'ok' if not probs else f'{len(probs)} problems'}", *probs[:40], sep="\n  ")
        return int(bool(bad))
    if not a.what:
        ap.error("name the episode's folder")
    ep = Path(a.what[0])
    if a.cmd == "plan":
        print("\n".join(f"{s}: {o}" for s, o in ids(plan_episode(ep, a.lang, a.work, again=a.again, structure=a.structure)).items()))
        return 0
    made, plan = made_of(ep), load_plan(ep)
    res = novelty(plan, made, [f for f in history() if f.get("slug") != ep.name], a.work)
    res["fixes"] += off_plan(plan, made)
    res["ok"] = not res["fixes"]
    print(json.dumps(res, ensure_ascii=False, indent=1))
    return int(not res["ok"])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
