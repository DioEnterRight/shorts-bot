"""STORY VARIANTS: many ways to tell a Short, each used only where it fits.

channels/<lang>/profiles/variants.json (the language's channel skill) holds five axes: perspective (whose eyes we
follow), structure (the order of the beats), hook (the first line), tone (feeling + music mood) and ending (the last
line). Every entry has use_when / not_when and a `fit` list of idea categories ("any" = every category).

  ideas step:  offer() -> a short list per axis, least recently used first (this language's history), so the channel
               rotates through the library instead of repeating one recipe; block() puts it in the ideas prompt and
               every idea names one id per axis ("variants").
  code:        repair() keeps every good pick and swaps only a pick that is unknown, was not offered, does not fit the
               idea's category or breaks a `requires` rule (legend endings only for legends), so a slip never costs the
               idea; an old backlog idea gets the hook entry of its written hook_type and the defaults elsewhere.
  script step: rules() -> only the chosen entries' how + picture (small prompt, same for Claude and the free models).

The chosen ids are saved in meta.json and data/history.json ("variants"). A language without the file gets no
variants and nothing changes.
"""

import json

from .common import ROOT

AXES = ("perspective", "structure", "hook", "tone", "ending")
OFFER = {"perspective": 5, "structure": 5, "hook": 5, "tone": 4, "ending": 4}  # entries shown per axis (prompt size)
RECENT = 6  # an id used in this many latest videos of the language goes to the back of the line
RECENT_STAPLE = 2  # a "staple" entry (the channel's signature format, e.g. the Hindi hi_card) comes back sooner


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
    """{axis: [entries]} for the ideas prompt. Ids used in the last RECENT videos of the language are left out (a staple,
    the channel's signature format: the last RECENT_STAPLE videos, then it is offered first again); the rest
    go never-used first (file order), then longest unused, picked so the list covers as many idea categories as
    possible. Every category keeps at least one fitting entry and every axis one that fits any category (least
    recently used first). None = the language has no library."""
    lib = load(lp)
    if not lib:
        return None
    ages = _ages(history, lp["code"])
    out = {}
    for axis in AXES:
        ranked = []
        for i, e in enumerate(lib["axes"][axis]):
            age = ages.get((axis, e["id"]))
            if age is None or (e.get("staple") and age >= RECENT_STAPLE):  # never used, or a staple back in line
                ranked.append(((0, 0, i), e))
            else:
                ranked.append(((1 if age >= RECENT else 2, -age, i), e))
        ranked.sort(key=lambda r: r[0])
        pool = [r for r in ranked if r[0][0] < 2]
        pick, covered = [], set()
        while pool and len(pick) < OFFER[axis]:
            tier = [r for r in pool if r[0][0] == pool[0][0][0]]
            best = max(tier, key=lambda r: (1 if "any" in r[1]["fit"] else len(set(r[1]["fit"]) - covered), -pool.index(r)))
            pool.remove(best)
            pick.append(best[1])
            covered |= set(best[1]["fit"])
        lru = [e for _, e in ranked]
        if not any("any" in e["fit"] for e in pick):
            pick.append(next(e for e in lru if "any" in e["fit"]))
        for cat in lib.get("categories", []):
            if not any(_fits(e, cat) for e in pick):
                pick.append(next(e for e in lru if _fits(e, cat) and e not in pick))
        out[axis] = pick
    return out


def _fits(e, cat):
    return "any" in e["fit"] or cat in e["fit"]


def block(offered):
    """the ideas-prompt text for the offered entries"""
    if not offered:
        return '(none for this language: leave "variants" out)'
    lines = [
        (
            "Pick ONE id per axis for EACH idea, only where its use_when fits the idea and its not_when does not. The"
            " [brackets] list the idea categories it fits. Different ideas may pick differently. The idea's hook and"
            " payoff must already be in the form of its hook and ending picks."
        )
    ]
    for axis in AXES:
        lines.append(f"\n{axis}:")
        for e in offered[axis]:
            extra = f" (hook_type {e['hook_type']})" if e.get("hook_type") else ""
            lines.append(f"- {e['id']} [{', '.join(e['fit'])}]{extra}: use when {e['use_when']}; not when {e['not_when']}")
    return "\n".join(lines)


def _bad(idea, lib, axis, vid, pool):
    """why the idea's pick on this axis is not allowed (None = fine). pool: {id: entry} it must come from"""
    e = pool.get(vid)
    if not e:
        return f"variants.{axis} {vid!r} is not one of {sorted(pool)}"
    cat = idea.get("category")
    if cat in lib.get("categories", []) and not _fits(e, cat):
        return f"variants.{axis} {vid!r} does not fit category {cat!r} (fits {e['fit']})"
    for field, allowed in (e.get("requires") or {}).items():
        if idea.get(field) not in allowed:
            return f"variants.{axis} {vid!r} needs {field} in {allowed}"
    return None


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
    for axis in AXES:
        pool = {e["id"]: e for e in offered[axis]} if offered else _entries(lib, axis)
        why = _bad(idea, lib, axis, chosen.get(axis), pool)
        if why:
            out.append(why)
    return out


def repair(idea, lp, offered, strict=True):
    """make the idea's picks valid IN PLACE, keeping every good one, and set hook_type from the hook entry. A bad
    axis gets the first fitting entry of the offer (least recently used first), then of the library. strict: picks must
    come from this offer (a fresh brainstorm); else from the whole library (a backlog idea). An idea with no picks at
    all (from before the variants) keeps its written hook: the hook entry of its hook_type, the defaults elsewhere.
    -> [what was swapped] for the log."""
    lib = load(lp)
    if not lib:
        return []
    had = idea.get("variants") if isinstance(idea.get("variants"), dict) else {}
    chosen, swaps = dict(had), []
    for axis in AXES:
        pool = {e["id"]: e for e in offered[axis]} if strict and offered else _entries(lib, axis)
        if not _bad(idea, lib, axis, chosen.get(axis), pool):
            continue
        cands = list(offered[axis] if offered else []) + lib["axes"][axis]
        if not had:  # an old backlog idea: its hook line is already written
            if axis == "hook":
                cands = [e for e in cands if e.get("hook_type") == idea.get("hook_type")] + cands
            else:
                cands = [e for e in lib["axes"][axis] if e["id"] == lib["defaults"][axis]] + cands
        new = next((e["id"] for e in cands if not _bad(idea, lib, axis, e["id"], {e["id"]: e})), lib["defaults"][axis])
        swaps.append(f"{axis} {chosen.get(axis)!r} -> {new}")
        chosen[axis] = new
    idea["variants"] = chosen
    hook = _entries(lib, "hook").get(chosen["hook"])
    if hook and hook.get("hook_type"):
        idea["hook_type"] = hook["hook_type"]
    return swaps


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
