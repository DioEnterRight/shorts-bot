import subprocess
import sys
import urllib.error
import urllib.request

import pytest
import yaml

from pipeline import blender_render, farm, studio
from pipeline.common import ROOT

sys.path.insert(0, str(ROOT / "tools"))
import scene_dump_receiver


def test_renderer_default_is_remotion_and_a_run_can_override(monkeypatch, cfg):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    assert studio.renderer({"studio": {}}) == "remotion"
    assert studio.renderer(cfg) in ("remotion", "blender")
    monkeypatch.setenv("STUDIO_RENDERER", "Blender")
    assert studio.renderer({"studio": {"renderer": "remotion"}}) == "blender"
    monkeypatch.setenv("STUDIO_RENDERER", "povray")
    with pytest.raises(ValueError):
        studio.renderer({"studio": {}})


def _calls(monkeypatch, n, fail=False, frames=1800):
    calls = []

    def fake_farm(vid, vdir, comp, out, chunks, timeout, renderer="remotion", samples=4):
        calls.append(("farm", comp, chunks, renderer, samples, timeout))
        if fail and renderer == "blender":
            raise RuntimeError("farm: render job(s) failed: chunk_3.failed")
        return out

    monkeypatch.setattr(farm, "chunks_for", lambda cfg, comp: n)
    monkeypatch.setattr(farm, "total_frames", lambda vdir: frames)
    monkeypatch.setattr(farm, "render", fake_farm)
    monkeypatch.setattr(studio, "render", lambda vid, comp, out, timeout, **kw: calls.append(("local", comp)) or out)
    return calls


CFG = {"studio": {"renderer": "blender", "blender_chunks": 12, "blender_samples": 4, "blender_timeout_minutes": 180}}


def test_final_video_goes_to_the_blender_farm(monkeypatch):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    calls = _calls(monkeypatch, 6)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600)
    assert calls == [("farm", "Video", 12, "blender", 4, 180 * 60)]
    calls.clear()
    studio.render_any(CFG, "v", "d", "Preview", "p.mp4", 3600)  # the preview the judge sees stays Remotion (fast)
    assert calls == [("farm", "Preview", 6, "remotion", 4, 3600)]


def test_any_blender_failure_rerenders_the_whole_video_with_remotion(monkeypatch):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    calls = _calls(monkeypatch, 6, fail=True)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600)
    assert [c[3] for c in calls] == ["blender", "remotion"] and calls[1][2] == 6  # all-or-nothing: no mixed chunks


def test_a_blender_picture_unlike_its_preview_is_rendered_again_with_remotion(monkeypatch):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    seen = []
    monkeypatch.setattr(blender_render, "check", lambda pic, prev, floor: seen.append((pic, prev, floor)) or False)
    calls = _calls(monkeypatch, 6)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600, preview="p.mp4")
    assert [c[3] for c in calls] == ["blender", "remotion"] and seen == [("o.mp4", "p.mp4", blender_render.GUARD_SSIM)]
    monkeypatch.setattr(blender_render, "check", lambda pic, prev, floor: True)
    calls.clear()
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600, preview="p.mp4")
    assert [c[3] for c in calls] == ["blender"]


def _clip(path, src, size):
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{src}{':' if '=' in src else '='}s={size}:r=30:d=5", "-pix_fmt", "yuv420p", str(path)],
        check=True,
    )
    return path


def test_check_passes_the_same_video_and_fails_a_broken_one(tmp_path, capsys):
    preview = _clip(tmp_path / "preview.mp4", "testsrc2", "540x960")
    good = _clip(tmp_path / "good.mp4", "testsrc2", "1080x1920")
    black = _clip(tmp_path / "black.mp4", "color=c=black", "1080x1920")
    pairs = blender_render.compare(good, preview)
    assert [t for t, _ in pairs] == [0.0, 2.0, 4.0] and min(s for _, s in pairs) > 0.9
    assert blender_render.check(good, preview)
    out = capsys.readouterr().out
    assert "BLENDER CHECK JPEG BASE64 BEGIN" in out and (tmp_path / "blender_check.jpg").stat().st_size > 1000
    assert not blender_render.check(black, preview)
    assert not list(tmp_path.glob("*_ssim.txt")) and not list(tmp_path.glob("*.png"))
    junk = tmp_path / "junk.mp4"
    junk.write_bytes(b"not a video")
    assert not blender_render.check(good, junk) and not blender_render.check(junk, preview)  # never raises: Remotion renders


