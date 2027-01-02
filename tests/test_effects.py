"""One list of the effects we have: chosen by the film's mood, not the same set again, never a duty."""

import re
from pathlib import Path

from pipeline import effects, look, variety

ENGINE = Path(__file__).resolve().parents[1] / "sz" / "pack" / "plugin" / "skills" / "org-visual" / "engine"


def film(tmp_path, code):
    ep = tmp_path / "x"
    ep.mkdir(exist_ok=True)
    (ep / "film.js").write_text(code, encoding="utf-8")
    return ep


def test_every_effect_is_really_there_and_every_kit_file_is_listed():
    for e in effects.book().values():
        p = effects.OURS / e["file"][5:] if e["file"].startswith("ours/") else ENGINE / e["file"]
        assert p.exists() and set(e["moods"]) <= set(look.MOODS) and re.compile(e["seen"])
    if (ENGINE / "kit").exists():
        no_effect = {"mat.js", "foliage.js", "winter_trees.js"}      # materials and plants
        assert {p.name for p in (ENGINE / "kit").glob("*.js")} - no_effect == {e["file"][4:] for e in effects.book().values() if e["file"].startswith("kit/")}


def test_the_mood_comes_first_and_what_was_used_lately_later():
    ids = lambda text: re.findall(r"(?m)^- (\w+) \(", text)
    sad, funny = ids(effects.menu(["sad"], films=[])), ids(effects.menu(["funny"], films=[]))
    assert sad != funny and "sad" in effects.book()[sad[0]]["moods"] and "funny" in effects.book()[funny[0]]["moods"]
    films = [{"slug": f"f{i}", "sig": {"effects": [sad[0]]}} for i in range(3)]
    after = effects.menu(["sad"], films=films)
    assert ids(after)[0] != sad[0] and "In 3 of the last 10 films" in after and "no duty" in after


def test_what_a_film_uses_is_read_from_its_code_and_kept_for_the_next(tmp_path):
    ep = film(tmp_path, "import * as XR from './kit/xray.js';\nimport { plume, mist } from './kit/steam.js';\n// snowfall(ctx) was too much\nconst p = plume(ctx, {}), f = TR.fade(ctx);\n")
    assert sorted(effects.used(ep)) == ["fade", "plume", "xray"]
    assert variety.signature({"effects": effects.used(ep)})["effects"] == effects.used(ep)
    last = [{"slug": "old", "sig": {"effects": ["fade", "plume", "xray"]}}, {"slug": "zebra", "sig": {"effects": ["snowfall"]}}]
    assert "in old:" in effects.questions(ep, "final", last)[0] and "zebra" not in effects.questions(ep, "final", last)[0]
    assert effects.questions(ep, "look", last) == [] and effects.questions(film(tmp_path, "x"), "final", last) == []
