"""The camera plan of a film, <episode>/camera.json: written with design.md at the look step, before anything is built; read by sz_rules.py (stage look) and by
camera_rules.mjs (what the film then does). Owner, 26 Dec 2026, on the carrom reel: the camera moves too little, everyone is together in one frame, so no camera is needed;
"in real life will someone be like that?"; first the hand, then the struck striker, shown to where it goes.

{"places": [{"lines": ["l1", "l2"], "people": {"elder": [0, 0], "nurse": [2.4, -1.8]}}],       where everybody really is, in metres on the floor [x, z]
 "lines": [{"line": "l1", "side": 200, "size": "close", "in_picture": ["elder"], "follow": "striker", "move": "from the hand along with the striker into the tray", "why": "the shot goes wrong"}]}

HINTS, NEVER A GATE (owner, the same day: "no compulsory everything like camera and all there should be creativity"). The numbers below only say where a second look pays; a quiet view with a
reason is as good as a flight. What is judged is the film, by the director's eye.

side = where the camera stands, seen from the action, in degrees (0 = its +z side, 90 = its +x side), as in lib/camera_ride.js. follow = the thing or person the camera goes with, or null.
"""
from __future__ import annotations

import json
from pathlib import Path

SIZES = ("close", "medium", "wide")
SIDES = 60            # degrees between the views of a place that has four lines or more (the carrom reel: 37)
FOLLOW = .25          # share of the lines on which the camera goes with something, two at the least
ALL_IN = 1 / 3        # share of a place's lines that may show everybody who is there (three people or more); one line always may
APART = 3.0           # metres between the two people who are furthest apart, where three or more are
ROW = .6              # metres the people stand off one straight line: a row before the camera is a stage, not a room
SAME = 2              # lines in a row from the same side (10 degrees) at the same size


def arc(deg: list[float]) -> float:
    """The smallest arc that holds all the directions."""
    a = sorted({d % 360 for d in deg})
    return 360 - max((b - x) % 360 for x, b in zip(a, a[1:] + a[:1])) if len(a) > 1 else 0.0


def off_row(pts: list) -> float:
    """How far the points lie off the straight line that fits them best (the width of the crowd across it)."""
    import math

    n = len(pts)
    mx, mz = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    xx, zz, xz = (sum(f(p[0] - mx, p[1] - mz) for p in pts) for f in (lambda x, z: x * x, lambda x, z: z * z, lambda x, z: x * z))
    a = .5 * math.atan2(2 * xz, xx - zz)
    d = [-(p[0] - mx) * math.sin(a) + (p[1] - mz) * math.cos(a) for p in pts]
    return max(d) - min(d)


def problems(plan: dict | None, lines: list[dict]) -> list[str]:
    """Where the plan deserves a second look, each with a way out; an empty list = nothing to say."""
    import math

    if not isinstance(plan, dict):
        return ["no camera.json: write where everybody stands and, for every line, the camera's side, size, move, what it follows and why (sz/ours/tools/camera_plan.py says how)"]
    ids, rows, out = [x["id"] for x in lines], {}, []
    for r in plan.get("lines") or []:
        if isinstance(r, dict):
            rows[str(r.get("line"))] = r
    if lack := [i for i in ids if i not in rows]:
        out.append(f"no camera row for {', '.join(lack)}")
    for i in (i for i in ids if i in rows):
        r = rows[i]
        bad = [k for k in ("move", "why") if not str(r.get(k) or "").strip()] + ([] if r.get("size") in SIZES else ["size (close, medium or wide)"]) + (
            [] if isinstance(r.get("side"), (int, float)) and not isinstance(r.get("side"), bool) else ["side (degrees)"]) + ([] if isinstance(r.get("in_picture"), list) and r["in_picture"] else ["in_picture"])
        if bad:
            out.append(f"{i} lacks {', '.join(bad)}")
    if out:
        return out
    goes, need = [i for i in ids if rows[i].get("follow")], max(2, math.ceil(FOLLOW * len(ids)))
    if len(goes) < need:
        out.append(f"the camera follows something on {len(goes)} of {len(ids)} lines, {need} wanted: name what travels (a hand, a thrown or carried thing, a person who goes) and go with it to where it ends")
    for a in range(len(ids) - SAME):
        k = ids[a:a + SAME + 1]
        if len({rows[i]["size"] for i in k}) == 1 and arc([rows[i]["side"] for i in k]) < 10 and not any(rows[i].get("follow") for i in k):
            out.append(f"{k[0]} to {k[-1]} are the same view (side {rows[k[0]]['side']}, {rows[k[0]]['size']}) and follow nothing: go to another side, nearer or further off, with a reason")
            break
    if not (places := [p for p in plan.get("places") or [] if isinstance(p, dict)]):
        return [*out, "no places: say where everybody stands ({\"lines\": [...], \"people\": {name: [x, z]}}, metres)"]
    if lost := [i for i in ids if not any(i in (p.get("lines") or []) for p in places)]:
        out.append(f"{', '.join(lost)} belong to no place")
    for n, p in enumerate(places, 1):
        here, who = [i for i in ids if i in (p.get("lines") or [])], p["people"] if isinstance(p.get("people"), dict) else {}
        if len(here) >= 4 and (s := arc([rows[i]["side"] for i in here])) < SIDES:
            out.append(f"place {n}: every view lies within {s:.0f} degrees, {SIDES} wanted: the action is seen from one seat; stand on other sides of it")
        if len(who) < 3:
            continue
        try:
            pts = [(float(v[0]), float(v[1])) for v in who.values()]
        except (TypeError, ValueError, IndexError):
            out.append(f"place {n}: people need [x, z] in metres")
            continue
        if (far := max(math.dist(a, b) for a in pts for b in pts)) < APART:
            out.append(f"place {n}: all {len(who)} people stand within {far:.1f} m, {APART:.0f} wanted: put them where they would really be, each at their own work")
        elif (w := off_row(pts)) < ROW:
            out.append(f"place {n}: the {len(who)} people stand in one row ({w:.1f} m deep): spread them through the room")
        full = [i for i in here if set(who) <= set(rows[i]["in_picture"])]
        if len(full) > max(1, int(ALL_IN * len(here))):
            out.append(f"place {n}: everybody is in the picture on {', '.join(full)} ({len(full)} of {len(here)} lines): show the one who acts, and everybody only where that is the point")
    return out


def hints(ep: Path, lines: list[dict]) -> list[str]:
    """The hints for the film in this folder."""
    p = Path(ep) / "camera.json"
    try:
        return problems(json.loads(p.read_text(encoding="utf-8")), lines) if p.exists() else []      # no plan written: nothing to say
    except ValueError as e:
        return [f"camera.json is no JSON: {e}"]
