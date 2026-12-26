"""The four skills that work alone (sz/ours/skills/build.py): nothing of ours slips in, one language each, one start file."""
import importlib.util
import json
import os
import re
import subprocess
import sys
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


@pytest.mark.slow
def test_the_script_step_of_a_built_skill_without_the_automation(tmp_path):
    """A judge's fix is repaired and read again; the next reader is told what the last one named; "unsure" about a style never blocks a script."""
    home = B.build("org-claude-english", tmp_path).studio

    def studio(*a, ok=(0,)):
        r = subprocess.run([sys.executable, "studio.py", *a], check=False, cwd=home, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        assert r.returncode in ok, r.stdout[-1500:] + r.stderr[-1500:]
        return r.stdout

    def answer(**a):
        q = next(f for f in (home / "org/ws/qc/ride/judge").glob("*.ask.md") if not f.with_name(f.name.replace(".ask.md", ".answer.json")).exists())
        text = q.read_text(encoding="utf-8")
        sha = re.search(r'"film_sha": "(\w{16})"', text)[1]
        q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text(json.dumps({"film_sha": sha, "sight": "none", "answers": {}, **a}), encoding="utf-8")
        return text

    studio("new", "ride", "--topic", "the 1904 marathon", "--voice", "edge:en-GB-RyanNeural", "--style", "object_road", "--mood", "funny")
    studio("brief", "ride", "script")
    assert "Take its idea, not its numbers" in (home / "work/ride/brief_script.md").read_text(encoding="utf-8")
    ep = home / "org/ws/episodes/ride"
    ep.joinpath("design.md").write_text("The man in the car. Needs: a car.\n", encoding="utf-8")
    lines = json.loads((Path(__file__).parent / "fixtures" / "skill_script.json").read_text(encoding="utf-8"))
    ep.joinpath("lines.json").write_text(json.dumps(lines), encoding="utf-8")
    studio("judge", "ride", "script", ok=(3,))
    fault = {"about": "story", "severity": "blocking", "file": "lines.json", "where": "l12", "what": "nobody knows who he is", "viewer": "is lost", "fix": "say the winner"}
    assert "judged_before" not in answer(verdict="fix", findings=[fault]).split("PACKET:")[1]
    assert "Repair exactly these" in studio("judge", "ride", "script", ok=(1,))
    lines["lines"][11]["text"] = "The winner has to be carried off on a stretcher."
    ep.joinpath("lines.json").write_text(json.dumps(lines), encoding="utf-8")
    studio("judge", "ride", "script", ok=(3,))
    asked = answer(verdict="pass", findings=[]).split("PACKET:")[1]
    assert "nobody knows who he is" in asked and '"l11"' in asked.split("unchanged_lines")[1].split("]")[0] and '"l12"' not in asked.split("unchanged_lines")[1].split("]")[0]
    assert "SCRIPT: PASS" in studio("judge", "ride", "script")
    assert "approve" in studio("voice", "ride", ok=(1,)) and studio("approve", "ride", "script", "yes")


def test_a_hindi_voice_is_compared_by_sound_not_by_spelling():
    spec = importlib.util.spec_from_file_location("hear", ROOT / "sz/ours/skills/src/hear.py")
    H = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(H)
    for a, b in (("घड़ी", "गड़ी"), ("ज़्यादा चाय", "ज्यादा चाए"), ("टिन की नक़ली घड़ी", "टिंकी नकली गड़ी"), ("ठग", "ठख"), ("मुफ़्त", "मुझ्त"), ("मुस्कुराई भैया चाय दो", "मुस्कृराए बहया चाए डो")):
        assert H.alike(a, b), (a, b)
    for a, b in (("घड़ी", "चाय"), ("औरत", "आदमी"), ("चार", "पाँच"), ("असली", "नक़ली"), ("पहली", "दूसरी"), ("मुफ़्त", "महँगी"), ("दो", "तीन"), ("है", ""), ("और दूसरी बिल्कुल चुप औरत हँसकर बोली", "अरत")):
        assert not H.alike(a, b), (a, b)
    good, bad = H.compare("l1", "घड़ी चार बजे बोली".split(), "गड़ी पाँच बजे बोली".split())
    assert bad and not good
