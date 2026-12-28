"""The judge talks with the maker of the film (owner, 27 December 2026): what looks wrong to a judge may be right, an explosion that scatters everything for instance, and the maker knows it.

The judge looks first, without a word from the maker. Then ONE round per named fault:
  1. the maker (its notes in episodes/<slug>/notes.json, the plan, film.js; the session itself may be long gone) says "mistake", or "meant" with a claim from CLAIMS;
  2. a script checks the claim on the film's own scene data (qc/<slug>/tracks.json of tools/stagecheck.mjs: where every thing is at every moment; the cuts; audio/events.json). Nobody's feeling decides it;
  3. a fresh viewer, who knows neither the fault nor the answer, says what happens in these pictures. Looks right = no fault. Looks wrong or unclear: the viewer hears the maker's reason and looks again. Sees it now =
     "small": right, listed so that it can be made clearer, it does not hold the film. Still cannot see it = the fault stays: no pass by words alone.
Only TALK kinds are talked about. A thing in another thing, a wrong or cut hand, a broken body, somebody missing or extra, wrong words, a caption, a cut-off head: no answer excuses them. What the script wants (a ghost,
an x-ray) is pipeline/intended.py, settled before the film is drawn. Settled cases go into sz/ours/judge_cases.json; the free judges read the last ones first.
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TALK = ("floating", "flicker", "unfinished", "light")
CLAIMS = {      # what the maker may claim: which kinds of fault it can explain, and the fields it needs
    "thrown": (("floating", "unfinished"), "thing, cause, t", "the thing is thrown, blown or falls: from second t it flies away from the cause and comes down as things do"),
    "bursts": (("flicker", "unfinished", "floating"), "thing, cause, t", "the pieces are not there before: at second t the cause breaks, blows up or is hit and the pieces come out of it"),
    "rewind": (("floating", "flicker", "unfinished"), "thing, cause, t", "time runs backwards: the pieces (thing) fly together and at second t they are the whole again (cause)"),
    "hangs": (("floating",), "thing, cause", "the thing hangs on something seen in the picture that goes up from it (cause: a rope, a chain, a hook)"),
    "stands": (("floating",), "thing, cause", "the thing stands on something one hardly sees (cause: a glass plate, ice)"),
    "cut": (("flicker", "light"), "t", "at second t the film changes place or time, planned in its list of cuts"),
    "event": (("light",), "t", "at second t something is heard and seen that makes this light (a blast, a flash, a lamp switched on)"),
}
KEEP, SHOWN = 60, 6
G = (-20.0, -1.0)                         # m/s2: a real fall is -9.8, on the moon 1.6, slow motion is less; a thing that hangs or rises has none
NOTES = """notes.json beside film.js, for everything that will look strange although it is right (an explosion, pieces that fly, something falling, a flash): [{"by": "movement", "from": <second>, "to": <second>,
"thing": "<its name in film.js>", "looks": "<what a stranger may take for a mistake>", "why": "<cause>", "cause": "<name of the thing that causes it>"}]. The judge asks you with it later; a script checks the answer on the scene, so
let the cause be seen or heard. A note never excuses a thing stuck in another, a bad hand, a broken body, somebody missing or wrong words."""


def cases_path() -> Path:
    return Path(os.environ.get("SZ_JUDGE_CASES") or ROOT / "sz" / "ours" / "judge_cases.json")


def _json(p: Path, empty):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return empty


def scene(ep: Path) -> dict:
    ep = Path(ep).resolve()
    ev = _json(ep / "audio" / "events.json", [])
    ev = ev.get("events", ev.get("cues", [])) if isinstance(ev, dict) else ev
    tr = _json(ep.parents[1] / "qc" / ep.name / "tracks.json", {})
    return {"t": tr.get("t") or [], "cuts": tr.get("cuts") or [], "things": tr.get("things") or [], "events": [float(e["t"]) for e in ev if isinstance(e, dict) and e.get("kind") != "bed" and e.get("t") is not None]}


def _named(s: dict, name) -> list[dict]:
    n = str(name or "").strip().lower()
    return [x for x in s["things"] if len(n) > 2 and n in x["name"].lower()]


def _path(s: dict, x: dict) -> list[tuple]:
    return [(t, *p) for t, p in zip(s["t"], x["p"], strict=False) if p] if "p" in x else [(t, *x["at"]) for t in s["t"]]


def _apart(a, b) -> float:
    return sum((a[i] - b[i]) ** 2 for i in (1, 2, 3)) ** .5


def _at(path: list[tuple], t: float):
    return min(path, key=lambda p: abs(p[0] - t), default=None)


def _happens(s: dict, cause: list[dict], t: float) -> bool:
    """Something really happens to the cause at t: a sound of the film, a sudden change of its speed, or it is gone."""
    if any(abs(e - t) <= .25 for e in s["events"]):
        return True
    for x in cause:
        p = _path(s, x)
        v = [(b[0], _apart(a, b) / max(1e-3, b[0] - a[0])) for a, b in zip(p, p[1:], strict=False)]
        if any(abs(b[0] - t) <= .25 and abs(b[1] - a[1]) > 2 for a, b in zip(v, v[1:], strict=False)) or (p and s["t"] and p[-1][0] < s["t"][-1] - .1 and abs(p[-1][0] - t) <= .25):
            return True
    return False


def _falls(p: list[tuple]) -> bool:
    """Up and down as a thrown thing does: the height over time bends downwards by about a fall."""
    n = len(p)
    if n < 4:
        return False
    import numpy as np

    t = np.array([q[0] for q in p])
    return G[0] <= 2 * float(np.polyfit(t - t[0], [q[2] for q in p], 2)[0]) <= G[1]


def _still(s: dict, x: dict, a: float = 0, b: float = 1e9) -> list[list[tuple]]:
    """The times in which a thing stands still in the air, nothing under it and no hand near it: code sees no rope, no glass and no hook, so this is a question and no fault."""
    q = [p for p in _path(s, x) if a <= p[0] <= b and .08 < p[4] < 90 and (len(p) < 10 or p[9] > .25)]
    runs: list[list[tuple]] = []
    for m, n in zip(q, q[1:], strict=False):
        if n[0] - m[0] < .2 and _apart(m, n) < .005:
            if runs and runs[-1][-1] == m:
                runs[-1].append(n)
            else:
                runs.append([m, n])
    return [r for r in runs if len(r) > 4 and r[-1][0] - r[0][0] > .3]


def hanging(s: dict) -> list[dict]:
    """Every thing that stands still in the air and is in the picture: name, from, to and its places there, the longest first. Alike things (bead 1, bead 2) that hang in the same seconds are one row."""
    rows: list[dict] = []
    for x in s["things"]:
        if "p" not in x:
            continue
        for r in _still(s, x):
            where = [(p[0], p[10], p[11]) for p in r if len(p) > 11 and p[10] is not None]
            if len(r[0]) > 11:
                if len(where) < 4:
                    continue      # outside the picture: no viewer sees it
                r = [p for p in r if where[0][0] <= p[0] <= where[-1][0]]
            name, a, b = re.sub(r"[\s_#-]*\d+$", "", x["name"]) or x["name"], r[0][0], r[-1][0]
            twin = next((o for o in rows if o["name"] == name and (abs(o["from"] - a) < .3 and abs(o["to"] - b) < .3 or x["name"] in o["who"] and a - o["to"] < 1.5)), None)
            if twin:      # one of its kind, or the same thing again after a small swing
                twin["who"].add(x["name"])
                twin.update({"from": min(a, twin["from"]), "to": max(b, twin["to"]), "where": twin["where"] + where})
            else:
                rows.append({"name": name, "from": a, "to": b, "who": {x["name"]}, "where": where})
    return sorted(({**{k: v for k, v in o.items() if k != "who"}, "many": len(o["who"])} for o in rows), key=lambda o: o["from"] - o["to"])


def _hanging(s: dict, but: list[dict], a: float, b: float) -> str:
    """Another thing that stands still in the air in these seconds with no hand near it: the maker may not answer for one thing with the flight of another. What never moves in the whole film is part of the place."""
    return next((x["name"] for x in s["things"] if "p" in x and not x.get("still") and x not in but and _still(s, x, a, b + .5)), "")


def prove(claim: dict, fault: dict, s: dict) -> str:
    """"" = the scene data shows what the maker claims; else why not."""
    kind = str(claim.get("claim"))
    if kind not in CLAIMS:
        return "no claim that can be checked"
    if fault["kind"] not in TALK or fault["kind"] not in CLAIMS[kind][0]:
        return f"{kind} cannot explain {fault['kind']}"
    try:
        t = float(claim.get("t")) if kind not in ("hangs", "stands") else 0.0
    except (TypeError, ValueError):
        return "no second given"
    if not s["t"]:
        return "there is no scene data of this film (tools/stagecheck.mjs has not run)"
    if kind == "cut":
        return "" if any(abs(c["t"] - t) <= .1 and str(c.get("why") or "").strip() for c in s["cuts"]) and fault["from"] - .2 <= t <= fault["to"] + .2 else "no planned cut at that second"
    if kind == "event":
        return "" if any(abs(e - t) <= .25 for e in s["events"]) and fault["from"] - .5 <= t <= fault["to"] else "nothing is heard at that second"
    things, cause = _named(s, claim.get("thing")), _named(s, claim.get("cause"))
    if len(str(claim.get("thing") or "")) >= len(str(claim.get("cause") or "")):      # "barrel" is also in the name "barrel stave": the longer name says exactly which
        cause = [x for x in cause if x not in things]
    else:
        things = [x for x in things if x not in cause]
    if not things:
        return f"no thing named {claim.get('thing')} in the scene"
    if not cause:
        return f"no cause named {claim.get('cause')} in the scene: a thing in the air without a cause is a fault"
    if kind == "stands":      # box on box: a ray does not see glass
        for x in things:
            for q in _path(s, x):
                if fault["from"] <= q[0] <= fault["to"] and not any(c and abs(c[0] - q[0]) < .01 and len(c) > 8 and len(q) > 8 and abs(q[5] - c[6]) <= .03 and abs(q[1] - c[1]) <= c[7] and abs(q[3] - c[3]) <= c[8]
                                                                    for c in (_at(_path(s, y), q[0]) for y in cause)):
                    return f"{x['name']} does not stand on {claim.get('cause')} at {q[0]:.2f} s"
        return ""
    if kind == "hangs":
        for x in things:
            for q in _path(s, x):
                if not fault["from"] <= q[0] <= fault["to"]:
                    continue
                if not any(c and abs(c[0] - q[0]) < .01 and len(c) > 6 and len(q) > 6 and max(abs(c[1] - q[1]), abs(c[3] - q[3])) <= .3 and c[5] <= q[6] + .06 and c[6] >= q[6] + .4 for c in (_at(_path(s, y), q[0]) for y in cause)):
                    return f"{claim.get('cause')} does not hold {x['name']} at {q[0]:.2f} s"
        return ""
    if kind == "rewind":
        whole = [p[0] for p in (_path(s, y) for y in cause) if p]
        if not any(abs(w[0] - t) <= .2 and w[0] > s["t"][0] + .3 for w in whole):
            return f"{claim.get('cause')} does not come whole at {t:.2f} s"
        for x in things:
            p = _path(s, x)
            air = [q for q in p if q[4] > .08]
            if not p or abs(p[-1][0] - t) > .2 or min(_apart(p[-1], w) for w in whole) > 1 or len(air) < 4 or not _falls(air):
                return f"{x['name']} does not fly back into {claim.get('cause')}"
        return "" if fault["to"] <= t + .3 else "the fault is at another time"
    if not _happens(s, cause, t):
        return f"nothing happens to {claim.get('cause')} at {t:.2f} s"
    if not (t - .3 <= fault["from"] and fault["from"] <= t + 6):
        return "the fault is at another time"
    for x in things:
        p = _path(s, x)
        start = next((q for q in p if q[0] >= t - .15), None)
        near = min((_apart(start, c) for c in (_at(_path(s, y), t) for y in cause) if c), default=99) if start else 99
        if near > 3:
            return f"{x['name']} does not start at {claim.get('cause')} ({near:.1f} m away)"
        if kind == "bursts" and (p[0][0] < t - .2 or p[0][0] > t + .4):
            return f"{x['name']} is there from {p[0][0]:.2f} s, not from the burst at {t:.2f} s"
        after = [q for q in p if q[0] >= t - .05]
        run, fell = after[:1], False
        for a, b in zip(after, after[1:], strict=False):      # the first flight: until it lies still, or until it has fallen and does not fall any more. What it flies over does not matter
            if _apart(a, b) < .01 and (fell or len(run) > 1) or fell and b[2] - a[2] > -.005:
                break
            fell = fell or b[2] - a[2] < -.01
            run.append(b)
        if kind == "thrown" and not any(q[4] > .08 for q in run):
            return f"{x['name']} is never in the air"
        if not (_falls(run) or len(run) < 4 and kind == "bursts" and fault["kind"] != "floating"):
            return f"{x['name']} does not fly and fall as a thrown thing does"
        end = after[-3:]
        if len(end) == 3 and _apart(end[0], end[2]) < .01 and end[2][4] > .08:
            return f"{x['name']} stays hanging in the air"
    if other := _hanging(s, things + cause, fault["from"], fault["to"]):
        return f"{other} hangs still in the air there, and this does not explain it"
    return ""


ASK_MAKER = """You made this short animated film. A judge watched it without knowing your plan and named the points below. For each one say honestly: is it a mistake, or is it meant?
A mistake is no shame, it will be repaired. "meant" counts only with ONE claim a script can check on the scene data; never claim what the film does not do.
Claims: {claims}
Names of things in the scene: {names}
Planned cuts: {cuts}
Your notes: {notes}
{film}
The points:
{rows}
Reply with ONLY JSON: {{"<id>": {{"says": "meant|mistake", "claim": "<claim or empty>", "thing": "<name in the scene>", "cause": "<name in the scene>", "t": <second>, "why": "<up to 20 words>"}}, ...}}"""
ASK_VIEWER = """Pictures from a short animated film with drawn dolls, in order, the time in seconds stands on each. You see them for the first time.
{style}
{said}
Per picture sheet say what happens there, then whether something looks like a mistake of the film (not whether you like it).
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"happens": "<up to 20 words>", "looks": "right|mistake|unsure", "what": "<the mistake, up to 15 words, or empty>"}}, ...}}"""

ASK_TOLD = """Pictures from a short animated film with drawn dolls, in order, the time in seconds stands on each. Something in them looks strange, and the maker of the film explains it.
{style}
Look with the explanation in mind, but believe your eyes: can you really see in the pictures that it is so? A word the pictures do not bear out is a no.
{rows}
Open every picture. Reply with ONLY JSON: {{"<id>": {{"sees": "yes|no|unsure", "what": "<what shows it, or what speaks against it, up to 20 words>"}}, ...}}"""


def reason(f: dict) -> str:
    """The maker's answer in plain words: the claim that was checked, never more."""
    m = f["maker"]
    return f"{CLAIMS[m['claim']][2]} (thing: {m.get('thing')}, cause: {m.get('cause')}, t: {m.get('t')})"


