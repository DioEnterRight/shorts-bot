#!/usr/bin/env python3
"""The full-model test (sz/ours/MODEL_STANDARD.md section 7) for ANY library model, without a line of code per model. A model is registered by the
'film' block of its index entry; its film is sz/ours/tests/lib_test/film.js on one of the places in sz/ours/tests/lib_test/sets/.

    "film": {"set": "kitchen" | "rail" | "meadow" | "street",      the place: a file of tests/lib_test/sets (its header says what `at` means there)
             "at": [x, y, z], "yaw": degrees,                      where it stands
             "beside": {"pack": [["<pack prop>", "0,2"]], "ours": ["t0.00"]},   the pack's closest model(s) for side_by_side.jpg, and which stills of our last round
             "state": {...}, "fill": [inside, outside], "ends": true}           optional: the model's lamps, a soft light, both ends shown (rail vehicles)

    python sz/ours/tools/lib_film.py check <id>                    is it registered, and if not, why
    python sz/ours/tools/lib_film.py door <id> rough|mid|final     the director's check of one stage (evidence first: model_lib.py door <id> <stage>)
    python sz/ours/tools/lib_film.py model <id>                    the director's pass on the model
    python sz/ours/tools/lib_film.py smoke                         the test's own test, no pictures: the fixture model passes, planted faults fail

The judging is pipeline/director.py's own: its functions, questions, limits and stage order run as they are. install() adds only three things in memory:
the registered ids in director.DOOR_PART (which models may be judged), their own film hash, and grip names read whole. The three models of the director's table keep theirs.
A plain `python -m pipeline.director door <new id> ...` does not know the registered models and refuses: use the commands above.
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from pipeline import director

OURS, WS = ROOT / "sz" / "ours", ROOT / "sz" / "ws"
SLUG = "ex-lib-test"                    # the film's episode (gitignored: episodes/ex-*)
TABLE = ("class40", "br_handlamp", "gpo_mailbag")   # the director's own table: never registered here, their films and passes stay as they are
KEYS = {"set", "at", "yaw", "beside", "state", "fill", "ends"}
FIXTURE = OURS / "tests" / "lib_test" / "fixture"


def sets(root: Path | None = None) -> list[str]:
    return sorted(f.stem for f in ((root or director.ROOT) / "sz" / "ours" / "tests" / "lib_test" / "sets").glob("*.js"))


def problems(e: dict) -> list[str]:
    """What keeps this entry from being registered (nothing = it is)."""
    mid, f = str(e.get("id")), e.get("film")
    num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
    if mid in TABLE:
        return [f"{mid} has its own film in tests/door_test (pipeline/director.py DOOR_PART)"]
    if not isinstance(f, dict):
        return ["the entry has no 'film' block"]
    out = [f"unknown film key {k}" for k in sorted(set(f) - KEYS)]
    if not re.fullmatch(r"[a-z0-9_]+", mid) or Path(str(e.get("module"))).name != f"{mid}.js":
        out.append(f"the module must be named {mid}.js")
    if f.get("set") not in sets():
        out.append(f"set {f.get('set')!r} is not one of {sets()}")
    if not (isinstance(f.get("at"), list) and len(f["at"]) == 3 and all(map(num, f["at"]))):
        out.append("at must be three numbers")
    if not num(f.get("yaw", 0)):
        out.append("yaw must be a number (degrees)")
    if "fill" in f and not (isinstance(f["fill"], list) and len(f["fill"]) == 2 and all(map(num, f["fill"]))):
        out.append("fill must be two numbers [inside, outside]")
    if not isinstance(f.get("state", {}), dict) or not isinstance(f.get("ends", False), bool):
        out.append("state must be an object and ends true or false")
    b = f.get("beside")
    if not (isinstance(b, dict) and b.get("pack") and b.get("ours") and all(isinstance(p, list) and len(p) == 2 for p in b["pack"])):
        out.append("beside must name the pack's closest model (the director is asked to compare)")
    return out


def registered(mid: str) -> dict | None:
    """The model's index entry when it may take the generic film, else None. Read at every call: the entry as it is now."""
    e = next((x for x in director.library() if x.get("id") == mid), None)
    return e if e and not problems(e) else None


def film_sha(e: dict) -> str:
    """Everything of ours that makes this model's film: the film, the walk, its place and the data that puts it there. `beside` is no part of the film."""
    d = director.ROOT / "sz" / "ours"
    files = [d / "lib" / "walk.js", *(d / "tests" / "lib_test" / n for n in ("film.js", "timeline.json", f"sets/{e['film']['set']}.js"))]
    data = json.dumps({k: v for k, v in e["film"].items() if k != "beside"}, sort_keys=True)
    return hashlib.sha256(f"{director.files_sha(files)}\n{data}".encode()).hexdigest()[:16]


