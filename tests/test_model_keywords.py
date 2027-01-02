"""Dio's model keywords (sz/ours/MODEL_KEYWORDS.md): all there word for word, and only the picked ones are judged. Offline."""

import json

from pipeline import model_keywords as mk

CLOCK = {"keywords": [{"k": "clearcoat", "where": "the case"}, {"k": "Weathering", "where": "the brass rim"}, {"k": "bloom", "where": "film"}]}


def test_the_menu_is_whole_and_short_enough_for_a_brief():
    m = mk.menu()
    assert len(m) == 62 and {"L-systems", "ACES AgX tone mapping", "fur hair foliage", "skeletal morph procedural animation"} <= set(m) and all(all(v.values()) for v in m.values())
    assert "not a checklist" in mk.maker_packet() and len(mk.maker_packet()) < 9000


def test_only_the_picked_keywords_are_asked():
    qs = " ".join(mk.questions(CLOCK))
    assert "clearcoat (the case)" in qs and "weathering (the brass rim)" in qs and "gerstner" not in qs and "bloom" not in qs      # a camera word is judged on the film
    assert mk.questions({}) == [] and mk.problems({}) == []
    assert mk.problems({"keywords": ["clear coat", {"k": "sheen"}]}) == ["'clear coat' is not in sz/ours/MODEL_KEYWORDS.md", "sheen: say where on the model it is used"]


def test_the_judge_refuses_a_wrong_pick_and_an_invented_part_but_never_a_missing_keyword(tmp_path):
    from PIL import Image

    pic = str(tmp_path / "a.png")
    Image.new("RGB", (90, 160), (90, 60, 30)).save(pic)

    def says(k1, k2, x="no"):
        return lambda prompt, files: json.dumps({"answers": {"k1": k1, "k2": k2}, "x": x, "faults": []})

    assert mk.judge(CLOCK, [pic], says("yes", "yes"))["ok"] and mk.judge(CLOCK, [pic], says("yes", "unseen"))["ok"] and mk.judge(CLOCK, [pic], says("weak", "yes"))["ok"]
    assert not mk.judge(CLOCK, [pic], says("yes", "no"))["ok"] and not mk.judge(CLOCK, [pic], says("yes", "yes", "yes"))["ok"]
    assert "every keyword" in mk.judge(CLOCK, [pic], lambda p, f: "no idea")["why"] and "no keywords" in mk.judge({}, [pic], says("yes", "yes"))["why"]
