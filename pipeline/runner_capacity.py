"""CAPACITY OF FREE GITHUB RUNNERS for the Segment Zero pipeline (prompt 1e): how many 45 s videos a day the free
standard runners (public repo: 4 vCPU, 16 GB, no GPU, Chrome on SwiftShader; 20 concurrent jobs, 6 h per job) can
render when every stage of the skill runs on them.

Input: the JSON files sz/ours/ci/runner_bench.mjs wrote on a runner (one folder per film: count.json, rough.json,
mid.json, mid2.json, final.json; the artifacts of .github/workflows/sz-runner-bench.yml).

Per video, every stage the owner asked for (13 Dec), each rendered twice (the render + one fix re-render):
  hook   Gate B: the hook at FULL final quality (HOOK_S seconds)
  rough  the whole film as the animatic (s=.6&sm=2048)
  mid    the whole film at preview quality (s=1); mid2 = the skill's cheaper-path quality (s=1.5&mb=4&mbmax=16) as an
         alternative mid
  final  the whole film at FULL final (s=2&mb=6&mbmax=32&sh=.7)
plus a Claude director check and fix after each stage (DIRECTOR_H, assumed).

Seconds per frame of a stage = the measured frame (rough, mid) or, for the final, the measured frames fitted against
their motion-blur sub-frame counts and read at the film's mean sub-frame count ([D]); a frame cut at the time limit
gives only a lower bound (> limit) and, when some of its sub-frames finished, an estimate from them ([D]).

  python -m pipeline.runner_capacity <bench dir with one folder per film>
"""

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

FPS = 30
VIDEO_S = 45                 # owner: 45 s videos
HOOK_S = 3.0                 # [A] Gate B hook length (sz/ours/ESTIMATE.md: "hook render, final quality, ~3 s")
SLOTS = 15                   # owner: at most 15 of the 20 concurrent jobs (the bot's own jobs need the rest)
JOB_H = 6.0                  # GitHub: a job ends after 6 h
SETUP_H = 0.15               # [A] per chunk job: runner start, checkout, npm ci + engine install (~5-9 min in the bench)
RENDERS_PER_STAGE = 2        # the render + one fix re-render
DIRECTOR_H = 1.0             # [A] per stage: Claude director check + fix + re-check
DAY_H = 24.0
STAGES = ("hook", "rough", "mid", "final")


@dataclass
class Rate:
    """seconds per frame of a stage: s (best estimate) and lo (proven lower bound); s None = unknown"""
    s: float | None
    lo: float | None = None
    how: str = ""


def _ok(frames):
    return [f for f in frames if f.get("status") == "ok" and f.get("s")]


def final_rate(final, count):
    """mean s/frame at FULL final from the timed frames and the film's sub-frame counts"""
    mean_sub = count["mean"]
    ok = [(f.get("mbn") or count["counts"][f["frame"]], f["s"]) for f in _ok(final.get("frames", []))]
    cut = [f for f in final.get("frames", []) if f.get("status") == "timeout"]
    lo = max([f["limit_s"] for f in cut], default=None)
    if len({m for m, _ in ok}) >= 2:   # least squares s = a + b * sub-frames, a >= 0
        n = len(ok)
        mx = sum(m for m, _ in ok) / n
        my = sum(s for _, s in ok) / n
        b = sum((m - mx) * (s - my) for m, s in ok) / sum((m - mx) ** 2 for m, _ in ok)
        a = my - b * mx
        if a < 0:
            a, b = 0.0, sum(s for _, s in ok) / sum(m for m, _ in ok)
        return Rate(a + b * mean_sub, lo, f"fit a {a:.0f} s + {b:.0f} s x sub-frames over {n} frames [D]")
    if ok:
        m, s = ok[0]
        return Rate(s * mean_sub / m, lo, f"frame at {m} sub-frames scaled to the mean {mean_sub:.2f} [D]")
    # nothing finished: a frame of m sub-frames past the limit puts the mean frame past limit x mean / m [D]
    # (the raster runs at read-back, so a cut frame shows no progress to extrapolate from)
    bounds = [f["limit_s"] * mean_sub / max(f.get("of") or count["counts"][f["frame"]], 1) for f in cut]
    load = final.get("load") or {}
    if load.get("status") == "timeout" and not bounds:
        bounds = [load.get("ready_s") or 0]
    return Rate(None, max(bounds, default=lo), "no frame finished inside the limit: lower bound only [D]")


def stage_rate(doc):
    """s/frame of a one-frame stage (rough, mid, mid2)"""
    ok = _ok(doc.get("frames", []))
    if ok:
        return Rate(sum(f["s"] for f in ok) / len(ok), None, "measured")
    cut = [f for f in doc.get("frames", []) if f.get("status") == "timeout"]
    return Rate(None, max([f["limit_s"] for f in cut], default=None), "cut at the limit" if cut else "not measured")


def load_film(folder):
    folder = Path(folder)
    docs = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in folder.glob("*.json")}
    if "count" not in docs:
        return None
    rates = {"final": final_rate(docs.get("final", {}), docs["count"])}
    for st in ("rough", "mid", "mid2"):
        if st in docs:
            rates[st] = stage_rate(docs[st])
    rates["hook"] = rates["final"]
    return {"name": folder.name, "count": docs["count"], "rates": rates, "docs": docs}


