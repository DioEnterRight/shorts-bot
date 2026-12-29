"""The ORG sound step (pipeline/sz_sound.py, sz_voice.py): variety, the mix and its checks, each check shown to catch its fault. Offline, on sounds made here."""

import hashlib
import json

import numpy as np
import pytest
import soundfile as sf

from pipeline import director, look, sz_loud, sz_sound, sz_voice

SR = 48000
RNG = np.random.default_rng(1)
TAGS = [t for _, t, _, _ in sz_sound.CUES] + sz_sound.SMALL + ["boom", "whoosh", "riser"]


def tone(f, s, a=.3):
    return a * np.sin(2 * np.pi * f * np.arange(int(s * SR)) / SR)


def track(seconds=90.0):
    """A 120 bpm track: a chord that stays, a kick on every beat, a big hit at 80 s, then silence."""
    n = int(seconds * SR)
    x = tone(220, seconds, .05) + tone(330, seconds, .05)
    kick = tone(60, .18, .8) * np.exp(-np.arange(int(.18 * SR)) / (.05 * SR))
    for k in range(int(80 / .5)):
        i = int(k * .5 * SR)
        x[i: i + len(kick)] += kick * (1 if k % 4 == 0 else .5)
    i = int(80 * SR)
    x[i:] = 0
    hit = (tone(80, 1.2, .9) + tone(220, 1.2, .3)) * np.exp(-np.arange(int(1.2 * SR)) / (.3 * SR))
    x[i: i + len(hit)] = hit
    return np.stack([x[:n], x[:n]], 1)


@pytest.fixture(scope="module")
def lib(tmp_path_factory):
    d = tmp_path_factory.mktemp("lib")
    idx = {"music": {}, "sfx": {}}
    sf.write(str(d / "track.wav"), track(), SR)
    downs = [round(k * 2.0, 3) for k in range(1, 40)]
    moods = [["tense", "sly"], ["tense"], ["warm"], ["sad"], ["curious"], ["funny"]]
    for k in range(14):
        idx["music"][f"t{k:02d}"] = {"file": "track.wav", "seconds": 90.0, "tags": ["indian"] if k == 13 else [], "moods": moods[k % 6], "what": f"track {k}", "bpm": 120.0, "downbeats": downs,
                                     "hits": [{"t": d, "power": .6} for d in downs] + [{"t": 80.0, "power": .9, "final": True}], "full": [[0, 80]], "sha256": f"m{k}"}
    for tag in dict.fromkeys(TAGS):
        for k in range(2):
            x = np.clip(RNG.normal(0, .45, int(.6 * SR)), -.9, .9) * np.exp(-np.arange(int(.6 * SR)) / (.15 * SR))
            x = np.concatenate([np.zeros(int(.05 * SR)), [.95], x, np.zeros(int(.3 * SR))])
            f = f"{tag}{k}.wav"
            sf.write(str(d / f), x, SR)
            idx["sfx"][f"{tag}_{k}"] = {"file": f, "seconds": len(x) / SR, "tags": [tag], "peak": int(np.argmax(np.abs(x))) / SR, "sha256": hashlib.sha256(f.encode()).hexdigest()}
    for tag in {t for _, t in sz_sound.PLACES}:
        sf.write(str(d / f"{tag}.wav"), RNG.normal(0, .1, 8 * SR), SR)
        idx["sfx"][tag] = {"file": f"{tag}.wav", "seconds": 8.0, "tags": [tag], "peak": 1.0, "sha256": tag}
    return d, idx


LINES = ["A clerk paid for one glove and a map.", "He put the glove on the night guard.", "The guard opened the door and the box.", "Then a crowd came in from the street.", "The glove had no guard in it.",
         "So the clerk kept the money and the key."]


def syllable(k):
    """Something a speech meter takes for speech: a buzz with its own colour in every word."""
    r = np.random.default_rng(k)
    x = sum(tone(140 * h, .22, float(a)) for h, a in enumerate(r.uniform(0, 1, 40) ** 3 / np.sqrt(np.arange(1, 41)), 1)) * np.hanning(int(.22 * SR)) ** .5
    return x / np.abs(x).max() * .5


