"""THE video engine: the animated-shorts-kit skill (.claude/skills/animated-shorts-kit), run on GitHub Actions.

The kit's method, automated (references/01_WORKFLOW.md, 05_AGENT_TEAM.md, 06_CHECKS.md):
  1. timeline.ts from the real voice (exact TTS word timings, no speech recognition)
  2. DIRECTOR: a model writes the shot plan (references/09_PLAN_FORMAT.md); plan.py compiles it onto the kit engine
  3. CHECKS: plan problems + the kit's hard gates; failures go back to the director (repair rounds). No render until 0.
  4. WATCH + JUDGE: render a preview, contact sheets every 0.5 s (sheet.py), a judge scores it; one fix round; the
     version with the higher overall score wins (numbers, not opinions). Every version is kept in <work>/versions/.
  5. Final 1080x1920 render, sound mix (sound.py), done. On GitHub both renders are split across parallel jobs (farm.py).
Any exception -> produce.py makes that Short with the emergency 2D engine (toon2d).
"""

import base64
import importlib.util
import json
import os
import re
import shutil
import sys
from pathlib import Path

from . import blender_render, brain, branding, casting, farm, freellm, sound
from .common import DATA, KIT, log, run

# every mistake already made on this channel: the director reads it first, the judge checks it first
MISTAKES = KIT / "references" / "11_MISTAKES.md"

CODE = KIT / "code"
TOOLS = CODE / "src" / "engine" / "tools"
FPS = 30


def _plan_module():
    spec = importlib.util.spec_from_file_location("kit_plan", TOOLS / "plan.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


planc = _plan_module()


# ---------------------------------------------------------------- 1. timeline
def caption_timeline(script, timeline):
    """the voice timeline with the words the screen shows: for Hindi the Roman Hinglish "caption" of each line laid on
    that line's voice timings (1:1 when the counts match, else spread by word length); otherwise unchanged."""
    out = []
    for sc, line in zip(script["scenes"], timeline):
        tts = [(w["word"], w["start"], w["end"]) for w in line["words"]]
        cap, words = (sc.get("caption") or "").split(), []
        if not cap or not tts:
            words = tts
        elif len(cap) == len(tts):
            words = [(c, s, e) for c, (_, s, e) in zip(cap, tts)]
        else:
            a, b = tts[0][1], tts[-1][2]
            tot, t = sum(len(c) + 1 for c in cap), a
            for c in cap:
                d = (b - a) * (len(c) + 1) / tot
                words.append((c, t, t + d * 0.9))
                t += d
        out.append({**line, "words": [{"word": w, "start": round(s, 3), "end": round(e, 3)} for w, s, e in words]})
    return out


def caption_words(script, timeline):
    """flat [{w, s, e}] for the kit's words.json"""
    return [{"w": w["word"], "s": w["start"], "e": w["end"]} for line in caption_timeline(script, timeline) for w in line["words"]]


def setup_video(vid, script, timeline, voice_wav):
    """src/videos/<vid>/timeline.ts from the voice. -> video dir. The picture ends 0.4 s after the last word (kit: 0.1-0.5)."""
    vdir = CODE / "src" / "videos" / vid
    shutil.rmtree(vdir, ignore_errors=True)
    vdir.mkdir(parents=True)
    if len(timeline) != len(script["scenes"]):
        raise RuntimeError(f"voice has {len(timeline)} lines, script {len(script['scenes'])}")
    words = caption_words(script, timeline)
    (vdir / "words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    (vdir / "script.txt").write_text(
        "\n".join(f"[{planc.beat_name(i)}] {sc.get('caption') or sc['line']}" for i, sc in enumerate(script["scenes"])), encoding="utf-8"
    )
    end = words[-1]["e"] + 0.4
    run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            str(voice_wav),
            "-af",
            f"apad=whole_dur={end}",
            "-t",
            f"{end:.3f}",
            "-ar",
            "48000",
            "-ac",
            "1",
            str(vdir / "voice.wav"),
        ]
    )
    run([sys.executable, str(TOOLS / "timeline.py"), str(vdir / "script.txt"), str(vdir / "words.json"), str(vdir / "voice.wav"), str(vdir / "timeline.ts")])
    return vdir


def beat_table(script, beats):
    rows = []
    for i, (sc, b) in enumerate(zip(script["scenes"], beats)):
        rows.append(
            f"beat {i + 1} ({b['start']:.1f}-{b['end']:.1f} s, {b['end'] - b['start']:.1f} s)\n  says: {sc['line']}\n"
            f"  words: {' '.join(w[0] for w in b['words'])}\n  show: {sc.get('visual', '')}"
        )
    return "\n".join(rows)


# ---------------------------------------------------------------- 2. director
def _section(path, heading):
    """one '## heading' section of a reference file (the skill stays the single source of the rules)"""
    text = (KIT / path).read_text(encoding="utf-8")
    m = re.search(r"^## " + re.escape(heading) + r".*?$(.*?)(?=^## |\Z)", text, re.DOTALL | re.MULTILINE)
    return m.group(1).strip() if m else ""


def _short(what, n=75):
    """a spot's description cut at a comma so the brief stays small (the full text is in places.json / spots.json)"""
    return what if len(what) <= n else what[: what.rfind(",", 0, n)] if "," in what[:n] else what[:n]


def world_spots(lang):
    """the spots a video in this language may use: its own world's places + every spot where.json sends its words to.
    Hindi = the Indian sets; any other language = the English town + English places."""
    w = "hi" if lang == "hi" else "en"
    named = {s for e in planc.WHERE["places"] for s in e[w]}
    return [k for k in planc.SPOTS if k in named or (planc._world_of(k) in (w, "both"))]


# the reference-blueprint rules a shot plan controls (camera, edits, framing, world); the rest are render/judge rules.
# R9 (constant fast camera motion) is left out on purpose: the channel spec is calm, steady motion.
DIRECTOR_RULES = ("R4", "R5", "R11", "R20", "R22", "R24", "R34", "R35")  # brief stays < 40k chars


