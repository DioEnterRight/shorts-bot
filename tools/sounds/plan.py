"""Share the unfinished units over two jobs.

    python -m tools.sounds.plan <progress.json> [unit ...]
    python -m tools.sounds.plan <progress.json> --trial 100         (about 100 clips, a few from every effects source)
    python -m tools.sounds.plan <progress.json> --music-trial 70    (the same for music and the Indian sounds)

A unit may also be a group: "music" stands for all units whose names start with "music-".
"""
import json
from pathlib import Path
import sys

from . import source_archive, source_fsd50k, source_music, source_packs

LANES = 2
# These ask zenodo.org, which wants ten seconds between requests. Two jobs at once would halve that.
ZENODO = ("fsd50k-", "music-zenodo-")


def units():
    """Most useful first: Indian recordings and small packs, then trains, doors and Foley beside FSD50K, then music.

    Wikimedia Commons is not here: its robots.txt closes the API that this intake would need.
    """
    archive, fsd = source_archive.units(), source_fsd50k.units()
    first = ["archive-india-1", "packs-1"]
    rest = [u for u in archive if u not in first]
    mixed = [u for pair in zip(rest, fsd) for u in pair] + rest[len(fsd):] + fsd[len(rest):]
    return first + mixed + [u for u in source_packs.units() if u not in first] + source_music.units()


def chosen(only):
    known, out = units(), []
    for name in only:
        found = [name] if name in known else [u for u in known if u.startswith(name + "-")]
        if not found:
            raise SystemExit("Unknown unit: " + name)
        out += found
    return list(dict.fromkeys(out)) if only else known


def lanes(progress, only=()):
    finished = {k for k, v in progress.get("units", {}).items() if v["finished"]}
    out = [[] for _ in range(LANES)]
    for unit in chosen(only):
        if unit not in finished:
            lane = out[0] if unit.startswith(ZENODO) else min(out, key=len)
            lane.append(unit)
    return [lane for lane in out if lane]


def trial(clips, *groups):
    """An equal number of clips from every unit in a lane. Each lane takes half of the clips."""
    if not 10 <= clips <= 500:
        raise SystemExit("A trial takes 10 to 500 clips")
    return [dict(lane=i + 1, units=" ".join(group), most=str(-(-clips // (len(groups) * len(group)))))
            for i, group in enumerate(groups)]


# The smallest FSD50K part tests the big download. The music trial starts with the Indian picks of the mood map.
TRIALS = {"--trial": (["fsd50k-dev-6"], ["archive-india-1", "archive-usc-01", "packs-1"]),
          "--music-trial": (["music-first-1", "music-zenodo-1", "music-zenodo-2"],
                            ["music-india-1", "music-incompetech-1", "music-archive-1", "music-fma-1"])}


if __name__ == "__main__":
    if sys.argv[2:3] and sys.argv[2] in TRIALS:
        print(json.dumps(trial(int(sys.argv[3]), *TRIALS[sys.argv[2]])))
        sys.exit()
    state = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    print(json.dumps([dict(lane=i + 1, units=" ".join(u), most=str(10 ** 9))
                      for i, u in enumerate(lanes(state, sys.argv[2:]))]))