def episode(tmp_path, name="ep", lang="en", **meta):
    ep = tmp_path / name
    (ep / "audio").mkdir(parents=True)
    lines = [{"id": f"l{i}", "text": t} for i, t in enumerate(LINES, 1)]
    (ep / "lines.json").write_text(json.dumps({"lang": lang, "mood": ["tense", "sly"], "twist": {"line": "l5"}, "lines": lines, **meta}), encoding="utf-8")
    t, words, wav = .15, [], np.zeros(int(40 * SR))
    for ln in lines:
        for w in ln["text"].split():
            words.append({"i": len(words), "w": w, "t0": round(t, 3), "t1": round(t + .22, 3), "line": ln["id"]})
            a = int(t * SR)
            wav[a: a + int(.22 * SR)] += syllable(len(words))
            t += .25
        t += .28
    end = words[-1]["t1"]
    (ep / "timeline.json").write_text(json.dumps({"dur": end + .3, "film_dur": round(end + 1.35, 3), "words": words}), encoding="utf-8")
    sf.write(str(ep / "audio" / "vo.wav"), wav[: int((end + .3) * SR)], SR)
    return ep


def failed(rep):
    return {c["check"] for c in rep["checks"] if not c["ok"]}


@pytest.fixture(scope="module")
def film(lib, tmp_path_factory):
    d, idx = lib
    ep = episode(tmp_path_factory.mktemp("film"))
    plan = sz_sound.plan(ep, idx=idx, last=[])
    return ep, plan, sz_sound.mix(ep, "final", idx=idx, base=d)


# ── measures ──
def test_loudness_follows_the_standard():
    x = np.stack([tone(997, 5, 10 ** (-23 / 20))] * 2, 1)
    assert abs(sz_loud.lufs(x) + 23) < .1                        # EBU Tech 3341 case 1: a 997 Hz stereo sine at -23 dBFS reads -23 LUFS
    assert abs(sz_loud.lufs(x[:, :1]) + 23) < .1 and sz_loud.lufs(np.zeros((SR, 2))) == -99


def test_the_limiter_keeps_the_ceiling():
    x = np.stack([tone(440, 2, 1.4)] * 2, 1)
    y = sz_loud.limit(x, -2.3)
    assert sz_loud.true_peak(y) <= -2.0 and sz_loud.limit(x * .1, -2.3) is not None


def test_a_hit_is_found_where_it_is():
    x = np.zeros((SR * 2, 2))
    x[int(1.1 * SR): int(1.4 * SR)] = .5
    assert abs(sz_sound.hit_offset(x, 1.0) - .1) < .012 and sz_sound.hit_offset(np.zeros((SR, 2)), .5) is None


# ── the plan: variety ──
def test_ten_films_in_a_row_never_share_a_track(lib, tmp_path):
    # Each film can now use several tracks. Give each mood enough distinct
    # choices for the entire rest window, without changing the shared fixture.
    idx = dict(lib[1])
    idx["music"] = {f"{tid}_{i}": m for tid, m in idx["music"].items() for i in range(12)}
    last = []
    for k in range(12):
        ep = episode(tmp_path, f"film{k}")
        p = sz_sound.plan(ep, idx=idx, last=last)
        ev = json.loads((ep / "audio" / "events.json").read_text(encoding="utf-8"))
        recent = {t for film in last[-10:] for t in film["tracks"]}
        assert p["music"]["id"] in p["tracks"]
        assert recent.isdisjoint(p["tracks"])
        last = sz_sound.remember(ep.name, p, ev)
    assert last[0]["sfx"] != last[1]["sfx"]                       # the effects turn over too


def test_exhausted_music_does_not_reuse_a_recent_scene(lib):
    idx = lib[1]
    last = [{"music": "t00", "tracks": list(idx["music"])}]
    assert sz_sound.shortlist({"lang": "en"}, "seed", last, idx, want=["tense"]) == []


