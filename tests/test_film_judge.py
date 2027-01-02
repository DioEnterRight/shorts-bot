"""The strict film judge (pipeline/film_judge.py): one full reading per stage, one weak list, nothing closes without a clear "gone". Offline: a small film and a judge that says what it is told."""

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from pipeline import film_judge as fj

pytestmark = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
HEAD = {"from": 2.1, "to": 2.3, "kind": "see-through", "who": "Chacha", "where": "upper right", "what": "face shows through the hair while the head turns", "fix": "swap face and hair in one frame"}


@pytest.fixture(scope="module")
def film(tmp_path_factory):
    f = tmp_path_factory.mktemp("film") / "f.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=108x192:r=30:d=6", "-pix_fmt", "yuv420p", str(f)], check=True)
    return f


class Judge:
    def __init__(self, faults=(), check="real", gone="gone", noticed="careful"):
        self.noticed = noticed
        self.faults, self.check, self.gone, self.asked = list(faults), check, gone, []

    def __call__(self, prompt, files):
        assert files and all(Path(f).exists() for f in files)
        kind = "gone" if "BEFORE" in prompt else "check" if "Someone named faults" in prompt else "whole" if "the WHOLE" in prompt else "edges" if "You check ONE thing" in prompt else "part"
        self.asked.append((kind, prompt))
        if kind in ("gone", "check"):
            return {i: {"says": getattr(self, kind), "noticed": self.noticed, "what": "seen"} for i in re.findall(r"^(F\d+) \(", prompt, re.M)}
        a, b = map(float, re.search(r"second ([\d.]+) to ([\d.]+)", prompt).groups()) if kind == "part" else (99, 99)
        return {"faults": [f for f in self.faults if a <= f["from"] < b], "ideas": ["closer"] if kind == "whole" else []}


def test_every_second_is_read_and_a_fault_stays_until_it_is_called_gone(film, tmp_path):
    j = Judge([HEAD])
    w = fj.look(film, "rough", tmp_path, None, j)
    spans = sorted(tuple(map(float, re.search(r"second ([\d.]+) to ([\d.]+)", p).groups())) for k, p in j.asked if k == "part")
    assert spans == [(0, 1.5), (0, 3), (1.5, 4.5), (3, 6), (4.5, 6)] and sum(k == "whole" for k, _ in j.asked) == 1 and w["ideas"] == ["closer"]
    f = fj.open_ones(w)[0]
    assert (f["id"], f["found"]) == ("F1", "rough") and (tmp_path / f["before"]).exists() and len(f["frames"]) == 4 and "F1" in (tmp_path / "WEAK_LIST.md").read_text(encoding="utf-8")
    w = fj.look(film, "mid", tmp_path, None, Judge(gone="still"))                     # the mid is asked about the rough's fault by name
    assert len(fj.open_ones(w)) == 1 and (tmp_path / w["faults"][0]["pair"]).exists() and fj.show(w) == 1
    w = fj.look(film, "final", tmp_path, None, Judge(gone="unsure"))
    assert fj.show(w) == 1
    again = Judge(gone="gone")
    w = fj.look(film, "final", tmp_path, None, again, again=True)
    assert fj.show(w) == 0 and [k for k, _ in again.asked] == ["part", "part", "gone"]  # near the repair (within a second of both halves), no reading of the whole


def test_a_stage_has_one_full_reading(film, tmp_path):
    fj.look(film, "mid", tmp_path, None, Judge())
    with pytest.raises(SystemExit):
        fj.look(film, "mid", tmp_path, None, Judge())


def test_only_a_clear_no_takes_a_named_fault_off(film, tmp_path):
    assert fj.open_ones(fj.look(film, "rough", tmp_path / "a", None, Judge([HEAD], check="no"))) == []
    w = fj.look(film, "rough", tmp_path / "b", None, Judge([HEAD], check="unsure"))                 # looked at three times and never seen for sure: listed as doubted
    assert fj.open_ones(w) == [] and w["faults"][0]["third_look"] == "unsure"
    assert "face shows" in str(fj.load(tmp_path / "a")["stages"][0]["dropped"])
    w = fj.look(film, "rough", tmp_path / "c", None, Judge([dict(HEAD, kind="light")], noticed="frame"))      # only in a stopped picture: listed, never a block
    assert fj.show(w) == 0 and w["faults"][0]["status"] == "small" and "(small)" in (tmp_path / "c" / "WEAK_LIST.md").read_text(encoding="utf-8")


def test_an_unread_part_is_never_a_pass(film, tmp_path):
    with pytest.raises(RuntimeError):
        fj.look(film, "final", tmp_path, None, lambda p, f: {"nothing": 1})
    assert fj.load(tmp_path)["stages"] == []


def test_stills_prove_a_repair(film, tmp_path):
    w = fj.look(film, "mid", tmp_path / "o", None, Judge([HEAD]))
    s = tmp_path / "stills"
    s.mkdir()
    for p in w["faults"][0]["frames"]:
        shutil.copy(tmp_path / "o" / p, s)
    assert fj.show(fj.look(s, "mid", tmp_path / "o", None, Judge(), again=True)) == 0


