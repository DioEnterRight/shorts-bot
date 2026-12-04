"""STORY VARIANTS: many ways to tell a Short, each used only where it fits.

channels/<lang>/profiles/variants.json (the language's channel skill) holds five axes: perspective (whose eyes we
follow), structure (the order of the beats), hook (the first line), tone (feeling + music mood) and ending (the last
line). Every entry has use_when / not_when and a `fit` list of idea categories ("any" = every category).

  ideas step:  offer() -> a short list per axis, least recently used first (this language's history), so the channel
               rotates through the library instead of repeating one recipe; block() puts it in the ideas prompt and
               every idea names one id per axis ("variants").
  code:        problems() rejects an idea whose ids are unknown, were not offered, do not fit its category or break a
               `requires` rule (legend endings only for legends); resolve() gives a backlog idea fitting ids by code.
  script step: rules() -> only the chosen entries' how + picture (small prompt, same for Claude and the free models).

The chosen ids are saved in meta.json and data/history.json ("variants"). A language without the file gets no
variants and nothing changes.
"""

import json

from .common import ROOT

AXES = ("perspective", "structure", "hook", "tone", "ending")
OFFER = {"perspective": 5, "structure": 5, "hook": 5, "tone": 4, "ending": 4}  # entries shown per axis (prompt size)
RECENT = 6  # an id used in this many latest videos of the language goes to the back of the line


def channel_dir(lp):
    """the language's channel skill folder: `skill:` (Hindi) or the folder of its `niche:` NICHE.md (English)"""
    if lp.get("skill"):
        return ROOT / lp["skill"]
    if lp.get("niche") and str(lp["niche"]).endswith(".md"):
        return (ROOT / lp["niche"]).parent
    return None


def load(lp):
    """the language's variants.json, or None"""
    d = channel_dir(lp)
    path = d / "profiles" / "variants.json" if d else None
    if not path or not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _entries(lib, axis):
    return {e["id"]: e for e in lib["axes"][axis]}


def _ages(history, code):
    """(axis, id) -> how many videos ago it was last used in this language (0 = the newest video)"""
    vids = [v for v in (history or {}).get("videos", []) if v.get("language") == code and isinstance(v.get("variants"), dict)]
    ages = {}
    for age, v in enumerate(reversed(vids)):
        for axis, vid in v["variants"].items():
            ages.setdefault((axis, vid), age)
    return ages


def offer(lp, history):
    """{axis: [entries]} for the ideas prompt: never used first (file order), then the longest unused; ids used in
    the last RECENT videos go last. Each axis keeps at least one entry that fits any category. None = no library."""
    lib = load(lp)
    if not lib:
        return None
    ages = _ages(history, lp["code"])
    out = {}
    for axis in AXES:
        ranked = []
        for i, e in enumerate(lib["axes"][axis]):
            age = ages.get((axis, e["id"]))
            ranked.append(((0, 0, i) if age is None else (1 if age >= RECENT else 2, -age, i), e))
        ranked.sort(key=lambda r: r[0])
        pick, covered = [], set()
        while ranked and len(pick) < OFFER[axis]:
            # inside the best tier (never used / long unused / recent), take the entry that covers the most idea
            # categories not covered yet, so the short list suits explainers and stories alike
            tier = [r for r in ranked if r[0][0] == ranked[0][0][0]]
            best = max(tier, key=lambda r: (1 if "any" in r[1]["fit"] else len(set(r[1]["fit"]) - covered), -ranked.index(r)))
            ranked.remove(best)
            pick.append(best[1])
            covered |= set(best[1]["fit"])
        if not any("any" in e["fit"] for e in pick):
            pick[-1] = next(e for e in lib["axes"][axis] if "any" in e["fit"])
        out[axis] = pick
    return out


def block(offered):
    """the ideas-prompt text for the offered entries"""
    if not offered:
        return '(none for this language: leave "variants" out)'
    lines = [
        "Pick ONE id per axis for EACH idea, only where its use_when fits the idea and its not_when does not. The"
        " [brackets] list the idea categories it fits. Different ideas may pick differently."
    ]
    for axis in AXES:
        lines.append(f"\n{axis}:")
        for e in offered[axis]:
            extra = f" (hook_type {e['hook_type']})" if e.get("hook_type") else ""
            lines.append(f"- {e['id']} [{', '.join(e['fit'])}]{extra}: use when {e['use_when']}; not when {e['not_when']}")
    return "\n".join(lines)


def problems(idea, lp, offered=None):
    """what is wrong with the idea's "variants" (empty list = fine). offered=None checks against the whole library
    (a backlog idea whose brainstorm offered other entries)."""
    lib = load(lp)
    if not lib:
        return []
    chosen = idea.get("variants")
    if not isinstance(chosen, dict):
        return ['no "variants" (one id per axis)']
    out = []
    cat = idea.get("category")
    for axis in AXES:
        pool = {e["id"]: e for e in offered[axis]} if offered else _entries(lib, axis)
        vid = chosen.get(axis)
        e = pool.get(vid)
        if not e:
            out.append(f"variants.{axis} {vid!r} is not one of {sorted(pool)}")
            continue
        if cat in lib.get("categories", []) and "any" not in e["fit"] and cat not in e["fit"]:
            out.append(f"variants.{axis} {vid!r} does not fit category {cat!r} (fits {e['fit']})")
        for field, allowed in (e.get("requires") or {}).items():
            if idea.get(field) not in allowed:
                out.append(f"variants.{axis} {vid!r} needs {field} in {allowed}")
    return out


def resolve(idea, lp, history):
    """fit ids for an idea that has none or bad ones (an old backlog idea): per axis the first offered entry that
    fits its category and requirements, else the library default. Sets hook_type from the hook entry. In place."""
    lib = load(lp)
    if not lib:
        return idea
    if problems(idea, lp):
        offered = offer(lp, history)
        cat = idea.get("category")
        chosen = {}
        for axis in AXES:
            ok = [
                e
                for e in offered[axis] + lib["axes"][axis]
                if ("any" in e["fit"] or cat in e["fit"]) and all(idea.get(f) in a for f, a in (e.get("requires") or {}).items())
            ]
            chosen[axis] = ok[0]["id"] if ok else lib["defaults"][axis]
        idea["variants"] = chosen
    hook = _entries(lib, "hook").get(idea["variants"]["hook"])
    if hook and hook.get("hook_type"):
        idea["hook_type"] = hook["hook_type"]
    return idea


def rules(idea, lp):
    """the script-prompt text: how to tell this idea, from its chosen entries only ("" without variants)"""
    lib = load(lp)
    chosen = (idea or {}).get("variants")
    if not lib or not isinstance(chosen, dict):
        return ""
    lines = ["## How to tell it (the story variants chosen for this idea; follow them inside the story formula)"]
    for axis in AXES:
        e = _entries(lib, axis).get(chosen.get(axis))
        if not e:
            continue
        line = f"- {axis.capitalize()} ({e['id']}): {e['how']}"
        if e.get("picture"):
            line += f" Picture: {e['picture']}"
        if e.get("mood"):
            line += f' Music: "mood" = "{e["mood"]}".'
        lines.append(line)
    return "\n".join(lines) + "\n"