def test_the_mood_and_the_language_choose_the_shortlist(lib):
    idx = lib[1]
    s = {"lang": "en", "mood": ["tense", "sly"], "lines": [{"id": "l1", "text": "x"}]}
    assert all("tense" in idx["music"][t]["moods"] for t in sz_sound.shortlist(s, "a", [], idx))
    assert "t13" in sz_sound.shortlist(dict(s, lang="hi", mood=["tense"]), "a", [], idx)
    assert sz_sound.shortlist(s, "a", [], idx) == sz_sound.shortlist(s, "a", [], idx)


def test_a_model_chooses_by_number_and_a_bad_answer_changes_nothing(lib, tmp_path):
    idx = lib[1]
    seen = []
    a = sz_sound.plan(episode(tmp_path, "a"), idx=idx, last=[])
    two = sz_sound.plan(episode(tmp_path / "b", "a"), idx=idx, last=[], choose=lambda m: seen.append(m) or "2")
    assert two["by"] == "model" and two["music"]["id"] == a["others"][0] and "1. " in seen[0] and "SCRIPT:" in seen[0]
    for k, bad in enumerate(("", "none", "9")):
        assert sz_sound.plan(episode(tmp_path / f"c{k}", "a"), idx=idx, last=[], choose=lambda m, b=bad: b)["music"]["id"] == a["music"]["id"]

    def broken(m):
        raise RuntimeError("quota")

    assert sz_sound.plan(episode(tmp_path / "d", "a"), idx=idx, last=[], choose=broken)["by"] == "code"
    ep = tmp_path / "a"
    assert sz_sound.plan(ep, idx=idx, last=[], again=True)["music"]["id"] != a["music"]["id"]


def test_the_track_is_cut_to_the_story(film):
    ep, _, _ = film
    mp, tl = sz_sound.read(ep / "audio" / "music_plan.json"), sz_sound.read(ep / "timeline.json")
    w = tl["words"]
    tw = next(x for x in w if x["line"] == "l5")
    assert mp["downbeat_t"] == w[mp["key_word"]]["t0"] and mp["twist_hole"][0] <= tw["t0"] and mp["twist_hole"][1] - mp["twist_hole"][0] >= 1.399
    final = mp["parts"][-1]
    assert mp["final_hit_t"] == w[-1]["t1"] and final["hit"] == 80.0
    assert abs(final["from"] + (mp["final_hit_t"] - final["t0"]) - final["hit"]) < .01


def test_short_word_stems_do_not_match_other_words():
    assert sz_sound.starts("cars.", "car truck") and not sz_sound.starts("carpet", "car truck") and sz_sound.starts("दरवाज़े", "door दरवाज़")
    assert not any(sz_sound.starts(w, s) for w, s in (("card", "car"), ("seat", "sea"), ("कारण", "कार"), ("trained", "train"), ("portrait", "port")))
    assert all(sz_sound.starts(w, s) for w, s in (("कारों", "कार"), ("seas", "sea"), ("trains", "train"), ("ports", "port"), ("नावें", "नाव")))


@pytest.mark.parametrize("text,tags", [
    ("Battery braked banknotes board game wiped human chain", ["metal", "metal", "paper", "piece", None, "cloth", None, "cloth"]),
    ("बैटरी बजे ब्रेक नोटों गेम बोर्ड साफ़ कर पैसों।", ["metal", "clock", "metal", "paper", "piece", None, "cloth", None, "coins"]),
    ("Board meeting game plan bracket", [None] * 5),
])
def test_action_contacts_respect_phrases_and_punctuation(text, tags):
    words = [{"line": "a", "w": word} for word in text.split()]
    assert [(sz_sound.action_hit(words, i) or (None,))[0] for i in range(len(words))] == tags
    assert not sz_sound.action_hit([{"line": "a", "w": "game"}, {"line": "b", "w": "board"}], 0)


