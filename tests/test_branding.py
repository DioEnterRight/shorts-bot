"""Branding: the end-card outro scene + empty outro beat, and the safe-zone tag / end card burned into the final video."""

import json
import subprocess

import numpy as np

from pipeline import branding, common, sound
from tests.conftest import ROOT


def _script(code="en"):
    return json.loads((ROOT / "prompts" / f"sample_script_{code}.json").read_text(encoding="utf-8"))


def test_outro_scene_and_beat(cfg):
    for code in ("en", "hi"):
        s = branding.add_outro(cfg, _script(code))
        assert s["scenes"][-1]["outro"] and branding.add_outro(cfg, s) == s  # idempotent
    hi = branding.add_outro(cfg, _script("hi"))
    assert hi["scenes"][-1]["line"] == _script("hi")["comment_hook_spoken"]  # the story's question, in the voice's writing
    plan = json.loads((ROOT / "prompts" / "sample_plan.json").read_text(encoding="utf-8"))
    s = branding.add_outro(cfg, _script("en"))
    p = branding.force_outro_beat(plan, s)
    last = p["beats"][-1]
    assert len(p["beats"]) == len(s["scenes"]) and last["people"] == [] and last["spot"] == plan["beats"][0]["spot"]
    assert last["camera"][0]["on"] == ["prop:brand"]  # no face under the end card


def test_comment_hook_is_the_storys_own():
    assert branding.comment_hook(_script("en")) == _script("en")["comment_hook"]
    s = _script("en")
    s.pop("comment_hook")
    assert s["title"].split("|")[0].strip().rstrip("?!.") in branding.comment_hook(s)  # never one stock line


def test_apply_burns_in_tag_and_end_card(cfg, tmp_path):
    src = tmp_path / "in.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=blue:s=1080x1920:r=30:d=2",
            "-f",
            "lavfi",
            "-i",
            "sine=f=440:d=2",
            "-shortest",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            str(src),
        ],
        check=True,
    )
    timeline = [{"words": [{"word": "x", "start": 0.2, "end": 0.5}]}, {"words": [{"word": "Would", "start": 1.0, "end": 1.4}]}]
    out = branding.apply(cfg, src, timeline, tmp_path / "out.mp4", _script("en"))
    dur = float(common.ffprobe(out)["format"]["duration"])
    assert dur >= 1.0 + cfg["brand"]["outro_seconds"] - 0.1
    from PIL import Image

    def frame(t):
        f = tmp_path / f"f{t}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(out), "-frames:v", "1", str(f)], check=True)
        return Image.open(f).convert("RGB")

    before = frame(0.5)
    tag = np.asarray(before.crop((700, 288, 972, 360)))  # the tag sits inside the safe zone (y >= 15 %, x <= 90 %)
    assert tag[..., 0].max() > 200
    assert np.asarray(before.crop((0, 0, 1080, 280)))[..., 2].min() > 200  # nothing in the top 15 %
    end = frame(4.6)  # the outrichguy.com card is up
    card = np.asarray(end.crop((140, 1100, 940, 1600)))
    assert (card[..., 2] > 40).mean() > 0.3 and (card.sum(-1) < 200).mean() > 0.2


def test_music_is_ducked_under_the_voice(tmp_path):
    import soundfile as sf

    sr = sound.A.SR
    t = np.arange(int(6 * sr)) / sr
    voice = 0.25 * np.sin(2 * np.pi * 180 * t) * ((t > 0.5) & (t < 4.5))
    sf.write(tmp_path / "v.wav", voice, sr)
    mix = sound.mix(tmp_path / "v.wav", [], "mystery")
    music = mix[:, 0] - voice
    on = (t > 1) & (t < 4)
    under = 10 * np.log10(np.mean(voice[on] ** 2) / np.mean(music[on] ** 2))
    gap = 10 * np.log10(np.mean(voice[on] ** 2) / np.mean(music[(t > 5.3) & (t < 5.4)] ** 2))
    assert 20 <= under <= 25.5, under
    assert gap < under - 5, gap  # recovers in the pause
