"""The judge's rules as closed fields (1f5; owner 16 Dec: a checklist AND its own judgment, no keyword blocking, and it leaves alone what already
looks right). pipeline/director.py calls this module; how it is wired in: proof/2026-12-23_variety1f5/JUDGE.md.

  FINDING   every finding says what it is about (ABOUT), how serious it is (SEVERITY), and points: file, where, what, viewer, fix. sort_finding() reads
            only those fields, never the words: a hand finding always blocks (the owner's hands rule), everything else has the judge's own severity.
  AGAIN     a finding that cannot be read safely (a note that does not say what it is about, a blocking finding that points nowhere) is neither
            blocked nor dropped: complete() asks the judge once, without pictures, for the missing fields. If that fails, a blocking finding with a place still
            blocks; if nothing else blocks, the answer counts as no answer and the next judge takes over. It can never become a pass.
  QUIET     notes and "ok" findings never block and never reach the maker (for_maker()).
  CLOSED    one word per grip crop (hands), per picture (see-through gaps), per sound and variety question, per problem of the round before (earlier).
            Code maps the words. A judge's "ok" never clears a machine finding and a variety answer never clears anything.
  HOLES     mesh_holes(): places in a solid where a viewer looks through a missing face, measured on the triangles (no render).

SZ07 (the same hidden carrying hand was blocking in round 3 and a note in round 4) stays impossible three ways: about "hand" ignores the severity, the
grip crops have the word "hidden", and an earlier problem is asked again by name (gone, still, unsure) instead of being weighed anew.
"""

from __future__ import annotations

import json
import re
import struct
from pathlib import Path

from pipeline import intended, story_craft

ABOUT = ("hand", "gap", "model", "story", "light", "camera", "sound", "variety", "other")
SEVERITY = ("blocking", "note", "ok")
HAND_WORDS = ("ok", "inside", "gap", "odd", "jump", "hidden", "unsure")
GAP_WORDS = ("none", "open", "hole", "missing", "clip", "unsure")
GAP_OK = ("none", "open")
EARLIER_WORDS = ("gone", "still", "unsure")
YES_NO = ("yes", "no", "unsure")
FREE_IMAGES = 8                # director.ask_free sends the first eight files: the free judge is asked about no picture it does not get
RULES_CAP = 3200               # characters of rules() (they share JUDGE_BRIEF_CAP with the mistakes log)
ASK_CAP = 4200                 # characters of ask() without the lists of the film itself
MAX_EARLIER = 30
JUDGE_ONLY = ("judge:unlabelled", "judge:incomplete", "judge:unclear", "judge:none", "doubt", "hands:unanswered", "gaps:unanswered", "earlier:unanswered")

# ───────────────────────── the words for the judge ─────────────────────────
FINDING_RULES = """HOW YOU REPORT. You have a checklist and your own eye. Use both: report anything a viewer would read as a mistake, also when no question
asks for it. Leave alone what already looks right.
Every finding has these fields:
- about: ONE word: hand | gap | model | story | light | camera | sound | variety | other.
  hand = how a hand holds, carries, touches, takes or lets go of a thing, a thing that should be held and is not, a hand hovering as if it
  held something. Not hand: an arm that hangs idle, a hand's colour or size, a hanging lamp, a model's handle.
  gap = you can see through something solid, a face is missing, or one solid thing is stuck in another. Not gap: empty space in the frame.
  model = a thing or person looks wrong (type, era, region, size, shape). story = the picture does not show the sentence, or the order is wrong.
  light = light, colour, haze. camera = framing, cropping, cuts, movement. variety = the film's chosen option is not there: advice, it never blocks.
- severity: blocking = a viewer would notice it as a mistake. note = your taste, or polish nobody would miss. ok = you looked and it is right.
  A hand finding always blocks, so write one only for a hand that is wrong. A good hand is the word ok in "hands", nothing more.
- file: the name of the picture you see it in (script step: lines.json).  where: the time and the place in the picture (script step: the line id).
- what: what is wrong.  viewer: what a viewer would think or misunderstand.  fix: the one change that repairs it.
A finding without file, where and viewer does not count. Not sure where it is? Look again first.
Never ask for a change of something you called ok, and never write "none needed" as a finding: leave it out.
Put up to five things that must stay as they are in "right"."""

STRICT_RULES = """STRICT: go through the pictures one by one. For each: what is held, what is it held by, can I look through anything, does it show its
sentence? Then answer. Do not guess: unsure is an answer. Do not fill a list to look careful: no findings is a good answer when nothing is wrong."""

STEP_LINE = {
    "script": "This step has words only: findings are about story, model (a wrong thing in the models list), variety or other.",
    "look": "One still: judge light, models, gaps and hands in it. Movement and timing come later.",
    "rough": "A rough film: do not report render quality, noise or low resolution. Placement, hands, gaps, order and framing count.",
    "mid": "Final quality for the hook: everything counts except the parts still in rough quality.",
    "final": "The film as posted: everything counts, sound too.",
    "model": "One model: judge the thing itself. What the facts do not name is a note.",
}

