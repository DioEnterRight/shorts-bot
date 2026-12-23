"""Share the unfinished units over two jobs.

    python -m tools.sounds.plan <progress.json> [unit ...]
    python -m tools.sounds.plan <progress.json> --trial 100     (about 100 clips, a few from every source)
"""
import json
from pathlib import Path
import sys

from . import source_archive, source_commons, source_fsd50k, source_packs

LANES = 2


def units():
    """Most useful first: Indian recordings and small packs, then trains, doors and Foley beside FSD50K."""
    archive, fsd = source_archive.units(), source_fsd50k.units()
    first = ["archive-india-1", "packs-1", "commons-pdsounds-1"]
    rest = [u for u in archive if u not in first]
    mixed = [u for pair in zip(rest, fsd) for u in pair] + rest[len(fsd):] + fsd[len(rest):]
    return first + mixed + [u for u in source_commons.units() + source_packs.units() if u not in first]


def lanes(progress, only=()):
    known = units()
    unknown = set(only) - set(known)
    if unknown:
        raise SystemExit("Unknown units: " + ", ".join(sorted(unknown)))
    finished = {k for k, v in progress.get("units", {}).items() if v["finished"]}
    todo = [u for u in (only or known) if u not in finished]
    return [lane for lane in (todo[i::LANES] for i in range(LANES)) if lane]


def trial(clips):
    """Half from the smallest FSD50K part, which tests the big download. Half shared by the other sources."""
    if not 10 <= clips <= 500:
        raise SystemExit("A trial takes 10 to 500 clips")
    others = ["archive-india-1", "archive-usc-01", "packs-1", "commons-pdsounds-1"]
    return [dict(lane=1, units="fsd50k-dev-6", most=str(clips // 2)),
            dict(lane=2, units=" ".join(others), most=str(-(-(clips - clips // 2) // len(others))))]


if __name__ == "__main__":
    if sys.argv[2:3] == ["--trial"]:
        print(json.dumps(trial(int(sys.argv[3]))))
        sys.exit()
    state = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    print(json.dumps([dict(lane=i + 1, units=" ".join(u), most=str(10 ** 9)) for i, u in enumerate(lanes(state, sys.argv[2:]))]))
