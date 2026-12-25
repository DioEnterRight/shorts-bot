import hashlib
import json

import numpy as np
import pytest
import soundfile as sf

from tools.sounds import synthesize as foley


@pytest.mark.parametrize("effect", list(foley.DURATIONS))
def test_four_unapproved_but_machine_clean_takes(effect, tmp_path):
    path = foley.audition(effect, tmp_path, 12)
    rows = json.loads(path.read_text())["takes"]
    assert [r["seed"] for r in rows] == [12, 13, 14, 15]
    assert len({r["sha256"] for r in rows}) == 4
    for row in rows:
        file = path.parent / row["file"]
        assert hashlib.sha256(file.read_bytes()).hexdigest() == row["sha256"]
        x, sr = sf.read(file)
        assert sr == 48000 and x[0] == x[-1] == 0
        assert np.allclose(x, foley.synthesize(effect, row["seed"]), atol=2e-7)
        assert row["verdict"]["machine_ok"], row["verdict"]["reasons"]
        assert not row["verdict"]["ok"]
        assert row["verdict"]["metrics"]["peak_db"] <= -5.99


def test_cue_alias_and_refusal(tmp_path):
    assert np.array_equal(foley.synthesize(" SACK lands ", 7), foley.synthesize("bag thud", 7))
    with pytest.raises(ValueError):
        foley.audition("wooden tap with a rolling thunderstorm", tmp_path)
    with pytest.raises(ValueError):
        foley.audition("wooden tap", tmp_path, -1)
    assert not list(tmp_path.iterdir())
