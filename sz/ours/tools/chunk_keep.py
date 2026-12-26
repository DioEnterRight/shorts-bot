"""Which chunks of a full render still show the film? render_chunks.sh asks before it draws.   python chunk_keep.py <episode> <seconds> <chunk seconds>

Until 26 Dec 2026 a chunk that was there was kept, also when the film had been repaired after it was drawn: the final film then held the old pictures. Now every chunk is known by
small stills of its seconds (FPS a second, half size). Changed film: the stills are shot again, a chunk whose stills are all the same stays, the others are drawn anew. So a repair
costs only its own seconds (owner's rule, 26 December: one final; only the seconds with a fault are drawn again). Nothing is deleted: an old chunk goes to out/chunks/old/.
"""
from __future__ import annotations

import json
import math
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sz_rules import FILM_SKIP, film_sha  # noqa: E402

FPS = 5
EDGE = .15            # seconds round a repaired moment that count as repaired too
SAME = 3              # levels of 255 a pixel may differ (the graphics card rounds)


def times(i: int, dur: float, ch: float) -> list[float]:
    a, b = i * ch, min(dur, (i + 1) * ch)
    n = max(1, round((b - a) * FPS))
    return [round(a + (b - a) * (k + .5) / n, 3) for k in range(n)]


def shoot(ep: Path, ts: list[float], out: Path) -> list[Path]:
    """Small stills of the film as it is now, in the order of ts."""
    ws = ep.parents[1]
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    r = subprocess.run(["node", "tools/render.mjs", f"episodes/{ep.name}/index.html", "--q", "s=.5", "--stills", ",".join(f"{t:.3f}" for t in ts), "--dir", out.relative_to(ws).as_posix()],
                       cwd=ws, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    got = sorted((p for p in out.iterdir() if p.suffix in (".jpg", ".png")), key=lambda p: float(p.stem.lstrip("t").split("_")[0]))
    if r.returncode or len(got) != len(ts):
        raise RuntimeError(f"{len(got)} of {len(ts)} stills: {(r.stdout + r.stderr)[-400:]}")
    return got


def same(a: Path, b: Path) -> bool:
    from PIL import Image, ImageChops

    with Image.open(a) as x, Image.open(b) as y:
        return x.size == y.size and max(hi for _, hi in ImageChops.difference(x.convert("RGB"), y.convert("RGB")).getextrema()) <= SAME


def changed_at(ep: Path) -> float:
    top = [ep / n for n in ("film.js", "index.html", "lines.json", "timeline.json")]
    return max((p.stat().st_mtime for p in top + [p for p in ep.rglob("*.js") if p.relative_to(ep).parts[0] not in FILM_SKIP] if p.is_file()), default=0.0)


def repaired(ep: Path, film: str) -> list[tuple[float, float]]:
    """The seconds of the faults that were repaired in this film (qc/<slug>/mid_repaired.json): from the first to the last still of each. They are drawn again whatever the small
    stills say: a repair of a few frames can lie between two of them."""
    p = ep.parents[1] / "qc" / ep.name / "mid_repaired.json"
    j = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    ts = [[float(m[1]) for s in f.get("stills") or [] if (m := re.search(r"t(\d+\.\d+)\.\w+$", str(s)))] for f in j.get("faults") or []] if j.get("film") == film else []
    return [(min(x), max(x)) for x in ts if x]


def sort_out(ep: Path, dur: float, ch: float, shot=shoot) -> list[int]:
    """Puts every chunk that no longer shows the film aside; -> the chunks that stay."""
    ep = Path(ep).resolve()
    d = ep / "out" / "chunks"
    d.mkdir(parents=True, exist_ok=True)
    n, film, note = math.ceil(dur / ch), film_sha(ep), d / "film.json"
    have = {i: d / f"c{i:03d}.mp4" for i in range(n) if (d / f"c{i:03d}.mp4").exists()}
    extra = [p for p in d.glob("c[0-9][0-9][0-9].mp4") if p not in have.values()]
    was = json.loads(note.read_text(encoding="utf-8")) if note.exists() else None
    form = {"dur": round(dur, 3), "ch": ch}
    if was and was["film"] == film and was["form"] == form and not extra:
        return sorted(have)
    small, new = d / "small", ep.parents[1] / "qc" / ep.name / "chunk_small"
    ts = [times(i, dur, ch) for i in range(n)]
    stills, k, now = shot(ep, [t for x in ts for t in x], new), 0, {}
    for i, x in enumerate(ts):
        now[i], k = stills[k:k + len(x)], k + len(x)
    if was is None:              # chunks from before this rule: they count when nothing of the film is newer than they are
        since = changed_at(ep)
        keep = [i for i, p in have.items() if p.stat().st_mtime >= since]
    elif was["form"]["ch"] != ch:
        keep = []
    else:                        # another length: only the last chunk of the shorter film has other seconds, its stills lie elsewhere
        keep = [i for i in have if was["times"].get(str(i)) == ts[i] and all((small / f"{i:03d}_{j:02d}{p.suffix}").exists() and same(small / f"{i:03d}_{j:02d}{p.suffix}", p) for j, p in enumerate(now[i]))]
    mended = repaired(ep, film)
    keep = [i for i in keep if not any(a <= min(dur, (i + 1) * ch) + EDGE and b >= i * ch - EDGE for a, b in mended)]
    for p in [p for i, p in have.items() if i not in keep] + extra:
        old = d / "old"
        old.mkdir(exist_ok=True)
        p.replace(old / f"{p.stem}_{time.strftime('%m%d_%H%M%S')}{p.suffix}")
    shutil.rmtree(small, ignore_errors=True)
    small.mkdir()
    for i, x in now.items():
        for j, p in enumerate(x):
            shutil.copy(p, small / f"{i:03d}_{j:02d}{p.suffix}")
    note.write_text(json.dumps({"film": film, "form": form, "times": {str(i): x for i, x in enumerate(ts)}}), encoding="utf-8")
    return sorted(keep)


if __name__ == "__main__":
    kept = sort_out(Path(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]))
    print(f"chunks that still show the film: {len(kept)}" + (f" ({', '.join(map(str, kept))})" if kept else ""))