HANDS_ASK = """HANDS: open EVERY grip crop and answer it with ONE word in "hands". Look at the edge where the hand meets the thing, then ask whether a
person would hold this thing there. A grip crop is cut close on purpose: never report its framing or what it cuts off.
- ok: fingers or fist close round the part a person would take (handle, neck, rim, both sides of a box) or the palm rests on it, and they touch.
- gap: air or background between the hand and the thing it should hold; the thing hangs under or beside the hand.
- inside: part of the hand is sunk into the thing, or the thing comes out through the hand where it cannot.
- odd: they touch, but no person would hold it so: by the blade or the hot part, by one corner, with the back of the hand, the wrist bent too far.
- jump: it holds another place of the thing than a moment before, without letting go.
- hidden: no hand can be seen on it, so the thing looks as if it carries itself. One hand clearly holding it is enough: then it is not hidden.
- unsure: you cannot tell. The figures have simple fists: a closed fist round a handle is ok, drawn fingers are not needed."""

GAPS_ASK = """SEE-THROUGH: answer EVERY picture below with ONE word in "gaps"; behind hole, missing and clip name the thing ("clip: pillow in the seat"). Look at each solid thing (box, wall, vehicle, furniture, roof) and ask: can I see
through it or into it where I should not?
- none: every solid thing is closed; nothing to report.
- open: there is an opening and it belongs there (an open door, lid or window, a rack, a fence, spokes): its edges are straight and clean, the
  material has thickness, and behind it is a real inside or the place behind.
- hole: a solid surface has an opening nobody built: torn or jagged edges, or the background shows through a wall, side or lid that should be closed.
- missing: a whole side, top or face is not there: you look into an empty shell or at paper-thin walls, and it is not a door, lid or window.
- clip: a solid thing is stuck in another solid thing or comes out through it.
- unsure: you cannot tell.
More than one? Name the worst: missing, hole, clip, then open, then none. Broken, torn or crashed on purpose, as the sentence says, is open.
For hole, missing and clip add a finding (about gap) that says where."""

STRANGE = ("floating", "flicker", "unfinished", "light")
STRANGE_ASK = """STRANGE: a finding that is nothing but one of these gets it in "strange", then the maker of the film is asked whether it is meant and has to prove it: floating = something is in the air without support; flicker = something is
suddenly there, gone or changed; unfinished = loose, bare or broken pieces; light = a sudden or odd light. Never for a hand, a body, a missing or extra person, words, or one thing stuck in another. Its second stands in "where". One thing for each finding: two things in the air are two findings, because one may be meant and the other not."""

SOUND_ASK = """SOUND (answers in "sound"): you cannot hear the film. The levels, the voice's clearness and the noise of the music were measured: a failed
sound row is already a fix, and a finding about loudness must quote its row. Judge from the cue list, the music plan and the pictures only what fits:
"""
SOUND_QUESTIONS = [
    "Does every scene's music have the mood of what the picture shows there (no cheerful track under a loss, no battle drums under a quiet trick)?",
    "Is the sound under every place the sound of that place (a harbour is not a street, a night yard is not a market)?",
    "Does every cue belong to a thing you can see at that moment, with the right weight (a parcel does not land like a safe)?",
    "Does every big visible event (a door, a crash, a machine starting) have its cue?",
]

VARIETY_ASK = """VARIETY (answers in "variety"): this film was given the options below so that it is unlike the last ten. Judge first whether the film is good, as
if you had never read them. Then answer. An option never excuses a mistake: a finding stays a finding, also when the option caused it.
"""
SEEN_LATER = ("cast: ", "place: ", "prop: ")      # options a viewer sees, not hears: asked again at look and rough (variety.BRIEF)
VARIETY_GOOD = "Without knowing the options: would a viewer watch this film to the end and understand it?"


HINDI_ASK = (      # every Hindi script; rows that begin with "?" are asked word for word
    "?Read every line aloud: would people really say it like this at home or in the bazaar? Name each line that sounds translated from English, like a newspaper or like a school book.",
    "?Does every line hold one act or one thing that the camera can show, and could a ten year old follow it at first hearing?",
)


def rules(step: str | None, strict: bool = False) -> str:
    """The finding rules for the fixed part of the judge's brief."""
    return "\n".join(x for x in (FINDING_RULES, STRICT_RULES if strict else "", STEP_LINE.get(str(step), "")) if x)


# ───────────────────────── what is asked about this film ─────────────────────────
def _base(f) -> str:
    return re.split(r"[\\/]", str(f or "").strip())[-1]


NOT_VIEWS = re.compile(r"^(?:\d\d_)?(?:sight_\d{4}\.png|grip_sheet_\w+\.jpg|g\d{2,}_|strip_|.*_grid\.)")      # a strip is too small to see a gap, a grid picture is its own picture once more


