"""1f5: every step of a free film is chosen, remembered and compared (pipeline/variety.py, sz/ours/variety/*.json). Offline: no model, no browser."""

import copy
import itertools
import json

import pytest

from pipeline import look, variety
from tests.conftest import ROOT

GOOD_P = {   # one set of numbers inside the limits per step
    "angle": {"eye": "object", "question": "who carried it out?"}, "hook": {"first": "object", "words": [8, 16]},
    "structure": {"lines": [12, 12], "plant": [3, 4], "twist": [.65, .78], "payoff": 2, "beats": [["hook", 1], ["setup", 3], ["rise", 4], ["twist", 2], ["payoff", 2]]},
    "tempo": {"pattern": "LMSLMSLMSLMS", "breath": "twist"}, "voice": {"rate": 1.0, "asides": [0, 1], "spoken": [0, 1], "you": [0, 0], "pause": "twist"},
    "cast": {"people": [2, 3], "shape": "duo", "roles": {"en": ["guard"], "hi": ["chaiwala"]}}, "place": {"inside": True, "kinds": {"en": ["museum"], "hi": ["dukaan"]}, "lights": ["day_kitchen"]},
    "prop": {"role": "carrier", "size": "hand", "grip": "handle", "ideas": {"en": ["bucket"], "hi": ["balti"]}},
    "caption": {"size": 74, "y": .70, "weight": 800, "pop": "scale", "key": "none", "accent": None},
    "music": {"bpm": [80, 100], "family": "pizzicato", "tags": ["sly"], "arc": {"hook": 2, "setup": 1, "rise": 2, "twist": 0, "payoff": 3}},
    "cues": {"signature": ["paper", "wood"], "density": [1.0, 1.3], "quiet": "twist"}, "title": {"lead": "object", "shape": {"en": "The [thing] That [did]", "hi": "Woh [cheez]"}, "chars": [30, 55]},
    "thumb": {"scale": "close", "hero": [0, .2, .6, .7], "prop": [.5, .4, .4, .3], "text": [.1, .15, .8, .15], "words": [2, 4], "marker": "ring"},
    "desc": {"order": ["story", "names", "facts", "dramatised", "channel", "hashtags"], "opener": "the object", "sentences": [1, 2]}, "slot": {"ist": "19:12"},
}


def option(step, i):
    ex = {lang: [{"src": "invented (form only)", "good": f"{'यह' if lang == 'hi' else 'it'} {step} {i} {lang} {k}", "bad": "the usual", "why": "form"} for k in range(2)] for lang in ("en", "hi")}
    return {"what": f"{step} {i}", "how": f"do {step} {i}", "not": "the usual way", "from": "test", "langs": ["en", "hi"], "niches": ["any"],
            "moods": [look.MOODS[i % len(look.MOODS)]], "p": copy.deepcopy(GOOD_P[step]), "worked": ex}


@pytest.fixture
def menus():
    return {s: {f"{s}_{chr(97 + i)}": option(s, i) for i in range(12)} for s in variety.STEPS}


def story(niche="heist", mood=("tense",)):
    return {"niche": niche, "mood": list(mood), "topic": "the thief who hid in the museum"}


def example(k=0, lang="en"):
    return json.loads((ROOT / "sz" / "ours" / "examples" / f"{lang}.json").read_text(encoding="utf-8"))["examples"][k]["script"]


# ───────────────────────── the menus ─────────────────────────
@pytest.mark.parametrize("step", variety.STEPS)
def test_a_good_menu_has_no_problems_and_each_limit_bites(menus, step):
    assert variety.menu_problems(step, menus[step]) == []
    for key in variety.SPEC[step]:
        bad = copy.deepcopy(menus[step])
        next(iter(bad.values()))["p"][key] = "nonsense" if key not in ("question", "family", "shape", "opener") else ""
        assert any(f"p.{key}" in p for p in variety.menu_problems(step, bad)), key


