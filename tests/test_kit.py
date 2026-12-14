"""The head skill (animated-shorts-kit): its files, the shot-plan compiler, the director brief and the kit's gates."""

import copy
import json
import re
import subprocess

import pytest

from pipeline import studio
from pipeline.common import KIT, ROOT

planc = studio.planc


def _timeline(tmp_path, script):
    """a real timeline.ts (kit's timeline.py) from fake word timings at the kit pace (3.5 words/s)"""
    words, t = [], 0.15
    for sc in script["scenes"]:
        for w in sc["line"].split():
            words.append({"w": w, "s": round(t, 3), "e": round(t + 0.25, 3)})
            t += 0.286
        t += 0.2
    (tmp_path / "words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
    (tmp_path / "script.txt").write_text("\n".join(f"[{planc.beat_name(i)}] {sc['line']}" for i, sc in enumerate(script["scenes"])), encoding="utf-8")
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{t + 0.4:.2f}", str(tmp_path / "voice.wav")], check=True)
    subprocess.run(
        [
            "python3",
            str(studio.TOOLS / "timeline.py"),
            str(tmp_path / "script.txt"),
            str(tmp_path / "words.json"),
            str(tmp_path / "voice.wav"),
            str(tmp_path / "timeline.ts"),
        ],
        check=True,
        capture_output=True,
    )
    return tmp_path


@pytest.fixture
def plan():
    return json.loads((ROOT / "prompts" / "sample_plan.json").read_text(encoding="utf-8"))


@pytest.fixture(params=["en", "hi"])
def vdir(request, tmp_path, sample):
    return _timeline(tmp_path, sample(request.param))


def test_skill_is_the_single_head_skill():
    """animated-shorts-kit is the head skill. The owner keeps a toolkit of other skills and plugins in .claude (merged from
    the claude-state branch on 2026-12-02, #54/#55); the bot's own Claude calls never load them (BOT_ISOLATION)."""
    import inspect

    assert (ROOT / ".claude" / "skills" / "animated-shorts-kit" / "SKILL.md").exists()
    src = re.sub(r"\s+", " ", inspect.getsource(__import__("pipeline.brain", fromlist=["_call_claude"])._call_claude))  # layout-proof
    assert '"--setting-sources", "user"' in src and '"--disable-slash-commands"' in src and '"--strict-mcp-config"' in src
    for doc in ("AGENTS.md", "CLAUDE.md"):
        assert "animated-shorts-kit/SKILL.md" in (ROOT / doc).read_text(encoding="utf-8"), doc
    text = (KIT / "SKILL.md").read_text(encoding="utf-8")
    front = re.match(r"---\nname: (.+)\ndescription: (.+)\n---\n", text)
    assert front and front.group(1) == "animated-shorts-kit" and len(front.group(2)) <= 1024
    for ref in re.findall(r"`(references/[\w.]+|library/\w+/|code/CODE_README.md)`", text):
        assert (KIT / ref).exists(), ref
    for f in ("AGENTS.md", "CLAUDE.md"):
        assert ".claude/skills/animated-shorts-kit/SKILL.md" in (ROOT / f).read_text(encoding="utf-8")


def test_sample_plan_compiles_in_both_languages(vdir, plan):
    files, problems, _warnings = planc.compile_plan(plan, vdir)
    assert problems == [] and files
    assert set(files) >= {"stage.ts", "takes.ts", "set.tsx", "solids.ts", "look.ts", "tsconfig.json", "keymap.json", "sfx.json"}
    km = json.loads(files["keymap.json"])
    assert sum(len(v) for v in km.values()) == sum(len(b["camera"]) for b in plan["beats"])
    assert "kind: 'shopping_cart'" in files["set.tsx"] and "prop carts" in files["solids.ts"]
    assert all(0 <= t <= 60 and n in planc.SFX for t, n in json.loads(files["sfx.json"]))


def test_props_live_in_their_scene_and_never_repeat_everywhere(vdir, plan):
    """a prop exists only in its scene (a run of beats at one spot); one model in <= 2 scenes; building parts are dropped"""
    assert planc.scenes(["a", "a", "b", "a"]) == ["a#0", "a#0", "b#1", "a#2"]
    files, problems, _ = planc.compile_plan(plan, vdir)
    assert problems == []
    assert "f0: S('b05'), f1: S('b08')" in files["set.tsx"]  # chair: beats 5-7 at grocery_front
    assert "f0: S('b12'), f1: 1e9" in files["set.tsx"]  # gold: the last scene runs to the end
    assert "'prop cart', [S('b05'), S('b08')]" in files["solids.ts"]
    p = copy.deepcopy(plan)
    p["beats"][3]["props"] = [{"name": "chair4", "model": "furniture/chair_A_wood", "at": "back_left"}]  # line 4 names the chair
    p["beats"][8]["props"] = [{"name": "cart3", "model": "thing/shopping_cart", "at": "back_right"}]  # 2nd scene of carts: kept
    p["beats"][9]["props"] = [{"name": "win", "model": "restaurant/wall_window_closed", "at": "back"}]  # a wall: dropped
    files, problems, warnings = planc.compile_plan(p, vdir)
    assert problems == []
    assert "prop carts" not in files["solids.ts"] and "prop win" not in files["solids.ts"] and "cart3" in files["solids.ts"] and "chair4" in files["solids.ts"]
    assert any("already in 2 scenes" in w for w in warnings) and any("wall_window" in w for w in warnings)
    assert "wall_window" not in studio.director_brief()


def _two_people_beat(plan):
    return next(i for i, b in enumerate(plan["beats"]) if len(b.get("people") or []) >= 2)


def test_give_is_shown_hand_to_hand(vdir, plan):
    """ "he gave her the money": the cash rides the giver's hand, crosses on the word into the receiver's hand, both step in;
    the same thing is never also placed in the world in that scene"""
    p = copy.deepcopy(plan)
    i = _two_people_beat(p)
    a, b = (q["role"] for q in p["beats"][i]["people"][:2])
    p["beats"][i]["give"] = {"from": a, "to": b, "item": "money", "at": "start"}  # a word, not an id: mapped to cash
    p["beats"][i]["props"] = [{"name": "cash", "model": "thing/cash", "at": "back"}]
    files, problems, _warnings = planc.compile_plan(p, vdir)
    assert problems == [] and files
    clean = json.loads(files["plan.json"])["beats"][i]
    assert clean["give"]["item"] == "cash" and clean["props"] == []
    acts = {q["role"]: [x[1] for x in q["acts"]] for q in clean["people"]}
    assert acts[a][:2] == ["hold", "give"] and acts[b][-2:] == ["take", "hold"]
    assert "kind: 'cash'" in files["set.tsx"] and "<Held list={HELD}" in files["set.tsx"] and "step(lf," in files["stage.ts"]


def test_a_line_that_hands_something_over_needs_give(vdir, plan):
    beats = planc.read_timeline(vdir)
    i = _two_people_beat(plan)
    beats[i]["words"] = [["She", 0, 0], ["gave", 0, 0], ["him", 0, 0], ["the", 0, 0], ["keys", 0, 0]] + beats[i]["words"]
    P = planc.Plan(planc.normalize(plan, beats)[0], beats)
    P.compile()
    assert any("hands something over" in x and '"item": "key"' in x for x in P.problems), P.problems


def test_props_are_only_what_the_lines_name(vdir, plan):
    """free models put anything anywhere: a prop no line of its scene names is dropped; small things stand on a table"""
    p = copy.deepcopy(plan)
    p["beats"][0]["props"] = [{"name": "barrel", "model": "thing/barrel_oil", "at": "back_left"}]  # line 1: carts, store
    p["beats"][2]["props"] = [{"name": "basket", "model": "thing/basket", "at": "back_left"}, {"name": "phone", "model": "thing/phone", "at": "back_right"}]
    p["beats"][2]["props"][1]["label"] = "X"
    files, problems, warnings = planc.compile_plan(p, vdir)
    assert problems == []
    assert any("thing/barrel_oil: no line of this scene names it" in w for w in warnings)
    assert "prop barrel" not in files["solids.ts"] and "prop basket" in files["solids.ts"]
    assert "kind: 'table'" not in files["set.tsx"] or "prop phone" in files["solids.ts"]


def test_blender_library_models_are_props_with_words_and_reel_style(vdir, plan, monkeypatch):
    """the Blender library (skill blender/ -> library/assets/ASSETS.json) is placeable by name like any model; its words
    come from ASSETS.json, and plan style 'reel' reaches look.ts (no world ink, PBR library models)"""
    assert planc.ASSETS and "blend/loco_440_teal" in planc.MODEL_INDEX
    assert planc._stem("locomotive") in planc._words_of("blend/loco_440_teal")
    monkeypatch.setitem(planc.ASSETS, "blend/loco_440_teal", dict(planc.ASSETS["blend/loco_440_teal"], words=["basket"]))
    p = copy.deepcopy(plan)
    p["style"] = "reel"
    p["beats"][2]["props"] = [{"name": "engine", "model": "blend/loco_440_teal", "at": "back_left"}]
    files, problems, warnings = planc.compile_plan(p, vdir)
    assert problems == [] and any("blend/loco_440_teal" in t for t in files.values()), warnings
    assert "export const STYLE = 'reel';" in files["look.ts"]
    assert "export const STYLE = 'kit';" in planc.compile_plan(plan, vdir)[0]["look.ts"]


def test_director_mistakes_are_repaired_not_rejected(vdir, plan):
    """every mistake type the free models made on 25 Nov 2026 gets a FIX, not a rejected plan"""
    bad = copy.deepcopy(plan)
    b = bad["beats"]
    bad["cast"]["extra"] = "goldman"  # same character twice
    b[0]["people"][0]["at"] = "middle"  # unknown slot
    b[1]["camera"][1]["at"] = "word:zebra"  # not a word of that beat
    b[2]["camera"][0]["size"] = "EWS"  # too wide indoors
    b[3]["people"][0]["acts"][0][1] = "moonwalk"  # unknown action
    b[2]["props"] = [
        {"name": "car", "model": "city/car_sedan", "at": "right"},  # nothing in line 3 names a car
        {"name": "bills", "model": "thing/basket", "at": "center"},
    ]  # slot of a person
    b[3]["props"] = [{"name": "bills", "model": "chair", "at": "center"}]  # dup name, short model name (line 4: chair)
    b[4]["people"][0]["look"] = "right"  # a slot as look
    b[4]["sfx"] = [["start", "clock_tick"]]  # unknown sound
    b[5]["camera"][1]["on"] = ["prop:clock"]  # prop that does not exist
    b[0]["camera"].append({"at": 1.7, "on": ["hero"], "size": "MCU"})  # keys too close
    files, problems, warnings = planc.compile_plan(bad, vdir)
    assert problems == [] and files
    fixes = "\n".join(w for w in warnings if w.startswith("FIX "))
    for needle in (
        "cast extra",
        "beat 1 person 1: slot 'middle'",
        "beat 2 camera 2: 'zebra' is not said",
        "EWS does not fit",
        "'moonwalk'",
        "city/car_sedan: no line of this scene names it",
        "name 'bills' -> bills_2",
        "model 'chair' -> dungeon/chair",
        "look 'right' -> auto",
        "sound 'clock_tick' -> tick",
        "'prop:clock' is not a prop here",
        "under 0.8 s after the previous one",
    ):
        assert needle in fixes, needle
    clean = json.loads(files["plan.json"])
    assert clean["cast"]["extra"] != "goldman" and clean["beats"][0]["people"][0]["at"] in planc.SLOTS


def test_wrong_beat_count_is_repaired(vdir, plan):
    files, problems, warnings = planc.compile_plan({**plan, "beats": plan["beats"][:-1]}, vdir)
    assert files and not problems and any("beat 12 was missing" in w for w in warnings)
    files, problems, _ = planc.compile_plan({**plan, "beats": plan["beats"] + plan["beats"][:2]}, vdir)
    assert files and not problems


def test_garbage_plan_is_one_clear_problem(vdir):
    for junk in ({}, {"beats": []}, "nope", {"beats": "x"}):
        files, problems, _ = planc.compile_plan(junk, vdir)
        assert files is None and problems == ['the plan must be {"cast": {...}, "beats": [...]}']


def test_prop_turn_is_camera_relative():
    p = planc.Plan({"beats": []}, [])
    assert p.place("diner", "center") == [-9.25, 0, 19.9]
    assert planc._prop_extent("city/car_sedan", 1, 90) == pytest.approx(tuple(reversed(planc._prop_extent("city/car_sedan", 1, 0))))


def test_autofix_changes_only_failing_keys_and_climbs_from_the_best_state():
    plan = {
        "cast": {"a": "man", "b": "kid"},
        "beats": [
            {
                "spot": "grocery_inside",
                "people": [{"role": "a", "at": "left"}, {"role": "b", "at": "right"}],
                "props": [],
                "camera": [
                    {"at": "start", "on": ["a", "b"], "size": "FS", "angle": 0, "height": 4, "fov": 40},
                    {"at": 1.5, "on": ["a"], "size": "MS", "angle": 20, "height": 4, "fov": 40},
                ],
            }
        ],
    }
    tries = {}
    f = {"kind": "CAMIN", "key": "b011", "beat": 1, "cam": 2, "n": 9, "msg": "camera inside grocery wall"}
    assert studio.autofix(plan, [f], tries, planc.SPOTS)
    k0, k1 = plan["beats"][0]["camera"]
    assert k0["size"] == "FS" and k1["size"] == "MCU"  # only the failing key, first CAMIN try = closer
    studio.autofix(plan, [dict(f, n=3)], tries, planc.SPOTS)  # better -> the next try builds on MCU
    assert k1["size"] == "MCU" and k1["fov"] == 52
    for _ in range(30):  # tries used up -> the person moves
        studio.autofix(plan, [{"kind": "OCCL", "key": "b011", "beat": 1, "cam": 2, "n": 9, "msg": "man face behind grocery counter"}], tries, planc.SPOTS)
    assert plan["beats"][0]["people"][0]["at"] != "left"


def test_a_face_behind_a_prop_looks_over_it_then_moves_the_person():
    """M61 (popcorn video 2026-12-05): the shot framed the machine and the vendor's face sat behind its hopper. The gate
    now names that face; the repair looks over the prop first, and when that is used up the hidden person moves."""
    plan = {
        "cast": {"vendor": "woman"},
        "beats": [
            {
                "spot": "grocery_front",
                "people": [{"role": "vendor", "at": "left"}],
                "props": [{"name": "popper", "model": "thing/machine", "at": "front_left"}],
                "camera": [{"at": "start", "on": ["prop:popper"], "size": "MS", "angle": 0, "height": 2, "fov": 40}],
            }
        ],
    }
    f = {"kind": "OCCL", "key": "b010", "beat": 1, "cam": 1, "n": 71, "msg": "woman face behind prop popper (in the frame, not the subject)"}
    assert studio._cam_tries(f)[0] == "over"
    tries = {}
    assert studio.autofix(plan, [f], tries, planc.SPOTS)
    key = plan["beats"][0]["camera"][0]
    assert key["height"] == 14 and key["on"] == ["prop:popper"]  # first try: the camera looks over the hopper
    for _ in range(10):
        studio.autofix(plan, [f], tries, planc.SPOTS)
    assert plan["beats"][0]["people"][0]["at"] not in ("left", "front_left")  # tries used up: the vendor steps aside


def test_a_prop_hidden_behind_a_building_gets_the_wall_tries():
    """Trash King (2026-12-07): "prop:sand behind facade ..." matched "prop" in the low-prop list, so a beat with
    nobody in it got only the 4 OVER heights, then a director call and the 2D fallback. OCCL goes by what hides the
    subject: a facade is a wall case (smaller size, wider lens); a face behind a prop still looks over it (M61)."""
    plan = {
        "cast": {},
        "beats": [
            {
                "spot": "workshop",
                "people": [],
                "props": [{"name": "sand", "thing": "pile", "at": "center"}],
                "camera": [{"at": "start", "on": ["prop:sand"], "size": "MS", "angle": 0, "height": 8, "fov": 40}],
            }
        ],
    }
    f = {"kind": "OCCL", "key": "b080", "beat": 1, "cam": 1, "n": 34, "msg": "prop:sand behind facade THE OKLAHOMA NEWS"}
    assert studio._cam_tries(f)[0] == "CAMIN"
    assert studio._cam_tries({**f, "msg": "woman face behind prop popper (in the frame, not the subject)"})[0] == "over"
    assert studio._cam_tries({**f, "msg": "cart 0 behind counter"})[0] == "over"
    assert studio._cam_tries({**f, "msg": "man face behind woman"})[0] == "OCCL"
    tries, seen = {}, set()
    for rounds in range(30):
        if not studio.autofix(plan, [f], tries, planc.SPOTS):
            break
        k = plan["beats"][0]["camera"][0]
        seen.add((k["size"], k["fov"]))
    assert rounds > 4 and any(s != "MS" or v != 40 for s, v in seen)  # sizes and lenses, not only 4 heights
    assert "prop" in studio.GATE_HELP["OCCL"]


def test_nobody_in_frame_next_to_an_insert_frames_its_person():
    """EMPTY (2026-12-06 Makes: the count stayed flat through every camera try, then a director call): a held hand
    close-up frames the person's gesture box; a travel into a prop insert frames the beat's person with the prop; a
    travel out of one puts the person into the insert it leaves. Once per key, then the camera tries as before."""

    def plan(cams):
        return {
            "cast": {"shopper": "shopper"},
            "beats": [
                {
                    "spot": "grocery_inside",
                    "people": [{"role": "shopper", "at": "far_right"}],
                    "props": [{"name": "basket", "model": "thing/basket", "at": "back_left"}],
                    "camera": [{"at": "start", "size": "MCU", "angle": 10, "height": 6, "fov": 40, **c} for c in cams],
                }
            ],
        }

    def empty(key, cam):
        return {"kind": "EMPTY", "key": key, "beat": 1, "cam": cam, "n": 28, "f0": 284, "f1": 338, "msg": "nobody in frame (1 people in the beat)"}

    held = plan([{"on": ["shopper"]}, {"on": ["hand:shopper"]}])
    tries = {}
    assert studio.autofix(held, [empty("b031", 2)], tries, planc.SPOTS)
    assert held["beats"][0]["camera"][1]["on"] == ["arms:shopper"]
    studio.autofix(held, [empty("b031", 2)], tries, planc.SPOTS)  # still empty: the camera variations take over
    assert held["beats"][0]["camera"][1]["on"] == ["arms:shopper"]
    into = plan([{"on": ["shopper"]}, {"on": ["prop:basket"], "height": 60}])
    assert studio.autofix(into, [empty("b031~", 2)], {}, planc.SPOTS)
    assert into["beats"][0]["camera"][1]["on"] == ["prop:basket", "shopper"] and into["beats"][0]["camera"][1]["height"] == 45
    out = plan([{"on": ["prop:basket"], "height": 60}, {"on": ["shopper"]}])
    assert studio.autofix(out, [empty("b031~", 2)], {}, planc.SPOTS)
    assert out["beats"][0]["camera"][0]["on"] == ["prop:basket", "shopper"] and out["beats"][0]["camera"][1]["on"] == ["shopper"]
    people = plan([{"on": ["shopper"]}, {"on": ["shopper"]}])  # no insert: nothing to give a person, the camera tries run
    assert studio.autofix(people, [empty("b031~", 2)], {}, planc.SPOTS)
    assert all(k["on"] == ["shopper"] for k in people["beats"][0]["camera"])
    assert "EMPTY" in studio.GATE_HELP


def test_the_log_names_the_failing_gate_kinds():
    """the autofix and repair-round log lines say which checks failed, so a rise in repair rounds can be traced (M61)"""
    fails = [
        {"kind": "OCCL", "msg": "woman face behind prop popper (in the frame, not the subject)"},
        {"kind": "OCCL", "msg": "man face behind cart 0"},
        {"kind": "CROP", "msg": "man top out"},
    ]
    assert studio._kinds(fails) == "CROP 1, OCCL 2 (1 not the subject)"
    assert studio._kinds([]) == "none"


def test_logic_failures_move_the_person():
    plan = {
        "cast": {"a": "man", "b": "kid"},
        "beats": [
            {
                "spot": "bank",
                "people": [{"role": "a", "at": "left", "walk": {"to": "far_right", "start": "start", "seconds": 2}}, {"role": "b", "at": "right"}],
                "props": [],
                "camera": [],
            }
        ],
    }
    f = {"kind": "LOGIC", "key": "b01", "beat": 1, "cam": None, "n": 4, "msg": "PP kid/man"}
    assert studio.autofix(plan, [f], {}, planc.SPOTS)
    a = plan["beats"][0]["people"][0]
    assert "walk" not in a and a["at"] == "far_right"  # the walk is dropped, he stands where he was going


def test_director_chain_escalates_to_claude():
    cfg = {"studio": {"director": "freellm", "repair_rounds": 3, "rescue": True, "rescue_model": "opus", "rescue_rounds": 2}}
    assert studio.directors(cfg, object(), lambda *a, **k: "") == [(("freellm", None), 3), (("claude", "opus"), 2)]
    assert studio.directors(cfg, None, lambda *a, **k: "") == [(("claude", "opus"), 2)]
    cfg["studio"].update(director="claude", claude_model="sonnet")
    assert studio.directors(cfg, None, lambda *a, **k: "") == [(("claude", "sonnet"), 3), (("claude", "opus"), 2)]
    # FreeLLMAPI running (it still judges for free) does not put it in the director chain
    assert studio.directors(cfg, object(), lambda *a, **k: "") == [(("claude", "sonnet"), 3), (("claude", "opus"), 2)]
    assert studio.directors({"studio": {**cfg["studio"], "rescue": False}}, None, None) == []


def test_slots_turn_with_the_spot():
    p = planc.Plan({"beats": []}, [])
    assert p.place("bank", "right") == [23.5, 0, 6.4]  # camera on +z: right = +x
    assert p.place("diner", "right") == [-10.35, 0, 19.9]  # camera on -z: right = -x
    assert p.place("street", "right") == [0.0, 0, 12.1]  # camera down the street: right = -z


def test_each_language_casts_from_its_own_table():
    """English videos see the Western cast (robbers with masks, detective...), Hindi videos the Indian cast; every
    listed id exists in the engine (Who), and no id is in both tables"""
    tables = {lang: studio.cast_ids(lang) for lang in ("en", "hi")}
    assert {"goldman", "robber", "robber2", "robber3", "detective", "pirate", "captain"} <= set(tables["en"])
    assert {"hero_hustler", "chaiwala", "kirana_owner", "auto_driver", "dadi"} <= set(tables["hi"])
    assert not set(tables["en"]) & set(tables["hi"]) and set(tables["en"]) | set(tables["hi"]) <= set(planc.WHO)
    en, hi = studio.director_brief("en"), studio.director_brief("hi")
    assert "`robber3`" in en and "`chaiwala`" not in en and "`chaiwala`" in hi and "`goldman`" not in hi
    assert "mask" in en and "costumes" in en
    assert {"bachcha", "bachchi"} <= set(tables["hi"])  # Hindi stories have children too


def test_a_foreign_cast_id_is_recast_from_the_own_table():
    """a Hindi plan that casts the English banker/kid gets Indian people of the same kind; unknown ids stay for the
    compiler; an English plan is left alone"""
    plan = {"cast": {"hero": "hero_hustler", "boss": "banker", "child": "kid", "x": "nobody"}, "beats": []}
    out, fixes = studio.own_cast(plan, "hi")
    assert out["cast"]["hero"] == "hero_hustler" and out["cast"]["x"] == "nobody"
    assert out["cast"]["boss"] in studio.cast_ids("hi") and out["cast"]["child"] in ("bachcha", "bachchi")
    assert len(fixes) == 2 and all(f.startswith("FIX cast") for f in fixes) and plan["cast"]["boss"] == "banker"
    assert studio.own_cast({"cast": {"hero": "goldman"}}, "en") == ({"cast": {"hero": "goldman"}}, [])


def test_director_brief_quotes_the_skill():
    for lang, own, foreign, cast in (("en", "- bank:", "- railway_platform:", "goldman"), ("hi", "- railway_platform:", "- diner:", "hero_hustler")):
        b = studio.director_brief(lang)
        for needle in (
            "# The shot plan",
            "Camera rules (03_CAMERA_GRAMMAR.md)",
            "Edit only at a location",
            cast,
            own,
            "dungeon/chest_gold",
            '"give"',
            "eureka",
            "shock",
        ):
            assert needle in b, (lang, needle)
        assert foreign not in b, (lang, foreign)  # each language sees only its own world
        assert len(b) < 40000, (lang, len(b))  # fits any free model's context with room for the script


def test_world_spots_cover_where_words():
    """every spot where.json can send a line to is in that language's brief"""
    for lang in ("en", "hi"):
        ws = set(studio.world_spots(lang))
        assert {s for e in planc.WHERE["places"] for s in e[lang]} <= ws, lang


def test_gate_report_becomes_failures(tmp_path, monkeypatch):
    (tmp_path / "keymap.json").write_text(json.dumps({"b01": [[1, 1], [1, 2]], "b03": [[3, 1], [4, 1], [4, 2]]}))
    out = (
        "FAIL   OCCL b032              x 29  f64-120  man face behind youngwoman\n"
        "FAIL   LOGIC b04              x  3  f200-210  PP man/kid\nwarn   EDGE b010   x 2  f1-2  edge\n\nGATES: FAIL  hard=32"
    )
    monkeypatch.setattr(studio, "run", lambda *a, **k: type("R", (), {"stdout": out, "stderr": "", "returncode": 1})())
    ok, _, fails = studio.gates("x", tmp_path)
    assert not ok and len(fails) == 2
    assert fails[0]["text"].startswith("beat 4 camera 2 (2.1-4.0 s): OCCL x29") and "other angle" in fails[0]["text"]
    assert (fails[0]["beat"], fails[0]["cam"], fails[0]["n"]) == (4, 2, 29)
    assert fails[1]["text"].startswith("beat 4 (6.7-7.0 s): LOGIC x3") and fails[1]["cam"] is None


def test_waiver_counts_checked_frames_not_points():
    """the gate prints one entry per failing face point: "CROP x12 f1012-1014" is 2 checked frames, a glitch"""
    f = lambda kind, n, f0, f1: {"kind": kind, "n": n, "f0": f0, "f1": f1}
    assert studio._frames(f("CROP", 12, 1012, 1014)) == 2  # framing gates check every 2nd frame
    assert studio._frames(f("CROP", 12, 1000, 1040)) == 12  # a long stretch is never a glitch
    assert studio._frames(f("FLOOR", 3, 0, 2)) == 3  # FLOOR checks every frame
    assert studio._frames(f("OCCL", 1, 5, 5)) == 1
    assert studio._frames(f("NEWKIND", 4, 0, 4)) == 4  # an unknown kind never gets the every-2nd-frame discount


@pytest.mark.slow
@pytest.mark.skipif(not (studio.CODE / "node_modules" / "remotion").exists(), reason="run npm ci in the kit's code/ first")
def test_sample_plan_passes_the_kit_gates(tmp_path, sample, plan):
    vid = "zz_pytest_gates"
    vdir = studio.CODE / "src" / "videos" / vid
    try:
        vdir.mkdir(parents=True, exist_ok=True)
        _timeline(vdir, sample("en"))
        files, problems, _ = planc.compile_plan(plan, vdir)
        assert not problems
        planc.write(files, vdir)
        ok, _report, fails = studio.gates(vid, vdir)
        assert ok, fails
    finally:
        import shutil

        shutil.rmtree(vdir, ignore_errors=True)


def test_hindi_captions_are_roman_hinglish_on_the_voice_timings():
    script = {"scenes": [{"line": "बात सच है", "caption": "baat sach hai"}, {"line": "ये भी", "caption": "ye bhi sach"}]}
    timeline = [
        {"words": [{"word": "बात", "start": 0.0, "end": 0.3}, {"word": "सच", "start": 0.35, "end": 0.6}, {"word": "है", "start": 0.65, "end": 0.9}]},
        {"words": [{"word": "ये", "start": 1.2, "end": 1.4}, {"word": "भी", "start": 1.45, "end": 1.8}]},
    ]
    w = studio.caption_words(script, timeline)
    assert [x["w"] for x in w] == ["baat", "sach", "hai", "ye", "bhi", "sach"]
    assert w[1]["s"] == 0.35  # same count: exact voice timings
    assert w[3]["s"] == 1.2 and w[-1]["e"] <= 1.8  # other count: spread over the line
    assert [x["w"] for x in studio.caption_words({"scenes": [{"line": "hi there"}]}, [{"words": [{"word": "hi", "start": 0, "end": 1}]}])] == ["hi"]


def test_build_escalates_from_free_model_to_claude(tmp_path, monkeypatch):
    """free model: one 502, then plans that never pass -> Claude gets the best failed plan + its problems and wins"""
    cfg = {"studio": {"director": "freellm", "repair_rounds": 2, "rescue": True, "rescue_model": "opus", "rescue_rounds": 1}}
    seen = []

    def solve(cfg_, vid, vdir, plan, label):
        ok = plan.get("by") == "claude"
        return {"ok": ok, "plan": plan, "files": {}, "fails": [], "warnings": [], "problems": [] if ok else ["beat 1: still bad"], "report": ""}

    def direct(cfg_, script, beats, director, budget, call_claude, work, plan=None, notes=None):
        seen.append((director[0], plan is not None, bool(notes)))
        if director[0] == "freellm" and len(seen) == 1:
            raise RuntimeError("HTTP 502")
        return {"by": director[0]}

    monkeypatch.setattr(studio, "solve", solve)
    monkeypatch.setattr(studio, "direct", direct)
    with pytest.raises(RuntimeError, match="still fails"):  # free model only: 502 -> nothing to fall back on
        studio.build({"studio": {**cfg["studio"], "rescue": False}}, {}, [], "v", tmp_path, object(), None, None, "v1", tmp_path)
    seen.clear()
    monkeypatch.setattr(studio, "direct", direct)
    res = studio.build(cfg, {}, [], "v", tmp_path, object(), lambda *a, **k: "", {"by": "freellm"}, "v1", tmp_path)
    assert res["ok"] and res["plan"]["by"] == "claude"
    assert seen[-1] == ("claude", True, True)  # Claude starts from the failed plan WITH its problems
    assert len(list((tmp_path / "versions" / "v1" / "rounds").glob("round_*.json"))) >= 2


def test_the_round_log_says_when_the_free_models_wrote_the_plan(tmp_path, monkeypatch, capsys):
    """Claude out (usage limit): brain.call_claude hands the director prompt to the free models, so the round log names
    them, not the Claude model that was asked (2026-12-06 logs said claude:opus for free-model plans)"""
    from pipeline import brain

    cfg = {"studio": {"director": "claude", "claude_model": "sonnet", "repair_rounds": 1, "rescue": False}}
    calls = []

    def solve(cfg_, vid, vdir, plan, label):
        ok = plan["n"] == 2
        return {"ok": ok, "plan": plan, "files": {}, "fails": [], "warnings": [], "problems": [] if ok else ["beat 1: bad"], "report": ""}

    def direct(cfg_, script, beats, director, budget, call_claude, work, plan=None, notes=None):
        calls.append(director)
        if len(calls) == 2:
            brain.USED["free"] += 1  # the repair call: Claude hit its limit, a free model answered
        return {"n": len(calls)}

    monkeypatch.setitem(brain.USED, "free", 0)
    monkeypatch.setattr(studio, "solve", solve)
    monkeypatch.setattr(studio, "direct", direct)
    assert studio.build(cfg, {}, [], "v", tmp_path, None, lambda *a, **k: "", None, "v1", tmp_path)["ok"]
    out = capsys.readouterr().out
    assert "v1 round 1 (claude:sonnet): 1 plan problem(s)" in out
    assert "v1 round 2 (freellm, Claude out): PASS" in out
    assert json.loads((tmp_path / "versions" / "v1" / "rounds" / "round_02.json").read_text())["director"] == "freellm, Claude out"
    # v2: make() writes the judge's fixes itself and passes the plan in, with who wrote it
    free = brain.USED["free"]
    brain.USED["free"] += 1
    assert studio._author(("claude", "sonnet"), free) == "freellm, Claude out"
    assert studio._author(("claude", "sonnet"), brain.USED["free"]) == "claude:sonnet"
    assert studio._author(("freellm", None), free) == "freellm"
    studio.build(cfg, {}, [], "v", tmp_path, None, lambda *a, **k: "", {"n": 2}, "v2", tmp_path, author="freellm, Claude out")
    assert "v2 round 1 (freellm, Claude out): PASS" in capsys.readouterr().out


def test_the_named_place_is_the_place_we_see():
    assert planc.place_named("He walked into a bank with a plan")["en"][0] == "bank_lobby"
    assert planc.place_named("the bank vault would not open")["en"][0] == "bank_vault"
    assert planc.place_named("she sold baasi phoolon near the mandir")["hi"][0] == "temple_stall"
    assert planc.place_named("a cashier handed him the flowers at home") is None  # objects / people are not places
    _, allowed = planc.place_spots("he stood outside the bank", ["street"])
    assert allowed[0] == "bank"  # outside -> the town sidewalk
    _, allowed = planc.place_spots("he walked into the bank", ["street"])
    assert allowed[0] == "bank_lobby" and "street" not in allowed


def test_normalize_moves_a_beat_to_the_place_its_line_names(tmp_path):
    script = {"scenes": [{"line": "He needed money fast."}, {"line": "So he went to the bank and begged."}, {"line": "They laughed at him."}]}
    _timeline(tmp_path, script)
    beat = lambda spot: {"spot": spot, "people": [{"role": "hero", "at": "center"}], "camera": [{"at": "start", "on": ["hero"], "size": "MS"}]}
    plan, fixes = planc.normalize(
        {"cast": {"hero": "goldman"}, "beats": [beat("grocery_inside"), beat("street"), beat("street")]}, planc.read_timeline(tmp_path)
    )
    assert [b["spot"] for b in plan["beats"]] == ["grocery_inside", "bank_lobby", "bank_lobby"]
    assert any("beat 2" in f and "bank_lobby" in f for f in fixes)
    assert any("beat 3" in f and "stays at bank_lobby" in f for f in fixes)


def test_top_down_inserts_are_for_props_only(vdir, plan):
    """13_REFERENCE_BLUEPRINT G5: a key that frames props only may look down to 80 degrees (desk, bowl, grave inserts);
    a key on people stays <= 45 (the drawn cards are upright: from above they flatten)."""
    p = copy.deepcopy(plan)
    cam = p["beats"][2]["camera"]
    cam[0].update({"on": ["prop:basket"], "size": "CU", "height": 75})
    cam[1].update({"height": 75})  # on the shopper: clamped
    files, problems, _warnings = planc.compile_plan(p, vdir)
    assert problems == []
    takes = files["takes.ts"]
    assert "'prop:basket', 'CU', " in takes.replace('"', "'") and ", 75.0, " in takes
    assert takes.count(", 75.0, ") == 1 and planc.max_height(["prop:x"]) == 80 and planc.max_height(["prop:x", "hero"]) == 45


def test_beat_weather_falls_outdoors_only_and_carries_on(vdir, plan):
    """13_REFERENCE_BLUEPRINT G3: a plan can ask for snow / rain (the Bell reference's snowy night). It carries on like
    light, falls only at outdoor beats (grocery_front, not inside), and 'none' stops it."""
    files, problems, _ = planc.compile_plan(plan, vdir)
    assert problems == [] and "Fx" not in files["set.tsx"]  # no weather asked: nothing extra
    p = copy.deepcopy(plan)
    p["beats"][1]["weather"] = "snow"  # grocery_front
    p["beats"][6]["weather"] = "none"
    files, problems, _ = planc.compile_plan(p, vdir)
    assert problems == []
    st = files["set.tsx"]
    assert "const WX: [number, string][] = [[S('b01'), ''], [S('b02'), 'snow'], [S('b03'), ''], [S('b05'), 'snow'], [S('b07'), '']];" in st
    assert "weather={!!wx(f)}" in st and "<Fx kind={wx(f) as FxKind}" in st


def test_relight_changes_the_light_inside_a_beat(vdir, plan):
    """13_REFERENCE_BLUEPRINT G6: 'by nightfall' inside one shot. The light switches mid-beat under an 8-frame dissolve
    (a quick time-lapse) and stays for the next beats."""
    p = copy.deepcopy(plan)
    p["beats"][4]["relight"] = {"light": "night", "at": 1.0}
    files, problems, _ = planc.compile_plan(p, vdir)
    assert problems == []
    look = files["look.ts"]
    assert "[R.b05 + 1.00, 'night']" in look and "[R.b05 + 1.00, 8]" in look
    tod = look.split("export const TOD")[1].split("\n")[0]
    assert tod.index("'night'") < len(tod) and "'day']" not in tod.split("'night'")[1]  # nothing switches back by itself


def test_lying_down_is_an_action_framed_from_above(vdir, plan):
    """13_REFERENCE_BLUEPRINT G9: 'lie' is an action of the shared skeleton (renderer, camera and gates agree); a key on
    someone lying looks down at least 12 degrees (eye level on a body 0.3 m up put the camera under the floor)."""
    assert "lie" in planc.ACTS
    p = copy.deepcopy(plan)
    p["beats"][2]["people"][0]["acts"] = [["start", "lie", "closed"]]
    files, problems, _warnings = planc.compile_plan(p, vdir)
    assert problems == [] and "'lie', 'closed'" in files["stage.ts"]
    keys = [l for l in files["takes.ts"].splitlines() if "K(R.b03" in l]
    assert keys and all(", 12.0, " in k for k in keys)


def test_pass_through_edit_is_a_zoom_dissolve(vdir, plan):
    """13_REFERENCE_BLUEPRINT G6: edit 'through' = a 9-frame dissolve flagged as a pass-through (the render zooms both shots)"""
    p = copy.deepcopy(plan)
    p["beats"][2]["edit"] = "through"
    files, problems, _ = planc.compile_plan(p, vdir)
    assert problems == [] and "[R.b03, 9, 1]" in files["look.ts"] and "[number, number, number?][]" in files["look.ts"]
    assert "grave_section" in planc.SPOTS and planc.SPOTS["grave_section"]["max"] == "EWS"


def test_back_view_action_and_expression_decals(vdir, plan):
    """13_REFERENCE_BLUEPRINT G9 extras: 'away' turns the drawing's back to the camera; blush (fake) and impact lines
    (shock / surprised) are drawn automatically from the expression, so they cost the director no plan text"""
    assert "away" in planc.ACTS
    p = copy.deepcopy(plan)
    p["beats"][4]["people"][0]["acts"] = [["start", "away", "neutral"]]
    files, problems, _ = planc.compile_plan(p, vdir)
    assert problems == [] and "'away', 'neutral'" in files["stage.ts"]
    src = (planc.ENGINE / "chars" / "card" / "CardChar.tsx").read_text(encoding="utf-8")
    assert "e3 === 'fake'" in src and "e3 === 'shock' || e3 === 'surprised'" in src


def test_reel_brain_skills_have_packets_and_real_library_ids():
    """the 4 reel skills (brains/: free = strict, claude = principles; en + hi) carry the packets the pipeline copies
    into prompts, and every id their menus name exists in the model index or things.json"""
    idx = json.loads((KIT / "code" / "public" / "models" / "index.json").read_text(encoding="utf-8"))
    things = json.loads((KIT / "library" / "environments" / "things.json").read_text(encoding="utf-8"))
    for who in ("free-en", "free-hi", "claude-en", "claude-hi"):
        text = (KIT / "brains" / who / "SKILL.md").read_text(encoding="utf-8")
        assert re.match(rf"---\nname: reel-{who}\ndescription: .+\n---\n", text), who
        packets = dict(re.findall(r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", text, re.DOTALL))
        assert {"reel_script", "reel_director", "reel_menu"} <= set(packets), who
        assert '"style": "reel"' in text, who
        ids = set(re.findall(r"\b([a-z][a-z0-9]*(?:_[a-z0-9]+)+(?:__[a-z_]+)?)\b", packets["reel_menu"]))
        missing = [i for i in ids if f"blend/{i}" not in idx and i.split("__")[0] not in things]
        assert not missing, (who, missing)
    assert (
        len(
            re.findall(
                r"^\d\.",
                dict(
                    re.findall(
                        r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", (KIT / "brains" / "free-en" / "SKILL.md").read_text(encoding="utf-8"), re.DOTALL
                    )
                )["reel_director"],
                re.MULTILINE,
            )
        )
        >= 8
    )  # free = strict