def views(packet: dict, strict: bool = False) -> list[dict]:
    """The pictures the gap question is asked about: the film's own, without the sight image, the grip sheet and the grip crops."""
    files = list(packet.get("files") or [])[: FREE_IMAGES if strict else None]
    crops = {_base(g.get("file")) for g in packet.get("grips") or []}
    own = [_base(f) for f in files if _base(f) not in crops and not NOT_VIEWS.match(_base(f))]
    return [{"id": f"v{i:02d}", "file": f} for i, f in enumerate(own, 1)]


def variety_rows(plan: dict | None, step: str, lang: str | None = None) -> list[str]:
    """What a viewer should notice of every chosen option of this step, one line each. A Hindi script is also asked about its Hindi, with or without a plan."""
    hindi = list(HINDI_ASK) if step == "script" and (lang or (plan or {}).get("lang")) == "hi" else []
    if not plan:
        return hindi
    from pipeline import variety

    chosen = variety.ids(plan)
    out = []
    for s in variety.BRIEF.get(step, ()):
        o = variety.menu_file(s)["options"].get(chosen.get(s)) if chosen.get(s) else None
        if o:
            out.append(f"{s}: {o['what']}")
            out += [f"?{q}" for q in ((o["p"].get("own") or {}).get("ask") or []) if step == "script"] if s == "structure" else []
    return out + hindi


def variety_questions(rows: list[str]) -> list[str]:
    return [VARIETY_GOOD, *(r[1:] if r.startswith("?") else f"Would a viewer notice this in the film? {r}" for r in rows)] if rows else []


def earlier_rows(fixes: list | None) -> list[dict]:
    """The problems judges named in the round before, to be asked again by name (not the machine's: those are measured again)."""
    out = [f for f in fixes or [] if str(f.get("kind", "")).startswith(("judge:blocking", "hands:", "gaps:", "earlier:")) and f.get("kind") not in JUDGE_ONLY]
    return [{"id": f"e{i:02d}", "about": f.get("about") or ("hand" if str(f.get("kind")).startswith("hands:") else "other"), "what": str(f.get("what", "")).removeprefix("still there: "),
             "where": f.get("where", ""), "fix": f.get("fix", "")} for i, f in enumerate(out[:MAX_EARLIER], 1)]


def ask(packet: dict, strict: bool = False) -> str:
    """The closed questions of this packet. packet: files, grips, step; optional gaps (True: ask the
    see-through word per picture), sound (True when the film has its mix), variety (rows from
    variety_rows), earlier (rows from earlier_rows)."""
    out = []
    if packet.get("grips"):
        out.append(HANDS_ASK)
    vs = views(packet, strict) if packet.get("gaps") else []
    if vs:
        out.append(GAPS_ASK + "\n" + "\n".join(f"{v['id']} = {v['file']}" for v in vs))
    if packet.get("sound"):
        out.append(SOUND_ASK + "\n".join(f"s{i}. {q} (yes, no, unsure)" for i, q in enumerate(SOUND_QUESTIONS, 1)))
    if packet.get("variety"):
        out.append(VARIETY_ASK + "\n".join(f"o{i}. {q} (yes, no, unsure)" for i, q in enumerate(variety_questions(packet["variety"]), 1)))
    if wanted := intended.ask(packet.get("intended") or [], packet.get("step")) if packet.get("intended") is not None else "":
        out.append(wanted)
    if packet.get("talk"):
        out.append(STRANGE_ASK)
    if packet.get("craft"):
        out.append(story_craft.ASK + "\n".join(f"c{i}. {q}" for i, q in enumerate(packet["craft"], 1)))
    if packet.get("earlier"):
        out.append('EARLIER (answers in "earlier"): these were mistakes in the round before. Look at each place again. gone = repaired; still = you can still see '
                   "it, also when it bothers you less now; unsure = you cannot tell.\n" + "\n".join(f"{e['id']}. {e['where']}: {e['what']}" for e in packet["earlier"]))
    return "\n\n".join(out)


def form(packet: dict, strict: bool = False) -> str:
    """The reply form. One list of findings: a fix lives inside its finding, so nothing is told twice."""
    parts = ['"film_sha": "<packet film_sha>"', '"sight": "<the number>"', '"verdict": "pass|fix|reject"', '"answers": {"<n>": "..."}']
    if packet.get("work") == "free" and not strict and not packet.get("repair"):
        parts[-1] = '"answers": {"<n>": "...", "w1": "yes|no|unsure: why", ... one for every W question}'
    elif strict:
        parts[-1] = '"answers": {"<n>": "yes, or no|unsure: the line or place and what is wrong there"}'
    if packet.get("grips"):
        parts.append('"hands": {"<grip id>": "' + "|".join(HAND_WORDS) + '"}')
    if packet.get("gaps") and views(packet, strict):
        parts.append('"gaps": {"v01": "' + "|".join(GAP_WORDS) + '"}')
    if packet.get("sound"):
        parts.append('"sound": {"s1": "yes|no|unsure"}')
    if packet.get("variety"):
        parts.append('"variety": {"o1": "yes|no|unsure"}')
    if packet.get("intended") is not None:
        parts += intended.form(packet["intended"], packet.get("step"))
    if packet.get("craft"):
        parts.append('"craft": {"c1": "<one sentence>"}')
    if packet.get("earlier"):
        parts.append('"earlier": {"e01": "gone|still|unsure"}')
    parts.append('"findings": [{"about": "' + "|".join(ABOUT) + '", "severity": "blocking|note", "file": "...", "where": "...", "what": "...", "viewer": "...", "fix": "..."' + (', "strange": "floating|flicker|unfinished|light, or leave it out"' if packet.get("talk") else "") + '}]')
    parts.append('"right": ["..."]')
    return "Reply with ONLY JSON: {" + ", ".join(parts) + "}"