def test_the_same_fault_named_twice_is_one():
    b = dict(HEAD, **{"from": 2.2, "to": 2.5, "what": "the face shows through grey hair"})
    assert fj.near(HEAD, b) and fj.near(HEAD, dict(b, kind="flicker")) and not fj.near(HEAD, dict(b, kind="hands", who="nurse", what="no fingers on the tray")) and not fj.near(HEAD, dict(b, **{"from": 4, "to": 5}))


def test_a_jump_is_found_and_a_cut_is_none(tmp_path):
    f = tmp_path / "j.mp4"      # a grey film: one white box for three frames at 1 s, a cut to another grey at 2 s
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=0x808080:s=108x192:r=30:d=2", "-f", "lavfi", "-i", "color=c=0x202020:s=108x192:r=30:d=1", "-filter_complex",
                    "[0]drawbox=x=12:y=24:w=24:h=24:c=white:t=fill:enable='between(n,30,32)'[a];[a][1]concat=n=2:v=1", "-pix_fmt", "yuv420p", str(f)], check=True)
    got = fj.jumps(f, 3, every=1)
    assert got and all(abs(o["t"] - 1) < .2 and o["x"] < .4 and o["y"] < .4 for o in got), got


def test_the_director_hears_it_in_its_own_words(film, tmp_path):
    (tmp_path / "ep" / "out").mkdir(parents=True)
    shutil.copy(film, tmp_path / "ep" / "out" / "rough.mp4")
    shutil.copy(film, tmp_path / "ep" / "out" / "mid.mp4")
    r = fj.for_director(tmp_path / "ep", "rough", tmp_path / "qc", asker=Judge([HEAD]))
    from sz.ours.tools import one_draw

    assert r["fixes"][0]["kind"] == "judge:film-see-through" and one_draw.times(r["fixes"][0], {}, 6) == [2.1, 2.2, 2.3] and r["gone"] == []
    assert fj.for_director(tmp_path / "ep", "rough", tmp_path / "qc", asker=None)["fixes"] == r["fixes"]      # read once: not asked again
    m = fj.for_director(tmp_path / "ep", "mid", tmp_path / "qc", asker=Judge())
    assert m["fixes"] == [] and one_draw.key(m["gone"][0]) == one_draw.key(r["fixes"][0])


def test_a_ring_over_a_word_is_measured_and_then_heard(tmp_path):
    import json
    import wave

    import numpy as np

    rate, t = 16000, np.arange(3 * 16000) / 16000
    noise = np.random.default_rng(1).standard_normal((2, len(t)))
    speech = noise[0] * 1500 * ((t % 1) < .8)
    ring = noise[1] * 2500 * ((t > 1) & (t < 2))
    (tmp_path / "audio" / "stems").mkdir(parents=True)
    for n, a in (("voice", speech), ("sfx", ring)):
        with wave.open(str(tmp_path / "audio" / "stems" / f"{n}.wav"), "wb") as w:
            w.setparams((1, 2, rate, 0, "NONE", ""))
            w.writeframes(a.astype(np.int16).tobytes())
    words = [{"w": x, "t0": i, "t1": i + .8, "line": f"l{i + 1}"} for i, x in enumerate(("my", "tray", "again"))]
    (tmp_path / "timeline.json").write_text(json.dumps({"words": words}), encoding="utf-8")
    (tmp_path / "lines.json").write_text(json.dumps({"lang": "en", "lines": []}), encoding="utf-8")
    asked = []
    got = fj.drowned(tmp_path, lambda lang, files: asked.append((lang, len(files))) or ["my tray", "my tea"])
    assert asked == [("en", 2)] and [f["who"] for f in got] == ["the words tray"] and "my tea" in got[0]["what"]
    assert fj.drowned(tmp_path, lambda *a: ["My tray!", "my tray"]) == []      # loud, but the word is heard: no fault
    assert len(fj.drowned(tmp_path, lambda *a: None)) == 1                      # nobody can listen: the measure alone speaks


def test_a_wrong_head_for_a_tenth_of_a_second_is_never_small(film, tmp_path):
    flash = dict(HEAD, **{"from": 2.1, "to": 2.12})
    for f, status in ((HEAD, "open"), (flash, "small"), (dict(HEAD, kind="light"), "small")):
        w = fj.look(film, "rough", tmp_path / f"{f['kind']}{f['to']}", None, Judge([f], noticed="frame"))
        assert w["faults"][0]["status"] == status, f


