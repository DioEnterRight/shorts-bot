"""The effects a film may use (sz/ours/effects.json): what the engine and our own code already have, offered by the film's mood, with what the last films used (owner, 26 December 2026: "all effects should be used
by the video style, not every time the same"). A choice, never a duty: a film with few effects or none is fine. The judge's thoughts about them never block; an effect that is broken is a fault like any other."""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

OURS = Path(__file__).resolve().parents[1] / "sz" / "ours"
LAST, SAME = 10, .6                       # films looked back at; two sets of three or more effects that share this much are "the same again"


def book() -> dict:
    """Every effect whose module exists (a module of our own that is not built yet is not offered)."""
    have = json.loads((OURS / "effects.json").read_text(encoding="utf-8"))["effects"]
    return {i: e for i, e in have.items() if not e["file"].startswith("ours/") or (OURS / e["file"][5:]).exists()}


def used(ep: Path) -> list[str]:
    """The effects a film really has: found in its own film.js, comments left out."""
    p = Path(ep) / "film.js"
    if not p.exists():
        return []
    code = re.sub(r"/\*.*?\*/", "", p.read_text(encoding="utf-8"), flags=re.DOTALL)
    code = "\n".join(re.sub(r"(?<!:)//.*$", "", n) for n in code.splitlines())
    return [i for i, e in book().items() if re.search(e["seen"], code)]


def before(slug: str = "", films: list[dict] | None = None) -> list[dict]:
    from pipeline import variety

    return [f for f in (variety.history() if films is None else films) if f.get("slug") != slug][-LAST:]


def _sets(films: list[dict]) -> list[tuple[str, set]]:
    return [(f["slug"], set((f.get("sig") or {}).get("effects") or [])) for f in films]


def same_as(mine: list[str], films: list[dict]) -> list[str]:
    """The last films with nearly the same set."""
    a = set(mine)
    return [s for s, b in _sets(films) if len(a) > 2 and b and len(a & b) / len(a | b) >= SAME]


def menu(moods: list[str], slug: str = "", films: list[dict] | None = None) -> str:
    """The list for the film maker: what fits the mood first, what the last films used least first among them."""
    n = Counter(i for _, s in _sets(before(slug, films)) for i in s)
    rows = sorted(book().items(), key=lambda x: (-sum(len(moods) - k for k, m in enumerate(moods) if m in x[1]["moods"]), n[x[0]]))
    out = [f"- {i} ({e['file'].replace('ours/lib/', 'lib/')}: {e['use']}): {e['what']}. Not for: {e['not_for']}." + (f" In {n[i]} of the last {LAST} films." if n[i] else "") for i, e in rows]
    return ("EFFECTS WE ALREADY HAVE (never build one of these again; the best fit for this film's mood" + (f", {', '.join(moods)}," if moods else "") + " stands first). A choice, no duty: take one only when a line or the "
            "place needs it, few or none is fine, and not the set of the last films. Before you use one, read the head of its file. Write in design.md under \"Effects\": which, on which line, why.\n" + "\n".join(out))


def questions(ep: Path, step: str, films: list[dict] | None = None) -> list[str]:
    """For the judge of a drawn step: does each one fit, is it the same set again?"""
    if step not in ("rough", "mid", "final") or not (mine := used(ep)):
        return []
    know, twins = book(), same_as(mine, before(Path(ep).name, films))
    return ["Effects in this film: " + "; ".join(f"{i} ({know[i]['what']})" for i in mine) + ". Which one does not fit the film's style or its line, or is there only as decoration?"
            + (f" Nearly the same set was in {', '.join(twins)}: which one could go or be another?" if twins else "")]
