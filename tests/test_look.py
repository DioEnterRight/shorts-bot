"""1f4: every film gets its own look (pipeline/look.py, sz/ours/look_library.json) and free script work gets another worked example each
time. Offline: no model, no browser."""

import itertools
import json
import shutil
import subprocess

import pytest

from pipeline import director, look
from tests.conftest import ROOT
from tests.test_director import _episode
from tests.test_sz_rules import rows

NICHES = tuple(look.NICHE_MOODS)


def script(niche="heist", mood=("tense",), text="The thief hid in the palace all night."):
    return {"niche": niche, "mood": list(mood), "lines": [{"id": "l1", "text": text, "shows": ["thief"]}]}


def sig(**over):
    """A signature with every axis the distance reads."""
    s = {ax: {k: 0.0 for k in unit} for ax, unit in look.SCALE.items()}
    s.setdefault("light", {})["palette"] = [.125] * 8
    for k, v in over.items():
        ax, m = k.split("__")
        s[ax][m] = v
    return s


# ───────────────────────── the library ─────────────────────────
def test_the_library_gives_every_category_real_choices():
    lib = look.library()
    assert set(lib["categories"]) == set(NICHES)
    for ax in look.AXES:
        for o, v in lib[ax].items():
            assert v["what"] and v["from"] and v["p"] and set(v["moods"]) <= set(look.MOODS), (ax, o)
            assert v["worked"]["checks"].startswith("stagecheck --strict") and v["worked"]["look"][ax] == o, (ax, o)   # every option has a worked run that passed the hand rules of free work
        for niche in NICHES:
            got = lib["categories"][niche][ax]
            assert len(got) >= 4 - (ax == "pacing") and set(got) <= set(lib[ax]), (niche, ax)


def test_every_option_can_be_reached():
    lib = look.library()
    used = {(ax, o) for n in NICHES for ax in look.AXES for o in lib["categories"][n][ax]}
    assert used == {(ax, o) for ax in look.AXES for o in lib[ax]}


# ───────────────────────── the plan ─────────────────────────
@pytest.mark.parametrize("work", ["claude", "free"])
def test_thirty_films_in_a_row_never_repeat_a_look(work):
    last = []
    for i in range(30):
        s = script(NICHES[i % 6], (look.NICHE_MOODS[NICHES[i % 6]][0],))
        plan = look.plan_look(s, f"film-{i}", last, work)
        res = look.novelty(plan, None, last, work)
        assert res["ok"], (i, res)
        for f in last[-look.WINDOW:]:
            assert len(look.shared(plan, f["look"])) < len(look.AXES)
        assert all(plan["light"]["id"] != f["look"]["light"] for f in last[-3:]) and all(plan["camera"]["id"] != f["look"]["camera"] for f in last[-2:]), i
        last.append({"slug": f"film-{i}", "look": look.ids(plan)})
    for ax in look.AXES:
        assert len({f["look"][ax] for f in last}) >= 4, ax


def test_a_daily_run_in_one_niche_still_varies():
    last = []
    for i in range(12):
        last.append({"slug": f"f{i}", "look": look.ids(look.plan_look(script("business", ("busy",), "The shop sold bread."), i, last, "free"))})
    for a, b in itertools.pairwise(last):
        assert len(look.shared(a["look"], b["look"])) <= 2
    assert len({json.dumps(f["look"], sort_keys=True) for f in last}) == 12


def test_the_plan_is_the_same_for_the_same_script_seed_and_history():
    a, b = (look.plan_look(script(), "x", [], "free") for _ in range(2))
    assert a == b
    assert any(look.ids(look.plan_look(script(), s, [], "free")) != look.ids(a) for s in "abcdefgh")


def test_the_mood_of_the_script_decides():
    tense = look.plan_look(script("heist", ("tense",)), 1, [], "free")
    merry = look.plan_look(script("trick", ("playful", "funny"), "The children laughed at the goat."), 1, [], "free")
    assert len(look.shared(tense, merry)) <= 2
    assert look.moods(script("trick", ("playful",), "x"))[0] == "playful"


def test_a_model_only_chooses_one_of_the_three():
    cands = look.shortlist(script(), "x", [], "free")
    assert len(cands) == 3
    for a, b in itertools.combinations(cands, 2):
        assert len(look.shared(a, b)) <= 2
    seen = []
    two = look.plan_look(script(), "x", [], "free", choose=lambda m: seen.append(m) or "2. because")
    assert look.ids(two) == cands[1] and two["by"] == "model" and "1. camera:" in seen[0]
    for bad in (lambda m: "9", lambda m: "no idea", lambda m: 1 / 0):
        p = look.plan_look(script(), "x", [], "free", choose=bad)
        assert look.ids(p) == cands[0] and p["by"] == "code"


def test_looks_that_cannot_be_filmed_are_never_planned():
    lib = look.library()
    assert lib["never"]
    for i in range(60):
        p = look.ids(look.plan_look(script(NICHES[i % 6]), i, [], "free"))
        assert not look._clash(p, lib), p