def test_story_contacts_before_filler():
    idx = sz_sound.index()
    text = "Money sacks banknotes board game then गेम बोर्ड नोटों पैसों।"
    words = [{"line": "a", "w": word, "i": i, "t0": i * .5, "t1": i * .5 + .4} for i, word in enumerate(text.split())]
    tl = {"words": words}
    script = {"lines": [{"id": "a", "text": text}]}
    mp = {"twist_hole": [3.4, 4.8], "key_word": 0}
    events = sz_sound.draft_events(script, tl, mp, idx, [], "test")
    contacts = {e["i"]: e["sfx"] for e in events if ': "' in e["event"]}
    for i, tag in [(0, "coins"), (2, "paper"), (3, "piece"), (6, "piece"), (8, "paper"), (9, "coins")]:
        assert tag in idx["sfx"][contacts[i]]["tags"]
    assert len({idx["sfx"][e["sfx"]]["sha256"] for e in events}) == len(events)


# ── the mix and its checks ──
def test_a_good_film_passes_every_check(film):
    ep, _, rep = film
    assert not failed(rep), [c for c in rep["checks"] if not c["ok"]]
    x, sr = sf.read(str(ep / "audio" / "mix.wav"))
    assert sr == SR and abs(len(x) / SR - sz_sound.read(ep / "timeline.json")["film_dur"]) < .05
    assert len({c["sha"] for c in rep["cues"]}) == len(rep["cues"])


def test_key_lock_tunes_the_ring_and_nothing_else(lib, film, tmp_path, monkeypatch):
    import shutil

    d, idx = lib
    ep = tmp_path / "ep"
    shutil.copytree(film[0], ep)
    stem = lambda: sf.read(str(ep / "audio" / "stems" / "sfx.wav"))[0]
    before = stem()
    rep = sz_sound.mix(ep, "final", idx=idx, base=d, key_lock=True)
    assert rep["key_lock"]["tuned"] == [] and np.array_equal(before, stem()) and not failed(rep)     # noise and thuds stay as they are
    t = np.arange(int(.8 * SR)) / SR
    sf.write(str(tmp_path / "bell.wav"), np.concatenate([np.zeros(2400), .8 * np.sin(2 * np.pi * 905 * t) * np.exp(-t / .2)]), SR)
    e = next(e for e in json.loads((ep / "audio" / "events.json").read_text(encoding="utf-8")) if e["kind"] == "hit")
    more = dict(idx, sfx=idx["sfx"] | {e["sfx"]: {"file": str(tmp_path / "bell.wav"), "seconds": .85, "tags": ["bell"], "peak": .05, "sha256": "bell"}})
    monkeypatch.setattr(sz_sound.sz_key, "key", lambda x: {"name": "C major", "root": 0, "mode": "major", "notes": [0, 2, 4, 5, 7, 9, 11], "cents": 0.0, "fit": 1.0})
    rep = sz_sound.mix(ep, "final", idx=more, base=d, key_lock=True)
    assert [(x["sfx"], x["cents"]) for x in rep["key_lock"]["tuned"]] == [(e["sfx"], -48)]      # 905 Hz to the A of 880
    assert next(c for c in rep["cues"] if c["sfx"] == e["sfx"])["off_ms"] <= 30


def test_rough_and_mid_and_hook(lib, film):
    d, idx = lib
    ep = film[0]
    rough = sz_sound.mix(ep, "rough", idx=idx, base=d)
    assert not failed(rough) and {c["kind"] for c in rough["cues"]} == {"bed"} and rough["numbers"]["music_lufs"] == -99
    mid = sz_sound.mix(ep, "mid", idx=idx, base=d)
    assert not failed(mid) and mid["numbers"]["music_lufs"] == -99
    hook = sz_sound.mix(ep, "final", True, idx=idx, base=d)
    assert hook["numbers"]["seconds"] < 5 and (ep / "audio" / "mix_hook.wav").exists() and "loudness" not in failed(hook)
    sz_sound.mix(ep, "final", idx=idx, base=d)


