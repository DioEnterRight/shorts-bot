#!/usr/bin/env python3
"""The character builder's tool (sz/ours/CHARACTER_STANDARD.md): one command per step, every result a file in the character's proof folder
sz/ours/lib/hi/cast/proof/<id>/. A sibling of model_lib.py for the cast of sz/ours/lib/hi/cast/cast_in.js. Needs the workspace sz/ws (setup_ws.sh).

    python sz/ours/tools/cast_lib.py lint [<id> ...]        the machine rows (cast_lint.mjs: proportions, rig, skin, limbs, hands, no lettering)
    python sz/ours/tools/cast_lib.py rough <id>             five views, the pack character it was copied from beside it at three angles, eight walk phases, six faces
    python sz/ours/tools/cast_lib.py mid <id> [--prop p]    the cast fixture (takes the prop, walks with it, sets it down) under stagecheck, every grip crop, a strip
    python sz/ours/tools/cast_lib.py final <id> [--prop p]  full final settings: three angles next to the pack character, the fixture in its light, phone size
    python sz/ours/tools/cast_lib.py opaque <id> [--prop p] is the figure solid at the final scene's moments? (measured, opaque_check.mjs) -> opaque.json, told to the judge
    python sz/ours/tools/cast_lib.py judge <id> <stage>     the director's judge (pipeline.director.judge) on that stage's images -> director_<stage>.json
    python sz/ours/tools/cast_lib.py prop <p> [--who id]    a hand prop of cast/in_props.js on the same fixture, with its own judge call -> cast/proof/props/<p>/
    python sz/ours/tools/cast_lib.py status                 every character and prop: rounds, verdict per stage, whether the final verdict is on the current files
Stages are judged in order (rough, mid, final). Every image set is a round; at most 5 rounds per character, then it is logged as not saved.
Open every crop at full size before a judge call.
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
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pipeline import director  # (the judge, the sight check and the hands answers: one director)

OURS, WS = ROOT / "sz" / "ours", ROOT / "sz" / "ws"
CAST, PROOF = OURS / "lib" / "hi" / "cast", OURS / "lib" / "hi" / "cast" / "proof"
EN_CAST = OURS / "lib" / "en" / "cast"   # the people of the English films: en_*.js, cast_en.js and their own proof/
BENCH, GRIP = "ex-cast", "ex-cast-grip"          # bench episodes (gitignored: episodes/ex-*)
STAGES = ("rough", "mid", "final")
MAX_ROUNDS = 5
FULL = "s=2&mb=6&mbmax=32&sh=.7"                 # the engine's final settings (org-visual SKILL.md)
PHASES = "0.60,1.15,1.70,2.20,2.50,2.80,3.10,3.60,3.95,4.25,4.60,6.20"   # the fixture: reach, take, carry, four walk phases, set down, let go, turned to the camera

FINDINGS_RULE = "(FINDINGS are only for what must change: what a viewer would see wrong, and the change. A neutral remark, praise or 'none needed' belongs in the answers, not in findings.) "
QUESTIONS = {
    "rough": ["Does the figure belong to the same cast as the pack character beside it: same head, ink outline width, stick limbs, flat colour areas, drawn hands and shoes? Name what differs.",
              "Is it at once readable as the person the FACTS describe, from the front, the side and the back? Name any piece that is missing, unclear or reads as something else.",
              "Does anything in the costume float, tear, cross the outline, or jump between the views (a seam, a drape, hair, headwear)? Say which view.",
              "Is it respectful: an ordinary person of today, no caricature, no deity look, no brand, no lettering, no real emblem?",
              "Walk phases: are the feet planted, the knees bending forward, and does the costume stay on the body in all eight?"],
    "mid": ["(rough_views.jpg is only the costume reference, already passed; a piece on the front or the left may be out of view while the person walks side-on, the last frame shows the front. The grey lamp is the same test prop for every person; hand props of their own are proved apart.) In the room's light, does the character still read (face, skin, costume pieces), with no part lost against the background?",
            "Strip: does the person take the prop, walk with it and set it down the way a person does (no slide, no pop, nothing passes through the body)?",
            "Does loose cloth, hair or headwear stay attached while walking?"],
    "final": [("(How these pictures are made: they are single frames of a film at its final settings, with its motion blur. In the middle frame of final_scene.jpg the person is in mid-step: the swinging leg and the "
               "shoes are soft there, and only they may be; anything else that lets the background through is a fault. The engine also throws the sun's shadow of the person's own arm on their clothes, and the window a bright square of sun. Call a part see-through only when lines or colours of the background go on inside the outline.) Side by side at full final quality: does our character look as good as the pack character next to it (line, colour, detail, charm)? Name exactly what is weaker, if anything."),
              "At phone size, do the face and the costume read in half a second?",
              "Is there any render fault (edge, hole, flicker, a wrong overlap) on the figure in these frames?"],
}


def own_prop(name: str) -> Path:
    """A hand prop with a file of its own: the Hindi library first, then the English one (the lamp). A file that is not there yet is looked for in the Hindi one."""
    en, hi = (OURS / "lib" / half / "props" / f"{name}.js" for half in ("en", "hi"))
    return en if en.is_file() and not hi.is_file() else hi


def run(*cmd: str, cwd: Path = WS, timeout: int = 1800) -> tuple[int, str]:
    p = subprocess.run(list(cmd), cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def need(rc_out: tuple[int, str]) -> str:
    if rc_out[0]:
        raise SystemExit(rc_out[1][-3000:])
    return rc_out[1]


def lint(ids: list[str]) -> dict:
    out = WS / "qc" / "cast_lint.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    _, log = run("node", str(OURS / "tools" / "cast_lint.mjs"), *ids, "--json", str(out), cwd=ROOT)
    print(log.strip())
    return json.loads(out.read_text(encoding="utf-8"))


def bench(slug: str) -> None:
    """The bench episode with the pack's casts and the current costume files in it."""
    if not (WS / "episodes" / slug / "main.js").exists():
        need(run("node", "tools/new-episode.mjs", slug, "--with", "sets/kitchen.js,cast/costumes_civil.js,cast/costumes_military.js"))
    need(run("node", "../ours/tools/add-ours.mjs", slug, "--force"))
    # the bench films look a person up in cast_in.js: in this copy it also knows the people of the English films (the film itself is part of every stamp, so it stays as it is)
    index = WS / "episodes" / slug / "cast" / "cast_in.js"
    index.write_text(index.read_text(encoding="utf-8") + "\nimport { CAST_EN, EN_OPEN } from './cast_en.js';\nObject.assign(CAST_OPEN, CAST_EN, EN_OPEN);\n", encoding="utf-8")
    if slug == GRIP:
        for f in (OURS / "tests" / "cast_fixture").iterdir():
            shutil.copy2(f, WS / "episodes" / slug / f.name)


