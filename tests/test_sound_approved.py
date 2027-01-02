"""Approved library sounds (pipeline/sound_approved.py): the bot picks them by itself, only where a listener approved them, and never a changed one. Offline."""
import json
import shutil

import numpy as np
import pytest
import soundfile as sf

from pipeline import sound_approved as ap, sz_sound as sz
from pipeline.sound_judge import judge
from pipeline.sound_library import prepare, sha
from tools.sounds.approve import approve

SOFT, WOOD = "kenney-impactsounds_impactSoft_heavy_002", "kenney-impactsounds_impactWood_light_003"
YES = dict(listened=True, spectrogram=True, fit=True, clear=True, repetition_ok=True, notes="heard")


def film(text):
    words = [{"line": "a", "w": w, "i": i, "t0": i * .8, "t1": i * .8 + .5} for i, w in enumerate(text.split())]
    return {"words": words}, {"lines": [{"id": "a", "text": text}]}, {"twist_hole": [3.4, 4.8], "key_word": 0}


def picked(text, last=(), folder=ap.FOLDER):
    tl, script, mp = film(text)
    idx = sz.index()
    ev = sz.draft_events(script, tl, mp, idx, list(last), "test")
    return ev, ap.choose(ev, tl, list(last), idx, sz.SR, rest=sz.WINDOW, starts=sz.starts, folder=folder)


def test_every_row_is_a_listeners_approval_of_these_very_samples():
    rows = ap.registry()
    assert {r["id"] for r in rows} >= {SOFT, WOOD}
    for r in rows:
        x = ap.audio(r, sz.SR)          # raises when the samples, the review or the measures do not hold; CI runs this on Linux
        assert x.shape[1] == 2 and r["verdict"]["review"]["listened"] is True and r["source"]["license"] == "CC0-1.0"
        assert sha((ap.FOLDER / r["cut"]).read_bytes()) == r["cut_sha256"]


@pytest.mark.parametrize("text", ["Money sacks came before the board game then", "पैसे बोरे लेकर वे बोर्ड गेम खेलते रहे"])
def test_the_bot_takes_the_approved_sound_for_the_thing_it_was_approved_for(text):
    before, after = picked(text)
    got = {e["library_id"]: e for e in after if "library_id" in e}
    assert set(got) == {SOFT, WOOD}
    assert [e["library_id"] for e in after if "library_id" in e].count(WOOD) == 1       # once in a film
    kept = [e for e in after if "library_id" not in e and "under kenney" not in e["event"]]
    assert all(e in before for e in kept) and len(kept) == len(before) - 2
    layer, = (e for e in after if "under kenney" in e["event"])
    assert "cloth" in sz.index()["sfx"][layer["sfx"]]["tags"] and layer["i"] == got[SOFT]["i"] and layer["sfx"] not in {e["sfx"] for e in before}


def test_no_approval_no_change():
    before, after = picked("The clerk paid for a box and opened the door")       # a box is a thump too, but nobody approved this sound for a box
    assert before == after


def test_an_approved_sound_rests_ten_films():
    used = {"slug": "x", "sfx": [WOOD]}
    text = "Money sacks came before the board game then"
    ids = lambda last: {e["library_id"] for e in picked(text, last)[1] if "library_id" in e}
    assert ids([used] + [{"slug": str(k)} for k in range(9)]) == {SOFT}
    assert ids([used] + [{"slug": str(k)} for k in range(10)]) == {SOFT, WOOD}


@pytest.mark.parametrize("fault", ["samples", "file", "unlistened", "refused"])
def test_a_changed_or_unheard_sound_never_plays(tmp_path, fault):
    d = tmp_path / "approved"
    shutil.copytree(ap.FOLDER, d)
    j = json.loads((d / "approved.json").read_text(encoding="utf-8"))
    row = next(r for r in j["sounds"] if r["id"] == WOOD)
    if fault == "samples":
        x = sf.read(str(d / row["cut"]))[0]
        sf.write(str(d / row["cut"]), x * .99, sz.SR, subtype="PCM_24")
    elif fault == "file":
        (d / row["cut"]).unlink()
    elif fault == "unlistened":
        row["verdict"]["review"]["listened"] = False
    else:
        row["verdict"]["ok"] = False
    (d / "approved.json").write_text(json.dumps(j), encoding="utf-8")
    before, after = picked("They played a board game", folder=d)
    assert before == after                          # planning keeps the stock effect
    with pytest.raises((ValueError, OSError)):      # and the mixer has nothing to play
        ap.audio(ap.find(WOOD, d), sz.SR, d)


def test_the_mixer_plays_a_picked_cue_from_its_name_alone():
    row = ap.find(WOOD)
    x, lead, digest = sz._mix_cue(dict(library_id=WOOD, kind="hit", db=row["db"], event="piece"), {}, None, -17.)
    raw = ap.audio(row, sz.SR)
    np.testing.assert_allclose(x / np.abs(x).max(), raw / np.abs(raw).max())
    assert digest == row["sample_sha256"] and lead == sz.peak_at(raw)
    with pytest.raises(ValueError, match="no approval"):
        sz._mix_cue(dict(library_id="kenney-other", kind="hit", db=-10, event="piece"), {}, None, -17.)


def test_only_a_real_review_of_the_same_recording_is_written(tmp_path):
    t = np.arange(int(.3 * sz.SR)) / sz.SR
    source = tmp_path / "tap.wav"
    sf.write(source, np.repeat((.5 * np.sin(2 * np.pi * 300 * t) * np.exp(-t * 20))[:, None], 2, 1), sz.SR, subtype="PCM_24")
    x = prepare(source, .3, sz.SR)
    sf.write(tmp_path / "heard.wav", x[:, 0], sz.SR, subtype="FLOAT")
    row = dict(id="tap", license="CC0-1.0", sha256=sha(source.read_bytes()), source="test", url="https://example.org")
    ok = judge(tmp_path / "heard.wav", clap=.4, threshold=.1, review=YES)
    d = tmp_path / "reg"
    make = lambda review=ok, row=row, heard="heard.wav": approve(review, row, source, tmp_path / heard, tag="piece", words="tap", db=-12, folder=d)
    with pytest.raises(ValueError, match="did not pass"):
        make(judge(tmp_path / "heard.wav", clap=.4, threshold=.1))          # nobody listened
    with pytest.raises(ValueError, match="only CC0"):
        make(row=dict(row, license="Mixkit"))
    sf.write(tmp_path / "other.wav", x[::-1, 0], sz.SR, subtype="FLOAT")
    with pytest.raises(ValueError, match="not the recording"):
        make(heard="other.wav")
    assert ap.registry(d) == []
    make()
    assert len(ap.audio(ap.find("tap", d), sz.SR, d)) == len(x)
