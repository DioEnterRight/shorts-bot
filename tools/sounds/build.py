"""Build a public index exclusively from pack receipts and verified link metadata."""
import argparse
import json
from pathlib import Path
import sys

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_library import index, sha

BASE = "https://github.com/DioEnterRight/shorts-bot-sounds/releases/download"


def links(manifest):
    for item in json.loads(manifest.read_text(encoding="utf8")):
        path = Path(item["local"])
        if sha(path.read_bytes()) != item["sha256"] or not item["url"].startswith("https://assets.mixkit.co/"):
            raise ValueError(item["title"])
        info = sf.info(path)
        kind = "ambience" if any(t.startswith("amb_") for t in item["tags"]) else item["kind"]
        yield dict(id=f"mixkit_{item['kind']}_{item['id']}", name=item["title"], source="mixkit",
                   description=item["title"], tags=item["tags"], author=item["author"], url=item["url"],
                   sha256=item["sha256"], extension=".mp3", sample_rate=info.samplerate, channels=info.channels,
                   kind=kind, duration=info.duration, quality=0., link_only=True)


def build(root, mixkit, release, semantic):
    out = root / release
    out.mkdir(exist_ok=True)
    rows, vectors = [], []
    for raw in json.loads((root / "packed.json").read_text()):
        r = {k: raw[k] for k in ("id", "name", "kind", "source", "url", "author", "description", "tags",
                                  "sha256", "extension", "pack", "pack_sha", "pack_size", "offset", "length", "license")}
        if raw.get("bpm"):
            r["bpm"] = raw["bpm"]
        r["pack_url"] = f"{BASE}/{r['source']}/{r['pack']}"
        metrics = root / "metrics"
        r.update(json.loads((metrics / (r["sha256"] + ".json")).read_text()))
        if semantic:
            r["vector"] = len(vectors)
            vectors.append(np.load(metrics / (r["sha256"] + ".npy"), allow_pickle=False))
        rows.append(r)
    if mixkit:
        rows.extend(links(mixkit))
    index(out / "catalogue.sqlite", rows)
    files = ["catalogue.sqlite"]
    if semantic:
        np.save(out / "embeddings.npy", np.stack(vectors).astype("float16"), allow_pickle=False)
        files.append("embeddings.npy")
    lock = {"version": release, "count": len(rows), "vectors": len(vectors)}
    for name in files:
        lock[name] = {"url": f"{BASE}/{release}/{name}", "sha256": sha((out / name).read_bytes())}
    (out / "catalogue.lock.json").write_text(json.dumps(lock, indent=2) + "\n")
    print(json.dumps(lock, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("--mixkit", type=Path)
    parser.add_argument("--version", required=True)
    parser.add_argument("--semantic", action="store_true")
    args = parser.parse_args()
    build(args.root, args.mixkit, args.version, args.semantic)