def stills(slug: str, q: str, times: str, out: Path, timeout: int = 1800) -> list[Path]:
    shutil.rmtree(out, ignore_errors=True)
    need(run("node", "tools/render.mjs", f"episodes/{slug}/index.html", "--q", q, "--stills", times, "--dir", out.relative_to(WS).as_posix(), timeout=timeout))
    return sorted(out.glob("t*.jpg"), key=lambda f: float(f.stem[1:]))


def tile(rows: list[list], out: Path, quality: int = 88) -> Path:
    """rows of (image, (x0, y0, x1, y1) share of the frame, target width) -> one sheet"""
    from PIL import Image

    built = []
    for row in rows:
        ims = []
        for f, (x0, y0, x1, y1), w in row:
            im = Image.open(f).convert("RGB")
            im = im.crop((int(im.width * x0), int(im.height * y0), int(im.width * x1), int(im.height * y1)))
            ims.append(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS))
        built.append(ims)
    W = max(sum(i.width for i in r) for r in built)
    sheet = Image.new("RGB", (W, sum(max(i.height for i in r) for r in built)), "#ece0cc")
    y = 0
    for r in built:
        x = 0
        for i in r:
            sheet.paste(i, (x, y))
            x += i.width
        y += max(i.height for i in r)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=quality)
    return out


def bytes_sha(*files: Path) -> str:
    """One stamp for these files, line endings normalised."""
    h = hashlib.sha256()
    for f in files:
        h.update(f.read_bytes().replace(b"\r\n", b"\n"))
    return h.hexdigest()[:16]


FIXTURE = (OURS / "tests" / "cast_fixture" / "film.js", OURS / "tests" / "cast_fixture" / "timeline.json")


def source(file: str) -> Path:
    """A costume file in its own half of the library: en_* = English films, the rest = the Indian cast."""
    return (EN_CAST if file.startswith("en_") else CAST) / file


def proof_of(cid: str) -> Path:
    """The proof folder of a person, in the half of the library that lists them."""
    english = re.search(rf"\b{re.escape(cid)}:", (EN_CAST / "cast_en.js").read_text(encoding="utf-8"))
    return (EN_CAST / "proof" if english else PROOF) / cid


