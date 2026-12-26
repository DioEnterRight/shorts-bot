"""The film maker walks the director's steps. Everything that thinks, draws or renders is a stand-in here; the walk, the records and the gates are the real ones."""

import json

import pytest

from pipeline import director, sz_make

STORY = {"slug": "tin-key", "lang": "en", "niche": "heist", "mood": ["funny"], "topic": "a tin key", "facts": ["a key was made of tin", "it opened one door"], "sources": [{"name": "a"}, {"name": "b"}]}
SCRIPT = json.dumps({"lines": [{"id": "l1", "text": "A tin key opened one door.", "shows": ["key"]}], "models": [], "design": ["l1: the key lies on the table by the lamp, an old hand takes it"]})


class Studio:
    """Stand-ins that keep a diary. verdicts: per step what the director says, one after the other (the last one stays)."""

    def __init__(self, tmp_path, monkeypatch, verdicts=None, final=None, touch=(), holds=None):
        self.holds = list(holds or ["pass"])
        self.diary, self.left, self.finals, self.touch = [], {k: list(v) for k, v in (verdicts or {}).items()}, list(final or ["pass"]), set(touch)
        for name in ("LOOK", "VARIETY", "SOUND"):
            monkeypatch.setenv(f"SZ_{name}_HISTORY", str(tmp_path / f"{name}.json"))
        monkeypatch.setattr(director, "film_sha", lambda ep: (ep / "film.js").read_text() if (ep / "film.js").exists() else "none")
        monkeypatch.setattr(sz_make.look, "plan_episode", lambda ep, *a, **k: self.diary.append("look plan"))
        self.ep = tmp_path / "ws" / "episodes" / "tin-key"
        self.heard, self.design = 0, ""
        self.do = {k: (lambda ep, k=k: self.diary.append(k)) for k in ("voice", "workspace", "style_target", "hook", "hook_sound", "thumb")} | {"film": self.film, "listen": self.listen}

    def say(self, step):
        row = self.left.get(step) or ["pass"]
        return row.pop(0) if len(row) > 1 else row[0]

    def record(self, step, verdict, worker="claude"):
        """A verdict "machine" = the rules failed and nobody read the pictures. Whoever reads a stage calls every earlier fault gone."""
        gone = [director.one_draw.key(f) for f in director.open_faults(self.ep, step)] if step in director.DRAWN else []
        director.write_record(self.ep, step, {"verdict": "fix" if verdict == "machine" else verdict, "judge": "machine" if verdict == "machine" else "claude", "gone": gone, "worker": worker,
                                              "fixes": [] if verdict == "pass" else [{"kind": "judge:blocking", "what": f"{step} is wrong", "where": "3 s"}]}, director.film_sha(self.ep))

    def check(self, ep, primary=None, look_at=True):                     # director.repairs, without its rules and judge
        v = self.holds.pop(0) if len(self.holds) > 1 else self.holds[0]
        self.diary.append(f"{'look at repairs' if look_at else 'rules'}:{v}")
        if v == "pass" and look_at:
            (director.qc_dir(ep) / "mid_repaired.json").write_text(json.dumps({"film": director.film_sha(ep)}), encoding="utf-8")
        return {"verdict": v, "judge": "claude", "fixes": [] if v == "pass" else [{"what": "still there"}]}

    def run(self, ep, step, maker=None, worker=None, primary=None, words=False):      # director.run_step's rounds, without its rules and judges
        for _ in range(director.MAX_ROUNDS + 1):
            v = self.say("words" if words else step)
            self.diary.append(f"{'words' if words else step}:{v}:{worker}")
            self.record("words" if words else step, v, worker)
            if v == "machine":
                v = "fix"
            elif v != "fix" or step in director.DRAWN:
                break
            worker = maker(step, "brief", [{"what": f"{step} is wrong"}]) or worker
        else:
            v = "reject"
        return {"verdict": v, "fixes": [] if v == "pass" else [{"what": f"{step} is wrong"}]}

    def listen(self, ep):
        self.heard, self.design = self.heard + 1, self.design or (ep / "design.md").read_text(encoding="utf-8")

    def film(self, ep):
        v = self.finals.pop(0) if len(self.finals) > 1 else self.finals[0]
        self.diary.append(f"film:{v}")
        if v != "silent":
            self.record("final", v)

    def pictures(self, ep, prompt):
        step = next(s for s in ("look", "rough", "mid", "final") if sz_make.PICTURE[s].format(slug=ep.name) in prompt)
        self.diary.append(f"draw {step}" + (" again" if "FIX EXACTLY" in prompt else ""))
        n = sum(x.startswith("draw") for x in self.diary)
        if step in ("look", "rough") or (step, "FIX EXACTLY" in prompt) in self.touch:
            (ep / "film.js").write_text(f"film {n}")

    def make(self, upto="final", claude=lambda p: SCRIPT, free=lambda p: SCRIPT, primary="claude", pictures=...):
        return sz_make.Film(self.ep, STORY, primary, claude, free, self.pictures if pictures is ... else pictures, self.do, self.run, check=self.check).make(upto)


