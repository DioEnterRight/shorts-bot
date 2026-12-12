"""Measure the deployed Modal app sz-render (sz/ours/gpu/modal_render.py) on real films and on the worst case.

python sz/ours/gpu/modal_measure.py <out dir> <case>...   (run from the repo root; sz/ws must hold the episodes)

case = name:page:a:b:procs[:q]   e.g. gs:episodes/golden-spike/index.html:0:522:3
       worst32:engine/index.html:0:90:3:s=2&mb=32&mbmax=32&sh=.7   (timing only: every frame at 32 sub-frames)
GPU=<type>, CPU=<physical cores>, MEM=<MiB> (env) run the same deployed function with other resources
(Function.with_options), e.g. GPU=L4 or CPU=2 MEM=8192.
All cases run at once, one container each. Writes <out>/<name>.mp4 and <out>/results.json (wall incl. cold start,
set-up, render, peak memory, the per-process s/frame lines, the WebGL renderer).
"""

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import modal

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline.render_hosts import FINAL_Q, FPS, _page_tar  # noqa: E402


def run(fn, out, case):
    name, page, a, b, procs, *q = case.split(":", 5)
    q = q[0] if q else FINAL_Q
    t = time.time()
    try:
        r = fn.remote(page, int(a), int(b), _page_tar(page, ROOT / "sz" / "ws"), int(procs), FPS, q)
    except Exception as e:
        return {"case": name, "error": f"{type(e).__name__}: {str(e)[:500]}", "wall_s": round(time.time() - t, 1)}
    (out / f"{name}.mp4").write_bytes(r.pop("mp4"))
    frames = int(b) - int(a)
    return {"case": name, "page": page, "frames": frames, "procs": int(procs), "q": q, "wall_s": round(time.time() - t, 1),
            "s_per_frame_per_gpu": round(r["render_s"] / frames, 3), **r}


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    fn = modal.Function.from_name("sz-render", "render_chunk")
    opts = {k.lower(): (v if k == "GPU" else float(v) if k == "CPU" else int(v))
            for k in ("GPU", "CPU", "MEM") if (v := os.environ.get(k))}
    if "mem" in opts:
        opts["memory"] = opts.pop("mem")
    if opts:
        fn = fn.with_options(**opts)
    def one(c):   # each case is saved the moment it returns (a lost client keeps the finished ones)
        r = run(fn, out, c)
        (out / f"{r['case']}.json").write_text(json.dumps(r, indent=1))
        print(json.dumps(r), flush=True)
        return r
    with ThreadPoolExecutor(len(sys.argv) - 2) as pool:
        res = list(pool.map(one, sys.argv[2:]))
    (out / "results.json").write_text(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
