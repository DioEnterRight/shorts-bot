#!/usr/bin/env python3
"""The bat's tool (props/cricket_bat.js in the hands of cricket_kid's batting form): the bench episode ex-bat, its checks and its sheets. A sibling of cast_lib.py, which stays as it is.

    python sz/ours/tools/bat_lib.py bench                 the episode sz/ws/episodes/ex-bat with the current files
    python sz/ours/tools/bat_lib.py stills <query> <t,..> <name>   quick stills of the fixture -> sz/ws/qc/ex-bat/<name>.jpg (one sheet)
    python sz/ours/tools/bat_lib.py check                 stagecheck on the whole film, hand_measure at the five moments and through the whole drive (both hands) and on the carry (one hand), the order of the hands,
                                                          the ball on the face at the contact, and the planted faults, which must fail -> cast/proof/cricket_kid/bat_check.json
    python sz/ours/tools/bat_lib.py sheet                 bat_views.jpg, bat_action.jpg, bat_strip.jpg, bat_carry.jpg, bat_fists.jpg, bat_pair.jpg -> cast/proof/cricket_kid/
Renders and checks take turns with every other session: run it through shorts-bot-local/tools/render_turn.sh.
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cast_lib
from cast_lib import OURS, WS, need, run, stills, tile

SLUG = "ex-bat"
PAGE, FIX, PROOF, QC = f"episodes/{SLUG}/index.html", OURS / "tests" / "bat_fixture", cast_lib.PROOF / "cricket_kid", WS / "qc" / SLUG
F = 1 / 30
MOMENTS = {"stance": 82 * F, "tap": 97 * F, "top of the backlift": 129 * F, "contact": 142 * F, "follow-through": 160 * F}   # frames of tests/bat_fixture/film.js (its K)
STRIP = [20, 54, 82, 97, 112, 127, 136, 139, 140, 141, 142, 143, 144, 145, 147, 149, 152, 186]


def bench() -> None:
    ep = WS / "episodes" / SLUG
    if not (ep / "main.js").exists():
        need(run("node", "tools/new-episode.mjs", SLUG, "--with", "sets/town_kit.js,props/bicycle.js,cast/costumes_civil.js,cast/costumes_military.js"))
    need(run("node", "tools/new-episode.mjs", SLUG, "--add", "sets/town_kit.js,props/bicycle.js"))
    need(run("node", "../ours/tools/add-ours.mjs", SLUG, "--force"))
    for f in FIX.iterdir():
        if f.suffix in (".js", ".json"):
            shutil.copy2(f, ep / f.name)


JUDGE = cast_lib.PROOF / "props" / "cricket_bat"


def sha() -> str:
    """The stamp of the bat's proof: the bat, how it is played, the fixture, the boy and the shared kit."""
    p, c = cast_lib.own_prop("cricket_bat").parent, cast_lib.CAST
    return cast_lib.bytes_sha(p / "cricket_bat.js", p / "cricket_bat_play.js", FIX / "film.js", FIX / "gully.js", FIX / "timeline.json", c / "in_cricket.js", c / "in_kit.js")


def judge_views() -> None:
    """The two sheets the judge reads by name."""
    shutil.copy2(PROOF / "bat_views.jpg", JUDGE / "rough_views.jpg")
    shutil.copy2(PROOF / "bat_strip.jpg", JUDGE / "mid_strip.jpg")


def at(times) -> str:
    return ",".join(f"{t:.4f}" for t in times)


def shots(q: str, times: list[float], tag: str) -> list[Path]:
    return stills(SLUG, q, at(times), QC / tag, timeout=3600)


def measure(q: str, times: list[float], hands: int, tag: str) -> dict:
    out = QC / f"{tag}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    rc, log = run("node", "../ours/tools/hand_measure.mjs", PAGE, "--q", f"s=.25&nocap=1&{q}", "--t", at(times), "--json", out.relative_to(WS).as_posix(), "--hands", str(hands), timeout=3600)
    if not out.exists() or (rc and "HAND MEASURE" not in log):
        raise SystemExit(log[-2000:])
    grips = json.loads(out.read_text(encoding="utf-8"))["grips"]
    return {"ok": rc == 0, "lines": [ln for ln in log.splitlines() if ln.startswith(("ok", "FAIL", "HAND"))], "grips": grips}


