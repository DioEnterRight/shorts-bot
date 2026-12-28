"""Films drawn on the render account (another GitHub account; sz/ours/render_account/README.md). No key anywhere:

  PC      order <episode>   Gate B and the director's passes first; then a bundle of the film (code, textures, models: never sound, never out/ or refs/) goes on a pre-release
                            "film-order-<id>" of our own public repo
  there   render-film.yml looks for orders every 15 minutes, counts the motion-blur steps of every frame, shares the frames out over 15 machines, draws them with the pinned software
                            renderer (sz/ours/ci/film_render.mjs, each machine replays the film up to its first frame), and puts the 3 second chunks on its own public release "film-<id>"
  PC      fetch <episode>   takes the chunks, checks film, frames, size and hash of each, and lays them where render_chunks.sh joins them. The voice and the mix never leave the PC

A film is drawn by ONE kind of machine: chunks of the graphics card and of the render account are never mixed (their skies and metal differ a little). After a repair only the chunks
that changed are ordered again (chunk_keep.py). What a machine did not finish is "missing" in the result: order again, only that is drawn.

  python -m pipeline.render_account order|fetch|status|drop <episode> [--stage rough|mid|final]
      Two lanes, each one film at a time, the oldest order first: finals (14 machines) and roughs and mids (5 machines); `line` shows who waits, draws or is back, with the pieces that came and
      that are missing. drop takes an order back. Every order has a try number; what did not come is ordered again (`order` once more), only that is drawn, by the same kind of renderer.
      final (the usual)   after Gate B, in final quality: chunks for render_chunks.sh
      rough, mid          the whole film once, small or full size without motion blur, no gate; fetch joins it to out/rough.mp4 or out/mid.mp4, which the film judge reads
This file also runs alone on the render account (plan, join), so it needs nothing but Python there.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

HOME = "DioEnterRight/shorts-bot"         # where orders are put
AWAY = "outrichguy/shorts-render"         # where films are drawn
MACHINES = {"final": 14, "rough": 5, "mid": 5}      # the two lanes together stay under the account's 20
FPS, CHUNK_S = 30, 3
QUERY = "s=2&mb=6&mbmax=32&sh=.7"         # the final settings, never reduced (render_chunks.sh has the same)
STAGE_Q = {"rough": "s=.5", "mid": "s=1&sh=.7", "final": QUERY}      # rough and mid as sz/ours/tools/render_stage.sh draws them on the PC
BACKEND, IMAGE = "lavapipe", "ubuntu-26.04"
SUBFRAME_S, SLOWEST = 9.55, 1.38          # seconds per motion-blur step on a GitHub machine, and the slowest processor seen against the mean (measured for prompt 1e2)
SETUP_S, JOB_S = 900, 5.3 * 3600          # set-up and replay of a machine; a job is ended by GitHub after 6 h
CI = ("film_render.mjs", "fingerprint.js", "glsl_sin.js", "lane.mjs", "renderer_setup.sh", "render_pins.json")
KINDS = {".js", ".mjs", ".json", ".html", ".css", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ttf", ".woff2", ".glb", ".bin", ".hdr", ".ktx2"}      # an allow-list: no sound can slip in
STAY = {"out", "audio", "refs", "node_modules", "qc"}
ENCODE = ["-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]      # as tools/render.mjs, so chunks join without a new encode


class Stopped(RuntimeError):
    """Said to the person at the keyboard, in one line."""


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with Path(p).open("rb") as f:
        while b := f.read(1 << 20):
            h.update(b)
    return h.hexdigest()


def beside_film(ep: Path) -> list[Path]:
    """The film's own files beside film.js that it really loads (world.js, camera.js, things.js …), followed from film.js. A dry run or an old copy that
    nothing loads does not count, and main.js is the engine's. (28 Dec: a film's world.js and camera.js were changed and its hash stayed the same.)"""
    seen, todo = set(), ["film.js"]
    while todo:
        f = ep / todo.pop()
        for n in re.findall(r"""['"]\./([\w-]+\.m?js)(?:\?[^'"]*)?['"]""", f.read_text(encoding="utf-8", errors="replace")) if f.is_file() else ():
            if n not in seen and n not in ("film.js", "main.js") and (ep / n).is_file():
                seen.add(n)
                todo.append(n)
    first = [n for n in ("world.js", "camera.js") if n in seen]      # this order is in the records of the films made on 28 Dec
    return [ep / n for n in first + sorted(seen - set(first))]


def film_sha(ep: Path) -> str:
    """sz_rules.film_sha, here once more because this file runs alone on the render account (a test holds the two together)."""
    h, skip = hashlib.sha256(), {"out", "audio", "refs", "node_modules"}
    top = [ep / n for n in ("film.js", "index.html", "lines.json", "timeline.json")] + beside_film(ep)
    mods = sorted(p for p in ep.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs", ".json") and len(p.relative_to(ep).parts) > 1 and p.relative_to(ep).parts[0] not in skip)
    for p in top + mods:
        h.update(p.relative_to(ep).as_posix().encode() + b"\0" + (p.read_bytes() if p.is_file() else b"missing") + b"\0")
    return h.hexdigest()[:16]


def film_s(ep: Path) -> float:
    tl = json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    return float(tl["film_dur"] if tl.get("film_dur") is not None else tl["words"][-1]["t1"] + .2)


def frames_of(chunk: int, dur: float) -> range:
    """The frames of a chunk, counted as render_chunks.sh and render.mjs do."""
    a = chunk * CHUNK_S * FPS
    return range(a, a + round((min(dur, (chunk + 1) * CHUNK_S) - chunk * CHUNK_S) * FPS))


# ───────────────────────── the PC: order ─────────────────────────
def files_of(ep: Path) -> list[Path]:
    return [p for p in sorted(ep.rglob("*")) if p.is_file() and p.relative_to(ep).parts[0] not in STAY and (p.suffix.lower() in KINDS or p.name == "VERSION")]


LEAN = ("id", "text", "roman", "who", "shows")


def lean(ep: Path, to: Path) -> Path:
    """The film with what drawing needs and nothing else: an order is public. The story's facts, sources, notes and the plan of the film stay on the PC."""
    reads = any(re.search(r"^(?!\s*(//|\*)).*lines\.json", p.read_text(encoding="utf-8", errors="replace"), re.M) for p in files_of(ep) if p.suffix in (".js", ".mjs", ".html"))
    for p in files_of(ep):
        rel = p.relative_to(ep)
        if rel.as_posix() == "lines.json" and not reads:      # the captions come from timeline.json: a note, a fact or a "shows" in lines.json changes no picture
            continue
        if rel.parts[0] == "variety" and p.name != "caption.json":
            continue
        if rel.as_posix() in ("notes.json", "maker_notes.json", "meta.json", "kit_timeline.json"):      # the maker's own papers: no picture reads them
            continue
        (to / rel).parent.mkdir(parents=True, exist_ok=True)
        if rel.as_posix() == "lines.json":
            j = json.loads(p.read_text(encoding="utf-8"))
            j = j if isinstance(j, dict) else {"lines": j}
            small = {**{k: j[k] for k in ("lang", "pauses") if k in j}, "lines": [{k: x[k] for k in LEAN if k in x} for x in j.get("lines", [])]}
            (to / rel).write_text(json.dumps(small, ensure_ascii=False), encoding="utf-8")
        elif p.suffix == ".js" and re.search(rb"\bDio\b", raw := p.read_bytes()):      # a person's name in a remark does not go public
            (to / rel).write_bytes(re.sub(rb"\bDio\b", b"the owner", raw))
        else:
            shutil.copyfile(p, to / rel)
    return to


