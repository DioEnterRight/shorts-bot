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


def test_packed_shapes_leave_the_build_untouched():
    packed = "QUJD/sz/+SZ+Dio/" * 20
    assert B.clean(f'export const DATA = "{packed}";  // sz/ours') == f'export const DATA = "{packed}";  // org/ours'
    for f in sorted((B.OURS / "lib").rglob("*.js")):      # every packed thing of both libraries
        t = f.read_text(encoding="utf-8")
        assert B.PACKED.findall(B.clean(t)) == B.PACKED.findall(t), f.name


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
    judge = (s.studio / "brain" / "director" / "RULES.md").read_text(encoding="utf-8")
    assert ("STEP BY STEP" in rules) == (s.who == "free") and "What is the one temper of this camera" in judge      # the craft: Claude's free menu is the automation's own (desk/story_craft.py), free models get steps with an example
    assert not re.search(r"(?i)lighthouse|bomber|straw|gravel|prisoner|ball and chain|\bfilm [A-E]\b", rules + judge + t + "".join(f.read_text(encoding="utf-8") for f in (s.dir / "guide").glob("*.md")))      # craft only, never the films it was learnt from
    assert {"org_steps", "org_script", "org_film", "org_sound", *(("org_craft_script", "org_craft_camera", "org_craft_film") if s.who == "free" else ())} <= set(re.findall(r"packet:(\w+)", rules)) and "packet:step_camera" in (s.studio / "brain" / "director" / "RULES.md").read_text(encoding="utf-8")
    assert not B.leaks(s)


@pytest.mark.slow
def test_a_whole_skill_is_built_without_a_leak(tmp_path):
    s = B.build("org-free-hindi", tmp_path)
    assert not B.leaks(s) and (s.studio / "studio.py").exists() and not (s.studio / "org" / "ours" / "lib" / "en").exists()
    engine = s.studio / "org/pack/plugin/skills/org-visual/engine"
    start = (engine / "film.js").read_text(encoding="utf-8")      # without it no film folder can be made; the Hindi one starts with Roman captions and Indian people
    assert start.index("romanCaptions(L)") < start.index("import('./sets/") and "CAST_IN" in start
    for m in re.findall(r"(?:from |import\()'\./([^']+)'", start):
        assert (engine / m).exists() or (s.studio / "org/ours" / m).exists() or (s.studio / "org/ours/lib/hi" / m).exists(), m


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
    assert "THREE SKETCHES" in studio("next", "ride") and "brief_sketch.md" in studio("sketch", "ride")
    (home / "org/ws/episodes/ride/sketches.json").write_text(json.dumps({"sketches": [f"{w} " + "the runner sits down in a car and the crowd cheers for him anyway. " * 5 for w in ("One", "Two", "Three")]}), encoding="utf-8")
    assert "3 FRESH JUDGES ARE NEEDED" in studio("sketch", "ride", ok=(3,))
    for q in (home / "org/ws/qc/ride/judge").glob("*.ask.md"):
        q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text('{"best": 2, "why": "it surprises", "unclear": "whose car"}', encoding="utf-8")
    assert "SKETCH 2 (votes [2, 2, 2])" in studio("sketch", "ride")
    studio("brief", "ride", "script")
    brief = (home / "work/ride/brief_script.md").read_text(encoding="utf-8")
    assert "THE STORY IS CHOSEN" in brief and "Two the runner" in brief and "whose car" in brief and "Take its idea, not its numbers" in brief and "STORY CRAFT (a menu, no template" in brief and "WHAT THE SCRIPT WANTS ALTHOUGH IT LOOKS BROKEN" in brief
    ep = home / "org/ws/episodes/ride"
    lines = json.loads((Path(__file__).parent / "fixtures" / "skill_script.json").read_text(encoding="utf-8"))
    assert "MISSING FILE: org/ws/episodes/ride/design.md" in studio("judge", "ride", "script", ok=(1,))
    ep.joinpath("design.md").write_text("x", encoding="utf-8")
    assert "lines.json (the script itself" in (said := studio("judge", "ride", "script", ok=(1,))) and "design.md is there" in said and "WRITE NOW" in brief
    ep.joinpath("lines.json").write_text('{"lines": [}', encoding="utf-8")
    assert "no valid JSON" in studio("judge", "ride", "script", ok=(1,))
    ep.joinpath("lines.json").write_text(json.dumps(lines), encoding="utf-8")
    ep.joinpath("design.md").write_text("\n".join(f"- {x['id']}: on the road by the stadium; {', '.join(x['shows'])} in the middle of the picture, morning light, the camera goes along" for x in lines["lines"]), encoding="utf-8")
    assert "two sources" in studio("judge", "ride", "script", ok=(1,))
    page = tmp_path / "page.txt"
    page.write_text("A paragraph about the weather of that week and nothing else that matters here at all.\n" * 6 + "The runner Fred Lorz dropped out with cramps at about nine miles and rode in a car.\n", encoding="utf-8")
    for n in (1, 2):
        studio("source", "ride", f"https://example.org/{n}", "--file", str(page))
    studio("judge", "ride", "script", ok=(3,))
    fault = {"about": "story", "severity": "blocking", "file": "lines.json", "where": "l12", "what": "nobody knows who he is", "viewer": "is lost", "fix": "say the winner"}
    first = answer(verdict="fix", findings=[fault]).split("PACKET:")[1]
    assert "judged_before" not in first and first.count("Fred Lorz dropped out with cramps at about nine miles and rode in a car.") >= 2
    assert "Repair exactly these" in studio("judge", "ride", "script", ok=(1,))
    lines["lines"][11]["text"] = "The winner has to be carried off on a stretcher."
    ep.joinpath("lines.json").write_text(json.dumps(lines), encoding="utf-8")
    studio("judge", "ride", "script", ok=(3,))
    asked = answer(verdict="pass", findings=[]).split("PACKET:")[1]
    assert "nobody knows who he is" in asked and '"l11"' in asked.split("unchanged_lines")[1].split("]")[0] and '"l12"' not in asked.split("unchanged_lines")[1].split("]")[0]
    assert "SCRIPT: PASS" in studio("judge", "ride", "script")
    assert "approve" in studio("voice", "ride", ok=(1,)) and studio("approve", "ride", "script", "yes")


