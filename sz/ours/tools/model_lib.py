#!/usr/bin/env python3
"""The model builder's tool (sz/ours/models/MODELS.md): one command per step of the method, every result a file in the model's proof
folder sz/ours/models/proof/<id>/. Runs from anywhere; needs the workspace sz/ws (sz/ours/setup_ws.sh) for the browser steps.

    python sz/ours/tools/model_lib.py match '<need json>' [--log data/model_misses.jsonl]   exact library match, or the build (a miss is logged)
    python sz/ours/tools/model_lib.py round <id> <n> [--stills 0,1,2,3]   render >= 3 angles of the module's demo, measure it (model_probe),
                                        spec-check it against the library entry -> proof/<id>/r<n>/ (sheet.jpg, probe.json, spec.json).
                                        Then OPEN the sheet and write the round's defects under '## r<n>' in proof/<id>/rounds.md.
    python sz/ours/tools/model_lib.py hands <id> <mode> [<mode> ...]   the stage fixture's mode with this model in a hand (stagecheck:
                                        hand-in-prop, hand-gap, grip-place, hand-jump) + full-size crops of every grip -> proof/<id>/hands/
                                        A vehicle (class40): mode climb | climbside | climbback | climbhigh = a figure climbs in by its grips (tests/door_test)
    python sz/ours/tools/model_lib.py open <id>       the door-open test without a render (opencheck.mjs on every opening) -> proof/<id>/open.json
    python sz/ours/tools/model_lib.py walk <id>       the full-model walk without a render (walkcheck.mjs: every room, every part that works) -> proof/<id>/walk.json
    python sz/ours/tools/model_lib.py door <id> rough|mid|final   the evidence of one stage of the door-open test film (tests/door_test): opencheck,
                                        stagecheck, the stage's pictures -> proof/<id>/door/<stage>/. Judged by: python -m pipeline.director door <id> <stage>
                                        A model with a 'film' block in its entry (lib_film.py) takes the generic film (tests/lib_test); judged by: python sz/ours/tools/lib_film.py door <id> <stage>
    python sz/ours/tools/model_lib.py span <id> <i> <n>   part i of n of the final film, for GitHub (ci/model-final.yml); `door <id> final` joins the parts
    python sz/ours/tools/model_lib.py check <id>      the machine rows of the director's model pass (pipeline.director model_rows)
    python sz/ours/tools/model_lib.py save <id>       after the director's pass (python -m pipeline.director model <id>): the GLB, poly
                                        count, size and grips of the last round into the library entry (sz/ours/models/INDEX.json)
    python sz/ours/tools/model_lib.py unsave <id> "<reason>"   the module changed and the new build has not passed: never matched until it is saved again
The module is sz/ours/lib/en/props/<id>.js with build(ctx) and a demo(ctx) that returns { model: <the built group>, api } (model_probe reads it).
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
from sz.ours.tools import lib_film  # the models that take the generic film

lib_film.install()

WS = ROOT / "sz" / "ws"
OURS = ROOT / "sz" / "ours"
SLUG = "ex-models"                      # the bench episode (gitignored: episodes/ex-*)
FIXTURE = "stage-fixture"
COUNTER = "hand-test"   # tests/hand_test: a clerk turns a counter machine's crank and draws its drawer, by the places the model offers (api.grips)
DOOR = "door-test"                      # the door-open test film (sz/ours/tests/door_test)
DOOR_STILLS = {"class40": ",".join(map(str, (0.2, 1.4, 2.5, 3.4, *director.RAIL_RELEASE, 4.6, 6.2, 8.2))), "br_handlamp": "0.2,1.4,3,4.4,5.2,6.4,8.2,8.6,9.4", "gpo_mailbag": "0.2,1.8,2.4,3.4,4,5,6,7.2"}
CLIMB_SECONDS, WALK_STILLS = 8.6, 24   # the climb film's length; stills spread over a walk film
CLIMB = {"climb": "", "climbside": "side", "climbback": "back", "climbhigh": "high"}   # the climb from the moving camera and three fixed ones
# the pack's own closest models, shown beside ours (MODEL_STANDARD.md section 7): (module, stills of its demo); ours = stills of our last round
ORIGINAL = {"class40": ([("loco", "0,2"), ("cab", "0")], ["t0.00", "t1.00", "t12.00"]), "gpo_mailbag": ([("money_bag", "0,2")], ["t0.00", "t6.00"]),
            "br_handlamp": ([("hand_lantern", "0,1")], ["t0.00", "t7.00"])}
LANTERN_DEMO = """import { build } from './hand_lantern.js';
export async function demo(ctx) { const { showcase } = await import('../world/showcase.js'), L = build(ctx, { parent: ctx.scene }); L.set({ p: [0, .306, 0], on: 1 });
  return showcase(ctx, L.group, { front: 'z', state: 'studio', figure: false, strip: [], views: [] }); }