def draw_sha(ep: Path) -> str:
    """The fingerprint of what a picture reads. Only this decides whether drawn pieces still belong to the film (the gates go on counting everything: film_sha)."""
    with tempfile.TemporaryDirectory() as td:
        return film_sha(lean(Path(ep).resolve(), Path(td) / "film"))


def bundle(ep: Path, chunks: list[int], out: Path, stage: str = "final", turn: int = 1, like: list | None = None) -> tuple[Path, dict]:
    """film.tgz + order.json for these chunks of the film as it is now. turn: which try this is; like: the renderer that drew the pieces that are here already."""
    ep, ours = Path(ep).resolve(), Path(__file__).resolve().parents[1] / "sz" / "ours"
    ws, sha, dur = ep.parents[1], film_sha(ep), film_s(ep)
    name = f"{re.sub(r'[^a-z0-9-]', '-', ep.name.lower())}-{sha[:10]}-{hashlib.sha256(json.dumps(chunks).encode()).hexdigest()[:6]}-{stage}-t{turn}"
    out.mkdir(parents=True, exist_ok=True)
    tgz = out / "film.tgz"
    with tempfile.TemporaryDirectory() as td, tarfile.open(tgz, "w:gz") as t:
        there = lean(ep, Path(td) / "film")
        for f in ("package.json", "package-lock.json"):
            t.add(ws / f, f"ws/{f}")
        for p in files_of(there):
            t.add(p, f"ws/episodes/{ep.name}/{p.relative_to(there).as_posix()}")
        there_sha = film_sha(there)
        for f in CI:
            t.add(ours / "ci" / f, f"ours/ci/{f}")
        t.add(Path(__file__), "render_account.py")
    order = {"id": name, "slug": ep.name, "film_sha": sha, "there_sha": there_sha, "try": turn, "like": like, "dur": dur, "frames": round(dur * FPS), "chunks": chunks, "stage": stage, "q": STAGE_Q[stage], "bundle_sha256": sha256(tgz)}
    (out / "order.json").write_text(json.dumps(order, indent=1), encoding="utf-8")
    return tgz, order