def test_every_step_is_made_and_judged_in_order(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch)
    out = s.make()
    assert out["stopped_at"] is None and out["may_post"] and out["passed"] == list(director.ORDER)
    assert s.heard >= 1 and "an old hand takes it" in s.design and "design" not in json.loads((s.ep / "lines.json").read_text(encoding="utf-8"))      # the maker's own design, no stub
    assert s.diary == ["words:pass:claude", "voice", "script:pass:claude", "look plan", "workspace", "draw look", "style_target", "look:pass:claude", "draw rough", "rough:pass:claude",
                       "draw mid", "rules:pass", "hook", "mid:pass:claude", "draw final", "thumb", "film:pass"]
    assert (director.qc_dir(s.ep) / "director_start.json").exists()          # the mistakes were read before the first word
    j = json.loads((s.ep / "lines.json").read_text(encoding="utf-8"))
    assert j["facts"] == STORY["facts"] and j["lang"] == "en"


def test_named_fixes_go_back_to_the_maker(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, {"script": ["fix", "pass"], "rough": ["machine", "pass"]})
    assert s.make()["may_post"]
    assert s.diary.count("voice") == 2 and "draw rough again" in s.diary      # a changed script is read again; the machine rules draw no film


def test_no_voice_line_before_the_words_have_passed(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, {"words": ["fix", "fix", "pass"]})
    assert s.make()["may_post"] and s.diary[:5] == ["words:fix:claude", "words:fix:claude", "words:pass:claude", "voice", "script:pass:claude"]
    s = Studio(tmp_path / "b", monkeypatch, {"words": ["fix"]})
    assert s.make()["stopped_at"] == "script" and "voice" not in s.diary


def test_one_rough_one_mid_one_final(tmp_path, monkeypatch):
    """Owner, 26 December 2026: every fix goes into the next stage, no rough 2."""
    s = Studio(tmp_path, monkeypatch, {"rough": ["fix"], "mid": ["fix"]}, touch={("mid", True), ("final", True)})
    out = s.make()
    assert out["may_post"] and out["stopped_at"] is None and out["steps"] == {"script": "pass", "look": "pass", "rough": "fix", "mid": "fix", "final": "pass"}
    assert s.diary[s.diary.index("draw rough"):] == ["draw rough", "rough:fix:claude", "draw mid again", "rules:pass", "hook", "mid:fix:claude", "draw final again", "look at repairs:pass", "thumb", "film:pass"]


def test_a_repair_that_does_not_hold_stops_before_the_long_render(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, {"mid": ["fix"]}, holds=["pass", "fix"])
    out = s.make()
    assert out["stopped_at"] == "final" and "still there" in out["why"] and not any(d.startswith("film") for d in s.diary)
    assert s.diary.count("look at repairs:fix") == director.MAX_ROUNDS + 1


