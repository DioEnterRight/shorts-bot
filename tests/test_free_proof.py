"""The hands of the free proof: a judge's answer without JSON never ends it."""
from pathlib import Path


def test_a_broken_answer_is_asked_again_and_every_turn_is_kept():
    t = (Path(__file__).parents[1] / "sz/ours/skills/free_proof.py").read_text(encoding="utf-8")
    assert t.count("freellm.extract_json(") == 2 and "asked again" in t and t.index("        keep()\n        if \"done\" in j") > 0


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
    import importlib.util
    import time

    spec = importlib.util.spec_from_file_location("free_proof", Path(__file__).parents[1] / "sz/ours/skills/free_proof.py")
    fp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fp)
    book: dict = {}
    fp.tally(book, "m", time.time() - 2, pics=True)
    fp.tally(book, "m", time.time(), "m: HTTP 429 all resting")
    fp.tally(book, "m", time.time(), "m: HTTP 502 (timeout x1)")
    assert book["m"]["answers"] == book["m"]["with_pictures"] == 1 and book["m"]["seconds"] >= 2 and book["m"]["refused"] == {"used up or resting": 1, "timeout": 1}
