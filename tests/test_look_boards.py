"""Comparison boards must prove a visible change, using the scene's own word times."""
import importlib
from pathlib import Path

import pytest
from PIL import Image


@pytest.fixture
def boards(monkeypatch):
    monkeypatch.syspath_prepend(str(Path(__file__).parents[1] / "sz/ours/tools"))
    return importlib.import_module("look_boards")


def test_samples_track_line_length(boards):
    t = boards.film.timeline([(str(i), "wow " * i) for i in range(1, 5)])
    samples = boards.samples(t)
    assert samples[3] - samples[2] > samples[1] - samples[0]
    with pytest.raises(ValueError):
        boards.samples({**t, "lines": t["lines"][:-1]})


def test_board_needs_each_file_and_a_changed_frame(boards, tmp_path):
    image = Image.new("RGB", (90, 160))
    image.paste("white", (5, 5, 40, 80))
    for view in ["wide", "plain", "story"]:
        folder = tmp_path / view
        folder.mkdir()
        for i in ([1, 2, 3, 4] if view == "story" else [4]):
            image.save(folder / f"t{i}.00.jpg")
    with pytest.raises(ValueError, match="No visible change"):
        boards.compare(tmp_path, [1, 2, 3, 4])
    image.paste("red", (55, 60, 70, 80))
    image.save(tmp_path / "wide/t4.00.jpg")
    assert len(boards.compare(tmp_path, [1, 2, 3, 4])) == 6
    (tmp_path / "story/t2.00.jpg").unlink()
    with pytest.raises(FileNotFoundError):
        boards.compare(tmp_path, [1, 2, 3, 4])


def test_board_rejects_blank_and_landscape(boards, tmp_path):
    for size in [(160, 90), (90, 160)]:
        path = tmp_path / "frame.jpg"
        Image.new("RGB", size).save(path)
        with pytest.raises(ValueError, match="Flat or non-portrait"):
            boards.check_frame(path)


def test_insert_tracks_landing_not_sentence_midpoint(boards):
    plan = {"pacing": {"p": {"at": [0, .1, .2, .4, .5, .7, .8, 1]}}}
    assert boards.insert_times(plan, {"film_dur": 10}) == [7.34, 8.15]
    with pytest.raises(ValueError, match="No room"):
        boards.insert_times(plan, {"film_dur": 3})