def open_chunks(ep: Path, keep=None) -> list[int]:
    """The chunks this film still needs. Refuses to mix two kinds of machine in one film."""
    if keep is None:
        sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sz" / "ours" / "tools"))
        from chunk_keep import sort_out as keep
    dur, d = film_s(ep), ep / "out" / "chunks"
    have = keep(ep, dur, CHUNK_S)
    if have and drawn_by(ep) != "account":
        raise Stopped(f"{len(have)} chunks of this film were drawn on this PC: finish it here (render_chunks.sh), or put {d} aside and order the whole film. The two do not mix")
    return [i for i in range(math.ceil(dur / CHUNK_S)) if i not in have]


def drawn_by(ep: Path) -> str:
    p = ep / "out" / "chunks" / "drawn_by.txt"
    return p.read_text(encoding="utf-8").strip() if p.exists() else "pc"


def gh(*args: str, run=subprocess.run) -> str:
    r = run(["gh", *args], capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    if r.returncode:
        raise Stopped(f"gh {' '.join(args[:3])}: {(r.stderr or r.stdout or '').strip()[-300:]}")
    return r.stdout


def place(ep: Path, stage: str) -> Path:
    """Where the chunks of a stage lie: only those of the final are the film's own."""
    return Path(ep) / "out" / ("chunks" if stage == "final" else f"chunks_{stage}")


def last_order(ep: Path, stage: str) -> dict:
    p = place(ep, stage) / "order.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def stage_chunks(ep: Path, stage: str) -> list[int]:
    """The chunks a rough or mid still needs. One rough, one mid: a finished one is never ordered again; pieces of another version of the film do not count."""
    d = place(ep, stage)
    if (Path(ep) / "out" / f"{stage}.mp4").exists():
        raise Stopped(f"out/{stage}.mp4 is drawn already: repairs go into the next stage")
    old = last_order(ep, stage)
    if old and old["there_sha"] != draw_sha(ep):
        for p in d.glob("c*.mp4"):
            p.unlink()
        (d / "renderer.json").unlink(missing_ok=True)
    return [i for i in range(math.ceil(film_s(ep) / CHUNK_S)) if not (d / f"c{i:03d}.mp4").exists()]


def order(ep: Path, gate=None, keep=None, tell=gh, stage: str = "final") -> dict:
    ep = Path(ep).resolve()
    if stage != "final":
        gate = lambda e: (True, "")      # Gate B opens for the final only
    if gate is None:
        from pipeline.sz_gate import render_ok as gate
    ok, why = gate(ep)
    if not ok:
        raise Stopped(f"no order: {why}")
    old = last_order(ep, stage)
    if old and not old.get("fetched"):
        if old["there_sha"] == draw_sha(ep):
            raise Stopped(f"{old['id']} is ordered already and not fetched yet: `status` tells how it stands, `drop` takes it back")
        try:      # an older version of this film still waits: nobody needs it
            tell("release", "delete", f"film-order-{old['id']}", "--repo", HOME, "--yes", "--cleanup-tag")
        except Stopped:
            pass
    chunks = open_chunks(ep, keep) if stage == "final" else stage_chunks(ep, stage)
    if not chunks:
        raise Stopped("every chunk of this film is here: join them with render_chunks.sh")
    same = place(ep, stage) / "renderer.json"
    like = json.loads(same.read_text(encoding="utf-8")) if same.exists() and list(same.parent.glob("c*.mp4")) else None
    pins = json.loads((Path(__file__).resolve().parents[1] / "sz" / "ours" / "ci" / "render_pins.json").read_text(encoding="utf-8"))
    now = [str(pins["chrome"]), str(pins["images"][IMAGE]["mesa"])]
    if like and not all(a in b or b in a for a, b in zip(like, now, strict=False)):
        raise Stopped(f"THE RENDERER HAS CHANGED since this film's first pieces ({' / '.join(like)}, now {' / '.join(now)}): one film, one renderer. Put {same.parent} aside and order the whole film")
    with tempfile.TemporaryDirectory() as td:
        tgz, o = bundle(ep, chunks, Path(td), stage, old.get("try", 0) + 1, like)
        tell("release", "create", f"film-order-{o['id']}", str(tgz), str(Path(td) / "order.json"), "--repo", HOME, "--prerelease", "--title", f"Film order {o['id']}",
             "--notes", "An order for the render account. Picture only. It is removed when the film is back.")
    d = place(ep, stage)
    d.mkdir(parents=True, exist_ok=True)
    (d / "drawn_by.txt").write_text("account", encoding="utf-8")
    (d / "order.json").write_text(json.dumps(o, indent=1), encoding="utf-8")
    return o


# ───────────────────────── the render account: plan and join ─────────────────────────
def share_out(counts: dict[int, int], frames: list[int], machines: int = MACHINES["final"], job_s: float = JOB_S) -> list[list[int]]:
    """The frames in runs without a gap, as even as possible over the machines; more runs than machines when one would not end in time (the rest waits for a free machine)."""
    step = SUBFRAME_S * SLOWEST
    cost = {f: counts.get(f, 32) * step + step for f in frames}          # one step more: the picture is read back, hashed and written
    room = job_s - SETUP_S

    def cut(limit: float) -> list[list[int]]:
        out: list[list[int]] = []
        used = 0.0
        for f in sorted(frames):
            if not out or f != out[-1][-1] + 1 or used + cost[f] > limit:
                out.append([])
                used = 0.0
            out[-1].append(f)
            used += cost[f]
        return out
    if len(cut(room)) >= machines:
        return cut(room)
    lo, hi = max(cost.values()), room
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if len(cut(mid)) <= machines else (mid, hi)
    return cut(hi)


def plan(o: dict, counts_json: dict) -> list[dict]:
    if counts_json["frames"] != o["frames"]:
        raise Stopped(f"the film has {counts_json['frames']} frames here, the order says {o['frames']}")
    counts = {r["frame"]: r["n"] for r in counts_json["rows"]}
    want = [f for c in o["chunks"] for f in frames_of(c, o["dur"])]
    return [{"n": i, "frames": f"{r[0]}-{r[-1]}"} for i, r in enumerate(share_out(counts, want, MACHINES[o.get("stage", "final")]))]


def join(o: dict, parts: Path, out: Path, run=subprocess.run) -> dict:
    """The machines' frames -> one mp4 per finished chunk + result.json. A chunk with a frame missing, broken or drawn by something else is left out and named."""
    out.mkdir(parents=True, exist_ok=True)
    groups: dict[tuple, dict[int, Path]] = {}      # pieces of one film come from one kind of renderer: (Chrome, Mesa) -> its frames
    bad: list[str] = []
    for d in sorted(p.parent for p in Path(parts).rglob("shard.json")):
        s = json.loads((d / "shard.json").read_text(encoding="utf-8"))
        if "llvmpipe" not in str(s.get("renderer") or "") or s.get("q") != o["q"] or s.get("errors"):
            bad.append(f"{d.name}: {s.get('renderer')}, {s.get('errors')}")
            continue
        kind = (str(s.get("chrome_version")), str((s.get("host") or {}).get("mesa")))
        man = d / "manifest.jsonl"
        for row in (json.loads(x) for x in (man.read_text(encoding="utf-8").splitlines() if man.exists() else []) if x.strip()):
            jpg = d / f"f{row['frame']:05d}.jpg"
            if jpg.exists() and sha256(jpg) == row["jpg_sha"]:
                groups.setdefault(kind, {})[row["frame"]] = jpg
    # the pieces that are on the PC already decide; else the largest group. The others are missing and drawn again, the film never waits for ever
    kind = tuple(o["like"]) if o.get("like") else max(groups, key=lambda g: len(groups[g]), default=())
    good = groups.get(kind, {})
    bad += [f"{len(v)} frames by another renderer ({', '.join(g)}), not used" for g, v in groups.items() if g != kind]
    done, missing = [], []
    for c in o["chunks"]:
        fr = frames_of(c, o["dur"])
        if any(f not in good for f in fr):
            missing.append(c)
            continue
        mp4 = out / f"c{c:03d}.mp4"
        with tempfile.TemporaryDirectory() as td:
            for k, f in enumerate(fr):
                shutil.copy(good[f], Path(td) / f"{k:05d}.jpg")
            try:
                run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(Path(td) / "%05d.jpg"), *ENCODE, str(mp4)], check=True)
            except (OSError, subprocess.SubprocessError) as e:
                bad.append(f"chunk {c}: {str(e)[:120]}")
                mp4.unlink(missing_ok=True)
                missing.append(c)
                continue
        done.append({"chunk": c, "frames": len(fr), "sha256": sha256(mp4)})
    res = {**{k: o[k] for k in ("id", "slug", "film_sha", "q")}, "done": done, "missing": missing, "renderer": list(kind), "bad": bad}
    (out / "result.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    return res


# ───────────────────────── the PC: fetch ─────────────────────────
def get(name: str, tag: str, to: Path) -> Path:
    """A file of the render account's public release; no key is needed or sent."""
    for wait in (3, 10, 30, 60, 0):      # a weak connection drops often: ask again, only a clear "not there" ends it at once
        try:
            with urllib.request.urlopen(f"https://github.com/{AWAY}/releases/download/{tag}/{name}", timeout=60) as r, to.open("wb") as f:
                shutil.copyfileobj(r, f)
            return to
        except urllib.error.HTTPError as e:
            if e.code == 404 or not wait:
                raise
        except (OSError, urllib.error.URLError):
            if not wait:
                raise
        time.sleep(wait)
    return to


def shape(mp4: Path) -> tuple[int, int, int]:
    r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_read_frames", "-of", "json", str(mp4)],
                       capture_output=True, text=True, check=False)
    s = (json.loads(r.stdout or "{}").get("streams") or [{}])[0]
    return int(s.get("width", 0)), int(s.get("height", 0)), int(s.get("nb_read_frames", 0))


