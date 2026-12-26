"""Dio, 25 December 2026: "all models in any mega model like grocery store should be available in spare also like a bottle from grocery everything".

A big model (INDEX entry "place": true, a shop, room, street; or "big": true, any other model full of things) lists every loose thing in it:
    "items": [{"name": "milk bottle", "id": "milk_bottle"}, ...]
Each id is a library model of its own: its own entry with a module that exists and its own "demo", so that a film can load it without the big one. Several ids may
share one module (a kit of goods), but not one demo. The code checks the list; the judge is asked what stands in the pictures and is not in it.
"""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def big(entry: dict) -> bool:
    return bool(entry.get("place") or entry.get("big"))


def things(entry: dict, library: list[dict] | None = None) -> list:
    """What it says is in it: its own "items", and every library model that names it in tags.part_of (sz/ours/tools/spares_index.py writes those)."""
    own = entry.get("items") if isinstance(entry.get("items"), list) else []
    listed = {i.get("id") for i in own if isinstance(i, dict)}
    return own + [{"name": x.get("type") or x["id"], "id": x["id"]} for x in library or [] if entry.get("id") and (x.get("tags") or {}).get("part_of") == entry["id"] and x["id"] not in listed]


def problems(entry: dict, library: list[dict], root: Path = ROOT) -> list[str]:
    """What keeps the things of a big model from being used alone ([] = fine, or not a big model)."""
    if not big(entry):
        return []
    items = things(entry, library)
    if not items:
        return ['no "items": list every loose thing in it with the id of its own library model']
    have, out, seen, demos = {x.get("id"): x for x in library}, [], set(), {}
    for it in items:
        name, mid = (it.get("name"), it.get("id")) if isinstance(it, dict) else (str(it), None)
        e = have.get(mid)
        if not mid or mid == entry.get("id"):
            out.append(f"{name}: no library model of its own")
        elif mid in seen:
            out.append(f"{mid} is listed twice")
        elif e is None:
            out.append(f"{name}: {mid} is not in the library")
        elif not e.get("module") or not (root / str(e["module"])).is_file():
            out.append(f"{mid}: its module {e.get('module')} does not exist")
        elif not e.get("demo") or e["demo"] == entry.get("demo") or e["demo"] in demos:
            out.append(f"{mid}: no demo of its own that shows it alone")
        else:
            demos[e["demo"]] = mid
        seen.add(mid)
    return out


def questions(entry: dict, library: list[dict] | None = None) -> list[str]:
    """For the judge of a big model: is the list complete?"""
    if not big(entry):
        return []
    names = ", ".join(str(i.get("name")) for i in things(entry, library) if isinstance(i, dict))
    return [f"Every loose thing in it must also be a library model of its own. Listed: {names or 'nothing'}. Name each kind of loose thing you see that is not listed (goods, furniture, lamps, tools; "
            "not walls, floors, doors, built-in shelves). None = say none."]
