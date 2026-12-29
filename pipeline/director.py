"""ORG director/judge (1f): Claude directs and judges every SZ step of a video; a stricter free-model judge takes
over when Claude cannot answer.

Steps (owner 13 Dec; none is ever skipped, one-offs included): script -> look -> rough -> mid -> final, each mapped to the
stages of sz/ours/tools/sz_rules.py (STEPS). At every step:
  1. DIRECT: step_brief() gives the maker the step's rules (brains/<who> SZ packets, RULES_PACKET, MISTAKES.md, the models);
  2. MACHINE: sz_gate.run() runs every machine rule of the step's stages (stagecheck with the hand rules, framecheck, lookcheck
     ...); the model check (the library sz/ours/models/INDEX.json: kind, power, era, region against the script, exact
     type only: a near match is a miss) comes with it. Numbers first:
     a failing machine row is a named fix, and no model is asked about a film whose machine rows fail;
  3. JUDGE: Claude answers the step's questions on the stills and on every grip crop (the sz_rules checker packet;
     `python -m pipeline.director packet <packet.json>` is the SZ_CHECKER_CMD); when Claude cannot answer, the free judge
     does, stricter: closed yes/no questions, any "unsure" or missing answer = reject (doubt = reject);
  4. VERDICT: pass / fix (named fixes) / reject, written to qc/<slug>/director_<step>.json for the current film; at most
     MAX_ROUNDS fix rounds, then reject. may_post() is true only after a passed final for the current film with every
     earlier step passed or read: a failed final never posts.

One rough, one mid, one final (owner, 26 Dec; sz/ours/tools/one_draw.py): a judge reads each of them ONCE and names every fault in one go. Rounds are for what draws no film
(the script, the look frame, the machine rules). What the rough showed is repaired in the mid, what the mid showed in the final, seen on stills of its moment (repairs()) and asked
again by name; a fault of the final costs only its own seconds (chunk_keep.py). A film with a named fault that nobody has called gone never posts.

Hands (owner): every hand that holds or touches something rests ON it: no clipping into it, no gap, a real grip, no jumps.
The machine rules measure it (stagecheck hand-in-prop, hand-gap, grip-place, hand-jump, hidden-hand; round props on their
mesh); each judge answers every grip crop with one closed word (ok, inside, gap, odd, jump) and code turns every non-ok
into a blocking fix. Any other finding is the judge's own call (owner, 16 Dec): "blocking" fails, "note" does not, whatever words it uses.

Who did the work (owner 14 Dec: free models are less capable, so their work gets stricter rules, whoever judges it): every step
records its worker ("claude" or "free", the side that wrote it, carried through a backup swap). Free work gets the FREE rule set: the
tighter machine limits first (stagecheck --strict hand limits through SZ_WORK=free, REJECT_AT 12, the script must follow a worked example of
its niche), the strict yes/no questions on top of the judge's own, doubt = reject (a hand nobody vouched for, an unsure answer), and more
fix rounds (MAX_ROUNDS_FREE). Claude's work keeps the Claude rule set unchanged. A step whose earlier steps were free work stays free.

Blind judge (1f3): judge(blind=True) shows no machine verdict or fixes, no episode name and no MISTAKES "where:" text, so a live check can
compare an independent verdict with the informed one (sz/ours/tests/live_golden.py --blind); the two never share a stable() store.

Stable verdicts: the machine part is deterministic (fixes sorted); the same input judged again under the same rule (JUDGE_RULE) keeps the
stricter verdict and the union of the fixes.

The deterministic core (machine_verdict, model_check, combine) needs no model, so the golden tests run offline.
Reel frames are for measuring only (rule 11): a judge sees the episode's own stills and the pack's look_pack, never a reel.
"""

from __future__ import annotations

import base64
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

from pipeline import effects, intended, judge_rules, story_craft

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sz" / "ours" / "tools"))
import one_draw  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / ".claude" / "skills" / "animated-shorts-kit"
BRAINS = KIT / "brains"
OURS = ROOT / "sz" / "ours"
MODELS = OURS / "models"                  # the model library: INDEX.json (exact type tags), MODELS.md (build method), proof/, glb/
INDEX = MODELS / "INDEX.json"
MISS_LOG = ROOT / "data" / "model_misses.jsonl"   # needs the library could not match (the CLI's default; tests pass their own path)
MISTAKES = OURS / "MISTAKES.md"
PACK_VISUAL = ROOT / "sz" / "pack" / "plugin" / "skills" / "org-visual"
CHECKLIST = PACK_VISUAL / "references" / "notes-checklist.md"
LOOK_PACK = PACK_VISUAL / "look_pack"

STEPS = {  # SZ step -> sz_rules stages it covers, in the pack's order
    "script": ("story", "voice"),
    "look": ("look",),
    "rough": ("animatic",),
    "mid": ("hook",),
    "final": ("sound", "final", "publish"),
}
ORDER = tuple(STEPS)
DRAWN = ("rough", "mid", "final")         # drawn once, read once
CHECKER_STAGE = {"rough": "animatic", "mid": "hook", "final": "final"}   # steps whose judge answers the sz_rules checker packet
PICTURE_STEPS = ("look", "rough", "mid", "final", "model")   # judged on images: a judge must prove it saw them (the sight check); "model" = a library model's pass
VERDICTS = ("pass", "fix", "reject")
MAX_ROUNDS = 3
MAX_ROUNDS_FREE = 5                      # free-model work: more fix rounds (owner 14 Dec), each judged by the stricter rules
REJECT_AT = {"claude": 30, "free": 12}   # more named problems than this in one step = make the step again, not repair it
WORKERS = ("claude", "free")
# the free brains' ready script templates (brains/free-en|hi sz_templates): the niches and where each plants its object
TEMPLATE_PLANT = {"heist": ("l4", "l5"), "scam": ("l4",), "loophole": ("l4",), "business": ("l4",), "invention": ("l4",), "trick": ("l4",)}
TEMPLATE_LINES = 12
TEMPLATE_WORDS = {"en": (172, 188), "hi": (120, 139)}
YEAR_SLACK = 0                          # exact type (owner 13 Dec): the story year lies inside the model's era, no slack
NEED_TAGS = ("kind", "power", "year", "region")   # what every lines.json "models" need states (power may be written traction)
# (at the script step a missing model goes back to the writer first: another true picture may tell the same; after the rounds it is a reject like every open fix)
MODEL_REJECT = ("model:mismatch", "model:era", "model:missing", "model:no-facts")   # a wrong or missing model: the director rejects the step
JUDGE_TIMEOUT = 1800                    # seconds for one Claude judge call (images read one by one)
JUDGE_BRIEF_CAP = 24000                 # characters of fixed brief per judge call (free models' context; the evidence comes on top)
YEAR = re.compile(r"(?<![\d$\u20b9x\u00d7])(?<!x )(1[5-9]\d\d|20[0-4]\d)\b(?:(?<=\b[Ii]n \d{4})|(?<=\b[Ss]ince \d{4})|(?!\s*(?:x\b|\u00d7|px\b|%|\u0930\u0941\u092a|rupees|dollars|pounds|euros|people|men\b|women|workers|soldiers|miles|metres|meters|feet|kilos|tons|litres|days|hours)))")      # 1500 rupees, 1080 x 1920: no year