def whole(ep: Path, stage: str) -> Path:
    """The chunks of a rough or mid as one film, with the mix if there is one."""
    d, out, mix = place(ep, stage), ep / "out" / f"{stage}.mp4", ep / "audio" / "mix.wav"
    (d / "concat.txt").write_text("".join(f"file '{p.name}'\n" for p in sorted(d.glob("c*.mp4"))), encoding="utf-8")
    sound = ["-i", str(mix), "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k"] if mix.exists() else []
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(d / "concat.txt"), *sound, "-c:v", "copy", "-movflags", "+faststart", str(out)], check=True)
    return out


def fetch(ep: Path, take=get, tell=gh, stage: str = "final") -> dict:
    """The drawn chunks into out/chunks (rough, mid: joined to one film), each checked. What is not right is not taken."""
    ep = Path(ep).resolve()
    d = place(ep, stage)
    if not (d / "order.json").exists():
        raise Stopped("this film was never ordered")
    o = json.loads((d / "order.json").read_text(encoding="utf-8"))
    if o.get("fetched"):
        raise Stopped("this order was fetched already" + (f"; missing {o['fetched']['missing']}: order again" if o["fetched"]["missing"] else ""))
    if draw_sha(ep) != o["there_sha"]:
        raise Stopped("the film has changed since it was ordered: order it again")
    with tempfile.TemporaryDirectory() as td:
        try:
            res = json.loads(take("result.json", f"film-{o['id']}", Path(td) / "result.json").read_text(encoding="utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise Stopped("not finished yet") from None
            raise
        if (res["id"], res["film_sha"], res["q"]) != (o["id"], o["film_sha"], o["q"]):
            raise Stopped("the result belongs to another film")
        for r in res["done"]:
            c = r["chunk"]
            if c not in o["chunks"]:
                raise Stopped(f"chunk {c} was not ordered")
            if (d / f"c{c:03d}.mp4").exists() and sha256(d / f"c{c:03d}.mp4") == r["sha256"]:
                continue      # came before the connection broke
            p = take(f"c{c:03d}.mp4", f"film-{o['id']}", Path(td) / f"c{c:03d}.mp4")
            if sha256(p) != r["sha256"] or shape(p) != (1080, 1920, len(frames_of(c, o["dur"]))):
                raise Stopped(f"chunk {c} came damaged: fetch again")
            shutil.move(str(p), d / p.name)
    if res["done"]:
        (d / "renderer.json").write_text(json.dumps(res["renderer"]), encoding="utf-8")
    if stage != "final" and not res["missing"]:
        whole(ep, stage)
    (d / "order.json").write_text(json.dumps({**o, "fetched": {"done": [r["chunk"] for r in res["done"]], "missing": res["missing"], "bad": res.get("bad") or []}}, indent=1), encoding="utf-8")
    # everything that came is safe here: the order goes, and with it (render-film.yml) the film's release over there
    tell("release", "delete", f"film-order-{o['id']}", "--repo", HOME, "--yes", "--cleanup-tag")
    return res


def drop(ep: Path, tell=gh, stage: str = "final") -> str:
    """Our own order out of the line. What was drawn already stays."""
    p = place(ep, stage) / "order.json"
    if not p.exists():
        raise Stopped("this film was never ordered")
    o = json.loads(p.read_text(encoding="utf-8"))
    tell("release", "delete", f"film-order-{o['id']}", "--repo", HOME, "--yes", "--cleanup-tag")
    p.unlink()
    return o["id"]


def line(tell=gh) -> list[str]:
    """The orders that wait or are being drawn, the oldest (the next one) first."""
    rows = json.loads(tell("release", "list", "--repo", HOME, "--limit", "100", "--json", "tagName,createdAt"))
    return [r["tagName"].removeprefix("film-order-") for r in sorted(rows, key=lambda r: r["createdAt"]) if r["tagName"].startswith("film-order-")]


def stands(name: str, take=get) -> str:
    """How an order really stands, in words: nothing is "finished" while a piece of it is missing."""
    with tempfile.TemporaryDirectory() as td:
        try:
            res = json.loads(take("result.json", f"film-{name}", Path(td) / "r.json").read_text(encoding="utf-8"))
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
            return "waits or is being drawn"
    d, m = len(res["done"]), len(res["missing"])
    why = f" ({'; '.join(res['bad'])[:200]})" if res.get("bad") else ""
    return f"COMPLETE, all {d} pieces: fetch it" if not m else f"NOTHING DRAWN, {m} pieces missing{why}: fetch, then order again" if not d else f"PART, {d} of {d + m} pieces, missing {res['missing']}{why}: fetch, then order again"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=("order", "fetch", "status", "drop", "line", "plan", "join", "check"))
    ap.add_argument("at", nargs="?", default=".", help="the episode (order, fetch, status); the unpacked order (plan, join, check)")
    ap.add_argument("--stage", choices=tuple(STAGE_Q), default="final")
    a = ap.parse_args(argv)
    at = Path(a.at)
    try:
        if a.cmd == "order":
            o = order(at, stage=a.stage)
            print(f"ordered: {o['id']}, {len(o['chunks'])} chunks")
        elif a.cmd == "fetch":
            r = fetch(at, stage=a.stage)
            print(f"drawn by Chrome and Mesa {' / '.join(r['renderer']) or 'nobody'}")
            print(f"{len(r['done'])} chunks are here" + (f", missing: {r['missing']}: order again" if r["missing"] else ": join them with render_chunks.sh" if a.stage == "final" else f": the film is out/{a.stage}.mp4"))
        elif a.cmd == "drop":
            print(f"taken back: {drop(at, stage=a.stage)}")
        elif a.cmd == "line":
            for name in line():
                print(f"{name}: {stands(name)}")
        elif a.cmd == "status":
            o = last_order(at, a.stage)
            if not o:
                raise Stopped("this film was never ordered")
            f = o.get("fetched")
            print(f"{o['id']}: " + (stands(o["id"]) if not f else "fetched, all pieces are here" if not f["missing"] else f"fetched, missing {f['missing']}: order again"))
        else:
            o = json.loads((at / "order.json").read_text(encoding="utf-8"))
            if a.cmd == "check":     # the machine draws the film that was ordered, or nothing
                if (got := film_sha(at / "ws" / "episodes" / o["slug"])) != o["there_sha"]:
                    raise Stopped(f"this is film {got}, ordered was {o['there_sha']}")
                print("film ok")
            elif a.cmd == "plan":
                print(json.dumps(plan(o, json.loads((at / "counts.json").read_text(encoding="utf-8")))))
            else:
                r = join(o, at / "parts", at / "film")
                print(f"{len(r['done'])} chunks, missing {r['missing']}")
    except Stopped as e:
        print(f"STOPPED: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
