"""reel_proof.py OUT STEP [options] : the Blender final vs Remotion on single frames of a kit video, the way a render-farm
job does it (pipeline/blender_render.py), but with every stage kept on disk so the Blender stage can be re-run with other
settings without re-running Remotion. Timings go to OUT/times.json (one entry per stage and frame).

  remotion  --vid V --frames 40,50,148            Remotion Video + Preview of each frame (the reference pictures)
  dump      --vid V --frames ...                  REMOTION_SCENE_DUMP pass of each frame -> OUT/dump/f<id>.glb/.json
  blender   --tag T [--shade toon|pbr] [...]      tools/blender_look.py --seq on a copy of OUT/dump -> OUT/blend_T/f<id>.exr
  final     --vid V --tag T --frames ...          the kit's final pass with REMOTION_BLENDER_URL -> OUT/blender_T_f<id>.mp4
  compare   --tag T --frames ...                  SSIM per frame (vs Remotion Video and vs the Preview) + side-by-side JPEG

BLENDER_PY = a Python with the bpy wheel (the farm pins bpy 4.5.17 on Python 3.11). On the dev PC the pyfix folder goes
on PYTHONPATH (WMI hang)."""

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "tools"))
from pipeline import blender_render, studio
from pipeline.common import run

PYFIX = Path(__file__).resolve().parent / "pyfix"


def stamp(out, key, secs):
    f = out / "times.json"
    t = json.loads(f.read_text()) if f.exists() else {}
    t[key] = round(secs, 2)
    f.write_text(json.dumps(t, indent=1, sort_keys=True))
    print(f"TIME {key}: {secs:.1f} s", flush=True)


def remotion(a, out):
    for f in a.frames:
        for comp in ("Video", "Preview"):
            t = time.time()
            studio.render(a.vid, comp, out / f"{comp.lower()}_f{f}.mp4", 3600, frames=(f, f), concurrency=1)
            stamp(out, f"remotion_{comp.lower()}_f{f}", time.time() - t)


def dump(a, out):
    import scene_dump_receiver

    d = out / "dump"
    d.mkdir(exist_ok=True)
    srv = scene_dump_receiver.serve(d, 0)
    try:
        url = f"http://127.0.0.1:{srv.server_address[1]}"
        for f in a.frames:
            t = time.time()
            env = {"REMOTION_SCENE_DUMP": "1", "REMOTION_SCENE_DUMP_URL": url}
            studio.render(a.vid, "Video", out / f"dump_f{f}.mp4", 3600, frames=(f, f), env=env, concurrency=1)
            stamp(out, f"dump_f{f}", time.time() - t)
    finally:
        srv.shutdown()
        srv.server_close()
    for f in a.frames:
        side = json.loads((d / f"f{f}.json").read_text(encoding="utf-8"))
        print(f"DUMP f{f}: dropped {side.get('dropped', [])}", flush=True)


def blender(a, out):
    b = out / f"blend_{a.tag}"
    shutil.rmtree(b, ignore_errors=True)
    shutil.copytree(out / "dump", b)
    py = os.environ.get("BLENDER_PY") or sys.exit("BLENDER_PY is not set")
    cmd = [py, str(REPO / "tools" / "blender_look.py"), "--", "--seq", str(b), "--exr-dir", str(b), "--samples", str(a.samples)]
    cmd += ["--shade", a.shade] if a.shade else []
    env = dict(os.environ, PYTHONPATH=str(PYFIX))
    t = time.time()
    res = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=3600, check=False)
    (b / "blender.log").write_text(res.stdout + res.stderr, encoding="utf-8")
    for line in res.stdout.splitlines():
        if line.startswith("BLENDER"):
            print(line, flush=True)
    if res.returncode:
        sys.exit(f"blender_look failed ({res.returncode}): {res.stderr[-800:]}")
    stamp(out, f"blender_{a.tag}_all", time.time() - t)


def final(a, out):
    import scene_dump_receiver

    srv = scene_dump_receiver.serve(out / f"blend_{a.tag}", 0)
    try:
        url = f"http://127.0.0.1:{srv.server_address[1]}"
        for f in a.frames:
            t = time.time()
            studio.render(a.vid, "Video", out / f"blender_{a.tag}_f{f}.mp4", 3600, frames=(f, f), env={"REMOTION_BLENDER_URL": url})
            stamp(out, f"final_{a.tag}_f{f}", time.time() - t)
    finally:
        srv.shutdown()
        srv.server_close()


def ssim(x, y, scale=None):
    flt = f"[0:v]scale={scale}:flags=area[a];[a][1:v]ssim" if scale else "ssim"
    res = run(["ffmpeg", "-v", "info", "-i", x, "-i", y, "-lavfi", flt, "-f", "null", "-"], capture=True, timeout=300)
    return float(next(w for w in (res.stderr or "").split() if w.startswith("All:"))[4:])


def compare(a, out):
    rows, rep = [], {}
    for f in a.frames:
        bl, vi, pv = (out / f"{n}_f{f}.mp4" for n in (f"blender_{a.tag}", "video", "preview"))
        rep[f] = {"vs_video": ssim(bl, vi), "vs_preview": ssim(bl, pv, "540:960")}
        rep[f]["guard_pass"] = rep[f]["vs_preview"] >= blender_render.GUARD_SSIM
        row = out / f"sbs_{a.tag}_f{f}.png"
        tile = "scale=540:960:flags=area"
        run(
            ["ffmpeg", "-v", "error", "-y", "-i", vi, "-i", bl, "-filter_complex", f"[0:v]{tile}[a];[1:v]{tile}[b];[a][b]hstack", "-frames:v", "1", row],
            timeout=300,
        )
        rows.append(row)
    stack = [x for r in rows for x in ("-i", r)]
    jpg = out / f"remotion_vs_blender_{a.tag}.jpg"
    run(["ffmpeg", "-v", "error", "-y", *stack, "-filter_complex", f"hstack=inputs={len(rows)}", "-q:v", "4", jpg], timeout=300)
    (out / f"ssim_{a.tag}.json").write_text(json.dumps(rep, indent=1))
    print("SSIM", a.tag, json.dumps(rep), "->", jpg, flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("out")
    p.add_argument("step", choices=["remotion", "dump", "blender", "final", "compare"])
    p.add_argument("--vid", default="zz_reel")
    p.add_argument("--frames", default="40,50,148")
    p.add_argument("--tag", default="toon")
    p.add_argument("--shade", default="")
    p.add_argument("--samples", type=int, default=4)
    a = p.parse_args()
    a.frames = [int(x) for x in a.frames.split(",")]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    globals()[a.step](a, out)


if __name__ == "__main__":
    main()