# ───────────────────────── reading the answer ─────────────────────────
def _word(v) -> str:
    return str(v if v is not None else "").strip().lower()


def closed(v, words: tuple) -> str:
    """The word of a closed answer, also when the judge adds its reason ("gone: the hand is closed now"): the first word, when a stop or nothing follows it. Anything else stays as it is = no answer."""
    w = _word(v)
    m = re.match(r"\s*([a-z]+)\s*(?:$|[:.,;(\u2013\u2014-])", w)
    if not m or m[1] not in words or (m[1] in ("ok", "yes", "gone", "none", "on-purpose") and re.search(r"\b(?:but|except|however|although|though|still|only|almost|mostly|partly|unless)\b", w)):
        return w      # "ok, but the thumb is gone" is no ok: the question stays open
    return m[1]


def _known(name, packet: dict) -> bool:
    """Does this name a picture or file the judge was given? A packet without files (a text-only check) accepts every name."""
    have = {_base(f) for f in (packet.get("files") or [])} | {_base(g.get("file")) for g in packet.get("grips") or []} | {str(g.get("id")) for g in packet.get("grips") or []}
    have |= {v["id"] for v in views(packet)}
    if not have:
        return True
    bare = {re.sub(r"^\d\d_", "", h) for h in have}
    b = _base(name)
    return b in have or re.sub(r"^\d\d_", "", b) in bare or b == "lines.json"


def lacks(f: dict, packet: dict) -> list[str]:
    """The fields a finding needs before anybody acts on it, and does not have."""
    out = [k for k in ("where", "viewer") if not str((f.get(k) or (f.get("time") if k == "where" else "")) or "").strip()]
    if not str(f.get("file") or "").strip() or not _known(f.get("file"), packet):
        out.insert(0, "file")
    return out


def sort_finding(f, packet: dict | None = None, asked: bool = False) -> str:
    """One finding -> "block", "note", "ok" or "again", from its closed fields only. asked: the judge was already asked for the missing fields; a
    blocking finding that at least says what and where then blocks as it is (a named problem is never lost for want of a file name)."""
    if not isinstance(f, dict):
        return "again"                       # a bare sentence: nobody knows what it is about or where
    about, sev = _word(f.get("about")), _word(f.get("severity"))
    if about == "hand":
        return "block"                       # always, whatever severity, whatever is missing (the owner's hands rule; SZ07)
    if about == "variety":
        if sev not in ("note", "ok") and not asked:
            return "again"                          # called blocking: is it a real fault under a wrong name? asked once
        return "ok" if sev == "ok" else "note"      # the form a plan proposed is advice, whatever severity (owner, 26 December 2026: nothing compulsory)
    if sev in ("note", "ok"):
        return sev if about in ABOUT else "again"      # unlabelled: it may be a hand called a note
    short = lacks(f, packet or {})
    if asked and str(f.get("what") or "").strip():
        short = [k for k in short if k == "where"]
    return "again" if short else "block"    # blocking, or no severity: serious until it says otherwise; "about" alone is no reason to lose it


def _items(answer: dict) -> list:
    """Findings and the older "fixes" list as one list; a fix told again in the same words is the finding, not a second one."""
    found = list(answer.get("findings") or [])
    told = {_word(f.get("what")) for f in found if isinstance(f, dict)}
    return found + [f for f in answer.get("fixes") or [] if not (isinstance(f, dict) and _word(f.get("what")) in told)]


