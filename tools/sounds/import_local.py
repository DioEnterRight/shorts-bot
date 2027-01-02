"""Explicit, local-only overlay. Rebuild from the locked catalogue so removed imports vanish."""
import argparse
import json
import os
from pathlib import Path
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_judge import measure
from pipeline.sound_library import CACHE, connect, index, install, sha, tokens, atomic


def overlay(public, folder, dest, encoder=None):
    dest = Path(dest)
    folder = Path(folder).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    conn = connect(public)
    try:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT body FROM items")]
    finally:
        conn.close()
    seen = {r["sha256"] for r in rows}
    vectors = []
    original = Path(public).with_name("embeddings.npy")
    if original.exists():
        vectors.extend(np.load(original, allow_pickle=False))
    added = 0
    for path in sorted(folder.rglob("*")):
        if path.suffix.lower() not in (".wav", ".flac", ".mp3", ".ogg", ".opus", ".aiff") or not path.is_file():
            continue
        if not path.resolve().is_relative_to(folder):
            continue
        digest = sha(path.read_bytes())
        if digest in seen:
            continue
        seen.add(digest)
        tags = tokens(str(path.relative_to(folder).with_suffix("")))
        kind = next((k for k in ("music", "ambience", "sfx") if k in path.relative_to(folder).parts[:-1]), "sfx")
        row = dict(id="local_" + digest[:24], kind=kind, source="private", name=path.stem,
                   local=str(path), sha256=digest, tags=tags, **measure(path))
        if encoder:
            row["vector"] = len(vectors)
            vectors.append(encoder.audio([path])[0])
        rows.append(row)
        added += 1
    dest.mkdir(parents=True, exist_ok=True)
    if vectors:
        import io
        out = io.BytesIO()
        np.save(out, np.asarray(vectors, dtype="float16"), allow_pickle=False)
        atomic(dest / "embeddings.npy", out.getvalue())
    index(dest / "catalogue.sqlite", rows)
    return added


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=Path)
    p.add_argument("--folder", type=Path, default=Path.home() / "shorts-bot-local/sound-import")
    p.add_argument("--model", default=os.getenv("SHORTS_CLAP_MODEL"))
    a = p.parse_args()
    model = None
    if a.model:
        from tools.sounds.embed import Encoder
        model = Encoder(a.model)
    print(overlay(a.db or install(), a.folder, CACHE / "local", model), "private imports")