"""
ENDS = ("class40",)   # rail vehicles whose two ends are shown from outside: neither film passes in front of them
ENDS_DEMO = """import * as THREE from 'three'; import * as L from '../core/layout.js'; import { build } from './%s.js';
export async function demo(ctx) { const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js'), R = L.RAIL_TOP;
  const C = await build(ctx, { parent: ctx.scene }); C.group.position.set(0, R, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true }); ctx.scene.add(new THREE.HemisphereLight('#dfe9f2', '#b9ab92', 1.6));
  const X = C.dims.L / 2, views = [1, -1].flatMap(e => [
    { pos: [e * (X + 7), 2.5 + R, 0], look: [e * X, 2.0 + R, 0], fov: 44 }, { pos: [e * (X + 5.2), 2.7 + R, e * 5.2], look: [e * (X - .9), 1.9 + R, e * .2], fov: 42 },
    { pos: [e * X * .55, 1.7 + R, e * 11.5], look: [e * X * .55, 1.9 + R, 0], fov: 80 }]);
  return showcase(ctx, C.group, { front: 'x', groundY: 0, figure: false, strip: [], views }); }
"""


def proof(mid: str) -> Path:
    return director.MODELS / "proof" / mid


def entry(mid: str) -> dict:
    e = next((x for x in director.library() if x["id"] == mid), None)
    if not e:
        raise SystemExit(f"{mid} is not in sz/ours/models/INDEX.json: add its entry (tags from the module) first")
    return e


def run(*cmd: str, cwd: Path = WS, timeout: int = 1800) -> tuple[int, str]:
    if cmd[:2] == ("node", "tools/render.mjs"):   # a busy machine: wait longer for the page than the shipped tool does
        cmd = ("node", "--import", (OURS / "tools" / "patient.mjs").as_uri(), *cmd[1:])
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
    lib_film.add_pack(SLUG, sorted((OURS / "lib" / "en" / "props").glob("*.js")))   # the pack modules ours are built on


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


def tool_sha(*names: str) -> str:
    return director.files_sha([OURS / n for n in names])


def walking(mid: str) -> dict:
    """walkcheck.mjs on the module: the camera through every room, every part at work in the picture -> proof/<id>/walk.json, stamped with the hashes."""
    e, f = entry(mid), proof(mid) / "walk.json"
    now = {"module_sha": director.module_sha(e), "tool_sha": tool_sha("tools/walkcheck.mjs", "lib/walk.js")}
    old = director.load_json(f) or {}
    if old.get("ok") and {k: old.get(k) for k in now} == now:
        return old
    bench()
    out = WS / "qc" / SLUG / mid / "walk.json"
    out.unlink(missing_ok=True)
    out.parent.mkdir(parents=True, exist_ok=True)
    rc, log = run("node", "../ours/tools/walkcheck.mjs", f"episodes/{SLUG}/index.html", f"props/{mid}", "--out", out.relative_to(WS).as_posix())
    print(log)
    d = director.load_json(out) or {}
    res = {"id": mid, **now, "ok": rc == 0 and "WALKCHECK: pass" in log, **{k: d.get(k) for k in ("seconds", "worked", "starts", "rows")}}
    f.write_text(json.dumps(res, indent=1) + "\n", encoding="utf-8")
    return res


def opening(mid: str) -> dict:
    """opencheck.mjs on the module: every opening, every row -> proof/<id>/open.json, stamped with the module's hash (a pass on the same module and tool is kept)."""
    e = entry(mid)
    now, old = {"module_sha": director.module_sha(e), "tool_sha": tool_sha("tools/opencheck.mjs")}, director.load_json(proof(mid) / "open.json") or {}
    if old.get("ok") and {k: old.get(k) for k in now} == now:
        return old
    bench()
    out = WS / "qc" / SLUG / mid / "open.json"
    out.unlink(missing_ok=True)
    rc, log = run("node", "../ours/tools/opencheck.mjs", f"episodes/{SLUG}/index.html", f"props/{mid}", "--out", out.relative_to(WS).as_posix())
    print(log)
    d = director.load_json(out) or {}
    res = {"id": mid, **now, "ok": rc == 0 and "OPENCHECK: pass" in log, "opens": [{k: o.get(k) for k in ("name", "part", "kind", "motion", "limits", "source")} for o in d.get("opens") or []], "rows": d.get("rows") or []}
    (proof(mid) / "open.json").write_text(json.dumps(res, indent=1) + "\n", encoding="utf-8")
    return res