PACKET = re.compile(r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", re.DOTALL)


def findings_log() -> Path:
    """Runtime findings of kinds MISTAKES.md does not list yet (bot state; curated into MISTAKES.md). SZ_FINDINGS_LOG moves it (tests)."""
    return Path(os.environ.get("SZ_FINDINGS_LOG") or ROOT / "data" / "sz_findings.jsonl")


# ───────────────────────── text the director and the judges read ─────────────────────────
def packets(who: str) -> dict:
    """The <!-- packet:x --> blocks of brains/<who>/SKILL.md (who: claude-en, claude-hi, free-en, free-hi, director)."""
    return dict(PACKET.findall((BRAINS / who / "SKILL.md").read_text(encoding="utf-8")))


def brain_of(lang: str, claude: bool) -> str:
    return f"{'claude' if claude else 'free'}-{'hi' if lang == 'hi' else 'en'}"


def mistakes_packet() -> str:
    """MISTAKES.md (curated, one line per kind) + findings of new kinds logged by earlier runs. Read at the start of every video."""
    text = MISTAKES.read_text(encoding="utf-8")
    new = []
    if findings_log().exists():
        for line in findings_log().read_text(encoding="utf-8").splitlines():
            try:
                j = json.loads(line)
            except ValueError:
                continue
            if str(j.get("kind", "")).startswith("judge"):   # a judge's free text stays in the log for curation, out of the next briefs:
                continue                                    # fed back, it changed the next judge's prompt on the same film
            new.append(f"- NEW {j.get('kind')} | what: {str(j.get('what', ''))[:160]} | where: {j.get('episode')} {j.get('step')} | fix: {str(j.get('fix', ''))[:120]}")
    return text + ("\n\n## New kinds from earlier runs (not curated yet)\n" + "\n".join(new[-30:]) if new else "")


def known_kinds() -> set[str]:
    """The kind keys MISTAKES.md lists (`kind:` field)."""
    return {k.strip() for ks in re.findall(r"\| kind: ([^|]+?) \|", MISTAKES.read_text(encoding="utf-8")) for k in ks.split(", ")}   # a line may name the judge's and the machine's kind


def library_packet(lang: str = "en") -> str:
    """The big models that exist, for the writer of a story: a "models" row passes only with the library's own words (until 26 December 2026 the writer never saw them, so no film of the
    automatic maker could pass its script). Short, because a free model's brief has a cap: places, vehicles and machines of this language's stories; parts and small props are no models."""
    rows: dict[tuple, list[str]] = {}
    many = Counter(e["id"].split("_")[0] for e in library())      # a place brings its things with it (workshop_chisel, cabin_bowl: over ten of one name): the place is the model, not each spoon
    for e in library():
        i, f = e["id"], facts().get(e["id"])
        size = e.get("target_m") or e.get("size_m") or []
        if not f or "_" in i and (i.split("_")[0] in ("grocery", "ward") or many[i.split("_")[0]] > 10 and not e.get("target_m")) or size and max(size) < .7 or (str(f.get("region")) == "India") != (lang == "hi") and str(f.get("region")) != "any":
            continue
        rows.setdefault((str(f.get("kind")), str(_power(f)), "-".join(map(str, f.get("era") or ["any"])), str(f.get("region"))), []).append(i)
    text = "\n".join(f"{k}|{p}|{e}|{r}|{', '.join(v[:3])}" for (k, p, e, r), v in sorted(rows.items()))
    return ("MODELS THAT EXIST (kind|traction|years|region|module): use them where that is as true. A \"models\" row takes kind, traction, region word for word, ONE year as a number, the name as "
            "\"module\". No people, props, ground, track in \"models\". Not here: \"module\": \"build\", the film waits.\n" + text)


def step_brief(step: str, lang: str = "en", claude: bool = True, needs: list | None = None, seed: str | None = None, niche: str | None = None, plan: dict | None = None,
               variety_plan: dict | None = None, sound: str | None = None) -> str:
    """DIRECT: what the maker reads before it makes this step: the brain's SZ packets for the step, the rules packet, the
    mistakes log and the models the script needs. Free script work also gets ONE worked example, another one each time (1f4: one fixed
    example made every free script and film alike; seed = the video, niche = its niche); plan = the film's LOOK PLAN (look.plan_episode),
    sound = its SOUND PLAN in words (sz_sound.brief)."""
    if step not in STEPS:
        raise ValueError(f"unknown step {step}")
    p = packets(brain_of(lang, claude))
    from pipeline import variety

    free_script = step == "script" and not claude and not variety.own(variety_plan)      # a structure with its own form brings its own whole script, no 12-line template
    keys = ["sz_steps", "sz_script" if step == "script" else "sz_film"] + (["sz_templates"] if free_script else []) + (["sz_sound"] if step in ("rough", "mid", "final") else [])
    parts = [p[k].strip() for k in keys if k in p]
    from pipeline import look, sz_gate  # the rules packet lives with the gate

    if free_script:
        parts.insert(2, look.example_text(look.example_for(lang, seed or "", niche)))
    if plan and step != "script":
        parts.append(look.brief(plan))
    if variety_plan:   # 1f5: the chosen options of this step, one worked example each
        parts.append(variety.brief(variety_plan, step, lang))

    if step == "script":
        parts.append(library_packet(lang))
    if step in ("look", "rough"):   # the steps in which models are built: the owner's keyword menu, for Claude and the free models
        from pipeline import model_keywords

        parts.append(model_keywords.maker_packet())
    if sound and step != "script":
        parts.append(sound)
    parts.append(sz_gate.rules_packet(lang))
    known = mistakes_packet()
    if step == "script":      # the picture's look, the mix and the upload are not the writer's: the library's list needs that room in a free model's brief
        known = re.sub(r"(?ms)^## (?:Look|Sound, final, publish) \(.*?(?=^## |\Z)", "", known).rstrip()
    parts.append("MISTAKES ALREADY MADE (read first, never repeat):\n" + known)
    if needs:
        parts.append("MODELS THE SCRIPT NEEDS (type, traction, era, region; the picture must match):\n" + json.dumps(needs, ensure_ascii=False, indent=1))
    return "\n\n".join(x for x in parts if x)


def first(work: str) -> str:
    """Who does this work first: config `director.<work>` (judge or maker) = claude or free; the other side backs it up
    (owner rule 14 Dec: backups cross both ways)."""
    from pipeline.common import load_config

    who = str((load_config().get("director") or {}).get(work, "claude")).lower()
    return "free" if who == "free" else "claude"


def _claude_only(prompt: str) -> str:
    """Claude with no hidden hand-over: write_step hands over itself, so the free side gets its own brain's brief."""
    from pipeline import brain

    if brain.USED.get("limit"):
        raise RuntimeError(f"Claude usage limit this run: {brain.USED['limit']}")
    out = brain._call_claude(prompt, "WebSearch,WebFetch", 20, None, None, JUDGE_TIMEOUT, None, None)
    brain.USED["claude"] += 1
    return out


def _free_only(prompt: str) -> str:
    """The free models with no hidden hand-over (write_step hands over itself); the run's one free budget (brain._FREE)."""
    from pipeline import brain, freellm
    from pipeline.common import load_config

    cfg = load_config()
    if not freellm.configured(cfg):
        raise RuntimeError("FreeLLMAPI is not configured")
    if brain._FREE["budget"] is None:
        brain._FREE["budget"] = freellm.Budget(cfg)
    out = freellm.chat(cfg, [{"role": "user", "content": prompt}], brain._FREE["budget"])
    brain.USED["free"] += 1
    return out


def write_step(step: str, task: str, lang: str = "en", primary: str | None = None, claude=_claude_only, free=_free_only, needs: list | None = None,
               niche: str | None = None, plan: dict | None = None, variety_plan: dict | None = None) -> tuple[str, str]:
    """MAKE a step's text (the script, design.md, the fix notes) with crossed backups: the first side writes with its own brain's
    brief (claude-en/hi or free-en/hi, step_brief); when it cannot answer, the other side writes it with ITS brain's brief (the
    free brief is the stricter one, with worked examples and ready scripts). -> (text, "claude" | "free"); raises when both fail."""
    primary = primary or first("maker")
    errors = []
    for who in (primary, "free" if primary == "claude" else "claude"):
        call = claude if who == "claude" else free
        if call is None:
            continue
        try:
            out = call(step_brief(step, lang, who == "claude", needs, seed=task, niche=niche, plan=plan, variety_plan=variety_plan) + "\n\nTASK:\n" + task)
        except Exception as e:  # noqa: BLE001 - any failure hands over to the other side
            errors.append(f"{who}: {str(e)[:200]}")
            continue
        if out and str(out).strip():
            from pipeline import variety

            if step == "script" and who == "free" and not variety.own(variety_plan):   # this example was shown: the next script gets another one
                from pipeline import look

                look.note_example(lang, look.example_for(lang, task, niche))
            if variety_plan and who == "free":
                variety.note_shown(variety_plan, step, lang)
            return out, who
        errors.append(f"{who}: empty answer")
    raise RuntimeError("no writer answered: " + " | ".join(errors))


# ───────────────────────── model facts: does each model match the story? ─────────────────────────
def library() -> list[dict]:
    """The model library's entries (sz/ours/models/INDEX.json): id, module, tags {kind, power, era, region, scale}, type, size, poly,
    grips, source + licence, proof, glb."""
    return json.loads(INDEX.read_text(encoding="utf-8"))["entries"]


def facts() -> dict:
    """The library as the model check's table: id -> {what, kind, power (alias traction), era, region, scale, type, copy_for}.
    A model built by MODELS.md (its proof under sz/ours/models/proof/) is in the table only once it is saved (its GLB on disk: model_lib.py save
    refuses without the director's pass): an unfinished build is never a hit, and a film that uses it is rejected (model:no-facts)."""
    out = {}
    for e in library():
        if str(e.get("proof", "")).startswith("sz/ours/models/proof/") and not (e.get("glb") and (ROOT / str(e["glb"])).is_file()):
            continue
        t = e.get("tags") or {}
        out[e["id"]] = {"what": e.get("what", ""), **t, "traction": t.get("power"), "type": e.get("type"), "copy_for": e.get("copy_for") or e.get("module")}
    return out


def _power(d: dict):
    return d.get("power", d.get("traction"))


def need_gaps(need: dict) -> list[str]:
    """The tags a need must state for an exact match (kind, power or traction, year, region): the ones it leaves out."""
    out = [f"states no {k}" for k in NEED_TAGS if (_power(need) if k == "power" else need.get(k)) in (None, "")]
    if (y := need.get("year")) not in (None, "") and not re.fullmatch(r"-?\d+", str(y).strip()):      # "before 2017 (the sources give no year)" stopped the whole film
        out.append(f"year is no single number ({str(y)[:60]}): one year in digits, the likeliest one")
    return out


def tag_diffs(need: dict, have: dict) -> list[str]:
    """Exact type (owner 13 Dec): kind, power and region equal, the story year inside the era (YEAR_SLACK 0), and a type or scale the
    need states equal too. A tag the entry does not state is a miss; region "any" matches only a need whose region is "any". [] = exact."""
    bad = []
    for key in ("kind", "power", "region"):
        a, b = (_power(need), _power(have)) if key == "power" else (need.get(key), have.get(key))
        word = "traction" if key == "power" and "power" not in need else key   # the need's own word for it
        if a in (None, ""):
            continue   # need_gaps reports it
        if b in (None, ""):
            bad.append(f"no {word} tag (needs {a})")
        elif str(a).strip().lower() != str(b).strip().lower():
            bad.append(f"{word} {b} (needs {a})")
    year, era = need.get("year"), have.get("era")
    if year not in (None, ""):
        if not era:
            bad.append(f"no era tag (needs {year})")
        elif not re.fullmatch(r"-?\d+", str(year).strip()):
            bad.append(f"era {era[0]}-{era[1]} (needs a year in digits, not {str(year)[:60]})")
        elif not (era[0] - YEAR_SLACK <= int(year) <= era[1] + YEAR_SLACK):
            bad.append(f"era {era[0]}-{era[1]} (needs {year})")
    if need.get("type") not in (None, "") and str(need["type"]).strip().lower() != str(have.get("type") or "").strip().lower():
        bad.append(f"type {have.get('type')} (needs {need['type']})")
    if need.get("scale") not in (None, "") and abs(float(need["scale"]) - float(have.get("scale") or 0)) > 1e-6:
        bad.append(f"scale {have.get('scale')} (needs {need['scale']})")
    return bad


def match(need: dict, table: dict | None = None, log: Path | str | None = None) -> dict:
    """The library matcher: {"hit": id or None, "hits": [...]} on an exact tag match only (tag_diffs empty); a near match is a miss.
    A miss names the build (sz/ours/models/MODELS.md) and the closest entry as the module to COPY FROM (rule 18), never as the model,
    and appends the need to `log` (JSONL) when one is given."""
    table = facts() if table is None else table
    gaps = need_gaps(need)
    hits = [] if gaps else sorted(i for i, f in table.items() if not tag_diffs(need, f))
    res = {"need": need, "hit": hits[0] if hits else None, "hits": hits}
    if gaps:
        res["why"] = gaps
    if not hits:
        near = min(table, key=lambda i: (len(tag_diffs(need, table[i])) + (0 if table[i].get("kind") == need.get("kind") else 9), i)) if table else None
        res["build"] = {"method": "sz/ours/models/MODELS.md", "copy_from": table[near].get("copy_for") if near else None,
                        "closest": near, "differs": tag_diffs(need, table[near]) if near else []}
        if log:
            Path(log).parent.mkdir(parents=True, exist_ok=True)
            with Path(log).open("a", encoding="utf-8") as fh:
                fh.write(json.dumps({"need": need, "why": gaps or res["build"]["differs"], "closest": near}, ensure_ascii=False) + "\n")
    return res


def modules_of(ep: Path, direct: bool = False) -> list[str]:
    """Module ids the film really uses: its imports (static and dynamic), followed from film.js through every imported file under
    props/ or sets/ (./props/express.js -> express, ./props/mail_van.js -> mail_van). Engine copies the film never imports do not count.
    direct=True: only what film.js itself imports (what the film puts on screen; helpers a module pulls in for its demo do not count)."""
    ep = Path(ep).resolve()
    out, todo, seen = [], [ep / "film.js"], set()
    while todo:
        f = todo.pop(0)
        if f in seen or not f.exists():
            continue
        seen.add(f)
        for m in re.finditer(r"""(?:from\s*|import\s*\(\s*)['"](\.{1,2}/[^'"]+?\.js)['"]""", f.read_text(encoding="utf-8")):
            dep = (f.parent / m.group(1)).resolve()
            if dep.parent.name in ("props", "sets"):
                if dep.stem not in out:
                    out.append(dep.stem)
                if not direct:
                    todo.append(dep)
    return out


def own_builds(ep: Path) -> list[str]:
    """Modules film.js puts on screen that neither the engine nor our library has: built inside this episode, so nobody has judged them (27 Dec: sets/crush_depot.js was declared as the engine's "depot")."""
    homes = (ROOT / "sz/pack/plugin/skills/org-visual/engine", ROOT / "sz/ours/lib/en", ROOT / "sz/ours/lib/hi")
    return [m for m in modules_of(ep, direct=True) if not any((h / d / f"{m}.js").exists() for h in homes for d in ("props", "sets"))]


def story_years(ep: Path) -> list[int]:
    """Years the story names (the voice lines, design.md, the episode meta): when it happens."""
    ep = Path(ep)
    text = ""
    for f in ("lines.json", "design.md", "meta.json"):
        if (ep / f).exists():
            text += " " + (ep / f).read_text(encoding="utf-8")
    return sorted({int(y) for y in YEAR.findall(text)})


def model_check(needs: list | None, modules: list[str], table: dict | None = None, years: list[int] | None = None, direct: list[str] | None = None,
                misses: Path | str | None = None, own: list[str] | None = None) -> list[dict]:
    """Each need {what, kind, traction|power, year, region, module?, type?, scale?} against the module the film uses for it, exact type
    only (tag_diffs), and every dated model the film puts on screen against the story's years. A need with no model in the film, a
    module the library does not know, a tag that differs (diesel vs steam, UK vs US) or a year outside the era (an 1880s engine in
    1963) is a named fix, and MODEL_REJECT makes the director reject the step. A need with no model is matched against the library
    (use the hit, or build it; the miss goes to `misses`)."""
    table = facts() if table is None else table
    out = []
    if needs is None:
        out.append({"kind": "model:no-needs", "what": "lines.json declares no \"models\" (what each vehicle, machine and building must be: kind, traction, era, region)",
                    "where": "lines.json", "fix": "add \"models\": [{what, kind, traction, year, region, module}] from the sources of the script"})
    used = set()
    for n in needs or []:
        if str(n.get("file") or "").startswith("cast/"):   # people are the cast, never a model: a film once listed its own cast file here and was stopped
            continue
        mod = n.get("module")
        if mod and mod != "build" and mod not in table:
            out.append({"kind": "model:no-facts", "what": f"module {mod} is not in the model library", "where": "sz/ours/models/INDEX.json",
                        "fix": f"a model is used only on an exact tag match: add {mod} to the library with the tags its module really shows, or build the exact model"})
            used.add(mod)
            continue
        gaps = need_gaps(n)
        if gaps:
            out.append({"kind": "model:need-tags", "what": f"the need {n.get('what')} " + ", ".join(gaps), "where": "lines.json models",
                        "fix": "state kind, traction, year and region from the sources: the library matches exact types only"})
            continue
        if not mod or mod == "build":   # the film's own module for it: an exact one, else one of the same kind (named as the wrong one below)
            mod = next((m for m in modules if m in table and not tag_diffs(n, table[m])), None) or next((m for m in modules if table.get(m, {}).get("kind") == n.get("kind")), None)
        if not mod:
            hit = match(n, table, log=misses)
            out.append({"kind": "model:in-library" if hit["hit"] else "model:missing", "what": f"no model in the film for {n.get('what')} ({n.get('kind')}, {_power(n)}, {n.get('year')}, {n.get('region')})", "where": "film.js",
                        "fix": f"use the library model {hit['hit']} ({table[hit['hit']].get('copy_for')})" if hit["hit"] else
                        f"build it (sz/ours/models/MODELS.md: brief, spec, blockout, 3 angles, 3 inspect-fix rounds, director pass; start by copying "
                        f"{hit['build']['copy_from']}) and save it to the library with its tags. At the script step: plain track, ground, a sign or people are no models, take such a row out; else tell "
                        "the sentence with a model that exists, if that is as true"})
            continue
        used.add(mod)
        bad = tag_diffs(n, table[mod])
        if bad:
            f = table[mod]
            out.append({"kind": "model:mismatch", "what": f"{mod} ({f.get('what', '')}) is the wrong {f.get('kind', 'model')} for {n.get('what')}: " + ", ".join(bad),
                        "where": f"film.js module {mod}",
                        "fix": re.sub(r"\s+", " ", f"use or build the exact one: a {_power(n) or ''} {n.get('kind')} of {n.get('region', '')} {n.get('year', '')}").strip()
                        + f" (the library first; else copy the closest module, {f.get('copy_for', mod)}, and model it from real photos)"})
    for mod in own or []:       # whatever name the need gives it
        if mod not in table and mod not in used:
            out.append({"kind": "model:no-facts", "what": f"module {mod} was built inside this episode and is not in the model library", "where": f"film.js module {mod}",
                        "fix": f"put {mod} through the model pass (sz/ours/models/MODELS.md) and name it in the need, or use the library's model"})
            used.add(mod)
    for mod in modules if direct is None else direct:   # every dated model film.js puts on screen must fit the story's years, declared or not
        f = table.get(mod)
        if mod in used or not f or not f.get("era") or not years:
            continue
        lo, hi = f["era"]
        if not any(lo - YEAR_SLACK <= y <= hi + YEAR_SLACK for y in years):
            out.append({"kind": "model:era", "what": f"{mod} is a {f.get('what', f.get('kind'))} ({_power(f) or ''}, {lo}-{hi}, {f.get('region', '')}) in a story set in {', '.join(map(str, years))}: the wrong {f.get('kind', 'model')} for its time",
                        "where": f"film.js module {mod}",
                        "fix": f"build the {f.get('kind', 'model')} the sources name for {years[0]} (its traction and region too; copy {f.get('copy_for', mod)}) and declare it in lines.json \"models\""})
    return out


# ───────────────────────── the deterministic verdict ─────────────────────────
def _stagecheck_fixes(sc: dict | None) -> list[dict]:
    """stagecheck findings grouped by rule: one named fix per kind, with its count and first time."""
    groups: dict[str, list] = {}
    for f in (sc or {}).get("findings", []):
        groups.setdefault(f.get("rule", "?"), []).append(f)
    out = []
    for rule, fs in groups.items():
        first = min(fs, key=lambda f: (float(f.get("t") or 0), str(f.get("who", ""))))
        out.append({"kind": f"stagecheck:{rule}", "count": len(fs), "where": f"{first.get('t', '?')} s {first.get('who', '')}".strip(),
                    "what": f"{rule} x{len(fs)}", "fix": re.sub(r"\s+", " ", first.get("msg", ""))[:240]})
    return out


def _sorted(fixes: list[dict]) -> list[dict]:
    return sorted(fixes, key=lambda f: (str(f.get("kind", "")), str(f.get("where", "")), str(f.get("what", ""))))


def template_check(script: dict | None, lang: str = "en", planned: bool = False, words: list | None = None) -> list[dict]:
    """Free-model work must follow a worked example of its niche (the free brains' sz_templates): lines.json names its "niche", has the
    template's 12 lines and word count, and plants its object where the template does. Claude's work is not held to a template.
    planned (1f5): the film has a variety plan: its structure option sets the lines and the plant (variety.off_plan checks them), not the template.
    words: the word count of a structure with its own form (variety.own)."""
    j = script if isinstance(script, dict) else {}
    lines = j.get("lines") or []
    niche = str(j.get("niche", "")).lower().strip()
    out = []
    if niche not in TEMPLATE_PLANT:
        out.append({"kind": "work:example", "what": f"free-model script names no template niche ({niche or 'none'}; one of {', '.join(TEMPLATE_PLANT)})", "where": "lines.json niche",
                    "fix": "write it from the worked example and the ready template of its niche (the one in the brief, from sz/ours/examples; brains/free-* sz_templates) and set \"niche\""})
    if not planned and len(lines) != TEMPLATE_LINES:
        out.append({"kind": "work:example", "what": f"free-model script has {len(lines)} lines, the template has {TEMPLATE_LINES}", "where": "lines.json",
                    "fix": "keep the template's line count (one visible action per line)"})
    lo, hi = words or TEMPLATE_WORDS["hi" if lang == "hi" else "en"]
    n = sum(len(str(ln.get("text", "")).split()) for ln in lines if isinstance(ln, dict))
    if not lo <= n <= hi:
        out.append({"kind": "work:example", "what": f"free-model script has {n} words, the worked example {lo}-{hi}", "where": "lines.json", "fix": f"{lo}-{hi} words, as the worked example"})
    plant = j.get("plant") if isinstance(j.get("plant"), dict) else {"line": j.get("plant")}
    if not planned and niche in TEMPLATE_PLANT and plant.get("line") not in TEMPLATE_PLANT[niche]:
        out.append({"kind": "work:example", "what": f"the plant is in {plant.get('line')}, the {niche} template plants it in {' or '.join(TEMPLATE_PLANT[niche])}", "where": "lines.json plant",
                    "fix": f"plant the object in {' or '.join(TEMPLATE_PLANT[niche])}"})
    return out


def machine_verdict(ev: dict, strict: bool = False) -> dict:
    """Numbers first. ev = {step, round?, done_steps, rules: [sz_rules rows], stagecheck: {findings}, needs, modules, years, work?, script?}.
    strict = the free judge's rules: missing evidence is doubt, and doubt = reject. ev["work"] == "free" (free-model work) gets the same
    tighter limits whoever judges, more fix rounds and the worked-example check. Deterministic: same ev, same JSON."""
    step = ev["step"]
    free_work = ev.get("work") == "free"
    tight = strict or free_work
    fixes, doubts = [], []
    skipped = [s for s in ORDER[: ORDER.index(step)] if s not in (ev.get("done_steps") or [])]
    for s in skipped:
        fixes.append({"kind": "step:skipped", "what": f"SZ step '{s}' was skipped (no director pass on record)", "where": "process",
                      "fix": f"go back and walk step '{s}' with its director check; no step is ever skipped (rule 20)"})
    stages = {st for s in ORDER[: ORDER.index(step) + 1] for st in STEPS[s]}
    rows = [r for r in ev.get("rules") or [] if r.get("stage") in stages and r.get("rule") != "independent checker"]
    for r in rows:
        if not r.get("ok"):
            fixes.append({"kind": f"rule:{r.get('rule')}", "what": f"[{r.get('stage')}] {r.get('rule')}: {r.get('detail', '')}"[:300],
                          "where": r.get("evidence") or r.get("stage"), "fix": str(r.get("detail", ""))[:240]})
    if not rows:
        doubts.append("no machine rows for this step (sz_rules did not run)")
    if step in ("rough", "mid", "final"):
        if ev.get("stagecheck") is None:
            doubts.append("no stagecheck result")
        fixes += _stagecheck_fixes(ev.get("stagecheck"))
    if ev.get("look"):   # 1f4: too close to one of the last 10 films = another look, every quality rule as it was
        fixes += ev["look"].get("fixes") or []
        if ev["look"].get("doubt"):
            doubts.append(ev["look"]["doubt"])
    fixes += (ev.get("variety") or {}).get("fixes") or []   # 1f5: off its plan, or too close to one of the last 10 films at a step beyond the look
    fixes += model_check(ev.get("needs"), ev.get("modules") or [], ev.get("facts"), ev.get("years"), ev.get("direct"), ev.get("misses"), ev.get("own"))
    if free_work and step == "script":   # the script step: free work follows a worked example of its niche
        fixes += template_check(ev.get("script"), str((ev.get("script") or {}).get("lang", "en")) if isinstance(ev.get("script"), dict) else "en", bool((ev.get("variety") or {}).get("planned")),
                                (ev.get("variety") or {}).get("words"))
    if tight:
        fixes += [{"kind": "doubt", "what": d, "where": "evidence", "fix": "produce the evidence, then judge again"} for d in doubts]
    fixes = _sorted(fixes)
    n = sum(int(f.get("count", 1)) for f in fixes)
    reject = bool(skipped) or any(f["kind"] in MODEL_REJECT and not (step == "script" and f["kind"] == "model:missing") for f in fixes) or n > REJECT_AT["free" if tight else "claude"] or (tight and bool(doubts)) or (bool(fixes) and int(ev.get("round", 0)) >= rounds_for(ev.get("work")))
    verdict = "pass" if not fixes else "reject" if reject else "fix"
    out = {"verdict": verdict, "fixes": fixes, "problems": n, "doubts": doubts, "skipped": skipped, "strict": strict}
    if tips := (ev.get("variety") or {}).get("advice"):
        out["advice"] = tips
    if "work" in ev:
        out["work"] = ev["work"]
    return out


def rounds_for(work: str | None) -> int:
    return MAX_ROUNDS_FREE if work == "free" else MAX_ROUNDS


def worst(*verdicts: str) -> str:
    return max(verdicts, key=VERDICTS.index)


def hand_fixes(grips: list, answers: dict | None, strict: bool) -> list[dict]:
    """Each grip crop's closed answer -> fixes: any word but "ok" is blocking; a missing or unknown answer is "unsure"
    (strict: doubt; Claude: a fix, since nobody vouched for that hand)."""
    out = []
    answers = answers or {}
    for g in grips or []:
        gid = g.get("id")
        a = judge_rules.closed(answers.get(gid, "unsure"), judge_rules.HAND_WORDS)
        a = a if a in judge_rules.HAND_WORDS else "unsure"
        if a == "ok":
            continue
        hands = g.get("hands") or []   # sz_rules writes one string ("nurse L, nurse R"); a list joins the same way
        where = f"{g.get('t')} s {g.get('prop', '')} ({g.get('moment', '')}, {hands if isinstance(hands, str) else ', '.join(hands)})".strip()
        if a == "unsure":
            out.append({"kind": "doubt" if strict else "hands:unanswered", "what": f"grip {gid}: the judge did not say whether this hand holds the prop like a person",
                        "where": where, "fix": "judge this grip crop again (ok, inside, gap, odd or jump)"})
        else:
            out.append({"kind": f"hands:{a}", "what": f"grip {gid}: " + judge_rules.HAND_SAYS[a],
                        "where": where, "fix": "hold it ON its surface the way a person does (lib/staging.js track: grip 'sides', 'round' or 'handle'; one pair of faces per holder)"})
    return out


def named(extra: list[dict]) -> int:
    """Problems a judge named, each once (judge_rules.read() already joins a fix told twice)."""
    return len(extra)


def combine(machine: dict, model: dict | None, strict: bool, round_: int = 0, grips: list | None = None, work: str | None = None) -> dict:
    """The model can only add problems, never clear a machine one. Strict (free judge): every "unsure" or missing answer
    is doubt -> reject; every "no" is a fix. Hands: per grip crop, mapped by code (hand_fixes). work "free" (free-model work, any judge):
    a hand nobody vouched for is doubt, the extra yes/no questions (w1 ...) are answered like the free judge's, doubt = reject."""
    free_work = work == "free"
    out = dict(machine)
    if model is None:   # nobody looked at the pictures: never a pass
        out["verdict"] = "reject" if strict or free_work or machine["verdict"] == "reject" else worst(machine["verdict"], "fix")
        out["fixes"] = machine["fixes"] + [{"kind": "judge:none", "what": "no judge answered (Claude and the free models failed)", "where": "judge",
                                             "fix": "run the step's judge again when a model answers"}]
        return out
    mv = str(model.get("verdict", "")).lower()
    extra = [f if isinstance(f, dict) else {"what": str(f)} for f in model.get("fixes") or []]
    extra = [{**f, "kind": f.get("kind", "judge"), "what": f.get("what", ""), "where": f.get("where", f.get("time", "")), "fix": f.get("fix", "")} for f in extra]
    hands = hand_fixes(grips, model.get("hands"), strict or free_work)
    extra += [f for f in hands if f["kind"] != "doubt"]
    doubt = [f for f in hands if f["kind"] == "doubt"]
    if free_work and not strict:   # Claude judging free work: the strict questions on top of its own, doubt = reject
        ans = model.get("answers") or {}
        qs = QUESTIONS_FREE if model.get("_questions") is None else model["_questions"]
        unsure = [q for i, q in enumerate(qs, 1) if said(ans.get(f"w{i}")) not in ("yes", "no")]
        extra += [{"kind": "judge:no", "what": q + reason(ans.get(f"w{i}")), "where": "judge (free work)", "fix": "fix what the question names"}
                  for i, q in enumerate(qs, 1) if said(ans.get(f"w{i}")) == "no"]
        if unsure or doubt:
            extra.append({"kind": "doubt", "what": f"free-model work: judge unsure or no answer on {len(unsure)} question(s) and {len(doubt)} grip crop(s)", "where": "judge",
                          "fix": "doubt = reject for free-model work: make the problem visible or remove it"})
            mv = "reject"
    if strict:
        ans = model.get("answers") or {}
        qs = model.get("_questions") or []
        unsure = [q for i, q in enumerate(qs, 1) if said(ans.get(str(i))) not in ("yes", "no")]
        noes = [q + reason(ans.get(str(i))) for i, q in enumerate(qs, 1) if said(ans.get(str(i))) == "no"]
        extra += [{"kind": "judge:no", "what": q, "where": "free judge", "fix": "fix what the question names"} for q in noes]
        if unsure or doubt or mv not in VERDICTS:
            extra.append({"kind": "doubt", "what": f"free judge unsure or no answer on {len(unsure)} question(s) and {len(doubt)} grip crop(s)" + (" and no verdict" if mv not in VERDICTS else ""),
                          "where": "free judge", "fix": "doubt = reject: make the problem visible or remove it"})
            mv = "reject"
        elif noes or hands:
            mv = worst(mv, "fix")
    elif mv not in VERDICTS:
        mv = "fix"
        extra.append({"kind": "judge:unclear", "what": "the judge gave no pass/fix/reject", "where": "judge", "fix": "judge again"})
    if mv == "pass" and extra:
        mv = "fix"
    if mv in VERDICTS and int(machine.get("problems", 0)) + named(extra) > REJECT_AT["free" if strict or free_work else "claude"]:
        mv = "reject"   # more named problems than the rule set's limit (the same REJECT_AT the machine rows use) = make the step again,
        #                 whatever the judge's own word (1f3: the blind judge said fix on train-robbery in one run, reject in the next)
    out["fixes"] = machine["fixes"] + _sorted(extra)
    v = worst(machine["verdict"], mv)
    if v == "fix" and round_ >= rounds_for(work):
        v = "reject"
    out["verdict"] = v
    return out


def said(answer) -> str:
    """The word of a closed answer: "yes", or "yes: the captain is in the frame" (a judge often adds its reason; on 25 Dec eight such answers were counted as no answer).
    The word must stand alone or before a punctuation mark: "no people sit here" is no closed answer."""
    m = re.match(r"\s*(yes|no|unsure)\s*(?:$|[:.,;(\u2013\u2014-])", str(answer or "").lower())
    return m.group(1) if m else ""


def reason(answer) -> str:
    """What a judge wrote behind its closed word. A bare question names no place: a free maker then wrote its whole script again (28 Dec)."""
    why = str(answer or "").strip()[len(said(answer)):].strip(" :.,;-\u2013\u2014()")
    return f" The judge: {why}" if why else ""


def only_unanswered(result: dict) -> bool:
    """The judge named no fault, it only left questions open: that is no word on the film."""
    fixes = result.get("fixes") or []
    return bool(fixes) and all(str(f.get("kind", "")).endswith(":unanswered") for f in fixes)


def stable(result: dict, key: str, store: Path | dict | None) -> dict:
    """Same input judged twice -> the same verdict: the stricter of every verdict recorded for this input, and the union of
    their fixes. store: a JSONL file (qc/<slug>/director_<step>_answers.jsonl) or a dict (tests); None = no memory.
    A run that no judge answered is a reject for that run only: it says nothing about the picture, so it is neither kept nor merged."""
    if store is None or result.get("judge") == "none":
        return result
    if isinstance(store, dict):
        prior = list(store.get(key, []))
        store.setdefault(key, []).append({"verdict": result["verdict"], "fixes": result["fixes"]})
    else:
        prior = []
        if Path(store).exists():
            for line in Path(store).read_text(encoding="utf-8").splitlines():
                try:
                    j = json.loads(line)
                except ValueError:
                    continue
                if j.get("key") == key:
                    prior.append(j)
        Path(store).parent.mkdir(parents=True, exist_ok=True)
        with Path(store).open("a", encoding="utf-8") as fh:
            fh.write(json.dumps({"key": key, "verdict": result["verdict"], "fixes": result["fixes"]}, ensure_ascii=False) + "\n")
    prior = [p for p in prior if not any(f.get("kind") == "judge:none" for f in p.get("fixes") or []) and not only_unanswered(p)]
    if not prior:
        return result
    out = dict(result)
    out["verdict"] = worst(result["verdict"], *[p["verdict"] for p in prior])
    seen, fixes = set(), []
    for f in list(result["fixes"]) + [f for p in prior for f in p.get("fixes", [])]:
        k = (f.get("kind"), f.get("what"))
        if k not in seen:
            seen.add(k)
            fixes.append(f)
    out["fixes"] = _sorted(fixes)
    if out["fixes"] and out["verdict"] == "pass":
        out["verdict"] = "fix"
    out["stable"] = {"key": key, "judged": len(prior) + 1, "verdicts": [p["verdict"] for p in prior] + [result["verdict"]]}
    return out


# ───────────────────────── the judges (model calls; injected in tests) ─────────────────────────
QUESTIONS_FREE = [   # closed yes/no questions: the free judge answers yes, no or unsure; numbers come from the machine
    "Is every person who is at this place visible from the first second of the place, or seen walking in (nobody appears after a cut)?",
    "Is every carried thing in a hand or resting on a surface in every image (nothing floats, nothing vanishes from a hand)?",
    "Does every sitting person sit on a real seat (chair, stool, bench, crate, sack)?",
    "Does every vehicle, machine and building look like what the script's MODELS list says (type, traction, era, region)?",
    "Does every sentence have the thing it names in the frame while it is said?",
    "Is everything important inside 10-90 % of the width and out of the caption band (62-76 % of the height)?",
    "Is the light and colour like the look frame (not flat, not milky, not burnt)?",
    "Does no body or prop pass through a wall, a closed door, a vehicle or a table?",
]


QUESTIONS_SCRIPT = [   # the script step has no pictures: the same yes / no / unsure rule on what can be read (asked the picture questions, every free script was "unsure" = reject)
    "Does the first sentence open on one odd thing a viewer can see, without a year, \"In\", \"Did you know\" or a question, and without giving the twist away?",
    "Is STORY.plant's object named or shown in its line in the first third, and is the same object in STORY.payoff's line?",
    "Does the twist come after the middle and before the payoff, and does every sentence after the payoff line bring something new (no repeat, no moral)?",
    "Does every sentence say something its \"shows\" list can prove on screen?",
    "Do all sentences agree with each other (no cause, amount, object or order that another sentence contradicts)?",
    "Is every claim in the script covered by STORY.facts, with nothing invented and nothing stated stronger than the facts say?",
    "Does STORY.models list every vehicle, special machine and story building the sentences show, with kind, traction, year and region?",
    "Can a viewer who hears it once retell who did what, with what, and how it ended?",
]


OWN_STORY = "The story is made up (STORY.own), so a new detail is no fault: does no line go against another line or against STORY.facts?"


def questions_of(packet: dict) -> list[str]:
    if packet.get("repair"):      # the film was read once already: only what was named is asked again
        return []
    if packet.get("step") != "script":
        return QUESTIONS_FREE
    own = isinstance(packet.get("story"), dict) and packet["story"].get("own")
    return [OWN_STORY if own and "STORY.facts" in q else q for q in QUESTIONS_SCRIPT]


GRIP_FILE = re.compile(r"^(g\d{2,})_")


def grips_of(packet: dict) -> list[dict]:
    """The packet's grip crops with stable ids: the crop's own file prefix (sz_rules writes g00_t0.90.jpg -> g00), else
    g01, g02 ... in the order they came. One name per crop everywhere: file, grip sheet label and the judge's "hands" key
    (14 Dec: ids counted from g01 while the files started at g00, so a judge naming a hand by its file blamed the next grip)."""
    out = []
    for j, g in enumerate(packet.get("grips") or []):
        m = GRIP_FILE.match(Path(str(g.get("file", ""))).name)
        out.append({**g, "id": g.get("id") or (m.group(1) if m else f"g{j + 1:02d}")})
    return out


def judge_prompt(packet: dict, strict: bool, blind: bool = False) -> str:
    """The judge's whole instruction: the director packet (Claude or strict free), the step block, the mistakes log, the
    owner's-eye checklist (pack, Claude only) and the packet (stills, grips, sentences, needs, machine verdict). Fixed part
    capped at JUDGE_BRIEF_CAP. blind: no machine verdict or fixes, no episode name and no mistakes log (its lines name the films they
    were seen in and their faults); judge() also shows the images under neutral names."""
    d = packets("director")
    head = d["judge_free" if strict else "judge_claude"].strip()
    fixed = "\n\n".join([head, d.get(f"step_{packet.get('step')}", "").strip(), judge_rules.rules(packet.get("step"), strict)] + ([] if blind else ["MISTAKES (read first):\n" + mistakes_packet()]))
    if not strict and CHECKLIST.exists():   # the checklist fills what is left of the cap
        room = JUDGE_BRIEF_CAP - len(fixed) - 60
        fixed += "\n\nOWNER'S-EYE CHECKLIST (org-visual notes-checklist.md):\n" + CHECKLIST.read_text(encoding="utf-8")[: max(0, room)]
    fixed = fixed[:JUDGE_BRIEF_CAP]
    qs = questions_of(packet) if strict or packet.get("repair") else packet.get("questions") or []
    grips = grips_of(packet)
    body = {k: packet.get(k) for k in ("episode", "step", "stage", "film_sha", "lines", "needs", "machine", "files", "style_refs")}
    body["grips"] = [{k: g.get(k) for k in ("id", "file", "t", "prop", "moment", "hands")} for g in grips]
    body.update({k: packet[k] for k in ("story", "sound") if packet.get(k)})
    if blind:   # no film name anywhere: no machine fixes, no episode, image names without their qc/<slug>/ folders
        body.pop("machine")
        body["episode"] = "film"
        body["files"] = [Path(str(f)).name for f in body.get("files") or []]
        body["style_refs"] = [Path(str(f)).name for f in body.get("style_refs") or []]
        body["grips"] = [dict(g, file=Path(str(g.get("file") or "")).name) for g in body["grips"]]
    work = ""
    if packet.get("repair"):
        work = ("\n\nREPAIR LOOK: this film was read once and its faults were named. The pictures show the repaired places. Answer EARLIER, one word each, and look at whatever hands and "
                "things the repair touched: a new finding only for something that is plainly broken in these pictures. Do not judge the whole film again.")
    elif packet.get("work") == "free" and not strict:   # Claude judging free-model work: the strict questions too, doubt = reject
        work = ("\n\nFREE-MODEL WORK: a free model made this step, so it is judged by the stricter rules: answer each W question with yes, no or unsure "
                "in \"answers\" as \"w1\", \"w2\" ...; any unsure, and any hand you cannot call ok, rejects the step.\n"
                + "\n".join(f"W{i}. {q}" for i, q in enumerate(questions_of(packet), 1)))
    if packet.get("step") == "script":
        work += ("\n\nTHIS STEP IS THE SCRIPT: no picture exists yet and none is missing. Judge the words and PACKET.story (plant, twist, payoff, models, facts); "
                 "the pictures, hands, light and models on screen are judged at the look, rough, mid and final steps.")
    faults = ("\n\nA FINDING NAMES A FAULT: every entry in \"findings\" says what is wrong, where, and the change that repairs it; a small fault is a note, a fault all "
              "the same. What is right, what you checked and what this step cannot show yet is no finding: leave it out. No fault = an empty list. The form of \"answers\" stays as asked above.")
    closed = judge_rules.ask(dict(packet, grips=grips), strict)
    tail = "\n\n" + judge_rules.form(dict(packet, grips=grips), strict)
    sight = ("\n\nSIGHT CHECK: the FIRST image shows a 4-digit number. Copy it into \"sight\". An answer without it is thrown away." if packet.get("sight") else "")
    return (fixed + "\n\nQUESTIONS:\n" + "\n".join(f"{i}. {q}" for i, q in enumerate(qs, 1)) + work + ("\n\n" + closed if closed else "") + faults + sight
            + "\n\nPACKET:\n" + json.dumps(body, ensure_ascii=False, indent=1) + tail)


def ask_claude(prompt: str, files: list[str], cwd: str | None = None) -> str:
    """Claude with the Read tool on the listed images. No silent fallback: brain.call_claude raises when Claude cannot answer,
    and an answer that came from a text-only free model (it saw no image) is refused here."""
    from pipeline import brain

    if brain.USED.get("limit"):
        raise RuntimeError(f"Claude usage limit this run: {brain.USED['limit']}")
    free0 = brain.USED.get("free", 0)
    # one turn per image is what Claude does (the live green rough: 23 images, 24 turns): room for every image + the answer
    out = brain.call_claude(prompt + "\n\nImage files (open each with the Read tool; open several in one turn when you can):\n" + "\n".join(files),
                            tools="Read", max_turns=max(30, len(files) + 10), cwd=cwd, timeout=JUDGE_TIMEOUT)   # a hung call hands over to the backup judge
    if brain.USED.get("free", 0) > free0:
        raise RuntimeError("Claude was unavailable; a text-only model answered without seeing the images")
    return out


def ask_free(prompt: str, files: list[str]) -> str:
    """A free vision model through FreeLLMAPI (the images go in the message, at most 8: the grip sheet first)."""
    from pipeline import freellm
    from pipeline.common import load_config

    cfg = load_config()
    if not freellm.configured(cfg):
        raise RuntimeError("FreeLLMAPI is not configured")
    content = [{"type": "text", "text": prompt}] + [
        {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(Path(f).read_bytes()).decode()}} for f in files[:8] if Path(f).exists()
    ]
    return freellm.chat(cfg, [{"role": "user", "content": content}], freellm.Budget(cfg))