def blueprint_rules():
    """DIRECTOR_RULES lines from references/13_REFERENCE_BLUEPRINT.md section 9 (the file stays the single source)"""
    text = _section("references/13_REFERENCE_BLUEPRINT.md", "9. RULES")
    got = {r: " ".join(body.split()) for r, body in re.findall(r"^(R\d+) (.*?)(?=^R\d+ |\Z)", text, re.DOTALL | re.MULTILINE)}
    missing = [r for r in DIRECTOR_RULES if r not in got]
    if missing:
        raise RuntimeError(f"13_REFERENCE_BLUEPRINT.md lost rules {missing}")
    return "\n".join(f"- {r} {got[r]}" for r in DIRECTOR_RULES)


def model_mistakes(director=False):
    """11_MISTAKES.md for the judge (and the director): without section F (how the humans' own work went wrong:
    render.bat, compiling, re-plans), which no plan or judgement can act on. The director also skips section E (voice and
    music: code makes them) and the judge's checklist (the judge's job; the list above it says the same)"""
    text = re.sub(r"\n## F\. .*?(?=\n## G\. )", "", MISTAKES.read_text(encoding="utf-8"), flags=re.DOTALL)
    if director:
        text = re.sub(r"\n## E\. .*?(?=\n## G\. )", "", text, flags=re.DOTALL)
        text = re.sub(r"\n## JUDGE CHECKLIST.*", "\n", text, flags=re.DOTALL)
    return text


def _cast_rows(lang):
    """[(id, role, age, costume)] of this language's table in library/characters/CHARACTERS.md (English / Hindi cast)"""
    text = (KIT / "library/characters/CHARACTERS.md").read_text(encoding="utf-8")
    table = _section_md(text, "Hindi cast" if lang == "hi" else "English cast")
    rows = []
    for line in table.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if line.startswith("| ") and len(cells) >= 5 and cells[1].startswith("`"):
            rows.append((cells[1].strip("`"), cells[2], cells[3], cells[4]))
    return rows


def _section_md(text, title):
    m = re.search(rf"^## {re.escape(title)}\n(.*?)(?=^## |\Z)", text, re.MULTILINE | re.DOTALL)
    return m.group(1) if m else ""


def cast_ids(lang):
    return [r[0] for r in _cast_rows(lang)]


def own_cast(plan, lang):
    """a cast id from the OTHER language's table (an English 1930s banker in a Hindi video, M50) -> the first unused id of
    this language's table with the same kind of person (child / woman / man and age). Code, no model call; ids in no
    table are left to the compiler. -> (plan, ["FIX ..."])"""
    if not isinstance(plan, dict) or not isinstance(plan.get("cast"), dict):
        return plan, []
    rows, mine = _cast_rows(lang), set(cast_ids(lang))
    other = {r[0]: r[2] for r in _cast_rows("en" if lang == "hi" else "hi")}
    cast, used, fixes = dict(plan["cast"]), set(plan["cast"].values()), []
    for role, who in plan["cast"].items():
        if who in mine or who not in other:
            continue
        pick = next((r[0] for r in rows if r[2] == other[who] and r[0] not in used), None) or next((r[0] for r in rows if r[0] not in used), None)
        if pick:
            cast[role] = pick
            used.add(pick)
            fixes.append(f"FIX cast {role}: {who} -> {pick} (the {'Hindi' if lang == 'hi' else 'English'} cast)")
    return {**plan, "cast": cast}, fixes


def cast_check(cfg, plan, script, offline=False):
    """own-language cast, then the people the narration names get their exact ids (casting.py).
    -> (plan, warnings, problems that block). studio.exact_cast: hint (default: a person still missing is a CAST warning)
    or strict (a plan problem the director must fix); test mode (offline) never blocks."""
    lang = script.get("language", "en")
    plan, recast = own_cast(plan, lang)
    plan, exact, missing = casting.enforce(plan, script, lang)
    if missing and cfg["studio"].get("exact_cast", "hint") == "strict" and not offline:
        return plan, recast + exact, missing
    return plan, recast + exact + [f"CAST {m}" for m in missing], []


def director_brief(lang="en"):
    chars = "\n".join(f"- `{i}` {role} ({age}): {costume}" for i, role, age, costume in _cast_rows(lang))
    inside = {k for k, v in planc.PLACES.items() if v.get("indoor")} | {"grocery_inside", "workshop"}
    bank = "bank_branch" if lang == "hi" else "bank_lobby / bank_office / bank_vault"
    spots = (
        f"The place the narrator NAMES is the place we see: \"in a bank\" = {bank}, never the town sidewalk or the street. "
        "INSIDE spots are closed rooms: a story that happens indoors uses them. Town shop spots are the OUTSIDE of that shop. "
        "A line naming no place stays where the story is. Use ONLY these spots:\n"
        + "\n".join(f"- {k}: {'INSIDE ' if k in inside else ''}{_short(planc.SPOTS[k]['what'])} [{planc.SPOTS[k]['max']}]" for k in world_spots(lang))
    )
    models, pack = [], None  # MODELS.md minus building parts (they are not props)
    for line in (KIT / "library/environments/MODELS.md").read_text(encoding="utf-8").splitlines():
        m = re.match(r"## (\w+) \(", line)
        pack = m.group(1) if m else pack
        if pack and not line.startswith("#") and re.search(r"\w+ [\d.]+x", line):  # names only: code checks every size
            line = ", ".join(e.split(" ")[0] for e in line.split(", ") if f"{pack}/{e.split(' ')[0]}" in planc.MODEL_INDEX)
        models.append(line)
    models = "\n".join(models)
    return "\n\n".join(
        [
            "READ FIRST - mistakes already made on this channel. Your plan must avoid every one of them.\n\n" + model_mistakes(director=True),
            (KIT / "references/09_PLAN_FORMAT.md").read_text(encoding="utf-8"),
            "## Camera rules (03_CAMERA_GRAMMAR.md)\n" + _section("references/03_CAMERA_GRAMMAR.md", "5. Rules for our camera"),
            "## Picture rules (02_STORY_FORMULA.md)\n" + _section("references/02_STORY_FORMULA.md", "Picture"),
            "## Characters (cast ids; use ONLY these)\n" + chars,
            "## Spots\n" + spots,
            "## Reference look (13_REFERENCE_BLUEPRINT.md, measured on the reference Shorts)\n" + blueprint_rules(),
            "## Actions\n" + ", ".join(planc.ACTS) + "\n\n## Expressions\n" + ", ".join(planc.EXPR),
            models,
            "## FINAL RULES - check every one before you reply\n"
            + _section("references/00_MASTER_SKILL.md", "12. Rules for free models (read before every reply)"),  # last: small models follow what they read last
        ]
    )


