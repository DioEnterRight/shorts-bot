"""What a buyer's computer does to the skills: a broken download, another Python, a newer skill over an old studio, texts saved by Windows programs."""
import importlib.util
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[1] / "sz" / "ours" / "skills" / "src"


def fresh(home: Path):
    home.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SRC / "setup.py", home / "setup.py")
    spec = importlib.util.spec_from_file_location("buyer_setup", home / "setup.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_a_broken_download_is_loaded_again(tmp_path, monkeypatch):
    m, asked = fresh(tmp_path / "s"), []

    def load(url, to):
        asked.append(url.rsplit("/", 1)[1])
        Path(to).write_bytes(b"half")
        if len(asked) == 1:
            raise OSError("the net is gone")

    monkeypatch.setattr(m.urllib.request, "urlretrieve", load)
    monkeypatch.setattr(m.subprocess, "run", lambda *a, **k: subprocess.CompletedProcess(a, 0))
    with pytest.raises(OSError):
        m.offline_voice()
    assert not (tmp_path / "s/voice_models/kokoro.onnx").exists()
    m.offline_voice()
    assert asked == ["kokoro-v1.0.int8.onnx", "kokoro-v1.0.int8.onnx", "voices-v1.0.bin"]


@pytest.mark.parametrize(("has", "good"), [((3, 11), True), ((3, 13), True), ((3, 14), False), ((3, 15), False), ((3, 10), False)])
def test_the_studio_takes_a_python_that_has_all_packages(tmp_path, monkeypatch, has, good):
    m = fresh(tmp_path)
    monkeypatch.setattr(m.sys, "version_info", (*has, 0))
    monkeypatch.setattr(m.shutil, "which", lambda x: None)
    assert (m.python() == sys.executable) == good and (m.python() is None) != good


def test_new_models_reach_a_buyer_who_saved_a_thing(tmp_path):
    m = fresh(tmp_path / "skill")
    new, old, t = tmp_path / "new.json", tmp_path / "old.json", tmp_path / "my videos"
    put = lambda p, *rows: p.write_text(json.dumps({"entries": list(rows)}), encoding="utf-8")
    ids = lambda: [e["id"] for e in json.loads((t / m.LISTS[0]).read_text(encoding="utf-8"))["entries"]]
    put(old, {"id": "lock"}, {"id": "gone"})
    put(new, {"id": "lock"}, {"id": "drone"})
    m.bring({Path(m.LISTS[0]): old}, t)
    put(t / m.LISTS[0], {"id": "lock"}, {"id": "gone"}, {"id": "own:kite"})
    assert m.bring({Path(m.LISTS[0]): new}, t) == [] and ids() == ["lock", "drone", "own:kite"]
    assert m.bring({Path(m.LISTS[0]): new}, t) == [] and ids() == ["lock", "drone", "own:kite"]


def test_a_text_saved_by_a_windows_program_is_read(tmp_path):
    code = (SRC / "studio.py").read_text(encoding="utf-8")
    space = {"Path": Path}
    exec(re.search(r"(?s)def plain\(.*?(?=\n\n\ndef )", code)[0], space)  # noqa: S102 - our own function, without the studio's start
    (tmp_path / "lines.json").write_text('{"story": "own", "t": "घड़ी"}', encoding="utf-8-sig")
    (tmp_path / "notes.json").write_text("[]", encoding="utf-16")
    space["plain"](tmp_path)
    assert json.loads((tmp_path / "lines.json").read_text(encoding="utf-8"))["t"] == "घड़ी" and (tmp_path / "notes.json").read_text(encoding="utf-8") == "[]"


def test_a_packed_mesh_goes_into_a_skill_letter_by_letter():
    """The name words once ran over the packed data ("+SZ2" became "+M2"): 13 models of the first skills could not be opened."""
    spec = importlib.util.spec_from_file_location("skills_build_mesh", SRC.parent / "build.py")
    b = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(b)
    seen = 0
    for f in (SRC.parents[1] / "lib").glob("*/*/*_mesh.js"):
        t = f.read_text(encoding="utf-8")
        seen += 1
        assert b.PACKED.findall(b.clean(t)) == b.PACKED.findall(t), f.name
    assert seen > 20 and "M18" in b.clean("SZ18 " + "A" * 300)


@pytest.mark.parametrize(("real", "word"), [(True, "card"), (False, "none"), (None, "none")])
def test_a_computer_that_does_not_say_its_card_draws_with_the_processor(tmp_path, monkeypatch, real, word):
    """No answer was taken for a card: then every drawing ended in a WebGL error"""
    code = (SRC / "studio.py").read_text(encoding="utf-8")
    env = {}
    space = {"ROOT": tmp_path, "os": type("O", (), {"environ": env})}
    exec(re.search(r"(?s)def pencil\(.*?(?=\n\n\n)", code)[0], space)  # noqa: S102 - our own function, without the studio's start
    monkeypatch.setitem(sys.modules, "setup", type("S", (), {"drawing_device": staticmethod(lambda: ("this computer does not say", real))}))
    space["pencil"]()
    assert (tmp_path / "card.txt").read_text(encoding="utf-8") == word and ("ORG_GPU_FLAGS" in env) == (word == "none")


def test_a_line_without_a_camera_opens_the_camera_step_again(tmp_path):
    code = (SRC / "studio.py").read_text(encoding="utf-8")
    load = lambda p, default=None: json.loads(p.read_text(encoding="utf-8")) if p.exists() else default
    space = {"Path": Path, "load": load, "qc": lambda ep: ep, "lines_sha": lambda ep: "x", "film_mark": lambda ep: "", "desk": None}
    exec(re.search(r"(?s)def passed\(.*?(?=\n\n\n)", code)[0], space)  # noqa: S102 - our own function, without the studio's start
    put = lambda n, d: (tmp_path / n).write_text(json.dumps(d), encoding="utf-8")
    put("director_camera.json", {"verdict": "pass"})
    put("camera.json", {"lines": [{"line": "l1"}]})
    put("lines.json", {"lines": [{"id": "l1"}]})
    assert space["passed"](tmp_path, "camera")
    put("lines.json", {"lines": [{"id": "l1"}, {"id": "l2"}]})
    assert not space["passed"](tmp_path, "camera")


def test_a_wrong_count_of_roman_words_shows_each_word_beside_its_partner(tmp_path):
    """29 Dec, free Hindi run: told only "l3 (14 for 13)", the model counted wrong ten times and the video ended at the script."""
    from itertools import zip_longest
    code = (SRC / "studio.py").read_text(encoding="utf-8")
    box = {"Path": Path, "zip_longest": zip_longest, "LANG": "hi", "load": lambda p: json.loads(p.read_text(encoding="utf-8")) if p.exists() else None}
    exec(code[code.index("def script_form("):code.index("def ep_of(")], box)  # noqa: S102 - our own function
    write = lambda roman: (tmp_path / "lines.json").write_text(json.dumps({"lang": "hi", "lines": [{"id": "l1", "text": "एक दिन", "roman": "ek din"}, {"id": "l3", "text": "घड़ी चायवाले को मिली", "roman": roman}]}, ensure_ascii=False), encoding="utf-8")
    write("ghadi chai wale ko mili")
    said = box["script_form"](tmp_path)
    assert "2 चायवाले = chai, 3 को = wale" in said and "5 (nothing) = mili" in said and "l1" not in said
    write("ghadi chaiwale ko mili")
    assert box["script_form"](tmp_path) == ""