def side_by_side(mid: str) -> Path | None:
    """The pack's closest model beside ours, same height, labelled -> proof/<id>/side_by_side.jpg."""
    from PIL import Image, ImageDraw

    reg = lib_film.registered(mid)
    if mid not in ORIGINAL and not reg:
        return None
    bench()
    theirs, mine = ORIGINAL[mid] if mid in ORIGINAL else (reg["film"]["beside"]["pack"], reg["film"]["beside"]["ours"])
    if reg:   # with everything they import
        lib_film.node("tools/new-episode.mjs", SLUG, "--add", ",".join(f"props/{m}.js" for m, _ in theirs))
    eng, shots = ROOT / "sz" / "pack" / "plugin" / "skills" / "org-visual" / "engine" / "props", []
    for m, stills in theirs:
        shutil.copy2(eng / f"{m}.js", WS / "episodes" / SLUG / "props" / f"{m}.js")
        page = m
        if m == "hand_lantern":   # the pack's lantern has no demo of its own
            (WS / "episodes" / SLUG / "props" / "orig_lantern.js").write_text(LANTERN_DEMO, encoding="utf-8")
            page = "orig_lantern"
        d = WS / "qc" / SLUG / "orig" / m
        shutil.rmtree(d, ignore_errors=True)
        rc, out = run("node", "tools/render.mjs", f"episodes/{SLUG}/index.html", "--q", f"m=props/{page}&s=.5", "--stills", stills, "--dir", d.relative_to(WS).as_posix())
        if rc:
            raise SystemExit(out)
        shots += [(f"PACK {m}", f) for f in sorted(d.glob("t*.jpg"))]
    last = proof(mid) / f"r{director.last_round(mid)}"
    newer = [d.name for d in proof(mid).glob("r[0-9]*") if int(d.name[1:]) > int(last.name[1:])]
    if newer:   # rendered, but its defects are not written down: the sheet would show the older build
        raise SystemExit(f"{', '.join(newer)} has no '## ' notes in {proof(mid) / 'rounds.md'}: write them first")
    shots += [("OURS", last / f"{n}.jpg") for n in mine]
    ims = [(t, Image.open(f).convert("RGB").resize((405, 720))) for t, f in shots]
    sheet = Image.new("RGB", (405 * len(ims), 750), "white")
    for i, (t, im) in enumerate(ims):
        sheet.paste(im, (i * 405, 30))
        ImageDraw.Draw(sheet).text((i * 405 + 8, 8), t, fill="black")
    out = proof(mid) / "side_by_side.jpg"
    sheet.save(out, quality=88)
    return out