def _ask(cfg, messages, director, budget, call_claude, work):
    """one director call. director = ("freellm", None) or ("claude", model). -> parsed JSON (raises on failure)"""
    who, model = director
    if who == "freellm":
        return freellm.extract_json(freellm.chat(cfg, messages, budget))
    system = next(m["content"] for m in messages if m["role"] == "system")
    ask = "\n\n".join(m["content"] for m in messages if m["role"] != "system")
    return freellm.extract_json(call_claude(ask, max_turns=1, effort=cfg["studio"].get("claude_effort", "medium"), model=model, system=system))


def direct(cfg, script, beats, director, budget, call_claude, work, plan=None, notes=None):
    """first draft (plan None) or a corrected full plan from notes (problems / judge fixes)."""
    ask = (
        f"Short: \"{script['title']}\" (narration language: {script['language']}; the words below are what the "
        f"captions show, use them for word: times)\n\n{beat_table(script, beats)}\n\n" + casting.brief(casting.needs(script, script.get("language", "en")))
    )  # named people: code-matched ids
    if plan is None:
        ask += "Write the shot plan for these beats. Reply with ONLY the plan JSON."
    else:
        ask += (
            "Your plan (small mistakes were already repaired by the compiler):\n"
            + json.dumps(plan, ensure_ascii=False)
            + "\n\nFix these points and keep everything else:\n"
            + "\n".join("- " + n for n in notes)
            + "\n\nReply with ONLY the full corrected plan JSON."
        )
    return _ask(cfg, [{"role": "system", "content": director_brief(script["language"])}, {"role": "user", "content": ask}], director, budget, call_claude, work)


def directors(cfg, budget, call_claude):
    """the escalation chain: [(director, repair rounds)]. studio.director first (freellm or claude), then Claude's rescue model."""
    st, chain = cfg["studio"], []
    if budget is not None and st.get("director", "claude") == "freellm":
        chain.append((("freellm", None), int(st.get("repair_rounds", 3))))
    if call_claude is not None:
        if st.get("director") == "claude":
            chain.append((("claude", st.get("claude_model", "sonnet")), int(st.get("repair_rounds", 3))))
        if st.get("rescue", True) and (not chain or chain[-1][0] != ("claude", st.get("rescue_model", "opus"))):
            chain.append((("claude", st.get("rescue_model", "opus")), int(st.get("rescue_rounds", 2))))
    return chain


def _author(director, free_before):
    """who really wrote a plan: brain.call_claude hands the prompt to the free models when Claude is out (usage limit),
    so the log must name them, not the Claude model that was asked. free_before = brain.USED["free"] before the call"""
    who = director[0] + (f":{director[1]}" if director[1] else "")
    return "freellm, Claude out" if director[0] == "claude" and brain.USED["free"] > free_before else who


# ---------------------------------------------------------------- 3. checks
def _env(vid):
    return dict(os.environ, VIDEO=vid)


def gates(vid, vdir):
    """the kit's hard gates (06_CHECKS). -> (passed, report, failures [{kind, key, beat, cam, n, f0, f1, msg, text}])"""
    res = run(
        ["npx", "tsx", "--tsconfig", f"src/videos/{vid}/tsconfig.json", "src/engine/check/gates.ts"],
        cwd=CODE,
        env=_env(vid),
        capture=True,
        check=False,
        timeout=900,
    )
    out = (res.stdout or "") + (res.stderr or "")
    if "GATES:" not in out:
        last = out.strip().splitlines()[-1][:300] if out.strip() else "no output"
        return (
            False,
            out[-3000:],
            [{"kind": "RUN", "key": "", "beat": None, "cam": None, "n": 0, "f0": 0, "f1": 0, "msg": last, "text": f"the plan does not run: {last}"}],
        )
    keymap = json.loads((vdir / "keymap.json").read_text())
    fails = []
    for line in out.splitlines():
        m = re.match(r"FAIL\s+(\w+)\s+(\S+)\s+x\s*(\d+)\s+f(\d+)-(\d+)\s+(.*)", line)
        if not m:
            continue
        kind, key, n, f0, f1, msg = m.groups()
        when = f"{int(f0) / FPS:.1f}-{int(f1) / FPS:.1f} s"
        beat = cam = None
        take, idx = key[:3], key[3:].rstrip("~")
        if take in keymap and idx.isdigit() and int(idx) < len(keymap[take]):
            beat, cam = keymap[take][int(idx)]
            where = f"beat {beat} camera {cam} ({when})"
        elif re.fullmatch(r"b\d\d", key):
            beat = int(key[1:])
            where = f"beat {beat} ({when})"
        else:
            where = when
        fails.append(
            {
                "kind": kind,
                "key": key,
                "beat": beat,
                "cam": cam,
                "n": int(n),
                "f0": int(f0),
                "f1": int(f1),
                "msg": msg,
                "text": f"{where}: {kind} x{n}: {msg} ({GATE_HELP.get(kind, '')})",
            }
        )
    return res.returncode == 0, out, fails


