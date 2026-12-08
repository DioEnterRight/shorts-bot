#!/usr/bin/env python3
"""ENGINE tool: compile a shot plan, run the kit's hard gates and repair failures deterministically (no model calls).
Ported from shorts-bot pipeline/studio.py (same rules) so any caller - the bot or a skill - gets the same solver.
usage: python3 solve.py <plan.json> <src/videos/<id>>   -> writes the story files of the best plan, prints the gate report"""

import json
import os
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import plan as planc

CODE = planc.CODE
FPS = 30


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def run(cmd, cwd=None, env=None, capture=False, check=True, timeout=None):
    return subprocess.run(cmd, cwd=cwd, env=env, capture_output=capture, text=True, check=check, timeout=timeout)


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
    "OCCL": "the subject is hidden behind something: other angle",
    "FGBLOCK": "someone in front covers the subject: other angle or slots",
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
    """-> (list name, variations) for one gate failure"""
    if f["kind"] == "OCCL" and any(w in f["msg"] for w in LOW):
        return "over", OVER
    kind = "CAMIN" if f["kind"] == "OCCL" and any(w in f["msg"] for w in WALLS) else f["kind"]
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
            who = (m.group(3) if m.group(1) == "PP" and (m.group(3) or "").removesuffix("_c") in cast_of else m.group(2)).removesuffix("_c")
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
        state = {k: key[k] for k in ("size", "angle", "height", "fov", "on")}
        best = tries.get(("best", bn, cn))
        if best is None or frames < best[0]:
            best = tries[("best", bn, cn)] = (frames, state)
        main = max(fl, key=lambda f: f["n"])
        lname, opts = _cam_tries(main)
        nk = ("n", bn, cn, lname)
        n = tries.get(nk, 0)
        if n >= len(opts):  # every variation tried: move the person who is hidden / cut / in the way
            who = main["msg"].split()[0].split("(")[0].removesuffix("_c")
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
        key["height"] = max(-10, min(80 if key["on"] and all(str(o).startswith("prop:") for o in key["on"]) else 45, base["height"] + dh))
        key["fov"] = max(25, min(60, base["fov"] + df))
        changed = True
    return changed


def solve(vid, vdir, plan, label, rounds=24, waive_max=2):
    """compile + gates + deterministic repairs + waivers for 1-2 checked-frame glitches. No model calls.
    -> dict(ok, plan, files, fails, problems, warnings, report)"""
    best, tries, waivers = None, {}, []
    timing = planc.read_timeline(vdir)
    for r in range(rounds + 1):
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
        small = waive_max
        tiny = [f for f in fails if f["n"] <= small and f["kind"] != "RUN" and not any(w["key"] == f["key"] and w["kind"] == f["kind"] for w in waivers)]
        if tiny:  # a glitch of a frame or two is invisible: waive it the kit's way (with the reason) and keep fixing the rest
            waivers += [{"key": f["key"], "kind": f["kind"], "why": f"auto: {f['n']} checked frame(s) of {f['msg']}"} for f in tiny]
            log(f"studio: {label}: waiving {len(tiny)} glitch(es) of <= {small} checked frames")
            fails = [f for f in fails if f not in tiny]
            if not fails:
                continue
        if r == rounds or not autofix(plan, fails, tries, planc.SPOTS, timing):
            break
        log(f"studio: {label} autofix {r + 1}: {len(fails)} gate failure(s), {frames} frames")
    if not best["ok"] and best is not cur:
        planc.write(best["files"], vdir)
    return best


if __name__ == "__main__":
    plan_path, vdir = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    res = solve(vdir.name, vdir, json.loads(plan_path.read_text(encoding="utf-8")), vdir.name)
    print(res["report"][-2500:] if res.get("report") else "\n".join(res.get("problems", [])))
    (vdir / "plan.solved.json").write_text(json.dumps(res["plan"], indent=1, ensure_ascii=False), encoding="utf-8")
    sys.exit(0 if res["ok"] else 1)
