"""Search the versioned public catalogue or its private local overlay. Fetch one verified member."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import tempfile
from urllib.request import Request, urlopen

import numpy as np

LOCK = Path(__file__).resolve().parents[1] / "tools" / "sounds" / "catalogue.lock.json"
CACHE = Path(os.getenv("SHORTS_SOUNDS_CACHE", Path.home() / ".cache" / "shorts-bot" / "sounds"))
ALIAS = {"footsteps": "steps", "footstep": "steps", "walking": "steps", "wooden": "wood",
         "railway": "train", "railroad": "train", "locomotive": "train", "coins": "coin", "creaky": "creak",
         "crowds": "crowd", "storm": "thunder", "raining": "rain", "clink": "clinking", "banknotes": "paper",
         "bells": "bell", "striking": "hit", "impact": "hit", "monsoon": "rain", "whooshes": "whoosh"}
STOP = set("on a the in by of to from and at with for an sound sounds effect audio sfx".split())


def tokens(value):
    raw = re.findall("[a-z0-9]+", value.lower())
    return list(dict.fromkeys(ALIAS.get(t, t) for t in raw if t not in STOP and not t.isdigit()))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def atomic(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    Path(tmp.name).replace(path)
    return path


def download(url, digest, path):
    if path.exists() and sha(path.read_bytes()) == digest:
        return path
    if not url.startswith("https://"):
        raise ValueError("Expected an HTTPS catalogue URL")
    with urlopen(url, timeout=90) as f:
        data = f.read(256 * 1024**2 + 1)
    if len(data) > 256 * 1024**2 or sha(data) != digest:
        raise ValueError("Invalid catalogue asset")
    return atomic(path, data)


def install(lock=LOCK, cache=CACHE):
    spec = json.loads(Path(lock).read_text(encoding="utf8"))
    dest = Path(cache) / spec["version"]
    for name in ("catalogue.sqlite", "embeddings.npy"):
        if name in spec:
            download(spec[name]["url"], spec[name]["sha256"], dest / name)
    return dest / "catalogue.sqlite"


def catalogue(path=None):
    if path:
        return Path(path)
    private = CACHE / "local" / "catalogue.sqlite"
    return private if private.is_file() else install()


def index(path, rows):
    """Replace a snapshot transactionally. An item points to one pack, a URL, or a local file."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    try:
        db.execute("BEGIN")
        db.execute("DROP TABLE IF EXISTS items")
        db.execute("DROP TABLE IF EXISTS labels")
        db.execute("CREATE TABLE items (id TEXT PRIMARY KEY, kind TEXT, duration REAL, body TEXT)")
        db.execute("CREATE VIRTUAL TABLE labels USING fts5(key UNINDEXED,words)")
        for row in rows:
            key = row["id"]
            db.execute("INSERT INTO items VALUES(?,?,?,?)",
                       (key, row["kind"], row["duration"], json.dumps(row, ensure_ascii=False, allow_nan=False)))
            words = tokens(" ".join([key, row["name"], row.get("description", ""), *row["tags"]]))
            db.execute("INSERT INTO labels VALUES (?,?)", (key, " ".join(words)))
        db.commit()
    finally:
        db.close()


def connect(path):
    db = sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True)
    db.execute("PRAGMA trusted_schema=OFF")
    return db


def search(query, *, db=None, kind=None, min_len=0., max_len=1e7, lang="en", top=5, encoder=None):
    terms = tokens(query)
    if not terms or top < 1:
        return []
    path = catalogue(db)
    conn = connect(path)
    try:
        match = " OR ".join('"' + t + '"' for t in terms)
        words = {k: set(s.split()) for k, s in conn.execute(
            "SELECT key, words FROM labels WHERE labels MATCH ?", (match,))}
        candidates = conn.execute("SELECT body FROM items WHERE (? IS NULL OR kind=?) AND duration BETWEEN ? AND ?",
                                  (kind, kind, min_len, max_len))
        # Include non-literal hits only with a semantic encoder.
        ranked = []
        similarities = None
        if encoder is not None:
            vectors = np.load(path.with_name("embeddings.npy"), mmap_mode="r", allow_pickle=False)
            similarities = vectors @ encoder.text([query])[0]
        for (body,) in candidates:
            row = json.loads(body)
            label = words.get(row["id"], set())
            hits = label.intersection(terms)
            literal = len(hits) / len(terms)
            semantic = None
            if similarities is not None and "vector" in row:
                semantic = float(similarities[row["vector"]])
            if not hits and (semantic is None or semantic < .20):
                continue
            focus = set(tokens(" ".join([row["id"], *row["tags"]])))
            score = .75 * literal + .15 * len(focus.intersection(terms)) / len(terms) + .1 * row["quality"]
            if semantic is not None:
                score = .60 * score + .40 * np.clip(semantic / .55, 0., 1.)
            if lang == "hi" and set(tokens(" ".join(row["tags"]))) & {"india", "indian", "hindi", "tabla", "sitar"}:
                score += .08
            ranked.append(dict(row, score=round(float(score), 5), clap=semantic))
        return sorted(ranked, key=lambda r: (-r["score"], r["id"]))[:top]
    finally:
        conn.close()