def kit_of(file: str) -> Path:
    """The shared kit a costume file is built on: the Indian cast (in_*) or the people of the English films (en_*)."""
    return source("en_kit.js" if file.startswith("en_") else "in_kit.js")


def files_sha(cid: str, stage: str) -> str:
    """The costume's own file and the shared kit, for mid and final also the fixture they were filmed in: a verdict is for these bytes."""
    info = json.loads((WS / "qc" / "cast_lint.json").read_text(encoding="utf-8"))["cast"][cid]
    return bytes_sha(source(info["file"]), kit_of(info["file"]), *(FIXTURE if stage != "rough" else ()))


def passed(cid: str, stage: str, v: dict | None) -> int:
    """The last round in which the director passed this stage for the costume as it is now (0 = never). A later "fix" on the same costume does not undo
    that pass here, so `status` prints the newest verdict of every stage next to it: read both columns."""
    good = {files_sha(cid, stage), files_sha(cid, "rough")}   # (verdicts up to 2026-12-15 carry the costume's stamp alone)
    return max([x["round"] for x in [*(v or {}).get("history", []), *([v] if v else [])] if x["verdict"] == "pass" and x["sha"] in good], default=0)


def facts(cid: str) -> str:
    info = lint_row(cid)
    head = []
    for line in source(info["file"]).read_text(encoding="utf-8").splitlines():
        if not line.startswith("//"):
            break
        head.append(line[2:].strip())
    return " ".join(head)


def lint_row(cid: str) -> dict:
    f = WS / "qc" / "cast_lint.json"
    if not f.exists():
        lint([])
    return json.loads(f.read_text(encoding="utf-8"))["cast"][cid]


def rough(cid: str) -> Path:
    bench(BENCH)
    q, qc = f"m=cast/cast_in_demo&s=1&who={cid}", WS / "qc" / BENCH / cid
    turn = stills(BENCH, q + "&set=turn", "0", qc / "turn")
    side = stills(BENCH, q + "&set=side", "0,1,2", qc / "side")
    walk = stills(BENCH, q + "&set=walk", "0,1", qc / "walk")
    face = stills(BENCH, q + "&set=face", "0,1,2,3,4,5", qc / "face")
    pf = proof_of(cid)
    tile([[(turn[0], (0, .34, 1, .645), 1620)]], pf / "rough_views.jpg")
    tile([[(f, (0, .22, 1, .79), 620) for f in side]], pf / "rough_side_by_side.jpg")
    tile([[(f, (0, .36, 1, .64), 1080)] for f in walk], pf / "rough_walk.jpg")
    tile([[(f, (.08, .22, .92, .72), 300) for f in face]], pf / "rough_faces.jpg")
    return pf


def fixture(cid: str, prop: str, quality: str, times: str, tag: str) -> list[Path]:
    bench(GRIP)
    return stills(GRIP, f"{quality}&nocap=1&who={cid}&prop={prop}", times, WS / "qc" / GRIP / f"{cid}_{prop}_{tag}", timeout=3600)


def grips(cid: str, prop: str, dst: Path) -> bool:
    """stagecheck on the fixture (the 1f3 hand rules) and a full-size crop of every moment a hand takes, carries, sets down or lets go."""
    import sz_rules

    bench(GRIP)
    sj_path = WS / "qc" / GRIP / f"{cid}_{prop}_stagecheck.json"
    rc, log = run("node", "../ours/tools/stagecheck.mjs", f"episodes/{GRIP}/index.html", "--q", f"s=.25&who={cid}&prop={prop}", "--json", sj_path.relative_to(WS).as_posix(), timeout=3600)
    ok = rc == 0 and "STAGECHECK: pass" in log
    ep = WS / "episodes" / GRIP
    sz_rules.grip_sheet(ep, json.loads(sj_path.read_text(encoding="utf-8")), sz_rules.Report(ep), q=f"s=1&nocap=1&who={cid}&prop={prop}")
    gj = WS / "qc" / GRIP / "grips" / "grips.json"
    crops = json.loads(gj.read_text(encoding="utf-8")) if gj.exists() else []
    shutil.rmtree(dst / "grips", ignore_errors=True)
    (dst / "grips").mkdir(parents=True)
    rows = []
    for g in crops:
        f = dst / "grips" / Path(g["file"]).name
        shutil.copy2(g["file"], f)
        rows.append({**g, "file": f.relative_to(ROOT).as_posix()})
    module = own_prop(prop)
    module = module if module.exists() else CAST / "in_props.js"
    (dst / "grips.json").write_text(json.dumps({"who": cid, "prop": prop, "prop_module": module.relative_to(ROOT).as_posix(), "prop_sha": hashlib.sha256(module.read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:16],
                                                "stagecheck_pass": ok, "stagecheck": [ln for ln in log.splitlines() if ln.startswith(("FAIL", "STAGECHECK", "note"))], "grips": rows}, indent=1) + "\n", encoding="utf-8")
    print(f"{cid} with {prop}: stagecheck {'pass' if ok else 'FAIL'}, {len(rows)} grip crops")
    if not ok:
        print(log[-1500:])
    return ok