def read(answer: dict, packet: dict, strict: bool = False) -> dict:
    """The judge's findings after complete(), sorted: {"fixes": for the maker, "notes": for the log only, "again": what could not be read, "right": leave alone}."""
    out: dict = {"fixes": [], "notes": [], "again": [], "right": [str(r)[:200] for r in (answer.get("right") or []) if r][:5]}
    for f in _items(answer):
        how = sort_finding(f, packet, asked=True)
        if how == "block" and isinstance(f, dict) and f.get("intended") and intended.excuses(f, answer, packet.get("intended") or [], packet.get("step")):
            how = "note"                     # the script wants it, the judge says it is clear, and kind and second fit (intended.py)
        if how == "ok":
            continue
        g = f if isinstance(f, dict) else {"what": str(f)}
        row = {"kind": "judge:blocking", "about": _word(g.get("about")) if _word(g.get("about")) in ABOUT else "other", "file": _base(g.get("file")),
               "where": " ".join(x for x in (_base(g.get("file")), str(g.get("where") or g.get("time") or "")) if x), "what": str(g.get("what", "")), "viewer": str(g.get("viewer") or ""), "fix": str(g.get("fix", ""))}
        if packet.get("talk") and _word(g.get("strange")) in STRANGE and row["about"] not in ("hand", "gap"):
            row["strange"] = _word(g["strange"])      # the maker is asked about it (maker_talk.py); a hand and one thing stuck in another never
        if how == "again":
            note = _word(g.get("severity")) in ("note", "ok")
            row["kind"] = "judge:unlabelled" if note else "judge:incomplete"
            row["missing"] = ["about"] if note else (lacks(g, packet) if isinstance(f, dict) else ["about", "file", "where", "viewer"])
        out["again" if how == "again" else "notes" if how == "note" else "fixes"].append(row)
    return out


REPAIR = ("You judged a film and some of your findings miss a field. Do not judge again, do not add or drop a finding: only fill in what is missing, from what the "
          "finding itself says.\n- about: hand | gap | model | story | light | camera | sound | variety | other. hand = how a hand holds, carries, touches, takes or lets go "
          "of a thing, a thing that should be held and is not, or a hand hovering as if it held something; not hand: an idle arm, a hand's colour or size, a hanging lamp, a "
          "model's handle. gap = you can see through something solid, a face is missing, or one solid thing is stuck in another.\n- file: one of FILES.  where: time and place in the "
          "picture.  A finding that says variety and blocking: which real fault does the viewer see (one of the other words)? Is there none, only another form than planned, answer variety.  viewer: what a viewer would think is wrong.\nA field you cannot fill from the finding: leave it out.\n")


def repair_prompt(answer: dict, packet: dict) -> str | None:
    """A text-only call for the missing fields; None when every finding can be read."""
    rows = []
    for i, f in enumerate(_items(answer), 1):
        if isinstance(f, dict) and sort_finding(f, packet) == "again":
            need = ["about"] if _word(f.get("severity")) in ("note", "ok") or _word(f.get("about")) == "variety" else lacks(f, packet)
            rows.append({"n": i, "fill": need, **{k: f[k] for k in ("severity", "about", "file", "time", "where", "what", "viewer", "fix") if f.get(k)}})
    if not rows:
        return None
    names = [_base(f) for f in packet.get("files") or []]
    return (REPAIR + "\nFILES: " + ", ".join(names or ["lines.json"]) + "\nFINDINGS:\n" + json.dumps(rows, ensure_ascii=False, indent=1)
            + '\n\nReply with ONLY JSON: {"<n>": {"about": "...", "file": "...", "where": "...", "viewer": "..."}} with only the fields in "fill".')


def complete(answer: dict, packet: dict, call) -> dict:
    """Ask once for the missing fields (call(prompt, []) -> text) and put them in. Only empty or unknown fields are filled: the repair can turn a note
    into a hand finding, never a blocking finding into a note, and it cannot remove one."""
    prompt = repair_prompt(answer, packet)
    if prompt is None or call is None:
        return answer
    try:
        m = re.search(r"\{.*\}", call(prompt, []) or "", re.DOTALL)
        got = json.loads(m.group(0)) if m else {}
    except Exception:  # noqa: BLE001 - no repair: the finding stays unread, which is never a pass
        got = {}
    items = [dict(f) if isinstance(f, dict) else f for f in _items(answer)]
    for i, f in enumerate(items, 1):
        g = got.get(str(i)) if isinstance(got, dict) else None
        if not isinstance(f, dict) or not isinstance(g, dict) or sort_finding(f, packet) != "again":
            continue
        for k in ("about", "file", "where", "viewer"):
            old = f.get(k) or (f.get("time") if k == "where" else None)
            bad = not old or (k == "about" and (_word(old) not in ABOUT or (_word(old) == "variety" and _word(g.get(k)) in ABOUT))) or (k == "file" and not _known(old, packet))
            if bad and str(g.get(k) or "").strip():
                f[k] = g[k]
    return {**answer, "findings": items, "fixes": []}


# ───────────────────────── the closed answers ─────────────────────────
HAND_SAYS = {"inside": "the hand clips into the prop", "gap": "a gap between the hand and the prop", "odd": "a grip no real person would use",
             "jump": "the hand jumps to another place on the prop", "hidden": "no hand can be seen on the prop: it looks unheld"}
GAP_SAYS = {"hole": ("a hole in something solid", "close the surface; an opening needs clean edges, thickness and a real inside"),
            "missing": ("a side or face is missing: an empty shell", "build the missing face; a part that really opens needs walls with thickness and an inside"),
            "clip": ("one solid thing is stuck in another", "move them apart until they only touch")}


