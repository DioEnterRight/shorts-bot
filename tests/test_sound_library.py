"""Offline acceptance tests for the catalogue, range requests, search and local overlay."""
from io import BytesIO
import json

import numpy as np
import pytest
import soundfile as sf

from pipeline import sound_library as sl
from tools.sounds.import_local import overlay
from tools.sounds.pack import volumes


@pytest.fixture
def catalogue(tmp_path):
    rows = []
    for key, name, kind in [
            ("door", "creaky door", "sfx"), ("rain", "rain storm", "ambience"),
            ("horn", "Indian railway horn", "sfx"), ("piano", "sad piano", "music"),
            ("tabla", "Indian tabla groove", "music"), ("coin", "clinking coins", "sfx"),
            ("wind", "wind through trees", "ambience"), ("bell", "temple bell", "sfx"),
            ("boots", "footsteps on gravel", "sfx"), ("wood", "light wooden impact", "sfx")]:
        rows.append(dict(id=key, name=name, duration=3, quality=.9, tags=name.split(), kind=kind,
                         sha256=sl.sha(key.encode()), vector=len(rows)))
    db = tmp_path / "catalogue.sqlite"
    sl.index(db, rows)
    np.save(db.with_name("embeddings.npy"), np.eye(len(rows), dtype=np.float16))
    return db


@pytest.mark.parametrize("query,expected", [
    ("door creak", "door"), ("rain on tin roof", "rain"), ("Indian train horn", "horn"),
    ("sad piano", "piano"), ("tabla groove", "tabla"), ("coin clink", "coin"),
    ("wind through trees", "wind"), ("temple bells", "bell"), ("walking gravel", "boots"),
    ("wood hit", "wood")])
def test_query(catalogue, query, expected):
    assert sl.search(query, db=catalogue, lang="hi")[0]["id"] == expected


def test_filters_and_semantic(catalogue):
    class Encoder:
        def text(self, texts):
            return np.eye(10)[[2]]

    assert sl.search("toot", db=catalogue, encoder=Encoder())[0]["id"] == "horn"
    assert not sl.search("piano", db=catalogue, kind="sfx")
    assert not sl.search("door", db=catalogue, min_len=4)
    assert not sl.search("rain", db=catalogue, max_len=1)
    assert not sl.search("() * : ;;", db=catalogue)


@pytest.mark.parametrize("mode", ["range", "full", "bad_bytes", "bad_offset"])
def test_fetch(monkeypatch, tmp_path, mode):
    sounds = []
    for i in range(2):
        f = tmp_path / f"{i}.ogg"
        f.write_bytes(bytes([i])*123)
        sounds.append(dict(path=str(f), source="kenney", license="CC0-1.0", id=f"sound{i}",
                           sha256=sl.sha(f.read_bytes()), kind="sfx", duration=1, name="bell", tags=[]))
    rows = list(volumes(sounds, tmp_path))
    for row in rows:
        row["pack_url"] = "https://example.org/releases/" + row["pack"]
    db = tmp_path / "db"
    sl.index(db, rows)
    raw = (tmp_path / rows[0]["pack"]).read_bytes()
    start = rows[1]["offset"]
    calls = []

    def get(req, timeout):
        calls.append(req.get_header("Range"))
        if mode == "full":
            response = BytesIO(raw)
            response.status = 200
            return response
        response = BytesIO(b"x"*123 if mode == "bad_bytes" else raw[start:start+123])
        response.status = 206
        header = f"bytes {start}-{start+122}/{len(raw)}"
        response.headers = {"Content-Range": "" if mode == "bad_offset" else header}
        return response

    monkeypatch.setattr(sl, "urlopen", get)
    if mode.startswith("bad"):
        with pytest.raises(ValueError):
            sl.fetch("sound1", db=db, cache=tmp_path / "cache")
        return
    for i in [1, 0 if mode == "full" else 1]:
        assert sl.fetch(f"sound{i}", db=db, cache=tmp_path / "cache").read_bytes() == bytes([i])*123
    assert calls == [f"bytes={start}-{start+122}"]


def test_gap_requests_four_generated_candidates(catalogue):
    seeds = []

    def generate(q, seed):
        seeds.append(seed)
        return dict(quality=seed / 4, seed=seed)

    assert sl.select("sitar", assess=lambda r: {"ok": r["seed"] < 3}, generate=generate,
                     db=catalogue)["seed"] == 2
    assert seeds == list(range(4))
    assert sl.select("bell", assess=lambda r: {"ok": False}, db=catalogue) is None


def test_overlay_is_private_and_idempotent(tmp_path, catalogue):
    original = catalogue.read_bytes()
    folder, dest = tmp_path / "drop", tmp_path / "overlay"
    (folder / "music").mkdir(parents=True)
    f = folder / "music" / "my sitar.wav"
    sf.write(f, np.sin(np.arange(48000)*.05)*.2, 48000)
    for _ in range(2):
        assert overlay(catalogue, folder, dest) == 1
    db = dest / "catalogue.sqlite"
    row, = sl.search("sitar", kind="music", db=db)
    assert sl.fetch(row["id"], db=db) == f.resolve()
    assert catalogue.read_bytes() == original
    assert not sl.search("sitar", db=catalogue)
    f.write_bytes(b"changed")
    with pytest.raises(ValueError):
        sl.fetch(row["id"], db=db)


