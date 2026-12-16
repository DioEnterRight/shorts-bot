"""Runner-hours per 45 s video on the github render backend (prompt 1e2), from a finished sz-render.yml run.

  python sz/ours/ci/capacity.py --shards <dir of unpacked shard artifacts> --jobs <jobs.json from the API> --out cap.md

Inputs measured in that run, per renderer arm: seconds per motion-blur sub-frame of the FULL final (frame time minus the
fingerprint, by runner CPU), the fingerprint's cost per frame, the shard set-up (job time not spent on frames: checkout,
pinned Chrome + Mesa, workspace, page load, lead-in frame, uploads). The set-up column also holds what that run did not
show: every shard replays the film from frame 0 to its start (REPLAY_S), and a plan job counts every frame (PLAN_S). Rough and mid per frame from 1e's paired run
(49173611553, one sub-frame each). Film classes by mean motion-blur sub-frames per frame (1e count pass): heavy =
golden-spike 10.57 (the heaviest real film measured), light = train-robbery 6.59.

Per video (1350 frames final, owner 45 s): rough, mid, hook (HOOK_S at final), final, each rendered, then a fix pass
(1e assumed a full second render of every stage; here the frame cache re-renders only the changed share, FIX_SHARE
[A] 20 % / 50 %, and the hook frames are reused by the final). Planning case: the slowest runner CPU seen on the arm.
"""

import argparse
import json
import re
import statistics
from collections import defaultdict
from datetime import datetime
from pathlib import Path

FRAMES = 45 * 30
HOOK_S = 3.0
CLASSES = {"heavy (golden-spike class, 10.57 sub-frames)": 10.57, "light (train-robbery class, 6.59 sub-frames)": 6.59}
# 1e paired run 49173611553, lavapipe, one sub-frame per frame: rough s=.6&sm=2048, mid s=1 (s/frame) on the CPU named
ROUGH_MID = {"heavy": {"rough": 4.25, "mid": 5.62, "cpu": "EPYC 9V74"}, "light": {"rough": 1.61, "mid": 2.85, "cpu": "Xeon 8573C"}}
FIX_SHARES = (0.2, 0.5)
REPLAY_S = 1.06               # s per skipped frame, 1839 frames on lavapipe (runs 49541078508, 49560681254); assumed on the other arms
PLAN_S = (60, 1.47)           # plan job: fixed s + s per film frame (same runs, golden-spike)
PLANS = 5                     # plan jobs per video [A]: rough, mid, hook, final, fix
ACCOUNT_SLOT_H = 20 * 24
HEADROOM = 0.9                # 10 % of the render slots kept for retries
RENDER_SLOT_H = 8 * 24 * HEADROOM          # the render queue cap (pipeline/github_render.render_cap: 20 - non-render p99 12)
KIT_FARM_H = 98               # the kit farm's slot-hours on 13 Dec (proof/2026-12-14_github1e2/slots_budget.txt); it shares the cap


def load(shards):
    out = []
    for d in sorted(Path(shards).iterdir()):
        sj, mj = d / "shard.json", d / "manifest.jsonl"
        if not (sj.exists() and mj.exists()):
            continue
        sh = json.loads(sj.read_text())
        rows = [json.loads(x) for x in mj.read_text().splitlines() if x.strip()]
        out.append((d.name, sh, rows))
    return out


def job_hours(jobs, name):
    """job wall hours of a shard dir ('szm-<run>-<shard>', 'szf-<run>-<shard>' or '<shard>'): its job is 'render (<shard>, ...)'"""
    shard = re.sub(r"^sz[mf]-\d+-", "", name)
    for j in jobs:
        if re.search(rf"\({re.escape(shard)},", j["name"]) and j.get("completed_at") and j.get("started_at"):
            P = lambda s: datetime.fromisoformat(s)
            return (P(j["completed_at"]) - P(j["started_at"])).total_seconds() / 3600
    return None


