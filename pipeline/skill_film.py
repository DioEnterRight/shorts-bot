"""A finished film of one of the four skills -> the Post queue (data/history.json).

  python -m pipeline.skill_film send <skill's studio folder> <video>   # where the film was made, after `studio.py package`; needs `gh` signed in
  python -m pipeline.skill_film take                                   # the Post workflow, every run: films that were sent join the queue

A sent film is a GitHub Release `org-<lang>-<video>` holding final.mp4 + meta.json, the same two files the daily bot queues (vid-...).
Only the Post run writes data/, so nothing is pushed from the maker's machine. It then posts like every other film: the next slot of its
language, both platforms, never twice.
"""

import hashlib
import json
import os
import re
import sys
import tempfile
import time
from pathlib import Path

from . import qc
from .common import ROOT, load_config, load_history, log, norm_text, now_ist, run, save_history

CAPTION = 2150  # instagram._container cuts there; the hashtags stand last and must survive


def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


def read(f):
    if not f.exists():
        sys.exit(f"{f} is missing: finish the film first (python studio.py next, then package)")
    return json.loads(f.read_text(encoding="utf-8-sig"))


def film(studio, video, cfg, history):
    """-> (final.mp4, meta for publish.py). Stops with the reason when the film may not be posted."""
    studio = studio / "studio" if (studio / "studio" / "studio.py").exists() else studio
    ep, out = studio / "org" / "ws" / "episodes" / video, studio / "OUTPUT" / video
    lang = re.search(r"(?m)^lang: *(\w+)", (studio / "config.yaml").read_text(encoding="utf-8"))[1]
    m, yes = read(ep / "meta.json"), read(ep / "approvals.json").get("final") or {}
    mp4, raw, thumb = out / "final.mp4", ep / "out" / "final.mp4", out / "thumbnail.png"
    for f in (mp4, raw, thumb):
        if not f.exists():
            sys.exit(f"{f} is missing: python studio.py package {video}")
    if yes.get("film") != sha(raw)[:16]:
        sys.exit(f"nobody said yes to this film: python studio.py approve {video} final")
    if thumb.stat().st_mtime < raw.stat().st_mtime or sha(mp4) not in [sha(f) for f in (raw, ep / "out" / "final_channel.mp4") if f.exists()]:
        sys.exit(f"the film was drawn again after it was packed: python studio.py package {video}")

    title, text = m["title"].strip(), m["description"].strip()
    tags = ["#" + t.strip().lstrip("#") for t in m["hashtags"] if t.strip(" #")][: int(cfg["publish"].get("hashtags_max", 5))]
    if not 0 < len(title) <= 100 or not text or not tags or re.search("[<>]", title + text):
        sys.exit("meta.json: title of 1-100 letters, description and hashtags, no < or > (YouTube refuses them)")
    if any(norm_text(v.get("title") or "") == norm_text(title) for v in history["videos"]):
        sys.exit(f"a film called '{title}' was posted before: give this one its own title")
    room = CAPTION - len(title) - len(" ".join(tags)) - 4
    short = text if len(text) <= room else text[: room - 1].rsplit(None, 1)[0] + "…"
    d = cfg.get("disclosure") or {}
    return mp4, {
        "id": f"org-{lang}-{video}",
        "title": title,
        "description": text,
        "hashtags": tags,
        "caption": f"{title}\n\n{short}\n\n{' '.join(tags)}",
        "duration": round(qc.check(mp4), 2),  # size, 30 fps, codecs, length: what every posted film passes
        "language": lang,
        "synthetic_youtube": bool(d.get("youtube_synthetic", False)),
        "ai_label_instagram": bool(d.get("instagram_ai_label", True)),
    }


def send(studio, video, tries=3):
    mp4, meta = film(Path(studio), video, load_config(), load_history())
    tag = meta["id"]
    if run(["gh", "release", "view", tag, "--json", "tagName"], check=False, capture=True, cwd=ROOT).returncode == 0:
        sys.exit(
            f"{tag} was sent before. A new version of the film: gh release delete {tag} --yes --cleanup-tag (only while it is not posted), then send again"
        )
    with tempfile.TemporaryDirectory() as td:
        f = Path(td) / "meta.json"
        f.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
        for n in range(1, tries + 1):
            try:  # gh publishes the release only after both files are up
                run(["gh", "release", "create", tag, mp4, f, "--title", meta["title"], "--notes", meta["caption"]], capture=True, cwd=ROOT)
                break
            except RuntimeError:
                run(["gh", "release", "delete", tag, "--yes", "--cleanup-tag"], check=False, capture=True, cwd=ROOT)
                if n == tries:
                    raise
                time.sleep(20 * n)
    log(f"Sent {tag}: the next Post run (at most 12 min) takes it into the queue, the next free {meta['language']} slot posts it")


def take():
    history = load_history()
    known = {v.get("tag") for v in history["videos"]}
    res = run(["gh", "api", f"repos/{os.environ['GITHUB_REPOSITORY']}/releases?per_page=100"], capture=True)
    for r in reversed(json.loads(res.stdout)):  # oldest first
        tag, files = r["tag_name"], {a["name"] for a in r["assets"] if a["state"] == "uploaded"}
        if not tag.startswith("org-") or tag in known or r["draft"] or not {"final.mp4", "meta.json"} <= files:
            continue
        try:
            with tempfile.TemporaryDirectory() as td:
                run(["gh", "release", "download", tag, "-p", "meta.json", "-D", td])
                m = json.loads((Path(td) / "meta.json").read_text(encoding="utf-8"))
            keep = {k: m[k] for k in ("id", "title", "language", "duration")}
            assert m["id"] == tag and m["caption"] and m["description"] and m["hashtags"]
        except (RuntimeError, ValueError, KeyError, AssertionError) as e:
            log(f"{tag} is not a film of a skill, left alone: {type(e).__name__} {e}", "WARN")
            continue
        history["videos"].append(
            {
                **keep,
                "topic": m["title"],
                "theme": "org",
                "storyboard": "org",
                "tag": tag,
                "status": "queued",
                "created": now_ist().isoformat(timespec="minutes"),
            }
        )
        save_history(history)
        log(f"In the queue: {tag}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["take"]:
        take()
    elif len(a) == 3 and a[0] == "send":
        send(*a[1:])
    else:
        sys.exit(__doc__)
