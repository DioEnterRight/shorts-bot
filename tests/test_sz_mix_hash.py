"""sz/ours/sound/mix_hash.py: the same film gives the same samples, and the comparison never calls two different sounds equal. Offline."""
import importlib.util
import json
from pathlib import Path

import numpy as np
import pytest

spec = importlib.util.spec_from_file_location("mix_hash", Path(__file__).parents[1] / "sz/ours/sound/mix_hash.py")
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)
STAGES = ("voice", "plan", "library files", "decoded sounds", "voice stem", "sfx stem", "music stem", "mix")


def rows(n, **other):
    return {"stages": {s: "a" for s in STAGES} | {k.replace("_", " "): v for k, v in other.items()}, "samples": n}


@pytest.fixture
def sound():
    return np.random.default_rng(3).integers(-9000, 9000, (4800, 2)).astype(np.int16)


def test_the_same_film_mixes_to_the_same_samples_twice(tmp_path):
    one, two = M.run(tmp_path / "a"), M.run(tmp_path / "b")
    assert one["stages"] == two["stages"] and set(one["stages"]) == set(STAGES)
    x, y = (np.load(tmp_path / k / "samples.npz")["mix"] for k in "ab")
    assert M.differ(one, two, x, y)["answer"] == "equal" and np.array_equal(x, y) and np.abs(x).max() > 5000


def test_rounding_is_tolerated_but_never_called_equal(sound):
    y = sound.copy()
    y[::50] += 1
    r = M.differ(rows(4800), rows(4800, mix="b", decoded_sounds="b"), sound, y)
    assert r["answer"] == "tolerance" and r["first_difference"] == "decoded sounds" and r["largest_step"] == 1


@pytest.mark.parametrize("change", ["one loud sample", "quiet noise all over", "shorter", "another plan"])
def test_a_real_difference_is_found(sound, change):
    y, two = sound.copy(), rows(4800, mix="b")
    if change == "one loud sample":
        y[99] += 40
    elif change == "quiet noise all over":
        y += np.where(np.arange(9600).reshape(-1, 2) % 2, 4, -4).astype(np.int16)
    elif change == "shorter":
        y, two = y[:-1], rows(4799, mix="b")
    else:
        two = rows(4800, mix="b", plan="b")
    assert M.differ(rows(4800), two, sound, y)["answer"] == "different"


def test_the_reference_is_complete_and_holds_no_path_of_this_computer():
    ref = json.loads(M.REF.read_text(encoding="utf-8"))
    assert set(ref["stages"]) == set(STAGES) and ref["every"] == M.EVERY
    assert "Users" not in M.REF.read_text(encoding="utf-8")