def test_a_bad_mix_makes_the_sound_again_not_the_hook(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, {"mid": ["machine", "pass"]})
    assert s.make()["may_post"] and s.diary.count("hook") == 1 and s.diary.count("hook_sound") == 1


def test_a_film_the_machine_refuses_draws_no_hook(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, holds=["fix"])
    assert s.make()["stopped_at"] == "mid" and "hook" not in s.diary


@pytest.mark.parametrize("step", ["script", "look", "rough", "mid"])
def test_a_refused_step_ends_the_film(tmp_path, monkeypatch, step):
    s = Studio(tmp_path, monkeypatch, {step: ["machine" if step in director.DRAWN else "fix"]})
    out = s.make()
    assert out["stopped_at"] == step and not out["may_post"] and f"{step} is wrong" in out["why"]
    later = director.ORDER[director.ORDER.index(step) + 1:]
    assert not [d for d in s.diary if d.split(":")[0].removeprefix("draw ") in later or d.startswith("film")]


@pytest.mark.parametrize("final", [["reject"], ["fix"], ["silent"]])
def test_a_failed_final_never_posts(tmp_path, monkeypatch, final):
    s = Studio(tmp_path, monkeypatch, final=final)
    out = s.make()
    assert out["stopped_at"] == "final" and not out["may_post"]
    assert s.diary.count(f"film:{final[0]}") == (1 if final == ["silent"] else sz_make.REPAIRS + 1)


def test_an_old_final_verdict_never_counts_for_a_new_render(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, final=["reject"])
    s.make()
    s.record("final", "pass")
    (s.ep / "film.js").write_text("changed by hand")
    s.finals = ["silent"]
    assert not s.make()["may_post"]


def test_polish_that_changes_the_picture_is_measured_not_judged_again(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, touch={("mid", False)})
    assert s.make()["may_post"]
    assert s.diary[s.diary.index("draw mid") + 1:][:3] == ["rules:pass", "hook", "mid:pass:claude"]


def test_a_fault_of_the_final_is_repaired_and_only_the_final_is_read_again(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch, final=["fix", "pass"], touch={("final", True)})
    assert s.make()["may_post"]
    assert s.diary[s.diary.index("draw final again"):] == ["draw final again", "look at repairs:pass", "thumb", "film:pass"]


def test_a_second_run_goes_on_where_the_first_stopped(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch)
    assert s.make("look")["passed"] == ["script", "look"]
    s.diary.clear()
    s.make("rough")
    assert s.diary == ["draw rough", "rough:pass:claude"]


def test_the_free_side_takes_over_the_words_and_keeps_its_name(tmp_path, monkeypatch):
    def down(p):
        raise RuntimeError("usage limit")

    s = Studio(tmp_path, monkeypatch)
    out = s.make(claude=down)
    assert "script:pass:free" in s.diary and director.record(s.ep, "script")["worker"] == "free" and out["passed"][0] == "script"


def test_without_a_picture_maker_it_says_so(tmp_path, monkeypatch):
    out = Studio(tmp_path, monkeypatch).make(pictures=None)
    assert out["passed"] == ["script"] and out["stopped_at"] == "look" and "no picture maker" in out["why"]


def test_an_answer_that_is_no_json_is_asked_for_again():
    said = iter(["sorry", "[1]", '{"a": 1}'])
    assert sz_make.answer_json(lambda p: (next(said), "free"), "x") == ({"a": 1}, "free")
    with pytest.raises(sz_make.Stopped, match="no usable answer"):
        sz_make.answer_json(lambda p: ("sorry", "free"), "x")


