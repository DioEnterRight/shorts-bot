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


def _breath(sec):
    rng = np.random.default_rng(1)
    return (0.03 * rng.standard_normal(int(sec * SR))).astype(np.float32)  # soft noise, rms 0.03


TORN = [
    "A torn hundred-dollar bill can be worth zero, or a hundred.",
    "Imagine you're Dana.",
    "At your kitchen table, your hundred-dollar bill rips, and you keep the bigger piece.",
]


def test_a_breath_in_the_line_end_pause_and_a_comma_pause_do_not_move_the_cuts():
    """12-04 torn cash: the 1.2 s pause after line 1 had a breath in it (two 0.5 s halves) while line 1 had a 0.55 s
    comma pause, so 'the longest pauses' cut inside line 1 and merged lines -> captions up to 7 s late"""
    share = gemini_tts.shares(TORN)
    secs = [share[0] * 12 * 1.1, share[1] * 12, share[2] * 12 * 0.9]
    line1 = np.concatenate([_tone(secs[0] * 0.6), _gap(0.55), _tone(secs[0] * 0.4)])
    audio = np.concatenate([_gap(0.2), line1, _gap(0.5), _breath(0.2), _gap(0.5), _tone(secs[1]), _gap(0.8), _tone(secs[2]), _gap(0.3)])
    spans = gemini_tts.split_lines(audio, 3, share)
    lens = [(b - a) / SR for a, b in spans]
    assert abs(lens[0] - (secs[0] + 0.55)) < 0.06 and abs(lens[1] - secs[1]) < 0.06 and abs(lens[2] - secs[2]) < 0.06
    assert len(gemini_tts.cut(audio, TORN)) == 3  # passes the per-line check too


def test_a_reply_whose_pauses_do_not_fit_the_lines_falls_back():
    """a merged line cannot be hidden by the per-word limit any more (1.2 s a word used to pass): raise -> edge-tts"""
    lines = ["One short line.", "This is a much longer second line with many words in it.", "And a third long line with many words as well."]
    audio = np.concatenate([_tone(1.0), _gap(0.9), _tone(5.4), _gap(0.25), _tone(0.5), _gap(0.2)])  # lines 2+3 merged
    with pytest.raises(gemini_tts.GeminiError, match="split failed"):
        gemini_tts.cut(audio, lines)


def test_a_soft_consonant_next_to_a_short_closure_stays_in_its_line():
    """only real pauses (>= PAUSE_SIDE) on both sides join around a breath: 'pause, soft s, 60 ms closure, word' is a
    line start, and cutting the s would clip the word"""
    soft_s = _breath(0.12)
    audio = np.concatenate([_tone(1.5), _gap(0.9), soft_s, _gap(0.06), _tone(1.4), _gap(0.3)])
    spans = gemini_tts.split_lines(audio, 2)
    assert abs((spans[1][1] - spans[1][0]) / SR - (0.12 + 0.06 + 1.4)) < 0.05  # the s is still in line 2


def test_one_line_is_the_whole_speech():
    audio = np.concatenate([_gap(0.2), _tone(1.0), _gap(0.4), _tone(1.0), _gap(0.2)])
    ((a, b),) = gemini_tts.split_lines(audio, 1)
    assert abs((b - a) / SR - 2.4) < 0.05 and len(gemini_tts.cut(audio, ["one two three four five"])) == 1


def test_hindi_shares_count_matras():
    lines = ["ये फ़ोन गैजेट नहीं, आपकी सोशल करेंसी का बैंक है।", "कल्पना कीजिए।"]
    share = gemini_tts.shares(lines)
    assert abs(sum(share) - 1) < 1e-9 and share[0] > 3 * share[1]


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
    _path, tl, _secs, eng = voice.synthesize(cfg, script, {"code": "en"}, tmp_path)
    assert eng == "gemini" and len(tl) == 2 and [len(x["words"]) for x in tl] == [3, 2]
    assert tl[1]["start"] > tl[0]["end"] and abs(tl[0]["words"][-1]["end"] - tl[0]["end"]) < 1e-6
