"""RENDER FARM: one kit render split across parallel GitHub jobs (.github/workflows/render-chunks.yml).

A CPU-WebGL (swangle) render of the full-look kit is slow: the 540x960 preview takes ~20 min on one 4-core runner and
the 1080x1920 final is ~4x that, past the 60 min render limit (-> the Short fell back to toon2d). Every frame of the kit
is a pure function of its frame number (Remotion already renders frames out of order in parallel tabs), so the frame
range can be cut into chunks, each rendered by its own runner with the exact same flags, and joined losslessly.

  make job:  bundle src/videos/<vid> -> temporary pre-release "render-<vid>" -> dispatch render-chunks.yml
  N jobs:    checkout the same commit, unpack the bundle, render frames a-b (studio.render) -> chunk_<i>.mp4 on the release
  make job:  wait for every chunk -> ffmpeg concat (stream copy) -> check frame count -> delete the release

Only where RENDER_FARM=1 and GH_TOKEN are set (the Make video job); anywhere else, or with studio.render_chunks off, studio renders
locally as before. Any farm problem raises, like a failed local render.

renderer=blender (studio.renderer, final Video only): each job renders its range with Blender (pipeline/blender_render.py:
scene dump -> Blender EEVEE -> the kit's final Remotion pass); the joined result is the same kind of silent mp4.

  python -m pipeline.farm chunk --vid V --comp Video --frames 0-314 --out chunk_0.mp4   # one chunk (render job)
"""

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import tarfile
import time
from pathlib import Path

from .common import ROOT, log, run

WORKFLOW = "render-chunks.yml"
POLL_SECONDS = 30
# GitHub API hiccups (a 5xx, a refused call): retried after these waits
RETRY_WAITS = (30, 90, 180)


def _gh(cmd, undo=None):
    """a gh call that changes something (create the bundle release, start the farm), retried after RETRY_WAITS;
    undo() runs before each retry (a half-made release would block the next create)"""
    for wait in (*RETRY_WAITS, None):
        res = run(cmd, check=False, capture=True)
        if res.returncode == 0:
            return res
        why = (res.stderr or res.stdout or "").strip()[-300:]
        if wait is None:
            raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(str(c) for c in cmd[:4])}\n{why}")
        log(f"farm: {' '.join(str(c) for c in cmd[:3])} failed ({why}); again in {wait} s", "WARN")
        time.sleep(wait)
        if undo:
            undo()


def chunks_for(cfg, comp):
    """how many parallel jobs render this composition (studio.render_chunks), 1 = render here"""
    if os.environ.get("RENDER_FARM") != "1" or not os.environ.get("GH_TOKEN"):  # opt-in: only the Make video job
        return 1
    n = (cfg["studio"].get("render_chunks") or {}).get(comp, 1)
    return max(1, int(n))


def total_frames(vdir):
    """the composition length: core/clock.ts TOTAL = ceil(VOICE_END * 30), VOICE_END from the generated timeline.ts"""
    m = re.search(r"export const VOICE_END = ([\d.]+);", (Path(vdir) / "timeline.ts").read_text(encoding="utf-8"))
    if not m:
        raise RuntimeError("farm: no VOICE_END in timeline.ts")
    return math.ceil(float(m.group(1)) * 30)


def split(frames, n):
    """[(first, last)] inclusive, n near-equal contiguous ranges covering 0..frames-1"""
    n = max(1, min(n, frames))
    size = math.ceil(frames / n)
    return [(a, min(a + size, frames) - 1) for a in range(0, frames, size)]


def _assets(tag):
    """names of the release's fully uploaded assets (a chunk still uploading is not counted)"""
    res = run(["gh", "release", "view", tag, "--json", "assets", "-q", '.assets[] | select(.state == "uploaded") | .name'], capture=True, check=False)
    return set((res.stdout or "").split()) if res.returncode == 0 else None