def _json(text: str | None) -> dict | None:
    m = re.search(r"\{.*\}", text or "", re.DOTALL)
    try:
        v = json.loads(m.group(0)) if m else None
    except ValueError:
        return None
    return v if isinstance(v, dict) else None


def _reply(text: str | None) -> dict | None:
    """The judge's JSON. Its yes/no answers count wherever it wrote them: beside "answers" instead of inside, or as "W1"
    (26 Dec: all eight answers of a rough lay one level too high, twice, and were read as "no answer"). An answer that lies inside is never replaced."""
    v = _json(text)
    if v is None:
        return None
    ans = {str(k).lower(): a for k, a in v["answers"].items()} if isinstance(v.get("answers"), dict) else {}
    out = [k for k in v if re.fullmatch(r"[wW]\d+", str(k))]
    for k in out:
        ans.setdefault(k.lower(), v[k])
    return dict({k: a for k, a in v.items() if k not in out}, answers=ans) if ans else v


JUDGE_RULE = "2026-12-28c"   # what the judge is asked and which findings block (23 Dec: a finding names a fault; 25 Dec: closed questions of judge_rules, picked model keywords; 26 Dec: each film is read once, its named faults are asked again; the camera's style is a suggestion; 28 Dec: every thing that code measures hanging still is asked by name: what holds it; the script judge is told the measured tempo, options only a picture shows wait for the pictures, lines after the payoff are asked for something new like the 20 s rule of sz_rules, not counted); a verdict given under another rule is never merged with a new one


