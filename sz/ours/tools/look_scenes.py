"""The free path's films, through the director (1f4): look_live.py's scripts, each filmed in the look it was given.

  python sz/ours/tools/look_scenes.py <scripts.json> [slug ...] [--no-judge] [--steps=script,look,rough] [--recorded=<dir>]

Per film: the script step on the whole 12-line script, then its key scene (four sentences, about 9 s, in the staging of its look plan: lib/stagings.js, or two people and one thing, lib/handover.js) through the look and rough
steps, as free work: stagecheck --strict, the free rule set, the novelty gate against the films before it, the live judge. Records: sz/ws/qc/look-<slug>/director_*.json.
--no-judge runs the machine rules only and keeps the animatic's rows (sz/ws/qc/look-<slug>/rows_animatic.json); --recorded judges such a run made elsewhere (test-freellm.yml
films on GitHub: <dir> holds its episodes/ and qc/): the same files, the same film hash, no rendering here.
Its history is its own (sz/ws/qc/look_scenes_history.json), never the channel's.
"""

from __future__ import annotations

import json
import os
import shutil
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


def keep_rows(ep, stage: str):
    """The machine rules, with the animatic's rows kept for a judge on another machine."""
    from pipeline import sz_gate

    ok, rep = sz_gate.run(ep, stage, only=True)
    if stage == "animatic":
        put(WS / "qc" / Path(ep).name, "rows_animatic.json", {"film": film_of(ep), "rows": rep["rows"]})
    return ok, rep


def kept_rows(ep, stage: str):
    """The animatic's recorded rows, only for the very film they were measured on; its checker row is read now (the judge's verdict is of now)."""
    from pipeline import sz_gate

    if stage != "animatic":
        return sz_gate.run(ep, stage, only=True)
    d = json.loads((WS / "qc" / Path(ep).name / "rows_animatic.json").read_text(encoding="utf-8"))
    if d["film"] != film_of(ep):
        raise RuntimeError(f"{Path(ep).name}: the recorded rows are of another film")
    import sz_rules

    R = sz_rules.Report(Path(ep))
    sz_rules.checker(Path(ep), "animatic", R)
    rows = [x for x in d["rows"] if x["rule"] != "independent checker"] + R.rows
    return all(x["ok"] for x in rows), {"rows": rows, "log": ""}


def local_grips(qc: Path) -> None:
    """grips.json of a film recorded on another machine names its crops by that machine's paths (/home/runner/...): the judge would get no
    hand crop and answer every grip "unsure". Point each entry at the copied crop here; a crop that did not come along stops the run."""
    f = qc / "grips" / "grips.json"
    if not f.exists():
        return
    gs = json.loads(f.read_text(encoding="utf-8"))
    for g in gs:
        g["file"] = str(qc / "grips" / Path(str(g["file"]).replace("\\", "/")).name)
        if not Path(g["file"]).exists():
            raise RuntimeError(f"{qc.name}: the recorded grip crop {Path(g['file']).name} is missing")
    f.write_text(json.dumps(gs, indent=1), encoding="utf-8")


def film_of(ep) -> str:
    from pipeline import director

    return director.film_sha(Path(ep))


def key_scene(rec: dict) -> tuple[dict, str, list, str]:
    """(lib/scene.json, the thing it is about, what each sentence shows, the action in words) of a record's key scene. A staging of lib/stagings.js says for itself
    who and what is on screen ("names", "shows", "thing"); a handover is always the same four beats."""
    sc, stage = rec["script"]["scene"], (rec["plan"].get("staging") or {}).get("id", "handover")
    if stage != "handover":
        return {k: sc[k] for k in ("cast", "names", "sign") if k in sc}, sc["thing"], sc["shows"], f"{rec['plan']['staging']['what']} (lib/stagings.js {stage}). {sc.get('chosen', '')}"
    thing, (a, b) = NAME.get(sc["prop"], sc["prop"]), sc["cast"]
    config = {"cast": [a, b], "prop": sc["prop"], "mirror": rec.get("mirror", False), **({"detail": sc["detail"]} if sc.get("detail") else {})}
    return config, thing, [[a, thing], [b, thing], ["crate 2", thing], [thing, b]], f"the {a} lifts the {thing} off crate 1, hands it to the {b}, who stands it on crate 2 (lib/handover.js)."


