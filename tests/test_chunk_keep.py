"""A full render keeps only the chunks that still show the film (26 Dec 2026: a repaired film was joined from the pictures drawn before the repair)."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "sz" / "ours" / "tools"))
import chunk_keep  # noqa: E402


@pytest.fixture
def film(tmp_path):
    ep = tmp_path / "ws" / "episodes" / "x"
    (ep / "props").mkdir(parents=True)
    for n in ("film.js", "index.html", "lines.json", "timeline.json", "props/sack.js"):
        (ep / n).write_text("1", encoding="utf-8")
    look = {"at": lambda t: 90, "shots": 0}

    def shot(ep, ts, out):
        look["shots"] += 1
        out.mkdir(parents=True, exist_ok=True)
        got = []
        for t in ts:
            got.append(out / f"t{t:.2f}.png")
            Image.new("RGB", (9, 16), (look["at"](t), 80, 70)).save(got[-1])
        return got
    return ep, look, shot


def draw(ep, dur=9.0, ch=3.0):
    for i in range(int(-(-dur // ch))):
        p = ep / "out" / "chunks" / f"c{i:03d}.mp4"
        if not p.exists():
            p.write_bytes(b"film")


def change(ep):
    (ep / "film.js").write_text((ep / "film.js").read_text(encoding="utf-8") + "+", encoding="utf-8")


def test_only_the_seconds_that_changed_are_drawn_again(film):
    ep, look, shot = film
    assert chunk_keep.sort_out(ep, 9, 3, shot) == []
    draw(ep)
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [0, 1, 2] and look["shots"] == 1          # the same film: nothing is shot, all stays
    look["at"] = lambda t: 120 if 4 < t < 4.6 else 90                                      # a repair in the middle of the second chunk
    change(ep)
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [0, 2]
    d = ep / "out" / "chunks"
    assert not (d / "c001.mp4").exists() and len(list((d / "old").glob("c001_*.mp4"))) == 1   # put aside, not deleted
    draw(ep)
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [0, 1, 2]
    change(ep)                                                                              # a change nobody sees costs no chunk; rounding of the card neither
    look["at"] = lambda t: 122 if 4 < t < 4.6 else 90
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [0, 1, 2]


def test_the_seconds_of_a_named_fault_are_always_drawn_again(film):
    """A repair of a few frames can lie between two small stills."""
    import json

    ep, _look, shot = film
    chunk_keep.sort_out(ep, 9, 3, shot)
    draw(ep)
    change(ep)
    qc = ep.parents[1] / "qc" / "x"
    rec = {"film": chunk_keep.film_sha(ep), "faults": [{"where": "2.8 to 3.4 s", "stills": ["qc/x/repair/t2.80.jpg", "qc/x/repair/t3.40.jpg"]}]}
    (qc / "mid_repaired.json").write_text(json.dumps(dict(rec, film="another")), encoding="utf-8")
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [0, 1, 2]
    change(ep)
    (qc / "mid_repaired.json").write_text(json.dumps(dict(rec, film=chunk_keep.film_sha(ep))), encoding="utf-8")
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [2]


def test_another_length_or_chunk_size(film):
    ep, _look, shot = film
    chunk_keep.sort_out(ep, 9, 3, shot)
    draw(ep)
    change(ep)
    assert chunk_keep.sort_out(ep, 7, 3, shot) == [0, 1]                                    # the last chunk is shorter now
    draw(ep, 7)
    change(ep)
    assert chunk_keep.sort_out(ep, 5, 3, shot) == [0] and not (ep / "out/chunks/c002.mp4").exists()
    draw(ep, 5)
    change(ep)
    assert chunk_keep.sort_out(ep, 5, 2, shot) == []


def test_chunks_from_before_the_rule_count_only_when_the_film_is_older(film):
    ep, _look, shot = film
    (ep / "out" / "chunks").mkdir(parents=True)
    draw(ep)
    old, new = ep / "out/chunks/c000.mp4", (ep / "film.js").stat().st_mtime
    os.utime(old, (new - 60, new - 60))
    for n in ("c001", "c002"):
        os.utime(ep / "out/chunks" / f"{n}.mp4", (new + 60, new + 60))
    assert chunk_keep.sort_out(ep, 9, 3, shot) == [1, 2]


def test_the_full_render_asks_before_it_draws():
    sh = (ROOT / "sz/ours/tools/render_chunks.sh").read_text(encoding="utf-8")
    assert sh.index("--assert gate-b") < sh.index("chunk_keep.py") < sh.index("render_gpu.mjs")
