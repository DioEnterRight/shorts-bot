"""Gemini's quota ends in the middle of a Hindi script (HTTP 429): the real speak_gemini / gemini_take / speak_edge / speak / make run, only the network is fake.
Offline, no model, a few seconds."""

import base64
import io
import json
import urllib.error

import numpy as np
import pytest
import soundfile as sf

from pipeline import gemini_tts, sz_voice

SR = sz_voice.SR
LINES = ["एक दुकानदार ने सुई का एक डिब्बा मँगवाया।", "फैक्ट्री ने हज़ार डिब्बे भेज दिए।", "दोपहर तक पूरी दुकान सुइयों से भर गई।", "खड़े होने की जगह नहीं बची, पर उसके पास एक लंबी दीवार थी।",
         "उसने दीवार पर एक बोर्ड टाँग दिया।", "एक सुई खरीदो, और साथ में एक कहानी मुफ्त ले जाओ।", "शाम तक बात पूरे बाज़ार में फैल गई।", "और रविवार को दुकान में सिर्फ कहानियाँ बची थीं।"]
WORDS = [w for t in LINES for w in t.split()]
GAP = .42
BAND, QUICK = 21.8, 17.0                                       # seconds of speech: 172 wpm (inside the Hindi band), and too quick, so ffmpeg slows the whole film
GEMINI_HZ, EDGE_HZ = 200, 1000                                  # every line has its own pitch: line i = base + 40 i
ST = {"order": ["gemini", "edge", "kokoro"], "gap": GAP, "gemini": {"model": "m", "voice": "Achird", "style": "warm", "requests": 2, "inner_pause": .3},
      "edge": {"voice": "hi-IN-MadhurNeural", "rate": "+8%"}, "kokoro": {"voice": "hm_omega"}}


SLOWED = {}


def seconds(talk):
    return [s * talk for s in gemini_tts.shares(LINES)]


def tone(f, s, sr, a):
    return (a * np.sin(2 * np.pi * f * np.arange(int(s * sr)) / sr)).astype(np.float32)


class Net:
    """Google and Microsoft: which lines each was asked for, and a sound whose pitch says which line and which engine it is."""

    def __init__(self, ok, talk=BAND, code=429, loud=.3, edge_loud=.3):
        self.ok, self.secs, self.code, self.loud, self.edge_loud = ok, seconds(talk), code, loud, edge_loud
        self.google, self.edge = [], []

    def urlopen(self, req, timeout=None):
        text = json.loads(req.data)["input"][0]["content"][0]["text"]
        lines = [x.strip() for x in text.split("<long pause>")]
        self.google.append(lines)
        if len(self.google) > self.ok:
            raise urllib.error.HTTPError(req.full_url, self.code, "quota", {}, io.BytesIO(b'{"error": {"status": "RESOURCE_EXHAUSTED"}}'))
        quiet = np.zeros(int(.8 * gemini_tts.SR), np.float32)
        x = np.concatenate([p for t in lines for p in (quiet, tone(GEMINI_HZ + 40 * LINES.index(t), self.secs[LINES.index(t)], gemini_tts.SR, self.loud))] + [quiet])
        reply = {"outputs": [{"content": [{"type": "audio", "data": base64.b64encode((x * 32767).astype("<i2").tobytes()).decode()}]}]}
        return io.BytesIO(json.dumps(reply).encode())

    def edge_line(self, text, voice, rate, tries):
        self.edge.append(text)
        i, sr, lead = LINES.index(text), sz_voice.kit.SR, .2     # edge-tts starts with a silence and its word marks count from there
        x = np.concatenate([np.zeros(int(lead * sr), np.float32), tone(EDGE_HZ + 40 * i, self.secs[i], sr, self.edge_loud), np.zeros(int(.7 * sr), np.float32)])
        ws = text.split()
        e = np.linspace(lead, lead + self.secs[i], len(ws) + 1)
        return x, [(e[j], e[j + 1], w) for j, w in enumerate(ws)]


@pytest.fixture
def world(monkeypatch, tmp_path):
    """The whole voice step on the script. The slowed film is made once: eight ffmpeg calls take most of this file's time."""
    def go(ok=1, st=None, **kw):
        if kw == {"talk": QUICK} and "film" in SLOWED:
            return SLOWED["film"]
        net = Net(ok, **kw)
        monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
        monkeypatch.setattr("urllib.request.urlopen", net.urlopen)
        monkeypatch.setattr(sz_voice.kit, "edge_line", net.edge_line)
        monkeypatch.setattr(sz_voice.time, "sleep", lambda s: None)
        ep = tmp_path / "ep"
        ep.mkdir()
        (ep / "lines.json").write_text(json.dumps({"lang": "hi", "lines": [{"id": f"l{i}", "text": t} for i, t in enumerate(LINES, 1)]}, ensure_ascii=False), encoding="utf-8")
        rep = sz_voice.make(ep, st=st or ST, ear=ear)
        read = lambda f: json.loads((ep / f).read_text(encoding="utf-8"))
        x, sr = sf.read(str(ep / "audio" / "vo.wav"), dtype="float32")
        assert sr == SR
        film = net, rep, read("timeline.json"), read("kit_timeline.json"), x, read("audio/voice.json")
        if kw == {"talk": QUICK}:
            SLOWED["film"] = film
        return film
    return go


