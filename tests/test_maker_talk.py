"""The judge talks with the maker: right-but-strange passes when the scene shows it and a fresh viewer agrees; a false excuse never does (owner, 27 December 2026)."""

import json
from pathlib import Path

import pytest

from pipeline import film_judge, intended, maker_talk

T = [round(i / 12, 3) for i in range(72)]      # six seconds; the barrel blows up at 2 s


def piece(vx, vy, t0=2.0, x0=0.0):
    out = []
    for t in T:
        u = t - t0
        if u < 0:
            out.append(None)
            continue
        land = (vy + (vy * vy + 2 * 9.8 * .5) ** .5) / 9.8
        u = min(u, land)
        y = .5 + vy * u - 4.9 * u * u
        out.append([round(x0 + vx * u, 3), round(y, 3), 0, round(max(0, y), 3)])
    return out


THINGS = [{"name": "barrel", "p": [[0, .5, 0, 0] if t < 2 else None for t in T]}, {"name": "barrel stave 1", "p": piece(2, 4)}, {"name": "barrel stave 2", "p": piece(-1.5, 5)},
          {"name": "crate", "p": [[0.5, 1 + .01 * (t > 1), 0, 1.0, .9, 1.1, .1, .1, .1] for t in T]}, {"name": "balloon", "p": [[1, 1 + t, 0, 1 + t] if t >= 2 else [1, 1, 0, 0] for t in T]}, {"name": "far stave", "p": piece(1, 4, x0=9)}, {"name": "lamp", "at": [2, 1, 0, 0]}]