GATE_HELP = {
    "LOGIC": "people overlap or stand in something: move them to other slots",
    "FLOOR": "someone floats or sinks",
    "CAMIN": "the camera is inside a wall/prop: smaller size, other angle or height",
    "CAMFACE": "the camera is too close to a face: bigger size",
    "CROP": "a face is cut by the frame: bigger size or other angle",
    "OCCL": "a face or the framed prop is hidden behind something: other angle, a higher camera, other slots for the person or prop; behind a wall: a closer camera or a wider lens",
    "FGBLOCK": "someone in front covers the subject: other angle or slots",
    "EMPTY": "nobody is in the frame: frame a person (arms:X, not a lone hand:X); a prop close-up only as a held key",
}

# deterministic camera repairs, tried in order, each from the director's original key:
# (size steps, angle add, angle x, height add, fov add, solo) - solo = frame only the first subject
_T = lambda ds=0, da=0, ax=1, dh=0, df=0, solo=False: (ds, da, ax, dh, df, solo)
CAM_TRIES = {
    "CAMIN": [_T(-1), _T(df=12), _T(ax=0.4), _T(dh=10), _T(-1, df=12), _T(-1, ax=0.3, dh=8, df=10), _T(-2, ax=0.3, dh=6, df=12)],
    "CROP": [_T(1), _T(ax=0.3), _T(1, ax=0.3, dh=4), _T(2), _T(1, df=-8)],
    "CAMFACE": [_T(1), _T(2), _T(1, ax=0.5, dh=6)],
    "OCCL": [_T(da=25), _T(da=-25), _T(dh=12), _T(da=45, dh=6), _T(da=-45, dh=6), _T(1, ax=0.3, dh=15)],
    "FGBLOCK": [_T(da=25), _T(da=-25), _T(dh=15), _T(-1), _T(da=45, dh=10), _T(da=-45, dh=10)],
    "FLOOR": [],
}
CAM_FALLBACK = [
    _T(solo=True),
    _T(-1, df=12, solo=True),
    _T(ax=0.3, dh=12, df=15),
    _T(-1, ax=0, dh=6, df=15, solo=True),
    _T(da=30, dh=10),
    _T(da=-30, dh=10),
    _T(1, ax=0, dh=20),
]
WALLS = ("wall", "facade", "door", "bldg", "shelf", "island")  # hidden by these = the camera is outside / behind them
LOW = (
    "counter",
    "pyramid",
    "bench",
    "prop",
    "car",
    "meter",
    "mailbox",
    "hydrant",
    "bin",
    "lamp",
    "clock",
)  # hidden by these = look over them, or move the person
OVER = [_T(dh=12), _T(dh=22), _T(da=30, dh=12), _T(da=-30, dh=12)]


def _cam_tries(f):
    """-> (list name, variations) for one gate failure. OCCL goes by what hides the subject (the text after " behind "),
    never by the subject's own name: "prop:sand behind facade X" is a wall case; matching "prop" in it gave only the
    4 OVER heights and then a director call (Trash King, 12-07)"""
    hid = f["msg"].split(" behind ", 1)[-1] if f["kind"] == "OCCL" else ""
    if any(w in hid for w in LOW):
        return "over", OVER
    kind = "CAMIN" if any(w in hid for w in WALLS) else f["kind"]
    return kind, CAM_TRIES.get(kind, []) + CAM_FALLBACK


def _move_person(plan, beat, person, tries, bn):
    """a walk is dropped first; then the person steps to the nearest slot not tried yet. -> True when moved"""
    w = person.pop("walk", None)
    if w:  # stand where the walk was going
        person["at"] = w["to"]
        return True
    k = tries.setdefault(("slot", bn, person["role"]), [person["at"]])
    props = {pr["at"] for b in plan["beats"] if b["spot"] == beat["spot"] for pr in b.get("props", [])}
    taken = {p["at"] for p in beat["people"]} | {p.get("walk", {}).get("to") for p in beat["people"]} | props | set(k)
    nxt = planc._nearest_free(k[0], taken)
    if nxt:
        k.append(nxt)
        person["at"] = nxt
    return bool(nxt)


def _insert(key):
    """a key framing only props and / or a hand: nobody's head, shoulders or hips need be in it"""
    return bool(key["on"]) and all(str(x).startswith(("prop:", "hand:")) for x in key["on"])


def _show_person(key, beat):
    """EMPTY (nobody in frame for >= 8 frames) next to an insert: no camera variation helps (2026-12-06 Makes: the
    count stayed flat until a director call). The insert frames its person too: hand:X -> arms:X (X's head and both
    hands), props -> + the beat's first person. -> True when the key changed"""
    on = [("arms:" + x[5:]) if str(x).startswith("hand:") else x for x in key["on"]]
    if on == key["on"]:
        if not beat["people"]:
            return False
        on = [*key["on"], beat["people"][0]["role"]]
    key["on"] = on
    key["height"] = min(key.get("height", 4), 45)  # a top-down prop insert (up to 80) cannot hold a person
    return True


