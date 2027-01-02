"""One good voice becomes many persons (pipeline/persons.py): one setting each, word times still fit, every line equally loud."""
import json

import numpy as np
import pytest

from pipeline import persons, sz_voice

SR = sz_voice.SR


def voice(hz=120., secs=1.5, amp=.2, lead=.05):
    """A buzz through three resonances: near enough to a throat to have a pitch and a tone."""
    from scipy.signal import lfilter

    n = int(secs * SR)
    x = np.zeros(n)
    x[::round(SR / hz)] = 1
    for f, b in ((600, 90), (1300, 110), (2600, 160)):
        r = np.exp(-np.pi * b / SR)
        x = lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], x)
    x *= amp / np.abs(x).max()
    return np.concatenate([np.zeros(int(lead * SR)), x]).astype(np.float32)


def pitch(x):
    y = x[len(x) // 3: len(x) // 3 + 9600]
    c = np.correlate(y, y, "full")[len(y) - 1:]
    a = SR // 420
    return SR / (a + int(c[a: SR // 60].argmax()))


@pytest.mark.parametrize("name", persons.SETTINGS)
def test_a_setting_moves_pitch_and_speed_and_keeps_the_start(name):
    x, how = voice(), persons.setting(name)
    y = persons.change(x, how)
    if persons.has_rubberband():
        assert abs(12 * np.log2(pitch(y) / pitch(x)) - how[0]) < .6
    assert abs(len(y) - len(x) / how[2]) <= 1 and abs(persons.onset(y) - persons.onset(x) / how[2]) < .012 * SR


def test_one_setting_per_person_and_the_narrator_stays():
    lines = [{"id": "l1"}, {"id": "l2", "who": "Bittu"}, {"id": "l3", "who": "narr"}, {"id": "l4", "who": "boss"}, {"id": "l5", "who": "bittu"}, {"id": "l6", "who": "aunt"}]
    got = persons.cast({"lines": lines, "voices": {"bittu": "child", "Boss": "big .8"}})
    assert got == {"bittu": "child", "boss": "big .8", "aunt": "young"} and persons.cast({"lines": lines[:1]}) == {}
    with pytest.raises(ValueError, match="same voice setting"):
        persons.cast({"lines": lines, "voices": {"bittu": "big", "boss": "big"}})
    for bad in ("robot", "old 3", "old much"):
        with pytest.raises(ValueError, match="voice setting"):
            persons.setting(bad)
    x = voice()
    segs = persons.play([(x, [(.1, .5, "a")]) for _ in lines], lines, got)
    assert segs[0][0] is x and segs[2][0] is x and np.array_equal(segs[1][0], segs[4][0]) and segs[1][1][0][1] == pytest.approx(.5 / persons.setting("child")[2])


def test_a_person_may_have_another_good_voice(tmp_path):
    ep = tmp_path / "ep"
    ep.mkdir()
    lines = [{"id": "l1", "text": "one two"}, {"id": "l2", "text": "three four", "who": "aunt"}, {"id": "l3", "text": "five six", "who": "boy"}]
    (ep / "lines.json").write_text(json.dumps({"lang": "en", "lines": lines, "voices": {"aunt": "edge:Ava", "boy": "edge:Ava child"}}), encoding="utf-8")
    asked = []

    def speak(texts, s, lang, ear=None):
        asked.append((s["voice"], texts))
        return [(voice(lead=0), [(0, .3, "a"), (.4, .7, "b")]) for _ in texts]
    sz_voice.make(ep, "edge", engines={"edge": speak}, st={"order": ["edge"], "gap": .25, "edge": {"voice": "Andrew"}})
    assert asked == [("Andrew", ["one two"]), ("Ava", ["three four"]), ("Ava", ["five six"])]
    with pytest.raises(ValueError, match="same voice setting"):
        persons.cast({"lines": lines, "voices": {"aunt": "edge:Ava", "boy": "edge:Ava"}})


def test_every_line_is_equally_loud_whoever_speaks_and_however(tmp_path):
    ep = tmp_path / "ep"
    ep.mkdir()
    lines = [{"id": f"l{i}", "text": "one two three four", **x} for i, x in enumerate(
        ({}, {"who": "boy", "feel": "loud"}, {"who": "boss", "feel": "quiet"}, {"feel": "low"}, {"who": "boy"}, {"who": "aunt", "feel": "quick"}), 1)]
    (ep / "lines.json").write_text(json.dumps({"lang": "en", "lines": lines, "voices": {"boy": "child", "boss": "big", "aunt": "sharp"}}), encoding="utf-8")

    def speak(texts, s, lang, ear=None):
        return [(voice(amp=.05 + .05 * i, lead=0), [(k * .35, k * .35 + .3, w) for k, w in enumerate(t.split())]) for i, t in enumerate(texts)]
    rep = sz_voice.make(ep, "edge", engines={"edge": speak}, st={"order": ["edge"], "gap": .25, "edge": {"voice": "v"}})
    import soundfile as sf

    x, _ = sf.read(ep / "audio" / "vo.wav", dtype="float32")
    said = json.loads((ep / "kit_timeline.json").read_text(encoding="utf-8"))
    db = [20 * np.log10(sz_voice.loud(x[int(k["start"] * SR): int(k["end"] * SR)])) for k in said]
    assert max(db) - min(db) < 1 and rep["voices"] == {"boy": "child", "boss": "big", "aunt": "sharp"}