def mid(cid: str, prop: str) -> bool:
    pf = proof_of(cid)
    ok = grips(cid, prop, pf)
    st = fixture(cid, prop, "s=1", PHASES, "strip")
    tile([[(f, (0, .12, 1, .86), 330) for f in st[:6]], [(f, (0, .12, 1, .86), 330) for f in st[6:]]], pf / "mid_strip.jpg")
    return ok


def final(cid: str, prop: str) -> None:
    bench(BENCH)
    qc, pf = WS / "qc" / BENCH / cid, proof_of(cid)
    # the middle of each held view: on the second the demo changes view and the final settings' motion blur would mix two views
    side = stills(BENCH, f"m=cast/cast_in_demo&{FULL}&who={cid}&set=side", "0.5,1.5,2.5", qc / "side_final", timeout=3600)
    tile([[(f, (0, .22, 1, .79), 720) for f in side]], pf / "final_side_by_side.jpg", 92)
    st = fixture(cid, prop, FULL, "1.70,2.50,3.95", "final")
    tile([[(f, (0, .12, 1, .86), 640) for f in st]], pf / "final_scene.jpg", 90)
    tile([[(st[0], (0, 0, 1, 1), 202), (st[1], (0, 0, 1, 1), 202), (st[2], (0, 0, 1, 1), 202)]], pf / "final_phone.jpg", 92)


def opaque(cid: str, prop: str) -> bool:
    """tools/opaque_check.mjs at the final scene's moments -> opaque.json: is the drawn figure solid? Measured, because sun, beams and shadows on pale cloth look like glass."""
    bench(GRIP)
    out = WS / "qc" / GRIP / f"{cid}_{prop}_opaque.json"
    out.unlink(missing_ok=True)
    _, log = run("node", "../ours/tools/opaque_check.mjs", f"episodes/{GRIP}/index.html", "--q", f"s=1&nocap=1&who={cid}&prop={prop}", "--t", "1.70,2.50,3.95", "--json", out.relative_to(WS).as_posix())
    print(log.strip()[-600:])
    if not out.exists():
        raise SystemExit(f"{cid}: opaque_check wrote no result")
    data = {"sha": files_sha(cid, "final"), "prop": prop, **json.loads(out.read_text(encoding="utf-8"))}
    (proof_of(cid) / "opaque.json").write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    return data["ok"]


def pack_reference() -> Path:
    """The pack's own cast rendered by the same rig, light and camera: the judge's style reference (never a reference reel)."""
    out = PROOF / "pack_cast.jpg"
    if out.exists():
        return out
    bench(BENCH)
    st = stills(BENCH, "m=cast/costumes_civil_demo&s=1&who=engineer_scarf,driver_woman,granny,worker_big", "0,1,2,3", WS / "qc" / BENCH / "pack")
    return tile([[(f, (0, .34, 1, .645), 900) for f in st[:2]], [(f, (0, .34, 1, .645), 900) for f in st[2:]]], out)