def ask_maker(ep: Path, faults: list[dict], s: dict, call) -> dict:
    ep = Path(ep)
    code = (ep / "film.js").read_text(encoding="utf-8")[:24000] if (ep / "film.js").exists() else ""
    names = sorted({x["name"] for x in s["things"]})
    rows = "\n".join(f"{f['id']} {f['from']:.2f}-{f['to']:.2f} s, {f['kind']}, {f['who']}: {f['what']}" for f in faults)
    got = call(ASK_MAKER.format(claims="; ".join(f"{k} ({fields}; explains {', '.join(kinds)}): {what}" for k, (kinds, fields, what) in CLAIMS.items()), names=", ".join(names)[:4000], cuts=json.dumps(s["cuts"], ensure_ascii=False)[:800],
                                notes=json.dumps(_json(ep / "notes.json", []), ensure_ascii=False)[:4000], film="film.js:\n" + code, rows=rows))
    return got if isinstance(got, dict) else {}


def maker(prompt: str) -> dict:
    """Any text model that answers can speak for the maker: what it says is checked by code."""
    from pipeline import brain, director
    from pipeline.judge_quality import _parse

    try:
        j = _parse(brain._call_claude(prompt, "", 3, None, None, 600, "sonnet", None))
        if isinstance(j, dict) and j:
            return j
    except Exception as e:  # noqa: BLE001
        print(f"maker talk: Claude did not answer for the maker ({str(e)[:100]})")
    j = _parse(director._free_only(prompt))
    return j if isinstance(j, dict) else {}


