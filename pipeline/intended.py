"""What the script wants is right, even when it looks broken (owner, 26 December 2026): a ghost, a cut-open boiler, a man hanging upside down.

"intended" in lines.json: [{"what": one of WHAT, "who": "<person or thing>", "line": "<id>", "to": "<last line id, if it lasts longer>", "proof": "<words of that line>", "looks": "<how it looks when it is right>",
"match": "<part of the object's name in film.js, for the machine checks; it holds a word of who>"}]. The words of the proof must stand in the line, and the director's judge must say yes, at the script or at the look, before
anything is drawn as a film. Both are kept in qc/<slug>/intended.json. An entry that comes later, or was changed, counts for nothing: nobody can excuse a fault that was found.
An entry excuses its own kinds of fault, on its own person or thing, in its own seconds. Hands, captions and sound are never excused. What is wanted and cannot be seen clearly is a fault.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

WHAT = {      # what the script may want: what it is, and the kinds of fault (film_judge.KINDS) it can be mistaken for
    "ghost": ("a figure that is see-through, glides or passes through things", ("see-through", "clipping", "floating", "flicker", "light")),
    "see-inside": ("an x-ray, a wall gone, a thing cut open or taken apart so that its inside is seen", ("see-through", "clipping", "cut-off", "unfinished", "flicker", "floating")),
    "floating": ("somebody or something hangs in the air or flies", ("floating",)),
    "frozen": ("somebody or something stands still while the rest moves", ("body", "flicker", "story")),
    "size": ("giant or tiny", ("body", "flicker", "story", "cut-off")),
    "upside-down": ("on the head, tilted, on the ceiling", ("body", "floating", "story")),
    "broken": ("bursts, breaks, is torn or crushed", ("unfinished", "flicker", "clipping", "floating", "see-through", "body")),
    "missing-part": ("a part is gone: a wheel, a wall, an arm", ("body", "unfinished", "see-through")),
    "magic": ("appears, vanishes or changes into something", ("flicker", "floating", "clipping", "story", "see-through")),
    "dream": ("a dream or a memory with its own light and rules", ("light", "flicker", "story", "floating")),
}
ABOUT = {"see-through": "gap", "clipping": "gap", "cut-off": "camera", "body": "model", "unfinished": "model", "floating": "model", "flicker": "model", "light": "light", "story": "story"}
SCRIPT_STEP, APPROVE = "script", ("script", "look")
PAD = .4                                  # seconds an entry reaches over its lines
FIELDS = ("what", "who", "line", "to", "proof", "looks")

MAKER = """WHAT THE SCRIPT WANTS ALTHOUGH IT LOOKS BROKEN: list it in "intended" of lines.json before anything is drawn, else the judges call it a fault:
[{"what": "%s", "who": "<person or thing>", "line": "<id>", "to": "<last line id, only if it lasts longer>", "proof": "<two or more words of that very line>", "looks": "<how it looks when it is right>"}].
Only what the words of the line really say. Nothing of that kind in the story = an empty list.""" % "|".join(WHAT)


def _json(p: Path):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def _plain(s) -> str:
    return " ".join(re.findall(r"[\w\u0900-\u0963\u0966-\u097f]+", str(s or "").lower()))


def key(e: dict) -> str:
    return hashlib.sha256(json.dumps([_plain(e.get(k)) for k in FIELDS], ensure_ascii=False).encode()).hexdigest()[:12]


def book(ep: Path) -> Path:
    return Path(ep).resolve().parents[1] / "qc" / Path(ep).name / "intended.json"


def why_not(e, lines: dict) -> str:
    """What is wrong with an entry, from code alone; "" = it may be asked."""
    if not isinstance(e, dict) or e.get("what") not in WHAT:
        return "what is one of " + ", ".join(WHAT)
    if not _plain(e.get("who")):
        return "who or what it is about is missing"
    if e.get("line") not in lines or (e.get("to") and e["to"] not in lines):
        return f"there is no line {e.get('line')} / {e.get('to')}"
    proof = _plain(e.get("proof"))
    if len(proof.split()) < 2 or f" {proof} " not in f" {_plain(lines[e['line']])} ":
        return f"the words \"{e.get('proof')}\" do not stand in line {e['line']}"
    return ""


def _lines(ep: Path) -> tuple[dict, list]:
    j = _json(Path(ep) / "lines.json")
    rows = j.get("lines", []) if isinstance(j, dict) else j
    want = j.get("intended") if isinstance(j, dict) else None
    return {x.get("id"): x.get("text", "") for x in rows if isinstance(x, dict)}, want if isinstance(want, list) else []


def span(ep: Path, e: dict) -> tuple[float, float] | None:
    ids = [e.get("line"), e.get("to") or e.get("line")]
    t = [(w["t0"], w["t1"]) for w in _json(Path(ep) / "timeline.json").get("words") or [] if w.get("line") in ids]
    return (max(0, round(min(a for a, _ in t) - PAD, 2)), round(max(b for _, b in t) + PAD, 2)) if t else None


def approved(ep: Path | None) -> list[dict]:
    """The entries that count: approved by the judge before the film was drawn, unchanged since, their words still in the line."""
    if not ep:
        return []
    lines, want = _lines(ep)
    now = {key(e) for e in want if isinstance(e, dict)}
    out = []
    for e in _json(book(ep)).get("rows") or []:
        if (e.get("by") == "judge" or key(e) in now) and not why_not(e, lines):
            t = span(ep, e)
            out.append({**{k: e.get(k) for k in FIELDS}, "id": f"i{len(out) + 1}", "said": lines[e["line"]], **({"t0": t[0], "t1": t[1]} if t else {})})
    return out


def for_packet(ep: Path, step: str) -> list[dict]:
    """The rows a judge of this step is asked about: at the script and the look the ones nobody has approved yet are among them."""
    rows = approved(ep)
    if step in APPROVE:
        lines, want = _lines(ep)
        have = {key(e) for e in rows}
        for e in want:
            if isinstance(e, dict) and key(e) in have:
                continue
            bad = why_not(e, lines)
            e = e if isinstance(e, dict) else {}
            rows.append({**{k: e.get(k) for k in FIELDS}, "id": f"i{len(rows) + 1}", "said": lines.get(e.get("line"), ""), "new": True, **({"bad": bad} if bad else {})})
    return rows


def keep(ep: Path, step: str, rows: list[dict], answer: dict | None) -> None:
    """After the judge of the script or the look: what it said yes to is written down. The judge of the script may also name what the writer forgot to list."""
    if step not in APPROVE or not isinstance(answer, dict):
        return
    lines, _ = _lines(ep)
    said = answer.get("intended") if isinstance(answer.get("intended"), dict) else {}
    new = [{k: e.get(k) for k in FIELDS} | {"step": step} for e in rows if e.get("new") and not e.get("bad") and _plain(said.get(e["id"])).startswith("yes")]
    if step == SCRIPT_STEP:
        new += [{k: e.get(k) for k in FIELDS} | {"step": step, "by": "judge"} for e in answer.get("intended_add") or [] if not why_not(e, lines)]
    old = _json(book(ep)).get("rows") or []
    have = {key(e) for e in old}
    if new := [e for e in new if key(e) not in have]:
        book(ep).parent.mkdir(parents=True, exist_ok=True)
        book(ep).write_text(json.dumps({"rows": old + new}, ensure_ascii=False, indent=1), encoding="utf-8")


def ask(rows: list[dict], step: str | None) -> str:
    """The block of the still judge; "" when nothing is wanted (the prompt is then the same as without this file)."""
    new, old = [e for e in rows if e.get("new") and not e.get("bad")], [e for e in rows if not e.get("new")]
    out = []
    show = lambda e: f"{e['id']}. {e['what']} ({WHAT[e['what']][0]}): {e['who']}, " + (f"{e['t0']:.1f}-{e['t1']:.1f} s, " if "t0" in e else "") + f"line {e['line']} \"{e['said']}\". Right when: {e.get('looks') or 'it is clearly meant'}"
    if new:
        out.append('WANTED (answers in "intended", one word: yes, no, unsure): the film maker says the script wants these although they look broken. yes only when the words of the line really say it, or, for see-inside, '
                   "when the line explains what is inside a thing or how it works. A thing that would only excuse a mistake = no.\n" + "\n".join(map(show, new)))
    if old:
        can = [e["id"] for e in old if "see-through" in WHAT[e["what"]][1]]      # "meant" for any other kind is no answer: the judge must know that before it answers
        out.append('WANTED BY THE SCRIPT, it is right (answers in "intended", one word: clear, unclear, absent): clear = one sees that it is meant; unclear = it looks like a mistake; absent = these pictures do not show its moment. '
                   'It holds only for that person or thing and those seconds; everything else on the same figure (hand, face, another thing stuck in it) counts as always. A finding that is nothing but the wanted thing gets '
                   '"intended": "<id>" and its second in "where". '
                   + (f'A picture whose only opening is the wanted one is answered "meant <id>" in "gaps" (only {", ".join(can)}).' if can else 'None of them is an opening: "gaps" gets its usual words, never "meant".') + "\n" + "\n".join(map(show, old)))
    if step == SCRIPT_STEP:
        out.append('FORGOTTEN (answers in "intended_add", usually []): does a line want a picture that a viewer could take for a mistake (%s) and is it not listed above? Then one entry: {"what": "<one of these words>", '
                   '"who": "...", "line": "<id>", "proof": "<two or more words of that line, exactly>", "looks": "<how it looks when it is right>"}. Only what the words say.' % ", ".join(WHAT))
    return "\n\n".join(out)


def form(rows: list[dict], step: str | None) -> list[str]:
    return (['"intended": {"i1": "..."}'] if any(not e.get("bad") for e in rows) else []) + (['"intended_add": []'] if step == SCRIPT_STEP else [])


def _entry(name, answer: dict, rows: list[dict]) -> dict | None:
    said = answer.get("intended") if isinstance(answer.get("intended"), dict) else {}
    m = re.search(r"\bi\d+\b", str(name or "").lower())
    return next((e for e in rows if m and e["id"] == m[0] and not e.get("new") and _plain(said.get(e["id"])) == "clear"), None)


def seconds(text) -> list[float]:
    return [float(x) for x in re.findall(r"(?<![\d.])(\d{1,3}\.\d+)(?=\s*(?:s\b|-|\u2013|\.jpg|\.png|_|$|,|\)))", str(text or ""))]


def excuses(finding: dict, answer: dict, rows: list[dict], step: str | None) -> bool:
    """Is this finding nothing but the wanted thing? The judge says so, code checks kind and time."""
    e = _entry(finding.get("intended"), answer, rows)
    if not e or _plain(finding.get("about")) not in {ABOUT[k] for k in WHAT[e["what"]][1]}:
        return False
    ts = seconds(f"{finding.get('where') or ''} {finding.get('time') or ''}") or seconds(finding.get("file"))
    return step == "look" or bool("t0" in e and ts and all(e["t0"] <= t <= e["t1"] for t in ts))


def opening(word: str, answer: dict, rows: list[dict], file: str = "") -> bool:
    """The word "meant i1" for a picture with an opening."""
    e = _entry(word, answer, rows) if str(word).startswith("meant") else None
    ts = seconds(file)
    return bool(e and "see-through" in WHAT[e["what"]][1] and (not ts or "t0" not in e or any(e["t0"] <= t <= e["t1"] for t in ts)))


def fixes(answer: dict, rows: list[dict]) -> list[dict]:
    """A wanted thing whose words are not there, that the judge refused, or that does not look meant."""
    said, out = answer.get("intended") if isinstance(answer.get("intended"), dict) else {}, []
    for e in rows:
        a = _plain(said.get(e["id"]))
        if e.get("bad"):
            out.append({"kind": "intended:no-proof", "about": "story", "what": f"intended {e['id']}: {e['bad']}", "where": "lines.json", "fix": "quote the words of the line that want it, or take the entry out"})
        elif e.get("new") and not a.startswith("yes"):
            out.append({"kind": "intended:refused", "about": "story", "what": f"the script does not want this: {e['what']}, {e['who']}, line {e['line']}", "where": "lines.json", "fix": "take the entry out of intended and draw it as it should be"})
        elif not e.get("new") and a == "unclear":
            out.append({"kind": "intended:unclear", "about": "story", "what": f"wanted by line {e['line']} but it looks like a mistake: {e['what']}, {e['who']}", "where": f"{e['t0']:.2f}-{e['t1']:.2f} s" if "t0" in e else f"line {e['line']}",
                        "fix": f"make it clearly meant: {e.get('looks') or WHAT[e['what']][0]}"})
    return out


# ───────────────────────── the film judge ─────────────────────────
def for_fault(f: dict, rows: list[dict]) -> list[dict]:
    """The entries a fault of the film may be: kind and seconds fit (the person is for the eye)."""
    return [e for e in rows if "t0" in e and f["kind"] in WHAT[e["what"]][1] and e["t0"] - .1 <= f["from"] and f["to"] <= e["t1"] + .1]


ASK_MEANT = """A short animated film was read for faults. Its script WANTS a few things that look broken. For each fault below: is it nothing but the wanted thing? Look at the pictures.
{style}
says: meant = the fault is exactly the wanted thing, on that very person or thing, and a viewer sees that it is meant; fault = it is on another person or thing, it is something else (a wrong hand, a wrong face, another thing stuck in
it), or it looks like a mistake; unsure = these pictures do not settle it.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"says": "meant|fault|unsure", "what": "<what you see, up to 20 words>"}}, ...}}"""
ASK_SHOWN = """The script of a short animated film wants the things below. Each picture shows the seconds of its line, the time stands on each frame. Does a viewer see it, and see that it is meant?
{style}
says: clear = it is there and clearly meant; unclear = it is there but looks like a mistake of the film; missing = it is not there.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"says": "clear|unclear|missing", "what": "<what you see, up to 20 words>"}}, ...}}"""


def row(e: dict) -> str:
    return f"{e['what']} ({WHAT[e['what']][0]}): {e['who']}, {e['t0']:.1f}-{e['t1']:.1f} s, because the line says \"{e['said']}\"; right when: {e.get('looks') or 'it is clearly meant'}"