def judge(cid: str, stage: str, pf: Path | None = None, questions: list | None = None, text: str | None = None, sha: str | None = None) -> dict:
    """The director's judge on one stage (step "model": a note is promoted to a hand finding only when it points at a grip crop)."""
    pf, rows = pf or proof_of(cid), []
    if questions is None:
        info = lint([cid])["cast"][cid]
        rows += [{"kind": f"cast:{r['rule']}", "what": r["detail"], "where": info["file"], "fix": "sz/ours/CHARACTER_STANDARD.md"} for r in info["rows"] if not r["ok"]]
        for prev in STAGES[: STAGES.index(stage)]:
            v = director.load_json(pf / f"director_{prev}.json")
            if not passed(cid, prev, v):
                raise SystemExit(f"{cid}: {prev} has not passed yet (stages are judged in order)")
    names = {"rough": ["rough_views.jpg", "rough_side_by_side.jpg", "rough_walk.jpg", "rough_faces.jpg"], "mid": ["mid_strip.jpg", "rough_views.jpg"], "final": ["final_side_by_side.jpg", "final_scene.jpg", "final_phone.jpg"]}[stage]
    if questions is not None:   # a prop: its views alone belong to the same call as the fixture strip
        names = ["rough_views.jpg", "mid_strip.jpg"]
    files = [str((pf / n).resolve()) for n in names if (pf / n).exists()]
    grip_rows = []
    if stage in ("mid", "final"):
        g = director.load_json(pf / "grips.json") or {}
        if not g.get("stagecheck_pass"):
            rows.append({"kind": "stagecheck:hands", "what": "; ".join(g.get("stagecheck") or ["no fixture run"])[:300], "where": "cast fixture", "fix": "fix the pose or the prop; limbs never stretch"})
        if stage == "mid":
            grip_rows = [{**x, "file": str((ROOT / x["file"]).resolve())} for x in g.get("grips") or []]
    machine = {"verdict": "fix" if rows else "pass", "fixes": rows, "strict": False}
    sha = sha or files_sha(cid, stage)
    # what is judged is these images: the director keeps the stricter verdict for an input it has seen, so the input's stamp is the images' bytes as well as the costume's
    seen = hashlib.sha256(sha.encode())
    for f in [*files, *(x["file"] for x in grip_rows)]:
        seen.update(Path(f).read_bytes())
    ask = [*(questions or QUESTIONS[stage])]
    if questions is None and info["file"].startswith("en_"):   # the English films tell stories of other years
        ask = [q.replace("an ordinary person of today", "an ordinary person of the time the FACTS name") for q in ask]
    ask[0] = FINDINGS_RULE + ask[0]
    solid = director.load_json(pf / "opaque.json") or {}
    if stage == "final" and questions is None and solid.get("sha") == sha:   # a measured fact, good or bad, only for the bytes it was measured on
        ask[2] += (" (Measured on these moments by tools/opaque_check.mjs, the room behind the figure painted in two different colours: "
                   + ("nothing inside the outline changed, the figure is solid, so a lighter or darker patch on it is sun or shadow.)" if solid["ok"] else "the room's colour DID show inside the outline: a see-through part is a real fault here.)"))
    packet = {"episode": cid, "step": "model", "stage": stage, "film_sha": seen.hexdigest()[:16], "files": files, "grips": grip_rows, "style_refs": [str(pack_reference().resolve())], "needs": None,
              "lines": [{"id": "facts", "text": text or facts(cid), "note": "what this is meant to be; the style reference image is the pack's own cast in the same light"}],
              "questions": ask, "machine": {"verdict": machine["verdict"], "fixes": rows}}
    res = director.judge(director.dress(packet, WS / "qc" / "cast_judge" / cid / stage), machine, store=WS / "qc" / "cast_judge" / cid / stage / "answers.jsonl")
    if any(f.get("kind") == "judge:none" for f in res["fixes"]) and not res.get("answer"):
        raise SystemExit(f"{cid} {stage}: no judge answered (usage limit?); nothing recorded, this is not a round")
    old = director.load_json(pf / f"director_{stage}.json") or {}
    out = {"id": cid, "stage": stage, "round": int(old.get("round") or 0) + 1, "sha": sha, "verdict": res["verdict"], "judge": res.get("judge"), "fixes": res["fixes"], "answer": res.get("answer"), "files": names, "grips": len(grip_rows),
           "history": (old.get("history") or []) + ([{k: old[k] for k in ("round", "sha", "verdict")} | {"fixes": [f.get("what", "")[:200] for f in old.get("fixes", [])]}] if old else [])}
    (pf / f"director_{stage}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{cid} {stage} r{out['round']}: {out['verdict']} ({out['judge']})" + "".join(f"\n  - {f.get('kind')}: {f.get('what', '')} -> {f.get('fix', '')}" for f in out["fixes"]))
    return out


PROP_FACTS = {
    "tiffin": "A three-tier round stainless steel lunch carrier (tiffin, dabba) with a domed lid, side clamps and a carrying bail, as office workers in India carry. Built 1.4x real size.",
    "kettle": "A round aluminium tea kettle with a lid, a curved spout and a wire bail, as street tea sellers in India use. Built 1.4x real size.",
    "chai_rack": "A wire carrier with six small glasses of milk tea and a carrying bail, as tea boys in India carry to shops and offices. Built 1.4x real size.",
    "jhola": "A cotton shoulder bag (jhola) with a red printed band, rounded and full, carried by one flat red cotton strap that arches over its mouth from side to side. Real size.",
}