def test_a_menu_with_gaps_is_named(menus):
    m = menus["hook"]
    m["hook_a"]["worked"]["hi"] = m["hook_a"]["worked"]["hi"][:1]
    m["hook_b"]["worked"]["en"][0]["good"] = m["hook_c"]["worked"]["en"][0]["good"]
    m["hook_d"]["worked"]["hi"][0]["good"] = "Roman mein likha"
    for o in list(m.values())[4:]:
        o["niches"] = ["scam"]
    probs = " | ".join(variety.menu_problems("hook", m))
    assert "hook_a: 1 worked examples in hi" in probs and "the same worked example" in probs and "Devanagari" in probs and "heist/en: 4 options fit" in probs


def test_thumbnail_words_stay_out_of_the_players_buttons():
    text = variety.SPEC["thumb"]["text"]
    assert text(None) and text([.10, .135, .80, .20])
    assert not text([.05, .2, .5, .1]) and not text([.1, .70, .8, .10]) and not text([.1, .05, .8, .1])


@pytest.mark.parametrize("step", variety.STEPS)
def test_the_channels_own_menus_are_complete(step):
    assert variety.menu_problems(step, variety.menu_file(step)["options"]) == []


# ───────────────────────── the plan ─────────────────────────
@pytest.mark.parametrize("work", ["claude", "free"])
@pytest.mark.parametrize("real", [False, True])
def test_forty_films_in_a_row_keep_apart(menus, work, real):
    m, last = variety.menus() if real else menus, []
    for i in range(40):
        lang, niche = ("en", "hi")[i % 2], variety.NICHES[i % 6]
        plan = variety.plan_film(story(niche, (look.NICHE_MOODS[niche][0],)), f"film-{i}", lang, last, work, all_menus=m)
        assert len(plan["others"]) == 2, i
        for s, o in variety.ids(plan).items():
            assert variety.fits(m[s][o], niche, lang), (i, s, o)
        for f in last[-10:]:
            assert len(variety.shared(plan, f["plan"])) <= variety.MAX_SHARED[work], (i, f["slug"])
        last.append({"slug": f"film-{i}", "plan": variety.ids(plan)})
    for s in variety.STEPS:
        used = [f["plan"][s] for f in last if s in f["plan"]]      # a structure with its own form decides hook, tempo and voice itself
        assert max(used.count(o) for o in used) <= 12, (s, used)      # no option carries the channel
        assert all(a != b for a, b in itertools.pairwise(used)), s          # never twice in a row


def test_the_same_story_seed_and_history_give_the_same_plan(menus):
    a, b, c = (variety.plan_film(story(), seed, "en", [], all_menus=menus) for seed in ("x", "x", "y"))
    assert a == b and variety.ids(a) != variety.ids(c)


def test_a_model_chooses_by_number_and_never_invents(menus):
    first = variety.plan_film(story(), "x", "en", [], all_menus=menus)
    second = variety.plan_film(story(), "x", "en", [], all_menus=menus, choose=lambda text: " 2.\n")
    assert variety.ids(second) == first["others"][0] and second["by"] == "model"
    for answer in ("9", "I like plan 2 because of 1960", "", None):
        got = variety.plan_film(story(), "x", "en", [], all_menus=menus, choose=lambda text, a=answer: a)
        assert variety.ids(got) == variety.ids(first) and got["by"] == "code"

    def down(text):
        raise RuntimeError("no model")

    assert variety.ids(variety.plan_film(story(), "x", "en", [], all_menus=menus, choose=down)) == variety.ids(first)


def test_options_that_cannot_go_together_never_meet(menus):
    for o in menus["hook"].values():
        o["never"] = {"tempo": [f"tempo_{c}" for c in "abcdefghij"]}
    for i in range(10):
        plan = variety.ids(variety.plan_film(story(), i, "en", [], all_menus=menus))
        assert plan["tempo"] in ("tempo_k", "tempo_l")


# ───────────────────────── the brief ─────────────────────────
def test_a_brief_holds_only_the_chosen_options_and_rotates_the_example(menus):
    plan, shown = variety.plan_film(story(), "x", "hi", [], all_menus=menus), []
    text = variety.brief(plan, "script", all_menus=menus, shown=[])
    got = variety.ids(plan)
    for s in variety.STEPS:
        assert (f"{s.upper()} = {got[s]}" in text) == (s in variety.BRIEF["script"])
    assert '"en"' not in text and "chaiwala" in text and "guard" not in text      # only its own language
    k1, _ = variety.example_for("hook", got["hook"], "hi", "x", shown, menus["hook"])
    k2, _ = variety.example_for("hook", got["hook"], "hi", "x", [k1], menus["hook"])
    k3, _ = variety.example_for("hook", got["hook"], "hi", "x", [k1, k2], menus["hook"])
    assert k1 != k2 and k3 == k1


