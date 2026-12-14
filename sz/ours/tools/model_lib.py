#!/usr/bin/env python3
"""The model builder's tool (sz/ours/models/MODELS.md): one command per step of the method, every result a file in the model's proof
folder sz/ours/models/proof/<id>/. Runs from anywhere; needs the workspace sz/ws (sz/ours/setup_ws.sh) for the browser steps.

    python sz/ours/tools/model_lib.py match '<need json>' [--log data/model_misses.jsonl]   exact library match, or the build (a miss is logged)
    python sz/ours/tools/model_lib.py round <id> <n> [--stills 0,1,2,3]   render >= 3 angles of the module's demo, measure it (model_probe),
                                        spec-check it against the library entry -> proof/<id>/r<n>/ (sheet.jpg, probe.json, spec.json).
                                        Then OPEN the sheet and write the round's defects under '## r<n>' in proof/<id>/rounds.md.
    python sz/ours/tools/model_lib.py hands <id> <mode> [<mode> ...]   the stage fixture's mode with this model in a hand (stagecheck:
                                        hand-in-prop, hand-gap, grip-place, hand-jump) + full-size crops of every grip -> proof/<id>/hands/
    python sz/ours/tools/model_lib.py check <id>      the machine rows of the director's model pass (pipeline.director model_rows)
    python sz/ours/tools/model_lib.py save <id>       after the director's pass (python -m pipeline.director model <id>): the GLB, poly
                                        count, size and grips of the last round into the library entry (sz/ours/models/INDEX.json)
The module is sz/ours/props/<id>.js with build(ctx) and a demo(ctx) that returns { model: <the built group>, api } (model_probe reads it).
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import director  # the library, the matcher and the model pass live with the director: one table)

WS = ROOT / "sz" / "ws"
OURS = ROOT / "sz" / "ours"
SLUG = "ex-models"                      # the bench episode (gitignored: episodes/ex-*)
FIXTURE = "stage-fixture"


def proof(mid: str) -> Path:
    return director.MODELS / "proof" / mid


def entry(mid: str) -> dict:
    e = next((x for x in director.library() if x["id"] == mid), None)
    if not e:
        raise SystemExit(f"{mid} is not in sz/ours/models/INDEX.json: add its entry (tags from the module) first")
    return e


def run(*cmd: str, cwd: Path = WS, timeout: int = 1800) -> tuple[int, str]:
    p = subprocess.run(list(cmd), cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def bench() -> None:
    """The bench episode with the channel's modules in it (props/train.js for track under vehicles)."""
    if not (WS / "episodes" / SLUG / "main.js").exists():
        rc, out = run("node", "tools/new-episode.mjs", SLUG, "--with", "props/train.js")
        if rc:
            raise SystemExit(out)
    rc, out = run("node", "../ours/tools/add-ours.mjs", SLUG, "--force")
    if rc:
        raise SystemExit(out)


def montage(files: list[Path], out: Path, h: int = 640) -> None:
    from PIL import Image, ImageDraw

    ims = [Image.open(f).convert("RGB") for f in files]
    ims = [im.resize((int(im.width * h / im.height), h)) for im in ims]
    sheet = Image.new("RGB", (sum(i.width for i in ims), h), "white")
    x = 0
    for f, im in zip(files, ims):
        sheet.paste(im, (x, 0))
        ImageDraw.Draw(sheet).text((x + 6, 6), f.name, fill="red")
        x += im.width
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=85)


def round_(mid: str, n: int, stills: str) -> int:
    e = entry(mid)
    bench()
    qc = WS / "qc" / SLUG / mid / f"r{n}"
    shutil.rmtree(qc, ignore_errors=True)
    page = f"episodes/{SLUG}/index.html"
    rc, out = run("node", "tools/render.mjs", page, "--q", f"m=props/{mid}&s=1", "--stills", stills, "--dir", qc.relative_to(WS).as_posix())
    if rc:
        print(out)
        return 1
    rc, out = run("node", "../ours/tools/model_probe.mjs", page, f"props/{mid}", "--glb", (qc / f"{mid}.glb").relative_to(WS).as_posix(), "--out", (qc / "probe.json").relative_to(WS).as_posix())
    if rc:
        print(out)
        return 1
    pr = proof(mid) / f"r{n}"
    shutil.rmtree(pr, ignore_errors=True)
    pr.mkdir(parents=True)
    shots = sorted(qc.glob("t*.jpg"), key=lambda f: float(f.stem[1:]))
    montage(shots, pr / "sheet.jpg")
    for f in shots:   # each angle at half size: the judge's images
        from PIL import Image

        im = Image.open(f).convert("RGB")
        im.thumbnail((540, 960))
        im.save(pr / f.name, quality=85)
    probe = json.loads((qc / "probe.json").read_text(encoding="utf-8"))
    probe.pop("glb", None)
    (pr / "probe.json").write_text(json.dumps(probe, indent=1) + "\n", encoding="utf-8")
    spec = director.spec_check(e, probe, angles=len(shots))
    (pr / "spec.json").write_text(json.dumps(spec, indent=1) + "\n", encoding="utf-8")
    shutil.copy2(qc / f"{mid}.glb", WS / "qc" / SLUG / mid / f"{mid}.glb")   # the latest export, for save
    print(json.dumps(spec, indent=1))
    print(f"open {pr / 'sheet.jpg'} and write the defects of this round under '## r{n}' in {proof(mid) / 'rounds.md'}")
    return 0 if spec["ok"] else 1


