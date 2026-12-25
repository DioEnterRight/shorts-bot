"""Reviewed library effects in the Segment Zero mix."""
import numpy as np
import pytest
import soundfile as sf

from pipeline import sound_library as lib, sz_sound as sz


def test_original_path(monkeypatch, tmp_path):
    row = {"sha256": "original"}
    x = np.zeros((16, 2))
    monkeypatch.setattr(sz, "cue_sound", lambda e, s, b, v: (x, .5))
    clip, lead, digest = sz._mix_cue({"sfx": "bell"}, {"sfx": {"bell": row}}, tmp_path, -17.)
    assert clip is x and lead == .5 and digest == "original"


def test_no_fallback_after_rejection(tmp_path):
    event = dict(library_id="bad", sfx="bell", verdict={"ok": False})
    with pytest.raises(ValueError, match="not passed"):
        sz._mix_cue(event, {}, tmp_path, -17.)


def test_stereo_bed_preserves_cut(monkeypatch, tmp_path):
    x = np.ones((4800, 2)) * [.15, .3]
    monkeypatch.setattr(lib, "reviewed_audio", lambda e, sr: x)
    event = dict(library_id="station", kind="bed", db=-20, dur=.1, sample_sha256="abc")
    clip, lead, digest = sz._mix_cue(event, {}, tmp_path, -17.)
    assert lead == 0 and digest == "abc"
    np.testing.assert_allclose(clip / clip[0, 0], x / x[0, 0])
    with pytest.raises(ValueError, match="duration"):
        sz._mix_cue(dict(event, dur=1.), {}, tmp_path, -17.)


def test_mid_stage_uses_reviewed_peak_and_sample_hash(tmp_path, monkeypatch):
    audio = tmp_path / "audio"
    audio.mkdir()
    t = np.arange(2 * sz.SR) / sz.SR
    sf.write(audio / "vo.wav", .25 * np.sin(2 * np.pi * 300 * t), sz.SR)
    sz.dump(tmp_path / "timeline.json", {"words": [{"t0": .9}]})
    sz.dump(audio / "music_plan.json", {})
    x = np.zeros(4800, np.float32)
    x[720] = .5
    digest = lib.sha(x.tobytes())
    event = dict(i=0, dt=.1, kind="hit", sfx="old", event="tap", db=-10,
                 library_id="new", sample_sha256=digest)
    sz.dump(audio / "events.json", [event])
    monkeypatch.setattr(lib, "reviewed_audio", lambda e, sr: x)
    monkeypatch.setattr(sz, "script_of", lambda ep: {})
    monkeypatch.setattr(sz, "film_end", lambda tl: 2.)
    monkeypatch.setattr(sz, "report", lambda *args: {})
    report = sz.mix(tmp_path, "mid", idx={"sfx": {}})
    cue, = report["cues"]
    assert cue["sfx"] == "new" and cue["sha"] == digest
    assert cue["t"] == 1. and cue["off_ms"] == 0
    samples, sr = sf.read(audio / "stems/sfx.wav")
    assert np.argmax(abs(samples[:, 0])) == sr
    np.testing.assert_array_equal(samples[:, 0], samples[:, 1])