def rates(shards, jobs):
    """per arm: s per sub-frame by CPU, fingerprint s/frame, set-up h per shard"""
    per = defaultdict(lambda: {"sub": defaultdict(list), "fp": [], "setup_h": [], "frames": 0})
    for name, sh, rows in shards:
        if sh.get("nofp") or name.endswith("-spot") or not rows:
            continue
        arm = sh.get("arm") or sh.get("backend")
        cpu = sh["host"]["cpu"]
        a = per[arm]
        for r in rows:
            if r["frame"] == 0:
                continue   # drawn by the page load itself (film_render atLoad): its "s" holds only the grab, not the drawing
            a["sub"][cpu].append((r["s"] - (r.get("fp_s") or 0)) / r["n"])
            a["fp"].append(r.get("fp_s") or 0)
        a["frames"] += len(rows)
        jh = job_hours(jobs, name)
        if jh is not None:
            a["setup_h"].append(max(0.0, jh - (sum(r["s"] + (r.get("lead_s") or 0) for r in rows)
                                           + sum(x["s"] for x in sh.get("loads") or [] if "replay" in x)) / 3600))
    res = {}
    for arm, a in per.items():
        by = {c: statistics.median(v) for c, v in a["sub"].items()}
        res[arm] = {"s_per_sub_by_cpu": by, "s_per_sub_mean": statistics.mean(x for v in a["sub"].values() for x in v),
                    "s_per_sub_slowest": max(by.values()), "fp_s_frame": statistics.median(a["fp"]) if a["fp"] else 0,
                    "setup_h": statistics.median(a["setup_h"]) if a["setup_h"] else 0.25, "frames": a["frames"]}
    return res


def video(r, mean_sub, cls, fix, slowest):
    sps = r["s_per_sub_slowest"] if slowest else r["s_per_sub_mean"]
    cpu_k = r["s_per_sub_slowest"] / r["s_per_sub_mean"] if slowest else 1.0
    final_f = mean_sub * sps + r["fp_s_frame"]
    hook = int(HOOK_S * 30)
    rm = ROUGH_MID[cls]
    st = {
        "rough": FRAMES * rm["rough"] * cpu_k * (1 + fix),
        "mid": FRAMES * rm["mid"] * cpu_k * (1 + fix),
        "hook": hook * final_f * (1 + fix),
        "final": ((FRAMES - hook) + FRAMES * fix) * final_f,   # hook frames reused, fix pass = changed share only
    }
    shards_n = {k: max(1, round(v / 3600 / 3)) for k, v in st.items()}   # ~3 h shards
    replay_h = FRAMES * (shards_n["final"] - 1) / 2 * REPLAY_S / 3600   # final shard i of n starts at frame i * FRAMES / n
    plan_h = PLANS * (PLAN_S[0] + PLAN_S[1] * FRAMES) / 3600
    setup = sum(shards_n.values()) * r["setup_h"] + replay_h + plan_h   # st already holds the fix pass
    total_h = sum(st.values()) / 3600 + setup
    return {k: round(v / 3600, 1) for k, v in st.items()} | {"setup": round(setup, 1), "total": round(total_h, 1)}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--shards", required=True)
    ap.add_argument("--jobs", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    R = rates(load(a.shards), json.loads(Path(a.jobs).read_text())["jobs"])
    lines = ["# Runner-hours per 45 s video, github backend (measured rates)", "", "## Rates", ""]
    for arm, r in sorted(R.items()):
        lines.append(f"- **{arm}**: {r['frames']} frames; s per sub-frame mean {r['s_per_sub_mean']:.2f}, slowest CPU {r['s_per_sub_slowest']:.2f} "
                     f"({', '.join(f'{c}: {v:.2f}' for c, v in r['s_per_sub_by_cpu'].items())}); fingerprint {r['fp_s_frame']:.1f} s/frame; set-up {r['setup_h']:.2f} h/shard")
    lines += ["", "Frame 0 is left out of the rates (drawn during the page load). Rough and mid use 1e's lavapipe rates on every arm.",
              "", f"Set-up = shard set-up + replay of the skipped frames ({REPLAY_S} s each) + {PLANS} plan jobs ({PLAN_S[0]} s + {PLAN_S[1]} s per film frame).",
              "", "## Per video (runner-h)", "", "| arm | class | CPU case | fix share | rough | mid | hook | final | set-up | total | 2/day % of 480 slot-h | 2/day, kit farm off (173 h)? | 2/day beside today's kit farm (75 h)? |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    verdict = {}
    for arm in sorted(R):
        for cname, ms in CLASSES.items():
            cls = cname.split()[0]
            for slow in (False, True):
                for fix in FIX_SHARES:
                    v = video(R[arm], ms, cls, fix, slow)
                    day = 2 * v["total"]
                    fits = day <= RENDER_SLOT_H
                    verdict[(arm, cls, slow, fix)] = (day, fits)
                    lines.append(f"| {arm} | {cname} | {'slowest' if slow else 'measured mix'} | {int(fix * 100)} % | {v['rough']} | {v['mid']} | {v['hook']} | {v['final']} | {v['setup']} | {v['total']} | {day / ACCOUNT_SLOT_H * 100:.0f} % | {'yes' if fits else 'NO'} | {'yes' if day <= RENDER_SLOT_H - KIT_FARM_H else 'NO'} |")
    Path(a.out).write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