def test_each_check_catches_its_fault(lib, tmp_path):
    d, idx = lib
    ep = episode(tmp_path)
    sz_sound.plan(ep, idx=idx, last=[])
    f, m = ep / "audio" / "events.json", ep / "audio" / "music_plan.json"
    good, mp = sz_sound.read(f), sz_sound.read(m)

    def run(ev=good, mus=mp, index=idx):
        sz_sound.dump(f, ev)
        sz_sound.dump(m, mus)
        return failed(sz_sound.mix(ep, "final", idx=index, base=d))

    assert not run()
    assert "ambience everywhere" in run([e for e in good if not e["event"].startswith("ambience")])
    assert "cue density" in run([e for e in good if e["event"].startswith("ambience")] + [e for e in good if not e["event"].startswith("ambience")][:4])
    assert "no file twice" in run([*good, dict(good[-1], i=3, dt=.1)])
    bad = json.loads(json.dumps(idx))
    hit = next(e for e in good if e["kind"] == "hit")
    bad["sfx"][hit["sfx"]]["peak"] += .06                        # the file's peak is not where the index says
    assert "on the word" in run(index=bad)
    assert "hole under the twist" in run(mus=dict(mp, twist_hole=[mp["twist_hole"][0], mp["twist_hole"][0] + .3]))
    shifted = json.loads(json.dumps(mp))
    shifted["parts"][-1]["from"] += .22
    assert "last hit on the last word" in run(mus=shifted)
    assert "clear voice" in run([dict(e, db=e["db"] + 30) if e["event"].startswith("ambience") else e for e in good])
    early = json.loads(json.dumps(mp))
    early["parts"][0]["from"] += .13
    assert "downbeat on the key word" in run(mus=early)


def test_the_report_asks_for_a_fix_the_director_can_give(film):
    rep = json.loads(json.dumps(film[2]))
    rep["checks"][0] |= {"ok": False}
    fx = sz_sound.failures(rep)
    assert len(fx) == 1 and fx[0]["kind"] == "sound:loudness" and fx[0]["fix"]


# ── wiring ──
def test_the_sound_packet_reaches_every_maker_and_fits():
    for lang in ("en", "hi"):
        for claude in (True, False):
            assert "SZ SOUND" in director.packets(director.brain_of(lang, claude))["sz_sound"]
            assert "SZ SOUND" not in director.step_brief("script", lang, claude)
            for step in ("rough", "mid", "final"):
                b = director.step_brief(step, lang, claude, plan=look.plan_look({"lines": []}, "x", [], "free"), sound="SOUND PLAN (x)" + "y" * 600)
                assert "SZ SOUND" in b and "SOUND PLAN (x)" in b and len(b) <= 40000


def test_the_gate_reads_the_mixers_checks_and_refuses_an_old_voice(film):
    ep, _, _ = film
    R = director._rules_mod()

    def rows():
        r = R.Report(ep.name)
        R.stage_sound(ep, r)
        return {x["rule"]: x["ok"] for x in r.rows}

    got = rows()
    assert got["sound report"] and got["mix: music under the voice"] and not got["mix: words heard"]      # not listened to yet: not a pass
    v = (ep / "audio" / "vo.wav").read_bytes()
    (ep / "audio" / "vo.wav").write_bytes(v + b"\0\0")
    try:
        assert not rows()["sound report"]
    finally:
        (ep / "audio" / "vo.wav").write_bytes(v)