def walk(rec: dict, steps: list[str], judge, recorded: Path | None = None) -> dict:
    from pipeline import director, look

    s, sc = dict(rec["script"]), rec["script"]["scene"]
    s.pop("scene", None)
    s["models_needed"], s["models"] = s.get("models", []), []      # the whole film's models: not built here, the key scene shows only its crates and its one thing
    config, thing, shows, action = key_scene(rec)
    lines = [(f"l{i}", t, w) for i, (t, w) in enumerate(zip(sc["lines"], shows, strict=True), 1)]
    meta = {"lang": "en", "niche": s["niche"], "mood": s.get("mood", []), "plant": {"line": "l1", "object": thing}, "payoff": {"line": "l4", "object": thing}}
    out: dict = {"slug": rec["slug"], "look": look.ids(rec["plan"])}
    ep = WS / "episodes" / f"look-{rec['slug']}"
    if recorded:
        for d in ("episodes", "qc"):
            shutil.rmtree(WS / d / ep.name, ignore_errors=True)
            shutil.copytree(recorded / d / ep.name, WS / d / ep.name)
        for x in (WS / "qc" / ep.name).glob("director_*"):
            x.unlink()
        local_grips(WS / "qc" / ep.name)
    else:
        ep = film.setup(f"look-{rec['slug']}", look.ids(rec["plan"]), config, lines, meta)
        if sc.get("detail"):
            shutil.copyfile(film.OURS / "tests/look_scenes/detail.js", ep / "detail.js")
        f = ep / "film.js"
        f.write_text("".join(x for x in f.read_text(encoding="utf-8").splitlines(True) if config.get("prop") == "lamp" or "br_handlamp" not in x), encoding="utf-8")   # only what the scene shows
        put(ep, "look/plan.json", {**rec["plan"], **film.resolve(look.ids(rec["plan"]))})      # the choice is the free model's, the numbers are the library's of today
        (ep / "design.md").write_text(f"# {rec['topic']}\n\nKey scene: {action} One continuous camera.\n", encoding="utf-8")
    scene = {n: (ep / n).read_bytes() for n in ("lines.json", "timeline.json")}
    run = lambda step: director.run_step(ep, step, claude=judge, free=None, worker="free", runner=kept_rows if recorded else keep_rows)
    note = lambda step, r: out.update({step: {"verdict": r["verdict"], "judge": r.get("judge"), "fixes": [f"{f.get('kind')}: {f.get('what')}"[:260] for f in r.get("fixes", [])]}}) or print(rec["slug"], step, r["verdict"], r.get("judge"), *out[step]["fixes"][:6], sep=" | ", flush=True)
    if "script" in steps:
        director.start_video(ep)
        put(ep, "lines.json", s)
        put(ep, "timeline.json", film.timeline([(x["id"], x["text"]) for x in s["lines"]]))
        note("script", run("script"))
    for n, text in scene.items():
        (ep / n).write_bytes(text)
    if "look" in steps:
        if not recorded:
            subprocess.run([sys.executable, str(ROOT / "sz" / "ours" / "tools" / "sz_rules.py"), str(ep), "look-auto", "--anchor", look.anchor(rec["plan"])], check=True, capture_output=True)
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
    recorded = next((Path(x.split("=", 1)[1]).resolve() for x in opt if x.startswith("--recorded=")), None)
    recs = json.loads(Path(arg[0]).read_text(encoding="utf-8"))
    for i, r in enumerate(recs):
        r.setdefault("mirror", bool(i % 2))
    recs = [r for r in recs if r.get("plan") and (len(arg) < 2 or r["slug"] in arg[1:])]
    res, f = {}, WS / "qc" / "look_scenes.json"
    if f.exists():
        res = json.loads(f.read_text(encoding="utf-8"))
    for r in recs:
        t = time.time()
        new = walk(r, steps, None if "--no-judge" in opt else director.ask_claude, recorded)
        res[r["slug"]] = {**res.get(r["slug"], {}), **new, "secs": round(time.time() - t)}
        f.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0 if all(res[r["slug"]].get("rough", {}).get("verdict") == "pass" for r in recs) else 1


if __name__ == "__main__":
    sys.exit(main())