def _frames_of(video):
    res = run(
        ["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(video)],
        capture=True,
    )
    return int(res.stdout.strip())


def _cancel(tag):
    """stop this farm's chunk jobs (render-chunks.yml run-name carries the tag): a failed or timed-out farm must not keep
    holding runners while the fallback render needs them"""
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not repo:
        return
    q = f'.workflow_runs[] | select(.status != "completed") | select(.display_title | endswith("{tag}")) | .id'
    res = run(["gh", "api", f"repos/{repo}/actions/workflows/{WORKFLOW}/runs?per_page=30", "--jq", q], capture=True, check=False)
    for rid in (res.stdout or "").split():
        run(["gh", "api", "-X", "POST", f"repos/{repo}/actions/runs/{rid}/cancel"], check=False)
        log(f"farm: cancelled render run {rid}")


def queue_cap(repo=None):
    """the render queue cap for this farm (pipeline/github_render.py): the account's render cap minus the SZ render jobs
    running now, so the kit farm and the SZ renders together never take the slots Post, Make and the tickers need"""
    from .github_render import render_cap
    repo = repo or os.environ.get("GITHUB_REPOSITORY", "DioEnterRight/shorts-bot")
    q = '[.workflow_runs[] | select(.name | startswith("SZ render"))] | length'
    res = run(["gh", "api", f"repos/{repo}/actions/runs?status=in_progress&per_page=100", "--jq", q], capture=True, check=False)
    try:
        live_runs = int((res.stdout or "0").strip() or 0)
    except ValueError:
        live_runs = 0
    live = 0
    if live_runs:
        q2 = '[.workflow_runs[] | select(.name | startswith("SZ render")) | .id] | .[]'
        ids = run(["gh", "api", f"repos/{repo}/actions/runs?status=in_progress&per_page=100", "--jq", q2], capture=True, check=False)
        for rid in (ids.stdout or "").split():
            j = run(["gh", "api", f"repos/{repo}/actions/runs/{rid}/jobs?per_page=100", "--jq",
                     '[.jobs[] | select(.status == "in_progress")] | length'], capture=True, check=False)
            live += int((j.stdout or "0").strip() or 0) if (j.stdout or "").strip().isdigit() else 0
    return render_cap(live)


def render(vid, vdir, comp, out, chunks, timeout, renderer="remotion", samples=4):
    """render composition comp of video vid across `chunks` GitHub jobs -> out (silent mp4, same as studio.render).
    renderer blender: every job draws its frames with Blender at `samples` samples per pixel (blender_render.py)"""
    out = Path(out)
    frames = total_frames(vdir)
    ranges = split(frames, chunks)
    tag = f"render-{vid.replace('_', '-')}-{comp.lower()}" + ("-blender" if renderer == "blender" else "")
    work = out.parent / f"farm_{comp.lower()}"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    bundle = work / "bundle.tgz"
    with tarfile.open(bundle, "w:gz") as t:
        t.add(vdir, arcname=vid)
    sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    branch = os.environ.get("GITHUB_REF_NAME") or "main"
    log(f"farm: {comp} {frames} frames in {len(ranges)} parallel jobs, renderer {renderer} (commit {sha[:7]})")

    def drop():
        run(["gh", "release", "delete", tag, "--yes", "--cleanup-tag"], check=False)

    drop()  # a leftover from a killed run
    # no --target: a tag on the Make's own (older) commit got HTTP 403 twice once main's workflow files differed from it
    # (12-04, the final went to toon2d). The tag only holds the bundle; the jobs check out `sha` themselves.
    _gh(
        [
            "gh",
            "release",
            "create",
            tag,
            str(bundle),
            "--prerelease",
            "--title",
            f"render bundle {vid} {comp} (temporary)",
            "--notes",
            "Render farm input; deleted when the render ends.",
        ],
        undo=drop,
    )
    try:
        _gh(
            [
                "gh",
                "workflow",
                "run",
                WORKFLOW,
                "--ref",
                branch,
                "-f",
                f"tag={tag}",
                "-f",
                f"vid={vid}",
                "-f",
                f"comp={comp}",
                "-f",
                f"sha={sha}",
                "-f",
                "ranges=" + json.dumps([f"{a}-{b}" for a, b in ranges]),
                "-f",
                f"renderer={renderer}",
                "-f",
                f"samples={samples}",
                "-f",
                f"max_parallel={queue_cap()}",
            ]
        )
        want = {f"chunk_{i}.mp4" for i in range(len(ranges))}
        start = time.time()
        while True:
            time.sleep(POLL_SECONDS)
            have = _assets(tag) or set()
            bad = sorted(n for n in have if n.endswith(".failed"))
            if bad:
                raise RuntimeError(f"farm: render job(s) failed: {', '.join(bad)} (see the Render chunks run)")
            if want <= have:
                break
            if time.time() - start > timeout:
                raise RuntimeError(f"farm: {comp} chunks not done after {timeout // 60} min ({len(want & have)}/{len(want)} ready)")
        log(f"farm: all {len(want)} chunks ready after {(time.time() - start) / 60:.1f} min")
        run(["gh", "release", "download", tag, "-p", "chunk_*.mp4", "-D", str(work), "--clobber"])
    except BaseException:
        _cancel(tag)
        raise
    finally:
        drop()
    lst = work / "list.txt"
    lst.write_text("".join(f"file '{(work / f'chunk_{i}.mp4').as_posix()}'\n" for i in range(len(ranges))), encoding="utf-8")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", "-movflags", "+faststart", str(out)])
    got = _frames_of(out)
    if got != frames:
        raise RuntimeError(f"farm: joined {comp} has {got} frames, expected {frames}")
    shutil.rmtree(work, ignore_errors=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("chunk", help="render one frame range (used by render-chunks.yml)")
    c.add_argument("--vid", required=True)
    c.add_argument("--comp", required=True, choices=["Video", "Preview"])
    c.add_argument("--frames", required=True, help="first-last, inclusive")
    c.add_argument("--out", required=True)
    c.add_argument("--timeout-minutes", type=int, default=90)
    c.add_argument("--renderer", default="remotion", choices=["remotion", "blender"])
    c.add_argument("--samples", type=int, default=4, help="Blender samples per pixel (renderer blender)")
    a = ap.parse_args()
    first, last = (int(x) for x in a.frames.split("-"))
    if a.renderer == "blender":
        from . import blender_render

        blender_render.render_range(a.vid, a.comp, (first, last), Path(a.out).resolve(), a.timeout_minutes * 60, a.samples)
        return
    from . import studio  # the render flags live in one place

    studio.render(a.vid, a.comp, Path(a.out).resolve(), a.timeout_minutes * 60, frames=(first, last))


if __name__ == "__main__":
    main()
