"""The owner's rule of 26 December 2026 (one rough, one mid, one final): a judged mid whose named faults are repaired and seen on stills may go to the final; nothing less may."""
import json
import os
import sys
import time
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sz" / "ours" / "tools"))
import sz_rules as z  # noqa: E402


@pytest.fixture
def film(tmp_path, monkeypatch):
    ws = tmp_path / "ws"
    ep, qc = ws / "episodes" / "x", ws / "qc" / "x"
    ep.mkdir(parents=True), qc.mkdir(parents=True)
    for n in ("film.js", "index.html", "lines.json", "timeline.json"):
        (ep / n).write_text("{}", encoding="utf-8")
        os.utime(ep / n, (time.time() - 60,) * 2)
    monkeypatch.setattr(z, "ws_root", lambda e: ws)
    monkeypatch.setattr(z, "node", lambda e, *a: (0, "SAME"))
    put = lambda n, d: (qc / n).write_text(d if isinstance(d, str) else json.dumps(d), encoding="utf-8")
    put("director_rough.json", {"verdict": "pass", "film_sha": "old"})
    put("director_mid.json", {"verdict": "fix", "judge": "claude", "film_sha": "old", "fixes": [{"kind": "judge:blocking", "where": "8 s, hand"}, {"kind": "gaps:unanswered", "where": "t1.jpg"}]})
    put("stage.txt", "STAGECHECK: pass (no findings)"), put("frame.txt", "FRAMECHECK: pass"), put("t8.jpg", "x"), put("h.jpg", "x")
    rec = {"judged_film": "old", "film": z.film_sha(ep), "checks": {"stagecheck": "qc/x/stage.txt", "framecheck": "qc/x/frame.txt"}, "hook": {"same": [["qc/x/h.jpg", "qc/x/h.jpg"]]},
           "faults": [{"where": "8 s, hand", "fix": "moved", "stills": ["qc/x/t8.jpg"]}]}
    return ep, qc, rec, put


def test_a_repaired_mid_opens_the_gate(film):
    ep, qc, rec, put = film
    assert not z.mid_repaired(ep)[0]
    put("mid_repaired.json", rec)
    assert z.mid_repaired(ep)[0] and z.gate_b_ok(ep)[0]


@pytest.mark.parametrize("name", ["no judge", "rough failed", "film changed", "fault left out", "no still", "old still", "check fails", "hook changed"])
def test_anything_less_keeps_it_closed(film, name, monkeypatch):
    ep, qc, rec, put = film
    if name == "no judge":
        put("director_mid.json", {"verdict": "fix", "judge": "machine", "film_sha": "old", "fixes": []})
    elif name == "rough failed":
        put("director_rough.json", {"verdict": "fix", "film_sha": "old"})
    elif name == "film changed":
        rec["film"] = "other"
    elif name == "fault left out":
        rec["faults"] = []
    elif name == "no still":
        rec["faults"][0]["stills"] = []
    elif name == "old still":
        os.utime(qc / "t8.jpg", (time.time() - 600,) * 2)
    elif name == "check fails":
        put("stage.txt", "STAGECHECK: FAIL (hand-gap 1)")
    else:
        monkeypatch.setattr(z, "node", lambda e, *a: (1, "DIFFERENT"))
    put("mid_repaired.json", rec)
    assert not z.mid_repaired(ep)[0]
