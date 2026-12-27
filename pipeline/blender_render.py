"""BLENDER RENDERER: one frame range of a kit video drawn by Blender (studio.renderer: blender, final Video only).

One render-farm job (render-chunks.yml with renderer=blender, farm.py) runs three passes over the SAME comp + frames:
  1. scene dump: a quick Remotion pass with REMOTION_SCENE_DUMP=1 (kit engine/render/sceneDump.tsx): every frame's lit 3D
     world -> f<frame>.glb + f<frame>.json, POSTed to a local server (tools/scene_dump_receiver.py)
  2. Blender (tools/blender_look.py --seq, EEVEE): every dump -> f<frame>.exr, scene-linear, half float
  3. final pass: the normal Remotion render (studio.render) with REMOTION_BLENDER_URL: right after its RenderPass the kit
     swaps its world colour for Blender's (engine/render/blenderFrame.tsx); cards, the whole post chain, captions,
     dissolves and the encode stay exactly as in a Remotion render.
Same frames in pass 1 and 3 = the same scene frames by construction (held dissolve frames included). Any missing frame
raises; studio.render_any then renders the WHOLE video with Remotion.
After the farm, check() compares the joined Blender video with the version's Remotion preview (the one the judge saw):
a black, upside-down or broken Blender picture fails it, and the WHOLE video is rendered with Remotion too. Colour drift
(a wrong lamp tint) is NOT gated: blender-check.yml and the side-by-side JPEG in the Make log are where people see it.

BLENDER_PY = a Python with the bpy wheel (render-chunks.yml makes one).
"""

import base64
import json
import os
import shutil
import sys
import time
from pathlib import Path

from .common import ROOT, ffprobe, log, run

# Lowest SSIM of the Blender final (scaled to the preview) vs the Remotion preview, one frame every 2 s. Dev box, sample
# video (day / candle / night / dissolve): Blender 0.84-0.95, Remotion Video 0.88-0.95 (the preview is a smaller, simpler
# render). Broken Blender pictures: black 0.36-0.53, upside down 0.39-0.73 (red/blue swapped 0.69-0.79: only partly
# caught; colour is not what this gate is for).
GUARD_SSIM = 0.75


def _frames(folder, ext):
    """scene frame ids that have f<id>.<ext> in folder"""
    return {int(p.stem[1:]) for p in Path(folder).glob(f"f*.{ext}") if p.stem[1:].isdigit()}


def blender(folder, samples, timeout):
    """tools/blender_look.py --seq: every f<id>.glb/.json in folder -> f<id>.exr (dumps deleted as they finish) -> its report"""
    py = os.environ.get("BLENDER_PY")
    if not py:
        raise RuntimeError("blender: BLENDER_PY (a Python with the bpy wheel) is not set")
    cmd = [py, ROOT / "tools" / "blender_look.py", "--", "--seq", folder, "--exr-dir", folder, "--samples", samples, "--clean"]
    res = run(cmd, capture=True, timeout=timeout)
    line = [x for x in (res.stdout or "").splitlines() if x.startswith("BLENDER RESULT ")]
    return json.loads(line[-1][len("BLENDER RESULT ") :]) if line else {}


BLACK_Y = 17.5  # mean luma of a black frame in a limited-range video is 16


def black_frames(video):
    """indices of the all-black frames of a rendered chunk ([] when it cannot be read: check() judges the joined video)"""
    flt = "signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-"
    try:
        res = run(["ffmpeg", "-v", "error", "-i", Path(video).resolve(), "-vf", flt, "-f", "null", "-"], capture=True, timeout=600)
    except Exception as e:  # noqa: BLE001 - looking for a black frame never fails a finished chunk
        log(f"blender: could not look for black frames ({str(e)[:200]})", "WARN")
        return []
    ys = [float(x.rsplit("=", 1)[1]) for x in (res.stdout or "").splitlines() if "YAVG=" in x]
    return [i for i, y in enumerate(ys) if y < BLACK_Y]