def autofix(plan, fails, tries, spots, timing=None):
    """change only what failed (hill-climbing, per camera key): each failing key keeps its best state so far (fewest
    failing frames) and the next variation for its main failure is tried on top of that. When a key's variations are
    used up, the person who is hidden / cut moves to another slot. People standing in something or in each other move.
    tries persists across rounds. -> True when something changed."""
    changed = False
    sizes = planc.SIZES
    cast_of = {who: role for role, who in plan["cast"].items()}
    per_key, moved = {}, set()
    for f in fails:
        if f["beat"] is None or f["beat"] > len(plan["beats"]):
            continue
        beat = plan["beats"][f["beat"] - 1]
        if f["kind"] == "LOGIC":
            m = re.match(r"(PP|PS|PCAR|PT|PM)\s+([A-Za-z0-9_]+)(?:\(bg\))?(?:/([A-Za-z0-9_]+))?", f["msg"])
            if not m:
                continue
            who = m.group(3) if m.group(1) == "PP" and m.group(3) in cast_of else m.group(2)
            person = next((p for p in beat["people"] if p["role"] == cast_of.get(who)), None)
            if person and (f["beat"], person["role"]) not in moved:
                moved.add((f["beat"], person["role"]))
                changed |= _move_person(plan, beat, person, tries, f["beat"])
            continue
        if f["cam"] is not None and f["cam"] <= len(beat["camera"]):
            per_key.setdefault((f["beat"], f["cam"]), []).append(f)
    for (bn, cn), fl in per_key.items():
        beat, key = plan["beats"][bn - 1], plan["beats"][bn - 1]["camera"][cn - 1]
        frames = sum(f["n"] for f in fl)
        prev = plan["beats"][bn - 2] if bn > 1 else None
        if (
            timing
            and cn == 1
            and key["at"] == "start"
            and prev
            and prev["spot"] == beat["spot"]
            and not beat.get("cut")
            and min(f["f0"] for f in fl) / FPS < timing[bn - 1]["start"] + 0.7
            and ("cut", bn) not in tries
        ):
            tries[("cut", bn)] = True  # the camera is still travelling when the new beat's subject appears: cut there
            beat["cut"] = True
            changed = True
            continue
        emp = next((f for f in fl if f["kind"] == "EMPTY"), None)
        if emp and ("show", bn, cn) not in tries:  # nobody in frame: the insert at either end of it frames its person too
            tries[("show", bn, cn)] = True
            before = beat["camera"][cn - 2] if cn > 1 and emp["key"].endswith("~") else None  # a travel: the key it leaves
            ins = key if _insert(key) else before if before and _insert(before) else None
            if ins is not None and _show_person(ins, beat):
                for k_ in [k_ for k_ in tries if k_[0] in ("n", "best") and k_[1:3] in ((bn, cn), (bn, cn - 1))]:
                    del tries[k_]
                changed = True
                continue
        state = {k: key[k] for k in ("size", "angle", "height", "fov", "on")}
        best = tries.get(("best", bn, cn))
        if best is None or frames < best[0]:
            best = tries[("best", bn, cn)] = (frames, state)
        main = max(fl, key=lambda f: f["n"])
        lname, opts = _cam_tries(main)
        nk = ("n", bn, cn, lname)
        n = tries.get(nk, 0)
        if n >= len(opts):  # every variation tried: move the person who is hidden / cut / in the way
            who = main["msg"].split()[0].split("(")[0]
            if who.startswith("prop:") and len(key["on"]) > 1 and ("unprop", bn, cn) not in tries:
                tries[("unprop", bn, cn)] = True  # a prop that stays hidden: frame the people instead
                key["on"] = [x for x in key["on"] if not x.startswith("prop:")] or key["on"]
                for k_ in [k_ for k_ in tries if k_[1:3] == (bn, cn) and k_[0] in ("n", "best")]:
                    del tries[k_]
                changed = True
                continue
            if who.startswith("prop:") and ("unprop", bn, cn) not in tries and beat["people"]:
                tries[("unprop", bn, cn)] = True
                key["on"] = [beat["people"][0]["role"]]
                for k_ in [k_ for k_ in tries if k_[1:3] == (bn, cn) and k_[0] in ("n", "best")]:
                    del tries[k_]
                changed = True
                continue
            person = next((p for p in beat["people"] if plan["cast"].get(p["role"]) == who), None)
            if person and _move_person(plan, beat, person, tries, bn):
                for k_ in [k_ for k_ in tries if k_[1:3] == (bn, cn)]:
                    del tries[k_]
                changed = True
            continue
        tries[nk] = n + 1
        ds, da, ax, dh, df, solo = opts[n]
        base = best[1]
        mx = sizes.index(spots[beat["spot"]]["max"])
        key["on"] = base["on"][:1] if solo else base["on"]
        key["size"] = sizes[max(0, min(mx, sizes.index(base["size"]) + ds))]
        key["angle"] = max(-75, min(75, base["angle"] * ax + da))
        key["height"] = max(-10, min(45, base["height"] + dh))
        key["fov"] = max(25, min(60, base["fov"] + df))
        changed = True
    return changed


FRAMING = {"CAMIN", "CROP", "OCCL", "EMPTY", "FGBLOCK"}  # hard gates of check_framing.ts: every 2nd real frame


def _kinds(fails):
    """the gate failures by kind for the log, e.g. "OCCL 3 (1 not the subject), CROP 1": shows which check costs the
    repair rounds (M61 added faces that are not the subject to OCCL)"""
    out = {}
    for f in fails:
        out[f["kind"]] = out.get(f["kind"], 0) + 1
    side = sum(1 for f in fails if f["kind"] == "OCCL" and "not the subject" in f["msg"])
    return ", ".join(f"{k} {n}" + (f" ({side} not the subject)" if k == "OCCL" and side else "") for k, n in sorted(out.items())) or "none"