@pytest.fixture
def ep(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_JUDGE_CASES", str(tmp_path / "cases.json"))
    ep = tmp_path / "ws" / "episodes" / "x"
    (ep / "audio").mkdir(parents=True)
    (ep.parents[1] / "qc" / "x").mkdir(parents=True)
    (ep.parents[1] / "qc" / "x" / "tracks.json").write_text(json.dumps({"t": T, "cuts": [{"t": 4.0, "why": "next morning"}, {"t": 5.0, "why": ""}], "things": THINGS}), encoding="utf-8")
    (ep / "audio" / "events.json").write_text(json.dumps([{"t": 2.0, "event": "blast"}, {"t": 0, "kind": "bed"}]), encoding="utf-8")
    return ep


def fault(kind="floating", a=2.2, b=2.8, **k):
    return {"id": "F1", "from": a, "to": b, "kind": kind, "who": "stave", "where": "middle", "what": "pieces of wood hang in the air", "fix": "", "second_look": "real", "status": "open", "seen": "", **k}


def says(claim="thrown", thing="barrel stave ", cause="barrel", t=2.0, **k):
    return {"F1": {"says": "meant", "claim": claim, "thing": thing, "cause": cause, "t": t, "why": "the barrel blows up", **k}}


def run(ep, f, answer, looks="right", sees="no"):
    asked = []
    maker_talk.talk(ep, [f], lambda rows, told: asked.append(rows) or {"F1": {"sees": sees} if told else {"looks": looks, "happens": "a barrel blows up"}}, lambda prompt: answer)
    return f, bool(asked)


@pytest.mark.parametrize(("kind", "answer"), [("floating", says(thing="barrel stave 1")), ("floating", says(thing="barrel stave 2")), ("unfinished", says()), ("flicker", says("bursts", thing="barrel stave 1")), ("flicker", says("cut", t=4.0)), ("light", says("event"))])
def test_right_but_strange_passes_when_the_scene_shows_it(ep, kind, answer):
    f = fault(kind, *((3.9, 4.1) if answer["F1"]["claim"] == "cut" else (2.2, 2.8)))
    if answer["F1"]["thing"] == "barrel stave ":
        answer["F1"]["thing"] = "barrel stave 1"
    f, asked = run(ep, f, answer)
    assert f["second_look"] == "no" and f["talk"] == "meant" and asked


@pytest.mark.parametrize(("kind", "answer", "why"), [
    ("floating", says(thing="crate"), "fly and fall"), ("floating", says(thing="balloon"), "fly and fall"), ("floating", says(thing="far stave"), "does not start at"), ("floating", says(cause="lightning"), "no cause named"),
    ("floating", says(thing="barrel stave 1", cause="lamp", t=3.5), "nothing happens"), ("floating", says(thing="ghost"), "no thing named"), ("flicker", says("bursts", thing="crate"), "not from the burst"),
    ("flicker", says("cut", t=5.0), "no planned cut"), ("light", says("event", t=1.0), "nothing is heard"), ("floating", says("cut", t=4.0), "cannot explain"), ("floating", says("magic"), "no claim"), ("floating", says(t=None), "no second")])
def test_a_false_excuse_is_refused_whatever_the_maker_says(ep, kind, answer, why):
    f, asked = run(ep, fault(kind), answer)
    assert f["second_look"] == "real" and f["talk"].startswith("refused") and why in f["talk"] and not asked


@pytest.mark.parametrize("kind", ["clipping", "hands", "body", "cut-off", "caption", "story", "see-through", "sound"])
def test_these_faults_are_never_talked_away(ep, kind):
    f, asked = run(ep, fault(kind), says(thing="barrel stave 1"))
    assert "talk" not in f and not asked and f["second_look"] == "real"


@pytest.mark.parametrize(("looks", "talk"), [("mistake", "meant but unclear"), ("unsure", "meant but unclear"), ("", "proven, but")])
def test_meant_is_not_enough_when_a_fresh_viewer_does_not_see_it(ep, looks, talk):
    f, _ = run(ep, fault(), says(thing="barrel stave 1"), looks)
    assert f["second_look"] == "real" and f["status"] == "open" and f["talk"].startswith(talk)
    assert looks != "mistake" or "cause more clearly" in f["fix"]
    f, _ = run(ep, fault(), says(thing="barrel stave 1"), "mistake", "yes")
    assert f["status"] == "small" and f["talk"] == "meant, a stranger needs a hint"      # right, listed, does not hold the film


@pytest.mark.parametrize(("name", "claim", "ok"), [("load", {"claim": "hangs", "thing": "load", "cause": "rope"}, True), ("crate", {"claim": "hangs", "thing": "crate", "cause": "rope"}, False), ("load", {"claim": "hangs", "thing": "load", "cause": "short string"}, False),
                                                   ("glass cup", {"claim": "stands", "thing": "cup", "cause": "pane"}, True), ("mug", {"claim": "stands", "thing": "mug", "cause": "pane"}, False), ("crate", {"claim": "stands", "thing": "crate", "cause": "pane"}, False),
                                                   ("shard", {"claim": "rewind", "thing": "shard", "cause": "plate", "t": 4.0}, True), ("shard", {"claim": "rewind", "thing": "crate", "cause": "plate", "t": 4.0}, False), ("shard", {"claim": "rewind", "thing": "shard", "cause": "lamp", "t": 4.0}, False)])
def test_things_that_look_impossible_and_are_right(ep, name, claim, ok):
    """A load on a thin rope, a cup on a glass plate, a plate that jumps together again: the scene shows it, and the same words about another thing are refused."""
    flat = lambda *row: [list(row) for _ in T]
    back = [[0, max(0, 5 * (4 - t) - 4.9 * (4 - t) ** 2), 0, max(0, 5 * (4 - t) - 4.9 * (4 - t) ** 2), 0, 0] if t < 4 else None for t in T]      # seen forwards: up from the floor, then down onto its place
    p = ep.parents[1] / "qc" / "x" / "tracks.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    d["things"] = [x for x in d["things"] if x["name"] in ("crate", "lamp")] + [{"name": "load", "p": flat(3, 1.2, 0, 1, 1.0, 1.4)}, {"name": "rope", "p": flat(3, 2.4, 0, 99, 1.4, 3.4)}, {"name": "short string", "p": flat(3, 1.45, 0, 99, 1.4, 1.5)},
                                                                              {"name": "cup", "p": flat(1, .8, 1, .7, .7, .9, .1, .1)}, {"name": "mug", "p": flat(1, .8, 2, .7, .7, .9, .1, .1)}, {"name": "pane", "p": flat(1, .69, 1, 99, .68, .7, .4, .4)}, {"name": "shard", "p": back}, {"name": "plate", "p": [[0, 0, 0, 0, 0, 0] if t >= 4 else None for t in T]}]
    p.write_text(json.dumps(d), encoding="utf-8")
    f = fault("floating", 3.2, 3.8)
    assert (maker_talk.prove(claim, f, maker_talk.scene(ep)) == "") is ok


def test_a_mistake_admitted_stays_and_no_data_means_no_talk(ep):
    assert run(ep, fault(), {"F1": {"says": "mistake"}})[0]["talk"] == "mistake"
    (ep.parents[1] / "qc" / "x" / "tracks.json").unlink()
    assert "talk" not in run(ep, fault(), says(thing="barrel stave 1"))[0]