def install() -> list[str]:
    """Let the director judge the registered models. Safe to call again, and from this file imported under another name: the director's own function is kept on it."""
    if not hasattr(director, "_table_film_sha"):
        director._table_film_sha = director.door_film_sha

        def door_film_sha(mid: str) -> str:
            e = registered(mid)
            return film_sha(e) if e else director._table_film_sha(mid)

        door_film_sha.__doc__ = director._table_film_sha.__doc__
        director.door_film_sha = door_film_sha
    if not hasattr(director, "_ask_claude"):
        # the director's question shows {"g01": ...}, but a hand film's grips are called "counter-g00": half the answers came back as "g00" and counted as none (26 December)
        director._ask_claude = ask = director.ask_claude

        def named(prompt: str, files: list[str], cwd: str | None = None) -> str:
            out = ask(prompt, files, cwd)
            full = set(re.findall(r'"id": *"([a-z_]+-g\d\d)"', prompt))
            for gid in full:   # its answer under the short name counts for the one grip that has it; two cameras with a "g00" each stay unanswered
                short = gid.split("-", 1)[1]
                if sum(q.endswith("-" + short) for q in full) == 1:
                    out = re.sub(rf'"{short}"(\s*:)', rf'"{gid}"\1', out)
            return out

        director.ask_claude = named
    if not hasattr(director, "_door_questions"):
        # the judge hears the maker: what looks wrong and is right stands in the entry's facts ("Looks strange but is right: ..."); it is a claim to be checked against the pictures, never an order (Dio, 27 December)
        director._door_questions = director.door_questions

        def with_maker(e: dict, stage: str) -> list[str]:
            q, said = director._door_questions(e, stage), re.search(r"Looks strange but is right: *(.+)$", str(e.get("facts") or ""), re.S)
            return q + [f"THE MAKER SAYS: '{said.group(1).strip()}' This is the maker's word about the real thing, not a verdict. Do not report a thing as a fault only because it looks strange when this explains it; "
                        "if the pictures do not show what the maker says, or show a fault besides it, report that. Is there anything the maker's word does not explain?"] if said else q

        with_maker.__doc__ = director._door_questions.__doc__
        director.door_questions = with_maker
    ids = [e["id"] for e in director.library() if not problems(e)]
    for mid in ids:
        director.DOOR_PART[mid] = mid
    return ids