def test_a_black_first_picture_of_the_preview_costs_no_good_final(tmp_path):
    """26 and 28 Dec 2026: the preview's first frame was black, the Blender final was right and was thrown away"""

    def first_black(path):
        out = path.with_name(path.stem + "_dark.mp4")
        flt = "drawbox=color=black:t=fill:enable='eq(n,0)'"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-vf", flt, "-pix_fmt", "yuv420p", str(out)], check=True)
        return out

    preview = _clip(tmp_path / "preview.mp4", "testsrc2", "540x960")
    good = _clip(tmp_path / "good.mp4", "testsrc2", "1080x1920")
    other = _clip(tmp_path / "other.mp4", "smptebars", "1080x1920")
    dark = first_black(preview)
    assert blender_render.compare(good, dark)[0][1] < blender_render.GUARD_SSIM and blender_render.check(good, dark)
    assert not blender_render.check(other, dark)  # another picture a tenth of a second later: no excuse
    assert not blender_render.check(first_black(good), preview)  # a black final still fails


def test_a_video_too_long_for_the_chunk_time_limit_goes_to_remotion(monkeypatch):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    calls = _calls(monkeypatch, 6, frames=71 * 30)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600)
    assert [c[3] for c in calls] == ["remotion"]
    calls.clear()
    monkeypatch.setattr(farm, "total_frames", lambda vdir: 70 * 30)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600)
    assert [c[3] for c in calls] == ["blender"]


def test_blender_never_runs_outside_the_farm(monkeypatch):
    monkeypatch.delenv("STUDIO_RENDERER", raising=False)
    calls = _calls(monkeypatch, 1)
    studio.render_any(CFG, "v", "d", "Video", "o.mp4", 3600)
    assert calls == [("local", "Video")]


def test_range_runs_dump_then_blender_then_final_pass(monkeypatch, tmp_path):
    seen = []

    def fake_render(vid, comp, out, timeout, frames=None, env=None, concurrency="100%"):
        work = tmp_path / "blender_chunk_0"
        if "REMOTION_SCENE_DUMP" in env:
            seen.append(("dump", concurrency, frames))
            for f in (4, 5):
                (work / f"f{f}.json").write_text("{}")
                (work / f"f{f}.glb").write_bytes(b"x")
        else:
            seen.append(("final", concurrency, frames, env["REMOTION_BLENDER_URL"].startswith("http://127.0.0.1:")))
            out.write_bytes(b"mp4")
        return out

    def fake_blender(folder, samples, timeout):
        seen.append(("blender", samples))
        for f in (4, 5):
            (folder / f"f{f}.exr").write_bytes(b"exr")
        return {"mean_s": 1.0}

    monkeypatch.setattr(studio, "render", fake_render)
    monkeypatch.setattr(blender_render, "blender", fake_blender)
    out = blender_render.render_range("v", "Video", (4, 5), tmp_path / "chunk_0.mp4", 600, 4)
    assert out.read_bytes() == b"mp4"
    assert seen == [("dump", 1, (4, 5)), ("blender", 4), ("final", "100%", (4, 5), True)]
    assert not (tmp_path / "blender_chunk_0").exists()  # dumps + EXRs are cleaned up


