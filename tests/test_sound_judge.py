"""Offline sound checks on known waveforms, independent of a model or external recordings."""
import json
import shutil
import subprocess

import numpy as np
import pytest
import soundfile as sf
from PIL import Image

from pipeline import sound_judge as sj, sz_loud


REVIEW = dict(listened=True, spectrogram=True, fit=True, clear=True, repetition_ok=True,
              notes="The bell sounds close and metallic. It leaves the narrator clear.")


def tone(rate=48000, seconds=1):
    t = np.arange(round(rate * seconds)) / rate
    return .3 * np.sin(2 * np.pi * 1000 * t) * np.minimum(1, np.hanning(len(t)) * 1000)


def write(folder, x, rate=48000, subtype="PCM_16"):
    path = folder / "cue.wav"
    sf.write(path, x, rate, subtype=subtype)
    return path


def test_native_mono_meter_and_review_states(tmp_path):
    path = write(tmp_path, tone(44100), 44100)
    metrics = sj.measure(path)
    assert (metrics["channels"], metrics["sample_rate"], metrics["duration"]) == (1, 44100, 1)
    assert metrics["peak_db"] == pytest.approx(-10.46, abs=.1)
    assert metrics["lufs"] == pytest.approx(-13.46, abs=.15)
    assert metrics["quality"] > .9 and not metrics["noisy"]
    unchecked = sj.judge(metrics)
    assert unchecked["machine_ok"] and not unchecked["preview_ok"]
    preview = sj.judge(metrics, review=REVIEW)
    assert preview["preview_ok"] and not preview["ok"]
    assert not sj.judge(metrics, clap=.8, threshold=.6)["ok"]
    result = sj.judge(path, clap=.8, threshold=.6, review=REVIEW)
    assert result["ok"] and result["status"] == "pass"
    json.dumps(result, allow_nan=False)
    for key in REVIEW:
        assert not sj.judge(metrics, review={**REVIEW, key: False}, clap=.8, threshold=.6)["ok"]


def test_meter_checks_both_channels_across_chunk_boundary(tmp_path):
    x = tone(seconds=10.6)
    x = np.stack((x, -x), axis=1)
    x[round(9.78 * 48000):round(10.26 * 48000)] = 0
    x[480001, 1] = -.94
    m = sj.measure(write(tmp_path, x, subtype="FLOAT"))
    assert m["channels"] == 2
    assert m["lufs"] == pytest.approx(sz_loud.lufs(x), abs=.02)
    assert m["peak_db"] == pytest.approx(sz_loud.true_peak(x), abs=.02)
    assert m["clipped"] == 0
    assert "true peak above -1 dBTP" in sj.judge(m)["reasons"]
    x[480001, 1] = 0
    x[0, 0], x[-1, 1] = 1., -1.
    m = sj.measure(write(tmp_path, x))
    assert m["clipped"] == 2
    assert m["internal_silence"] == pytest.approx(.48)
    checks = sj.judge(m, loop=True)
    assert {"clipped samples", "internal silence of 400 ms or more",
            "abrupt trim edge", "loop discontinuity"} <= set(checks["reasons"])


def test_silence_not_confused_with_head_tail_or_background_noise(tmp_path):
    m = sj.measure(write(tmp_path, np.pad(tone(), 24000)))
    assert m["silence_ratio"] == pytest.approx(.5)
    assert m["internal_silence"] == 0.
    silent = sj.judge(write(tmp_path, np.zeros(48000)))
    assert not silent["machine_ok"] and silent["metrics"]["quality"] == 0
    json.dumps(silent, allow_nan=False)
    noise = np.random.default_rng(44).normal(0, .07, 48000)
    noise[0] = noise[-1] = 0
    m = sj.measure(write(tmp_path, noise))
    assert m["noisy"] and not sj.judge(m)["machine_ok"]
    assert sj.judge(m, kind="ambience", quiet_background=True)["machine_ok"]


def test_short_cue_and_low_rate_exceptions(tmp_path):
    m = sj.measure(write(tmp_path, tone(22050), 22050))
    assert not sj.judge(m, quiet_background=True)["machine_ok"]
    assert not sj.judge(m, kind="ambience")["machine_ok"]
    assert sj.judge(m, kind="ambience", quiet_background=True)["machine_ok"]
    m = sj.measure(write(tmp_path, tone()))
    assert not sj.judge(m, duration=1.1)["machine_ok"]
    assert not sj.judge(m, duration=1.1, loop=True, review=REVIEW)["preview_ok"]
    assert sj.judge(m, duration=1.1, loop=True, review={**REVIEW, "loop_ok": True})["preview_ok"]
    with pytest.raises(ValueError):
        sj.judge(m, duration=float("nan"))


def test_music_needs_evidence_and_five_tries_at_most(tmp_path):
    m = sj.measure(write(tmp_path, tone()))
    args = dict(kind="music", review=REVIEW, clap=.4, threshold=.3,
                vocals=False, tempo_ok=True, mood_ok=True, indian_required=True, indian_ok=True)
    assert sj.judge(m, **args)["ok"]
    for key in ("vocals", "tempo_ok", "mood_ok", "indian_ok"):
        assert not sj.judge(m, **{**args, key: not args[key]})["preview_ok"]
    for score in (.1, float("nan"), float("inf"), True):
        result = sj.judge(m, attempt=5, **{**args, "clap": score})
        assert result["status"] == "not saved"
        json.dumps(result, allow_nan=False)
    with pytest.raises(ValueError):
        sj.judge(m, attempt=6)


def test_threshold_cannot_be_calibrated_from_unreviewed_or_uninformative_pairs():
    pairs = [(i / 100, i >= 30) for i in range(50)]
    assert sj.calibrate(pairs) == .3
    for sample in (pairs[:49], [(.2, True)] * 50, [(.1, i % 2 == 0) for i in range(50)],
                   pairs + [(2., True)], pairs + [(.5, None)]):
        with pytest.raises(ValueError):
            sj.calibrate(sample)


def test_spectrogram_does_not_cancel_opposite_channels(tmp_path):
    x = tone(seconds=.2)
    path = write(tmp_path, np.stack((x, -x), axis=1))
    dest = sj.spectrogram(path, tmp_path / "proof" / "cue.png")
    with Image.open(dest) as img:
        assert img.format == "PNG"
        assert np.ptp(np.asarray(img)[30:345, 100:900, 0]) > 100


def test_empty_and_invalid_audio_are_rejected(tmp_path):
    with pytest.raises(ValueError, match="Empty"):
        sj.measure(write(tmp_path, np.zeros(0)))
    with pytest.raises(ValueError, match="Nonfinite"):
        sj.measure(write(tmp_path, np.array([.1, np.nan]), subtype="FLOAT"))
    with pytest.raises(ValueError, match="cue measurements"):
        sj.judge({**sj.measure(write(tmp_path, tone())), "peak_db": float("nan")})


@pytest.mark.parametrize("index", [1, -2])
def test_click_just_inside_a_zero_crossing(tmp_path, index):
    x = tone()
    x[index] = .6
    assert "abrupt trim edge" in sj.judge(write(tmp_path, x))["reasons"]


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg unavailable")
def test_fallback_keeps_native_rate_and_channels(tmp_path):
    path = write(tmp_path, tone(32000), 32000)
    out = tmp_path / "audio.m4a"
    subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-c:a", "aac", str(out)], check=True)
    m = sj.measure(out)
    assert (m["sample_rate"], m["channels"]) == (32000, 1)
    assert m["duration"] == pytest.approx(1., abs=.05)
