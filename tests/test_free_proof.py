"""The hands of the free proof: a judge's answer without JSON never ends it."""
from pathlib import Path


def test_a_broken_answer_is_asked_again_and_every_turn_is_kept():
    t = (Path(__file__).parents[1] / "sz/ours/skills/free_proof.py").read_text(encoding="utf-8")
    assert t.count("freellm.extract_json(") == 2 and "asked again" in t and t.index("        keep()\n        if \"done\" in j") > 0