def prop(name: str, who: str) -> dict:
    """One hand prop: two views alone, then the fixture with a character, then the judge (views and every grip crop in one call)."""
    pf = PROOF / "props" / name
    bench(BENCH)
    st = stills(BENCH, f"m=cast/in_props&s=1&only={name}", "0,1,2", WS / "qc" / BENCH / f"prop_{name}")
    tile([[(f, (0, .2, 1, .8), 560) for f in st]], pf / "rough_views.jpg")
    grips(who, name, pf)
    strip = fixture(who, name, "s=1", PHASES, "strip")
    tile([[(f, (0, .12, 1, .86), 330) for f in strip[:6]], [(f, (0, .12, 1, .86), 330) for f in strip[6:]]], pf / "mid_strip.jpg")
    return {}


def prop_judge(name: str) -> dict:
    pf = PROOF / "props" / name
    sha = bytes_sha(CAST / "in_props.js", *FIXTURE)
    q = ["Is it at once readable as what the FACTS say? Name any part that is missing, floats, passes through another part or shows a hole.", "Is it the right size in the hand of the figure (a held prop is a little over real size)?",
         "Does the person take it, walk with it and set it down the way a person does, with nothing passing through the body or the crates?"]
    return judge(name, "mid", pf=pf, questions=q, text=PROP_FACTS[name], sha=sha)


def status() -> int:
    data = lint([])
    print(f"\n{'character':<14}{'from':<16}{'rough':<10}{'mid':<26}{'final':<26}{'passed once':<13}newest verdicts")
    bad = 0
    for cid, info in data["cast"].items():
        v = [director.load_json(proof_of(cid) / f"director_{s}.json") for s in STAGES]
        ok = [passed(cid, s, x) for x, s in zip(v, STAGES, strict=True)]
        cell = ["-" if not x else f"pass r{n}" + (f", recheck {x['verdict']} r{x['round']}" if n != x["round"] else "") if n else f"{x['verdict']} r{x['round']}" for x, n in zip(v, ok, strict=True)]
        late = [s for x, s in zip(v, STAGES, strict=True) if (x or {}).get("verdict") != "pass"]
        bad |= not all(ok)
        print(f"{cid:<14}{info['from']:<16}{cell[0]:<10}{cell[1]:<26}{cell[2]:<26}{'yes' if all(ok) else 'NO':<13}{'all pass' if not late else 'fix: ' + ', '.join(late)}")
    for d in sorted((PROOF / "props").glob("*/director_mid.json")):
        x = director.load_json(d)
        cur = x["sha"] == bytes_sha(CAST / "in_props.js", *FIXTURE)
        bad |= not (x["verdict"] == "pass" and cur)
        print(f"prop {d.parent.name:<25}{x['verdict']} r{x['round']:<14}{'yes' if cur else 'NO'}")
    return int(bad)


def main(argv: list[str]) -> int:
    opt = {argv[i][2:]: argv[i + 1] for i in range(len(argv) - 1) if argv[i].startswith("--")}
    a = [x for i, x in enumerate(argv) if not x.startswith("--") and (i == 0 or not argv[i - 1].startswith("--"))]
    held = opt.get("prop", "br_handlamp")
    if a[:1] == ["lint"]:
        return 0 if all(x["ok"] for x in lint(a[1:])["cast"].values()) else 1
    if a[:1] == ["status"]:
        return status()
    if len(a) == 2 and a[0] == "rough":
        lint([]), print(rough(a[1]))
        return 0
    if len(a) == 2 and a[0] == "mid":
        lint([])
        return 0 if mid(a[1], held) else 1
    if len(a) == 2 and a[0] == "opaque":
        lint([])
        return 0 if opaque(a[1], held) else 1
    if len(a) == 2 and a[0] == "final":
        lint([]), final(a[1], held)
        return 0
    if len(a) == 2 and a[0] == "prop":
        prop(a[1], opt.get("who", "kurta"))
        return 0
    if len(a) == 2 and a[0] == "prop-judge":
        return 0 if prop_judge(a[1])["verdict"] == "pass" else 1
    if len(a) == 3 and a[0] == "judge" and a[2] in STAGES:
        res = judge(a[1], a[2])
        lint([])   # the lint file holds the whole cast again
        return 0 if res["verdict"] == "pass" else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
