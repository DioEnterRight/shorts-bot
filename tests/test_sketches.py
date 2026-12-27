"""Three sketches, a blind pick (pipeline/sketches.py): the form, the choice, what the writer gets."""
import pytest

from pipeline import sketches

THREE = [f"{w} " + "a man does a strange thing and the town laughs until they see why. " * 5 for w in ("One", "Two", "Three")]


def test_the_form_is_checked():
    assert sketches.faults({"sketches": THREE}) == ""
    for bad in (None, {}, {"sketches": THREE[:2]}, {"sketches": [*THREE[:2], 3]}, {"sketches": [*THREE[:2], "too short"]}, {"sketches": [THREE[0]] * 3}):
        assert sketches.faults(bad)


def test_most_votes_win_and_the_unclear_goes_to_the_writer():
    s = sketches.pick(THREE, [{"best": 2, "why": "w", "unclear": "who is she"}, {"best": "3"}, {"best": 2, "unclear": "none"}, {"best": "all"}])
    assert (s["picked"], s["votes"], s["unclear"]) == (2, [2, 3, 2], ["who is she"])
    assert THREE[1] in (t := sketches.chosen(s)) and "who is she" in t and sketches.chosen({"skipped": "own"}) == sketches.chosen(None) == ""
    with pytest.raises(ValueError):
        sketches.pick(THREE, [{"best": "none"}])


def test_true_stories_differ_in_what_is_held_back():
    assert "HELD BACK" in sketches.ask("a", True, "English") and "the ANSWER" in sketches.ask("a", False, "English", ["x"]) and "Unlike the last videos: x." in sketches.ask("a", False, "English", ["x"])