def _frames(f):
    """distinct checked frames a gate failure covers. The gate prints one entry per failing point, and a face has six
    (top, chin, cheeks, eyes, mouth), so "CROP x12 f1012-1014" is 2 frames, not 12. Only the framing gates check every
    2nd frame; any other kind is counted as every frame (the safe side)."""
    step = 2 if f["kind"] in FRAMING else 1
    return max(1, min(f["n"], (f["f1"] - f["f0"]) // step + 1))


def solve(cfg, vid, vdir, plan, label):
    """compile + gates + deterministic repairs + waivers for 1-2 checked-frame glitches. No model calls.
    -> dict(ok, plan, files, fails, problems, warnings, report)"""
    st = cfg["studio"]
    best, tries, waivers = None, {}, []
    timing = planc.read_timeline(vdir)
    for r in range(int(st.get("autofix_rounds", 24)) + 1):
        files, problems, warnings = planc.compile_plan(plan, vdir, waivers)
        if not files:
            return {"ok": False, "plan": plan, "files": None, "fails": [], "problems": problems, "warnings": warnings, "report": ""}
        plan = json.loads(files["plan.json"])  # the working copy autofix changes
        planc.write(files, vdir)
        ok, report, fails = gates(vid, vdir)
        cur = {"ok": ok, "plan": json.loads(files["plan.json"]), "files": files, "fails": fails, "problems": [], "warnings": warnings, "report": report}
        frames = sum(f["n"] for f in fails)
        if best is None or ok or frames < sum(f["n"] for f in best["fails"]):
            best = cur
        if ok:
            break
        small = int(st.get("waive_max", 2))
        tiny = [f for f in fails if _frames(f) <= small and f["kind"] != "RUN" and not any(w["key"] == f["key"] and w["kind"] == f["kind"] for w in waivers)]
        if tiny:  # a glitch of a frame or two is invisible: waive it the kit's way (with the reason) and keep fixing the rest
            waivers += [{"key": f["key"], "kind": f["kind"], "why": f"auto: {_frames(f)} checked frame(s) of {f['msg']}"} for f in tiny]
            log(f"studio: {label}: waiving {len(tiny)} glitch(es) of <= {small} checked frames")
            fails = [f for f in fails if f not in tiny]
            if not fails:
                continue
        if r == int(st.get("autofix_rounds", 24)) or not autofix(plan, fails, tries, planc.SPOTS, timing):
            break
        log(f"studio: {label} autofix {r + 1}: {len(fails)} gate failure(s), {frames} frames ({_kinds(fails)})")
    if not best["ok"] and best is not cur:
        planc.write(best["files"], vdir)
    return best


def build(cfg, script, beats, vid, vdir, budget, call_claude, plan, label, work, offline=False, author=None):
    """plan (or None: the first director drafts it) -> a plan whose files pass the gates. author = who wrote a plan
    passed in (the round log names it).
    Free director rounds, then Claude rescue rounds; every round is saved in <work>/versions/<label>/rounds/."""
    rd = Path(work) / "versions" / label / "rounds"
    rd.mkdir(parents=True, exist_ok=True)
    chain = [] if offline else directors(cfg, budget, call_claude)
    n = 0

    def attempt(p, who):
        nonlocal n
        n += 1
        os.environ["KIT_DIRECTOR"] = who.split(":")[0]  # plan.py: free models make models inside tighter limits
        p = branding.force_outro_beat(p, script)  # the follow outro is always the same fixed beat
        p, notes, block = cast_check(cfg, p, script, offline)
        if notes or block:  # the job log is the only proof the casting ran (artifacts are not always reachable)
            log(f"studio: {label} cast: " + "; ".join(notes + [f"MISSING {m}" for m in block])[:600])
        res = solve(cfg, vid, vdir, p, label)
        res["warnings"] = notes + res["warnings"]
        if block:  # strict: the director must add + show the named people
            res["problems"], res["ok"] = block + res["problems"], False
        (rd / f"round_{n:02d}.json").write_text(
            json.dumps(
                {
                    "director": who,
                    "ok": res["ok"],
                    "problems": res["problems"],
                    "gate_failures": [f["text"] for f in res["fails"]],
                    "fixes": [w for w in res["warnings"] if w.startswith("FIX ")],
                    "plan": res["plan"],
                },
                indent=1,
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )
        nfix = sum(1 for w in res["warnings"] if w.startswith("FIX "))
        log(
            f"studio: {label} round {n} ({who}): "
            + ("PASS" if res["ok"] else f"{len(res['problems'])} plan problem(s), {len(res['fails'])} gate failure(s) ({_kinds(res['fails'])})")
            + f", {nfix} auto-fixes"
        )
        return res

    if offline:
        res = attempt(plan, "sample")
        if res["ok"]:
            return res
        raise RuntimeError(f"studio: {label} sample plan fails: {(res['problems'] + [f['text'] for f in res['fails']])[:5]}")

    def ask(director, *fix):
        """direct() -> (plan, who really wrote it)"""
        free = brain.USED["free"]
        return direct(cfg, script, beats, director, budget, call_claude, work, *fix), _author(director, free)

    last = None
    for director, rounds in chain:
        who = director[0] + (f":{director[1]}" if director[1] else "")
        by, author = author or who, None  # a plan passed in: whoever wrote it (v2: the judge's fixes, written in make())
        try:
            if plan is None:
                plan, by = ask(director)
            elif last is not None:  # a new director starts by fixing the best failed plan so far
                plan, by = ask(director, last["plan"], last["problems"][:25] + [f["text"] for f in last["fails"][:25]])
            for r in range(rounds + 1):
                last = attempt(plan, by)
                if last["ok"]:
                    return last
                if r == rounds:
                    break
                notes = last["problems"][:25] + [f["text"] for f in last["fails"][:25]]
                plan, by = ask(director, last["plan"], notes)
        except (RuntimeError, ValueError) as e:
            log(f"studio: {label}: director {who} failed ({str(e)[:200]})", "WARN")
        if last is not None:
            plan = last["plan"]  # the next director starts from the best plan so far
        log(f"studio: {label}: escalating past {who}", "WARN")
    issues = (last["problems"] + [f["text"] for f in last["fails"]])[:5] if last else ["no director could write a plan"]
    raise RuntimeError(f"studio: {label} still fails the checks: {issues}")


# ---------------------------------------------------------------- 4. watch + judge
def render(vid, comp, out, timeout, frames=None, env=None, concurrency="100%"):
    """Remotion headless render (CPU WebGL). comp: Preview (540x960) or Video (1080x1920). frames = (first, last) renders
    only that range (a render-farm chunk, farm.py). The picture is always silent: sound.finish lays the mix on it.
    env = extra REMOTION_* variables (the Blender renderer's passes, blender_render.py)."""
    args = [
        "npx",
        "remotion",
        "render",
        "src/index.ts",
        comp,
        str(out),
        "--codec",
        "h264",
        "--gl=swangle",
        "--color-space=bt709",  # -> yuv420p TV range (the default writes full-range yuvj420p, which QC/Instagram reject)
        f"--concurrency={concurrency}",  # 100% = Remotion counts the cores it may use (os.cpu_count() can be higher -> hard error)
        "--timeout=240000",  # first frame compiles every shader on CPU WebGL: the 30 s default is too short
        "--muted",  # sound.finish maps only the picture's video stream; chunks must join without audio seams
        "--log=error",
    ]  # the browser is Remotion's own pinned Chrome Headless Shell (`npx remotion browser ensure`)
    if frames is not None:
        args.append(f"--frames={frames[0]}-{frames[1]}")
    if os.environ.get("REMOTION_BROWSER_EXECUTABLE"):  # a machine that cannot download Remotion's pinned browser (dev box)
        args.append("--browser-executable=" + os.environ["REMOTION_BROWSER_EXECUTABLE"])
    run(args, cwd=CODE, env=dict(_env(vid), **(env or {})), timeout=timeout, capture=True)  # a failure carries Remotion's own message
    if not Path(out).exists():
        raise RuntimeError(f"studio: Remotion wrote no {comp} video")
    return Path(out)


def renderer(cfg):
    """who draws the final picture: studio.renderer (remotion | blender); the STUDIO_RENDERER variable (a Make run's
    renderer input) overrides it for one run"""
    r = (os.environ.get("STUDIO_RENDERER") or "").strip().lower() or str(cfg["studio"].get("renderer", "remotion")).lower()
    if r not in ("remotion", "blender"):
        raise ValueError(f"studio: unknown renderer {r!r} (remotion or blender)")
    return r


def render_any(cfg, vid, vdir, comp, out, timeout, preview=None):
    """studio.render_chunks > 1 on GitHub Actions: split across parallel render jobs (farm.py); else render here.
    The final Video with studio.renderer blender: the Blender farm (blender_render.py), then checked against `preview`
    (the same plan's Remotion preview); if any part of it fails, or the check does, the WHOLE video is rendered again
    with Remotion (one look per video: a Remotion chunk between Blender chunks would jump)."""
    n = farm.chunks_for(cfg, comp)
    if comp == "Video" and renderer(cfg) == "blender":
        st = cfg["studio"]
        secs = farm.total_frames(vdir) / FPS if n > 1 else 0
        if secs > float(st.get("blender_max_seconds", 70)):  # a chunk job would pass its time limit: Remotion from the start
            log(f"studio: the video is {secs:.0f} s, longer than blender_max_seconds; rendering it with Remotion", "WARN")
        elif n > 1:
            try:
                pic = farm.render(
                    vid,
                    vdir,
                    comp,
                    out,
                    max(n, int(st.get("blender_chunks", 12))),
                    int(st.get("blender_timeout_minutes", 180)) * 60,
                    renderer="blender",
                    samples=int(st.get("blender_samples", 4)),
                )
                if not preview or blender_render.check(pic, preview, float(st.get("blender_guard_ssim", blender_render.GUARD_SSIM))):
                    return pic
                log("studio: the Blender picture does not match the preview; rendering this video with Remotion", "WARN")
            except (RuntimeError, OSError) as e:
                log(f"studio: Blender render failed ({str(e)[:300]}); rendering this video with Remotion", "WARN")
        else:
            log("studio: renderer blender runs on the GitHub render farm only; this render uses Remotion", "WARN")
    if n > 1:
        return farm.render(vid, vdir, comp, out, n, timeout)
    return render(vid, comp, out, timeout)


def watch(video, outdir):
    """the kit's 'watch the WHOLE preview': contact sheets every 0.5 s + motion.txt (CUT / POP / FREEZE)"""
    run([sys.executable, str(TOOLS / "sheet.py"), str(video), str(outdir), "0.5"], timeout=900)
    return sorted(Path(outdir).glob("sheet_*.jpg"))


def judge(cfg, script, beats, sheets, motion, budget, call_claude=None):
    """05_AGENT_TEAM judge on the contact sheets: FreeLLMAPI vision (free), or Claude reading the sheet images when
    studio.claude_judge is on. -> {"scores": {...}, "fix": [...]} or None when it is off or no model answers."""
    st = cfg["studio"]
    if not st.get("judge", True) or (budget is None and (call_claude is None or not st.get("claude_judge", False))):
        return None  # no free vision model: skip it unless claude_judge (Claude reading 8 images costs many tokens)
    brief = (KIT / "references/10_JUDGE.md").read_text(encoding="utf-8")
    first = (
        "STEP 1, before any score: go through the JUDGE CHECKLIST at the end of this list. Put every hit in a "
        "\"mistakes\" array at the TOP of your JSON: [{\"id\": \"M23\", \"beat\": 3, \"second\": 9.5, \"issue\": \"...\", "
        "\"fix\": \"...\"}] (empty when none). Any hit caps overall at 4. Only then do the rest.\n\n" + model_mistakes()
    )
    text = f"{first}\n\n---\n\n{brief}\n\nShort: \"{script['title']}\"\n{beat_table(script, beats)}\n\nmotion.txt:\n{motion[:3000]}"
    def by_claude():
        paths = "\n".join(str(s.resolve()) for s in sheets[:8])
        return call_claude(f"{text}\n\nThe contact sheets (open each with the Read tool):\n{paths}", tools="Read", max_turns=12, effort="medium",
                           model=cfg["studio"].get("claude_model"))

    def by_free():
        content = [{"type": "text", "text": text}] + [
            {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(s.read_bytes()).decode()}} for s in sheets[:8]
        ]
        return freellm.chat(cfg, [{"role": "user", "content": content}], budget)

    # free vision first when it is set up; when it fails, Claude backs it up (owner 14 Dec: backups cross both ways)
    judges = ([("free", by_free)] if budget is not None else []) + ([("claude", by_claude)] if call_claude is not None else [])
    res, errors = None, []
    for who, ask in judges:
        free0 = brain.USED["free"]
        try:
            res = freellm.extract_json(ask())
            if who == "claude" and brain.USED["free"] > free0:   # call_claude handed the prompt to a text-only free model: it saw no sheet
                raise RuntimeError("Claude was out and a text-only model answered without the sheets")
            overall = float(res["scores"]["overall"])
            break
        except (RuntimeError, ValueError, KeyError, TypeError) as e:
            res = None
            errors.append(f"{who}: {str(e)[:200]}")
    if res is None:
        log(f"studio: judge skipped ({' | '.join(errors)[:400]})", "WARN")
        return None
    res["mistakes"] = known_mistakes(res)
    if res["mistakes"]:  # a repeated channel mistake is never "good enough": cap the score, each hit becomes a fix
        overall = min(overall, 4.0)
        res["fix"] = [
            {"beat": m.get("beat"), "issue": f"{m['id']}: {m.get('issue', '')} (at {m.get('second', '?')} s)", "change": m.get("fix", "")}
            for m in res["mistakes"]
        ] + list(res.get("fix") or [])
        log(f"studio: judge found known mistake(s): {', '.join(m['id'] for m in res['mistakes'])}", "WARN")
    res["scores"]["overall"] = overall
    return res


def known_mistakes(res):
    """the judge's checklist hits that name a real mistake id from 11_MISTAKES.md"""
    ids = set(re.findall(r"^- (M\d{2}) ", MISTAKES.read_text(encoding="utf-8"), re.MULTILINE))
    return [m for m in res.get("mistakes") or [] if isinstance(m, dict) and m.get("id") in ids]


# ---------------------------------------------------------------- the whole thing
def make(cfg, script, timeline, voice_wav, work, call_claude=None, plan=None):
    """-> finished mp4 (1080x1920, mixed sound). plan given = test mode (no model calls)."""
    st = cfg["studio"]
    vid = "v_" + work.name.replace("-", "_")
    vdir = setup_video(vid, script, timeline, voice_wav)
    beats = planc.read_timeline(vdir)
    offline = plan is not None
    if not offline:  # owner rule: every library miss is logged (data/, saved by save_state.sh); made models are kept for reuse
        os.environ["KIT_MISSING_LOG"] = str(DATA / "missing_models.jsonl")
        os.environ["KIT_MADE_DIR"] = str(DATA / "made_models")
        os.environ["KIT_VIDEO_ID"] = work.name
        planc.load_made(DATA / "made_models")
    budget = None  # FreeLLMAPI: directs when studio.director is freellm, and judges (free vision) either way
    if not offline and freellm.configured(cfg):
        try:
            budget = freellm.Budget(cfg)
        except RuntimeError as e:
            log(f"studio: {e}; Claude directs this one", "WARN")
    versions = work / "versions"
    timeout = int(st.get("render_timeout_minutes", 150)) * 60

    def version(n, plan, notes=None):
        d = versions / f"v{n}"
        d.mkdir(parents=True, exist_ok=True)
        author = None
        if notes is not None:  # the judge's fixes go to the best director available, then the same checks
            director, free = directors(cfg, budget, call_claude)[0][0], brain.USED["free"]
            plan = direct(cfg, script, beats, director, budget, call_claude, work, plan, notes)
            author = _author(director, free)
        res = build(cfg, script, beats, vid, vdir, budget, call_claude, plan, f"v{n}", work, offline, author)
        (d / "plan.json").write_text(json.dumps(res["plan"], indent=1, ensure_ascii=False), encoding="utf-8")
        (d / "gates.txt").write_text(res["report"] + "\n" + "\n".join("WARNING " + w for w in res["warnings"]), encoding="utf-8")
        preview = render_any(cfg, vid, vdir, "Preview", d / "preview.mp4", timeout)
        sheets = watch(preview, d)
        motion = (d / "motion.txt").read_text() if (d / "motion.txt").exists() else ""
        verdict = None if offline else judge(cfg, script, beats, sheets, motion, budget, call_claude)
        if verdict:
            (d / "judge.json").write_text(json.dumps(verdict, indent=1, ensure_ascii=False), encoding="utf-8")
            log(f"studio: v{n} judge {verdict['scores']}")
        return {"n": n, "plan": res["plan"], "files": res["files"], "verdict": verdict}

    best = version(1, plan)
    if best["verdict"] and best["verdict"]["scores"]["overall"] < float(st.get("good_enough", 8)) and best["verdict"].get("fix"):
        notes = [f"beat {f.get('beat')}: {f.get('issue')} -> {f.get('change', '')}" for f in best["verdict"]["fix"][:8]]
        try:
            v2 = version(2, best["plan"], notes)
            if v2["verdict"] and v2["verdict"]["scores"]["overall"] > best["verdict"]["scores"]["overall"]:
                best = v2
        except (RuntimeError, ValueError) as e:
            log(f"studio: fix round failed ({str(e)[:200]}); keeping v1", "WARN")
    log(f"studio: final = v{best['n']}; cast " + json.dumps(best["plan"].get("cast") or {}, ensure_ascii=False)[:600])  # which characters
    planc.write(best["files"], vdir)
    picture = render_any(cfg, vid, vdir, "Video", work / "picture.mp4", timeout, preview=versions / f"v{best['n']}" / "preview.mp4")
    sfx = json.loads(best["files"]["sfx.json"])
    out = sound.finish(picture, vdir / "voice.wav", sfx, script.get("mood", "mystery"), cfg, work / "studio_final.mp4")
    (work / "plan.json").write_text(json.dumps(best["plan"], indent=1, ensure_ascii=False), encoding="utf-8")
    shutil.rmtree(vdir, ignore_errors=True)
    return out