def render_range(vid, comp, frames, out, timeout, samples=4):
    """frames (first, last) of composition comp -> out (silent mp4, like studio.render with frames=...)"""
    from . import studio

    sys.path.insert(0, str(ROOT / "tools"))
    import scene_dump_receiver

    out = Path(out)
    work = out.parent / f"blender_{out.stem}"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    end = time.time() + timeout

    def left():
        return max(60, int(end - time.time()))

    srv = scene_dump_receiver.serve(work, 0)  # a free port
    url = f"http://127.0.0.1:{srv.server_address[1]}"
    try:
        t0 = time.time()
        dump = {"REMOTION_SCENE_DUMP": "1", "REMOTION_SCENE_DUMP_URL": url}
        studio.render(vid, comp, work / "dump.mp4", left(), frames=frames, env=dump, concurrency=1)  # one tab: each frame once
        scenes, glbs = _frames(work, "json"), _frames(work, "glb")
        if not scenes or scenes != glbs:
            raise RuntimeError(f"blender: scene dump incomplete for frames {frames[0]}-{frames[1]} ({len(scenes)} json, {len(glbs)} glb)")
        dropped = sorted({x for f in scenes for x in json.loads((work / f"f{f}.json").read_text(encoding="utf-8")).get("dropped", [])})
        if dropped:  # part of the kit's world but not exportable: where they stand the mix shows what Blender has behind them
            log(f"blender: missing from Blender's picture: {', '.join(dropped)[:400]}", "WARN")
        t1 = time.time()
        rep = blender(work, samples, left())
        missing = sorted(scenes - _frames(work, "exr"))
        if missing:
            raise RuntimeError(f"blender: {len(missing)} frame(s) not rendered (first: {missing[:5]})")
        t2 = time.time()
        studio.render(vid, comp, out, left(), frames=frames, env={"REMOTION_BLENDER_URL": url})
        # one black frame (the browser's first one) made the check throw away the whole Blender final: ~12 runner-hours.
        # Blender's pictures are still here, so only this final pass runs again, once
        black, took = black_frames(out), time.time() - t2
        if black and end - time.time() > 1.5 * took:
            log(f"blender: {len(black)} black frame(s) in {frames[0]}-{frames[1]} (first: {frames[0] + black[0]}); running the final pass again", "WARN")
            studio.render(vid, comp, out, left(), frames=frames, env={"REMOTION_BLENDER_URL": url})
            log(f"blender: after the second final pass: {len(black_frames(out))} black frame(s)")
        log(
            f"blender: frames {frames[0]}-{frames[1]}: {len(scenes)} scenes; dump {(t1 - t0) / 60:.1f} min, Blender {(t2 - t1) / 60:.1f} min "
            f"({rep.get('mean_s')} s/frame, {samples} spp), final pass {(time.time() - t2) / 60:.1f} min"
        )
    finally:
        srv.shutdown()
        srv.server_close()
        shutil.rmtree(work, ignore_errors=True)
    return out


def _fps(info):
    v = next(x for x in info["streams"] if x.get("codec_type") == "video")
    a, b = v["r_frame_rate"].split("/")
    return v, float(a) / float(b)


def compare(picture, preview, every=2.0, later=0.0):
    """SSIM of the final picture (scaled down to the preview's size) vs the preview at 0, every, 2*every ... s, picked by
    frame index in both (exact frames: the side-by-side shows the very frames that were scored) -> [(t, ssim)].
    later = the same moments so many seconds later"""
    (v, fp), (_, fq) = _fps(ffprobe(preview)), _fps(ffprobe(picture))
    stats = Path(picture).with_name(Path(picture).stem + "_ssim.txt")

    def pick(fps):  # every round(every * fps)-th frame, from frame 0 (or `later`)
        # setpts: the ssim filter pairs by time, and a joined video's timestamps can be a tick early (part length 76 / 30 s)
        return f"select='eq(mod(n\\,{max(1, round(every * fps))})\\,{round(later * fps)})',setpts=N/TB"

    flt = f"[0:v]{pick(fq)},scale={v['width']}:{v['height']}:flags=area[a];[1:v]{pick(fp)}[b];[a][b]ssim=stats_file={stats.name}"
    run(
        ["ffmpeg", "-v", "error", "-i", Path(picture).resolve(), "-i", Path(preview).resolve(), "-lavfi", flt, "-f", "null", "-"],
        capture=True,
        timeout=900,
        cwd=stats.parent,
    )
    rows = [line.split() for line in stats.read_text().splitlines() if line.startswith("n:")]
    stats.unlink()
    return [((int(r[0][2:]) - 1) * every, float(next(x for x in r if x.startswith("All:"))[4:])) for r in rows]