def closed_fixes(answer: dict, packet: dict, strict: bool = False) -> tuple[list[dict], list[dict]]:
    """The gap, sound, variety and earlier words -> (fixes, doubts). The hands stay in director.hand_fixes (same words plus "hidden"). A missing or
    unknown answer is a doubt: for the strict judge and for free-model work doubt = reject, for Claude a row nobody vouched for, so not a pass."""
    fixes, doubts, hard = [], [], strict or packet.get("work") == "free"

    def doubt(kind, what, where):
        doubts.append({"kind": "doubt" if hard else kind, "about": "other", "what": what, "where": where, "fix": "judge this one again"})

    said = answer.get("gaps") if isinstance(answer.get("gaps"), dict) else {}
    for v in views(packet, strict) if packet.get("gaps") else []:
        a = closed(said.get(v["id"], said.get(v["file"])), GAP_WORDS)
        if a in GAP_SAYS:
            thing = _word(said.get(v["id"], said.get(v["file"])))[len(a):].strip(" :.,;()-\u2013\u2014")
            one = next((f for f in fixes if f["kind"] == f"gaps:{a}" and f["thing"] == thing), None)
            if one:      # the same fault in five pictures is one fault: on 28 Dec a pillow counted 11 times and turned "fix" into "reject"
                one["where"] += ", " + v["file"]
            else:
                fixes.append({"kind": f"gaps:{a}", "about": "gap", "what": GAP_SAYS[a][0] + (f": {thing}" if thing else ""), "thing": thing, "where": v["file"], "fix": GAP_SAYS[a][1]})
        elif a not in GAP_OK and not intended.opening(a, answer, packet.get("intended") or [], v["file"]):
            doubt("gaps:unanswered", f"{v['file']}: the judge did not say whether a solid thing can be seen through", v["file"])
    fixes += intended.fixes(answer, packet.get("intended") or [])
    said = answer.get("sound") if isinstance(answer.get("sound"), dict) else {}
    for i, q in enumerate(SOUND_QUESTIONS if packet.get("sound") else [], 1):
        a = closed(said.get(f"s{i}"), YES_NO)
        if a == "no":
            fixes.append({"kind": "judge:no", "about": "sound", "what": q, "where": f"sound s{i}", "fix": "change the cue or the track the judge names (audio/)"})
        elif a != "yes":
            doubt("sound:unanswered", f"sound question {i} is not answered: {q}", f"sound s{i}")
    said = answer.get("variety") if isinstance(answer.get("variety"), dict) else {}
    for i, q in enumerate(variety_questions(packet.get("variety") or []), 1):
        a = closed(said.get(f"o{i}"), YES_NO)
        if a == "no":
            story = i == 1 or not q.startswith("Would a viewer notice this")      # the good-film question and the ones asked word for word
            if not story:      # an option of the plan that did not come through: advice (the answer stays in the record), never a block
                continue
            fixes.append({"kind": "judge:no", "about": "story" if story else "variety", "what": q + (f" The judge: {said[f'o{i}']}" if len(str(said[f"o{i}"])) > 3 else ""), "where": f"variety o{i}",
                          "fix": "make the film clear and worth watching first" if i == 1 else "write the lines the judge names again until the answer is yes" if story else "carry the option out so that a viewer notices it; every quality rule stays as it is"})
        elif a == "unsure" and packet.get("step") == "script" and q.split("? ", 1)[-1].startswith(SEEN_LATER):
            continue      # no picture exists yet: the look and the rough judge get the same question with pictures; a "no" still counts here
        elif a != "yes" and (i == 1 or not q.startswith("Would a viewer notice this")):
            doubt("variety:unanswered", f"variety question {i} is not answered: {q}", f"variety o{i}")
    said = answer.get("earlier") if isinstance(answer.get("earlier"), dict) else {}
    for e in packet.get("earlier") or []:
        a = closed(said.get(e["id"]), EARLIER_WORDS)
        if a == "still":
            fixes.append({"kind": "earlier:still", "about": e["about"], "what": f"still there: {e['what']}", "where": e["where"], "fix": e["fix"]})
        elif a != "gone":
            doubt("earlier:unanswered", f"nobody said whether this is repaired: {e['what']}", e["where"])
    return fixes, doubts


def settle(answer: dict, packet: dict, strict: bool = False, others: int = 0) -> dict:
    """The whole answer -> {"verdict", "fixes", "notes", "right", "readable"}. others: problems and doubts code found elsewhere (hands, yes/no questions).
    The word follows the findings: a "fix" that rests on notes alone is a pass, a "pass" with a blocking finding is a fix. "reject" stays reject.
    readable False: nothing blocks but something could not be read; the caller takes it as no answer and asks the next judge."""
    got = read(answer, packet, strict)
    closed, doubts = closed_fixes(answer, packet, strict)
    fixes = got["fixes"] + closed
    v = _word(answer.get("verdict"))
    v = v if v in ("pass", "fix", "reject") else None
    readable = not (got["again"] and not fixes and not doubts and not others)
    if doubts:
        v = "reject" if v == "reject" or any(d["kind"] == "doubt" for d in doubts) else "fix"
    elif fixes or others:
        v = "reject" if v == "reject" else "fix"
    elif v == "fix":
        if got["notes"]:
            v = "pass"                       # taste only: the owner's rule, a note never blocks
        else:
            readable = False                 # "fix" without saying what: no answer
    return {"verdict": v, "fixes": fixes + doubts, "notes": got["notes"] + got["again"], "right": got["right"], "readable": readable and v is not None}