def strip(files: list[Path], out: Path, cols: int = 9, w: int = 240) -> Path:
    """Stills in rows, each with its time: the opening as a film strip."""
    from PIL import Image, ImageDraw

    h = w * 16 // 9
    sheet = Image.new("RGB", (cols * w, (len(files) + cols - 1) // cols * h), "black")
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB").resize((w, h))
        ImageDraw.Draw(im).text((6, 6), f.stem, fill="red")
        sheet.paste(im, (i % cols * w, i // cols * h))
    sheet.save(out, quality=86)
    return out


def motion_pairs(mid: str, wk: dict, stage: str, dst: Path, slug: str = DOOR) -> None:
    """Every kind of part that works (one of each: 'cab door', not its four sides), shut and at the end of its travel from the same camera
    (tools/motion_pairs.mjs), cut out of the walk film's picture half way through its motion -> motion_pairs.jpg"""
    import re

    from PIL import Image, ImageDraw

    part, best = director.WALK_PART.get(mid, director.DOOR_PART[mid]), {}
    degs = {o["name"]: max(abs(d) for d in (o.get("limits") or {}).get("deg") or [0]) for o in (director.load_json(proof(mid) / "open.json") or {}).get("opens") or []}
    springs = {o["name"] for o in (director.load_json(proof(mid) / "open.json") or {}).get("opens") or [] if o.get("motion") in ("push", "pedal")}   # lib/walk.js: half way through its time a button is all the way in and must stand there (the film checks it): held shut or open on its way in instead
    for r in wk.get("rows") or []:
        if r.get("rule") == "works" and r.get("t") and r.get("box"):
            kind, area = re.sub(r"\s+\d?[RLab]?$", "", r["what"]), min(abs((b[2] - b[0]) * (b[3] - b[1])) for b in r["box"])
            area += 9 * (len(r["box"]) > 1 and area >= .03)   # in the picture both shut and open beats a larger one that leaves it at one end
            if kind not in best or area > best[kind][0]:
                turn = degs.get(r["what"], 0)   # what turns full circles ends where it began: shown 30 degrees round
                best[kind] = (area, {"name": r["what"], "t": round(r["t"][0] + (r["t"][1] - r["t"][0]) * (.2 if r["what"] in springs else .5), 3), **({"to": 30 / turn} if turn >= 350 else {})})
    qc = WS / "qc" / slug / part / f"{stage}_pairs"
    shutil.rmtree(qc, ignore_errors=True)
    qc.mkdir(parents=True)
    (qc / "jobs.json").write_text(json.dumps([j for _, j in best.values()]), encoding="utf-8")
    rel = qc.relative_to(WS).as_posix()
    rc, out = run("node", "../ours/tools/motion_pairs.mjs", f"episodes/{slug}/index.html", "--q", f"s=1&nocap=1&part={part}", "--jobs", f"{rel}/jobs.json", "--dir", rel, timeout=7200)
    if rc:
        raise SystemExit(out)
    w, h, cols, per = 200, 236, 4, 24
    pairs, pre = list(zip(best, json.loads((qc / "pairs.json").read_text(encoding="utf-8")), strict=True)), "walk_" if mid in director.WALK_PART else ""
    (dst / f"{pre}motion_pairs.json").write_text(json.dumps([[kind, best[kind][1]["name"], best[kind][1]["t"]] for kind, _ in pairs], indent=1) + "\n", encoding="utf-8")   # which one each cell shows: the judge is told (director.pairs_line)
    for n in range(0, len(pairs), per):   # a sheet of 24 parts at most: the judge must be able to see a switch
        some = pairs[n:n + per]
        sheet = Image.new("RGB", (cols * (2 * w + 10), (len(some) + cols - 1) // cols * (h + 18)), "white")
        for i, (kind, job) in enumerate(some):
            x0, y0, x1, y1 = job["box"]
            for k in (0, 1):
                im = Image.open(qc / f"p{n + i}_{k}.jpg").convert("RGB")
                half = min(im.width / 2, max(60, .65 * (x1 - x0) * im.width, .65 * (y1 - y0) * im.height * w / h))
                cx, cy = min(max((x0 + x1) / 2 * im.width, half), im.width - half), min(max((y0 + y1) / 2 * im.height, half * h / w), im.height - half * h / w)
                X, Y = i % cols * (2 * w + 10) + k * w, i // cols * (h + 18)
                sheet.paste(im.crop((int(cx - half), int(cy - half * h / w), int(cx + half), int(cy + half * h / w))).resize((w, h)), (X, Y + 18))
                if not k:
                    ImageDraw.Draw(sheet).text((X + 4, Y + 3), f"{kind}: at rest | " + ("30 degrees round" if best[kind][1].get("to") else "at the end of its travel"), fill="black")
        sheet.save(dst / f"{pre}motion_pairs{n // per + 1 if len(pairs) > per else ''}.jpg", quality=88)


def final_blur(seconds: float) -> str:
    return "mb=1" if seconds > 12 else "mb=6&mbmax=32&sh=.7"   # a walk film over 12 s: full size, but no motion blur (six passes a frame would take a working day)


def span(mid: str, i: int, n: int) -> int:
    """Part i of n of a registered model's final film, for a runner that cannot draw all of it in one job: the same page, query and frame times
    as the whole film. `door <id> final` in the same run joins the parts it finds in sz/ws/qc/spans/<part>/ instead of drawing the film."""
    e, reg = entry(mid), lib_film.registered(mid)
    if not reg or mid in director.WALK_PART or not 0 <= i < n:
        raise SystemExit("span: only a registered model with one film, and 0 <= i < n")
    secs, part = float(walking(mid).get("seconds") or 0), director.DOOR_PART[mid]
    lib_film.episode([e])
    total = round(secs * 30)
    a, b = total * i // n, total * (i + 1) // n
    d = WS / "qc" / "spans" / part
    d.mkdir(parents=True, exist_ok=True)
    q = f"s=2&{final_blur(secs)}&nocap=1&part={part}"
    rc, out = run("node", "tools/render.mjs", f"episodes/{lib_film.SLUG}/index.html", "--q", q, "--t0", repr(a / 30), "--t1", repr(b / 30), "--out", f"qc/spans/{part}/{i}.mp4", timeout=20000)
    print(out[-1500:])
    if rc:
        return 1
    (d / f"{i}.json").write_text(json.dumps({"i": i, "n": n, "from": a, "to": b, "q": q, "module_sha": director.module_sha(e), "film_sha": director.door_film_sha(mid)}) + "\n", encoding="utf-8")
    return 0


def joined(part: str, mp4: Path) -> int:
    """Joins the parts span() made into mp4, without encoding again. -> how many (0 = there are none). A part of another module, film or query, a missing one or one with a wrong frame count stops the test."""
    d = WS / "qc" / "spans" / part
    rows = sorted((json.loads(f.read_text(encoding="utf-8")) for f in d.glob("*.json")), key=lambda r: r["i"])
    if not rows:
        return 0
    mid = next(m for m, p in director.DOOR_PART.items() if p == part)
    want, at = (director.module_sha(entry(mid)), director.door_film_sha(mid)), 0
    for k, r in enumerate(rows):
        rc, info = run("ffprobe", "-v", "error", "-select_streams", "v", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(d / f"{k}.mp4"))
        if r["i"] != k or r["n"] != len(rows) or r["from"] != at or r["q"] != rows[0]["q"] or (r["module_sha"], r["film_sha"]) != want or rc or int(info.strip().strip(",")) != r["to"] - r["from"]:
            raise SystemExit(f"span {k} of {part} does not fit: {r} {info}")
        at = r["to"]
    (d / "list.txt").write_text("".join(f"file '{k}.mp4'\n" for k in range(len(rows))), encoding="utf-8")
    rc, out = run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-i", str(d / "list.txt"), "-c", "copy", "-movflags", "+faststart", str(mp4))
    if rc or not mp4.exists():
        raise SystemExit(out)
    return len(rows)


def film_stage(part: str, stage: str, stills: str, dst: Path, seconds: float, pre: str = "", slug: str = DOOR) -> tuple[bool, dict | None, list[str]]:
    """One film of the door test at one stage: stagecheck, then its pictures into dst (names prefixed with pre). -> (stagecheck passed, the rendered film's facts, files)"""
    from PIL import Image

    page, qc = f"episodes/{slug}/index.html", WS / "qc" / slug / part / stage
    shutil.rmtree(qc, ignore_errors=True)
    qc.mkdir(parents=True)
    rel, long_ = qc.relative_to(WS).as_posix(), seconds > 12
    rc, log = run("node", "../ours/tools/stagecheck.mjs", page, "--q", f"s=.25&part={part}" + ("" if slug == DOOR else "&place=1"), "--json", f"{rel}/stagecheck.json", timeout=7200)
    sc_ok, film, per = rc == 0 and "STAGECHECK: pass" in log, None, 36 if long_ else 18
    (dst / f"{pre}stagecheck.log").write_text(log[-4000:], encoding="utf-8")
    if not sc_ok:
        print(log[-3000:])

    def strips(files: list[Path]) -> None:
        for k in range(0, len(files), per):
            strip(files[k:k + per], dst / f"{pre}strip{k // per + 1}.jpg")

    if stage == "final":
        mp4 = qc / f"{part}.mp4"
        blur = final_blur(seconds)
        spans = joined(part, mp4)
        if not spans:
            rc, out = run("node", "tools/render.mjs", page, "--q", f"s=2&{blur}&nocap=1&part={part}", "--out", f"{rel}/{part}.mp4", timeout=28800)
            if rc or not mp4.exists():
                raise SystemExit(out)
        rc, info = run("ffprobe", "-v", "error", "-select_streams", "v", "-count_packets", "-show_entries", "stream=width,height,nb_read_packets,duration", "-of", "json", str(mp4))
        v = json.loads(info)["streams"][0]
        film = {"file": mp4.name, "width": v["width"], "height": v["height"], "frames": int(v["nb_read_packets"]), "seconds": round(float(v["duration"]), 2), "expect": seconds, "quality": f"s=2&{blur}", "bytes": mp4.stat().st_size, **({"spans": spans} if spans else {})}
        fps = 2 if long_ else 4
        run("ffmpeg", "-y", "-v", "error", "-i", str(mp4), "-vf", f"fps={fps},scale=480:-2", str(qc / "f%03d.jpg"))
        for i, f in enumerate(sorted(qc.glob("f*.jpg"))):
            f.rename(qc / f"t{i / fps:05.2f}.jpg")
        strips(sorted(qc.glob("t*.jpg")))
        for t in stills.split(","):
            run("ffmpeg", "-y", "-v", "error", "-ss", t, "-i", str(mp4), "-frames:v", "1", "-vf", "scale=720:-2", str(dst / f"{pre}t{float(t):05.2f}.jpg"))
    else:
        rc, out = run("node", "tools/render.mjs", page, "--q", f"s={'.5' if stage == 'rough' else '1'}&nocap=1&part={part}", "--stills", stills, "--dir", f"{rel}/stills", timeout=3600)
        if rc:
            raise SystemExit(out)
        for f in sorted((qc / "stills").glob("t*.jpg"), key=lambda f: float(f.stem[1:])):
            im = Image.open(f).convert("RGB")
            im.thumbnail((540, 960) if stage == "rough" else (720, 1280))
            im.save(dst / f"{pre}t{float(f.stem[1:]):05.2f}.jpg", quality=86)
        if stage == "mid":
            ts = ",".join(f"{i / 2:.2f}" for i in range(int(seconds * 2) + 1))
            rc, out = run("node", "tools/render.mjs", page, "--q", f"s=.5&nocap=1&part={part}", "--stills", ts, "--dir", f"{rel}/strip", timeout=7200)
            if rc:
                raise SystemExit(out)
            strips(sorted((qc / "strip").glob("t*.jpg"), key=lambda f: float(f.stem[1:])))
    return sc_ok, film, [f.name for f in sorted(dst.glob("*.jpg")) if f.name.startswith(pre) and (pre or not f.name.startswith("walk_"))]


def ends(mid: str, stage: str, dst: Path) -> None:
    """Both ends from outside, everything shut: end-on, three-quarter, and the half of the side behind that end with its bogie -> <walk_>ends1.jpg, ends2.jpg"""
    from PIL import Image, ImageDraw

    bench()
    (WS / "episodes" / SLUG / "props" / "ends_demo.js").write_text(ENDS_DEMO % mid, encoding="utf-8")
    d, pre = WS / "qc" / SLUG / mid / f"{stage}_ends", "walk_" if mid in director.WALK_PART else ""
    shutil.rmtree(d, ignore_errors=True)
    rc, out = run("node", "tools/render.mjs", f"episodes/{SLUG}/index.html", "--q", "m=props/ends_demo&s=1", "--stills", "4,5,6,7,8,9", "--dir", d.relative_to(WS).as_posix())
    if rc:
        raise SystemExit(out)
    shots = sorted(d.glob("t*.jpg"), key=lambda f: float(f.stem[1:]))
    for n in (1, 2):
        sheet = Image.new("RGB", (3 * 540, 984), "white")
        for i, (f, what) in enumerate(zip(shots[3 * n - 3:3 * n], ("end-on", "three-quarter", "side, bogie and wheels"), strict=True)):
            sheet.paste(Image.open(f).convert("RGB").resize((540, 960)), (i * 540, 24))
            ImageDraw.Draw(sheet).text((i * 540 + 8, 6), f"END {n}: {what}", fill="black")
        sheet.save(dst / f"{pre}ends{n}.jpg", quality=90)


def spread(secs: float, n: int) -> str:
    """n stills evenly over a film: nobody picks the good moments."""
    return ",".join(f"{(i + .5) * secs / n:.2f}" for i in range(n))


def door(mid: str, stage: str) -> int:
    """One stage of the door-open test (MODEL_STANDARD.md section 7): rough = half-size stills, mid = full-size stills and a strip every half second,
    final = the rendered film (strips of it, and full frames). Every stage runs opencheck and walkcheck on the module and stagecheck on each film:
    the opening film, and for a model with rooms to walk through (director.WALK_PART) the film of its full-model walk."""
    e, reg = entry(mid), lib_film.registered(mid)
    if not reg and mid not in DOOR_STILLS:
        raise SystemExit(f"{mid} has no test film: " + "; ".join(lib_film.problems(e)))
    op, wk, slug = opening(mid), walking(mid), lib_film.SLUG if reg else DOOR
    if reg:
        lib_film.episode([e])
    else:
        rc, out = run("bash", str(OURS / "tests" / "door_test.sh"), cwd=ROOT)
        if rc:
            raise SystemExit(out)
    dst = proof(mid) / "door" / stage
    shutil.rmtree(dst, ignore_errors=True)
    dst.mkdir(parents=True)
    ev = {"id": mid, "stage": stage, "module_sha": director.module_sha(e), "film_sha": director.door_film_sha(mid), "opencheck": op["ok"], "walkcheck": wk["ok"]}
    secs, two = float(wk.get("seconds") or 0), mid in director.WALK_PART
    motion_pairs(mid, wk, stage, dst, slug)
    if mid in ENDS or reg and reg["film"].get("ends"):
        ends(mid, stage, dst)
    stills = DOOR_STILLS[mid] if not reg else spread(secs, WALK_STILLS if secs > 12 else 9)
    ok, film, ev["files"] = film_stage(director.DOOR_PART[mid], stage, stills, dst, CLIMB_SECONDS if two else secs, slug=slug)
    sj = WS / "qc" / slug / director.DOOR_PART[mid] / stage / "stagecheck.json"
    if not sj.exists():   # the page stopped before the check began: its own words stand above, this is no judgement of the model
        raise SystemExit(f"{mid} {stage}: the film's page did not start, so stagecheck wrote nothing. Read 'Page errors' above and repair the place or the film block")
    ev["holds"] = json.loads(sj.read_text(encoding="utf-8")).get("holds") or []
    if film:
        ev["film"] = film
    if two:
        ok2, film, ev["walk_files"] = film_stage(director.WALK_PART[mid], stage, spread(secs, WALK_STILLS), dst, secs, "walk_")
        ok = ok and ok2
        if film:
            ev["walk_film"] = film
    ev["stagecheck"] = ok
    (dst / "evidence.json").write_text(json.dumps(ev, indent=1) + "\n", encoding="utf-8")
    print(f"{mid} {stage}: opencheck {'pass' if op['ok'] else 'FAIL'}, walkcheck {'pass' if wk['ok'] else 'FAIL'}, stagecheck {'pass' if ok else 'FAIL'}, {len(ev['files']) + len(ev.get('walk_files') or [])} pictures -> {dst.relative_to(ROOT).as_posix()}")
    return 0 if op["ok"] and wk["ok"] and ok else 1


def hands(mid: str, modes: list[str]) -> int:
    """The stage fixture's mode (sz/ours/tests/stage_fixture: the model taken, carried, passed and set down) under stagecheck, and the
    grip crops (sz_rules.grip_sheet) for the director's hands answers."""
    sys.path.insert(0, str(OURS / "tools"))
    import sz_rules

    out_dir = proof(mid) / "hands"
    out_dir.mkdir(parents=True, exist_ok=True)
    bad = 0
    for mode in modes:
        climb = mode in CLIMB
        if climb and director.DOOR_PART.get(mid) != "class40":
            raise SystemExit(f"{mode}: only class40 has a climb film (tests/door_test/film.js)")
        counter = mode == "counter"
        slug = DOOR if climb else COUNTER if counter else FIXTURE
        qs = f"part={director.DOOR_PART[mid]}&cam={CLIMB[mode]}" if climb else f"part={mid}" if counter else f"bad={mode}"
        rc, out = run("bash", str(OURS / "tests" / ("door_test.sh" if climb else "hand_test.sh")), cwd=ROOT) if climb or counter else run("bash", str(OURS / "tests" / "stage_fixture.sh"), mode, cwd=ROOT, timeout=3600)
        (out_dir / f"{mode}_fixture.txt").write_text(out, encoding="utf-8")
        ep = WS / "episodes" / slug
        sj_path = WS / "qc" / slug / f"{mode}_stagecheck.json"
        sj_path.parent.mkdir(parents=True, exist_ok=True)
        rc2, log = run("node", "../ours/tools/stagecheck.mjs", f"episodes/{slug}/index.html", "--q", f"s=.25&{qs}", "--json", sj_path.relative_to(WS).as_posix(), timeout=3600)
        (out_dir / f"{mode}_stagecheck.log").write_text(log, encoding="utf-8")
        sj = json.loads(sj_path.read_text(encoding="utf-8"))
        R = sz_rules.Report(ep)
        sz_rules.grip_sheet(ep, sj, R, q=f"s={2 if climb or counter else 1}&nocap=1&{qs}", close=climb or counter)   # a climb is filmed from far off: twice the size, and the hand itself beside the wide crop
        gdir = WS / "qc" / slug / "grips"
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
        (dst / "grips.json").write_text(json.dumps({"mode": mode, "stagecheck_pass": ok, "module_sha": director.module_sha(entry(mid)), **({"film_sha": director.door_film_sha(mid)} if climb else {}), "fixture": out.strip().splitlines()[-1] if out.strip() else "",
                                                     "grips": rows}, indent=1) + "\n", encoding="utf-8")
        print(f"{mode}: stagecheck {'pass' if ok else 'FAIL'}, {len(rows)} grip crops -> {dst.relative_to(ROOT).as_posix()}")
        bad |= rc
    return bad


def measured(probe: dict) -> dict:
    """What the last round measured, as the library entry carries it."""
    return {"poly": probe["triangles"], "size_m": probe["size"], "grips": probe["grips"], "sections": probe.get("sections") or [], "opens": [{k: o.get(k) for k in ("name", "part", "kind", "motion", "limits", "source")} for o in probe.get("opens") or []]}


def unsave(mid: str, reason: str) -> int:
    """The module moved on and its new build has not passed: the entry says so and carries the last round's measurements, and the old build's GLB goes
    (a build without a GLB is never matched). `save` undoes it after a pass."""
    probe = json.loads((proof(mid) / f"r{director.last_round(mid)}" / "probe.json").read_text(encoding="utf-8"))
    data = json.loads(director.INDEX.read_text(encoding="utf-8"))
    for e in data["entries"]:
        if e["id"] == mid:
            e.update(**measured(probe), glb=None, status=reason)
    director.INDEX.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    (director.MODELS / "glb" / f"{mid}.glb").unlink(missing_ok=True)
    print(f"{mid}: {reason}")
    return 0


def export_glb(mid: str) -> bool:
    """The latest export is in the workspace. A round drawn on GitHub leaves none here (or an older one than its module), so export it again:
    a passed model is never lost for a missing file."""
    out = WS / "qc" / SLUG / mid / f"{mid}.glb"
    if out.exists() and out.stat().st_mtime >= max(f.stat().st_mtime for f in director.module_files(ROOT / entry(mid)["module"])):
        return True
    out.parent.mkdir(parents=True, exist_ok=True)
    bench()
    rc, log = run("node", "../ours/tools/model_probe.mjs", f"episodes/{SLUG}/index.html", f"props/{mid}", "--glb", out.relative_to(WS).as_posix(),
                  "--out", out.with_suffix(".probe.json").relative_to(WS).as_posix())
    if rc or not out.exists():
        print(log)
        print(f"{mid}: passed, but its .glb could not be exported: run save again")
        return False
    return True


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
    if not export_glb(mid):
        return 1
    shutil.copy2(WS / "qc" / SLUG / mid / f"{mid}.glb", glb)
    data = json.loads(director.INDEX.read_text(encoding="utf-8"))
    for e in data["entries"]:
        if e["id"] == mid:
            e.pop("status", None)   # a saved build has no "not saved yet" note any more
            e.update(**measured(probe), glb=glb.relative_to(ROOT).as_posix(), proof=proof(mid).relative_to(ROOT).as_posix() + "/")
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
    if len(argv) == 2 and argv[0] == "open":
        return 0 if opening(argv[1])["ok"] else 1
    if len(argv) == 2 and argv[0] == "walk":
        return 0 if walking(argv[1])["ok"] else 1
    if len(argv) == 2 and argv[0] == "beside":
        print(side_by_side(argv[1]))
        return 0
    if len(argv) == 3 and argv[0] == "door" and argv[2] in director.DOOR_STAGES:
        return door(argv[1], argv[2])
    if len(argv) == 4 and argv[0] == "span":
        return span(argv[1], int(argv[2]), int(argv[3]))
    if len(argv) == 2 and argv[0] == "check":
        rows = director.model_rows(argv[1])
        for r in rows:
            print(("ok  " if r["ok"] else "FAIL"), f"{r['rule']:<14}", r["detail"])
        return 0 if all(r["ok"] for r in rows) else 1
    if len(argv) == 2 and argv[0] == "save":
        return save(argv[1])
    if len(argv) == 3 and argv[0] == "unsave":
        return unsave(argv[1], argv[2])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
