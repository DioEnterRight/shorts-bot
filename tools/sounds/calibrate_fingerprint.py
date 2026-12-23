"""Print how far apart true copies and different recordings sit: python calibrate_fingerprint.py <folder> <scratch> [n]

Copies are made on the spot: each clip goes through Opus, MP3 and a level change. Different recordings are
all pairs of clips whose sounding length matches, which is the only case where a mistake can happen.
"""
from concurrent.futures import ProcessPoolExecutor
import itertools
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from tools.sounds.fingerprint import distance, fingerprint, same_length  # noqa: E402

COPIES = {"opus": ["-c:a", "libopus", "-b:a", "64k"], "mp3": ["-c:a", "libmp3lame", "-b:a", "96k"],
          "wav": ["-af", "volume=-9dB", "-c:a", "pcm_s16le"]}
AUDIO = {".wav", ".flac", ".ogg", ".opus", ".mp3"}


def one(job):
    path, scratch = job
    mine, copies = fingerprint(path), {}
    for kind, options in COPIES.items() if mine else ():
        out = scratch / f"{path.stem}.{kind}"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(path), *options, str(out)], check=True)
        other = fingerprint(out)
        out.unlink()
        copies[kind] = distance(mine, other) if other and same_length(mine, other) else None
    return path.name, mine, copies


def main(folder, scratch, most):
    scratch.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in folder.rglob("*") if p.suffix.lower() in AUDIO)
    files = files[::max(1, len(files) // most)]
    with ProcessPoolExecutor(3) as pool:
        done = [r for r in pool.map(one, [(f, scratch) for f in files]) if r[1]]
    apart = sorted((distance(a[1], b[1]), a[0], b[0]) for a, b in itertools.combinations(done, 2)
                   if same_length(a[1], b[1]))
    kept = {k: [r[2][k] for r in done if r[2][k] is not None] for k in COPIES}
    print(json.dumps({
        "clips": len(done), "copies_with_other_length": sum(v is None for r in done for v in r[2].values()),
        "copies_50_95_99_100": {k: np.percentile(v, [50, 95, 99, 100]).round(3).tolist() for k, v in kept.items()},
        "different_pairs": len(apart),
        "different_0_1_5_50": np.percentile([d for d, *_ in apart], [0, 1, 5, 50]).round(3).tolist(),
        "closest": [(round(d, 3), a[:8], b[:8]) for d, a, b in apart[:25]]}))


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 10 ** 6)