# ───────────────────────── the film's episode ─────────────────────────
def node(*cmd: str, timeout: int = 1800) -> tuple[int, str]:
    p = subprocess.run(["node", *cmd], cwd=WS, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def pack_modules(files: list[Path], at: str = "props") -> list[str]:
    """The pack's sets, props and materials these files of ours import (new-episode.mjs follows only the pack's own imports)."""
    import posixpath

    out = set()
    for f in files:
        for m in re.finditer(r"""(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}/[^'"?]+\.js)['"]""", f.read_text(encoding="utf-8")):
            p = posixpath.normpath(posixpath.join(at, m.group(1)))
            if p.split("/")[0] in ("sets", "props", "materials") and (WS / "engine" / p).is_file():
                out.add(p)
    return sorted(out)


def add_pack(slug: str, files: list[Path], at: str = "props") -> None:
    miss = [p for p in pack_modules(files, at) if not (WS / "episodes" / slug / p).exists()]
    if miss:
        rc, out = node("tools/new-episode.mjs", slug, "--add", ",".join(miss))
        if rc:
            raise SystemExit(out)


def episode(entries: list[dict]) -> Path:
    """Build or refresh sz/ws/episodes/ex-lib-test: the engine, the places these models stand on, our models and helpers, the film and its data."""
    src, ep = OURS / "tests" / "lib_test", WS / "episodes" / SLUG
    if not (ep / "main.js").exists():
        rc, out = node("tools/new-episode.mjs", SLUG)
        if rc:
            raise SystemExit(out)
    add_pack(SLUG, [src / "sets" / f"{s}.js" for s in {e["film"]["set"] for e in entries}], "lib_sets")
    add_pack(SLUG, [f for e in entries for f in director.module_files(ROOT / e["module"])])
    rc, out = node("../ours/tools/add-ours.mjs", SLUG, "--force")
    if rc:
        raise SystemExit(out)
    for n in ("film.js", "timeline.json"):
        shutil.copy2(src / n, ep / n)
    shutil.copytree(src / "sets", ep / "lib_sets", dirs_exist_ok=True)
    (ep / "lib_film.json").write_text(json.dumps({e["id"]: e["film"] for e in entries}, indent=1) + "\n", encoding="utf-8")
    return ep


# ───────────────────────── the test's own test ─────────────────────────
SMOKE = {   # what is planted -> (the tool, its verdict line, the words the log must hold; big = the fixture that many times as big: the rail is for vehicles, a small thing at rail-head height floats over the sleepers)
    "clean walk": ("walk", {}, "WALKCHECK: pass", ""), "shut": ("walk", {"plant": "shut"}, "WALKCHECK: FAIL", "FAIL works"),
    "clean film": ("stage", {}, "STAGECHECK: pass", ""), "drift": ("stage", {"bad": "drift"}, "STAGECHECK: FAIL", "FAIL self-moving"),
    "late": ("stage", {"bad": "late"}, "", "it moves outside its time"), "slip": ("stage", {"bad": "slip"}, "", "the model itself moves"),
    "clean big": ("stage", {"big": 8, "set": "street", "at": [6, 0, 3]}, "STAGECHECK: pass", ""), "big late": ("stage", {"big": 8, "bad": "late", "set": "street", "at": [6, 0, 3]}, "", "it moves outside its time"),
    "big drift": ("stage", {"big": 8, "bad": "drift", "set": "street", "at": [6, 0, 3]}, "", "the model itself moves"),
    "on a plate": ("stage", {"at": [2.7, 0.74, 1.08]}, "", "the model is sunk"), "hangs": ("stage", {"at": [2.7, 1.0, 1.08]}, "", "the model hangs"),
    "through the wall": ("stage", {"at": [2.7, 0.74, 1.25]}, "", "the camera touches the set"), "unregistered": ("stage", {"part": "nobody"}, "", "is not registered"),
    "clean rail": ("stage", {"big": 8, "set": "rail", "at": [270, 0, 0]}, "STAGECHECK: pass", ""), "clean meadow": ("stage", {"set": "meadow", "at": [300, 0, 70]}, "STAGECHECK: pass", ""),
    "clean street": ("stage", {"set": "street", "at": [6, 0, 3]}, "STAGECHECK: pass", "")}


def smoke(only: list[str]) -> int:
    """The fixture model through walkcheck and stagecheck (rays, no pictures), clean and with one planted fault at a time. Every log: sz/ws/qc/ex-lib-test/smoke/."""
    e = json.loads((FIXTURE / "entry.json").read_text(encoding="utf-8"))
    ep, bad = episode([e, *({**e, "film": {**e["film"], "set": s}} for s in sets(ROOT))]), 0
    code, named = (FIXTURE / "lib_fixture.js").read_text(encoding="utf-8"), "group.name = 'fixture cupboard';"
    assert code.count(named) == 1
    page, logs = f"episodes/{SLUG}/index.html", WS / "qc" / SLUG / "smoke"
    logs.mkdir(parents=True, exist_ok=True)
    for name, (tool, plant, want, words) in SMOKE.items():
        if only and name not in only:
            continue
        big = plant.get("big")   # the same cupboard, as big as a kiosk
        (ep / "props" / "lib_fixture.js").write_text(code.replace(named, f"{named} group.scale.setScalar({big});") if big else code, encoding="utf-8")
        if tool == "walk":
            rc, log = node("../ours/tools/walkcheck.mjs", page, "props/lib_fixture", *(["--plant", plant["plant"]] if plant else []))
        else:
            data = {**e["film"], **{k: v for k, v in plant.items() if k not in ("part", "bad", "big")}}
            (ep / "lib_film.json").write_text(json.dumps({e["id"]: data}), encoding="utf-8")
            rc, log = node("../ours/tools/stagecheck.mjs", page, "--q", f"s=.25&place=1&part={plant.get('part', e['id'])}&bad={plant.get('bad', '')}")
        (logs / f"{name.replace(' ', '_')}.log").write_text(log, encoding="utf-8")
        ok = (rc == 0) == name.startswith("clean") and want in log and words in log
        bad += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: exit {rc}" + ("" if ok else "\n" + log[-2500:]), flush=True)
    return 1 if bad else 0


def main(argv: list[str]) -> int:
    install()
    if argv[:1] == ["smoke"]:
        return smoke(argv[1:])
    if (len(argv) == 3 and argv[0] == "door") or (len(argv) == 2 and argv[0] in ("check", "model")):
        mid = argv[1]
        e = next((x for x in director.library() if x.get("id") == mid), None)
        why = problems(e) if e else [f"{mid} is not in sz/ours/models/INDEX.json"]
        if mid not in TABLE and why or argv[0] == "check":
            print(f"{mid}: " + ("not registered: " + "; ".join(why) if why else f"registered, film {film_sha(e)}"))
            return 2 if why else 0
        return director.main(argv)
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