def test_the_words_are_heard_line_by_line(film):
    """A fake ear: it hears the line from how long the piece is, and loses half of it when the mix is too loud."""
    ep, n = film[0], []

    def ear(x, lang, lose=False):
        n.append(len(x))
        ws = LINES[((len(n) - 1) // 2) % len(LINES)].split()
        return [(0, 0, w) for w in (ws[: len(ws) // 2] if lose and len(n) % 2 == 0 else ws)]

    assert sz_sound.words_heard(ep, ear=ear)[0] == 1 and len(n) == 2 * len(LINES)
    n.clear()
    assert sz_sound.words_heard(ep, ear=lambda x, lang: ear(x, lang, True))[0] < sz_sound.LIMITS["words_heard"]["en"]


def test_no_library_or_no_voice_never_stops_the_picture(tmp_path, monkeypatch):
    ep = episode(tmp_path)
    monkeypatch.setattr(sz_sound, "INDEX", tmp_path / "none.json")
    assert sz_sound.ensure(ep) is None
    assert sz_sound.ensure(tmp_path / "nothing") is None
    sz_sound.remember_film(ep)
    assert not sz_sound.history()


# ── the voice ──
def take(s=1.0, f=150):
    return np.concatenate([np.zeros(int(.1 * SR)), tone(f, s, .3), np.zeros(int(.1 * SR))]).astype(np.float32)


def test_when_the_quota_ends_the_next_voice_goes_on_from_that_line():
    asked = []

    def gemini(lines, s, lang, ear=None):
        e = sz_voice.Quota(2, "429")
        e.got = [(take(), None), (take(), None)]
        raise e

    def edge(lines, s, lang, ear=None):
        asked.append(list(lines))
        return [(take(), None) for _ in lines]

    st = {"order": ["gemini", "edge"], "gemini": {}, "edge": {}, "gap": .3}
    segs, by = sz_voice.speak(["a", "b", "c", "d"], "hi", None, {"gemini": gemini, "edge": edge}, st)
    assert by == ["gemini", "gemini", "edge", "edge"] and asked == [["c", "d"]] and len(segs) == 4


def test_hindi_is_gemini_first_and_nothing_clones():
    assert sz_voice.settings("hi")["order"][0] == "gemini" and sz_voice.CLONE_SLOT is None
    assert "gemini" not in sz_voice.settings("en")["order"]


def test_a_one_word_line_that_comes_out_empty_is_spoken_slower(monkeypatch):
    rates = []

    def line(text, s, seed):
        rates.append(round(s["rate"], 2))
        return take() if s["rate"] < 15 else np.zeros(SR // 10, np.float32)

    monkeypatch.setattr(sz_voice, "zonos_line", line)
    got = sz_voice.speak_zonos(["Almost."], {"rate": 18.0, "takes": 3}, "en", ear=lambda x, lang: [(0, .5, "Almost")])
    assert len(got) == 1 and rates == [18.0, 15.3, 13.0]
    monkeypatch.setattr(sz_voice, "zonos_line", lambda *a: np.zeros(SR // 10, np.float32))
    with pytest.raises(RuntimeError, match="line 1 came out empty"):
        sz_voice.speak_zonos(["Almost."], {"rate": 18.0}, "en", ear=lambda x, lang: [])


def test_digits_are_spoken_as_words():
    say = sz_voice.say_numbers
    assert say("In 1963, 27 men took 2.6 million.") == "In nineteen sixty three, twenty seven men took two point six million."
    assert say("1905, 2000, 1,250") == "nineteen oh five, two thousand, one thousand two hundred fifty"


def test_a_line_that_loses_its_words_never_ships(monkeypatch):
    rates = []
    monkeypatch.setattr(sz_voice, "zonos_line", lambda t, s, seed: (rates.append(round(s["rate"], 1)), take())[1])
    with pytest.raises(RuntimeError, match="not what was written"):
        sz_voice.speak_zonos(["In 1963, a gang stopped a mail train with a glove and a battery."], {"rate": 17.0, "takes": 3}, "en",
                             ear=lambda x, lang: [(0, .5, w) for w in "a gang stopped".split()])
    assert rates == [17.0, 16.0, 15.0]


def test_ambience_gap_at_the_exact_limit():
    assert sz_sound.ambience_gap([False]) == 0
    assert sz_sound.ambience_gap([True, True, False, True, True, True]) == .6
    assert sz_sound.ambience_gap([True] * 4) == .7


def test_track_measurements_are_used_before_the_mix():
    idx = sz_sound.index()
    local = [m for m in idx["music"].values() if "url" not in m]
    assert local and all("sound" in m for m in local)
    assert any(sz_sound.noisy(m) for m in local)
    choices = sz_sound.shortlist({"lang": "hi"}, "test", [], idx, n=len(idx["music"]), want=["calm"])
    assert choices and all(not sz_sound.noisy(idx["music"][t]) for t in choices)

def test_scene_music_rejects_a_fourth_choice_before_mixing(lib, tmp_path, monkeypatch):
    ep = episode(tmp_path)
    idx = dict(lib[1])
    track = next(iter(idx["music"].values()))
    idx["music"] = {"wrong": dict(track, moods=["funny"])}
    monkeypatch.setattr(sz_sound, "scene_moods", lambda *args: ["calm", "tense", "playful", "funny"])
    with pytest.raises(ValueError, match="no track fits scene l1"):
        sz_sound.plan(ep, idx=idx, last=[])
    assert not (ep / "audio" / "music_plan.json").exists()
    idx["music"]["right"] = dict(track, moods=["playful"])
    plan = sz_sound.plan(ep, idx=idx, last=[], choose=lambda _: "2")
    assert plan["tracks"] == ["right"] and not plan["others"]


def test_continue_a_fitting_track_when_no_main_mood_is_available(lib, tmp_path, monkeypatch):
    ep = episode(tmp_path)
    idx = dict(lib[1])
    track = next(iter(idx["music"].values()))
    idx["music"] = {"a": dict(track, moods=["sly"]), "b": dict(track, moods=["tense"])}
    moods = iter([["sly"]] + [["calm", "tense", "sly"]] * 10)
    monkeypatch.setattr(sz_sound, "scene_moods", lambda *args: next(moods))
    plan = sz_sound.plan(ep, idx=idx, last=[])
    assert len(plan["scenes"]) >= 2 and plan["tracks"] == ["a"]


def test_cache_must_match_measured_recording(tmp_path):
    f = tmp_path / "example.mp3"
    f.write_bytes(b"original")
    row = {"file": f.name, "url": "https://example.invalid/example.mp3", "sha256": hashlib.sha256(b"original").hexdigest()}
    assert sz_sound.have(row, tmp_path) == f
    f.write_bytes(b"changed")
    with pytest.raises(OSError, match="cached recording"):
        sz_sound.have(row, tmp_path)


def test_remote_music_is_only_a_reserve(lib, tmp_path, monkeypatch):
    ep = episode(tmp_path)
    idx = dict(lib[1])
    track = next(iter(idx["music"].values()))
    idx["music"] = {"local": dict(track, moods=["sly"]), "reserve": dict(track, moods=["calm"], url="https://example.invalid/test.mp3")}
    calls = []
    monkeypatch.setattr(sz_sound, "scene_moods", lambda *args: ["calm", "sly"])
    monkeypatch.setattr(sz_sound, "usable", lambda m: calls.append(m["url"]) or True)
    assert sz_sound.plan(ep, idx=idx, last=[])["tracks"] == ["local"]
    assert not calls
    assert sz_sound.plan(ep, idx=idx, last=[{"slug": "previous", "music": "local"}])["tracks"] == ["reserve"]
    assert calls


def test_reserve_tracks_are_distinct_measured_and_cannot_escape_cache():
    idx = sz_sound.index()
    music = idx["music"]
    eligible = {m["sha256"] for m in music.values() if not sz_sound.noisy(m)
                and set(m["moods"]).intersection(("calm", "tense", "playful"))}
    assert len(eligible) > sz_sound.WINDOW
    for tid, m in music.items():
        if "url" not in m:
            continue
        number = int(tid.removeprefix("mixkit_"))
        assert m["url"] == f"https://assets.mixkit.co/music/{number}/{number}.mp3"
        assert m["file"] == f"music/mixkit/music_{number}.mp3"
        assert m["sound"] and not sz_sound.noisy(m)
        assert m["hits"] and m["downbeats"] and m["moods"]
        assert all(0 <= t < m["seconds"] for t in m["downbeats"])
        assert all(0 <= h["t"] < m["seconds"] for h in m["hits"])


def test_ambience_continuity_keeps_clean_cuts_and_crossfades_past_dropouts(monkeypatch, tmp_path):
    source = np.random.default_rng(14).normal(0, .05, (10 * SR, 2))
    source[3 * SR:5 * SR] = 0
    assert sz_sound.continuous_ambience(source, 2.9, -24) is source
    selected = sz_sound.continuous_ambience(source, 10, -24)
    assert np.shares_memory(selected, source)
    assert 4 * SR < len(selected) <= 5 * SR
    monkeypatch.setattr(sz_sound, "load", lambda _: source)
    cue = {"kind": "bed", "event": "ambience: night", "dur": 10, "db": -24}
    audio, lead = sz_sound.cue_sound(cue, {"file": "night.wav"}, tmp_path, -16)
    assert lead == 0 and audio.shape == source.shape
    dead = sz_loud.blocks(sz_loud.make_room(audio), .4, .1) < 10 ** ((-16 - 45) / 10)
    assert sz_sound.ambience_gap(dead) == 0
    # A deliberate gap in an effect other than ambience must remain intact.
    other, _ = sz_sound.cue_sound(dict(cue, event="passing train"), {"file": "train.wav"}, tmp_path, -16)
    assert not other[3 * SR:5 * SR].any()


def test_unusable_ambience_stays_silent_for_the_gate():
    silent = np.zeros((5 * SR, 2))
    assert sz_sound.continuous_ambience(silent, 5, -24) is silent


@pytest.mark.parametrize("empty", ["voice", "mix", "both"])
def test_empty_transcript_cannot_earn_a_pass(tmp_path, empty):
    ep = episode(tmp_path)
    audio = ep / "audio"
    (audio / "mix.wav").write_bytes((audio / "vo.wav").read_bytes())
    side = iter(["voice", "mix"] * len(LINES))

    def ear(x, lang):
        current = next(side)
        return [] if empty in (current, "both") else [(0, .2, "a")]

    score, why = sz_sound.words_heard(ep, ear=ear)
    assert score == 0 and "l1" in why


def test_only_a_planned_hook_may_omit_later_lines(tmp_path):
    ep = episode(tmp_path)
    audio = ep / "audio"
    samples, rate = sf.read(audio / "vo.wav")
    tl = sz_sound.read(ep / "timeline.json")
    end = sz_sound.hook_end(sz_sound.script_of(ep), tl)
    for file in ("mix_hook.wav", "mix.wav"):
        sf.write(audio / file, samples[:int(end * rate)], rate)

    def ear(x, lang):
        return [(0, .2, "clerk")]

    assert sz_sound.words_heard(ep, "mix_hook.wav", ear=ear)[0] == 1
    score, why = sz_sound.words_heard(ep, ear=ear)
    assert score == 0 and "truncated" in why
    sf.write(audio / "mix_hook.wav", samples[:rate], rate)
    assert sz_sound.words_heard(ep, "mix_hook.wav", ear=ear)[0] == 0

@pytest.mark.parametrize("line", [
    "The glove hid the green signal. The battery lit the red one.",
    "Then the gang vanished to a lonely farm twenty-seven miles away.",
])
def test_zonos_never_accepts_a_missing_final_word(monkeypatch, line):
    monkeypatch.setattr(sz_voice, "zonos_line", lambda *args: take())
    marks = [(0, .5, w) for w in line.split()]
    with pytest.raises(RuntimeError, match="not what was written"):
        sz_voice.speak_zonos([line], {"rate": 17}, "en", ear=lambda *_: marks[:-1])
    takes = iter([marks[:-1], marks])
    assert sz_voice.speak_zonos([line], {"rate": 17}, "en", ear=lambda *_: next(takes))[0][1] == marks


def test_english_tempo_preserves_final_consonant():
    x = np.r_[tone(220, .7), tone(3100, .021)]
    y = sz_voice.speed(x, 1.16)
    assert np.max(np.abs(np.diff(y[-1800:]))) > .07
    assert abs(len(y) - len(x)/1.16) < .04 * SR


def test_ending_accepts_spoken_numbers_and_punctuation():
    assert sz_voice.matches_ending("All 27.", [(0, 1, "twenty"), (1, 2, "seven!"), (2, 2, ".")])
    assert sz_voice.matches_ending("The red one.", [(0, 1, "1")])
    assert not sz_voice.matches_ending("The red one.", [])