@pytest.mark.parametrize("lang", ["en", "hi"])
def test_the_longest_brief_leaves_room_under_the_cap(lang):
    from pipeline import director

    m = variety.menus()
    for step, menu_steps in variety.BRIEF.items():
        worst = sum(max(len(o["how"]) + len(o["not"]) + max(len(e["good"]) + len(e["bad"]) + len(e["why"]) for e in o["worked"][lang]) + 260 for o in m[s].values() if lang in o["langs"]) for s in menu_steps)
        base = len(director.step_brief(step, lang, claude=False, needs=[{"what": "train"}], seed="x", niche="scam"))
        assert worst + base <= 40000, (step, worst, base)


# ───────────────────────── what came out ─────────────────────────
def test_the_form_of_a_sentence():
    assert variety.skeleton("The Baker Who Never Opened") == ["the", "_", "who", "never", "_"]
    assert variety.skeleton("The Sailor Who Never Swam") == variety.skeleton("The Baker Who Never Opened")
    assert variety.skeleton("Why 40 Locks Failed") == ["why", "#", "_"]
    assert variety.skeleton("एक मज़दूर म्यूज़ियम से निकल गया") == ["एक", "_", "से", "_", "गया"]
    assert variety.skeleton("Woh Letter Jisne Tower Bech Diya") == variety.skeleton("Woh Beej Jisne Joota Band Kiya") != ["_"]      # Hindi titles are Roman Hinglish
    assert variety.skeleton("Chor Ka Sandwich") == ["_", "ka", "_"] and variety.skeleton("The Man in the Mask") == ["the", "_", "in", "the", "_"]


def test_a_retold_film_is_stopped_and_another_story_is_not():
    a, b = example(0), example(7)
    last = [{"slug": "old", "plan": {}, "sig": variety.signature({"script": a, "title": "The Baker Who Never Opened"})}]
    same = variety.novelty({}, {"script": a, "title": "The Sailor Who Never Swam"}, last)
    kinds = {f["kind"] for f in same["fixes"]}
    assert {"variety:same-angle", "variety:same-hook", "variety:same-structure", "variety:same-tempo", "variety:same-prop"} <= kinds
    other = {f["kind"] for f in variety.novelty({}, {"script": b, "title": "Why 40 Locks Failed in One Night"}, last, "claude")["fixes"]}
    assert not {"variety:same-angle", "variety:same-hook", "variety:same-prop", "variety:same-title"} & other


def test_only_the_last_ten_films_count_and_free_work_is_stricter(monkeypatch):
    monkeypatch.setattr(variety, "limits", lambda lang="en": {"hook": .30})
    sig = variety.signature({"script": example(0)})
    old = [{"slug": "old", "plan": {}, "sig": sig}] + [{"slug": f"f{i}", "plan": {}, "sig": {}} for i in range(10)]
    assert variety.novelty({}, {"script": example(0)}, old)["ok"] and not variety.novelty({}, {"script": example(0)}, old[:10])["ok"]
    monkeypatch.setattr(variety, "step_distance", lambda s, a, b: .33)
    assert variety.novelty({}, {"script": example(1)}, old[:1], "claude")["ok"] and not variety.novelty({}, {"script": example(1)}, old[:1], "free")["ok"]


def test_a_hindi_twin_of_an_english_film_is_no_repeat_but_a_retold_film_is():
    hi, en = example(0, "hi"), example(0)
    last = [{"slug": "mona-lisa", "lang": "en", "plan": {}, "sig": variety.signature({"script": en})}]
    assert "variety:same-angle" in {f["kind"] for f in variety.novelty({"lang": "hi"}, {"script": hi}, last)["fixes"]}
    assert variety.novelty({"lang": "hi"}, {"script": {**hi, "twin_of": "mona-lisa"}}, last)["ok"]


