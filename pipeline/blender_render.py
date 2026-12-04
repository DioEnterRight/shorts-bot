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

BLENDER_PY = a Python with the bpy wheel (render-chunks.yml makes one).
"""

import json
import os
import shutil
import sys
import time
from pathlib import Path

from .common import ROOT, log, run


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
        log(
            f"blender: frames {frames[0]}-{frames[1]}: {len(scenes)} scenes; dump {(t1 - t0) / 60:.1f} min, Blender {(t2 - t1) / 60:.1f} min "
            f"({rep.get('mean_s')} s/frame, {samples} spp), final pass {(time.time() - t2) / 60:.1f} min"
        )
    finally:
        srv.shutdown()
        srv.server_close()
        shutil.rmtree(work, ignore_errors=True)
    return out
