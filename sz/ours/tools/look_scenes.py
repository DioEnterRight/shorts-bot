"""The free path's films, through the director (1f4): look_live.py's scripts, each filmed in the look it was given.

  python sz/ours/tools/look_scenes.py <scripts.json> [slug ...] [--no-judge] [--steps script,look,rough]

Per film: the script step on the whole 12-line script, then its key scene (four sentences, about 9 s: two people, one thing, lib/handover.js) through the look and rough
steps, as free work: stagecheck --strict, the free rule set, the novelty gate against the films before it, the live judge. Records: sz/ws/qc/look-<slug>/director_*.json.
Its history is its own (sz/ws/qc/look_scenes_history.json), never the channel's.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT), str(ROOT / "sz" / "ours" / "tools")]
import look_film as film

WS = film.WS
NAME = {"lamp": "hand lamp", "cashbox": "cash box"}


def put(ep: Path, name: str, d) -> None:
    (ep / name).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def walk(rec: dict, steps: list[str], judge) -> dict:
    from pipeline import director, look

    s, sc = dict(rec["script"]), rec["script"]["scene"]
    s.pop("scene", None)
    s["models_needed"], s["models"] = s.get("models", []), []      # the whole film's models: not built here, the key scene shows only its crates and its one thing
    thing, (a, b) = NAME.get(sc["prop"], sc["prop"]), sc["cast"]
    shows = [[a, thing], [b, thing], ["crate 2", thing], [thing, b]]
    lines = [(f"l{i}", t, w) for i, (t, w) in enumerate(zip(sc["lines"], shows), 1)]
    meta = {"lang": "en", "niche": s["niche"], "mood": s.get("mood", [])}
    out: dict = {"slug": rec["slug"], "look": look.ids(rec["plan"])}
    ep = film.setup(f"look-{rec['slug']}", look.ids(rec["plan"]), {"cast": [a, b], "prop": sc["prop"], "mirror": rec.get("mirror", False)}, lines, meta)
    f = ep / "film.js"
    f.write_text("".join(x for x in f.read_text(encoding="utf-8").splitlines(True) if sc["prop"] == "lamp" or "br_handlamp" not in x), encoding="utf-8")   # only what the scene shows
    scene = {n: (ep / n).read_text(encoding="utf-8") for n in ("lines.json", "timeline.json")}
    put(ep, "look/plan.json", rec["plan"])
    (ep / "design.md").write_text(f"# {rec['topic']}\n\nKey scene: the {a} lifts the {thing} off crate 1, hands it to the {b}, who stands it on crate 2 (lib/handover.js). One continuous camera.\n", encoding="utf-8")
    run = lambda step: director.run_step(ep, step, claude=judge, free=None, worker="free")
    note = lambda step, r: out.update({step: {"verdict": r["verdict"], "judge": r.get("judge"), "fixes": [f"{f.get('kind')}: {f.get('what')}"[:260] for f in r.get("fixes", [])]}}) or print(rec["slug"], step, r["verdict"], r.get("judge"), *out[step]["fixes"][:6], sep=" | ", flush=True)
    if "script" in steps:
        director.start_video(ep)
        put(ep, "lines.json", s)
        put(ep, "timeline.json", film.timeline([(x["id"], x["text"]) for x in s["lines"]]))
        note("script", run("script"))
    for n, text in scene.items():
        (ep / n).write_text(text, encoding="utf-8")
    if "look" in steps:
        subprocess.run([sys.executable, str(ROOT / "sz" / "ours" / "tools" / "sz_rules.py"), str(ep), "look-auto", "--anchor", f"look_frames/{rec['plan']['light']['id']}.jpg"], check=True, capture_output=True)
        film.stills(ep.name, "1.3", "1&nocap=1", "frame")
        (ep / "look" / "frame.jpg").write_bytes(next((WS / "qc" / ep.name / "frame").glob("t*.jpg")).read_bytes())
        note("look", run("look"))
    if "rough" in steps:
        note("rough", run("rough"))
        rep = json.loads((WS / "qc" / ep.name / "director_rough.json").read_text(encoding="utf-8"))
        out["rough"]["work"] = rep.get("work")
        out["novelty"] = director.look_evidence(ep, "rough", "free")
        look.remember_film(ep, rec["plan"], "free", director.film_sha(ep))
    return out


def main() -> int:
    from pipeline import director

    opt = [x for x in sys.argv[1:] if x.startswith("--")]
    arg = [x for x in sys.argv[1:] if not x.startswith("--")]
    steps = next((x.split("=")[1].split(",") for x in opt if x.startswith("--steps=")), ["script", "look", "rough"])
    os.environ["SZ_FINDINGS_LOG"] = str(WS / "qc" / "look_scenes_findings.jsonl")   # never data/
    os.environ["SZ_LOOK_HISTORY"] = str(WS / "qc" / "look_scenes_history.json")
    recs = [r for r in json.loads(Path(arg[0]).read_text(encoding="utf-8")) if r.get("plan") and (len(arg) < 2 or r["slug"] in arg[1:])]
    res, f = {}, WS / "qc" / "look_scenes.json"
    if f.exists():
        res = json.loads(f.read_text(encoding="utf-8"))
    for i, r in enumerate(recs):
        t = time.time()
        r.setdefault("mirror", bool(i % 2))
        new = walk(r, steps, None if "--no-judge" in opt else director.ask_claude)
        res[r["slug"]] = {**res.get(r["slug"], {}), **new, "secs": round(time.time() - t)}
        f.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if all(res[r["slug"]].get("rough", {}).get("verdict") == "pass" for r in recs) else 1


if __name__ == "__main__":
    sys.exit(main())