def test_an_option_the_plan_brings_back_after_its_rest_does_not_stop_the_film():
    plan, made = {"structure": {"id": "hunt", "p": {}}}, {"script": example(0)}
    last = [{"slug": "old", "plan": {"structure": "hunt"}, "sig": variety.signature(made)}]
    assert variety.novelty(plan, made, last, only=("structure",))["ok"]
    assert not variety.novelty({"structure": {"id": "mirror", "p": {}}}, made, last, only=("structure",))["ok"]


def test_free_work_needs_a_plan_and_a_repeated_plan_is_named(menus):
    assert [f["kind"] for f in variety.novelty(None, {}, [], "free")["fixes"]] == ["variety:no-plan"] and variety.novelty(None, {}, [], "claude")["ok"]
    plan = variety.plan_film(story(), "x", "en", [], all_menus=menus)
    res = variety.novelty(plan, {}, [{"slug": "old", "plan": variety.ids(plan)}])
    assert [f["kind"] for f in res["fixes"]] == ["variety:repeat"] and "--again" in res["fixes"][0]["fix"]


def lines(*counts, **meta):
    return {"lines": [{"id": f"l{i}", "text": " ".join(["word"] * n) + ".", "shows": ["x"]} for i, n in enumerate(counts, 1)], **meta}


def test_the_maker_must_do_what_the_plan_says():
    plan = {s: {"id": s, "p": GOOD_P[s]} for s in variety.STEPS}
    good = lines(*[16, 13, 8] * 4, plant={"line": "l4", "object": "x"}, twist="l9", payoff={"line": "l11", "object": "x"})
    assert variety.off_plan(plan, {"script": good}) == []
    flat = lines(*[8, 13, 16] * 4, 14, plant={"line": "l6", "object": "x"}, twist="l5")
    flat["lines"][0]["text"] = "Too short."
    flat["lines"][3]["text"] = 'You said "open the door" and then you said "close the door" again.'
    assert variety.signature({"script": flat})["voice"]["you"] == 2      # what a person in the story says does not speak to the viewer
    kinds = [f["kind"].removeprefix("variety:off-plan-") for f in variety.off_plan(plan, {"script": flat})]
    assert kinds.count("structure") == 3 and {"hook", "tempo", "voice"} <= set(kinds)
    text = "A box leaves the bank.\n\nLondon, 1966.\n\nSources: The Times.\n\nSome talk is dramatised.\n\nCons & Coins tells true tricks.\n\n#history #heist #shorts"
    assert variety.desc_blocks(text) == GOOD_P["desc"]["order"]
    made = {"title": "Too short", "desc": "#a #b #c\n\nA box.", "caption": dict(GOOD_P["caption"], size=70), "slot": "19:00", "cues": [{"sfx": "a"}] * 10, "dur": 45}
    assert {f["where"] for f in variety.off_plan(plan, made)} == {"title", "desc", "caption", "slot", "cues"}
    assert variety.off_plan(plan, {"title": "The Box That Walked Out of a Bank", "desc": text, "caption": GOOD_P["caption"], "slot": "19:12", "cues": [{"sfx": "a"}] * 50, "dur": 45}) == []


def test_a_thumbnail_signature_sees_the_layout(tmp_path):
    from PIL import Image, ImageDraw

    def pic(name, box):
        im = Image.new("RGB", (270, 480), (30, 40, 60))
        ImageDraw.Draw(im).rectangle(box, fill=(240, 220, 180))
        im.save(tmp_path / name)
        return variety.thumb_signature(tmp_path / name)

    a, b, c = pic("a.png", (20, 40, 120, 200)), pic("b.png", (24, 44, 124, 204)), pic("c.png", (150, 280, 260, 460))
    assert variety.step_distance("thumb", a, b) < .3 < variety.step_distance("thumb", a, c)
    assert variety.thumb_signature(tmp_path / "none.png") is None