def talk(ep: Path | None, faults: list[dict], viewer, call=None) -> None:
    """One round. viewer(rows, told) -> {id: {looks} or, told the maker's reason, {sees}}. A fault that is proven AND looks right gets second_look "no"; everything else stays."""
    faults = [f for f in faults if f["kind"] in TALK]
    if not ep or not faults:
        return
    s = scene(ep)
    if not s["t"]:
        print("maker talk: no scene data (qc/<slug>/tracks.json), nobody is asked, every fault stays")
        return
    try:
        said = ask_maker(ep, faults, s, call or maker)      # looked up now: the skills put their own maker here
    except Exception as e:  # noqa: BLE001 - nobody answers for the maker: every fault stays
        print(f"maker talk: no answer ({str(e)[:120]})")
        return
    proven = []
    for f in faults:
        a = said.get(f["id"]) if isinstance(said.get(f["id"]), dict) else {}
        f["maker"] = {k: a.get(k) for k in ("says", "claim", "thing", "cause", "t", "why")}
        if str(a.get("says", "")).strip().lower() != "meant":
            f["talk"] = "mistake"
            continue
        no = prove(a, f, s)
        f["talk"] = f"refused: {no}" if no else "proven"
        if no:      # what the scene data says is the best hint for the repair
            f["fix"] = f"{f.get('fix') or ''} (scene data: {no})".strip()
        if not no:
            proven.append(f)
    def look(rows: list[dict], told: bool) -> dict:
        try:
            return (viewer(rows, told) or {}) if rows else {}
        except Exception as e:  # noqa: BLE001 - nobody looked: it stays
            print(f"maker talk: no fresh viewer ({str(e)[:120]})")
            return {}
    seen = look(proven, False)
    word = lambda got, f, k: str((got.get(f["id"]) or {}).get(k, "none")).strip().lower() if isinstance(got.get(f["id"]), dict) else "none"
    again = look([f for f in proven if word(seen, f, "looks") in ("mistake", "unsure")], True)
    for f in proven:
        v = seen.get(f["id"]) if isinstance(seen.get(f["id"]), dict) else {}
        looks = str(v.get("looks", "none")).strip().lower()
        f["viewer"] = {k: v.get(k) for k in ("happens", "looks", "what")}
        if looks == "right":
            f.update(second_look="no", talk="meant", seen=f"meant, shown by the scene data ({f['maker']['claim']}): {f['maker'].get('why') or ''}")
        elif word(again, f, "sees") == "yes":
            f.update(status="small", talk="meant, a stranger needs a hint", fix=f"it is right ({f['maker'].get('why') or f['maker']['claim']}); if it is cheap, show or sound its cause more clearly")
        elif looks in ("mistake", "unsure"):
            f.update(talk="meant but unclear", fix=f"it is meant ({f['maker'].get('why') or f['maker']['claim']}), but a fresh viewer takes it for a mistake: show or sound its cause more clearly")
        else:
            f["talk"] = "proven, but no fresh viewer said that it looks right"
    remember(Path(ep).name, faults)