def order(grips: list[dict]) -> list[str]:
    """A right-hander: at every moment the left hand is the one nearer the free end of the handle."""
    bad = []
    for t in sorted({g["t"] for g in grips}):
        a = {g["hand"]: g["along"] for g in grips if g["t"] == t}
        if not ("L" in a and "R" in a and a["L"] < a["R"]):
            bad.append(f"{t:.2f} s: left at {a.get('L')}, right at {a.get('R')} of the handle (left must be nearer its end)")
    return bad


def staged(q: str, tag: str) -> dict:
    sj = QC / f"{tag}.json"
    rc, log = run("node", "../ours/tools/stagecheck.mjs", PAGE, "--q", f"s=.25&{q}", "--fps", "30", "--json", sj.relative_to(WS).as_posix(), timeout=3600)
    return {"ok": rc == 0 and "STAGECHECK: pass" in log, "lines": [ln[:300] for ln in log.splitlines() if ln.startswith(("FAIL", "STAGECHECK", "note", "Page"))]}


def fists_in_sight() -> dict:
    """No handle in front of the fingers, seen from the film's camera (tests/bat_fixture/sight.mjs, no render)."""
    _, out = cast_lib.run("node", "../ours/tests/bat_fixture/sight.mjs", f"episodes/{SLUG}")
    return json.loads(out.strip().splitlines()[-1])


def ball_in_front(*extra: str) -> dict:
    """The ball never inside or behind the blade, and no jump of the swing at the hit (tests/bat_fixture/ball.mjs, no render)."""
    _, out = cast_lib.run("node", "../ours/tests/bat_fixture/ball.mjs", f"episodes/{SLUG}", *extra)
    return json.loads([ln for ln in out.splitlines() if ln.startswith("{")][-1])


def check() -> int:
    bench()
    t = list(MOMENTS.values())
    res = {"moments": {k: round(v, 3) for k, v in MOMENTS.items()}, "stagecheck": staged("act=drive", "stage"), "hands": measure("act=drive", t, 2, "hands"), "carry": measure("act=drive", [.3, .7, 1.1, 1.5], 1, "carry")}
    res["whole"] = measure("act=drive", [n * F for n in range(80, 187, 3)], 2, "whole")   # from the stance to the held finish, every third frame
    res["order"] = order(res["hands"]["grips"] + res["whole"]["grips"])
    plants = {"gap": measure("act=drive&bad=gap", t, 2, "plant_gap"), "swap": measure("act=drive&bad=swap", t, 2, "plant_swap")}
    res["planted"] = {"gap": {"caught": not plants["gap"]["ok"], "lines": plants["gap"]["lines"]}, "swap": {"caught": bool(order(plants["swap"]["grips"])), "lines": order(plants["swap"]["grips"])}}
    res["ball"], slow = ball_in_front(), ball_in_front("--plant")
    res["sight"] = fists_in_sight()
    res["planted"]["slow ball"] = {"caught": not slow["ok"], "lines": slow["lines"]}
    ok = res["stagecheck"]["ok"] and res["hands"]["ok"] and res["carry"]["ok"] and res["whole"]["ok"] and res["ball"]["ok"] and res["sight"]["ok"] and not res["order"] and all(p["caught"] for p in res["planted"].values())
    res["ok"] = ok
    res["whole"] = {**{k: max(g[k] for g in res["whole"]["grips"]) for k in ("gap_mm", "axis_deg", "wrist_deg", "poke")}, "ok": res["whole"]["ok"], "lines": [x for x in res["whole"]["lines"] if not x.startswith("ok")], "grips": len(res["whole"]["grips"])}
    PROOF.mkdir(parents=True, exist_ok=True)
    (PROOF / "bat_check.json").write_text(json.dumps(res, indent=1) + "\n", encoding="utf-8")
    print(f"whole drive: {'ok' if res['whole']['ok'] else 'FAIL'}", *[x for x in res["whole"]["lines"] if not x.startswith("ok")], sep="\n  ")
    for part in ("stagecheck", "hands", "carry", "ball", "sight"):
        print(f"{part}: {'ok' if res[part]['ok'] else 'FAIL'}", *res[part]["lines"], sep="\n  ")
    print("order:", res["order"] or "left above right at every moment")
    for k, p in res["planted"].items():
        print(f"planted {k}: {'caught' if p['caught'] else 'NOT CAUGHT'}", *p["lines"][:3], sep="\n  ")
    print(f"BAT CHECK: {'pass' if ok else 'FAIL'}")
    return 0 if ok else 1