def member(row, cache):
    start, size, total = row["offset"], row["length"], row["pack_size"]
    if start < 0 or size <= 0 or start + size > total or total > 210_000_000:
        raise ValueError("Bad pack bounds")
    end = start + size - 1
    whole = cache / (row["pack_sha"] + ".tar")
    if whole.exists() and sha(whole.read_bytes()) == row["pack_sha"]:
        with whole.open("rb") as fp:
            fp.seek(start)
            return fp.read(size)
    req = Request(row["pack_url"], headers={"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"})
    with urlopen(req, timeout=90) as response:
        if response.status == 206:
            if response.headers.get("Content-Range") != f"bytes {start}-{end}/{total}":
                raise ValueError("Unexpected Content-Range")
            return response.read(size + 1)
        if response.status != 200:
            raise ValueError("Pack request failed")
        raw = response.read(total + 1)
    if len(raw) != total or sha(raw) != row["pack_sha"]:
        raise ValueError("Invalid whole pack")
    atomic(whole, raw)
    return raw[start:start+size]


def fetch(key, *, db=None, cache=CACHE):
    path = catalogue(db)
    conn = connect(path)
    try:
        item = conn.execute("SELECT body FROM items WHERE id=?", (key,)).fetchone()
    finally:
        conn.close()
    if not item:
        raise KeyError(key)
    row = json.loads(item[0])
    if row.get("local"):
        file = Path(row["local"])
        if sha(file.read_bytes()) != row["sha256"]:
            raise ValueError("Local file changed")
        return file
    if not re.fullmatch("[0-9a-f]{64}", row["sha256"]) or row["extension"] not in {
            ".ogg", ".opus", ".flac", ".wav", ".mp3", ".aiff"}:
        raise ValueError("Bad catalogue member")
    dest = Path(cache) / "audio" / (row["sha256"] + row["extension"])
    if dest.exists() and sha(dest.read_bytes()) == row["sha256"]:
        return dest
    if row.get("source") == "mixkit":
        if not row["url"].startswith("https://assets.mixkit.co/"):
            raise ValueError("Unexpected source")
        return download(row["url"], row["sha256"], dest)
    if not re.fullmatch("[0-9a-f]{64}", row["pack_sha"]) or not row["pack_url"].startswith("https://"):
        raise ValueError("Bad pack URL or digest")
    raw = member(row, Path(cache) / "packs")
    if len(raw) != row["length"] or sha(raw) != row["sha256"]:
        raise ValueError("Sound digest mismatch")
    return atomic(dest, raw)


def select(query, *, assess, generate=None, **filters):
    """Never place an unreviewed or merely similar sound. One generated batch at most."""
    for row in search(query, **filters):
        if assess(row).get("ok") is True:
            return row
    if generate:
        accepted = []
        for seed in range(4):
            row = generate(query, seed)
            if row and assess(row).get("ok") is True:
                accepted.append(row)
        return max(accepted, key=lambda r: r["quality"], default=None)
    return None


def cue_sheet(episode, db, encoder=None):
    """Separate suggestions from edits. Keep exact frame or word times from the director."""
    folder = Path(episode) / "audio"
    events = json.loads((folder / "events.json").read_text(encoding="utf8"))
    sheet = []
    for ev in events:
        description = ev.get("event") or ev["sfx"]
        layer = "ambience" if ev.get("sfx", "").startswith("amb_") else "sfx"
        picks = search(description, kind=layer, db=db, encoder=encoder)
        sheet.append({"start": ev.get("t"), "length": ev.get("dur"), "kind": layer,
                      "description": description, "current": ev.get("sfx"),
                      "candidates": [dict(id=r["id"], score=r["score"], clap=r["clap"]) for r in picks]})
    atomic(folder / "library_candidates.json", json.dumps(sheet, indent=1).encode())
    return sheet


def prepare(candidate, length, sr, *, start=0.):
    """Trim to the requested window, resample, protect the edges and leave peak headroom."""
    from .sound_judge import _open
    from scipy.signal import resample_poly
    if start < 0 or length <= 0 or not np.isfinite(start + length):
        raise ValueError("Invalid sound window")
    with _open(candidate) as f:
        if start >= f.frames / f.samplerate:
            raise ValueError("Cue starts beyond source")
        f.seek(round(start * f.samplerate))
        x = f.read(round(length * f.samplerate), dtype="float32", always_2d=True)
        y = resample_poly(x, sr, f.samplerate, axis=0)[:round(length*sr)]
    if len(y) < 8 or not np.isfinite(y).all():
        raise ValueError("Unusable cue")
    fade = min(round(.004 * sr), len(y) // 4)
    curve = np.sin(np.linspace(0, np.pi/2, fade)) ** 2
    y[:fade] *= curve[:, None]
    y[-fade:] *= curve[::-1, None]
    peak = np.max(abs(resample_poly(y, 4, 1, axis=0)))
    if peak < 1e-6:
        raise ValueError("Empty cue")
    return y * (.65 / peak)


def reviewed_audio(event, sr):
    """Bind a saved approval to the exact trimmed samples the mixer will play."""
    from .sound_judge import judge
    proof = event["verdict"]
    if not judge(proof["metrics"], review=proof["review"], clap=proof["clap"], threshold=proof["threshold"])["ok"]:
        raise ValueError("Cue has not passed review")
    file = fetch(event["library_id"], db=os.getenv("SHORTS_SOUND_DB"))
    clip = prepare(file, event["length"], sr, start=event.get("start", 0.))
    if clip.shape[1] not in (1, 2) or sha(clip.tobytes()) != event["sample_sha256"] or sr != proof["metrics"]["sample_rate"]:
        raise ValueError("Cue changed after review")
    return clip[:, 0] if clip.shape[1] == 1 else clip