def remember(slug: str, faults: list[dict]) -> None:
    """The settled ones, newest last: what it was, what the maker said, what the scene showed."""
    new = [{"film": slug, "at": f"{f['from']:.1f}-{f['to']:.1f}", "kind": f["kind"], "what": f["what"][:160], "maker": {k: v for k, v in f["maker"].items() if v not in (None, "")}, "result": f["talk"][:160]}
           for f in faults if f["talk"] == "meant" or f["talk"].startswith(("refused", "meant"))]
    if not new:
        return
    old = [c for c in _json(cases_path(), {"cases": []})["cases"] if c not in new]
    cases_path().parent.mkdir(parents=True, exist_ok=True)
    cases_path().write_text(json.dumps({"about": "What looked wrong to a judge, what the maker said and what the scene data showed (pipeline/maker_talk.py). The free judges read the last ones first.", "cases": (old + new)[-KEEP:]},
                                       ensure_ascii=False, indent=1), encoding="utf-8")


def examples() -> str:
    """For the free judges: a few right-but-strange ones and a few false excuses."""
    have = _json(cases_path(), {"cases": []}).get("cases") or []
    good, bad = [c for c in have if c["result"].startswith("meant") and "unclear" not in c["result"]][-SHOWN // 2:], [c for c in have if c["result"].startswith("refused")][-SHOWN // 2:]
    rows = [f"- {c['kind']}: \"{c['what']}\" was RIGHT: {c['maker'].get('why') or c['maker'].get('claim')}" for c in good] + [f"- {c['kind']}: \"{c['what']}\" was really WRONG" for c in bad]
    return "Settled before:\n" + "\n".join(rows) + "\n" if rows else ""