def number(f: Path, frames: list[int], cols: int) -> None:
    """The film frame (30 a second) in the corner of every cell: neighbours of a fast swing must not be read as pictures of a slow one."""
    from PIL import Image, ImageDraw, ImageFont

    im = Image.open(f).convert("RGB")
    d, w, h = ImageDraw.Draw(im), im.width // cols, im.height // -(-len(frames) // cols)
    for i, n in enumerate(frames):
        x, y, text = i % cols * w, i // cols * h, f"frame {n}" + (" HIT" if n == round(MOMENTS["contact"] / F) else "")
        d.rectangle((x, y, x + 18 + 13 * len(text), y + 34), fill="#1d1722")
        d.text((x + 9, y + 5), text, fill="#ffffff", font=ImageFont.load_default(size=22))
    im.save(f, quality=90)


def sheet(which: list[str]) -> None:
    bench()
    full = "s=1&nocap=1"
    want = lambda k: not which or k in which
    whole, two = (.0, .16, 1, .86), [MOMENTS["stance"], MOMENTS["contact"], MOMENTS["follow-through"]]
    if want("views"):   # stance and drive from three angles
        tile([[(f, whole, 560) for f in shots(f"{full}&bg=studio&view={v}", two, f"v_{v}")] for v in ("front", "three", "bowler")], PROOF / "bat_views.jpg")
    if want("strip"):
        st = shots(full, [n * F for n in STRIP], "strip")
        tile([[(f, (0, .1, 1, .9), 330) for f in st[i:i + 6]] for i in range(0, len(st), 6)], PROOF / "bat_strip.jpg")
        number(PROOF / "bat_strip.jpg", STRIP, 6)
    if want("carry"):
        st = shots(f"{full}&act=carry&bg=studio", [i * .6 / .74 / 8 for i in range(8)], "carry_v")
        tile([[(f, (.05, .2, .95, .84), 420) for f in st[i:i + 4]] for i in (0, 4)], PROOF / "bat_carry.jpg")
    if want("fists"):
        st = shots(f"{full}&view=fists", [54 * F, 72 * F, *MOMENTS.values(), 145 * F], "fists_v")
        tile([[(f, (0, .22, 1, .78), 540) for f in st[i:i + 4]] for i in (0, 4)], PROOF / "bat_fists.jpg")
        # the same close views one by one for the judge (cast_round.py bat-judge)
        crops = JUDGE / "grips"
        shutil.rmtree(crops, ignore_errors=True)
        crops.mkdir(parents=True)
        rows = []
        for i, (f, (moment, hands)) in enumerate(zip(st, [(m, h) for _, m, h in sorted([(54 * F, "carried at the side while walking", "right hand"), (72 * F, "both hands taking their stance grip", "both hands"), *((t, m, "both hands") for m, t in MOMENTS.items()), (145 * F, "just after the contact", "both hands")])], strict=True)):   # the stills come in the order of time
            out = tile([[(f, (0, .22, 1, .78), 720)]], crops / f"g{i:02d}.jpg", 90)
            rows.append({"file": out.relative_to(cast_lib.ROOT).as_posix(), "t": float(f.stem[1:]), "prop": "cricket bat", "moment": moment, "hands": f"cricket_batter {hands}"})
        checked = json.loads((PROOF / "bat_check.json").read_text(encoding="utf-8"))
        (JUDGE / "grips.json").write_text(json.dumps({"who": "cricket_batter", "prop": "cricket_bat", "stagecheck_pass": checked["ok"], "stagecheck": checked["stagecheck"]["lines"], "sha": sha(), "grips": rows}, indent=1) + "\n", encoding="utf-8")
    if want("pair"):
        tile([[(f, (0, .28, 1, .72), 1080) for f in shots(f"{full}&act=pair", [.5], "pair")]], PROOF / "bat_pair.jpg")


def main(argv: list[str]) -> int:
    if argv[:1] == ["bench"]:
        bench()
        return 0
    if argv[:1] == ["check"]:
        return check()
    if argv[:1] == ["sheet"]:
        sheet(argv[1:])
        if not argv[1:]:
            judge_views()
        return 0
    if argv[:1] == ["stills"] and len(argv) == 4:
        bench()
        st = shots(argv[1], [float(x) for x in argv[2].split(",")], argv[3])
        n = max(1, min(6, len(st)))
        print(tile([[(f, (0, .05, 1, .95), 420) for f in st[i:i + n]] for i in range(0, len(st), n)], QC / f"{argv[3]}.jpg"))
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