def test_settled_cases_teach_the_free_judges(ep):
    run(ep, fault(), says(thing="barrel stave 1"))
    run(ep, fault(what="the crate hangs in the air"), says(thing="crate"))
    text = maker_talk.examples()
    assert "was RIGHT: the barrel blows up" in text and "\"the crate hangs in the air\" was really WRONG" in text


def test_the_maker_is_asked_once_and_the_viewer_never_hears_the_answer():
    assert "{rows}" in maker_talk.ASK_MAKER and not {"meant", "fault", "maker", "named"} & set(maker_talk.ASK_VIEWER.lower().replace(",", " ").split())


def test_the_free_reader_gets_each_question_in_a_small_form(monkeypatch, tmp_path):
    from pipeline import director

    got = []
    monkeypatch.setenv("SZ_JUDGE_CASES", str(tmp_path / "none.json"))
    monkeypatch.setattr(director, "ask_free", lambda text, files: got.append(text) or '{"says": "meant", "looks": "right"}')
    fresh = film_judge.ask_free(maker_talk.ASK_VIEWER.format(style="", said="", rows="F1 (F1_fresh.jpg)"), [tmp_path / "F1_fresh.jpg"])
    meant = film_judge.ask_free(intended.ASK_MEANT.format(style="", rows="F2 (F2_meant.jpg, 1.00-2.00 s, floating, crate, middle): it hangs\n  wanted: floating: crate"), [tmp_path / "F2_meant.jpg"])
    shown = film_judge.ask_free(intended.ASK_SHOWN.format(style="", rows="i1 (i1_wanted.jpg): ghost: old driver"), [tmp_path / "i1_wanted.jpg"])
    assert (fresh["F1"]["looks"], meant["F2"]["says"], shown["i1"]["says"]) == ("right", "meant", "meant")
    assert "mistake of the film" in got[0] and "it hangs" in got[1] and "wanted: floating" in got[1] and "old driver" in got[2]


@pytest.mark.parametrize(("hand", "ok"), [(99, False), (.1, True)])
def test_the_flight_of_one_thing_does_not_excuse_another_that_hangs(ep, hand, ok):
    p = ep.parents[1] / "qc" / "x" / "tracks.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    d["things"] = [x for x in d["things"] if x["name"].startswith("barrel")] + [{"name": "loose board", "p": [[min(t, 2.4), 1, 0, 1, .9, 1.1, .1, .1, hand] for t in T]}]
    p.write_text(json.dumps(d), encoding="utf-8")
    why = maker_talk.prove(says(thing="barrel stave")["F1"], fault(), maker_talk.scene(ep))
    assert (why == "") is ok and (ok or "loose board hangs still" in why)


PAIRS = Path(__file__).resolve().parents[1] / "sz" / "ours" / "tests" / "judge_pairs"


@pytest.mark.parametrize(("film", "claim", "thing", "cause", "t", "span", "kind", "right"), [
    ("hard", "hangs", "load", "rope", 0, (.2, 2.8), "floating", True), ("hard", "hangs", "blue case", "rope", 0, (.2, 2.8), "floating", False),
    ("hard", "stands", "teapot", "glass shelf", 0, (3.2, 5.8), "floating", True), ("hard", "stands", "jar", "glass shelf", 0, (3.2, 5.8), "floating", True), ("hard", "stands", "mug", "glass shelf", 0, (3.2, 5.8), "floating", False),
    ("hard", "rewind", "vase shard", "vase", 8, (7.2, 7.9), "floating", True), ("hard", "rewind", "red ball", "vase", 8, (6.5, 7.9), "floating", False),
    ("hard", "bursts", "carton bead", "carton", 10, (10.2, 10.4), "floating", True), ("hard", "bursts", "loose bead", "carton", 10, (11, 11.9), "floating", False), ("hard", "bursts", "carton bead", "carton", 10, (10.9, 11.6), "floating", False),
    ("talk", "thrown", "barrel stave", "barrel", 1.2, (1.3, 1.9), "floating", True), ("talk", "bursts", "barrel stave", "barrel", 1.2, (1.17, 1.3), "flicker", True),
    ("talk", "thrown", "crate", "barrel", 1.2, (3, 5.9), "floating", False), ("talk", "bursts", "cup", "barrel", 1.2, (4.47, 4.6), "flicker", False)])
