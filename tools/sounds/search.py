"""Search the shared catalogue. Supply --model or SHORTS_CLAP_MODEL for hybrid ranking."""
import argparse
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from pipeline.sound_library import search


def main():
    p = argparse.ArgumentParser()
    p.add_argument("query")
    p.add_argument("--kind", choices=["music", "sfx", "ambience"])
    p.add_argument("--lang", choices=["en", "hi"], default="en")
    p.add_argument("--min-len", type=float, default=0.)
    p.add_argument("--max-len", type=float, default=1e7)
    p.add_argument("--top", type=int, default=5)
    p.add_argument("--model", default=os.getenv("SHORTS_CLAP_MODEL"))
    p.add_argument("--db", type=Path)
    args = vars(p.parse_args())
    model = args.pop("model")
    if model:
        from tools.sounds.embed import Encoder
        args["encoder"] = Encoder(model)
    for row in search(**args):
        print(json.dumps({k: row.get(k) for k in (
            "id", "name", "kind", "source", "duration", "quality", "score", "clap", "link_only")}))


if __name__ == "__main__":
    main()
