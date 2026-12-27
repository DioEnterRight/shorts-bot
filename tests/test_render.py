"""QC and the full offline pipeline (sample script -> Kokoro -> sample shot plan -> kit gates -> preview -> render -> mix)."""

import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from pipeline import common, qc, studio

from .conftest import models_present

GRANDCHILD = "import pathlib, sys, time\np = pathlib.Path(sys.argv[1])\nwhile True:\n    p.write_text(repr(time.time()))\n    time.sleep(0.1)\n"


def test_a_render_limit_stops_the_whole_process_tree(tmp_path):
    """the render limit (studio.render -> common.run timeout) must stop everything the command started: a Remotion
    render is npx -> node -> Chrome, and killing only npx left Chrome rendering (and on Windows the output pipes open)"""
    beat = tmp_path / "beat.txt"
    child = f"import subprocess, sys, time\nsubprocess.Popen([sys.executable, '-c', {GRANDCHILD!r}, {str(beat)!r}])\ntime.sleep(120)\n"
    t0 = time.monotonic()
    with pytest.raises(subprocess.TimeoutExpired):
        common.run([sys.executable, "-c", child], capture=True, timeout=3)
    assert time.monotonic() - t0 < 45  # the limit fires: no wait for the orphan's pipes
    assert beat.exists()  # the grandchild really ran
    time.sleep(1.0)
    before = beat.read_text() if beat.exists() else ""
    time.sleep(1.5)
    assert (beat.read_text() if beat.exists() else "") == before, "the grandchild is still running after the limit"


def test_qc_rejects_wrong_format(tmp_path):
    bad = tmp_path / "bad.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=red:s=720x1280:r=25:d=12",
            "-f",
            "lavfi",
            "-i",
            "sine=f=440:d=12",
            "-shortest",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            str(bad),
        ],
        check=True,
    )
    with pytest.raises(RuntimeError) as e:
        qc.check(bad)
    assert "1080x1920" in str(e.value) and "frame rate" in str(e.value)


SAME = "fps=30,scale=1080:1920,setsar=1,format=yuv420p"


def filler(preview, a: int, b: int, out) -> None:
    """Frames a to b of the film from the small preview, which has fewer pictures a second: first the film's 30, then the cut."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(preview), "-vf", f"{SAME},trim=start_frame={a}:end_frame={b + 1},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=2,trim=end_frame={b + 1 - a}", "-c:v", "libx264",
                    "-crf", "16", "-an", str(out)], check=True)


def joined(files: list, out) -> None:
    """The parts behind each other by their pictures, whatever time base each file has."""
    cut = ";".join(f"[{i}:v]{SAME},setpts=PTS-STARTPTS[v{i}]" for i in range(len(files))) + ";" + "".join(f"[v{i}]" for i in range(len(files))) + f"concat=n={len(files)}:v=1:a=0[v]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *[x for f in files for x in ("-i", str(f))], "-filter_complex", cut, "-map", "[v]", "-c:v", "libx264", "-crf", "16", "-r", "30", str(out)], check=True)


def test_the_parts_of_the_slow_test_make_a_film_of_the_right_length(tmp_path):
    """The first try on GitHub gave 10 and 105 seconds for a film of 60: the preview has another picture rate than the film."""
    src = lambda rate, sec, name, size: subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"testsrc=r={rate}:d={sec}:s={size}", "-pix_fmt", "yuv420p", str(tmp_path / name)], check=True) and tmp_path / name
    preview, real = src(10, 6, "preview.mp4", "108x192"), src(30, 2, "real.mp4", "1080x1920")
    filler(preview, 0, 59, tmp_path / "a.mp4")
    filler(preview, 120, 179, tmp_path / "c.mp4")
    joined([tmp_path / "a.mp4", real, tmp_path / "c.mp4"], tmp_path / "out.mp4")
    got = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", str(tmp_path / "out.mp4")], capture_output=True, text=True, check=True)
    assert int(got.stdout.strip().strip(",")) == 180



def in_parts(monkeypatch, tmp_path, parts: int = 6):
    """The final picture in parts, each inside the film's own drawing limit (one machine without a card needs longer than an hour for the whole; the daily films use the render farm).
    SLOW_PART=2/6 in the environment: this machine draws only part 2 in full quality and fills the rest from the small preview, so six machines prove the whole film side by side."""
    import os

    from pipeline import farm

    mine = int(os.environ["SLOW_PART"].split("/")[0]) if os.environ.get("SLOW_PART") else None
    whole = studio.render_any

    def draw(cfg, vid, vdir, comp, out, timeout, preview=None):
        if comp != "Video":
            return whole(cfg, vid, vdir, comp, out, timeout, preview=preview)
        files = []
        for k, (a, b) in enumerate(farm.split(farm.total_frames(vdir), parts), 1):
            f = tmp_path / f"part{k}.mp4"
            if mine in (None, k):
                studio.render(vid, comp, f, timeout, frames=(a, b))
            else:
                filler(preview, a, b, f)
            files.append(f)
        joined(files, out)
        return Path(out)
    monkeypatch.setattr(studio, "render_any", draw)


@pytest.mark.slow
@pytest.mark.skipif(not models_present(), reason="Kokoro model not downloaded (python -m pipeline.fetch_models)")
@pytest.mark.skipif(not (studio.CODE / "node_modules" / "remotion").exists(), reason="run npm ci in the kit's code/ first")
def test_offline_end_to_end(tmp_state, monkeypatch, tmp_path):
    from pipeline import produce

    monkeypatch.setattr(produce, "OUT", tmp_path / "out")
    in_parts(monkeypatch, tmp_path)
    cfg = produce.load_config()
    work, meta, _script, _ = produce.produce_one(cfg, {"videos": []}, {"allocation": {}}, test=True, language="en", theme="story")
    final = work / "final.mp4"
    info = json.loads(
        subprocess.run(
            ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(final)], capture_output=True, text=True, check=False
        ).stdout
    )
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert (v["width"], v["height"], v["avg_frame_rate"]) == (1080, 1920, "30/1")
    assert abs(float(v["duration"]) - float(a["duration"])) < 0.15
    assert meta["storyboard"] == "kit" and meta["voice_engine"] == "kokoro"
    assert (work / "versions" / "v1" / "plan.json").exists() and list((work / "versions" / "v1").glob("sheet_*.jpg"))
    tl = json.loads((work / "timeline.json").read_text())
    frames = []  # beats really differ from each other
    for line in tl[:4]:
        out = tmp_path / f"f{len(frames)}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{line['start'] + 0.6:.2f}", "-i", str(final), "-frames:v", "1", str(out)], check=True)
        frames.append(np.asarray(Image.open(out).convert("L").resize((54, 96)), np.float32))
    assert min(np.abs(frames[i] - frames[i + 1]).mean() for i in range(3)) > 5