def for_maker(fixes: list | None, right: list | None = None) -> list[dict]:
    """What the maker gets: only what can be repaired in the film. Rows for the judge (judge again) stay out; what is right is named, so it stays."""
    out = [f for f in fixes or [] if f.get("kind") not in JUDGE_ONLY and not str(f.get("kind", "")).endswith(":unanswered")]
    if out and right:
        out.append({"kind": "keep", "about": "other", "what": "leave these exactly as they are: " + "; ".join(right), "where": "whole film", "fix": "change nothing here"})
    return out


# ───────────────────────── measured: hands (session 3's tool) ─────────────────────────
MEASURE_LINE = re.compile(r"^FAIL ([\d.]+) s (.*?) on (.*?): (.*)$")


def measured_hands(log: str) -> list[dict]:
    """The lines of hand_rules.mjs -> fixes. Its limits and its verdict stay in that file; a pass there never clears a judge's word."""
    out = []
    for ln in (log or "").splitlines():
        m = MEASURE_LINE.match(ln.strip())
        for part in m.group(4).split(" | ") if m else []:
            rule, _, what = part.partition(": ")
            out.append({"kind": f"hand-measure:{rule}", "about": "hand", "what": what or rule, "where": f"{m.group(1)} s {m.group(2)} on {m.group(3)}",
                        "fix": "hold it where a person does: the fist closed round the handle, the forearm in line with the hand"})
    return out


