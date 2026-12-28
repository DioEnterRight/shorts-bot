"""The free proof starts what a buyer gets (free_run.py) and only counts; and the bot's own free client."""
import importlib.util
import json
import time
from pathlib import Path

SKILLS = Path(__file__).parents[1] / "sz/ours/skills"


def module(f: str):
    spec = importlib.util.spec_from_file_location(Path(f).stem, SKILLS / f)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def test_the_buyers_answers_become_the_runners_options():
    fp = module("free_proof.py")
    assert fp.answers("Topic: my own made-up story: a chai seller finds a lost watch. Language Hindi. Style: object_road. Mood: playful, warm-hearted (pick from the list).") == [
        "--topic", "my own made-up story: a chai seller finds a lost watch", "--style", "object_road", "--mood", "playful"]
    assert fp.answers("Topic: a clock maker stops his clock. Language English. Style: surprise me. Mood: curious, playful.") == ["--topic", "a clock maker stops his clock", "--mood", "curious,playful"]


def test_the_proof_runs_the_buyers_program_and_counts(tmp_path, capsys):
    """A stand-in for free_run.py: the wrapper adds nothing of its own to it."""
    (tmp_path / "free_run.py").write_text("""import json, os, sys
from pathlib import Path
assert sys.argv[1:4] == ["--yes", "--until", "look"]
for p, d in (("org/ws/qc/v/director_script.json", {"verdict": "pass"}), ("org/ws/qc/v/director_camera.json", {"verdict": "pass"}), ("org/ws/qc/v/director_look.json", {"verdict": "pass"}), ("org/ws/episodes/v/audio/transcript_check.json", {"similarity": 1.0}),
             ("free_state.json", {"video": "v", "count": {"script": {"calls": 3, "in": 9, "out": 1, "seconds": 2, "refused": {}}}, "book": {"m": {"answers": 3}}})):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d))
sys.exit(int(os.environ.get("ENDS", 0)))
""", encoding="utf-8")
    fp = module("free_proof.py")
    assert fp.main("org-free-hindi", "x", str(tmp_path), "Topic: t. Mood: sly.") == 0
    out = capsys.readouterr().out
    assert 'CALLS {"script": 3}' in out and 'MEASURED {"m": {"answers": 3}}' in out and json.loads(out.split("RESULT ", 1)[1])["look"] == "pass"
    assert (tmp_path / "free_proof.json").exists() and "chat(" not in (SKILLS / "free_proof.py").read_text(encoding="utf-8")


def test_a_paused_run_stays_a_paused_run(tmp_path, monkeypatch):
    fp = module("free_proof.py")
    for code, wanted in ((75, 75), (76, 75), (1, 1)):
        (tmp_path / "free_run.py").write_text(f"raise SystemExit({code})", encoding="utf-8")
        assert fp.main("s", "x", str(tmp_path), "Topic: t") == wanted


def test_a_model_without_json_mode_is_asked_without_it(monkeypatch):
    import io
    import urllib.error

    from pipeline import freellm

    seen = []

    def post(f, model, messages, json_mode):
        seen.append(json_mode)
        if json_mode:
            raise urllib.error.HTTPError("x", 429, "", {}, io.BytesIO(b'{"error":{"message":"1 platform cannot honor response_format"}}'))
        return {"choices": [{"message": {"content": "{}"}}]}, model

    monkeypatch.setattr(freellm, "_post", post)
    monkeypatch.setattr(freellm, "_record", lambda *a: None)
    monkeypatch.setattr(freellm, "settings", lambda cfg: {"models": ["m"]})
    assert freellm.chat({}, [], type("B", (), {"spend": lambda s: None})(), attempts=1) == "{}" and seen == [True, False]


def test_the_tally_tells_answers_from_refusals():
    fr = module("src/free_run.py")
    book: dict = {}
    fr.tally(book, "m", time.time() - 2, pics=True)
    fr.tally(book, "m", time.time(), "HTTP 429 all resting")
    fr.tally(book, "m", time.time(), "HTTP 502 (timeout x1)")
    assert book["m"]["answers"] == book["m"]["with_pictures"] == 1 and book["m"]["seconds"] >= 2 and book["m"]["refused"] == {"used up or resting": 1, "timeout": 1}