# ───────────────────────── the novelty gate ─────────────────────────
def test_the_same_look_is_a_fix_and_free_work_is_stricter():
    plan = look.plan_look(script(), "x", [], "free")
    last = [{"slug": "old", "look": look.ids(plan)}]
    for work in ("claude", "free"):
        res = look.novelty(plan, None, last, work)
        assert not res["ok"] and res["fixes"][0]["kind"] == "look:repeat" and "--again" in res["fixes"][0]["fix"]
    four = dict(look.ids(plan), light="another")
    assert look.novelty(plan, None, [{"slug": "old", "look": four}], "claude")["ok"]
    assert not look.novelty(plan, None, [{"slug": "old", "look": four}], "free")["ok"]
    assert look.MIN_APART["free"] > look.MIN_APART["claude"] and look.MAX_SHARED["free"] < look.MAX_SHARED["claude"]


def test_a_film_that_measures_like_another_is_a_fix_that_names_the_axes():
    plan = look.plan_look(script(), "x", [], "free")
    last = [{"slug": "old", "look": {}, "sig": sig()}]
    res = look.novelty(plan, sig(), last, "free")
    assert [f["kind"] for f in res["fixes"]] == ["look:same"] and "old" in res["fixes"][0]["what"]
    far = sig(**{f"{ax}__{k}": 9 * u for ax, unit in look.SCALE.items() for k, u in unit.items()})
    assert look.novelty(plan, far, last, "free")["ok"]


def test_the_gate_on_ten_real_films():
    """Five plans, each filmed with two casts, props and sides (letter = the plan): another cast is not another look, another plan is."""
    films = json.loads((ROOT / "tests" / "fixtures" / "look" / "ten_films.json").read_text(encoding="utf-8"))
    plan = look.plan_look(script(), "x", [], "free")
    for (a, sa), (b, sb) in itertools.combinations(films.items(), 2):
        for work in ("claude", "free"):
            res = look.novelty(plan, sa, [{"slug": b, "look": {}, "sig": sb}], work)
            assert res["ok"] == (a[0] != b[0]), (a, b, res["nearest"])


def test_only_the_last_ten_films_count():
    plan = look.plan_look(script(), "x", [], "free")
    last = [{"slug": "old", "look": look.ids(plan)}] + [{"slug": f"f{i}", "look": {}} for i in range(look.WINDOW)]
    assert look.novelty(plan, None, last, "free")["ok"]


def test_a_look_fix_is_a_fix_never_a_looser_rule():
    ev = {"step": "rough", "rules": [], "stagecheck": {"ok": True, "findings": []}, "work": "free",
          "look": {"ok": False, "fixes": [{"kind": "look:same", "what": "looks like old", "where": "w", "fix": "f"}]}}
    with_look = director.machine_verdict(ev)
    without = director.machine_verdict({k: v for k, v in ev.items() if k != "look"})
    assert "look:same" in [f["kind"] for f in with_look["fixes"]]
    assert [f for f in with_look["fixes"] if f["kind"] != "look:same"] == without["fixes"]


def test_free_work_gets_its_plan_and_claude_work_is_left_alone(tmp_path, monkeypatch):
    ep = _episode(tmp_path, monkeypatch)
    assert director.look_evidence(ep, "rough", "claude") is None
    assert director.look_evidence(ep, "rough", None) is None
    assert director.look_evidence(ep, "rough", "free")["fixes"][0]["kind"] == "look:no-plan"
    assert director.look_evidence(ep, "script", "free") is None
    plan = look.plan_episode(ep, "free")
    assert look.load_plan(ep) == json.loads(json.dumps(plan))
    got = director.look_evidence(ep, "look", "claude")   # a planned Claude film is compared too
    assert got["ok"] and "compare_ref" in got
    monkeypatch.setattr(look, "measure", lambda ep, out=None: (_ for _ in ()).throw(RuntimeError("no browser")))
    assert "not measured" in director.look_evidence(ep, "rough", "free")["doubt"]   # doubt: free work is rejected, never waved through
    again = look.plan_episode(ep, "free", again=True)
    assert len(look.shared(plan, again)) <= 2 and again["tried"] == [look.ids(plan)]


def test_a_finished_film_is_remembered_once_and_forty_are_kept(tmp_path, monkeypatch):
    assert str(tmp_path) in str(look.history_path())   # tests never write the channel's history
    ep = _episode(tmp_path, monkeypatch)
    monkeypatch.setattr(look, "measure", lambda ep, out=None: (look._qc(ep).mkdir(parents=True, exist_ok=True), sig())[1])
    look.remember_film(ep, None, "claude", "sha")
    look.remember_film(ep, look.plan_look(script(), 1, [], "free"), "free", "sha")
    h = look.history()
    assert len(h) == 1 and h[0]["work"] == "free" and h[0]["sig"]["film"] == "sha" and set(h[0]["look"]) == set(look.AXES)
    for i in range(50):
        look.remember(f"f{i}", None, None)
    assert len(look.history()) == look.KEEP