# ───────────────────────── measured: holes in a solid ─────────────────────────
def glb_parts(path: Path) -> list[dict]:
    """A .glb -> [{"name", "tris": (n, 3, 3) metres in the model's frame, "double": is the material drawn from both sides, "clear": glass}]."""
    import numpy as np

    raw = Path(path).read_bytes()
    n = struct.unpack_from("<I", raw, 12)[0]
    j, blob = json.loads(raw[20:20 + n]), raw[20 + n + 8:]
    kind = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    wide = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def acc(i):
        a = j["accessors"][i]
        v, dt, w = j["bufferViews"][a["bufferView"]], np.dtype(kind[a["componentType"]]), wide[a["type"]]
        at, step = v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride") or dt.itemsize * w
        rows = np.lib.stride_tricks.as_strided(np.frombuffer(blob, np.uint8, offset=at, count=step * (a["count"] - 1) + dt.itemsize * w), (a["count"], dt.itemsize * w), (step, 1))
        return np.frombuffer(rows.tobytes(), dt).reshape(a["count"], w)

    def local(nd):
        if "matrix" in nd:
            return np.array(nd["matrix"], float).reshape(4, 4).T
        x, y, z, w = nd.get("rotation", (0, 0, 0, 1))
        m = np.eye(4)
        m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                              [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(nd.get("scale", (1, 1, 1)))
        m[:3, 3] = nd.get("translation", (0, 0, 0))
        return m

    out: list[dict] = []

    def walk(i, up, name):
        nd = j["nodes"][i]
        m, name = up @ local(nd), nd.get("name") or name
        for p in j["meshes"][nd["mesh"]]["primitives"] if "mesh" in nd else []:
            if p.get("mode", 4) != 4 or "POSITION" not in p["attributes"]:
                continue
            pos = acc(p["attributes"]["POSITION"]).astype(float)
            pos = pos @ m[:3, :3].T + m[:3, 3]
            idx = acc(p["indices"]).ravel().astype(int) if "indices" in p else np.arange(len(pos))
            tris = pos[idx[: len(idx) // 3 * 3]].reshape(-1, 3, 3)
            mat = j.get("materials", [{}])[p["material"]] if "material" in p else {}
            out.append({"name": name, "tris": tris[:, ::-1] if np.linalg.det(m[:3, :3]) < 0 else tris, "double": bool(mat.get("doubleSided")), "clear": mat.get("alphaMode") == "BLEND"})
        for c in nd.get("children", []):
            walk(c, m, name)

    for r in j["scenes"][j.get("scene", 0)]["nodes"]:
        walk(r, np.eye(4), "?")
    return out


def _loops(tris, tol):
    """Where a surface ends: [(points of one connected rim)] of every edge that only one triangle uses. Flat sheets (a label, a decal, a painted
    plane) have a rim by nature and are left out."""
    import numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    _, ids = np.unique(np.round(tris.reshape(-1, 3) / tol).astype(np.int64), axis=0, return_inverse=True)
    t = ids.reshape(-1, 3)
    pts = np.zeros((t.max() + 1, 3))
    pts[t.ravel()] = tris.reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    if not len(t):
        return []
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
    u, n = np.unique(e, axis=0, return_counts=True)
    size = len(pts)

    def groups(edges):
        return connected_components(coo_matrix((np.ones(len(edges)), (edges[:, 0], edges[:, 1])), shape=(size, size)), directed=False)[1]

    part, rim = groups(e), u[n == 1]
    if not len(rim):
        return []
    flat = {}
    for c in np.unique(part[rim[:, 0]]):
        q = pts[np.unique(t[part[t[:, 0]] == c])]
        s = np.linalg.svd(q - q.mean(0), compute_uv=False)
        flat[c] = len(q) < 4 or s[-1] / np.sqrt(len(q)) < 2 * tol
    rim = rim[[not flat[c] for c in part[rim[:, 0]]]]
    if not len(rim):
        return []
    g = groups(rim)
    return [pts[np.unique(rim[g[rim[:, 0]] == k])] for k in np.unique(g[rim[:, 0]])]


def mesh_holes(parts: list[dict], allow: tuple | list = (), least: float = .015, below: bool = False) -> list[dict]:
    """Holes a viewer can look into: a rim in a solid part through which, from outside the whole model, the first thing seen is the back of a face (it is
    not drawn: the model looks hollow). least: the smallest rim, as a share of the model's size (1.5 % = about 15 px when the model fills a phone's width).
    allow: parts that are open by design. below: also look from under the model (no camera of ours does). A part drawn from both sides is an open vessel
    (a bowl, a sack's mouth): no hole here, the judge's gap question decides. Not seen by this check: a hole with another drawn face right behind it (a
    bag's lining), and one solid stuck in another. -> [{"part", "at", "size", "seen": from how many directions}]"""
    import numpy as np

    solid = [p for p in parts if not p.get("clear") and len(p["tris"])]
    if not solid:
        return []
    every = np.concatenate([p["tris"] for p in solid]).astype(float)
    both = np.concatenate([np.full(len(p["tris"]), bool(p.get("double"))) for p in solid])
    size = float(np.linalg.norm(np.ptp(every.reshape(-1, 3), axis=0)))
    a, e1, e2 = every[:, 0], every[:, 1] - every[:, 0], every[:, 2] - every[:, 0]
    normal = np.cross(e1, e2)
    grid = np.array([d for d in np.ndindex(5, 5, 5) if 0 in d or 4 in d], float) - 2      # looking directions, all round; +y looks up from below
    dirs = [d / np.linalg.norm(d) for d in grid if below or d[1] <= 0]
    out = []
    for p in solid:
        if p["name"] in allow or p.get("double"):
            continue
        for rim in _loops(np.asarray(p["tris"], float), max(size * 1e-5, 1e-6)):
            wide = float(np.linalg.norm(np.ptp(rim, axis=0)))
            if wide < least * size:
                continue
            c, seen = rim.mean(0), 0
            face = np.linalg.svd(rim - c)[2][-1]
            for d in dirs:                     # look from outside along d, through the middle of the rim
                if abs(d @ face) < .2:
                    continue                   # along the rim, not into it
                o = c - d * size * 2
                h = np.cross(d, e2)
                det = (e1 * h).sum(1)
                ok = np.abs(det) > 1e-14
                f = np.where(ok, 1 / np.where(ok, det, 1), 0)
                s = o - a
                uu = f * (s * h).sum(1)
                q = np.cross(s, e1)
                vv, dist = f * (q @ d), f * (e2 * q).sum(1)
                hit = ok & (uu >= 0) & (vv >= 0) & (uu + vv <= 1) & (dist > 0)
                # single-sided faces seen from behind are not drawn: look on through them, but remember them
                front = hit & (both | (normal @ d < 0))
                first = dist[front].min() if front.any() else np.inf
                behind = hit & ~front & (dist < first) & (dist > size * 2 - 1e-6 * size)
                seen += bool(first > size * 2 - 1e-6 * size and behind.any())
            if seen >= 2:
                out.append({"part": p["name"], "at": [round(float(x), 3) for x in c], "size": round(wide, 3), "seen": seen})
    return sorted(out, key=lambda r: -r["size"])


def hole_fixes(holes: list[dict]) -> list[dict]:
    return [{"kind": "mesh:hole", "about": "gap", "what": f"part '{h['part']}' has a hole {h['size']} m wide: a viewer looks through a missing face", "where": f"model at {h['at']}",
             "fix": "close the face, or build the opening with thick edges and an inside and name the part as open"} for h in holes]


if __name__ == "__main__":      # python -m pipeline.judge_rules model.glb [open part ...]
    import sys

    bad = mesh_holes(glb_parts(Path(sys.argv[1])), sys.argv[2:])
    print(json.dumps(bad, indent=1) if bad else "no hole found")
    sys.exit(1 if bad else 0)