def listener(tmp_path, lang):
    (tmp_path / "desk").mkdir()
    (tmp_path / "config.yaml").write_text(f"lang: {lang}\n", encoding="utf-8")
    (tmp_path / "desk/hear.py").write_text((ROOT / "sz/ours/skills/src/hear.py").read_text(encoding="utf-8"), encoding="utf-8")
    spec = importlib.util.spec_from_file_location("hear", tmp_path / "desk/hear.py")
    H = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(H)
    return H


def test_a_hindi_voice_is_compared_by_sound_and_another_word_is_never_the_same(tmp_path):
    H = listener(tmp_path, "hi")
    same = "घड़ी घडी, ज़्यादा ज्यादा, चाय चाए, हैं है, हिसाब हिसाप, बजते बचते, ठग ठख, रोज़ रोस, चालीस चालिस, मुँह मुह, डिब्बा डब्बा, यहीं यही, दीं दी"
    other = ("नहीं हाँ, दिन रात, आया नहीं, घड़ी चाय, औरत आदमी, चार चोर, बोला बोली, गया गई, मेरा तेरा, है था, एक दो, घर कर, पानी नानी, आज कल, खोया पाया, बड़ा छोटा, राम श्याम, मेरा मेरी, में से, "
             "काला ताला, घड़ी कड़ी, सोना रोना, पहले बाद, असली नक़ली, पहली दूसरी, चार पाँच")
    assert [p for p in same.split(", ") if not H.alike(*p.split())] == []
    assert [p for p in other.split(", ") if H.alike(*p.split())] == []
    assert H.alike("टन टन", "टंटन") and H.alike("कौन सी", "कोनसी") and H.alike("रख लिया", "रख्लिया") and not H.alike("है", "") and not H.alike("और दूसरी बिल्कुल चुप", "अरत")
    good, bad = H.compare("l1", "घड़ी चार बजे बोली".split(), "घडी पाँच बजे बोली".split())
    assert bad and not good


