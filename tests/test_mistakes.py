"""11_MISTAKES.md: every mistake already made on the channel. The director reads it first, the judge checks it first,
and a judge hit can never pass as "good enough"."""

from pipeline import studio
from pipeline.common import ROOT

CHANNELS = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "channels"


def test_one_mistakes_list_everywhere():
    """the channel skills ship the same list as the head skill (one source of truth)"""
    canon = studio.MISTAKES.read_text(encoding="utf-8")
    for sk in ("english", "hindi"):
        assert (CHANNELS / sk / "MISTAKES.md").read_text(encoding="utf-8") == canon, sk


def test_director_reads_mistakes_first():
    brief = studio.director_brief()
    assert brief.startswith("READ FIRST") and "M10" in brief[:20000]


def test_mistake_ids_are_unique_and_models_skip_the_process_section():
    """one id per mistake; section F (how the humans' own work went wrong: render.bat, compiling) is no use to a
    director or judge, so their prompts leave it out and keep the room for the cast and the world"""
    import re

    ids = re.findall(r"^- (M\d{2}) ", studio.MISTAKES.read_text(encoding="utf-8"), re.MULTILINE)
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
    text = studio.model_mistakes()
    assert "render.bat" not in text and "## F." not in text and "M42" in text and "M60" in text and "JUDGE CHECKLIST" in text
    assert "render.bat" not in studio.director_brief("en") and "render.bat" not in studio.director_brief("hi")


def test_judge_hit_caps_the_score(monkeypatch):
    reply = {
        "mistakes": [{"id": "M23", "beat": 3, "second": 9.5, "issue": "label on a face", "fix": "move it up"}, {"id": "M99", "issue": "not a real id"}],
        "scores": {"overall": 9},
        "fix": [],
    }
    monkeypatch.setattr(studio.freellm, "chat", lambda *a, **k: "")
    monkeypatch.setattr(studio.freellm, "extract_json", lambda _: reply)
    cfg = {"studio": {"judge": True}}
    res = studio.judge(cfg, {"title": "t", "scenes": []}, [], [], "", budget=object())
    assert res["scores"]["overall"] == 4.0
    assert [m["id"] for m in res["mistakes"]] == ["M23"]
    assert res["fix"][0]["issue"].startswith("M23")
