import json

import numpy as np
import pytest

from pipeline import gemini_tts, voice

SR = gemini_tts.SR


def _tone(sec):
    t = np.arange(int(sec * SR)) / SR
    return (0.3 * np.sin(2 * np.pi * 220 * t)).astype(np.float32)


def _gap(sec):
    return np.zeros(int(sec * SR), dtype=np.float32)


def test_split_lines_cuts_at_the_longest_pauses():
    # 3 lines with 0.9 s pauses, plus a short 0.2 s breath inside line 2 that must NOT become a cut
    audio = np.concatenate([_gap(0.3), _tone(1.5), _gap(0.9), _tone(0.8), _gap(0.2), _tone(0.7), _gap(0.9), _tone(1.2), _gap(0.4)])
    spans = gemini_tts.split_lines(audio, 3)
    lens = [(b - a) / SR for a, b in spans]
    assert len(spans) == 3 and abs(lens[0] - 1.5) < 0.05 and abs(lens[1] - 1.7) < 0.06 and abs(lens[2] - 1.2) < 0.05


def test_split_lines_refuses_when_pauses_are_missing():
    with pytest.raises(gemini_tts.GeminiError):
        gemini_tts.split_lines(np.concatenate([_tone(2.0), _gap(0.5), _tone(2.0)]), 4)


def test_key_comes_from_freellmapi_keys(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setenv("FREELLMAPI_KEYS", json.dumps([{"platform": "groq", "key": "g"}, {"platform": "Google", "key": "AIza-x"}]))
    assert gemini_tts.api_key() == "AIza-x"
    monkeypatch.setenv("FREELLMAPI_KEYS", json.dumps([{"platform": "groq", "key": "g"}]))
    assert gemini_tts.api_key() is None


def test_gemini_failure_makes_the_whole_video_with_edge(monkeypatch, tmp_path):
    cfg = {"voice": {"engine": "gemini", "gap_seconds": 0.2, "gemini": {"voice": "Puck"}}}
    script = {"scenes": [{"line": "one two"}]}
    lp = {"code": "en", "edge_voice": "en-US-AndrewNeural"}
    monkeypatch.setattr(voice, "_synthesize_gemini", lambda *a: (_ for _ in ()).throw(gemini_tts.GeminiError("HTTP 429")))
    monkeypatch.setattr(voice, "_synthesize_edge", lambda *a: ("v.wav", [], 1.0))
    assert voice.synthesize(cfg, script, lp, tmp_path)[3] == "edge"


def test_gemini_voice_builds_a_timeline_per_line(monkeypatch, tmp_path):
    cfg = {"voice": {"engine": "gemini", "gap_seconds": 0.2, "gemini": {"voice": "Puck", "model": "m"}}}
    script = {"scenes": [{"line": "first line here"}, {"line": "second one"}]}
    monkeypatch.setattr(gemini_tts, "api_key", lambda: "k")
    monkeypatch.setattr(gemini_tts, "speak_script", lambda lines, *a, **k: [_tone(1.2), _tone(0.8)])
    path, tl, secs, eng = voice.synthesize(cfg, script, {"code": "en"}, tmp_path)
    assert eng == "gemini" and len(tl) == 2 and [len(x["words"]) for x in tl] == [3, 2]
    assert tl[1]["start"] > tl[0]["end"] and abs(tl[0]["words"][-1]["end"] - tl[0]["end"]) < 1e-6