def test_the_free_reader_gets_one_picture_and_closed_questions(film, tmp_path, monkeypatch):
    import json

    from pipeline import director

    asked = []

    def free(prompt, files):
        asked.append((prompt, files))
        if "Somebody named" in prompt:
            return '{"says": "real", "noticed": "careful", "what": "yes"}'
        no = {str(n): {"answer": "no"} for n in range(1, len(fj.CLOSED) + 1)}
        return json.dumps({**no, "1": {"answer": "yes", "from": 1.0, "to": 1.3, "who": "man", "where": "left", "what": "two faces"}} if len(asked) == 1 else no)
    monkeypatch.setattr(fj, "ask_claude", lambda p, f: 1 / 0)
    monkeypatch.setattr(director, "ask_free", free)
    monkeypatch.setattr(fj, "LANES", 1)
    w = fj.look(film, "rough", tmp_path)
    assert [f["kind"] for f in fj.open_ones(w)] == ["see-through"] and w["stages"][0]["read_by"] == "free"
    assert all(len(f) == 1 and len(p) < 2500 for p, f in asked)


def hangs(name, a, b, n=61, still=0):
    """A thing that stands still in the air between a and b, else it moves."""
    p = [[1.0 if a <= i / 10 <= b else 1 + i * .1, 2, 0, .9, 1.9, 2.1, .1, .1, 9, .5, .5] for i in range(n)]
    return {"name": name, "p": p, **({"still": 1} if still else {})}


def scene_of(root, *things):
    ep = root / "ws" / "episodes" / "ep"
    ep.mkdir(parents=True)
    qc = root / "ws" / "qc" / "ep"
    qc.mkdir(parents=True)
    (qc / "tracks.json").write_text(json.dumps({"t": [i / 10 for i in range(61)], "cuts": [], "things": list(things)}), encoding="utf-8")
    return ep


class Holds(Judge):
    """Sees nothing by itself; answers the question what holds a thing by the name the maker gave it."""
    def __init__(self, faults=(), **holds):
        super().__init__(faults)
        self.holds = holds

    def __call__(self, prompt, files):
        if "what holds the things up" not in prompt:
            return super().__call__(prompt, files)
        assert all(Path(f).exists() for f in files)
        rows = re.findall(r'^(H\d+) \((\S+_holds\.jpg), .*? calls it "([^"]+)"', prompt, re.M)
        assert [Path(f).name for f in files] == [r[1] for r in rows]
        self.asked.append(("holds", prompt))
        return {i: {"thing": f"green {n}", "place": "middle", "holds": self.holds.get(n, "unsure"), "why": "open air all round"} for i, _, n in rows}


def test_what_hangs_is_asked_by_name_and_only_a_clear_nothing_is_a_fault(film, tmp_path):
    ep = scene_of(tmp_path, hangs("mug", 2, 4), hangs("lamp", 0, 6, still=1), hangs("jar", 2, 4), hangs("bead 1", 4.5, 5.5), hangs("bead 2", 4.5, 5.5), {"name": "table", "at": [0, 1, 0, 0]})
    j = Holds(mug="Nothing.", lamp="hook in the ceiling", bead="nothing")
    w = fj.look(film, "rough", tmp_path / "out", ep, j)
    asked = "\n".join(p for k, p in j.asked if k == "holds")
    assert sum(k == "holds" for k, _ in j.asked) == 1 and "2 of them" in asked and '"table"' not in asked
    assert sorted((f["thing"], f["kind"], f["who"]) for f in w["faults"]) == [("bead", "floating", "green bead"), ("mug", "floating", "green mug")]


def test_two_things_that_hang_side_by_side_stay_two_and_a_twin_of_the_free_look_stays_one(film, tmp_path):
    seen = {"from": 2.2, "to": 3.8, "kind": "floating", "who": "green mug", "where": "middle", "what": "the mug hangs in the air", "fix": "put it down"}
    w = fj.look(film, "rough", tmp_path / "out", scene_of(tmp_path, hangs("mug", 2, 4), hangs("jar", 2, 4)), Holds([seen], mug="nothing", jar="nothing"))
    assert sorted(f["thing"] for f in w["faults"]) == ["jar", "mug"] and len(w["faults"]) == 2


def test_an_open_answer_is_asked_again_and_then_stops_the_reading(film, tmp_path):
    class Silent(Holds):
        def __call__(self, prompt, files):
            return {} if "what holds the things up" in prompt else super().__call__(prompt, files)
    with pytest.raises(RuntimeError, match="without an answer"):
        fj.look(film, "rough", tmp_path / "out", scene_of(tmp_path, hangs("mug", 2, 4)), Silent())


def test_the_free_reader_gets_what_holds_it_one_thing_at_a_time(monkeypatch, tmp_path):
    from pipeline import director
    got = []
    monkeypatch.setattr(director, "ask_free", lambda text, files: got.append(text) or '{"thing": "mug", "place": "left", "holds": "nothing", "why": "air"}')
    j = fj.ask_free(fj.ASK_HOLDS.format(ring="", style="", story="", rows='H1 (H1_holds.jpg, 2.0-4.0 s): the maker calls it "mug"\nH2 (H2_holds.jpg, 1.0-2.0 s): the maker calls it "jar"'), [tmp_path / "H1_holds.jpg", tmp_path / "H2_holds.jpg"])
    assert set(j) == {"H1", "H2"} and len(got) == 2 and "What holds this thing up?" in got[0] and '"jar"' not in got[0]