def input_key(packet: dict, blind: bool = False) -> str:
    """What the judge saw, as one hash: the film, the step, the stills and crops, the machine fixes (blind and free-work judgings are
    other inputs: they never merge with the informed Claude-work verdicts in stable())."""
    core = {k: packet.get(k) for k in ("film_sha", "step", "stage")}
    core["rule"] = JUDGE_RULE
    if blind:
        core["blind"] = True
    if packet.get("work") == "free":
        core["work"] = "free"
    if packet.get("notes"):   # the door-open test: what was asked decides the verdict: another question, another judging
        core["notes"], core["questions"] = packet["notes"], packet.get("questions")
    if (packet.get("story") or {}).get("tempo"):   # told the measured tempo: another input than a judge who had to guess it
        core["told"] = packet["story"]["tempo"]
    if packet.get("step") == "model":   # a library model: the facts it is held against (size, sources, motions) are part of the input
        core["lines"] = [(x.get("id"), x.get("text")) for x in packet.get("lines") or []]
    if packet.get("intended"):   # what the script wants although it looks broken: another list, another judging
        core["intended"] = packet["intended"]
    core["files"] = [Path(f).name for f in packet.get("files") or []]
    core["grips"] = [(g.get("id"), g.get("t"), g.get("prop")) for g in grips_of(packet)]
    core["machine"] = [(f.get("kind"), f.get("what")) for f in (packet.get("machine") or {}).get("fixes", [])]
    return hashlib.sha256(json.dumps(core, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:20]


def complete(v: dict, packet: dict, ask) -> dict:
    """An answer that leaves W questions out is asked again once (26 Dec: the judge passed a film and skipped all eight; doubt = reject, whatever the
    film is like). Only the missing answers are taken over; findings and fixes of both count, the stricter verdict and the worse word on a hand stand.
    An answer that is there ("no", "unsure") is never asked again; what is still missing stays missing = doubt."""
    has = lambda d, k: str((d.get("answers") or {}).get(k) or "").strip()
    miss = [f"w{i}" for i, _ in enumerate(questions_of(packet), 1) if not has(v, f"w{i}")]
    if not miss:
        return v
    try:
        w = ask(f"\n\nYOUR LAST ANSWER LEFT OUT {', '.join(m.upper() for m in miss)}. Give the whole answer again, with every W question answered yes, no or unsure, INSIDE \"answers\" as \"w1\", \"w2\" ...")
    except Exception:  # noqa: BLE001 - no second answer: the first stays as it is, incomplete
        return v
    if not w or w.get("film_sha") not in (None, packet.get("film_sha")) or (packet.get("sight") and str(w.get("sight", "")).strip() != str(packet["sight"])):
        return v
    out = dict(v, answers={**(v.get("answers") or {}), **{k: w["answers"][k] for k in miss if has(w, k)}}, asked_again=miss)
    for k in ("findings", "fixes"):
        out[k] = list(v.get(k) or []) + [f for f in w.get(k) or [] if f not in (v.get(k) or [])]
    words = [str(x.get("verdict", "")).lower() for x in (v, w)]
    if all(x in VERDICTS for x in words):
        out["verdict"] = worst(*words)
    hands = dict(v.get("hands") or {})
    for g, word in (w.get("hands") or {}).items():
        if str(hands.get(g, "ok")).strip().lower() == "ok":
            hands[g] = word
    if hands:
        out["hands"] = hands
    return out


def judge(packet: dict, machine: dict, claude=ask_claude, free=ask_free, round_: int = 0, store: Path | dict | None = None, primary: str | None = None,
          blind: bool = False) -> dict:
    """primary "claude" (default: config director.judge): Claude first; when it cannot answer (error, no JSON, an answer for
    another film, no sight proof) the strict free judge. primary "free": the strict free judge first and Claude backs it up
    (backups cross both ways). The free judge is strict in either slot. The verdict names who judged; store keeps every
    verdict on this input (stable()). -> combine() result + {"judge", "answer"}."""
    grips = grips_of(packet)
    shown, tmp = packet, None
    if blind:   # the images under neutral names: their paths named the film (qc/<slug>/...)
        import shutil
        import tempfile

        tmp = Path(tempfile.mkdtemp(prefix="szjudge_"))
        alias = {}
        for j, f in enumerate(list(packet.get("files") or []) + list(packet.get("style_refs") or [])):
            if f not in alias:
                alias[f] = str(tmp / f"{j:02d}_{Path(f).name}")
                if Path(f).exists():
                    shutil.copyfile(f, alias[f])
        shown = dict(packet, files=[alias[f] for f in packet.get("files") or []], style_refs=[alias[f] for f in packet.get("style_refs") or []],
                     grips=[dict(g, file=alias.get(g.get("file"), Path(str(g.get("file", ""))).name)) for g in grips])
    files = list(shown.get("files") or []) + list(shown.get("style_refs") or [])
    result = None
    own = [f for f in packet.get("files") or [] if not re.search(r"(sight_\d{4}\.png|grip_sheet_\w+\.jpg)$", str(f))]
    if packet.get("step") in PICTURE_STEPS and (packet.get("missing") or not own):   # a picture step with no pictures of the film is never a pass
        out = dict(machine)
        out["fixes"] = machine["fixes"] + [{"kind": "judge:no-evidence", "where": "judge packet",
                                             "what": f"no images of this film for the judge ({packet.get('missing') or 'the packet is empty'})",
                                             "fix": "run the step's stage for the current film so its stills and strips exist, then judge again"}]
        out.update(verdict=worst(machine["verdict"], "fix"), judge="none")
        return out
    order = [("claude", claude, False), ("free-strict", free, True)]
    if (primary or first("judge")) == "free":
        order.reverse()
    for who, call, strict in order:
        if call is None:
            continue
        try:
            v = _reply(call(judge_prompt(shown, strict, blind), files))
        except Exception as e:  # noqa: BLE001 - any failure of a judge hands over to the next one
            v, err = None, str(e)[:200]
        else:
            err = None if v else "no JSON answer"
        if v and v.get("film_sha") not in (None, packet.get("film_sha")):
            v, err = None, f"answer is for film {v.get('film_sha')}, not {packet.get('film_sha')}"
        if v and packet.get("sight") and str(v.get("sight", "")).strip() != str(packet["sight"]):
            v, err = None, f"did not prove it saw the images (sight {v.get('sight')!r}, the image shows {packet['sight']})"
        elif v and strict and packet.get("step") in PICTURE_STEPS and not packet.get("sight"):
            v, err = None, "no sight check on a picture step: the free judge may not judge it blind"
        if v and not strict and packet.get("work") == "free":
            v = complete(v, packet, lambda more: _reply(call(judge_prompt(shown, strict, blind) + more, files)))
        if v:   # closed fields, never words (judge_rules): one text-only repair, then an answer nobody can read is no answer
            if "verdict" not in v and "pass" in v:   # a plain sz_rules checker answer
                v["verdict"] = "pass" if v["pass"] else "fix"
            v = judge_rules.complete(v, shown, call)
            hard = strict or packet.get("work") == "free"
            others = sum(f["kind"] != "doubt" for f in hand_fixes(grips, v.get("hands"), hard)) + sum(said(a) == "no" for a in (v.get("answers") or {}).values())
            got = judge_rules.settle(v, shown, strict, others)
            if not got.pop("readable"):
                v, err = None, "the answer names no file, place or subject for what it found"
        if v:
            v["_questions"] = questions_of(packet)
            if strict:
                m2 = machine_verdict(packet["ev"], strict=True) if packet.get("ev") else dict(machine, strict=True)
            else:
                m2 = machine
            result = combine(m2, dict(v, **got), strict, round_, grips, packet.get("work"))
            result.update(judge=who, answer={k: val for k, val in v.items() if not k.startswith("_")}, **{k: got[k] for k in ("notes", "right") if got[k]})
            break
        packet.setdefault("judge_errors", []).append(f"{who}: {err}")
    if result is None:
        result = combine(machine_verdict(packet["ev"], strict=True) if packet.get("ev") else machine, None, True, round_, work=packet.get("work"))
        result.update(judge="none", errors=packet.get("judge_errors", []))
    if blind:
        result["blind"] = True
        import shutil

        shutil.rmtree(tmp, ignore_errors=True)
    return stable(result, input_key(packet, blind), store)


# ───────────────────────── episode files: evidence, records, posting ─────────────────────────
def _rules_mod():
    spec = importlib.util.spec_from_file_location("sz_rules", OURS / "tools" / "sz_rules.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def film_sha(ep: Path) -> str:
    """sz_rules.film_sha: one hash of everything that makes the picture."""
    return _rules_mod().film_sha(Path(ep))


def qc_dir(ep: Path) -> Path:
    return Path(ep).resolve().parents[1] / "qc" / Path(ep).name


def record_path(ep: Path, step: str) -> Path:
    return qc_dir(ep) / f"director_{step}.json"


def record(ep: Path, step: str) -> dict | None:
    try:
        return json.loads(record_path(ep, step).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def done_steps(ep: Path) -> list[str]:
    """Steps the film has behind it: a director pass on record, or a rough or mid that a judge has read (its faults go on to the next stage)."""
    return [s for s in ORDER if (record(ep, s) or {}).get("verdict") == "pass" or (s in one_draw.ONCE and one_draw.read(record(ep, s)))]


def open_faults(ep: Path, before: str | None = None) -> list[dict]:
    """Every fault a judge named in this film and nobody has called gone since (before: as that step finds them)."""
    return one_draw.open_faults(qc_dir(ep), before)


def shelve_final(ep: Path) -> list[dict]:
    """Before a final is read (again): a reading that named faults goes to director_final_read.json, any other old verdict is no verdict of this render. -> all earlier readings."""
    p, old = qc_dir(ep) / "director_final_read.json", record_path(ep, "final")
    seen, rec = one_draw.load(p, []) or [], record(ep, "final")
    if rec and rec["verdict"] != "pass" and one_draw.named(rec):
        seen.append(rec)
        p.write_text(json.dumps(seen, ensure_ascii=False, indent=1), encoding="utf-8")
    old.unlink(missing_ok=True)
    return seen


def needs_of(ep: Path) -> list | None:
    j = json.loads((Path(ep) / "lines.json").read_text(encoding="utf-8")) if (Path(ep) / "lines.json").exists() else {}
    return j.get("models") if isinstance(j, dict) else None


def start_video(ep: Path) -> dict:
    """Start of every video: the mistakes log is read (its hash is recorded; the script step needs this record)."""
    qc = qc_dir(ep)
    qc.mkdir(parents=True, exist_ok=True)
    rec = {"mistakes_sha": hashlib.sha256(mistakes_packet().encode("utf-8")).hexdigest()[:16], "kinds": sorted(known_kinds())}
    (qc / "director_start.json").write_text(json.dumps(rec, indent=1), encoding="utf-8")
    return rec


def work_of(ep: Path, step: str, worker: str | None = None) -> str:
    """Whose work a step is judged as: "free" when this step's worker is free, or any earlier step's recorded worker was free (the
    film carries free work forward); else "claude". No worker given: the config's first maker (director.maker). Records written
    before 1f3 have no worker and do not count."""
    worker = worker if worker in WORKERS else first("maker")
    earlier = [(record(ep, s) or {}).get("worker") for s in ORDER[: ORDER.index(step)]]
    return "free" if worker == "free" or "free" in earlier else "claude"


def evidence(ep: Path, step: str, rows: list, round_: int = 0, work: str | None = None) -> dict:
    """Everything the verdict reads, from the episode's files (rows = the sz_rules report rows of this run). work: whose work the
    step is ("claude" | "free"; free work also carries lines.json for the worked-example check)."""
    ep = Path(ep)
    qc = qc_dir(ep)
    sc = None
    if step in ("rough", "mid", "final") and (qc / "stagecheck.json").exists():
        sc = json.loads((qc / "stagecheck.json").read_text(encoding="utf-8"))
        sc = {"findings": sc.get("findings", []), "cuts": sc.get("cuts", [])}
    ev = {"step": step, "round": round_, "done_steps": done_steps(ep), "rules": rows, "stagecheck": sc,
          "needs": needs_of(ep), "modules": modules_of(ep), "direct": modules_of(ep, direct=True), "own": own_builds(ep), "years": story_years(ep), "misses": str(qc / "model_misses.jsonl")}   # needs the library missed
    if work:
        ev["work"] = work
        if work == "free" and (ep / "lines.json").exists():
            ev["script"] = json.loads((ep / "lines.json").read_text(encoding="utf-8"))
    lk = look_evidence(ep, step, work)
    if lk is not None:
        ev["look"] = lk
    from pipeline import variety

    va = variety.evidence(ep, step, work)
    if va is not None:
        ev["variety"] = dict(va, planned=variety.load_plan(ep) is not None, words=(variety.own(variety.load_plan(ep)) or {}).get("words"))
    if not (qc / "director_start.json").exists():
        ev["rules"] = list(rows) + [{"stage": "story", "rule": "mistakes read", "ok": False,
                                     "detail": "MISTAKES.md was not read at the start of this video (director.start_video)", "evidence": "sz/ours/MISTAKES.md"}]
    return ev


def look_evidence(ep: Path, step: str, work: str | None) -> dict | None:
    """Is this film's look new (1f4)? look step: the LOOK PLAN against the last 10 films; rough: the plan and the film's MEASURED look (camera
    path, light, motion, framing, pacing). Free work needs a plan; Claude's work without one is judged as before (None). It only asks
    which look was taken, never how well it is done: that stays with the rules, stagecheck and the judge."""
    from pipeline import look

    if step not in ("look", "rough"):
        return None
    plan = look.load_plan(ep)
    if plan is None and work != "free":
        return None
    sig, doubt = None, None
    if plan is not None and step == "rough":
        try:
            sig = look.signature_of(ep, film_sha(ep))
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as e:
            doubt = f"the film's look was not measured: {str(e)[:200]}"
    last = [f for f in look.history() if f.get("slug") != ep.name]
    out = look.novelty(plan, sig, last, work or "claude")
    if doubt:
        out["doubt"] = doubt
    if step == "look":
        if plan is not None:
            look.own_frames(ep, film_sha(ep))    # the frame of the film as it is now, before it is measured
        out["compare_ref"] = look.reel_row(ep)   # a recorded number, never a verdict: the reels are for measuring only
    return out


def write_record(ep: Path, step: str, result: dict, film: str) -> Path:
    p = record_path(ep, step)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(dict(result, step=step, film_sha=film), ensure_ascii=False, indent=1), encoding="utf-8")
    return p


def film_held(ep: Path, film: str) -> bool:
    """The machine rules of the animatic stage passed on this very film (the line sz_rules writes into STATUS.md)."""
    p = Path(ep) / "STATUS.md"
    return p.exists() and bool(re.search(rf"Animatic\W.*film {re.escape(film)}\b", p.read_text(encoding="utf-8")))


def passed_upto(ep: Path, step: str) -> tuple[bool, str]:
    """Every step up to `step` passed, the last of them for the current film (Gate B for a render = upto 'mid')."""
    missing = [s for s in ORDER[: ORDER.index(step) + 1] if s not in done_steps(ep)]
    if missing:
        return False, f"director: steps without a pass: {missing}"
    last = record(ep, step) or {}
    film = film_sha(ep)
    mended = (load_json(qc_dir(ep) / "mid_repaired.json") or {}).get("film") == film      # sz_rules.mid_repaired holds that record to its proofs (Gate B)
    if step in one_draw.ONCE and not mended and (left := open_faults(ep)):
        return False, f"director: {len(left)} named faults are not repaired yet: {one_draw.key(left[0])[:160]}"
    if last.get("film_sha") != film and not (step in one_draw.ONCE and (mended or film_held(ep, film))):
        return False, f"director: the {step} pass is for film {last.get('film_sha')}, the episode is {film}"
    return True, f"director: {', '.join(ORDER[: ORDER.index(step) + 1])} passed"


def may_post(ep: Path) -> tuple[bool, str]:
    """A failed final never posts: a passed final for the current film, and a passed record for every step."""
    fin = record(ep, "final")
    if fin is None:
        return False, "no director verdict for the final"
    if fin.get("verdict") != "pass":
        return False, f"final verdict {fin.get('verdict')}: " + "; ".join(f.get("what", "") for f in fin.get("fixes", [])[:3])
    if left := open_faults(ep):
        return False, f"{len(left)} named faults that nobody has called gone: {one_draw.key(left[0])[:160]}"
    return passed_upto(ep, "final")


def stamp(ep: Path) -> dict:
    """The director's record for the release's meta.json (the post job has only final.mp4 + meta.json)."""
    ok, why = may_post(ep)
    return {"may_post": ok, "why": why, "film_sha": film_sha(ep), "open_faults": len(open_faults(ep)),
            "steps": {s: {**{k: (record(ep, s) or {}).get(k) for k in ("verdict", "film_sha", "judge", "round", "worker", "work")}, "read": one_draw.read(record(ep, s))} for s in ORDER}}


def post_allowed(meta: dict) -> tuple[bool, str]:
    """publish.py: an ORG video (meta engine 'sz') posts only with the director's passed final for its film."""
    if meta.get("engine") != "sz":
        return True, "not an ORG video"
    d = meta.get("sz_director") or {}
    steps = d.get("steps") or {}
    bad = [s for s in ORDER if (steps.get(s) or {}).get("verdict") != "pass" and not (s in one_draw.ONCE and (steps.get(s) or {}).get("read") is True)]
    if bad:
        return False, f"director: no pass for {bad}"
    if d.get("open_faults"):
        return False, f"director: {d['open_faults']} named faults that nobody has called gone"
    if (steps.get("final") or {}).get("film_sha") != d.get("film_sha"):
        return False, "director: the final pass is for another film"
    return (True, "director: every step passed") if d.get("may_post") else (False, f"director: {d.get('why', 'may_post false')}")


def note_findings(ep: Path, step: str, result: dict) -> list[dict]:
    """Every finding of a kind MISTAKES.md does not list yet goes to the findings log (read with the mistakes log next time)."""
    known, log = known_kinds(), findings_log()

    def key(f):   # a judge's free-text kinds (judge, judge:blocking ...) say nothing by themselves: those are new per finding
        return (f.get("kind"), str(f.get("what", ""))[:160]) if str(f.get("kind", "")).startswith("judge") else (f.get("kind"), None)

    seen = set()
    if log.exists():
        seen = {key(json.loads(x)) for x in log.read_text(encoding="utf-8").splitlines() if x.strip().startswith("{")}
    new = []
    for f in result.get("fixes", []):
        if f.get("kind") and f["kind"] not in known and key(f) not in seen:
            seen.add(key(f))
            new.append(f)
    if new:
        log.parent.mkdir(parents=True, exist_ok=True)
        with log.open("a", encoding="utf-8") as fh:
            for f in new:
                fh.write(json.dumps({"kind": f["kind"], "what": f.get("what"), "fix": f.get("fix"), "episode": Path(ep).name, "step": step}, ensure_ascii=False) + "\n")
    return new


def _font(px: int):
    from PIL import ImageFont

    for f in (ROOT / "sz" / "ws" / "engine" / "core" / "Montserrat.ttf", PACK_VISUAL / "engine" / "core" / "Montserrat.ttf"):
        if f.exists():
            return ImageFont.truetype(str(f), px)
    try:
        return ImageFont.load_default(size=px)
    except TypeError:   # Pillow < 10.1
        return ImageFont.load_default()


def grip_sheet(grips: list, out: Path) -> Path | None:
    """All grip crops tiled in one image, each labelled with its id (g01 ...), so a judge limited to a few images still sees every
    hand and can answer it by id."""
    from PIL import Image, ImageDraw

    tiles = [(g["id"], g["file"]) for g in grips if Path(g.get("file", "")).exists()]
    if not tiles:
        return None
    W, H, cols = 480, 320, min(4, len(tiles))
    sheet = Image.new("RGB", (cols * W, ((len(tiles) + cols - 1) // cols) * H), "black")
    draw, font = ImageDraw.Draw(sheet), _font(40)
    for i, (gid, f) in enumerate(tiles):
        im = Image.open(f).convert("RGB")
        im.thumbnail((W, H))
        x, y = (i % cols) * W, (i // cols) * H
        sheet.paste(im, (x + (W - im.width) // 2, y + (H - im.height) // 2))
        draw.rectangle([x, y, x + 100, y + 52], fill="black")
        draw.text((x + 8, y + 2), gid, fill="yellow", font=font)
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=92)
    return Path(out)


def canary(code: str, out_dir: Path) -> str | None:
    """The sight check: an image of a 4-digit number that only a judge that SEES the images can copy. A text-only model (the free
    router can pick one) cannot, so its answer cannot pass a picture step."""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        return None
    img = Image.new("RGB", (520, 240), "white")
    ImageDraw.Draw(img).text((40, 30), code, fill="black", font=_font(150))
    p = Path(out_dir) / f"sight_{code}.png"
    p.parent.mkdir(parents=True, exist_ok=True)
    img.save(p)
    return str(p)


def dress(packet: dict, out_dir: Path) -> dict:
    """Ids on the grips, the labelled grip sheet and the sight image first (a judge limited to 8 images keeps them)."""
    pk = dict(packet, grips=grips_of(packet))
    crops = [g["file"] for g in pk["grips"]]
    files = [f for f in pk.get("files") or [] if f not in crops] + crops
    if pk.get("work") == "free":      # the first eight are all a free reader gets: no picture twice (its grid copy goes last)
        files.sort(key=lambda f: "_grid" in Path(str(f)).name)
    sheet = grip_sheet(pk["grips"], Path(out_dir) / f"grip_sheet_{pk.get('step')}.jpg") if pk["grips"] else None
    if sheet:
        files = [str(sheet), *files]
    if pk.get("step") in PICTURE_STEPS:
        code = str(1000 + int(input_key(pk), 16) % 9000)
        img = canary(code, out_dir)
        if img:
            pk["sight"], files = code, [img, *files]
    pk["files"] = files
    return pk


def fault_times(ep: Path, f: dict) -> list[float]:
    """The seconds of the film at which a named fault is to be seen."""
    tl = load_json(Path(ep) / "timeline.json") or {}
    spans: dict = {}
    for w in tl.get("words") or []:
        a, b = spans.get(str(w.get("line")), (w.get("t0", 0), 0))
        spans[str(w.get("line"))] = (a, max(b, w.get("t1", 0)))
    dur = float(tl.get("film_dur") or max([b for _, b in spans.values()], default=0) or 3600)
    return one_draw.times(f, spans, dur)


NEAR = 1.5      # seconds round a repaired moment that a second reading looks at


def repair_packet(packet: dict, ts: list[float]) -> dict:
    """The final read again after a repair: the pictures and grips near the repaired moments, and what was named."""
    near = lambda t: not ts or any(abs(t - x) <= NEAR for x in ts)
    at = lambda f: re.search(r"t(\d+\.\d+)", Path(str(f)).name)
    grips = [g for g in grips_of(packet) if near(float(g.get("t") or 0))]
    keep = {str(g.get("file")) for g in grips}
    every = {str(g.get("file")) for g in packet.get("grips") or []}
    files = [f for f in packet.get("files") or [] if (str(f) in keep if str(f) in every else at(f) is None or near(float(at(f)[1])))]
    return dict(packet, repair=True, grips=grips, files=files, questions=[], gaps=False, variety=[], craft=[], talk=False, sound=None)


def drawn_already(ep: Path, d: Path, ts: list[float] | None = None) -> list[Path]:
    """The pictures of this very film that lie in d from an earlier call (a judge who answers by file makes the same command run twice or more: on 28 December 2026 each time cost 30 minutes of the same stills)."""
    note, got = load_json(d / "of.json") or {}, sorted(d.glob("t*.jpg"))
    files = [p for p in [Path(ep) / n for n in ("film.js", "index.html", "lines.json", "timeline.json")] + list(Path(ep).rglob("*.js")) if p.is_file()]
    if not got or note.get("film") != film_sha(ep) or ts is not None and not set(ts) <= set(note.get("at") or []) or min(p.stat().st_mtime for p in got) < max(p.stat().st_mtime for p in files):
        return []
    return got


def stills(ep: Path, ts: list[float], out: str, words: bool = False) -> list[Path]:
    """Stills of the film as it is now in qc/<slug>/<out>/; words: with the captions."""
    rules, d = _rules_mod(), qc_dir(ep) / out
    import shutil

    if got := drawn_already(ep, d, ts):
        return got
    shutil.rmtree(d, ignore_errors=True)
    rc, log = rules.node(Path(ep), "tools/render.mjs", f"episodes/{Path(ep).name}/index.html", "--q", "s=1" if words else "s=1&nocap=1", "--stills", ",".join(f"{t:.2f}" for t in ts), "--dir", f"qc/{Path(ep).name}/{out}")
    got = sorted(d.glob("t*.jpg")) if d.exists() else []
    if rc or len(got) < len(set(ts)):
        raise RuntimeError(f"{len(got)} of {len(set(ts))} stills: {log[-300:]}")
    (d / "of.json").write_text(json.dumps({"film": film_sha(ep), "at": sorted(set(ts))}), encoding="utf-8")
    return got


def hook_stills(ep: Path, out: str) -> list[Path]:
    rules, d = _rules_mod(), qc_dir(ep) / out
    t1 = (load_json(Path(ep) / "out" / "hook.json") or {}).get("t1")
    if got := drawn_already(ep, d, [t1]):
        return got
    if not hasattr(rules, "lock_stills") or rules.lock_stills(Path(ep), f"qc/{Path(ep).name}/{out}"):
        return []
    if d.is_dir():
        (d / "of.json").write_text(json.dumps({"film": film_sha(ep), "at": [t1]}), encoding="utf-8")
    return sorted(d.glob("t*.jpg"))


def of_words(f: dict) -> bool:
    """The fault is about the captions: it can only be seen, or seen gone, on a picture that has them."""
    return bool(re.search(r"\bcaptions?\b", f"{f.get('kind', '')} {f.get('where', '')} {f.get('what', '')}", re.IGNORECASE))


REPAIR_ROOM = 20      # pictures one reader of repairs opens: with 50 and more the reader reached its own limit and the answer was thrown away (28 December 2026)


def _rel(ep: Path, p) -> str:
    return Path(p).resolve().relative_to(Path(ep).resolve().parents[1]).as_posix()


def repairs(ep: Path, claude=ask_claude, free=ask_free, runner=None, primary: str | None = None, look_at: bool = True, shoot=stills, hook=hook_stills) -> dict:
    """The film was repaired after a stage was read: does it hold, without drawing it again? The machine rules on the film as it is now, then a judge on stills of every named moment
    (gone, still, unsure). -> a result like run_step's. A pass writes qc/<slug>/mid_repaired.json, by which Gate B opens for the final (look_at False: the machine rules alone)."""
    ep = Path(ep)
    if runner is None:
        from pipeline import sz_gate

        runner = lambda e, st: sz_gate.run(e, st, only=True)
    work = work_of(ep, "final")
    _, rep = _with_work(work, runner, ep, "animatic")
    rows = [r for r in rep.get("rows", []) if r.get("stage") == "animatic"]
    bad = [r for r in rows if not r.get("ok") and r.get("rule") != "independent checker"]
    if bad or not rows:
        return {"verdict": "fix", "judge": "machine", "fixes": [{"kind": f"rule:{r.get('rule')}", "what": f"{r.get('rule')}: {r.get('detail', '')}"[:300], "where": r.get("evidence") or "animatic",
                                                              "fix": str(r.get("detail", ""))[:240]} for r in bad] or [{"kind": "rule:stage reported", "what": "the machine rules gave no rows", "where": "sz_rules.py", "fix": "run them by hand"}]}
    if not look_at:
        return {"verdict": "pass", "judge": "machine", "fixes": []}
    qc, film, faults = qc_dir(ep), film_sha(ep), open_faults(ep)
    seen = {one_draw.key(f): fault_times(ep, f) for f in faults}
    # the repair of a later place often moves the opening too. Gate B wants it the same as in the judged mid, or named and repaired: so the opening is shown to the judge as well
    t1 = float((load_json(ep / "out" / "hook.json") or {}).get("t1", 0))
    hook(ep, "hook_now")
    pairs = [(p, qc / "hook_now" / p.name) for p in sorted((qc / "hook_judged").glob("t*.jpg"))]
    if pairs and not any(t <= t1 for v in seen.values() for t in v) and not all("SAME" in _rules_mod().node(ep, "tools/diff.mjs", _rel(ep, a), _rel(ep, b))[1] for a, b in pairs):
        moved = {"kind": "judge:hook", "about": "other", "where": f"0.0-{t1:.1f} s, the opening", "what": "the opening was changed after it was judged (gone = it is good as it is now; still = something in it is plainly wrong)",
                 "fix": "the opening holds as it is now"}
        faults = [*faults, moved]
        seen[one_draw.key(moved)] = sorted({float(b.stem[1:].split("_")[0]) for _, b in pairs})
    result = {"verdict": "pass", "judge": "machine", "fixes": []}
    if faults:
        kinds = {w: sorted({t for f in faults if of_words(f) is w for t in seen[one_draw.key(f)]}) for w in (False, True)}
        by_time = {(w, t): qc / ("repair_words" if w else "repair") / f"t{t:.2f}.jpg" for w, ts in kinds.items() for t in ts}
        files = {w: [str(p) for p in shoot(ep, ts, "repair_words" if w else "repair", **({"words": True} if w else {}))] if ts else [] for w, ts in kinds.items()}
        shots = lambda f: [by_time[of_words(f), t] for t in seen[one_draw.key(f)]]
        lines = (load_json(ep / "lines.json") or {}).get("lines") or []
        # a fault that a judge saw gone on these very pictures is not asked again: a repair elsewhere costs only its own questions
        look_of = lambda f: hashlib.sha256(b"".join(p.read_bytes() for p in shots(f) if p.exists())).hexdigest()[:16]
        gone_at = load_json(qc / "repair_gone.json") or {}
        ask = [f for f in faults if gone_at.get(one_draw.key(f)) != look_of(f)]
        room = judge_rules.FREE_IMAGES - 1 if (primary or first("judge")) == "free" else REPAIR_ROOM      # a free reader opens eight pictures, the sight check is one of them
        groups: list[list] = []
        for f in sorted(ask, key=of_words):      # those about the captions apart: their pictures are others of the same seconds. No fault is asked about without its pictures, none beyond MAX_EARLIER is left out
            both = {t for g in [*(groups[-1] if groups else []), f] for t in seen[one_draw.key(g)]}
            if groups and of_words(groups[-1][0]) is of_words(f) and len(both) <= room and len(groups[-1]) < judge_rules.MAX_EARLIER:
                groups[-1].append(f)
            else:
                groups.append([f])

        def look_at_group(g):
            ts_ = {t for f in g for t in seen[one_draw.key(f)]}
            mine = [p for p in files[of_words(g[0])] if any(abs(float(Path(p).stem[1:]) - t) < .006 for t in ts_)]
            packet = dress({"episode": ep.name, "step": "rough", "stage": "repair", "film_sha": film, "files": mine, "grips": [], "style_refs": [], "lines": lines, "needs": None, "questions": [],
                            "machine": {"verdict": "pass", "fixes": []}, "repair": True, "gaps": False, **({"work": "free"} if work == "free" else {}),
                            "earlier": judge_rules.earlier_rows([dict(f, kind="judge:blocking") for f in g])}, qc / "judge_repair")
            for _ in range(2):
                r = judge(packet, {"verdict": "pass", "fixes": [], "problems": 0}, claude, free, primary=primary)
                if not only_unanswered(r):
                    break
            return r
        from pipeline import film_judge

        said_ = film_judge.every(look_at_group, groups) if groups else [result]
        for g, r in zip(groups, said_, strict=False):
            if all(str(x.get("kind", "")).startswith("earlier:") for x in r["fixes"]) and (r["fixes"] or r["verdict"] == "pass"):      # a real answer, not a missing judge
                open_ = {str(x.get("where")) for x in r["fixes"]}
                gone_at.update({one_draw.key(f): look_of(f) for f in g if str(f.get("where")) not in open_})
        (qc / "repair_gone.json").write_text(json.dumps(gone_at, ensure_ascii=False, indent=1), encoding="utf-8")
        result = dict(next((r for r in said_ if r["verdict"] != "pass"), said_[0]), verdict=worst(*[r["verdict"] for r in said_]), fixes=[f for r in said_ for f in r["fixes"]])
        (qc / "director_repair.json").write_text(json.dumps(dict(result, film_sha=film), ensure_ascii=False, indent=1), encoding="utf-8")
        if result["verdict"] != "pass":
            return result
    rel = lambda p: _rel(ep, p)
    rec = {"judged_film": (record(ep, "mid") or {}).get("film_sha"), "film": film, "checks": {k: f"qc/{ep.name}/{k}.log" for k in ("stagecheck", "framecheck")},
           "hook": {"same": [[rel(p), rel(qc / "hook_now" / p.name)] for p in sorted((qc / "hook_judged").glob("t*.jpg"))],
                    "repaired": sorted({str(f.get("where", "")).strip() for f in faults if any(t <= t1 for t in seen[one_draw.key(f)])})},
           "faults": [{"where": str(f.get("where", "")).strip(), "fix": f.get("fix") or f.get("what"), "stills": [rel(p) for p in shots(f)]} for f in faults]}
    (qc / "mid_repaired.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    return result


def step_packet(ep: Path, step: str, ev: dict, machine: dict) -> dict:
    """What a judge sees. rough/mid/final: sz_rules build_packet (key stills, the 4 fps strip, every grip crop, the hook or final
    render as strips, the questions, + the mute test at the final: the same evidence as the checker), dressed with the labelled grip
    sheet and the sight image. look: the film's own frame (look/frame.jpg; without a look plan the targets in refs/). Never a reel frame."""
    ep = Path(ep)
    files, grips, questions, missing = [], [], [], None
    if step in CHECKER_STAGE:
        pk, why = _rules_mod().build_packet(ep, CHECKER_STAGE[step])
        if pk:
            files, grips, questions = list(pk.get("files") or []), list(pk.get("grips") or []), pk.get("questions") or []
        else:
            missing = why
    elif step == "look":   # a planned film: its own frame (shot now if there is none of this film); refs/ then holds the style anchor, another film's picture
        from pipeline import look

        if look.load_plan(ep) is not None or (ep / "film.js").exists():   # a film that is built is judged on its own frames, never on another picture in refs/
            own, missing = look.own_frames(ep, film_sha(ep))
            files = [str(p) for p in own]
        else:
            files = [str(p) for p in sorted((ep / "refs").glob("*.jpg"))[:4]]
    j = json.loads((ep / "lines.json").read_text(encoding="utf-8")) if (ep / "lines.json").exists() else {}
    lines = j.get("lines", j) if isinstance(j, dict) else j
    styles = [str(p) for p in sorted(LOOK_PACK.glob("film_*.jpg"))[:2]] if step != "script" else []
    packet = {"episode": ep.name, "step": step, "stage": CHECKER_STAGE.get(step), "film_sha": film_sha(ep), "files": files, "grips": grips,
              "style_refs": styles, "lines": lines, "needs": ev.get("needs"), "questions": questions,
              "machine": {"verdict": machine["verdict"], "fixes": machine["fixes"][:40]}, "ev": ev}
    if ev.get("work") == "free":
        packet["work"] = "free"
    if step == "script" and isinstance(j, dict):      # the judge read only the sentences: plant, payoff and models always looked "not declared"
        packet["story"] = dict({k: j.get(k) for k in ("niche", "mood", "plant", "twist", "payoff", "facts", "sources")}, models=(j.get("models") or []) + (j.get("models_needed") or []))
    packet["gaps"] = step in PICTURE_STEPS
    from pipeline import variety

    form = variety.own(variety.load_plan(ep)) if step == "script" else None
    if form and "story" in packet:      # the judge held a film with its own form to the 45 second film's word count
        packet["story"]["form"] = ("This film's shape has its OWN numbers, they replace the usual word count and pace: " + ", ".join(f"{k} {form[k][0]}-{form[k][1]}" for k in ("words", "line_words", "wpm", "quiet"))
                                   + " (quiet = planned moments without words). Code has counted them: do not judge the number of words or the pace.")
    elif "story" in packet and (load_json(ep / "timeline.json") or {}).get("delivery") == "narrator":      # the judge held the owner's own narrator to the stock voice's 230-250 wpm
        packet["story"]["form"] = ("The voice is the owner's private English narrator: 160-185 words a minute (sz/ours/CONTINUITY.md), not 230-250, so 45 s carry 120-140 words. "
                                   "Code has measured it: do not judge the number of words or the pace.")
    if "story" in packet and (beat := variety.beat_match(variety.load_plan(ep), lines)):      # the judge guessed the tempo that code measures
        packet["story"]["tempo"] = beat
    packet["variety"] = judge_rules.variety_rows(variety.load_plan(ep), step, str(j.get("lang", "en")) if isinstance(j, dict) else None)
    if (wanted := intended.for_packet(ep, step)) or step == intended.SCRIPT_STEP:
        packet["intended"] = wanted
    if step in DRAWN:
        packet["talk"] = True
    if step in story_craft.QUESTIONS:
        packet["craft"] = story_craft.rows(step) + effects.questions(ep, step)
    if step == "final":
        packet["sound"] = {k: load_json(ep / "audio" / f) for k, f in (("cues", "events.json"), ("music_plan", "music_plan.json")) if (ep / "audio" / f).exists()}
    if missing:
        packet["missing"] = missing
    return dress(packet, qc_dir(ep) / f"judge_{step}")


def write_checker(ep: Path, stage: str, result: dict) -> Path:
    """The director's verdict is the sz_rules independent checker of this film (qc/<slug>/checker_<stage>.json): the gates
    (Gate B before a render, the final stage) read it. Every fix of a verdict that is not a pass is a blocking finding."""
    p = qc_dir(ep) / f"checker_{stage}.json"
    ok = result.get("verdict") == "pass"
    v = {"film_sha": film_sha(ep), "pass": ok, "verdict": result.get("verdict"), "judge": result.get("judge"),
         "findings": [] if ok else [{"severity": "blocking", "time": f.get("where", ""), "what": f.get("what", ""), "fix": f.get("fix", "")} for f in result.get("fixes", [])],
         "source": f"pipeline.director ({result.get('judge')})", "answer": result.get("answer")}
    if not ok and not v["findings"]:
        v["findings"] = [{"severity": "blocking", "what": f"director verdict {result.get('verdict')}"}]
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(v, ensure_ascii=False, indent=1), encoding="utf-8")
    return p


# ───────────────────────── one step, with its fix rounds ─────────────────────────
def run_step(ep: Path, step: str, maker=None, claude=ask_claude, free=ask_free, runner=None, primary: str | None = None, worker: str | None = None, pick=None, film=None, words: bool = False) -> dict:
    """DIRECT -> MACHINE -> JUDGE -> VERDICT, at most MAX_ROUNDS fix rounds (MAX_ROUNDS_FREE for free-model work). worker: who made the
    step ("claude" | "free", write_step's second value; default the config's first maker); maker(step, brief, fixes) changes the episode
    (the bot's writer) and may return who wrote the fix, so a backup swap carries its tag; runner(ep, stage) -> (ok, report) runs the machine
    rules (default sz_gate.run). Free work runs the machine rules with SZ_WORK=free (stagecheck's tighter hand limits). The look step of free
    work starts with its LOOK PLAN (1f4): three proven looks by code, pick(menu) -> a model's choice of one of them (none = the first)."""
    # words (script step only): the words alone, before a voice line is made. Its record is director_words.json: the script step itself passes only with its voice.
    from pipeline import look, sz_sound, variety

    ep = Path(ep)
    if words and step != "script":
        raise ValueError("only the script has words without a voice")
    kept = "words" if words else step
    worker = worker if worker in WORKERS else first("maker")
    if runner is None:
        from pipeline import sz_gate

        runner = lambda e, st: sz_gate.run(e, st, only=True)
    meta = json.loads((ep / "lines.json").read_text(encoding="utf-8")) if (ep / "lines.json").exists() else {}
    lang = str(meta.get("lang", "en")) if isinstance(meta, dict) else "en"
    result: dict = {}
    rnd, work, writers = 0, None, [worker]
    if step in one_draw.ONCE and one_draw.read(old := record(ep, step)):      # no rough 2: a second reading would also forget what the first one named
        print(f"director: the {step} of {ep.name} was read once already ({old['verdict']}, {len(one_draw.named(old))} faults): repair them in the next stage, `repairs` looks at them on stills. "
              f"A new film from a new script: remove {record_path(ep, step).name} first")
        return dict(old, already_read=True)
    again_final = shelve_final(ep) if step == "final" else []
    # a drawn step: what the stages before it showed is asked here by name
    open_now = open_faults(ep, step) if step in DRAWN else []
    # a free reader opens eight pictures: what `repairs` has shown him as gone, on this very film, is not asked again without a picture
    shut = [one_draw.key(f) for f in open_now if f.get("about") != "film"] if step == "final" and worker == "free" and (load_json(qc_dir(ep) / "mid_repaired.json") or {}).get("film") == film_sha(ep) else []
    earlier = judge_rules.earlier_rows([dict(f, kind="judge:blocking") for f in open_now if one_draw.key(f) not in shut])
    while True:
        work = "free" if work == "free" else work_of(ep, step, worker)   # sticky: once free work is in the step, a Claude fix round keeps the free rules
        if step == "look" and work == "free" and look.load_plan(ep) is None:
            look.plan_episode(ep, work, choose=pick)
        if step == "script" and work == "free" and variety.load_plan(ep) is None:   # normally made from the idea, before the script is written
            variety.plan_episode(ep, lang, work, choose=pick)
        sound = sz_sound.ensure(ep, work, pick) if step != "script" else None   # the SOUND PLAN, once the voice is timed
        # Optional library shortlist. The editor retains control of the timed events.
        if sound and os.getenv("SHORTS_SOUND_DB") and (ep / "audio/events.json").is_file():
            from .sound_library import cue_sheet
            cue_sheet(ep, os.environ["SHORTS_SOUND_DB"])
        rows = []
        for st in (("story",) if words else STEPS[step]):   # each stage of the step on its own: a stage that stopped or crashed is not a pass
            _, rep = _with_work(work, runner, ep, st)
            got = [r for r in rep.get("rows", []) if r.get("stage") == st]
            rows += got or [{"stage": st, "rule": "stage reported", "ok": False, "evidence": "sz_rules.py",
                             "detail": f"sz_rules stage {st} gave no rows (it stopped or crashed): run sz_rules.py <ep> --stage {st}"}]
        ev = evidence(ep, step, rows, rnd, work)
        machine = machine_verdict(ev)
        if machine["verdict"] == "pass":   # numbers first: the model judges a film whose machine rows pass
            packet = dict(step_packet(ep, step, ev, machine), earlier=earlier)
            if again_final and len(one_draw.named(again_final[-1])) == len(again_final[-1]["fixes"]):     # the whole film was read and no question stayed open: now only its repaired places
                packet = repair_packet(packet, [t for f in open_faults(ep, step) for t in fault_times(ep, f)])
            result = judge(packet, machine, claude, free, rnd, qc_dir(ep) / f"director_{step}_answers.jsonl", primary)
            if only_unanswered(result):     # the same pictures, asked once more: nothing is drawn for a question somebody skipped
                result = judge(packet, machine, claude, free, rnd, qc_dir(ep) / f"director_{step}_answers.jsonl", primary)
            intended.keep(ep, step, packet.get("intended") or [], result.get("answer"))
        else:
            result = dict(machine, judge="machine")
        read = step in DRAWN and one_draw.read(result)
        if read and any(f.get("strange") for f in result["fixes"]) and (film or claude is ask_claude):      # what looks strange on the stills: the maker is asked (pipeline/maker_talk.py)
            from pipeline import film_judge

            try:
                result = settled(result, film_judge.talk_stills(ep, step, result["fixes"]))
            except Exception as e:  # noqa: BLE001 - nobody could be asked: every finding stays
                print(f"director: the maker was not asked ({str(e)[:160]})")
        seen = None
        if read and (film or claude is ask_claude):      # the stills are read: now the whole film in motion (pipeline/film_judge.py). Its open faults block like any other
            from pipeline import film_judge

            try:
                seen = (film or film_judge.for_director)(ep, step, qc_dir(ep) / "film_judge", again=bool(again_final) and any(s["stage"] == "final" for s in film_judge.load(qc_dir(ep) / "film_judge")["stages"]))
                result = dict(result, fixes=result["fixes"] + seen["fixes"], verdict="fix" if seen["fixes"] and result["verdict"] == "pass" else result["verdict"])
            except Exception as e:  # noqa: BLE001 - a film that nobody watched has not been read
                result, read = dict(result, judge="none", verdict="fix", fixes=result["fixes"] + [{"kind": "judge:none", "about": "film", "what": f"nobody watched the film: {str(e)[:200]}", "where": f"out/{step}.mp4",
                                                                                                 "fix": "ask the film judge again"}]), False
        if read:
            words = (result.get("answer") or {}).get("earlier")
            result["gone"] = shut + [one_draw.key(e) for e in earlier if isinstance(words, dict) and judge_rules.closed(words.get(e["id"]), judge_rules.EARLIER_WORDS) == "gone"] + [one_draw.key(f) for f in (seen or {}).get("gone", [])]
        result.update(round=rnd, worker=worker, work=work, workers=sorted(set(writers)))
        write_record(ep, kept, result, film_sha(ep))
        if step in CHECKER_STAGE and result.get("judge") in ("claude", "free-strict", "none"):
            write_checker(ep, CHECKER_STAGE[step], result)
            if result["verdict"] == "pass" or (read and step in one_draw.ONCE):   # the stage once more, now with the director's verdict as its checker: this run records the gate
                st = CHECKER_STAGE[step]
                _, rep = _with_work(work, runner, ep, st)
                again = [r for r in rep.get("rows", []) if r.get("stage") == st]
                bad = [r for r in again if not r.get("ok") and (result["verdict"] == "pass" or r.get("rule") != "independent checker")] or ([] if again else [{"rule": "stage reported", "detail": f"sz_rules stage {st} gave no rows on the run that records its gate"}])
                if bad:
                    result = dict(result, verdict="fix", fixes=result["fixes"] + [
                        {"kind": f"rule:{r.get('rule')}", "what": f"[{st}] {r.get('rule')}: {r.get('detail', '')}"[:300], "where": r.get("evidence") or st,
                         "fix": str(r.get("detail", ""))[:240]} for r in bad])
                    write_record(ep, kept, result, film_sha(ep))
                    write_checker(ep, st, result)
        note_findings(ep, step, result)
        plan = look.load_plan(ep)
        if step == "final" and result["verdict"] == "pass":   # a finished film's look: the next ten keep away from it
            look.remember_film(ep, plan, work, film_sha(ep))
            variety.remember(ep.name, lang, variety.load_plan(ep), variety.made_of(ep), work)
            sz_sound.remember_film(ep)
        if read and step == "mid":     # the hook as it was read: a repair elsewhere must leave it as it is (sz_rules.mid_repaired)
            hook_stills(ep, "hook_judged")
        if read or result["verdict"] != "fix" or maker is None or rnd >= rounds_for(work):      # read once: what was named goes on to the next stage
            return result
        who = maker(step, step_brief(step, lang, worker == "claude", ev.get("needs"), seed=ep.name, niche=meta.get("niche") if isinstance(meta, dict) else None, plan=plan, variety_plan=variety.load_plan(ep), sound=sound), judge_rules.for_maker(result["fixes"], result.get("right")) or result["fixes"])
        earlier = judge_rules.earlier_rows(result["fixes"]) or earlier   # (a round that failed on machine rows keeps the list) asked again by name in the next round: gone, still or unsure (SZ07)
        if who in WORKERS:   # the side that wrote the fix (a backup swap) is now this step's worker
            worker = who
            writers.append(who)
        rnd += 1


def settled(result: dict, talked: list[dict]) -> dict:
    """The findings after the talk with the maker: what is proven right goes to the notes; a verdict that rested on nothing else is a pass."""
    right = [f for f in talked if str(f.get("talk", "")).startswith("meant") and "unclear" not in f["talk"]]
    left = [f for f in talked if f not in right]
    return dict(result, fixes=left, notes=list(result.get("notes") or []) + right, verdict="pass" if right and not left else result["verdict"])


def worker_since(before: dict) -> str:
    """Who wrote through pipeline.brain since the snapshot `before` (a copy of brain.USED taken before the call): "free" when a free model
    answered (brain's hidden hand-over to the free side included), else "claude". For callers that write a step through brain, not write_step."""
    from pipeline import brain

    return "free" if brain.USED.get("free", 0) > before.get("free", 0) else "claude"


def _with_work(work: str, runner, ep: Path, stage: str):
    """Run the machine rules with SZ_WORK=free for free-model work (stagecheck reads it: the tighter hand limits)."""
    old = os.environ.get("SZ_WORK")
    try:
        if work == "free":
            os.environ["SZ_WORK"] = "free"
        else:
            os.environ.pop("SZ_WORK", None)
        return runner(ep, stage)
    finally:
        if old is None:
            os.environ.pop("SZ_WORK", None)
        else:
            os.environ["SZ_WORK"] = old


# ───────────────────────── a library model's pass (sz/ours/models/MODELS.md) ─────────────────────────
HELD_POLY, BIG_POLY, ROOM_POLY = 25_000, 150_000, 30_000   # triangle budgets: a hand-held hero prop, a vehicle or building, and what every room past the second one adds
SIZE_TOL = .03                          # measured size against the entry's target_m (real metres x scale), per axis
GRIP_KINDS = ("round", "sides", "handle", "neck")
DOOR_PART = {"class40": "class40", "br_handlamp": "lamp", "gpo_mailbag": "bag"}   # ?part= of the door-open test film (sz/ours/tests/door_test)
WALK_PART = {"class40": "class40walk"}   # its full-model walk is a film of its own; the lamp's and the bag's door-open film is their walk
DOOR_STAGES = ("rough", "mid", "final")
RAIL_RELEASE = (4.2, 4.3, 4.4)  # between the last grip crop and the walk


def load_json(p: Path):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def held(e: dict) -> bool:
    return bool(e.get("held")) or float((e.get("tags") or {}).get("scale") or 1) > 1


def spec_check(e: dict, probe: dict, angles: int = 0) -> dict:
    """The builder's spec check of one round: >= 3 angles rendered, the measured size within SIZE_TOL of target_m, the triangle
    budget, complete tags, and for a held model its grip points (a 'handle' or 'neck' grip needs a part named handle)."""
    rows, t = [], e.get("tags") or {}
    add = lambda rule, ok, detail: rows.append({"rule": rule, "ok": bool(ok), "detail": detail})
    add("angles", angles >= 3, f"{angles} angles rendered (3 at least)")
    miss = [k for k in ("kind", "power", "era", "region", "scale") if t.get(k) in (None, "", [])]
    add("tags", not miss and len(t.get("era") or []) == 2 and t["era"][0] <= t["era"][1], f"missing {miss}" if miss else f"{t}")
    tgt, size = e.get("target_m"), probe.get("size") or []
    if tgt and len(size) == 3:
        off = [abs(a - b) / b for a, b in zip(size, tgt)]
        add("size", max(off) <= SIZE_TOL, f"measured {size} m vs target {tgt} (worst {max(off):.1%}, tolerance {SIZE_TOL:.0%})")
    else:
        add("size", False, "no target_m in the entry or no measured size")
    budget = HELD_POLY if held(e) else BIG_POLY + ROOM_POLY * max(0, len(probe.get("sections") or []) - 2)
    add("poly", 0 < int(probe.get("triangles") or 0) <= budget, f"{probe.get('triangles')} triangles (budget {budget})")
    if probe.get("opens"):   # MODEL_STANDARD.md section 0: every part that works says how the real one moves, how far, and where that is known from
        dumb = [o.get("name") for o in probe["opens"] if not (o.get("motion") and o.get("limits") and o.get("source"))]
        add("motions", not dumb, f"{len(probe['opens'])} parts work, {len(dumb)} without motion, limits or source" + (f": {dumb[:8]}" if dumb else ""))
    gs = probe.get("grips") or []
    if held(e):
        bad = [g for g in gs if g.get("kind") not in GRIP_KINDS]
        need_h = any(g.get("kind") in ("handle", "neck") for g in gs)
        add("grips", gs and not bad and (not need_h or probe.get("handles")), f"{len(gs)} grip points {[g.get('kind') for g in gs]}" + (", part named handle present" if need_h and probe.get("handles") else ""))
    else:
        add("grips", True, f"{len(gs)} grip points (not hand-held)")
    return {"ok": all(r["ok"] for r in rows), "rows": rows, "angles": angles, "size": size, "triangles": probe.get("triangles")}


def module_files(p: Path) -> list[Path]:
    """The module and every module of ours it imports statically (a model may be split over files: a change in any of them is a change of the model)."""
    out, todo = [], [Path(p)]
    while todo:
        f = todo.pop(0)
        if f in out or not f.exists():
            continue
        out.append(f)
        for m in re.finditer(r"""^\s*(?:import|export)\b[^'"\n]*['"](\.{1,2}/[^'"?]+\.js)['"]""", f.read_text(encoding="utf-8"), re.MULTILINE):
            todo.append((f.parent / m.group(1)).resolve())
    return out


def files_sha(files: list[Path]) -> str:
    """Content hash, line endings normalised (a Windows checkout has CRLF, the runners LF: the same files)."""
    return hashlib.sha256(b"".join(f.read_bytes().replace(b"\r\n", b"\n") for f in files)).hexdigest()[:16] if files else "missing"


def module_sha(e: dict) -> str:
    return files_sha(module_files(ROOT / e["module"]))


def door_film_sha(mid: str) -> str:
    """The files of sz/ours that make this model's door-open test film (a changed film is a new test)."""
    d = ROOT / "sz" / "ours"
    names = ["lib/walk.js", *(["tests/door_test/film.js", "lib/boarding.js", "lib/boot_depth.js"] if DOOR_PART.get(mid) == "class40" else ["tests/door_test/film_props.js"])]
    return files_sha([d / n for n in names if (d / n).exists()])


def hands_sha(mid: str) -> str:
    """The hands proof's content hash: every passing stage-fixture mode's grips.json and crops ("none" without a hands proof). The
    fixture can change while the module does not: a pass is for the crops the judge saw."""
    h, n = hashlib.sha256(), 0
    for gj in sorted((MODELS / "proof" / mid / "hands").glob("*/grips.json")):
        if not (load_json(gj) or {}).get("stagecheck_pass"):
            continue
        for f in [gj, *sorted(gj.parent.glob("g*.jpg"))]:
            h.update(f.name.encode() + b"\0" + f.read_bytes().replace(b"\r\n", b"\n"))
            n += 1
    return h.hexdigest()[:16] if n else "none"


def rounds_of(mid: str) -> dict:
    """proof/<id>/rounds.md: '## r<n>' sections, each the defects the builder saw on that round's sheet and what it changed."""
    text = (MODELS / "proof" / mid / "rounds.md").read_text(encoding="utf-8") if (MODELS / "proof" / mid / "rounds.md").exists() else ""
    return {int(m.group(1)): m.group(2).strip() for m in re.finditer(r"^## r(\d+)\b[^\n]*\n(.*?)(?=^## r\d|\Z)", text, re.MULTILINE | re.DOTALL)}


def scale_text(e: dict) -> str:
    """The module's size against the real thing, in words the judge can hold a size note against."""
    k, size = (e.get("tags") or {}).get("scale") or 1.0, " x ".join(f"{v:.2f}" for v in e.get("size_m") or e.get("target_m") or [])
    return f"drawn {size} m: " + ("the real size" if k == 1 else f"already {k:g} times the real size (the style's size for a held hero prop is 1.3-1.5 times)")


def holds_text(holds: list[dict] | None) -> str:
    """stagecheck's own measure of every declared hold: which hand is on which part, from when to when, and how far the palm is off it."""
    side = {"L": "left", "R": "right"}
    return "; ".join(f"{h['who']}'s {side.get(h['hand'], h['hand'])} hand on '{h['part']}' {h['t0']:.2f}-{h['t1']:.2f} s, palm at most {h['off_mm']} mm off it" for h in holds or [])


def last_round(mid: str) -> int:
    return max(rounds_of(mid) or {0: ""})


def glb_triangles(path: Path) -> int | None:
    """Triangles drawn by a binary glTF (every node's mesh, triangle primitives), read from its JSON chunk; None = not a GLB."""
    import struct

    b = Path(path).read_bytes()
    if b[:4] != b"glTF" or len(b) < 20:
        return None
    j = json.loads(b[20:20 + struct.unpack("<I", b[12:16])[0]])
    acc = j.get("accessors") or []
    per = [sum((acc[p["indices"]]["count"] if "indices" in p else acc[p["attributes"]["POSITION"]]["count"]) // 3
               for p in m.get("primitives") or [] if p.get("mode", 4) == 4) for m in j.get("meshes") or []]
    return sum(per[n["mesh"]] for n in j.get("nodes") or [] if "mesh" in n)


def model_rows(mid: str) -> list[dict]:
    """The machine rows of a library model (deterministic): tags, source + licence, >= 3 inspect-fix rounds each with a sheet of
    >= 3 angles and a written defect list, the last round's spec check, the hands proof of a held model (the stage fixture with the
    model in a hand passes stagecheck, grip crops exist), the director's pass on the current module, the saved GLB."""
    e = next((x for x in library() if x["id"] == mid), None)
    if e is None:
        return [{"rule": "entry", "ok": False, "detail": f"{mid} is not in sz/ours/models/INDEX.json"}]
    pf, rows = MODELS / "proof" / mid, []
    add = lambda rule, ok, detail: rows.append({"rule": rule, "ok": bool(ok), "detail": detail})
    t = e.get("tags") or {}
    add("tags", all(t.get(k) not in (None, "", []) for k in ("kind", "power", "era", "region", "scale")), str(t))
    add("source", bool(e.get("source")) and bool(e.get("licence")), f"{e.get('source')} / {e.get('licence')}")
    from pipeline import model_spares

    if model_spares.big(e):
        stuck = model_spares.problems(e, library())
        add("items", not stuck, "; ".join(stuck[:12]) or f"all {len(e['items'])} things in it are library models of their own")
    rd = rounds_of(mid)
    good = []
    for n, txt in sorted(rd.items()):
        sp = load_json(pf / f"r{n}" / "spec.json") or load_json(pf / f"r{n}" / "round.json") or {}
        if (pf / f"r{n}" / "sheet.jpg").exists() and int(sp.get("angles") or 0) >= 3 and re.search(r"(?im)^\s*-?\s*defects?\b[^:\n]*:", txt):
            good.append(n)
    add("rounds", len(good) >= 3, f"rounds with a sheet of >= 3 angles and a defect list: {good} (3 at least)")
    last = max(rd) if rd else 0
    sp = load_json(pf / f"r{last}" / "spec.json")
    add("spec", bool(sp and sp.get("ok")), f"r{last}: " + ("; ".join(f"{r['rule']} {'ok' if r['ok'] else 'FAIL'}" for r in sp["rows"]) if sp else "no spec check (model_lib.py round)"))
    pr = load_json(pf / f"r{last}" / "probe.json") or {}
    if held(e) or pr.get("grips"):   # a hand-held model, and a vehicle that gives a figure something to hold (grab rails)
        hs = [load_json(f) or {} for f in sorted((pf / "hands").glob("*/grips.json"))]
        ok = [h for h in hs if h.get("stagecheck_pass") and h.get("grips") and h.get("module_sha", module_sha(e)) == module_sha(e)]   # crops of an older module prove nothing
        add("hands", bool(ok), f"fixture modes that pass stagecheck with grip crops: {[h.get('mode') for h in ok]}")
    if pr.get("opens"):   # what opens is tested: opencheck on this module, and the door-open test film passed at every stage
        op = load_json(pf / "open.json") or {}
        now = (module_sha(e), door_film_sha(mid))
        st = {s: load_json(pf / "door" / s / "director.json") or {} for s in DOOR_STAGES}
        good = [s for s in DOOR_STAGES if st[s].get("verdict") == "pass" and (st[s].get("module_sha"), st[s].get("film_sha")) == now]
        add("opens", op.get("ok") and op.get("module_sha") == now[0] and len(good) == len(DOOR_STAGES),
            f"{len(pr['opens'])} openings; opencheck {'pass' if op.get('ok') else 'not passed'} on module {op.get('module_sha')} (now {now[0]}); the door-open test film passed at: {', '.join(good) or 'no stage'}")
    v = load_json(pf / "director.json")
    hs = hands_sha(mid)
    add("director", bool(v and v.get("verdict") == "pass" and v.get("module_sha") == module_sha(e) and v.get("hands_sha", "none") == hs),
        f"{(v or {}).get('verdict', 'not run')} ({(v or {}).get('judge', '')}) on module {(v or {}).get('module_sha')} / hands {(v or {}).get('hands_sha', 'none')}, now {module_sha(e)} / {hs}")
    gf = ROOT / str(e.get("glb") or "")
    gt = glb_triangles(gf) if e.get("glb") and gf.is_file() else None
    add("saved", gt is not None and e.get("poly") == pr.get("triangles") == gt,
        f"GLB {e.get('glb')}: {gt} triangles in the file, poly {e.get('poly')} in the entry (last round measured {pr.get('triangles')})")
    return rows


def model_questions(e: dict) -> list[str]:
    from pipeline import model_keywords, model_spares

    t = e.get("tags") or {}
    era = t.get("era") or ["?", "?"]
    return [(f"Is this exactly a {e.get('type') or t.get('kind')} ({t.get('kind')}, power {t.get('power')}, era {era[0]}-{era[1]}, region {t.get('region')})? "
             "Name every feature that belongs to another type, era or region."),
            f"Does any part float, pass through another part, show a hole or a seam, or look unfinished? Say where. {OPEN_Q}",
            "Is it the right size for what it is (real metres; a held hero prop 1.3-1.5x real size)? Use the figure where one stands beside it.",
            "Does it sit in the look_pack's world (clean PBR, bevelled edges that catch the light, readable shapes, not a stack of raw primitives)?", *model_keywords.questions(e), *model_spares.questions(e, library())]      # only the keywords its maker picked


# an open frame is not a hole (owner, 16 Dec 2026: grass seen through class40's bogie frame is the other side of the train); a torn solid part is
OPEN_Q = ("For every see-through gap decide by the checklist's OPEN OR BROKEN: a real open part of the design (background through it, clean edges, as on the real type) is right; "
          "a missing face, hole or tear in a solid part is a failure.")
SIDE_Q = ("side_by_side.jpg shows the engine's own closest model (labelled PACK) beside ours (OURS). Another type, so do not compare type or colour: does ours look as "
          "well made (shapes, bevels, materials, inside)? Name what is clearly worse.")


def door_questions(e: dict, stage: str) -> list[str]:
    what = {"rough": "half-size stills of the test film", "mid": "full-size stills and a strip every half second", "final": "the rendered film: strips at 4 frames a second and full frames"}[stage]
    who = ("a figure climbs in: 1.0-1.6 s both hands on the grab rails, then the left hand holds on while the right reaches for the door's own pull handle (not the rail) and pushes it in "
           "(1.9-2.4 s), from 2.8 s both rails again, the fists running up them, "
           "At 4.2, 4.3 and 4.4 s trace both wrists through the release. Do the hands leave the rails near hip height, drop past the thighs with backs outward, "
           "and stay connected without crossing the cab wall? Distinguish temporary occlusion by the doorway from clipping. Flag uncertainty if the view cannot resolve it. "
           "8 s the right hand on the power lever; PACKET.grips holds the crops") if DOOR_PART.get(e["id"]) == "class40" else "it is opened by itself on purpose, to show the mechanism: no hand is expected"
    out = [f"DOOR-OPEN TEST of one library model, stage {stage} ({what}); {who}. Does the part open, and does it turn about its hinge (a soft mouth: widen by its cloth), not slide, shrink or vanish?",
           "Open, is there a real inside (named things with their own shape at different depths), not an empty shell, a flat picture or a black hole? Name what you see inside.",
           f"Is there any hole, see-through wall, back of a face, or a part passing through another, shut or while it moves? {OPEN_Q}",
           "Does the picture read: the opening and the inside are lit, in focus and not hidden?", SIDE_Q]
    return out if DOOR_PART.get(e["id"]) == "class40" else out[:4] + walk_questions(e, stage)[1:]


def walk_questions(e: dict, stage: str) -> list[str]:
    """The full-model test (MODEL_STANDARD.md sections 0 and 7): the camera goes through every room, every part that works does so."""
    return [(f"FULL-MODEL WALK of one library model, stage {stage}: one camera goes through every room of the model and round the outside, and every door, lid, lever, switch, valve and wheel works by "
             "itself as the camera comes to it, on purpose: no hand and no figure is expected, and parts stay open behind the camera. The walk is cut into legs. A machine check has measured that the camera "
             "touches nothing. Is every room a real one (walls, floor, ceiling and things with their own shape), with no empty shell, no bare box and no black hole?"),
            "PACKET.lines 'motions' lists how each part moves, how far and where that is known from (A = assumed). A machine check has measured every pivot and travel. In the motion_pairs sheets each kind of part is shown twice from one camera, at rest (left) and moved (right): is any of them wrong for the real type (a hinged thing that slides, a part that cannot move there)?",
            f"Is there any hole, see-through wall, back of a face, flat picture that stands in for a part, floating part, or a part passing through another? {OPEN_Q}", SIDE_Q]


def motions_text(opens: list[dict]) -> str:
    """One line per kind of part that works: 'cab door (x4): swing, 0-84 degrees, M'."""
    seen: dict[tuple, int] = {}
    for o in opens or []:
        lim = " ".join(f"{v[0]}-{v[1]} {k}" if isinstance(v, list) else f"{k}: no end" for k, v in (o.get("limits") or {}).items())
        key = (re.sub(r"\s+\d?[RLab]?$", "", str(o.get("name"))), str(o.get("motion")), lim, str(o.get("source")))
        seen[key] = seen.get(key, 0) + 1
    return "; ".join(f"{n}{f' (x{c})' if c > 1 else ''}: {m}, {lim}, {src}" for (n, m, lim, src), c in seen.items())


def model_pass(mid: str, claude=ask_claude, free=ask_free, quality=None) -> dict:
    """The director's pass on a library model: the machine rows (model_rows, without the two that need this pass), then Claude on
    the last round's angles and every grip crop of the hands proof (the strict free judge when Claude cannot answer). The verdict
    goes to proof/<id>/director.json, stamped with the module's hash (a changed module needs a new pass)."""
    e = next(x for x in library() if x["id"] == mid)
    pf = MODELS / "proof" / mid
    rows = [r for r in model_rows(mid) if r["rule"] not in ("director", "saved")]
    fixes = [{"kind": f"model-rule:{r['rule']}", "what": r["detail"][:300], "where": f"proof/{mid}", "fix": f"make the '{r['rule']}' row pass (sz/ours/models/MODELS.md)"} for r in rows if not r["ok"]]
    if (MODELS / "glb" / f"{mid}.glb").exists():
        fixes += judge_rules.hole_fixes(judge_rules.mesh_holes(judge_rules.glb_parts(MODELS / "glb" / f"{mid}.glb"), (e.get("tags") or {}).get("open") or ()))
    machine = {"verdict": "pass" if not fixes else "fix", "fixes": _sorted(fixes), "strict": False}
    last = last_round(mid)
    files = [str(p.resolve()) for p in sorted((pf / f"r{last}").glob("t*.jpg"))]
    grips = []
    for gj in sorted((pf / "hands").glob("*/grips.json")):
        h = load_json(gj) or {}
        if h.get("stagecheck_pass"):
            # an id of its own per camera: "g02" of four cameras was one answer for four pictures
            grips += [{**g, "id": f"{gj.parent.name}-{Path(g['file']).name.split('_')[0]}", "file": str((ROOT / g["file"]).resolve())} for g in h.get("grips") or []]
    hs, questions = hands_sha(mid), model_questions(e)
    if (pf / "side_by_side.jpg").exists():
        files.append(str((pf / "side_by_side.jpg").resolve()))
        questions.append(SIDE_Q)
    packet = {"episode": mid, "step": "model", "stage": None, "gaps": True, "film_sha": module_sha(e) + ("" if hs == "none" else "+" + hs), "files": files, "grips": grips,
              "style_refs": [str(p) for p in sorted(LOOK_PACK.glob("film_*.jpg"))[:2]], "needs": e.get("needs"),
              "lines": [{"id": "scale", "text": scale_text(e), "note": "how big the module is drawn against the real thing"}, {"id": "facts", "text": e.get("facts") or "", "note": "what the sources say; [A] = assumed, not in a source"}],
              "questions": questions, "machine": {"verdict": machine["verdict"], "fixes": machine["fixes"]}}
    res = judge(dress(packet, pf / "judge"), machine, claude=claude, free=free, store=pf / "judge" / "answers.jsonl")
    from pipeline import judge_quality

    if quality is None:      # is it built as well as the pack's own models? asked blind, beside their renders (Opus, two calls)
        def quality(pics):
            return judge_quality.check(pics, bool(e.get("place")))      # INDEX.json "place": true = a shop, room or street
    level = quality([f for f in files if Path(f).name != "side_by_side.jpg"]) if res["verdict"] == "pass" else None      # two more calls: only for a model that is right in everything else
    # An adviser, never a gate (hard set, 25 Dec: it refused 9 of 26 good models): what it says is kept beside the verdict for the builder and the owner's eye.
    advice = judge_quality.fixes(level) if level is not None and not level["ok"] else []
    out = {"id": mid, "quality": level, "advice": advice, "module_sha": module_sha(e), "hands_sha": hs, "verdict": res["verdict"], "judge": res.get("judge"), "fixes": res["fixes"],
           "answer": res.get("answer"), "files": [Path(f).name for f in files], "grips": len(grips)}
    pf.mkdir(parents=True, exist_ok=True)
    (pf / "director.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return out


def pairs_line(d: Path, pre: str = "") -> list[dict]:
    """The packet line that says which part and moment each cell of the motion_pairs sheets shows. It is part of the judging's input
    (input_key): a cell aimed at another part or moment is judged anew, a plain re-render of the same cells is not."""
    rows = load_json(d / f"{pre}motion_pairs.json")
    return [{"id": "pairs", "text": "; ".join(f"{kind} = {name} at {t} s" for kind, name, t in rows), "note": "what the cells of the motion_pairs sheets show, in reading order"}] if rows else []


def door_pass(mid: str, stage: str, claude=ask_claude, free=ask_free) -> dict:
    """The director's check of one stage of a model's door-open test (sz/ours/MODEL_STANDARD.md section 7), on the evidence of `model_lib.py door
    <id> <stage>`: opencheck and stagecheck pass, the stage before it passed on the same module and film, then the judge on the pictures.
    -> proof/<id>/door/<stage>/director.json"""
    e = next(x for x in library() if x["id"] == mid)
    pf = MODELS / "proof" / mid
    d, now = pf / "door" / stage, {"module_sha": module_sha(e), "film_sha": door_film_sha(mid)}
    ev, fixes = load_json(d / "evidence.json") or {}, []
    bad = lambda rule, what, fix: fixes.append({"kind": f"door:{rule}", "what": what, "where": f"proof/{mid}/door/{stage}", "fix": fix})
    if {k: ev.get(k) for k in now} != now:
        bad("evidence", f"the evidence is for {ev.get('module_sha')}/{ev.get('film_sha')}, now {now['module_sha']}/{now['film_sha']}", f"model_lib.py door {mid} {stage}")
    for k in ("opencheck", "walkcheck", "stagecheck"):
        if not ev.get(k):
            bad(k, f"{k} did not pass", "fix the named rows, then run the stage again")
    i = DOOR_STAGES.index(stage)
    if i:
        prev = load_json(pf / "door" / DOOR_STAGES[i - 1] / "director.json") or {}
        if prev.get("verdict") != "pass" or {k: prev.get(k) for k in now} != now:
            bad("skipped", f"the stage before it ({DOOR_STAGES[i - 1]}) has no pass on this module and film", "walk the stages in order")
    for k in ("film", "walk_film") if stage == "final" and mid in WALK_PART else ("film",) if stage == "final" else ():
        f = ev.get(k) or {}
        if not f.get("expect") or abs(float(f.get("seconds") or 0) - float(f["expect"])) > .25:
            bad("film", f"the rendered {k.replace('_', ' ')} is {f.get('seconds')} s long ({f.get('expect')} expected)", "render the whole film")
    machine = {"verdict": "pass" if not fixes else "fix", "fixes": _sorted(fixes), "strict": False}
    files = [str((d / f).resolve()) for f in ev.get("files") or [] if (d / f).exists()]
    if (pf / "side_by_side.jpg").exists():
        files.append(str((pf / "side_by_side.jpg").resolve()))
    figure = DOOR_PART[mid] == "class40"   # the climb: its grip crops are judged too; the others open by themselves
    hp = load_json(pf / "hands" / "climb" / "grips.json") or {}
    fresh = {k: hp.get(k) for k in now} == now and hp.get("stagecheck_pass")   # crops of another module or film prove nothing about this one
    grips = [{**g, "file": str((ROOT / g["file"]).resolve())} for g in hp.get("grips") or []] if figure and fresh else []
    crops = hashlib.sha256(b"".join(Path(g["file"]).read_bytes() for g in grips if Path(g["file"]).is_file())).hexdigest()[:8] if grips else ""   # a pass is for the crops the judge saw
    if figure:
        if not grips or any(not Path(g["file"]).is_file() or not Path(g["file"]).stat().st_size for g in grips):
            bad("hands", "missing climb grip evidence on this module and film", f"model_lib.py hands {mid} climb")
        # Keep these frames within the eight-image limit after the grip sheet
        # and sight check. The normal grip crops stop before the hands open.
        release = [(d / f"t{t:05.2f}.jpg").resolve() for t in RAIL_RELEASE]
        missing = [f.name for f in release if str(f) not in files or not f.is_file() or not f.stat().st_size]
        if missing:
            bad("release", "missing rail release frames: " + ", ".join(missing), f"model_lib.py door {mid} {stage}")
        else:
            first = [str(f) for f in release]
            files = first + [f for f in files if f not in first]
            crops += "+" + files_sha(release)
        if fixes:
            machine = {"verdict": "fix", "fixes": _sorted(fixes), "strict": False}
    packet = {"episode": mid, "step": "model", "notes": "hands" if figure else "no-hands", "stage": None, "film_sha": f"{now['module_sha']}+{now['film_sha']}+{stage}" + (f"+{crops}" if crops else ""), "files": files, "grips": grips,
              "style_refs": [str(p) for p in sorted(LOOK_PACK.glob("film_*.jpg"))[:2]], "needs": e.get("needs"),
              "lines": [{"id": "scale", "text": scale_text(e), "note": "how big the module is drawn against the real thing"}, {"id": "facts", "text": e.get("facts") or "", "note": "what the sources say; [A] = assumed, not in a source"},
                        {"id": "motions", "text": motions_text((load_json(pf / "open.json") or {}).get("opens")), "note": "how each part that works moves; the letter is the source that the real type has this part and works it so, the degrees and metres are assumed"}],
              "questions": door_questions(e, stage), "machine": {"verdict": machine["verdict"], "fixes": machine["fixes"]}}
    if ev.get("holds"):
        packet["lines"].append({"id": "holds", "text": holds_text(ev["holds"]), "note": "measured on the film by stagecheck: between two holds the hand is opening, moving or closing. It says when a hand is on a part, not that the grip looks right: that is for the pictures"})
    if mid not in WALK_PART:
        packet["lines"] += pairs_line(d)
    ask = lambda pk: judge(dress(pk, pf / "judge"), machine, claude=claude, free=free, store=pf / "judge" / "answers.jsonl")
    walk = None
    if fixes:   # a failed machine row is never sent to a judge
        res = {"verdict": "fix", "judge": "machine", "fixes": machine["fixes"], "answer": None}
    else:
        res = ask(packet)
        if mid in WALK_PART and res["verdict"] == "pass":   # the second film: the walk through the whole model, its own judging
            wf = [str((d / f).resolve()) for f in ev.get("walk_files") or [] if (d / f).exists()]
            walk = ask({**packet, "notes": "no-hands", "film_sha": packet["film_sha"] + "+walk", "grips": [], "questions": walk_questions(e, stage), "lines": packet["lines"] + pairs_line(d, "walk_"), "files": wf + [f for f in files if f.endswith("side_by_side.jpg")]})
            res = {**res, "verdict": walk["verdict"], "fixes": res["fixes"] + walk["fixes"]}
    out = {"id": mid, "stage": stage, **now, "verdict": res["verdict"], "judge": res.get("judge"), "fixes": res["fixes"], "answer": res.get("answer"), "files": [Path(f).name for f in files]}
    if walk:
        out["walk"] = {"verdict": walk["verdict"], "judge": walk.get("judge"), "answer": walk.get("answer"), "files": ev.get("walk_files")}
    d.mkdir(parents=True, exist_ok=True)
    (d / "director.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return out


def main(argv=None) -> int:
    """`python -m pipeline.director packet <packet.json>`: SZ_CHECKER_CMD for sz_rules review (Claude, then the strict free
    judge; prints the answer JSON). `... may-post <episode>`: exit 0 only when posting is allowed. `... run <episode> <step>`:
    one step with its machine rules and judge (no maker: the verdict and its named fixes are written to qc/); a rough and a mid are read once.
    `... words <episode>`: the script's words alone, before any voice line is made (exit 0 = make the voice now, then `run <episode> script`).
    `... repairs <episode>`: the repaired film without drawing it: machine rules, then the named faults on stills; a pass opens Gate B. `... model <id>`: the
    director's pass on a library model (sz/ours/models/MODELS.md) -> sz/ours/models/proof/<id>/director.json. `... door <id> rough|mid|final`:
    the director's check of one stage of the model's door-open test film (evidence: model_lib.py door) -> proof/<id>/door/<stage>/director.json."""
    argv = list(sys.argv[1:] if argv is None else argv)
    if len(argv) == 2 and argv[0] == "packet":
        pk = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
        step = {v: k for k, v in CHECKER_STAGE.items()}.get(pk.get("stage"), "rough")
        res = judge(dress(dict(pk, step=step), Path(argv[1]).parent), {"verdict": "pass", "fixes": [], "strict": False}, store=Path(argv[1]).with_name("answers.jsonl"))
        ans = dict(res.get("answer") or {})
        ans.update(film_sha=pk.get("film_sha"), judge=res["judge"], verdict=res["verdict"], **{"pass": res["verdict"] == "pass"})
        ans["findings"] = [{"severity": sev, "time": f.get("where", ""), "what": f.get("what", ""), "fix": f.get("fix", "")}
                           for sev, rows in (("blocking", res["fixes"]), ("note", res.get("notes") or [])) for f in rows]
        print(json.dumps(ans, ensure_ascii=False))
        return 0
    if len(argv) == 2 and argv[0] == "may-post":
        ok, why = may_post(Path(argv[1]))
        print(why)
        return 0 if ok else 1
    if len(argv) == 2 and argv[0] == "model":   # the director's pass on a library model (sz/ours/models/MODELS.md)
        res = model_pass(argv[1], claude=ask_claude)
        print(json.dumps({k: res.get(k) for k in ("id", "verdict", "judge", "fixes")}, ensure_ascii=False, indent=1))
        return 0 if res["verdict"] == "pass" else 1
    if len(argv) == 3 and argv[0] == "door" and argv[1] in DOOR_PART and argv[2] in DOOR_STAGES:   # one stage of a model's door-open test
        res = door_pass(argv[1], argv[2], claude=ask_claude)
        print(json.dumps({k: res.get(k) for k in ("id", "stage", "verdict", "judge", "fixes")}, ensure_ascii=False, indent=1))
        return 0 if res["verdict"] == "pass" else 1
    if len(argv) == 2 and argv[0] == "repairs":
        res = repairs(Path(argv[1]))
        print(json.dumps({k: res.get(k) for k in ("verdict", "judge", "fixes")}, ensure_ascii=False, indent=1))
        return 0 if res["verdict"] == "pass" else 1
    if len(argv) == 2 and argv[0] == "words":
        start_video(Path(argv[1]))
        res = run_step(Path(argv[1]), "script", words=True)
        print(json.dumps({k: res.get(k) for k in ("verdict", "judge", "fixes", "advice")}, ensure_ascii=False, indent=1))
        return 0 if res["verdict"] == "pass" else 1
    if len(argv) in (3, 4) and argv[0] == "run" and argv[2] in STEPS and (len(argv) == 3 or argv[3] in WORKERS):
        if argv[2] == "script":
            start_video(Path(argv[1]))
        res = run_step(Path(argv[1]), argv[2], worker=argv[3] if len(argv) == 4 else None)
        print(json.dumps({k: res.get(k) for k in ("verdict", "judge", "round", "fixes")}, ensure_ascii=False, indent=1))
        return 0 if res["verdict"] == "pass" else 1
    print(main.__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
