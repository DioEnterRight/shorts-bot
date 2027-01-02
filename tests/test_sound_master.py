"""The daily film's master (pipeline/sound.py): loudness and true peak are measured on the result."""
import numpy as np
import pytest

from pipeline import sound
from pipeline.sz_loud import SR, lufs, true_peak


def speech(level, crest):
    """Bursts like words with single high peaks in them, the case a plain gain gets wrong."""
    t = np.arange(12 * SR) / SR
    x = level * np.sin(2 * np.pi * 180 * t) * (np.sin(2 * np.pi * 2.5 * t) > -.3)
    x[SR // 3:: SR // 2] = crest
    return np.stack([x, x], 1)


@pytest.mark.parametrize("level, crest", [(.02, .9), (.1, .1), (.6, 1.0)])
def test_quiet_peaky_and_hot_mixes_end_inside_the_limits(level, crest):
    y = sound.master(speech(level, crest))
    assert -15 <= lufs(y) <= -13 and true_peak(y) <= -1


def test_a_mix_that_cannot_reach_the_limits_stops():
    with pytest.raises(RuntimeError, match="LUFS"):
        sound.master(np.zeros((3 * SR, 2)))
