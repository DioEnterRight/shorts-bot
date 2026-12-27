"""The judge talks with the maker: right-but-strange passes when the scene shows it and a fresh viewer agrees; a false excuse never does (owner, 27 December 2026)."""

import json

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


THINGS = [{"name": "barrel", "p": [[0, .5, 0, 0] if t < 2 else None for t in T]}, {"name": "stave 1", "p": piece(2, 4)}, {"name": "stave 2", "p": piece(-1.5, 5)},
          {"name": "crate", "p": [[0.5, 1 + .01 * (t > 1), 0, 1.0] for t in T]}, {"name": "balloon", "p": [[1, 1 + t, 0, 1 + t] if t >= 2 else [1, 1, 0, 0] for t in T]}, {"name": "far stave", "p": piece(1, 4, x0=9)}, {"name": "lamp", "at": [2, 1, 0, 0]}]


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


def says(claim="thrown", thing="stave ", cause="barrel", t=2.0, **k):
    return {"F1": {"says": "meant", "claim": claim, "thing": thing, "cause": cause, "t": t, "why": "the barrel blows up", **k}}


def run(ep, f, answer, looks="right"):
    asked = []
    maker_talk.talk(ep, [f], lambda rows: asked.append(rows) or {"F1": {"looks": looks, "happens": "a barrel blows up"}}, lambda prompt: answer)
    return f, bool(asked)


@pytest.mark.parametrize(("kind", "answer"), [("floating", says(thing="stave 1")), ("floating", says(thing="stave 2")), ("unfinished", says()), ("flicker", says("bursts", thing="stave 1")), ("flicker", says("cut", t=4.0)), ("light", says("event"))])
def test_right_but_strange_passes_when_the_scene_shows_it(ep, kind, answer):
    f = fault(kind, *((3.9, 4.1) if answer["F1"]["claim"] == "cut" else (2.2, 2.8)))
    if answer["F1"]["thing"] == "stave ":
        answer["F1"]["thing"] = "stave 1"
    f, asked = run(ep, f, answer)
    assert f["second_look"] == "no" and f["talk"] == "meant" and asked


@pytest.mark.parametrize(("kind", "answer", "why"), [
    ("floating", says(thing="crate"), "fly and fall"), ("floating", says(thing="balloon"), "fly and fall"), ("floating", says(thing="far stave"), "does not start at"), ("floating", says(cause="lightning"), "no cause named"),
    ("floating", says(thing="stave 1", cause="lamp", t=3.5), "nothing happens"), ("floating", says(thing="ghost"), "no thing named"), ("flicker", says("bursts", thing="crate"), "not from the burst"),
    ("flicker", says("cut", t=5.0), "no planned cut"), ("light", says("event", t=1.0), "nothing is heard"), ("floating", says("cut", t=4.0), "cannot explain"), ("floating", says("magic"), "no claim"), ("floating", says(t=None), "no second")])
def test_a_false_excuse_is_refused_whatever_the_maker_says(ep, kind, answer, why):
    f, asked = run(ep, fault(kind), answer)
    assert f["second_look"] == "real" and f["talk"].startswith("refused") and why in f["talk"] and not asked


@pytest.mark.parametrize("kind", ["clipping", "hands", "body", "cut-off", "caption", "story", "see-through", "sound"])
def test_these_faults_are_never_talked_away(ep, kind):
    f, asked = run(ep, fault(kind), says(thing="stave 1"))
    assert "talk" not in f and not asked and f["second_look"] == "real"


@pytest.mark.parametrize(("looks", "talk"), [("mistake", "meant but unclear"), ("unsure", "proven, but"), ("", "proven, but")])
def test_meant_is_not_enough_when_a_fresh_viewer_does_not_see_it(ep, looks, talk):
    f, _ = run(ep, fault(), says(thing="stave 1"), looks)
    assert f["second_look"] == "real" and f["status"] == "open" and f["talk"].startswith(talk)
    assert looks != "mistake" or "cause more clearly" in f["fix"]


def test_a_mistake_admitted_stays_and_no_data_means_no_talk(ep):
    assert run(ep, fault(), {"F1": {"says": "mistake"}})[0]["talk"] == "mistake"
    (ep.parents[1] / "qc" / "x" / "tracks.json").unlink()
    assert "talk" not in run(ep, fault(), says(thing="stave 1"))[0]


def test_settled_cases_teach_the_free_judges(ep):
    run(ep, fault(), says(thing="stave 1"))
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
