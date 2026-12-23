"""Cloud-only visual comparisons. Never promote these silent stills to a director pass."""
import hashlib
import json
import os
import sys

from PIL import Image, ImageChops, ImageStat

import look_film as film
import look_scenes as scenes


def samples(timeline):
    """Use words rather than a fixed number of seconds for each story."""
    words = timeline["words"]
    times = []
    for line in timeline["lines"]:
        span = [w for w in words if w["line"] == line["id"]]
        times.append(round((span[0]["t0"] + span[-1]["t1"]) / 2, 2))
    if len(times) != 4 or not all(a < b for a, b in zip(times, times[1:])):
        raise ValueError("Expected four successive story beats")
    return times


def check_frame(path):
    with Image.open(path) as im:
        im.load()
        if im.width * 16 != im.height * 9 or min(ImageStat.Stat(im.convert("L")).stddev) < 3:
            raise ValueError(f"Flat or non-portrait frame: {path}")
        return {"size": im.size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def compare(folder, times):
    name = lambda t: f"t{t:.2f}.jpg"
    frames = {}
    for variant, ts in (("plain", times[-1:]), ("wide", times[-1:]), ("story", times)):
        for t in ts:
            rel = f"{variant}/{name(t)}"
            frames[rel] = check_frame(folder / rel)
    if len({v["size"] for v in frames.values()}) != 1:
        raise ValueError("Frame dimensions changed")
    with Image.open(folder / "plain" / name(times[-1])) as a, Image.open(folder / "wide" / name(times[-1])) as b:
        if not ImageChops.difference(a, b).getbbox():
            raise ValueError("No visible change at the payoff")
    return frames


def insert_times(plan, timeline):
    # BEATS.down is the sixth key of the action clock. The reaction varies by prop.
    duration = round(timeline["film_dur"] * 30) / 30
    down = duration * plan["pacing"]["p"]["at"][5]
    ts = [round(down + offset, 2) for offset in (.34, 1.15)]
    if not 0 < ts[0] < ts[1] < duration:
        raise ValueError("No room for the set-down insert")
    return ts


def main(slug, insert=False):
    if os.getenv("GITHUB_ACTIONS") != "true" or sys.platform != "linux":
        raise SystemExit("Run only in the cloud proof job")
    records = json.loads((film.OURS / "tests/look_scenes/handover_scenes.json").read_text(encoding="utf-8"))
    index, rec = next((i, r) for i, r in enumerate(records) if r["slug"] == slug)
    rec.setdefault("mirror", bool(index % 2))
    scenes.walk(rec, [], None)
    ep = film.WS / "episodes" / f"look-{slug}"
    config = json.loads((ep / "lib/scene.json").read_text(encoding="utf-8"))
    if not config.get("detail"):
        raise ValueError("Story detail missing")
    timeline = json.loads((ep / "timeline.json").read_text(encoding="utf-8"))
    if insert:
        plan = json.loads((ep / "look/plan.json").read_text(encoding="utf-8"))
        times = insert_times(plan, timeline)
        out = film.WS / "qc" / ep.name / "insert"
        try:
            scenes.put(ep, "lib/scene.json", {**config, "insert": True})
            film.stills(ep.name, ",".join(map(str, times)), "1&nocap=1", "insert")
        finally:
            scenes.put(ep, "lib/scene.json", config)
        frames = {f"t{t:.2f}.jpg": check_frame(out / f"t{t:.2f}.jpg") for t in times}
        if len({v["sha256"] for v in frames.values()}) != len(times):
            raise ValueError("Frozen insert")
        scenes.put(out, "proof.json", {"slug": slug, "sha": os.environ["GITHUB_SHA"], "times": times, "frames": frames})
        return
    times = samples(timeline)
    out = film.WS / "qc" / ep.name / "boards"
    try:
        for mode, edit in (("plain", {"detail": None}), ("wide", {"compareWide": True}), ("story", {})):
            scenes.put(ep, "lib/scene.json", {**config, **edit})
            ts = times if mode == "story" else times[-1:]
            film.stills(ep.name, ",".join(map(str, ts)), "1&nocap=1", f"boards/{mode}")
    finally:
        scenes.put(ep, "lib/scene.json", config)
    manifest = {"slug": slug, "sha": os.environ["GITHUB_SHA"], "times": times, "frames": compare(out, times)}
    scenes.put(out, "proof.json", manifest)
    print(json.dumps(manifest))


if __name__ == "__main__":
    main(sys.argv[1], "--insert" in sys.argv[2:])