def test_cue_sheet_preserves_picture_timing(tmp_path, catalogue):
    folder = tmp_path / "audio"
    folder.mkdir()
    source = json.dumps([dict(t=1.04, dur=.4, event="bell", sfx="bell_02")])
    (folder / "events.json").write_text(source)
    cue, = sl.cue_sheet(tmp_path, catalogue)
    assert cue["start"] == 1.04 and cue["candidates"][0]["id"] == "bell"
    assert (folder / "events.json").read_text() == source


def test_pack_refuses_local_audio(tmp_path):
    with pytest.raises(ValueError):
        list(volumes([{"source": "private", "license": "local"}], tmp_path))


def test_asset_install_is_lazy_and_detects_cache_changes(tmp_path, monkeypatch):
    source = {"catalogue.sqlite": b"sqlite", "embeddings.npy": b"embeddings"}
    lock = tmp_path / "lock.json"
    spec = {k: dict(url="https://example.org/" + k, sha256=sl.sha(v)) for k, v in source.items()}
    lock.write_text(json.dumps(dict(spec, version="v1")))
    calls = []

    def get(url, timeout):
        name = url.rsplit("/", 1)[-1]
        calls.append(name)
        return BytesIO(source[name])

    monkeypatch.setattr(sl, "urlopen", get)
    path = sl.install(lock, tmp_path, semantic=False)
    assert calls == ["catalogue.sqlite"]
    sl.install(lock, tmp_path)
    sl.install(lock, tmp_path)
    assert calls == ["catalogue.sqlite", "embeddings.npy"]
    path.write_bytes(b"truncated")
    sl.install(lock, tmp_path)
    assert path.read_bytes() == b"sqlite"
    assert calls[-1] == "catalogue.sqlite"


def test_failed_stream_leaves_no_partial_or_changed_cache(tmp_path):
    path = tmp_path / "cached"
    path.write_bytes(b"old")
    with pytest.raises(ValueError):
        sl._save(path, BytesIO(b"new"), sl.sha(b"other"))
    with pytest.raises(ValueError):
        sl._save(path, BytesIO(b"oversize"), limit=2)
    assert list(tmp_path.iterdir()) == [path]
    assert path.read_bytes() == b"old"


def test_rejected_cue_cannot_be_replayed():
    with pytest.raises(ValueError, match="not passed"):
        sl.reviewed_audio({"verdict": {"ok": False, "status": "fix"}}, 48000)


def test_cached_tar_reads_only_member_and_refetches_corruption(tmp_path, monkeypatch):
    raw = b"0123456789"
    row = dict(pack_sha=sl.sha(raw), sha256=sl.sha(b"456"), offset=4, length=3,
               pack_size=len(raw), pack_url="https://example.org/pack.tar")
    cached = tmp_path / (row["pack_sha"] + ".tar")
    cached.write_bytes(b"xxxx456xxx")
    calls = []

    def get(req, timeout):
        calls.append(req.get_header("Range"))
        response = BytesIO(raw)
        response.status = 200
        return response

    monkeypatch.setattr(sl, "urlopen", get)
    assert sl.member(row, tmp_path) == b"456"
    assert not calls
    cached.write_bytes(b"xxxxxxxxxx")
    assert sl.member(row, tmp_path) == b"456"
    assert calls == ["bytes=4-6"]
    assert cached.read_bytes() == raw


def test_lexical_search_avoids_nonmatching_payloads(catalogue, monkeypatch):
    original = json.loads
    seen = []

    def load(body):
        row = original(body)
        seen.append(row["id"])
        return row

    monkeypatch.setattr(sl.json, "loads", load)
    assert sl.search("tabla", db=catalogue)[0]["id"] == "tabla"
    assert seen == ["tabla"]


def test_missing_cues_create_reusable_auditions(tmp_path, catalogue):
    folder = tmp_path / "audio"
    folder.mkdir()
    events = [dict(t=sec, sfx="old", event=desc) for sec, desc in
              enumerate(["relay closes", "relay click", "distant ships"])]
    (folder / "events.json").write_text(json.dumps(events))
    first = sl.cue_sheet(tmp_path, catalogue)
    assert first[0]["audition"] == first[1]["audition"]
    assert "audition" not in first[2]
    assert first == sl.cue_sheet(tmp_path, catalogue)
    manifest = folder / first[0]["audition"]
    assert all(not t["verdict"]["ok"] for t in json.loads(manifest.read_text())["takes"])
    (manifest.parent / "take-0.wav").write_bytes(b"corrupt")
    assert sl.cue_sheet(tmp_path, catalogue)[0]["audition"] != first[0]["audition"]


def test_listening_survives_a_header_that_promises_too_much(monkeypatch):
    """A damaged or variable-rate MP3 can claim twice its length: the middle part is then empty (crashed five music units)."""
    from contextlib import contextmanager
    import numpy as np
    from pipeline import sound_judge
    from tools.sounds.embed import Encoder

    class File:
        samplerate, frames, at = 48000, 48000 * 100, 0

        def seek(self, n):
            self.at = n

        def read(self, n, **_):
            return np.ones((max(0, min(n, 48000 * 30 - self.at)), 2), "float32")

    @contextmanager
    def opened(_):
        yield File()

    enc = object.__new__(Encoder)
    seen = []
    enc.extractor = lambda windows, **_: seen.append([len(w) for w in windows]) or {"n": len(windows)}
    enc.model = type("M", (), {"get_audio_features": None})()
    enc._encode = lambda fn, inputs: np.ones((inputs["n"], 4), "float32")
    monkeypatch.setattr(sound_judge, "_open", opened)
    assert enc.audio(["a.mp3", "b.mp3"]).shape == (2, 4)
    assert seen == [[480000, 480000]]