def test_a_black_first_frame_gets_one_more_final_pass(monkeypatch, tmp_path):
    """frame 0 came out black in 5 of 17 finals (13-15 Dec 2026) and each time the whole Blender render was thrown away"""
    lead = "color=c=black:s=108x192:r=30:d=0.034[b];testsrc2=s=108x192:r=30:d=1[t];[b][t]concat=n=2"

    def clip(path, graph):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", graph, "-pix_fmt", "yuv420p", str(path)], check=True)

    clip(tmp_path / "x.mp4", lead)
    assert blender_render.black_frames(tmp_path / "x.mp4")[0] == 0 and len(blender_render.black_frames(tmp_path / "x.mp4")) <= 2
    for graphs, passes in (([lead, "testsrc2=s=108x192:r=30:d=1"], 2), (["testsrc2=s=108x192:r=30:d=1"], 1), ([lead, lead], 2)):
        todo, n = list(graphs), []

        def fake_render(vid, comp, out, timeout, frames=None, env=None, concurrency="100%", todo=todo, n=n):
            if "REMOTION_SCENE_DUMP" in env:
                (out.parent / "f0.json").write_text("{}")
                (out.parent / "f0.glb").write_bytes(b"x")
            else:
                n.append(1)
                clip(out, todo.pop(0))
            return out

        monkeypatch.setattr(studio, "render", fake_render)
        monkeypatch.setattr(blender_render, "blender", lambda folder, s, t: (folder / "f0.exr").write_bytes(b"e") and {})
        blender_render.render_range("v", "Video", (0, 0), tmp_path / "chunk_0.mp4", 600, 4)
        assert len(n) == passes  # never more than one extra pass


def test_a_missing_blender_frame_fails_the_chunk(monkeypatch, tmp_path):
    def fake_render(vid, comp, out, timeout, frames=None, env=None, concurrency="100%"):
        work = tmp_path / "blender_chunk_0"
        for f in (4, 5):
            (work / f"f{f}.json").write_text("{}")
            (work / f"f{f}.glb").write_bytes(b"x")
        return out

    monkeypatch.setattr(studio, "render", fake_render)
    monkeypatch.setattr(blender_render, "blender", lambda folder, s, t: (folder / "f4.exr").write_bytes(b"e") and {})
    with pytest.raises(RuntimeError, match="not rendered"):
        blender_render.render_range("v", "Video", (4, 5), tmp_path / "chunk_0.mp4", 600, 4)


def test_receiver_round_trip(tmp_path):
    srv = scene_dump_receiver.serve(tmp_path, 0)
    url = f"http://127.0.0.1:{srv.server_address[1]}"
    try:
        req = urllib.request.Request(url + "/f12.exr", data=b"pixels", method="POST")
        assert urllib.request.urlopen(req).status == 204
        r = urllib.request.urlopen(url + "/f12.exr")
        assert r.read() == b"pixels" and r.headers["Access-Control-Allow-Origin"] == "*"
        for bad in ("/f12.part.exr", "/../x.exr", "/notes.txt", "/f13.exr"):
            with pytest.raises(urllib.error.HTTPError) as e:
                urllib.request.urlopen(url + bad)
            assert e.value.code == 404
    finally:
        srv.shutdown()
        srv.server_close()


def test_blender_settings_and_timeouts_fit(cfg):
    st = cfg["studio"]
    assert st["renderer"] in ("remotion", "blender") and st["blender_samples"] >= 4 and st["blender_chunks"] >= 10
    assert 0.6 <= st["blender_guard_ssim"] <= 0.85
    # the longest video Blender takes: its chunk at the slowest runner speed seen (0.70 min/frame all-in, 12-04 test
    # Makes) still ends well inside the chunk job's 150 min render limit
    assert st["blender_max_seconds"] * 30 / st["blender_chunks"] * 0.70 <= 130
    wf = ROOT / ".github" / "workflows"
    chunks = yaml.safe_load((wf / "render-chunks.yml").read_text())
    assert chunks[True]["workflow_dispatch"]["inputs"]["renderer"]["default"] == "remotion"
    make = yaml.safe_load((wf / "make-video.yml").read_text())
    assert make[True]["workflow_dispatch"]["inputs"]["renderer"]["options"] == ["config", "remotion", "blender"]
    # the Blender wait + a whole-video Remotion re-render still end before the Make job's own limit (GitHub's cap: 360)
    limit = make["jobs"]["make"]["timeout-minutes"]
    assert st["blender_timeout_minutes"] + st["render_timeout_minutes"] + 60 <= limit <= 360


