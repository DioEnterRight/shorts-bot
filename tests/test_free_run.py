"""The runner of the free skills (sz/ours/skills/src/free_run.py) against a made-up model server: nothing goes out, no quota is used."""
import http.server
import importlib.util
import json
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "sz" / "ours" / "skills" / "src"


def module(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


F = module(SRC / "free_run.py", "free_run_src")

SAID = ("An old brass key stops a whole town clock at noon.|Every day the clock maker climbs the tower, turns the brass key, and the big hands simply stand still.|The baker looks up from his bread and shakes his head.|"
        "\"That man is paid to keep time, and he throws it away!\" he shouts.|The clock maker only smiles and puts the brass key into his pocket again.|The next day the baker follows the brass key up the dark and narrow tower stairs.|"
        "Up there he finds a broom, a bowl of water, and small grey feathers.|Now he is sure that the old man keeps pigeons and sleeps up there.|But the brass key turns, the wheels stop, and a little bird crawls out.|"
        "Her nest sits right behind the great wheel of the clock.|At noon she feeds her young ones, and the turning wheel would crush them all.|So the baker carries bread crumbs up the stairs now.|"
        "And at noon the brass key hangs on a nail beside the nest, while the whole town waits for a bird.").split("|")
SHOWS = [["brass_key", "clock"], ["clock_maker", "brass_key"], ["baker", "bread"], ["baker"], ["clock_maker", "brass_key"], ["baker", "brass_key"], ["broom", "bowl"], ["baker"], ["brass_key", "bird"], ["nest", "wheel"], ["bird", "nest"], ["baker", "bread"], ["brass_key", "nest"]]


def script(said=SAID) -> dict:
    rows = [{"id": f"l{i}", "text": t, "shows": s, "place": "amb_street" if i < 6 else "amb_room", "feel": "plain"} for i, (t, s) in enumerate(zip(said, SHOWS, strict=True), 1)]
    return {"lang": "en", "niche": "trick", "story": "own", "mood": ["curious", "playful"], "key_word": 3, "lines": rows, "intended": [], "plant": {"line": "l2", "object": "brass_key"}, "twist": "l9", "payoff": {"line": "l13", "object": "brass_key"},
            "pauses": {"l1": .3, "l9": .5}, "cast": ["clock_maker", "baker"], "facts": ["a clock maker stops the town clock with a brass key at noon so that a bird can feed her young"], "sources": ["own story"], "models": [],
            "models_needed": [{"what": "the town clock with its wheels", "kind": "clock tower", "traction": "none", "year": 1920, "region": "Europe", "module": "build"}]}


DESIGN = "A clock maker stops his clock at noon for a bird. The baker finds out.\n" + "\n".join(
    f"- l{i}: in the {'square' if i < 6 else 'clock room'}, {', '.join(s)} near the middle on the worn table, the hand holds the thing by its grip, warm noon light from the left, the camera goes to it" for i, s in enumerate(SHOWS, 1))
CAMERA = {"temper": "chamber", "places": [{"lines": [f"l{i}" for i in range(1, 6)], "people": {"clock_maker": [0, 0], "baker": [3.4, -1.8]}}, {"lines": [f"l{i}" for i in range(6, 14)], "people": {"clock_maker": [0, 0], "baker": [3.2, 1.1]}}],
          "lines": [{"line": f"l{i + 1}", "side": i * 70 % 360, "size": ("close", "medium", "wide")[i % 3], "in_picture": s, "follow": s[0] if i % 2 else None, "move": f"from the {s[0]} slowly to the face, then it rests", "why": f"we see the {s[0]}"} for i, s in enumerate(SHOWS)]}


def file(name, t) -> str:
    return f"=== FILE {name}\n{t if isinstance(t, str) else json.dumps(t, ensure_ascii=False)}\n=== END\n"


def mind(t: str) -> str:
    """What a good free model would answer."""
    if t.startswith("THREE SKETCHES"):
        return json.dumps({"sketches": [f"{w} " + "the clock maker stops the clock at noon and the baker shouts at him because nobody knows why. " * 3 for w in ("One", "Two", "Three")]})
    if "You watch many short story videos" in t:
        return '{"best": 2, "why": "it surprises", "unclear": ""}'
    if "You are a strict reader" in t:
        return json.dumps({i: {"clear": "yes", "invents": "no", "why": ""} for i in re.findall(r"(?m)^(l\d+) \(", t)})
    if t.startswith("Write the script"):
        assert "CHECKED BY THE MACHINE" in t and "item of 15 to 40 words" in t      # brief and guide stand in the question itself
        return file("design.md", DESIGN) + file("lines.json", script())
    if t.startswith("Write the camera plan"):
        return file("camera.json", CAMERA)
    if "PACKET:" in t:
        q = t.split("QUESTIONS:\n", 1)[1].split("\n\n", 1)[0]
        return json.dumps({"film_sha": re.search(r'"film_sha": "(\w+)"', t)[1], "sight": "none", "verdict": "pass", "answers": {n: "yes" for n in re.findall(r"(?m)^(\d+)\. ", q)}, "variety": {o: "yes" for o in re.findall(r"(?m)^(o\d+)\. ", t)}, "findings": []})
    raise AssertionError("nobody expected this question: " + t[:300])


class Server:
    """An OpenAI-like gateway. refuse(model, text, pictures, body) -> (code, words) or None; think(text) -> the answer."""

    def __init__(self, *models):
        self.models, self.log, self.refuse, self.think = models, [], lambda *a: None, mind
        me = self

        class H(http.server.BaseHTTPRequestHandler):
            def send(self, code, d):
                b = json.dumps(d).encode()
                self.send_response(code)
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)

            def do_GET(self):
                self.send(200, {"data": [{"id": m} for m in me.models]})

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                c = body["messages"][0]["content"]
                text, pics = (c, 0) if isinstance(c, str) else (c[0]["text"], len(c) - 1)
                no = me.refuse(body["model"], text, pics, body)
                me.log.append((body["model"], text, pics, no))
                if no:
                    return self.send(no[0], {"error": {"message": no[1]}})
                try:
                    said = me.think(text)
                except AssertionError as e:      # told at once: a refusal without a reason would only be waited for
                    return self.send(404, {"error": {"message": f"usable provider key: the test did not expect this: {str(e)[:900]}"}})
                self.send(200, {"choices": [{"message": {"content": said}, "finish_reason": "stop"}], "usage": {"prompt_tokens": len(text) // 4, "completion_tokens": len(said) // 4}})

            def log_message(self, *a):
                pass
        self.http = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.http.server_port}/v1"

    def good(self) -> list:
        return [x for x in self.log if not x[3]]


@pytest.fixture
def server(monkeypatch):
    s = Server("gemini-3.8-flash", "gemini-3.5-flash-lite", "qwen3.5-397b", "gpt-9-free")
    monkeypatch.setenv("FREELLM_BASE_URL", s.url)
    monkeypatch.setenv("FREELLM_API_KEY", "no-key")
    monkeypatch.delenv("FREE_ENDPOINTS", raising=False)
    monkeypatch.delenv("FREE_KEYS", raising=False)
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    yield s
    s.http.shutdown()


def pool(monkeypatch, minutes=60):
    """The models alone, with a clock that waiting moves on."""
    now = [time.time()]
    monkeypatch.setattr(F.time, "time", lambda: now[0])
    monkeypatch.setattr(F, "nap", lambda s: now.__setitem__(0, now[0] + s))
    st = {}
    return F.Models(st, now[0] + minutes * 60, lambda: None), st


@pytest.fixture(scope="module")
def skill(tmp_path_factory):
    return module(ROOT / "sz/ours/skills/build.py", "skills_build_free").build("org-free-english", tmp_path_factory.mktemp("built"))


@pytest.fixture
def home(skill, tmp_path):
    to = tmp_path / "studio"
    shutil.copytree(skill.studio, to, ignore=lambda d, names: [n for n in names if n.endswith("_mesh.js") or (n == "sound" and Path(d) == skill.studio)])
    shutil.copytree(skill.dir / "guide", to / "guide")
    return to


VOICE = '''import json, sys
import numpy as np, studio as S
from desk import org_voice as V
import org_rules as R
ep = S.ep_of(sys.argv[1]); S.desk()
def speak(lines, s, lang, ear=None):
    return [((.2 * np.sin(np.arange(int(48000 * .235 * len(t.split()))) / 42)).astype("float32"), [(i * .235, (i + .9) * .235, w) for i, w in enumerate(t.split())]) for t in lines]
V.make(ep, "edge", engines={"edge": speak, "kokoro": speak}, st=V.settings(S.LANG))
S.dump(ep / "audio" / "transcript_check.json", {"similarity": 1.0, "wav_sha": R.sha(ep / "audio" / "vo.wav"), "diffs": [], "accepted": []})
'''


def test_from_a_topic_to_the_camera_plan_and_nothing_is_asked_twice(home, server, capsys):
    """The built skill itself, its own rules and its own judge's questions; only the voice service and the listener are stood in for."""
    R, first = module(home / "free_run.py", "free_run_built"), []

    def think(t):      # the first script has a wrong number of words, the first judge's answer is no JSON
        if t.startswith("Write the script"):
            return file("design.md", DESIGN) + file("lines.json", script([*SAID[:-1], SAID[-1] + " And so on" * 9]))
        if "WRONG:" in t and "words" in t:
            assert "172-188" in t and "guide/script.md" in t
            return file("lines.json", script())
        if "PACKET:" in t and not first:
            return first.append(1) or "I think it is quite good."
        return mind(t)
    server.think = think
    assert R.main(["--topic", "A clock maker stops his clock", "--mood", "curious,playful", "--yes", "--until", "script"]) == 0, capsys.readouterr().out[-3000:]
    st = json.loads((home / "free_state.json").read_text(encoding="utf-8"))
    ep = home / "org/ws/episodes" / st["video"]
    assert st["at"] == "voice" and json.loads((ep / "approvals.json").read_text(encoding="utf-8"))["script"]["words"] == "yes, go on"
    asked = [x[1] for x in server.good()]
    assert len(asked) == len(set(asked)) == 7      # sketches, the pick, script, its repair, second reader, judge, the judge once more
    assert sum("You are a strict reader" in t for t in asked) == 1      # the wrong word count was found by code: no reader was asked for it
    assert [m for m, t, *_ in server.good() if "You watch many" in t or "strict reader" in t] == ["gemini-3.5-flash-lite"] * 2 and all(m != "gpt-9-free" for m, *_ in server.log)
    assert all(t.count("\n") > 5 and "YOUR ANSWER SO FAR" not in t for t in asked)
    (home / "voice_test.py").write_text(VOICE, encoding="utf-8")
    p = subprocess.run([sys.executable, "voice_test.py", st["video"]], cwd=home, capture_output=True, text=True, encoding="utf-8", check=False)
    assert p.returncode == 0, p.stderr[-1500:]
    before = len(server.log)
    assert R.main(["--yes", "--until", "camera"]) == 0, capsys.readouterr().out[-3000:]
    assert len(server.log) == before + 2      # the plan and its judge, nothing of the script again
    st = json.loads((home / "free_state.json").read_text(encoding="utf-8"))
    assert st["at"] == "engine" and st["count"]["camera"]["calls"] == 2 and st["count"]["script"]["calls"] == 5
    R.pack(home / "s.tgz")
    shutil.rmtree(home / "org/ws")
    assert R.unpack(home / "s.tgz") == 0 and (ep / "camera.json").exists()
    lib, put = home / "org/ours/lib/INDEX.json", lambda p, *ids: p.write_text(json.dumps({"entries": [{"id": i, "path": "none"} for i in ids]}), encoding="utf-8")
    lib.parent.mkdir(parents=True, exist_ok=True)
    put(lib, "lock", "gone", "own:kite")
    R.pack(home / "s.tgz")
    put(lib, "lock", "drone")      # a newer studio: its table stays, the video's own thing comes into it
    assert R.unpack(home / "s.tgz") == 0 and [e["id"] for e in json.loads(lib.read_text(encoding="utf-8"))["entries"]] == ["lock", "drone", "own:kite"]


def test_an_empty_quota_keeps_everything_and_says_so_in_one_line(home, server, capsys, monkeypatch):
    R = module(home / "free_run.py", "free_run_empty")
    full = lambda m, t, *a: (429, "all keys resting, reset ~20h") if t.startswith("Write the script") else None
    server.refuse = full
    assert R.main(["--topic", "A clock maker stops his clock", "--yes", "--until", "script"]) == 75
    line = capsys.readouterr().out.strip().splitlines()[-1]
    assert re.fullmatch(r"PAUSED: the free quota is used up\. It goes on on \d+ \w+ about \d+:\d\d [AP]M India time, when you run python free_run\.py again\. Done so far: story idea\. Nothing is lost\.", line), line
    asked = {x[1] for x in server.good()}
    assert R.main(["--yes", "--until", "script"]) == 75 and len(server.good()) == len(asked)      # still resting: nobody is even asked
    server.refuse = lambda *a: None
    st = json.loads((home / "free_state.json").read_text(encoding="utf-8"))
    (home / "free_state.json").write_text(json.dumps(st | {"rest": {}}), encoding="utf-8")
    assert R.main(["--yes", "--until", "script"]) == 0
    again = [x[1] for x in server.good()]
    assert len(again) == len(set(again)) and asked < set(again)
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    said = F.paused(time.time() + 3600, "script", "hi")
    assert F.paused(0, "script", "en", "the voice does not answer").startswith("PAUSED: the voice does not answer. It goes on by itself on ")
    assert "by itself on" in said and "about 1:40 PM India time" in said and "RUKA HUA" in said and "\n" not in said


def test_the_buyer_is_asked_when_nobody_said_yes_before(home, server, capsys):
    R = module(home / "free_run.py", "free_run_buyer")
    assert R.main(["--topic", "A clock maker stops his clock", "--until", "script"]) == 3
    out = capsys.readouterr().out
    assert "1. An old brass key stops" in out and 'python free_run.py --say "yes, go on"' in out
    assert R.main(["--say", "Yes, I like the bird", "--until", "script"]) == 0
    ep = next((home / "org/ws/episodes").iterdir())
    assert json.loads((ep / "approvals.json").read_text(encoding="utf-8"))["script"]["words"] == "Yes, I like the bird"


def test_a_refused_model_rests_and_the_next_one_answers(server, monkeypatch):
    p, st = pool(monkeypatch)
    server.refuse = lambda m, *a: (503, "busy") if m == "gemini-3.8-flash" else None
    server.think = lambda t: "{}"
    ask = lambda role="write": (p.ask(role, "q", [], True, "s"), server.log[-1][0])[1]
    assert ask() == "qwen3.5-397b" and ask() == "qwen3.5-397b" and [m for m, *_ in server.log].count("gemini-3.8-flash") == 1      # it is not asked again while it rests
    rests = []
    for _ in range(5):      # no time was named: a minute first, longer only when it is refused again and again
        p.rest.pop("gemini-3.8-flash")
        ask()
        rests.append(round(p.rest["gemini-3.8-flash"] - F.time.time()))
    assert rests == [120, 300, 600, 600, 600] and st["count"]["s"]["refused"] == {"gemini-3.8-flash": 6} and st["book"]["qwen3.5-397b"]["answers"] == 7
    assert F.told_rest("reset ~3h") == 10805 and F.told_rest("Please retry in 23.4s") == pytest.approx(25.4) and F.told_rest("GenerateRequestsPerDayPerProject") > 60 and F.told_rest("busy") is None


def test_small_questions_never_take_the_best_model_while_a_small_one_is_ready(server, monkeypatch):
    p, _ = pool(monkeypatch)
    server.think = lambda t: "{}"
    who = lambda role: (p.ask(role, "q", [], True, "s"), server.good()[-1][0])[1]
    assert [who(r) for r in ("small", "write", "judge")] == ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.8-flash"]
    p.rest["gemini-3.5-flash-lite"] = F.time.time() + 60      # back in a minute: worth waiting
    assert who("small") == "gemini-3.5-flash-lite"
    p.rest["gemini-3.5-flash-lite"] = F.time.time() + 5000
    assert who("small") == "gemini-3.8-flash"
    p.rest = dict.fromkeys(("gemini-3.8-flash", "qwen3.5-397b"), F.time.time() + 5000)      # all big ones are used up: the light one writes before the run pauses
    assert who("write") == "gemini-3.5-flash-lite"


def test_the_small_model_of_the_machine_itself_helps_with_small_questions_only(server, monkeypatch):
    local = Server("qwen3.5:9b")
    monkeypatch.setenv("FREE_ENDPOINTS", json.dumps([{"base_url": local.url, "key": "none", "models": ["qwen3.5:9b"], "small": True}]))
    p, _ = pool(monkeypatch)
    server.think = local.think = lambda t: "{}"
    who = lambda role, q="q": (p.ask(role, q, [], True, "s"), p.latest)[1]
    assert who("small") == "gemini-3.5-flash-lite" and not local.log
    p.rest["gemini-3.5-flash-lite"] = F.time.time() + 5000
    local.refuse = lambda *a: (404, "model not found")      # it still loads
    assert who("small") == "gemini-3.8-flash" and "qwen3.5:9b@2" not in p.gone
    local.refuse = lambda *a: None
    p.rest.pop("qwen3.5:9b@2")
    assert who("small") == "qwen3.5:9b@2" and who("small", "q" * 30000) == "gemini-3.8-flash"
    n = len(local.log)
    p.rest |= dict.fromkeys(("gemini-3.8-flash", "qwen3.5-397b"), F.time.time() + 50000)
    with pytest.raises(F.End) as e:      # it never writes or judges a film
        who("judge")
    assert e.value.code == 75 and len(local.log) == n
    local.http.shutdown()


def test_pictures_never_go_twice_to_a_model_that_cannot_read_them(server, monkeypatch, tmp_path):
    p, st = pool(monkeypatch)
    pic = tmp_path / "a.png"
    pic.write_bytes(b"png")
    server.refuse = lambda m, t, pics, body: (400, "this model takes no image input") if pics and m == "gemini-3.8-flash" else (429, "1 platform cannot honor response_format") if "response_format" in body and m == "qwen3.5-397b" else None
    server.think = lambda t: "{}"
    for _ in range(3):
        p.ask("judge", "look", [pic], True, "s")
    assert [m for m, _, n, _ in server.log if n] == ["gemini-3.8-flash", "qwen3.5-397b", "qwen3.5-397b", "qwen3.5-397b", "qwen3.5-397b"]      # refused once; the other one only learnt to do without JSON mode
    assert {m: k for m, k in st["models"].items() if k} == {"gemini-3.8-flash": {"blind": True}, "qwen3.5-397b": {"no_json_mode": True}}
    p.ask("judge", "words", [], True, "s")
    assert server.log[-1][0] == "gemini-3.8-flash"


def test_a_model_that_did_not_look_is_not_believed(server, monkeypatch, tmp_path):
    p, st = pool(monkeypatch, 600)
    for d in ("org/ws/episodes/v", "j/ab12"):
        (tmp_path / d).mkdir(parents=True)
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    monkeypatch.setattr(F, "HOME", tmp_path)
    monkeypatch.setattr(F, "STATE", tmp_path / "free_state.json")
    pics = [tmp_path / "j/ab12" / n for n in ("t1.00.jpg", "sight_4711.png")]
    for x in pics:
        x.write_bytes(b"x")
    q = tmp_path / "j/ab12.ask.md"
    q.write_text(f"You are the judge.\nWrite your answer to: x\n\nIs it good? files: sight_4711.png\n\nPICTURES. Open every one of them and look, before you answer:\n{pics[1]}\n{pics[0]}\n", encoding="utf-8")
    server.think = lambda t: json.dumps({"sight": "4711" if server.log[-1][0] == "qwen3.5-397b" else "1234"})
    r = F.Run({"video": "v"}, F.options([]), 0)
    r.pool, r.st = p, st | {"video": "v"}
    r.answer(q, False)
    assert json.loads((tmp_path / "j/ab12.answer.json").read_text(encoding="utf-8")) == {"sight": "4711"}
    assert all("4711" not in t for _, t, *_ in server.log) and "order: sight_4711" not in server.log[0][1] and "sight.png, t1.00.jpg" in server.log[0][1]
    assert p.knows("gemini-3.8-flash")["missed_sight"] == 1


def test_files_and_places_are_read_and_nothing_is_guessed():
    got, cut = F.files_of("<think>=== FILE x\n</think>Sure:\n=== FILE a.md\n```md\nhello\n```\n=== END\n=== CHANGE film.js\n<<<<<<<\nlet a = 1;\n=======\nlet a = 2;\n>>>>>>>\n<<<<<<<\nb();\n=======\n>>>>>>>\n=== END\n")
    assert got == {"a.md": "hello\n", "film.js": [("let a = 1;", "let a = 2;\n"), ("b();", "")]} and not cut
    assert F.changed("let a = 1;\nb();\n", got["film.js"]) == ("let a = 2;\n\n", [])
    assert "2 times" in F.changed("b(); b();", [("b();", "c();")])[1][0]
    assert F.files_of("=== FILE film.js\nhalf a fi")[1]
    assert F.json_of('<think>{"no": 1}</think>```json\n{"a": "x\ny"}\n``` done') == {"a": "x\ny"}
    with pytest.raises(ValueError):
        F.json_of('{"a": [1, ')


def test_a_reader_who_leaves_a_question_out_is_asked_again_before_the_studio_sees_it():
    q = ('x\nQUESTIONS:\n1. good?\n2. held?\n\nSEE\nv01 = a.jpg\n\no1. watched?\n\nEARLIER\ne01. l1: floats\n\nPACKET:\n{"grips": [{"id": "g01"}]}\n\nReply with ONLY JSON: {"answers": {}, "hands": {}, "gaps": {}, "variety": {}, "earlier": {}}')
    full = {"answers": {"1": "yes", "2": "no: l2"}, "hands": {"g01": "ok"}, "gaps": {"v01": "none"}, "variety": {"o1": "yes"}, "earlier": {"e01": "gone"}}
    assert F.left_out(q, full) == "" and F.left_out(q, full | {"gaps": {}, "answers": {"1": "yes"}}) == "no answer to answers: 2; gaps: v01"
    assert F.left_out("F1 (cup.jpg, floats)\nReply with ONLY JSON", {}) == "no answer to F1" and F.left_out("tell me", {"a": 1}) == ""


def test_a_long_answer_that_was_cut_off_is_finished_not_begun_again(server, monkeypatch, tmp_path):
    p, st = pool(monkeypatch)
    monkeypatch.setattr(F, "STATE", tmp_path / "s.json")
    monkeypatch.setattr(F, "HOME", tmp_path)
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    r = F.Run(st, F.options([]), 0)
    r.pool = p
    server.think = lambda t: "is the rest\n=== END\n" if "YOUR ANSWER SO FAR" in t else "=== FILE film.js\nhere "
    assert F.files_of(r.ask("write", "q"))[0] == {"film.js": "here is the rest\n"}
    n = len(server.log)
    assert r.ask("write", "q") and len(server.log) == n


def test_a_step_that_never_gets_better_starts_fresh_once_and_then_says_so(monkeypatch, tmp_path):
    monkeypatch.setattr(F, "HOME", tmp_path)
    monkeypatch.setattr(F, "STATE", tmp_path / "s.json")
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    r, did = F.Run({}, F.options([]), 0), []
    with pytest.raises(F.End) as e:
        r.work("camera", lambda: (3, "- l4: nobody is seen"), lambda note: did.append("write" + ("+" if note else "")), lambda f, n: did.append("fix"))
    assert did == ["write", *["fix"] * 4, "write+", *["fix"] * 4] and e.value.code == 1 and "STUCK at the camera" in e.value.line and "nobody is seen" in e.value.line
    left = iter([(1, "- a\n- b\n- c"), (1, "- a\n- b\n- c"), (1, "- a"), (3, "- x\n- y"), (3, "")])      # nearer to the end each time: that is progress
    r.work("look", lambda: next(left), lambda note: None, lambda f, n: did.append("ok"))
    assert did[-4:] == ["ok"] * 4 and r.st["steps"]["look"]["calls"] == 0


def test_only_the_job_is_over_and_a_command_that_never_fits_ends_it(monkeypatch, tmp_path):
    monkeypatch.setattr(F, "HOME", tmp_path)
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    r = F.Run({"video": "v", "at": "final", "answers": {}}, F.options([]), 0)
    assert r.moved() and r.moved() and not r.moved()
    r.st["answers"]["x"] = "1"
    assert r.moved()


FAKE = '''import json, sys
from pathlib import Path
v, at = "x", Path("at.txt")
steps = ["LOOK, part 2. x", "SHOW THE BUYER THE LOOK PICTURE x", "ROUGH, the only one. x", "python studio.py judge x rough", "MID, the only one. x", "python studio.py judge x mid", "FINAL. x", "python studio.py judge x final (a named fault: repair)", "SHOW THE BUYER THE FINAL x", "TITLE, x", "nothing: x is finished"]
n, a = int(at.read_text()), sys.argv[1:]
ep, qc, work = Path("org/ws/episodes/x"), Path("org/ws/qc/x"), Path("work/x")
with open("did.txt", "a") as f: f.write(" ".join(a) + "\\n")
def on(k): at.write_text(str(k)); return 0
def ask(name, pics=False):
    q = (qc / "judge" / f"{name}.ask.md").resolve(); q.parent.mkdir(parents=True, exist_ok=True)
    if q.with_name(f"{name}.answer.json").exists(): return False
    q.write_text(f"question {name}"); print(("THE JUDGE ASKS YOU\\n\\n  Read %s and answer it yourself" if name.startswith("maker") else "  Read %s and do exactly what it says.") % q); return True
def go():
    c = a[0]
    if c == "next": print("NEXT: " + steps[n]); return 0
    if c == "brief": (work / f"brief_{a[2]}.md").write_text("brief\\n\\nNAMED BY THE JUDGE IN THE STAGE BEFORE, repair:\\n- l1: floats\\n\\nend" if a[2] != "rough" else "brief"); return 0
    if c in ("words", "library"): print("words"); return 0
    if c == "stills":
        d = Path(f"stills_{len(a[2])}").resolve(); d.mkdir(exist_ok=True)
        for t in a[2].split(","): (d / f"t{t}.jpg").write_bytes(b"x")
        print(f"open them: {d}"); return 0
    if c == "precheck":
        if "BAD" in (ep / "film.js").read_text(): print("stagecheck: FAIL\\n  FAIL hand-gap 1.0 s"); return 1
        return 0
    if c == "approve": return on(n + 1)
    if c == "judge" and a[2] == "look": return 3 if ask("look") else on(1)
    if c == "judge" and a[2] in ("rough", "mid"):
        if ask("part1_" + a[2]) | ask("part2_" + a[2]): return 3
        if ask("maker_" + a[2]): return 3
        on(n + 1); print(f"\\n{a[2].upper()}: FIX  (judge: free-strict)\\n- l1: floats"); return 1
    if c == "draw": (qc / f"drawn_{a[2]}.json").write_text("{}"); return on(n + 1) if n in (2, 4, 6) else 0
    if c == "repairs": return 3 if ask("gone") else 0
    if c == "judge": 
        if "floats" in (ep / "film.js").read_text(): print("\\nFINAL: FIX  (judge: free-strict)\\n- l2: floats\\n    fix: hold it"); return 1
        return on(8)
    if c == "package": return on(10) if (ep / "UPLOAD.md").exists() else 1
    raise SystemExit("unknown " + str(a))
sys.exit(go())
'''


def test_the_later_steps_go_round_to_the_package(server, monkeypatch, tmp_path, capsys):
    """Every step after the camera plan with a small stand-in of the studio: which commands, which repairs, which answers. What the real commands do is smoke.py's work."""
    h = tmp_path
    for d in ("org/ws/episodes/x/look", "org/ws/qc/x", "org/ws/engine/sets", "work/x", "guide"):
        (h / d).mkdir(parents=True)
    ep = h / "org/ws/episodes/x"
    (h / "org/ws/package.json").write_text('{"type": "module"}', encoding="utf-8")
    (h / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    (h / "studio.py").write_text(FAKE, encoding="utf-8")
    (h / "at.txt").write_text("0", encoding="utf-8")
    (ep / "film.js").write_text("let page = 1;\n", encoding="utf-8")
    (ep / "cast.js").write_text("// a man\nexport const man = 1;\n", encoding="utf-8")
    (ep / "camera.json").write_text(json.dumps(CAMERA), encoding="utf-8")
    (ep / "lines.json").write_text(json.dumps(script() | {"models_needed": []}), encoding="utf-8")
    (ep / "timeline.json").write_text(json.dumps({"words": [{"line": f"l{i}", "t0": i, "t1": i + .5} for i in range(1, 14)]}), encoding="utf-8")
    shutil.copyfile(SRC / "free_run.py", h / "free_run.py")
    (h / "free_state.json").write_text(json.dumps({"video": "x", "topic": "t", "channel": "@me"}), encoding="utf-8")
    R, looked = module(h / "free_run.py", "free_run_later"), []

    def think(t):
        if t.startswith("Choose what plays"):
            return '{"use": ["cast.js"], "models": [], "build": []}'
        if t.startswith("Write film.js"):
            assert "HOW TO USE cast.js" in t and "export const man" in t
            return file("film.js", "import { man } from './cast.js';\nlet a = ;")      # no valid code: found by node, not by a judge
        if "no valid JavaScript" in t:
            return "=== CHANGE film.js\n<<<<<<<\nlet a = ;\n=======\nlet a = man;\n>>>>>>>\n=== END"
        if t.startswith("Now finish the film"):
            return file("film.js", "import { man } from './cast.js';\nlet a = 'BAD';") + file("notes.json", []) + file("lines.json", script(["changed words"] * 13))
        if "hand-gap" in t:
            return "=== CHANGE film.js\n<<<<<<<\nlet a = 'BAD';\n=======\nlet a = 'floats';\n>>>>>>>\n=== END"
        if "Before it is drawn you look" in t:
            looked.append(len(re.findall(r"(?m)^picture \d+: l", t)))
            return '{"faults": []}'
        if "- l2: floats" in t:
            return "=== CHANGE film.js\n<<<<<<<\n'floats'\n=======\n'held'\n>>>>>>>\n=== END"
        if "- l1: floats" in t:      # what the stage before named: repaired, but not well
            return file("film.js", f"import {{ man }} from './cast.js';\nlet a = 'floats'; let n = {len(server.log)};")
        if t.startswith("Write title"):
            return file("UPLOAD.md", "## Title\nx") + file("meta.json", {"title": "x"}) + file("thumb.json", {"t": 1.0})
        assert "question " in t, t[:300]
        return '{"ok": true}'
    server.think = think
    assert R.main(["--yes"]) == 0, capsys.readouterr().out[-3000:]
    did = (h / "did.txt").read_text(encoding="utf-8").splitlines()
    assert [d for d in did if d.startswith("draw")] == ["draw x rough", "draw x mid", "draw x final", "draw x final"] and did[-2] == "package x --channel @me" and did.count("repairs x") >= 3
    assert "changed words" not in (ep / "lines.json").read_text(encoding="utf-8") and SAID[0] in (ep / "lines.json").read_text(encoding="utf-8")      # the buyer said yes to these words
    assert [n for _, _, n, _ in server.good() if n] == [8, 5, 2, 8] == [*looked, 8] and "########## design.md" not in next(t for _, t, *_ in server.log if "question part1_rough" in t) and "########## camera.json" in next(t for _, t, *_ in server.log if "question maker_rough" in t)
    assert json.loads((h / "free_state.json").read_text(encoding="utf-8"))["end"] == "finished" and "DONE: OUTPUT/x/" in capsys.readouterr().out


def test_a_draw_that_is_longer_than_the_machine_stays_on_is_stopped_in_time(monkeypatch, tmp_path):
    monkeypatch.setattr(F, "HOME", tmp_path)
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    (tmp_path / "studio.py").write_text("import subprocess, sys, time\nsubprocess.Popen([sys.executable, '-c', 'import time; time.sleep(3); open(\"late\", \"w\")'])\ntime.sleep(30)", encoding="utf-8")
    monkeypatch.setattr(F, "nap", lambda s: time.sleep(.5))
    t = time.time()
    with pytest.raises(F.End) as e:
        F.Run({}, F.options([]), t + 1).studio("draw", "x", "final")
    assert e.value.code == 76 and time.time() - t < 10
    time.sleep(3)
    assert not (tmp_path / "late").exists()      # its children too


def test_without_a_graphics_card_a_film_is_drawn_in_pieces_that_are_kept(tmp_path, monkeypatch):
    code = (SRC / "studio.py").read_text(encoding="utf-8")
    drew, joined = [], []
    space = {"os": __import__("os"), "Path": Path, "FULL": "best", "desk": lambda: type("D", (), {"film_sha": staticmethod(lambda ep: "abc" * 8)}), "draw_one": lambda ep, q, a, b, out: (drew.append((round(a, 2), round(b, 2))), out.write_bytes(b"x"))}
    exec(re.search(r"(?s)def piece\(.*?(?=\n\n\ndef join)", code)[0], space)  # noqa: S102 - our own function, without the studio's start
    space["join"] = lambda d, n, out: joined.append(n)
    monkeypatch.setenv("ORG_GPU_FLAGS", " ")
    space["draw"](tmp_path, "s=.6", 0, 7.5, tmp_path / "rough.mp4")
    space["draw"](tmp_path, "s=.6", 0, 7.5, tmp_path / "rough.mp4")
    assert drew == [(0, 3), (3, 6), (6, 7.5)] and joined == [3, 3]
    drew.clear()
    space["draw"](tmp_path, "best", 0, 1.2, tmp_path / "hook.mp4")
    assert drew == [(0, .5), (.5, 1), (1, 1.2)]
    monkeypatch.delenv("ORG_GPU_FLAGS")
    drew.clear()
    space["draw"](tmp_path, "best", 0, 5, tmp_path / "x.mp4")
    assert drew == [(0, 5)]


def test_the_workflow_a_buyer_gets():
    import yaml

    t = (SRC / "github/free-video.yml").read_text(encoding="utf-8")
    d = yaml.safe_load(t)
    on, steps = d[True], d["jobs"]["video"]["steps"]
    assert on["schedule"] == [{"cron": "10 8 * * *"}] and {"topic", "style", "mood", "voice", "channel"} <= set(on["workflow_dispatch"]["inputs"]) and d["concurrency"] == {"group": "free-video", "cancel-in-progress": False}
    assert d["permissions"] == {"contents": "read", "actions": "write"}
    assert all(re.search(r"@[0-9a-f]{40}$", s["uses"]) for s in steps if "uses" in s) and not [s for s in steps if "${{" in s.get("run", "")]
    ours = set(re.findall(r"uses: (\S+@\w{40})", "".join(p.read_text(encoding="utf-8") for p in (ROOT / ".github/workflows").glob("*.yml"))))
    assert {s["uses"] for s in steps if "uses" in s} <= ours      # the same pinned versions as our own workflows
    assert all("steps.find.outputs" in s.get("if", "") or "steps.pack" in s.get("if", "") or "steps.make" in s.get("if", "") for s in steps[1:])      # a day without a video sets nothing up
    for s in steps:
        if "run" in s:
            assert subprocess.run(["bash", "-n"], input=s["run"], text=True, check=False).returncode == 0
    assert next(s for s in steps if s.get("id") == "make")["env"]["FREE_KEYS"] == "${{ secrets.FREE_KEYS }}"


@pytest.mark.parametrize(("state", "ended", "env", "wanted"), [
    ("", "", {}, "go=no"), ("", "", {"TOPIC": "a bird"}, "go=yes new=yes open="), ("2026-12-28T10:00:00Z 7", "2026-12-27T10:00:00Z 5", {}, "go=yes new=no open=7"), ("2026-12-27T10:00:00Z 7", "2026-12-27T10:00:09Z 7", {}, "go=no"),
    ("2026-12-27T10:00:00Z 7", "2026-12-27T10:00:09Z 7", {"AGAIN": "true"}, "go=yes new=no open=7"), ("2026-12-28T10:00:00Z 7", "", {"TOPIC": "a bird"}, "go=yes new=no open=7"), ("2026-12-28T10:00:00Z 7", "", {"TOPIC": "a bird", "GIVE_UP": "true"}, "go=yes new=yes open=")])
def test_the_workflow_finds_the_unfinished_video(tmp_path, state, ended, env, wanted):
    import os

    import yaml

    step = yaml.safe_load((SRC / "github/free-video.yml").read_text(encoding="utf-8"))["jobs"]["video"]["steps"][0]
    gh = tmp_path / "gh"
    gh.write_text(f'#!/bin/sh\ncase "$2" in *free-video-state*) echo "{state}";; *) echo "{ended}";; esac\n', encoding="utf-8")
    gh.chmod(0o755)
    out = tmp_path / "out"
    out.write_text("", encoding="utf-8")
    r = subprocess.run(["bash", "-eo", "pipefail", "-c", step["run"]], capture_output=True, text=True, check=False, env={"PATH": f"{tmp_path}:{os.environ['PATH']}", "GITHUB_REPOSITORY": "o/r", "GITHUB_OUTPUT": str(out), "GITHUB_STEP_SUMMARY": str(tmp_path / "sum"), "TOPIC": "", "AGAIN": "false", "GIVE_UP": "false"} | env)
    assert r.returncode == 0 and out.read_text(encoding="utf-8").split() == wanted.split(), r.stderr


def test_the_runner_is_in_the_free_skills_only(skill, tmp_path):
    B = module(ROOT / "sz/ours/skills/build.py", "skills_build_who")
    assert (skill.studio / "free_run.py").exists() and (skill.dir / "github/free-video.yml").exists() and (skill.dir / "guide/github.md").exists()
    assert B.leaks(skill) == []
    c = B.Skill("org-claude-english", tmp_path)
    B.words(c)
    B.alone(c)
    assert not (c.studio / "free_run.py").exists() and not (c.dir / "github").exists() and not (c.dir / "guide/github.md").exists()


def test_every_provider_is_asked_itself(server, monkeypatch, capsys):
    """29 Dec: the gateway's list was old (6 of about 40 models answered) and it cut every answer after 60 seconds."""
    monkeypatch.delenv("FREELLM_BASE_URL")
    server.models = ("models/gemini-3.8-flash", "google/gemma-4-31b-it:free", "openai/paid-model")
    here = {w: dict(e, base_url=server.url) | ({"list": server.url + "/x"} if "list" in e else {}) for w, e in F.PROVIDERS.items()}
    monkeypatch.setattr(F, "PROVIDERS", here)
    monkeypatch.setenv("FREE_KEYS", json.dumps([{"platform": "Google", "key": "SECRET-1"}, {"platform": "openrouter", "key": "SECRET-2"}, {"platform": "cloudflare", "key": "SECRET-3"}, {"platform": "other", "key": "SECRET-4"}]))
    p, _ = pool(monkeypatch)
    assert "gemini-3.8-flash" in p.there and "google/gemma-4-31b-it:free@openrouter" in p.there and "openai/paid-model@openrouter" not in p.there
    assert [e["who"] for e in p.ends] == ["google", "openrouter", "ovh"] and "Authorization" not in F.headed(p.ends[2])      # OVH needs no key
    said = capsys.readouterr().out
    assert "SECRET" not in said and "accountid:token" in said and "'other'" in said
    # the day of OpenRouter is one for all its models and begins at 00:00 UTC; Google counts each model alone; "limit: 0" = never free; a wrong key ends all of its provider
    p.there["b:free@openrouter"] = (1, "b:free")
    p.refused("b:free@openrouter", "HTTP 429 Rate limit exceeded: free-models-per-day", 10, False, False)
    assert {"b:free@openrouter", "google/gemma-4-31b-it:free@openrouter"} <= set(p.rest) and "gemini-3.8-flash" not in p.rest and p.rest["b:free@openrouter"] <= F.time.time() + 86400 + 60
    p.refused("gemini-3.8-flash", "HTTP 429 Quota exceeded for metric x, limit: 0, model: y", 10, False, False)
    assert "gemini-3.8-flash" in p.gone
    p.refused("b:free@openrouter", "HTTP 401 no", 10, False, False)
    assert "google/gemma-4-31b-it:free@openrouter" in p.gone
    for bad in ("SECRET", '["SECRET"]', '{"platform": "SECRET"}'):
        monkeypatch.setenv("FREE_KEYS", bad)
        with pytest.raises(F.End) as e:
            F.endpoints()
        assert e.value.code == 2 and "SECRET" not in f"{e.value} {vars(e.value)}"


def test_a_machine_that_cannot_draw_is_no_fault_of_the_film(monkeypatch, tmp_path):
    """29 Dec: a rented machine's screen was taken for a graphics card; the model repaired its thing eight times for "Error creating WebGL context"."""
    monkeypatch.setattr(F, "HOME", tmp_path)
    (tmp_path / "config.yaml").write_text("lang: en\n", encoding="utf-8")
    (tmp_path / "card.txt").write_text("card", encoding="utf-8")
    (tmp_path / "studio.py").write_text("import sys\nif open('card.txt').read() == 'card':\n    print('Error creating WebGL context.'); sys.exit(1)\nprint('drawn')", encoding="utf-8")
    run = F.Run({}, F.options([]), time.time() + 60)
    assert run.studio("thing", "x", "shoot") == (0, "drawn\n")
    (tmp_path / "studio.py").write_text("print('Error creating WebGL context.'); raise SystemExit(1)", encoding="utf-8")
    with pytest.raises(F.End) as e:
        run.studio("thing", "x", "shoot")
    assert e.value.code == 1


@pytest.mark.parametrize(("nodes", "real"), [([], False), (["renderD128"], True)])
def test_the_screen_of_a_rented_machine_is_no_graphics_card(monkeypatch, nodes, real):
    S = module(SRC / "setup.py", "setup_src_card")
    monkeypatch.setattr(S, "WIN", False)
    monkeypatch.setattr(S, "MAC", False)
    monkeypatch.setattr(S, "RENDER_NODES", lambda: nodes)
    said = "00:01.3 Non-VGA unclassified device: Intel Corporation 82371AB/EB/MB PIIX4 ACPI (rev 08)\n00:03.0 VGA compatible controller: Amazon.com, Inc. Device 1111\n"
    monkeypatch.setattr(S.subprocess, "run", lambda *a, **k: type("R", (), {"stdout": said})())
    name, card = S.drawing_device()
    assert card is real and "PIIX4" not in name and "Amazon" in name
