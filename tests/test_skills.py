"""The four skills that work alone (sz/ours/skills/build.py): nothing of ours slips in, one language each, one start file."""
import importlib.util
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("skills_build", ROOT / "sz" / "ours" / "skills" / "build.py")
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)


def test_our_own_words_are_rewritten_and_the_rest_stays():
    t = B.clean('python -m pipeline.sz_voice sz/ws/episodes/x "a\\nCons & Coins: b" (owner, 26 Dec) SZ18 size sz.x C:/Users/Asus/a/b.mp4 "sz" / "ours"')
    assert "python -m desk.org_voice org/ws/episodes/x" in t and "\\nthe channel: b" in t and "M18" in t and "sz.x" in t and '"org" / "ours"' in t
    assert not B.LEAKS.search(t) and "owner" not in t
    assert B.name("studio/org/ours/tools/sz_rules.py").endswith("org_rules.py") and B.name("studio/sound/sfx/sz/a.opus").endswith("sfx/org/a.opus")


def test_the_hindi_skill_takes_only_the_engine_parts_it_needs():
    hi, en = B.engine_needed("hi"), B.engine_needed("en")
    assert {"core/stage.js", "cast/figure.js", "main.js", "sets/kitchen.js"} <= hi < en | {"main.js"}
    assert not {"props/tiger.js", "props/loco.js", "sets/depot.js", "examples/golden-spike/film.js"} & hi


@pytest.mark.parametrize("sid", B.SKILLS)
def test_the_start_file_is_for_one_maker_and_one_language(sid, tmp_path):
    s = B.Skill(sid, tmp_path)
    B.words(s)
    B.brains(s)
    t = (s.dir / "SKILL.md").read_text(encoding="utf-8")
    assert t.startswith(f"---\nname: {sid}\ndescription: ") and "<!--" not in t and "{{" not in t
    assert ("Your freedom is full" in t) == (s.who == "claude") and ("Your freedom is small" in t) == (s.who == "free")
    assert ("Devanagari" in (s.dir / "guide" / "script.md").read_text(encoding="utf-8")) == (s.lang == "hi")
    rules = (s.studio / "brain" / f"{s.who}-{s.lang}" / "RULES.md").read_text(encoding="utf-8")
    assert {"org_steps", "org_script", "org_film", "org_sound"} <= set(re.findall(r"packet:(\w+)", rules)) and "packet:step_camera" in (s.studio / "brain" / "director" / "RULES.md").read_text(encoding="utf-8")
    assert not B.leaks(s)


@pytest.mark.slow
def test_a_whole_skill_is_built_without_a_leak(tmp_path):
    s = B.build("org-free-hindi", tmp_path)
    assert not B.leaks(s) and (s.studio / "studio.py").exists() and not (s.studio / "org" / "ours" / "lib" / "en").exists()