# ───────────────────────── history and an episode ─────────────────────────
def test_the_history_keeps_a_film_once_and_never_grows_without_end(tmp_path, monkeypatch, menus):
    p = tmp_path / "h.json"
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(p))
    monkeypatch.setattr(variety, "KEEP", 6)
    for i in range(12):
        variety.remember(f"f{i % 9}", "en", {"hook": {"id": "a"}}, {"title": f"Title {i}"}, "free")
    films = variety.history()
    assert len(films) == variety.KEEP and films[-1]["slug"] == "f2" and [f["slug"] for f in films].count("f2") == 1
    assert "data" not in variety.history_path().parts and variety.OURS / "variety_history.json" != p


def test_an_episode_from_plan_to_gate(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(tmp_path / "h.json"))
    ep = tmp_path / "my-film"
    ep.mkdir()
    plan = variety.plan_episode(ep, "en", story=story())
    assert variety.plan_episode(ep, "en", story=story()) == plan == variety.load_plan(ep)
    again = variety.plan_episode(ep, "en", story=story(), again=True)
    assert again["tried"] == [variety.ids(plan)] and len(variety.shared(again, plan)) <= variety.MAX_SHARED["free"]
    variety.note_shown(again, "script")
    assert len(json.loads((tmp_path / "h.json").read_text(encoding="utf-8"))["shown"]) == len(variety.BRIEF["script"])
    (ep / "lines.json").write_text(json.dumps(example(0)), encoding="utf-8")
    (ep / "UPLOAD.md").write_text("## Title\nThe Pegs Behind the Painting\n\n## Description\nA man lifts a painting.\n\n#art #heist #shorts\n\n## Pinned comment\nWould you?\n", encoding="utf-8")
    made = variety.made_of(ep)
    assert made["title"] == "The Pegs Behind the Painting" and variety.desc_blocks(made["desc"]) == ["story", "hashtags"] and "thumb" not in made
    ev = variety.evidence(ep, "script", "free")
    assert ev["compared"] == 0 and all(f["where"] in variety.GATES["script"] for f in ev["fixes"])
    assert variety.evidence(ep, "rough", "free") is None
    (ep / "variety" / "plan.json").unlink()
    assert variety.evidence(ep, "script", "claude") is None and variety.evidence(ep, "script", "free")["fixes"][0]["kind"] == "variety:no-plan"


# ───────────────────────── a structure with its own form (the Hindi bazaar tale) ─────────────────────────
def kahani(k=0):
    return json.loads((ROOT / "sz" / "ours" / "examples" / "hi_kahani.json").read_text(encoding="utf-8"))["examples"][k]["script"]


def own_plan():
    o = variety.menu_file("structure")["options"]["desi_jugaad"]
    return {"lang": "hi", "seed": "x", "structure": {"id": "desi_jugaad", "p": o["p"]}}


@pytest.mark.parametrize("k", [0, 1])
def test_the_whole_hindi_scripts_keep_their_own_form(k):
    s = kahani(k)
    assert variety.off_plan(own_plan(), {"script": s}) == []
    assert all(len(x["text"].split()) == len(x["roman"].split()) and x["shows"] for x in s["lines"])
    assert s["plant"]["object"] in next(x for x in s["lines"] if x["id"] == s["plant"]["line"])["shows"] and s["payoff"]["object"] in s["lines"][-1]["shows"]


def test_each_number_of_the_own_form_bites():
    def broken(change):
        s = copy.deepcopy(kahani(1))
        change(s)
        return " | ".join(f["what"] for f in variety.off_plan(own_plan(), {"script": s}))

    assert "too many or too few words" in broken(lambda s: s["lines"][4].update(text="यह लाइन बहुत लंबी है और इसमें दो तीन बातें एक साथ हैं"))
    assert "moments without words" in broken(lambda s: s.update(pauses={}))
    assert "not the last line" in broken(lambda s: s["payoff"].update(line="l33"))
    assert "the page says 400" in broken(lambda s: s["sums"].update(left=400)) and "no page" in broken(lambda s: s.pop("sums"))
    assert "what goes out" in broken(lambda s: s["sums"].update(rows=s["sums"]["rows"][:1]))
    assert "spoken lines" in broken(lambda s: [x.update(text=x["text"].strip("“”")) for x in s["lines"]])
    assert variety.off_plan({"structure": {"id": "x", "p": GOOD_P["structure"]}}, {"script": kahani(1)})      # and it is no free pass for the other shapes