def test_a_failed_farm_cancels_its_chunk_jobs(monkeypatch):
    sent = []

    class R:
        stdout = "11 12\n"

    monkeypatch.setenv("GITHUB_REPOSITORY", "o/r")
    monkeypatch.setattr(farm, "run", lambda cmd, **kw: sent.append(cmd) or R())
    farm._cancel("render-v-video-blender")
    assert 'endswith("render-v-video-blender")' in sent[0][-1]
    assert [c[-1] for c in sent[1:]] == ["repos/o/r/actions/runs/11/cancel", "repos/o/r/actions/runs/12/cancel"]


def test_old_farm_code_never_gets_the_blender_flags():
    # Make dispatches main's render-chunks.yml but checks out its own commit: a Remotion chunk must run on an older farm.py
    txt = (ROOT / ".github" / "workflows" / "render-chunks.yml").read_text()
    assert 'if [ "$RENDERER" = "blender" ]; then extra="--renderer blender' in txt and '--renderer "$RENDERER"' not in txt
    assert "run-name: Render chunks ${{ inputs.tag }}" in txt


def _blender_look(monkeypatch):
    """tools/blender_look.py without Blender: bpy / mathutils stubbed (only module-level names are touched on import)"""
    import importlib
    import types

    mu = types.ModuleType("mathutils")
    mu.Matrix = mu.Quaternion = mu.Vector = lambda *a, **k: None
    monkeypatch.setitem(sys.modules, "bpy", types.ModuleType("bpy"))
    monkeypatch.setitem(sys.modules, "mathutils", mu)
    monkeypatch.delitem(sys.modules, "blender_look", raising=False)
    return importlib.import_module("blender_look")


def test_reel_dumps_render_pbr_with_their_hdri_and_kit_dumps_toon(monkeypatch):
    bl = _blender_look(monkeypatch)
    monkeypatch.setattr(sys, "argv", ["blender_look.py", "--", "--seq", "x", "--exr-dir", "x"])
    assert bl.args().shade == "auto"  # the farm passes no --shade: the dump decides
    assert bl.shade_for("auto", {"style": "reel"}) == "pbr"
    assert bl.shade_for("auto", {"style": "kit"}) == bl.shade_for("auto", {}) == "toon"  # older dumps: toon as before
    assert bl.shade_for("toon", {"style": "reel"}) == "toon"
    hdri = {p.stem for p in bl.KIT_HDRI.glob("*.hdr")}
    reel_env = (ROOT / ".claude/skills/animated-shorts-kit/code/src/engine/look/reelEnv.tsx").read_text(encoding="utf-8")
    assert hdri and all(f"'{h}'" in reel_env for h in hdri)  # Blender loads the very files the kit lights reels with
    dump = (ROOT / ".claude/skills/animated-shorts-kit/code/src/engine/render/sceneDump.tsx").read_text(encoding="utf-8")
    assert "style: STYLE" in dump and "hdriOf(" in dump  # the sidecar says which plan style and HDRI it came from


def test_the_check_compares_by_frame_number_not_by_timestamp(tmp_path):
    """16 Dec 2026: parts whose length is no whole number of microseconds (76 frames) join to timestamps one tick early. The ssim filter
    pairs by time, so it compared with the sample 2 s before and two good 24-part finals were thrown away"""
    enc = ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000"]
    ff = ["ffmpeg", "-v", "error", "-y"]
    n, k = 1809, 76
    src = ["-f", "lavfi", "-i", "testsrc2=s=90x160:r=30"]
    subprocess.run([*ff, *src, "-frames:v", str(n), *enc, tmp_path / "preview.mp4"], check=True)
    rows = []
    for a in range(0, n, k):
        subprocess.run([*ff, *src, "-vf", f"trim=start_frame={a}:end_frame={min(a + k, n)},setpts=PTS-STARTPTS", "-frames:v", str(min(k, n - a)), *enc, tmp_path / f"c_{a}.mp4"], check=True)
        rows.append(f"file 'c_{a}.mp4'\n")
    (tmp_path / "list.txt").write_text("".join(rows))
    subprocess.run([*ff, "-f", "concat", "-safe", "0", "-i", tmp_path / "list.txt", "-c", "copy", tmp_path / "picture.mp4"], check=True)
    pairs = blender_render.compare(tmp_path / "picture.mp4", tmp_path / "preview.mp4")
    assert len(pairs) == 31 and min(s for _, s in pairs) > 0.95, pairs
