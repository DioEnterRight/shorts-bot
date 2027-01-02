"""stagecheck's fist-cut rule (MISTAKES SZ3J): its two limits must split the eight labelled hand pictures of the green film, and it only warns
until lib/staging.js has the repair. The counts were measured by stagecheck.mjs on that film (film hash 7c89c10086c83ff4), the labels are the blind
judge's (REPORT of 15 Dec) checked by eye. The film itself is played by sz/ours/tests/stage_fixture.sh fistcut / fistclean."""
import re

from pipeline import director

TEXT = (director.OURS / "tools" / "stagecheck.mjs").read_text(encoding="utf-8")
# time: (cut in the picture?, [share of the fist hidden by the prop, how much the held face looks at the camera] per hand on it)
LABELLED = {
    1.0: (False, []),
    1.1: (True, [(.35, .221), (1, -.289)]),
    2.1: (True, [(.88, -.172), (.35, .099)]),
    3.0: (False, [(.12, .655)]),
    3.3: (False, [(.06, .687)]),
    4.1: (True, [(.35, .161), (.88, -.246)]),
    4.8: (False, [(.41, .004), (.59, -.089)]),
    4.9: (False, [(.41, .010), (.59, -.094)]),
}


def test_the_limits_split_the_labelled_pictures():
    cut, seen = (float(re.search(rf"\b{k} = (\.\d+)", TEXT).group(1)) for k in ("FCUT", "FSEEN"))
    for t, (label, hands) in LABELLED.items():
        assert any(share >= cut and face > seen for share, face in hands) == label, t


def test_it_only_warns_without_the_flag():
    assert "if (opt['fist-cut']) add('fist-cut'" in TEXT and "warn fist-cut" in TEXT
    seen = director._stagecheck_fixes({"findings": [], "fist_cuts": [{"prop": "parcel", "hand": "hero L", "t0": 1.1, "t1": 1.7, "share": .35}]})
    assert not seen