def is_black(video, t):
    """is the frame at second t all black?"""
    flt = "signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-"
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{max(0, t - 0.01):.2f}", "-i", Path(video).resolve(), "-frames:v", "1", "-vf", flt, "-f", "null", "-"]
    ys = [float(x.rsplit("=", 1)[1]) for x in (run(cmd, capture=True, timeout=300).stdout or "").splitlines() if "YAVG=" in x]
    return bool(ys) and ys[0] < BLACK_Y


def side_by_side(picture, preview, times, out):
    """one JPEG: a row per time, the Remotion preview left, the Blender final right (270x480 each)"""
    out = Path(out)
    rows = []
    for k, t in enumerate(times):
        row = out.with_name(f"{out.stem}_{k}.png")
        tile = "scale=270:480:flags=area"
        run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-ss",
                f"{max(0, t - 0.01):.2f}",  # just before the frame: its timestamp can be a tick early
                "-i",
                preview,
                "-ss",
                f"{max(0, t - 0.01):.2f}",  # just before the frame: its timestamp can be a tick early
                "-i",
                picture,
                "-filter_complex",
                f"[0:v]{tile}[a];[1:v]{tile}[b];[a][b]hstack",
                "-frames:v",
                "1",
                row,
            ],
            timeout=300,
        )
        rows.append(row)
    stack = [x for r in rows for x in ("-i", r)]
    flt = f"vstack=inputs={len(rows)}" if len(rows) > 1 else "null"
    run(["ffmpeg", "-v", "error", "-y", *stack, "-filter_complex", flt, "-q:v", "6", out], timeout=300)
    for r in rows:
        r.unlink()
    return out


def check(picture, preview, floor=GUARD_SSIM):
    """the joined Blender final vs the Remotion preview of the same plan -> True when it looks like the same video.
    Logs the SSIM line and prints a side-by-side of the 4 least alike moments as base64 JPEG (the Make log is the only
    place every Blender video can be seen without the artifact store). Never raises: a check that cannot run fails."""
    try:
        pairs = compare(picture, preview)
        # the preview's own first frame can be black (26 and 28 Dec 2026: two good Blender finals, ~10 runner-hours each, were
        # thrown away for it): such a moment is scored a tenth of a second later. A black final is never excused
        dark = {i for i, (t, s) in enumerate(pairs) if s < floor and is_black(preview, t) and not is_black(picture, t)}
        if dark:
            after = compare(picture, preview, later=0.1)
            log(f"blender check: the preview is black at {', '.join(f'{pairs[i][0]:.0f}s' for i in sorted(dark))}; compared 0.1 s later")
            pairs = [(t, after[i][1] if i < len(after) else s) if i in dark else (t, s) for i, (t, s) in enumerate(pairs)]
    except Exception as e:  # noqa: BLE001 - the Blender farm is done: any error here must end in a Remotion video, not none
        log(f"blender check: could not compare ({type(e).__name__}: {str(e)[:200]})", "WARN")
        return False
    if not pairs:
        log("blender check: no frames to compare", "WARN")
        return False
    low = min(s for _, s in pairs)
    mean = sum(s for _, s in pairs) / len(pairs)
    worst = sorted(t for t, _ in sorted(pairs, key=lambda p: p[1])[:4])
    ok = low >= floor
    log(
        f"blender check: SSIM vs the preview min {low:.3f} (floor {floor}), mean {mean:.3f}, {len(pairs)} frames; "
        f"least alike at {', '.join(f'{t:.0f}s' for t in worst)}",
        "INFO" if ok else "WARN",
    )
    try:
        jpg = side_by_side(picture, preview, worst, Path(picture).with_name("blender_check.jpg"))
        print("BLENDER CHECK JPEG BASE64 BEGIN", flush=True)  # left the Remotion preview, right the Blender final
        txt = base64.b64encode(jpg.read_bytes()).decode()
        print("\n".join(txt[i : i + 200] for i in range(0, len(txt), 200)), flush=True)
        print("BLENDER CHECK JPEG BASE64 END", flush=True)
    except Exception as e:  # noqa: BLE001 - the picture is for people: its failure never fails the video
        log(f"blender check: no side-by-side ({str(e)[:200]})", "WARN")
    return ok