def test_a_story_needs_facts_two_sources_and_a_plain_name(tmp_path):
    assert sz_make.story_of("mailed-bank", None, "en")["lang"] == "en"
    for bad, why in (({**STORY, "facts": []}, "lacks facts"), ({**STORY, "sources": [{"name": "a"}]}, "two sources"), ({**STORY, "slug": "../x"}, "plain folder name")):
        f = tmp_path / "s.json"
        f.write_text(json.dumps(bad), encoding="utf-8")
        with pytest.raises(sz_make.Stopped, match=why):
            sz_make.story_of(str(f), None, "en")
    with pytest.raises(sz_make.Stopped, match="no story"):
        sz_make.story_of("nothing-like-this", None, "en")


def test_a_picture_maker_that_leaves_its_folder_is_stopped(tmp_path, monkeypatch):
    from pipeline import brain

    seen = iter([{" M a"}, {" M a", " M pipeline/director.py"}])
    monkeypatch.setattr(sz_make, "changed", lambda: next(seen))
    monkeypatch.setitem(brain.USED, "limit", None)
    monkeypatch.setitem(brain.USED, "claude", 0)
    monkeypatch.setattr(brain, "_call_claude", lambda *a: "done")
    with pytest.raises(sz_make.Stopped, match="pipeline/director.py"):
        sz_make.draw(tmp_path, "x")


def test_a_picture_maker_that_changes_the_words_is_stopped(tmp_path, monkeypatch):
    s = Studio(tmp_path, monkeypatch)

    def sly(ep, prompt):
        (ep / "lines.json").write_text((ep / "lines.json").read_text(encoding="utf-8").replace("opened one door", "opened every door"), encoding="utf-8")

    out = s.make(pictures=sly)
    assert out["stopped_at"] == "look" and "approved words" in out["why"]


def test_a_test_film_writes_its_own_memory(tmp_path, monkeypatch):
    for name in ("LOOK", "VARIETY", "SOUND"):
        monkeypatch.setenv(f"SZ_{name}_HISTORY", str(tmp_path / f"channel_{name}.json"))
    (tmp_path / "channel_LOOK.json").write_text("[1]")
    from pipeline import common, freellm

    monkeypatch.setattr(common, "DATA", common.DATA)
    sz_make.own_memory(tmp_path / "own")
    assert sz_make.look.history_path() == tmp_path / "own" / "look_history.json" and sz_make.look.history_path().read_text() == "[1]"
    assert sz_make.variety.history_path().parent == tmp_path / "own" == sz_make.sz_sound.history_path().parent
    assert freellm.common.DATA == tmp_path / "own" / "data"


def test_an_episode_brings_every_place_a_look_plan_can_name(tmp_path, monkeypatch):
    import re

    calls = []
    monkeypatch.setattr(sz_make, "sh", lambda *cmd, **k: calls.append(cmd))
    sz_make.workspace(tmp_path / "x")
    want = set(re.findall(r"import\('\.\./(sets/\w+\.js)'\)", (sz_make.ROOT / "sz" / "ours" / "lib" / "look.js").read_text(encoding="utf-8")))
    ours = {f"sets/{p.name}" for d in ("sets", "lib/en/sets", "lib/hi/sets") for p in (sz_make.ROOT / "sz" / "ours" / d).glob("*.js")}      # add-ours.mjs brings these
    assert want and want - ours <= set(calls[0][calls[0].index("--with") + 1].split(","))


def test_the_picture_maker_is_told_the_accepted_people_and_saved_models_of_its_language_only():
    en, hi = "\n".join(sz_make.ready("en")), "\n".join(sz_make.ready("hi"))
    assert "person `us_grocer` (cast/cast_en.js): village shopkeeper" in en and "model props/class40.js: locomotive, UK, 1960-1967" in en
    assert "`halwai` (cast/cast_in.js): the sweet seller" in hi and "model props/ward_bed.js" in hi
    assert "halwai" not in en and "us_" not in hi and "ward_boy" not in hi   # ward_boy is built, not accepted
    story = {"facts": ["a"], "lang": "en"}
    assert all(("us_grocer" in sz_make.picture_task(sz_make.Path("x"), s, story, "b")) == (s in ("look", "rough")) for s in sz_make.PICTURE)
