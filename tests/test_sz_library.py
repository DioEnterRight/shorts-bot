"""The sound library in the repo: every file is there, unchanged, CC0 with its source, and every cue and place of the planner has a sound."""

import hashlib
import json

from pipeline import look, sz_sound

LIB = sz_sound.LIB
INDEX = json.loads(sz_sound.INDEX.read_text(encoding="utf-8"))
ROWS = [*INDEX["music"].values(), *INDEX["sfx"].values()]


def test_every_file_is_there_unchanged_and_nothing_extra():
    for r in ROWS:
        assert hashlib.sha256((LIB / r["file"]).read_bytes()).hexdigest() == r["sha256"], r["file"]
    on_disk = {p.relative_to(LIB).as_posix() for d in (LIB / "music", LIB / "sfx" / "sz") for p in d.glob("*.opus")}
    assert on_disk == {r["file"] for r in ROWS}


def test_every_file_has_a_cc0_row_with_a_source():
    doc = {}
    for ln in (LIB / "SOUND_LICENCES.md").read_text(encoding="utf-8").splitlines():
        c = [x.strip() for x in ln.split("|")]
        if len(c) > 7 and c[1].endswith(".opus"):
            doc[c[1]] = c
    assert set(doc) == {r["file"] for r in ROWS}
    for f, c in doc.items():
        assert c[4].startswith("CC0") and c[5], f


def test_every_cue_place_and_small_sound_can_be_filled():
    have = {t for r in INDEX["sfx"].values() for t in r["tags"]}
    need = {c[1] for c in sz_sound.CUES} | {p[1] for p in sz_sound.PLACES} | set(sz_sound.SMALL) | {"riser", "boom", "whoosh", "stamp"}
    assert not need - have


def test_music_covers_every_mood_with_room_for_ten_films_of_history():
    assert len(INDEX["music"]) >= 12
    moods = {m for r in INDEX["music"].values() for m in r["moods"]}
    assert moods <= set(look.MOODS) and len(moods) >= 11
    for name, r in INDEX["music"].items():
        assert "loop" not in name and len(r["downbeats"]) >= 4 and r["hits"], name
