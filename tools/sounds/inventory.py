"""Prepare a manifest of public sources. No private voice, scratch, or import directories."""
import argparse
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / ".claude/skills/animated-shorts-kit/library"


def inventory(kenney=None):
    meta = {}
    for line in (KIT / "SOUND_LICENCES.md").read_text(encoding="utf8").splitlines():
        if line.startswith(("| sfx/", "| music/")):
            name, title, author, license, url, _, digest = [v.strip() for v in line.split("|")[1:-1]]
            if license == "CC0 1.0":
                meta[name] = (title, author, url, digest)
    kit = json.loads((KIT / "SOUND_INDEX.json").read_text(encoding="utf8"))
    for kind in ("sfx", "music"):
        for key, item in kit[kind].items():
            title, author, url, digest = meta[item["file"]]
            path = KIT / item["file"]
            sha = hashlib.sha256(path.read_bytes()).hexdigest()
            if sha != item["sha256"] or not sha.startswith(digest):
                raise ValueError(f"Unexpected audio: {key}")
            if url == "own work":
                source = "original"
                url = "https://github.com/DioEnterRight/shorts-bot/blob/0e0467a/sz/ours/sound/make_fx.py"
            elif url.startswith("https://opengameart.org/"):
                source = "opengameart"
            elif url.startswith("https://freesound.org/"):
                source = "freesound"
            else:
                raise ValueError(url)
            yield dict(id=key, path=str(path), kind="ambience" if key.startswith("amb_") else kind,
                       source=source, url=url, name=title, description=item.get("what", title), author=author,
                       bpm=item.get("bpm"), tags=item["tags"] + item.get("moods", []), license="CC0-1.0", sha256=sha)
    if kenney:
        for item in json.loads((kenney / "index.json").read_text()):
            path = (kenney / item["path"]).resolve()
            if (path.parent != kenney.resolve() or item["license"] != "CC0-1.0" or item["source"] != "kenney"
                    or hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]):
                raise ValueError("Unexpected pack member")
            name = re.sub(r"([a-z])([A-Z])", r"\1 \2", path.stem).replace("_", " ")
            yield dict(item, id=path.stem, path=str(path), kind="sfx", description=name, author="Kenney",
                       tags=name.lower().split())


def main():
    import sys
    sys.path.insert(0, str(ROOT))
    from pipeline.sound_judge import measure
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    parser.add_argument("--kenney", type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    rows = list(inventory(args.kenney))
    (args.out / "inventory.json").write_text(json.dumps(rows))
    for i, row in enumerate(rows):
        dest = args.out / (row["sha256"] + ".json")
        if not dest.exists():
            result = measure(row["path"])
            dest.with_suffix(".part").write_text(json.dumps(result, allow_nan=False))
            dest.with_suffix(".part").replace(dest)
        if i % 50 == 0:
            print(i, row["id"], flush=True)
    print("Measured", len(rows))


if __name__ == "__main__":
    main()