def test_the_leak_scan_knows_names_keys_places_and_voices(tmp_path):
    s = B.Skill("org-free-english", tmp_path)
    (s.dir / "studio/work").mkdir(parents=True)
    f = s.dir / "a.md"
    for t in ("by DioEnterRight", "D:/s6_org/x", "write to a.b@gmail.com", "ghp_" + "a1" * 12, "hf_" + "a1" * 12, "AIza" + "a1" * 12):
        f.write_text(t, encoding="utf-8")
        assert B.leaks(s), t
    f.write_text("audio, https://x.org/a, the dioptre, 45 s: see file", encoding="utf-8")
    assert not B.leaks(s)
    (s.dir / "studio/work/vo.wav").write_bytes(b"x")
    assert B.leaks(s)


def test_a_book_never_names_what_the_skill_has_not(tmp_path):
    s = B.Skill("org-free-english", tmp_path)
    for f, t in (("SKILL.md", "Read guide/film.md."), ("guide/film.md", "Write camera.json; three.js draws."), ("studio/studio.py", "load('camera.json')"), ("studio/org/ours/tools/kept.py", ""),
                 ("studio/org/ours/MODEL_STANDARD.md", "- A door opens. Run `org/ours/tools/gone.py` for it. It has a hinge.\n- a | b | see gone.py | c\nOnly gone.mjs knows.\nkept.py stays.")):
        (s.dir / f).parent.mkdir(parents=True, exist_ok=True)
        (s.dir / f).write_text(t, encoding="utf-8")
    names, code = B.there(s)
    assert B.ghosts("see camera.json, kept.py, three.js and nothing.json, `x/gone.py`", names, code) == ["nothing.json", "x/gone.py"]
    B.tidy(s)
    assert (s.dir / "studio/org/ours/MODEL_STANDARD.md").read_text(encoding="utf-8") == "- A door opens. It has a hinge.\n- a | b | see the workshop's | c\nkept.py stays."


def test_an_english_voice_is_compared_word_for_word(tmp_path):
    H = listener(tmp_path, "en")
    assert H.compare("l1", "the bank notes are gone".split(), "the banknotes are gone".split())[1] == []
    assert H.compare("l1", "he quit".split(), "he hit".split())[1]