def test_the_own_form_decides_hook_tempo_and_voice_and_comes_with_a_whole_script(tmp_path, monkeypatch):
    monkeypatch.setenv("SZ_VARIETY_HISTORY", str(tmp_path / "h.json"))
    ep = tmp_path / "my-kahani"
    ep.mkdir()
    plan = variety.plan_episode(ep, "hi", story=story("business", ("playful",)), structure="desi_jugaad")
    assert not set(variety.TAKES) & set(variety.ids(plan)) and set(variety.ids(plan)) == set(variety.STEPS) - set(variety.TAKES)
    text = variety.brief(plan, "script")
    assert "130-165 words in all" in text and "ONE WHOLE SCRIPT" in text and "HOOK =" not in text and '"own"' not in text
    variety.note_shown(plan, "script")
    with pytest.raises(ValueError):
        variety.plan_film(story("business"), "x", "en", [], all_menus={**variety.menus(), "structure": {"desi_jugaad": variety.menus()["structure"]["desi_jugaad"]}})


def test_the_own_form_is_one_shape_among_others():
    m, got = variety.menus(), []
    for i in range(60):
        got.append(variety.ids(variety.plan_film(story("business", ("playful", "funny")), i, "hi", [], all_menus=m))["structure"])
    assert 0 < got.count("desi_jugaad") < 45 and len(set(got)) >= 4


def test_the_judge_is_asked_about_the_hindi_and_the_shape():
    from pipeline import judge_rules

    rows = judge_rules.variety_rows(own_plan(), "script")
    qs = judge_rules.variety_questions(rows)
    assert any("translated from English" in q for q in qs) and any("very last line a real joke" in q for q in qs) and not any(q.startswith("?") or "film? ?" in q for q in qs)
    assert judge_rules.variety_rows(None, "script", "hi") == list(judge_rules.HINDI_ASK) and judge_rules.variety_rows(None, "script") == [] and judge_rules.variety_rows(None, "rough", "hi") == []


def test_the_rhythm_note_gives_words_per_line_that_really_make_the_rhythm():
    for o in variety.menus()["tempo"].values():
        pat = o["p"]["pattern"]
        for n in range(9, 19):
            k = variety.beat_words(pat, n, 180)
            assert abs(sum(k) - 180) <= n and variety._corr(variety.rhythm([{"text": "w " * x} for x in k]), [variety.BEAT[c] for c in pat]) >= variety.FOLLOWS
    lines = [{"id": f"l{i}", "text": "w " * 15} for i in range(1, 13)]
    fix = next(f["fix"] for f in variety.off_plan({"tempo": {"id": "x", "p": {"pattern": "LSSSLSSSLSSS"}}}, {"script": {"lang": "en", "lines": lines}}) if "rhythm" in f["what"])
    assert "l1 15 -> " in fix and "l12 15 -> " in fix


def test_another_shape_than_planned_is_advice_and_a_wrong_sum_is_a_fault():
    from pipeline import director

    row = lambda where, what: {"kind": f"variety:off-plan-{where}", "what": what, "where": where, "fix": "x"}
    assert variety.advice(row("structure", "9 lines, the end_first structure has 11-11")) and variety.advice(row("tempo", "no rhythm"))
    assert not variety.advice(row("structure", "the sums: 3 and 4 are not 8")) and not variety.advice(row("desc", "no facts block"))
    ev = {"step": "script", "done_steps": [], "needs": [], "rules": [{"stage": "story", "rule": "x", "ok": True}], "variety": {"fixes": [], "advice": [row("structure", "9 lines")]}}
    res = director.machine_verdict(ev)
    assert res["verdict"] == "pass" and res["advice"]


def test_the_script_judge_gets_the_measured_tempo():
    lines = [{"text": "word " * n} for n in (9, 9, 9, 18, 18, 18, 9, 9, 9, 18, 18, 18)]
    plan = {"tempo": {"id": "blocks", "p": {"pattern": "SSSLLLSSSLLL"}}}
    assert "match with the pattern SSSLLLSSSLLL" in variety.beat_match(plan, lines)
    assert variety.beat_match(plan, lines[::-1]) == "" and variety.beat_match(None, lines) == "" and variety.beat_match(plan, []) == ""