def ear(x, lang):
    """Whisper on a Gemini line: it knows the line by its pitch and hears every word."""
    ws = LINES[round((pitch(x) - GEMINI_HZ) / 40)].split()
    e = np.linspace(.03, len(x) / SR - .03, len(ws) + 1)
    return [(e[j], e[j + 1], w) for j, w in enumerate(ws)]


def pitch(x):
    return float(np.argmax(np.abs(np.fft.rfft(x))) * SR / len(x))


def quiet_runs(x, least=.1):
    """Silences inside the film's voice: [(start, end)] in seconds."""
    on = np.flatnonzero(np.abs(x) > 1e-3)
    k = np.flatnonzero(np.diff(on) > least * SR)
    return [(on[i] / SR, on[i + 1] / SR) for i in k]


def test_a_429_is_asked_once_and_names_the_first_unspoken_line(monkeypatch):
    net = Net(1)
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
    monkeypatch.setattr("urllib.request.urlopen", net.urlopen)
    monkeypatch.setattr(sz_voice.time, "sleep", lambda s: pytest.fail("a 429 must not be waited for"))
    with pytest.raises(sz_voice.Quota, match="stopped at line 5: HTTP 429") as e:
        sz_voice.speak_gemini(LINES, ST["gemini"], "hi")
    assert e.value.at == len(e.value.got) == 4
    assert net.google == [LINES[:4], LINES[4:]]                   # one good request, one refused request, no third


def test_edge_goes_on_from_exactly_that_line_and_nothing_is_said_twice(world):
    net, rep, tl, kitl, x, disk = world()
    assert net.google == [LINES[:4], LINES[4:]] and net.edge == LINES[4:]
    want = {f"l{i}": "gemini" if i <= 4 else "edge" for i in range(1, 9)}
    assert rep["engines"] == want and disk == rep                 # the report names the engine of every line
    assert list(rep["settings"]) == ["gemini", "edge"]
    heard = [pitch(x[int(k["start"] * SR): int(k["end"] * SR)]) for k in kitl]
    assert heard == pytest.approx([(GEMINI_HZ if i < 4 else EDGE_HZ) + 40 * i for i in range(8)], abs=2)      # line i is where the timeline says, in its own engine's sound


def test_the_kept_gemini_lines_are_the_ones_gemini_spoke(world, monkeypatch):
    whole = Net(9)
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
    monkeypatch.setattr("urllib.request.urlopen", whole.urlopen)
    before = sz_voice.speak_gemini(LINES, ST["gemini"], "hi")
    net = Net(1)
    monkeypatch.setattr("urllib.request.urlopen", net.urlopen)
    monkeypatch.setattr(sz_voice.kit, "edge_line", net.edge_line)
    monkeypatch.setattr(sz_voice.time, "sleep", lambda s: None)
    segs, by = sz_voice.speak(LINES, "hi", st=ST)
    assert by == ["gemini"] * 4 + ["edge"] * 4 and len(segs) == 8
    assert all(np.array_equal(a[0], b[0]) for a, b in zip(segs[:4], before[:4]))


@pytest.mark.parametrize("talk", [BAND, QUICK])
def test_the_switch_has_the_planned_pause_and_no_more(world, talk):
    _, rep, tl, kitl, x, _ = world(talk=talk)
    assert (rep["tempo"] == 1) == (talk == BAND)
    ends = [(round(b["start"] - a["end"], 3)) for a, b in zip(kitl, kitl[1:])]
    assert ends == pytest.approx([GAP] * 7, abs=.002)             # no overlap, no hole: at the switch (4th) as everywhere
    runs = quiet_runs(x)
    assert len(runs) == 7
    held = [b - a for a, b in runs]
    assert all(GAP - .005 <= h <= GAP + .1 for h in held), held   # each side keeps .03 s of the line's own quiet (+ one 10 ms frame), longer by the tempo
    assert abs(held[3] - np.median(held)) < .03, held
    a, b = runs[3]
    assert kitl[3]["end"] - .06 <= a <= kitl[3]["end"] + .01 and kitl[4]["start"] - .01 <= b <= kitl[4]["start"] + .06
    assert tl["dur"] == pytest.approx(len(x) / SR, abs=.001) and tl["dur"] == pytest.approx(kitl[-1]["end"] + .3, abs=.01)


