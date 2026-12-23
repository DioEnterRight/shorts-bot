"""sz/ours/sound/ab_kenney.py: the old set is complete, so an A/B compares two whole films and not a film with holes. Offline."""
import importlib.util
from pathlib import Path

import numpy as np

spec = importlib.util.spec_from_file_location("ab_kenney", Path(__file__).parents[1] / "sz/ours/sound/ab_kenney.py")
A = importlib.util.module_from_spec(spec)
spec.loader.exec_module(A)


def test_every_old_sound_exists_and_is_the_same_each_time():
    one, two = A.sounds(), A.sounds()
    assert {v for v in A.OLD.values() if v} <= set(one)
    assert all(np.abs(x).max() > 0 and np.isfinite(x).all() for x in one.values())
    assert all(np.array_equal(one[k], two[k]) for k in one if k != "whoosh")       # the kit's whoosh draws on one noise source of its module