@pytest.mark.slow
def test_a_film_is_read_whole_in_parts_by_fresh_readers(tmp_path):
    home = B.build("org-free-english", tmp_path).studio
    ep = home / "org/ws/episodes/ride"
    (ep / "out").mkdir(parents=True)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=270x480:r=30:d=8", str(ep / "out" / "rough.mp4")], check=True)
    (home / "run_test.py").write_text(
        "import sys, json\nfrom pathlib import Path\nimport studio\nfrom desk import brain\nstudio.desk(); studio.judges()\nep = Path('org/ws/episodes/ride').resolve()\nbrain.HERE['folder'] = ep / 'judge'\n"
        "try:\n    print(json.dumps(studio.watch(ep, 'rough', ep / 'weak')))\nexcept brain.Waiting as w:\n    sys.exit(studio.waiting(w, 'x'))\n", encoding="utf-8")

    def go():
        return subprocess.run([sys.executable, "run_test.py"], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})

    r = go()
    asks = sorted((ep / "judge").glob("*.ask.md"))
    assert r.returncode == 3 and len(asks) == 7 and "7 FRESH JUDGES" in r.stdout, r.stdout + r.stderr      # two parts, three of the second reader, the whole film, the edges
    for q in asks:
        assert 1 <= len(list((ep / "judge" / q.name.split(".")[0]).iterdir())) <= 8
        t = q.read_text(encoding="utf-8")
        mine = "second 0.0 to" in t
        q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text(json.dumps({"faults": [{"from": 1.0, "to": 1.2, "kind": "see-through", "who": "the man", "where": "centre", "what": "head is glass", "fix": "close it"}] if mine else []}), encoding="utf-8")
    (home / "talk_test.py").write_text((home / "run_test.py").read_text(encoding="utf-8").split("try:")[0] + "from desk import film_judge, maker_talk\nmaker_talk.scene = lambda ep: {'t': [1.0], 'things': [], 'cuts': []}\n"
        "row = {'kind': 'floating', 'strange': 'floating', 'who': 'cup', 'what': 'hangs', 'id': 'F1', 'from': 1.0, 'to': 1.2, 'where': 't1.00.jpg'}\n"
        "try:\n    film_judge.talk_stills(ep, 'rough', [row]) if sys.argv[1] == 'stills' else (studio.readers(ep, 'rough'), maker_talk.talk(ep, [row], None))\nexcept brain.Waiting as w:\n    sys.exit(studio.waiting(w, 'x'))\n", encoding="utf-8")
    for way in ("stills", "film"):      # both judges ask whoever made the film, never a stranger
        t = subprocess.run([sys.executable, "talk_test.py", way], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        assert t.returncode == 3 and "THE JUDGE ASKS YOU" in t.stdout, way + t.stdout + t.stderr
    for q in (ep / "judge").glob("*.ask.md"):
        if q not in asks:
            q.unlink()
    r = go()
    assert r.returncode == 3 and "FRESH JUDGE" in r.stdout, r.stdout + r.stderr      # the second look at the named fault
    q = next(q for q in (ep / "judge").glob("*.ask.md") if q not in asks)
    q.with_name(q.name.replace(".ask.md", ".answer.json")).write_text(json.dumps({"F1": {"says": "yes", "what": "glass", "noticed": "anyone"}}), encoding="utf-8")
    r = go()
    assert r.returncode == 0, r.stdout + r.stderr
    assert [f["kind"] for f in json.loads(r.stdout.strip().splitlines()[-1])["fixes"]] == ["judge:film-see-through"]


@pytest.mark.slow
def test_a_free_maker_swaps_what_does_not_fit_and_repairs_only_the_named_lines(tmp_path):
    home = B.build("org-free-english", tmp_path).studio

    def go(*a, ok=0):
        r = subprocess.run([sys.executable, *a], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        assert r.returncode == ok, r.stdout[-1500:] + r.stderr[-1500:]
        return r.stdout

    go("studio.py", "new", "ride", "--topic", "one keeper and a lost umbrella", "--voice", "edge:en-GB-RyanNeural", "--style", "object_road", "--mood", "playful")
    brief = home / "work/ride/brief_script.md"
    go("studio.py", "brief", "ride", "script")
    said = brief.read_text(encoding="utf-8")
    assert "WORDS OF EACH LINE" in said and '"story": "own"' in said and "heist, scam, loophole" in said and "all lines together have" in said      # the machine's own counts stand in the brief
    assert "how many people" in go("studio.py", "swap", "ride", "cast", ok=1)
    options = json.loads((home / "org/ours/variety/cast.json").read_text(encoding="utf-8"))["options"]
    seen = {json.loads((home / "org/ws/episodes/ride/variety/plan.json").read_text(encoding="utf-8"))["cast"]["id"]}
    for _ in range(3):      # a story with one person never gets a crowd, however often it is swapped
        r = subprocess.run([sys.executable, "studio.py", "swap", "ride", "cast", "--people", "1"], cwd=home, check=False, capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        if r.returncode:
            assert "nearest meaning" in r.stdout + r.stderr
            break
        got = json.loads((home / "org/ws/episodes/ride/variety/plan.json").read_text(encoding="utf-8"))["cast"]["id"]
        assert got not in seen and options[got]["p"]["people"][0] == 1
        seen.add(got)
    assert len(seen) >= 2
    (home / "run_test.py").write_text(
        "import json, sys\nfrom pathlib import Path\nimport studio\nfrom desk import marks\nstudio.desk()\nep = studio.ep_of('ride')\n"
        "studio.dump(ep / 'lines.json', {'lines': [{'id': 'l1', 'text': 'new'}, {'id': 'l2', 'text': 'new'}]})\n"
        "studio.dump(studio.qc(ep) / 'script_read.json', {'lines': {'l1': 'old', 'l2': 'old two'}})\nstudio.dump(studio.qc(ep) / 'script_named.json', [{'where': 'l1'}])\nprint(studio.kept_lines(ep))\n"
        "marks.apply(Path('in.mp4'), Path('out.mp4').resolve(), '@tester', 'Would you have opened the umbrella?')\nprint('WRONG', marks.measure(Path('out.mp4')), marks.measure(Path('small.mp4')))\n", encoding="utf-8")
    for n, size in (("in", "1080x1920"), ("small", "270x480")):
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"testsrc=s={size}:r=30:d=8", "-f", "lavfi", "-i", "sine=r=48000:d=8", "-pix_fmt", "yuv420p", "-c:a", "aac", str(home / f"{n}.mp4")], check=True)
    (home / "feel_test.py").write_text(
        "import studio, types\nimport numpy as np\nstudio.desk()\nep = studio.ep_of('ride')\nstudio.time.sleep = lambda s: None\n"
        "studio.dump(ep / 'lines.json', {'mood': ['sly'], 'lines': [{'id': 'l1', 'text': 'a'}, {'id': 'l2', 'text': 'b', 'feel': 'loud'}, {'id': 'l3', 'text': 'c', 'feel': 'low'}]})\n"
        "asked = []\ndef say(t, s, l):\n    asked.append(t[0])\n    if t[0] == 'c' and len(asked) == 3:\n        raise RuntimeError('the service stops')\n    return [(np.ones(4), [(0.0, 0.5, t[0])])]\n"
        "f = studio.spoken_once(ep, types.SimpleNamespace(speak_edge=say, speak_kokoro=None))['edge']\ns = {'rate': '+18%', 'voice': 'v'}\n"
        "try:\n    f(['a', 'b', 'c'], s, 'en')\nexcept RuntimeError:\n    pass\ngot = f(['a', 'b', 'c'], s, 'en')\nprint(asked, [m for _, m in got])\n"
        "b = studio.craft('film', ep)\nprint('EFFECTS', b.count('Not for: '), 'intended' in b, 'STEP BY STEP' in b, 'eleven questions' in studio.craft('script', ep))\n"
        "studio.dump(ep / 'timeline.json', {'film_dur': 9.0, 'words': []})\n(ep / 'film.js').write_text('sack', encoding='utf-8')\nn = {'by': 'movement', 'from': 1, 'to': 2.5, 'thing': 'sack', 'looks': 'pieces fly', 'why': 'it bursts', 'cause': ''}\n"
        "f = studio.notes_faults\nr = [len(f(ep))]\nfor x in ([], [n], [n, n], [dict(n, thing='robot')], [dict(n, to=20)], [dict(n, why='')]):\n    studio.dump(ep / 'notes.json', x)\n    r.append(len(f(ep)))\nprint('NOTES', r)\n"
        "from desk import brain\nbrain.HERE['folder'] = ep / 'x'\ntry:\n    brain.ask('F3 the cup hangs', [], to='maker')\nexcept brain.Waiting as w:\n    print('RC', studio.waiting(w, 'again'), 'You are the maker' in w.ask.read_text(encoding='utf-8'))\n"
        "studio.dump(ep / 'lines.json', {'lines': [{'id': 'l1', 'text': 'a', 'feel': 'purple'}]})\nstudio.spoken_once(ep, types.SimpleNamespace(speak_edge=say, speak_kokoro=None))\n", encoding="utf-8")
    felt = go("feel_test.py", ok=1)
    assert "['a', 'b', 'c', 'c'] [[(0.0, 0.5, 'a')], [(0.0, 0.5, 'b')], [(0.0, 0.5, 'c')]]" in felt and "EFFECTS 5 True True True" in felt and "NOTES [1, 0, 0, 0, 1, 1, 1]" in felt and "THE JUDGE ASKS YOU" in felt and "RC 3 True" in felt and "no such feeling or length: purple" in felt      # what was spoken is kept; five effects, not all
    out = go("run_test.py")
    assert "l2: old two" in out and "l1:" not in out
    assert "WRONG [] [" in out and "270x480" in out


def test_a_newer_skill_brings_its_programs_and_leaves_what_the_buyer_changed(tmp_path):
    import importlib.util

    spec = importlib.util.spec_from_file_location("skill_setup", Path(__file__).resolve().parents[1] / "sz/ours/skills/src/setup.py")
    setup = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(setup)
    new, home = tmp_path / "skill", tmp_path / "studio"
    new.mkdir(), home.mkdir()
    ships = {Path(n): new / n for n in ("a.py", "b.py", "c.py")}
    for n in ships.values():
        n.write_text("1", encoding="utf-8")
    assert setup.bring(ships, home) == []
    (home / "b.py").write_text("mine", encoding="utf-8")
    (home / "video.json").write_text("{}", encoding="utf-8")
    for n in ships.values():
        n.write_text("2", encoding="utf-8")
    assert setup.bring(ships, home) == ["b.py"] and setup.bring(ships, home) == ["b.py"]
    assert [(home / n).read_text(encoding="utf-8") for n in ("a.py", "b.py", "c.py", "video.json")] == ["2", "mine", "2", "{}"]


def test_look_picture_of_a_film_without_a_plan_makes_its_folder(tmp_path, monkeypatch):
    from pipeline import look

    ep = tmp_path / "ws" / "episodes" / "x"
    ep.mkdir(parents=True)
    for n in ("index.html", "film.js"):
        (ep / n).write_text("x", encoding="utf-8")

    def shot(cmd, **k):
        out = Path(cmd[cmd.index("--dir") + 1])
        out.mkdir(parents=True, exist_ok=True)
        (out / f"t{float(look.FRAME_AT):.2f}.jpg").write_bytes(b"jpg")
        return type("R", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    monkeypatch.setattr(look.subprocess, "run", shot)
    frames, why = look.own_frames(ep, "abc")
    assert why is None and frames[0] == ep / "look" / "frame.jpg" and frames[0].read_bytes() == b"jpg"


@pytest.mark.slow
@pytest.mark.parametrize("name", list(B.SKILLS) if hasattr(B, "SKILLS") else ["org-free-hindi", "org-claude-english"])
def test_the_books_of_a_skill_agree_with_its_rules(tmp_path, name):
    """The big check's leftovers: cuts, the story's end, the camera's sides, commands that do not exist, an unknown mood."""
    s = B.build(name, tmp_path)
    read = lambda p: (s.studio / p).read_text(encoding="utf-8")
    judge, packet = read("brain/director/RULES.md"), read("org/ours/RULES_PACKET.md")
    assert "0-20 s before the end" in judge and "3-20 s after" not in judge and "(at most 3)" in packet and "at most 2)" not in packet
    texts = "".join(p.read_text(encoding="utf-8") for p in (s.studio / "brain").glob("*/RULES.md"))
    assert "Same rules as English" not in texts and "same engine and rules as English" not in texts
    assert "90 = at their left hand" in (s.dir / "guide/camera.md").read_text(encoding="utf-8")
    assert "studio.py thing ..." not in read("org/ours/MODEL_STANDARD.md").split("## 7.")[1].split("- **")[0] and "acting.md" not in read("org/ours/LOOK_LIBRARY.md")
    r = subprocess.run([sys.executable, "studio.py", "new", "x", "--topic", "t", "--mood", "angry"], check=False, cwd=s.studio, capture_output=True, text=True, encoding="utf-8")
    assert r.returncode == 1 and "no mood 'angry'" in r.stdout + r.stderr and not (s.studio / "org/ws/episodes/x").exists()
    ep = s.studio / "org/ws/episodes/w"
    ep.mkdir(parents=True)
    (ep / "answers.json").write_text('{"topic": "t", "voice": "own", "style": "surprise", "mood": []}', encoding="utf-8")
    (ep / "timeline.json").write_text(json.dumps({"words": [{"i": 0, "w": "One", "t0": 0.1, "t1": 0.4, "line": "l1"}, {"i": 1, "w": "lever", "t0": 0.5, "t1": 0.9, "line": "l2"}]}), encoding="utf-8")
    code = "import studio as S; from pathlib import Path; print(S.spoken_at(S.ep_of('w'), 'FAIL hand-gap 0.70 s: x'), S.c_words(type('A', (), {'video': 'w'})))"
    r = subprocess.run([sys.executable, "-c", code], check=False, cwd=s.studio, capture_output=True, text=True, encoding="utf-8")
    assert "1 lever 0.50" in r.stdout and '(word 1 "lever", l2) 0' in r.stdout, r.stdout + r.stderr