@pytest.mark.parametrize("talk", [BAND, QUICK])
def test_word_times_of_both_engines_are_one_list(world, talk):
    _, _, tl, kitl, _, _ = world(talk=talk)
    ws = tl["words"]
    assert [w["w"] for w in ws] == WORDS and [w["i"] for w in ws] == list(range(len(WORDS)))      # every word, once, in order
    assert [w["line"] for w in ws] == [f"l{i}" for i, t in enumerate(LINES, 1) for _ in t.split()]
    assert all(b["t0"] > a["t0"] for a, b in zip(ws, ws[1:])) and all(w["t1"] > w["t0"] for w in ws)
    assert all(b["t0"] >= a["t1"] - .002 for a, b in zip(ws, ws[1:]))                             # no word starts before the last one ends
    span = {f"l{i}": k for i, k in enumerate(kitl, 1)}
    assert all(span[w["line"]]["start"] - .001 <= w["t0"] and w["t1"] <= span[w["line"]]["end"] + .001 for w in ws)
    first = [next(w for w in ws if w["line"] == f"l{i}") for i in range(1, 9)]
    assert all(0 <= w["t0"] - k["start"] <= .08 for w, k in zip(first, kitl))                     # edge's marks lost their .2 s lead: line 5 is not late
    last = [[w for w in ws if w["line"] == f"l{i}"][-1] for i in range(1, 9)]
    assert all(0 <= k["end"] - w["t1"] <= .08 for w, k in zip(last, kitl))                        # and they follow a tempo change to the end of the line
    assert [[(w["word"], w["start"], w["end"]) for w in k["words"]] for k in kitl] == [[(w["w"], w["t0"], w["t1"]) for w in ws if w["line"] == f"l{i}"] for i in range(1, 9)]


def test_a_quieter_second_voice_is_levelled_at_the_switch(world):
    _, _, _, kitl, x, _ = world(loud=.3, edge_loud=.17)
    db = [20 * np.log10(sz_voice.loud(x[int((k["start"] + .1) * SR): int((k["end"] - .1) * SR)])) for k in kitl]      # as loud for the ear
    assert max(db) - min(db) < 1, db


def test_no_quota_left_at_all(world):
    net, rep, tl, *_ = world(ok=0)
    assert net.google == [LINES[:4]] and net.edge == LINES and set(rep["engines"].values()) == {"edge"}
    assert [w["w"] for w in tl["words"]] == WORDS


def test_the_shipped_setting_asks_once_so_a_429_moves_the_whole_film(world):
    """voices.json sends the script in one request (the free quota is about 10 a day). There "from the line where it stopped" is line 1."""
    st = dict(ST, gemini=dict(ST["gemini"], requests=sz_voice.settings("hi")["gemini"]["requests"]))
    net, rep, *_ = world(ok=0, st=st)
    assert net.google == [LINES] and net.edge == LINES and set(rep["engines"].values()) == {"edge"}


def test_edge_failing_after_the_quota_keeps_geminis_lines(monkeypatch):
    net = Net(1)
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-key")
    monkeypatch.setattr("urllib.request.urlopen", net.urlopen)

    def broken(lines, s, lang, ear=None):
        raise RuntimeError("edge is down")

    got = []
    kokoro = lambda lines, s, lang, ear=None: got.append(lines) or [(tone(600, 1, SR, .3), None) for _ in lines]
    segs, by = sz_voice.speak(LINES, "hi", None, {"gemini": sz_voice.speak_gemini, "edge": broken, "kokoro": kokoro}, ST)
    assert by == ["gemini"] * 4 + ["kokoro"] * 4 and got == [LINES[4:]] and len(segs) == 8 and len(net.google) == 2


def test_a_word_whisper_misses_does_not_lie_on_the_next_one():
    ws = LINES[6].split()
    e = [.03 + .3 * i for i in range(len(ws) + 1)]
    marks = [(e[0], e[1], ws[0]), (e[1], e[2], ws[1]), (e[2], e[4], ws[3])] + [(e[i], e[i + 1], ws[i]) for i in range(4, len(ws))]      # ws[2] was not heard
    got = sz_voice.kit.align_words(ws, marks, 2.5)
    assert all(b[0] >= a[1] - .002 for a, b in zip(got, got[1:])), got


def test_a_first_word_whisper_misses_shares_the_next_ones_time():
    got = sz_voice.kit.align_words(["a", "b", "c"], [(0.0, .4, "b"), (.4, .8, "c")], 1.0)
    assert got[0][1] <= got[1][0] + .002 and got[1][1] <= got[2][0] + .002 and got[0][1] > got[0][0]