# ───────────────────────── the worked examples ─────────────────────────
@pytest.mark.parametrize("lang", ["en", "hi"])
def test_every_worked_example_passes_the_checks_free_scripts_are_judged_by(lang, tmp_path, monkeypatch):
    pool = look.examples(lang)
    assert {e["niche"] for e in pool} == set(NICHES) and len({e["id"] for e in pool}) == len(pool) >= 6
    for e in pool:
        s = e["script"]
        assert s["niche"] == e["niche"] and s["lang"] == lang and e["sources"] and set(s["mood"]) <= set(look.MOODS), e["id"]
        assert director.template_check(s, lang) == [], e["id"]
        ep = tmp_path / lang / "episodes" / e["id"]
        ep.mkdir(parents=True)
        (ep / "lines.json").write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")
        (ep / "design.md").write_text("design", encoding="utf-8")
        bad = [r for r in rows(ep, "story").values() if not r["ok"]]
        assert not bad, (e["id"], bad)
        if lang == "hi":
            assert all(len(x["roman"].split()) == len(x["text"].split()) for x in s["lines"]), e["id"]   # Roman captions, one word per word


@pytest.mark.parametrize("lang", ["en", "hi"])
def test_another_example_for_every_script(lang):
    pool, shown = look.examples(lang), []
    for i in range(2 * len(pool)):
        e = look.example_for(lang, f"film {i}", None, shown)
        assert f"{lang}:{e['id']}" not in shown[-(len(pool) // 2):]
        shown.append(f"{lang}:{e['id']}")
    assert len(set(shown)) >= .75 * len(pool)   # no half of the pool is ever left out
    for n in NICHES:
        assert look.example_for(lang, "x", n, [])["niche"] == n   # the script's own niche first


def test_the_free_brief_carries_one_example_and_claudes_none():
    a = director.step_brief("script", "en", claude=False, seed="one", niche="heist")
    assert a.count("WORKED EXAMPLE (") == 1
    assert "WORKED EXAMPLE (" not in director.step_brief("script", "en", claude=True, seed="one", niche="heist")
    assert len({director.step_brief("script", "en", claude=False, seed=s, niche=None) for s in "abcdefghijkl"}) >= 4
    for lang in ("en", "hi"):
        for e in look.examples(lang):   # the longest example still fits the brief cap
            assert len(look.example_text(e)) < 5200, (lang, e["id"])


def test_writing_a_free_script_moves_on_to_the_next_example():
    briefs = []
    for _ in range(3):
        director.write_step("script", "the same task", "en", primary="free", claude=None, free=lambda p: briefs.append(p) or "script")
    ids = [next(e["id"] for e in look.examples("en") if look.example_text(e) in b) for b in briefs]
    assert len(set(ids)) == 3


def test_the_plan_is_in_the_film_briefs_only():
    plan = look.plan_look(script(), "x", [], "free")
    assert "LOOK PLAN OF THIS FILM" in director.step_brief("rough", "en", claude=False, plan=plan)
    assert "LOOK PLAN OF THIS FILM" not in director.step_brief("script", "en", claude=False, plan=plan)
    for lang in ("en", "hi"):
        for step in director.ORDER:
            assert len(director.step_brief(step, lang, claude=False, plan=plan)) <= 40000


def test_every_planned_film_has_a_proven_look_frame():
    lib = look.library()
    for light in lib["light"]:
        for framing in lib["framing"]:
            plan = {"camera": {"id": "push_in"}, "framing": {"id": framing}, "light": {"id": light}, "motion": {"id": "calm_sure"}, "pacing": {"id": "steady"}}
            if not look._clash(look.ids(plan), lib):
                assert (ROOT / "sz" / "ours" / look.anchor(plan)).is_file(), look.anchor(plan)


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
def test_the_look_films_code_parses(tmp_path):
    """One comment that swallowed a line cost a whole night run on GitHub: the page only said READY never came."""
    f = tmp_path / "m.mjs"
    for js in [*(ROOT / "sz" / "ours" / "lib").glob("*.js"), *(ROOT / "sz" / "ours" / "tests" / "look_film").glob("*.js")]:
        f.write_bytes(js.read_bytes())
        r = subprocess.run(["node", "--check", str(f)], check=False, capture_output=True, text=True, encoding="utf-8")
        assert r.returncode == 0, f"{js.name}: {r.stderr[:300]}"


def test_the_hand_over_happens_on_its_own_sentence():
    """Four sentences: lift, hand over, stand it down, the sting. The live judge saw every film's action one sentence late."""
    lib = look.library()
    for name, o in lib["pacing"].items():
        start, reach, lift, offer, passed, down, clear, end = o["p"]["at"]
        assert start == 0 and end == 1 and reach < lift < .25 < offer < passed <= .5 < down <= .75 and clear < .85, name
