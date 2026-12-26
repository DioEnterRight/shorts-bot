"""Search the versioned public catalogue or its private local overlay. Fetch one verified member."""
from __future__ import annotations

from functools import lru_cache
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


def _save(path, stream, digest=None, *, limit=256 * 1024**2, exact=False):
    """Commit a complete download only after its size and SHA-256 pass."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    hasher = hashlib.sha256()
    size = 0
    tmp = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    part = Path(tmp.name)
    try:
        with tmp as dst:
            while chunk := stream.read(min(1024**2, limit - size + 1)):
                size += len(chunk)
                if size > limit:
                    raise ValueError("Asset exceeds size limit")
                hasher.update(chunk)
                dst.write(chunk)
        if (exact and size != limit) or (digest and hasher.hexdigest() != digest):
            raise ValueError("Invalid catalogue asset")
        part.replace(path)
    finally:
        part.unlink(missing_ok=True)
    return path


def atomic(path, data):
    from io import BytesIO
    return _save(path, BytesIO(data), limit=len(data))


def matches(path, digest):
    try:
        with path.open("rb") as f:
            return hashlib.file_digest(f, "sha256").hexdigest() == digest
    except FileNotFoundError:
        return False


def download(url, digest, path):
    if not re.fullmatch("[0-9a-f]{64}", digest):
        raise ValueError("Invalid digest")
    if matches(path, digest):
        return path
    if not url.startswith("https://"):
        raise ValueError("Expected an HTTPS catalogue URL")
    with urlopen(url, timeout=90) as f:
        return _save(path, f, digest)


@lru_cache(maxsize=8)
def _ensure_catalogue(path, url, digest, identity):
    # A replacement, write or size change invalidates the process-local verified snapshot.
    return download(url, digest, path)


def install(lock=LOCK, cache=CACHE, *, semantic=True):
    spec = json.loads(Path(lock).read_text(encoding="utf8"))
    if not re.fullmatch(r"[a-zA-Z0-9_-][a-zA-Z0-9_.-]*", spec["version"]):
        raise ValueError("Invalid catalogue version")
    dest = Path(cache) / spec["version"]
    for name in ("catalogue.sqlite", "embeddings.npy"):
        if name in spec and (semantic or name == "catalogue.sqlite"):
            path = dest / name
            if not path.exists():
                download(spec[name]["url"], spec[name]["sha256"], path)
            else:
                stat = path.stat()
                identity = stat.st_dev, stat.st_ino, stat.st_mtime_ns, stat.st_ctime_ns, stat.st_size
                _ensure_catalogue(path, spec[name]["url"], spec[name]["sha256"], identity)
    return dest / "catalogue.sqlite"


def catalogue(path=None, *, semantic=False):
    if path:
        return Path(path)
    private = CACHE / "local" / "catalogue.sqlite"
    return private if private.is_file() else install(semantic=semantic)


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


def _fits(row, mood, vocals, bpm, key, content_id):
    """The music filters. A sound that does not state the asked-for fact does not pass."""
    return ((mood is None or mood in row.get("mood", ())) and (vocals is None or row.get("vocals") == vocals)
            and (bpm is None or bpm[0] <= (row.get("bpm") or -1) <= bpm[1]) and (key is None or row.get("key") == key)
            and (content_id is None or row.get("content_id") in content_id))


def search(query, *, db=None, kind=None, min_len=0., max_len=1e7, lang="en", top=5, encoder=None, credited=False,
           mood=None, vocals=None, bpm=None, key=None, content_id=None):
    """Rank sounds for a scene. Sounds that need a credit line appear only for callers that will show it.

    For music: mood="sad", vocals="no", bpm=(90, 120), key="A minor", content_id={"low", "unknown"} (risk of a claim
    by YouTube's Content ID: low, possible or unknown).
    """
    terms = tokens(query)
    if not terms or top < 1:
        return []
    path = catalogue(db, semantic=encoder is not None)
    conn = connect(path)
    try:
        match = " OR ".join('"' + t + '"' for t in terms)
        words = {k: set(s.split()) for k, s in conn.execute(
            "SELECT key, words FROM labels WHERE labels MATCH ?", (match,))}
        # Resolve exact FTS hits via the primary key without decoding every sound.
        where = "(? IS NULL OR kind=?) AND duration BETWEEN ? AND ?"
        params = (kind, kind, min_len, max_len)
        if encoder is None:
            candidates = conn.execute(
                "SELECT body FROM items WHERE id IN (SELECT key FROM labels WHERE labels MATCH ?) AND " + where,
                (match, *params))
        else:
            candidates = conn.execute("SELECT body FROM items WHERE " + where, params)
        # Include non-literal hits only with a semantic encoder.
        ranked = []
        similarities = None
        if encoder is not None:
            vectors = np.load(path.with_name("embeddings.npy"), mmap_mode="r", allow_pickle=False)
            similarities = vectors @ encoder.text([query])[0]
        for (body,) in candidates:
            row = json.loads(body)
            if row.get("credit") and not credited or not _fits(row, mood, vocals, bpm, key, content_id):
                continue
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
    if whole.is_file() and whole.stat().st_size == total:
        with whole.open("rb") as fp:
            fp.seek(start)
            cached = fp.read(size)
            if sha(cached) == row["sha256"]:
                return cached
    req = Request(row["pack_url"], headers={"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"})
    with urlopen(req, timeout=90) as response:
        if response.status == 206:
            if response.headers.get("Content-Range") != f"bytes {start}-{end}/{total}":
                raise ValueError("Unexpected Content-Range")
            return response.read(size + 1)
        if response.status != 200:
            raise ValueError("Pack request failed")
        _save(whole, response, row["pack_sha"], limit=total, exact=True)
    with whole.open("rb") as fp:
        fp.seek(start)
        return fp.read(size)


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
        if not matches(file, row["sha256"]):
            raise ValueError("Local file changed")
        return file
    if not re.fullmatch("[0-9a-f]{64}", row["sha256"]) or row["extension"] not in {
            ".ogg", ".opus", ".flac", ".wav", ".mp3", ".aiff"}:
        raise ValueError("Bad catalogue member")
    dest = Path(cache) / "audio" / (row["sha256"] + row["extension"])
    if matches(dest, row["sha256"]):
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


def credits(keys, *, db=None):
    """The credit lines a film owes for the sounds it uses, each once. CC0 sounds need none."""
    conn = connect(catalogue(db))
    try:
        found = [conn.execute("SELECT body FROM items WHERE id=?", (key,)).fetchone() for key in dict.fromkeys(keys)]
    finally:
        conn.close()
    if None in found:
        raise KeyError("Unknown sound id")
    return list(dict.fromkeys(line for (body,) in found if (line := json.loads(body).get("credit"))))


def select(query, *, assess, generate=None, **filters):
    """Never place an unreviewed or merely similar sound. One generated batch at most."""
    for row in search(query, **filters):
        if assess(row).get("ok") is True:
            return row
    if generate is None:
        from tools.sounds.generate import callback
        generate = callback(**filters)  # None unless SHORTS_SOUND_GEN names an installed local model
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
    from tools.sounds.synthesize import audition, effect

    sheet = []
    auditions = {}
    for ev in events:
        description = ev.get("event") or ev["sfx"]
        layer = "ambience" if ev.get("sfx", "").startswith("amb_") else "sfx"
        picks = search(description, kind=layer, db=db, encoder=encoder)
        sheet.append({"start": ev.get("t"), "length": ev.get("dur"), "kind": layer,
                      "description": description, "current": ev.get("sfx"),
                      "candidates": [dict(id=r["id"], score=r["score"], clap=r["clap"]) for r in picks]})
        if layer == "sfx" and (not picks or picks[0]["score"] < .55):
            try:
                kind = effect(description)
            except ValueError:
                continue
            if kind not in auditions:
                # Audition once per sound across director retries. Never mix an unreviewed take.
                root = folder / "auditions"
                previous = sorted(root.glob(kind.replace(" ", "-") + "-*/audition.json"))
                manifest = None
                for item in previous:
                    try:
                        saved = json.loads(item.read_text(encoding="utf8"))
                        if saved["kind"] == kind and len(saved["takes"]) == 4 and all(
                            t["file"] == f"take-{i}.wav" and matches(item.parent / t["file"], t["sha256"])
                            for i, t in enumerate(saved["takes"])
                        ):
                            manifest = item
                            break
                    except (OSError, KeyError, TypeError, ValueError):
                        continue
                auditions[kind] = (manifest or audition(description, root)).relative_to(folder).as_posix()
            sheet[-1]["audition"] = auditions[kind]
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
    if proof.get("ok") is not True or proof.get("status") != "pass":
        raise ValueError("Cue has not passed review")
    if not judge(proof["metrics"], duration=event["length"], review=proof["review"],
                 clap=proof["clap"], threshold=proof["threshold"])["ok"]:
        raise ValueError("Cue has not passed review")
    file = fetch(event["library_id"], db=os.getenv("SHORTS_SOUND_DB"))
    clip = prepare(file, event["length"], sr, start=event.get("start", 0.))
    metrics = proof["metrics"]
    if (clip.shape[1] not in (1, 2) or metrics["channels"] != clip.shape[1]
            or sr != metrics["sample_rate"] or abs(metrics["duration"] * sr - len(clip)) > 1
            or len(clip) < round(event["length"] * sr) or sha(clip.tobytes()) != event["sample_sha256"]):
        raise ValueError("Cue changed after review")
    return clip[:, 0] if clip.shape[1] == 1 else clip