def hands(mid: str, modes: list[str]) -> int:
    """The stage fixture's mode (sz/ours/tests/stage_fixture: the model taken, carried, passed and set down) under stagecheck, and the
    grip crops (sz_rules.grip_sheet) for the director's hands answers."""
    sys.path.insert(0, str(OURS / "tools"))
    import sz_rules

    out_dir = proof(mid) / "hands"
    out_dir.mkdir(parents=True, exist_ok=True)
    bad = 0
    for mode in modes:
        rc, out = run("bash", str(OURS / "tests" / "stage_fixture.sh"), mode, cwd=ROOT, timeout=3600)
        (out_dir / f"{mode}_fixture.txt").write_text(out, encoding="utf-8")
        ep = WS / "episodes" / FIXTURE
        sj_path = WS / "qc" / FIXTURE / f"{mode}_stagecheck.json"
        rc2, log = run("node", "../ours/tools/stagecheck.mjs", f"episodes/{FIXTURE}/index.html", "--q", f"s=.25&bad={mode}", "--json", sj_path.relative_to(WS).as_posix(), timeout=3600)
        (out_dir / f"{mode}_stagecheck.log").write_text(log, encoding="utf-8")
        sj = json.loads(sj_path.read_text(encoding="utf-8"))
        R = sz_rules.Report(ep)
        sz_rules.grip_sheet(ep, sj, R, q=f"s=1&nocap=1&bad={mode}")
        gdir = WS / "qc" / FIXTURE / "grips"
        crops = json.loads((gdir / "grips.json").read_text(encoding="utf-8")) if (gdir / "grips.json").exists() else []
        dst = out_dir / mode
        shutil.rmtree(dst, ignore_errors=True)
        dst.mkdir(parents=True)
        rows = []
        for g in crops:
            f = dst / Path(g["file"]).name
            shutil.copy2(g["file"], f)
            rows.append({**g, "file": f.relative_to(ROOT).as_posix()})
        ok = rc2 == 0 and "STAGECHECK: pass" in log
        (dst / "grips.json").write_text(json.dumps({"mode": mode, "stagecheck_pass": ok, "fixture": out.strip().splitlines()[-1] if out.strip() else "",
                                                     "grips": rows}, indent=1) + "\n", encoding="utf-8")
        print(f"{mode}: stagecheck {'pass' if ok else 'FAIL'}, {len(rows)} grip crops -> {dst.relative_to(ROOT).as_posix()}")
        bad |= rc
    return bad


def save(mid: str) -> int:
    rows = director.model_rows(mid)
    failed = [r for r in rows if not r["ok"] and r["rule"] != "saved"]
    v = director.load_json(proof(mid) / "director.json")
    if failed or not v or v.get("verdict") != "pass":
        for r in failed:
            print("FAIL", r["rule"], r["detail"])
        print("director:", (v or {}).get("verdict", "no model pass on record (python -m pipeline.director model <id>)"))
        return 1
    last = director.last_round(mid)
    probe = json.loads((proof(mid) / f"r{last}" / "probe.json").read_text(encoding="utf-8"))
    glb = director.MODELS / "glb" / f"{mid}.glb"
    glb.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(WS / "qc" / SLUG / mid / f"{mid}.glb", glb)
    data = json.loads(director.INDEX.read_text(encoding="utf-8"))
    for e in data["entries"]:
        if e["id"] == mid:
            e.update(poly=probe["triangles"], size_m=probe["size"], grips=probe["grips"], glb=glb.relative_to(ROOT).as_posix(), proof=proof(mid).relative_to(ROOT).as_posix() + "/")
    director.INDEX.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"saved {mid}: {probe['triangles']} triangles, size {probe['size']} m, GLB {glb.stat().st_size} bytes")
    return 0


def main(argv: list[str]) -> int:
    if len(argv) >= 2 and argv[0] == "match":
        need = json.loads(Path(argv[1]).read_text(encoding="utf-8")) if Path(argv[1]).exists() else json.loads(argv[1])
        log = argv[argv.index("--log") + 1] if "--log" in argv else str(director.MISS_LOG)
        print(json.dumps(director.match(need, log=log), indent=1, ensure_ascii=False))
        return 0
    if len(argv) >= 3 and argv[0] == "round":
        return round_(argv[1], int(argv[2]), argv[argv.index("--stills") + 1] if "--stills" in argv else "0,1,2,3")
    if len(argv) >= 3 and argv[0] == "hands":
        return hands(argv[1], argv[2:])
    if len(argv) == 2 and argv[0] == "check":
        rows = director.model_rows(argv[1])
        for r in rows:
            print(("ok  " if r["ok"] else "FAIL"), f"{r['rule']:<14}", r["detail"])
        return 0 if all(r["ok"] for r in rows) else 1
    if len(argv) == 2 and argv[0] == "save":
        return save(argv[1])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