def test_the_fourteen_known_answers_of_the_real_pair_films(tmp_path, film, claim, thing, cause, t, span, kind, right):
    ep = tmp_path / "ws" / "episodes" / film
    (ep / "audio").mkdir(parents=True)
    (tmp_path / "ws" / "qc" / film).mkdir(parents=True)
    (ep / "audio" / "events.json").write_text((PAIRS / film / "audio" / "events.json").read_text(encoding="utf-8"), encoding="utf-8")
    (tmp_path / "ws" / "qc" / film / "tracks.json").write_text((PAIRS / film / "tracks.json").read_text(encoding="utf-8"), encoding="utf-8")
    why = maker_talk.prove({"claim": claim, "thing": thing, "cause": cause, "t": t}, {"kind": kind, "from": span[0], "to": span[1]}, maker_talk.scene(ep))
    assert (why == "") is right, why


def test_the_stills_judge_talks_too_but_never_about_hands(ep, monkeypatch):
    from pipeline import director, judge_rules

    pk = {"files": ["t2.40.jpg"], "grips": [], "step": "final", "talk": True}
    assert '"strange"' in judge_rules.form(pk) and "STRANGE" in judge_rules.ask(pk) and "strange" not in judge_rules.form({**pk, "talk": False}) + judge_rules.ask({**pk, "talk": False})
    row = {"severity": "blocking", "file": "t2.40.jpg", "where": "2.40 s, middle", "what": "boards hang in the air", "viewer": "broken", "fix": "put them down", "strange": "floating"}
    said = {"verdict": "fix", "findings": [{**row, "about": "model"}, {**row, "about": "hand", "what": "the hand misses the cup"}, {**row, "about": "gap", "what": "a board in the wall"}]}
    fixes = judge_rules.settle(said, pk)["fixes"]
    assert [f.get("strange") for f in fixes] == ["floating", None, None]
    monkeypatch.setattr(film_judge, "stage_film", lambda *a: ep / "film.mp4")
    monkeypatch.setattr(film_judge, "frames", lambda f: [ep / "none" / "f1.jpg"])
    monkeypatch.setattr(film_judge, "fresh_eyes", lambda pics, rows, *a: {f["id"]: {"looks": "right"} for f in rows})
    talked = film_judge.talk_stills(ep, "final", fixes, call=lambda p: says(thing="barrel stave"))
    got = director.settled({"verdict": "fix", "fixes": fixes}, talked)
    assert got["verdict"] == "fix" and len(got["fixes"]) == 2 and got["notes"][0]["talk"] == "meant"
    assert director.settled({"verdict": "fix", "fixes": fixes[:1]}, talked[:1])["verdict"] == "pass"
    lie = film_judge.talk_stills(ep, "final", fixes[:1], call=lambda p: says(thing="balloon"))
    assert director.settled({"verdict": "fix", "fixes": fixes[:1]}, lie)["verdict"] == "fix" and "scene data" in lie[0]["fix"]


def test_a_change_between_two_stills_reaches_back_to_the_cut_before_the_first_one(ep, monkeypatch):
    monkeypatch.setattr(film_judge, "stage_film", lambda *a: ep / "film.mp4")
    monkeypatch.setattr(film_judge, "frames", lambda f: [ep / "none" / "f1.jpg"])
    spans = []
    monkeypatch.setattr(maker_talk, "talk", lambda ep_, faults, *a: spans.extend((f["kind"], f["from"], f["to"]) for f in faults))
    film_judge.talk_stills(ep, "rough", [{"strange": k, "where": "key_04_t03.50.jpg 3.5-5.5 s, wall", "what": "x"} for k in ("flicker", "floating")])
    assert spans == [("flicker", 2.3, 5.7), ("floating", 3.3, 5.7)]


def test_the_hanging_things_of_the_real_pair_films_are_all_listed():
    root = Path(__file__).resolve().parents[1] / "sz/ours/tests/judge_pairs"
    names = {}
    for film in ("hard", "talk"):
        s = {"cuts": [], "events": [], **json.loads((root / film / "tracks.json").read_text(encoding="utf-8"))}
        names[film] = {o["name"] for o in maker_talk.hanging(s)}
    assert {"blue case", "mug", "loose bead"} <= names["hard"] and "red ball" not in names["hard"] and names["talk"] == {"crate"}