def stage_cost(frames, s, slots=SLOTS, job_h=JOB_H, setup_h=SETUP_H):
    """(runner hours, wall hours) to render `frames` at s s/frame on up to `slots` concurrent jobs of <= job_h each.
    None when one frame does not fit in a job."""
    s_h = s / 3600
    fpc = math.floor((job_h - setup_h) / s_h)   # frames that fit in one job
    if fpc < 1:
        return None
    chunks = max(min(slots, frames), math.ceil(frames / fpc))   # use every slot, never a chunk past the job limit
    per = math.ceil(frames / chunks)
    waves = math.ceil(chunks / slots)
    return chunks * setup_h + frames * s_h, waves * (setup_h + per * s_h)


def video_plan(rates, stages=STAGES, mid="mid", seconds=VIDEO_S, slots=SLOTS, renders=RENDERS_PER_STAGE,
               director_h=DIRECTOR_H):
    """runner hours and wall hours of one video with `stages` on GitHub; None entries = cannot run there"""
    frames = {"hook": round(HOOK_S * FPS), "rough": seconds * FPS, "mid": seconds * FPS, "final": seconds * FPS}
    rows, runner_h, wall_h, blocked = [], 0.0, 0.0, []
    for st in stages:
        r = rates.get(mid if st == "mid" else st)
        if r is None or r.s is None:
            blocked.append(st)
            rows.append({"stage": st, "s_frame": None, "lo": r.lo if r else None, "runner_h": None, "wall_h": None})
            continue
        c = stage_cost(frames[st], r.s, slots)
        if c is None:
            blocked.append(st)
            rows.append({"stage": st, "s_frame": r.s, "lo": r.lo, "runner_h": None, "wall_h": None})
            continue
        rh, wh = c[0] * renders, (c[1] + director_h) * renders
        runner_h += rh
        wall_h += wh
        rows.append({"stage": st, "s_frame": r.s, "lo": r.lo, "runner_h": rh, "wall_h": wh})
    per_day = 0 if blocked or wall_h > DAY_H else math.floor(slots * DAY_H / runner_h) if runner_h else 0
    return {"rows": rows, "runner_h": None if blocked else runner_h, "wall_h": None if blocked else wall_h,
            "per_day": per_day, "blocked": blocked}


def _n(v, d=1):
    return "-" if v is None else f"{v:,.{d}f}"


def report(films, scenarios=None):
    """markdown: per film the measured rates, then videos a day for each scenario (which stages run on GitHub)"""
    scenarios = scenarios or [
        ("every stage on GitHub (mid = s=1)", STAGES, "mid"),
        ("every stage on GitHub (mid = s=1.5&mb=4&mbmax=16)", STAGES, "mid2"),
        ("rough + mid on GitHub, hook + final elsewhere", ("rough", "mid"), "mid"),
        ("rough only on GitHub", ("rough",), "mid"),
    ]
    out = [(f"45 s video = {VIDEO_S * FPS} frames, hook {HOOK_S:g} s; each stage rendered {RENDERS_PER_STAGE}x; "
           f"{SLOTS} concurrent jobs x {DAY_H:g} h = {SLOTS * DAY_H:g} runner-h a day; job <= {JOB_H:g} h incl. "
           f"{SETUP_H * 60:.0f} min set-up [A]; director check + fix {DIRECTOR_H:g} h per stage [A]."), ""]
    out += ["| film | mean sub-frames | rough s/frame | mid s=1 | mid2 | final s/frame (mean) | final basis |",
            "|---|---|---|---|---|---|---|"]
    for f in films:
        r = f["rates"]
        g = lambda k, r=r: "-" if k not in r else (_n(r[k].s) if r[k].s is not None else f"> {_n(r[k].lo / 3600, 2)} h"
                                                   if r[k].lo else "unknown")
        out.append(f"| {f['name']} | {f['count']['mean']:.2f} | {g('rough')} | {g('mid')} | {g('mid2')} | {g('final')} | "
                   f"{r['final'].how} |")
    for title, stages, mid in scenarios:
        out += ["", f"**{title}**", "",
                "| film | " + " | ".join(f"{s} runner-h" for s in stages) + " | runner-h / video | wall h / video | videos a day |",
                "|---|" + "---|" * (len(stages) + 3)]
        for f in films:
            p = video_plan(f["rates"], stages, mid)
            cells = [_n(row["runner_h"]) if row["runner_h"] is not None else
                     (f"> {_n((row['lo'] or row['s_frame'] or 0) * (HOOK_S if row['stage'] == 'hook' else VIDEO_S) * FPS / 3600 * RENDERS_PER_STAGE, 0)}"
                      if (row["lo"] or row["s_frame"]) else "no frame finished") for row in p["rows"]]
            out.append(f"| {f['name']} | " + " | ".join(cells) + f" | {_n(p['runner_h'])} | {_n(p['wall_h'])} | "
                       f"{p['per_day'] if not p['blocked'] else '0 (' + ', '.join(p['blocked']) + ' cannot run)'} |")
    return "\n".join(out)


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    root = Path(argv[0]) if argv else Path("qc/bench")
    films = [f for f in (load_film(d) for d in sorted(p for p in root.iterdir() if p.is_dir())) if f]
    print(report(films))


if __name__ == "__main__":
    main()
