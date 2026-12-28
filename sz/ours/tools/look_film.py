"""The look film: one proven action filmed by a LOOK PLAN, and the proof of every option of the look library (1f4).

  python sz/ours/tools/look_film.py prove [axis[:option] ...]   every option (or the named ones) on the base look, with stagecheck --strict (the hand and
                                                                staging rules of free work); writes sz/ws/qc/look-film/proof.json
  python sz/ours/tools/look_film.py frames [light ...]         the look frame (style anchor) of every light, checked with the pack's lookcheck
  python sz/ours/tools/look_film.py merge <dir>                 proofs and look frames of shards made on GitHub (test-freellm.yml films) -> this workspace
  python sz/ours/tools/look_film.py record                      the passes go into look_library.json as each option's `worked` run, then LOOK_LIBRARY.md is written
  python sz/ours/tools/look_film.py run <slug> camera=arc_left light=lantern_night ... [--still=1,4,7] [--nocheck]   one combination

Run from anywhere; needs sz/ws (bash sz/ours/setup_ws.sh). An option that fails is not in the library: fix its numbers or take it out.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
OURS, WS = ROOT / "sz" / "ours", ROOT / "sz" / "ws"
LIB = OURS / "look_library.json"
FILM = OURS / "tests" / "look_film" / "film.js"
BASE = {"camera": "arc_right", "framing": "high_view", "light": "day_kitchen", "motion": "calm_sure", "pacing": "steady"}
# one scene per staging of lib/stagings.js, for its proof: the smallest cast it plays with (the handover plays the look film's own)
STAGES = {
    "climb": ({"thing": "empty barrel", "cast": ["engineer"]}, "country_day", [("l1", "A man climbs a ladder up the stacked barrels.", ["engineer", "barrels"]), ("l2", "Rung by rung he comes nearer to the top.", ["engineer", "ladder"]), ("l3", "The barrel under his feet begins to rock.", ["empty barrel", "engineer"]), ("l4", "A full one would never move: it is empty.", ["empty barrel", "engineer"])]),
    "alone": ({"thing": "candy bar", "cast": ["engineer"]}, "work_lamp", [("l1", "A man stands and watches the radar set hum.", ["engineer", "radar set"]), ("l2", "He feels something soft inside his coat pocket.", ["engineer", "candy bar"]), ("l3", "The candy bar he brought has melted right through.", ["candy bar", "engineer"]), ("l4", "Only the radar tube beside him was warm.", ["radar tube", "engineer"])]),
    "file": ({"thing": "captain", "cast": ["officer_navy", "soldier_tache/prussian", "recruit/prussian", "soldier_stout/prussian"], "names": ["captain", "soldier", "soldier", "soldier"]}, "gold_square",
             [("l1", "The captain sends his soldiers through the door.", ["captain", "door"]), ("l2", "In step they march into the town hall.", ["soldier", "town hall"]),
              ("l3", "One after another they file in past him.", ["soldier", "captain"]), ("l4", "Nobody asks the captain who he really is.", ["captain"])]),
    "chain": ({"thing": "silk bag", "cast": ["tycoon", "driver_quiet", "granny"]}, "day_kitchen", [("l1", "The merchant lifts a silk bag from his tin.", ["tycoon", "tin"]), ("l2", "From hand to hand the silk bag travels on.", ["silk bag", "driver_quiet"]), ("l3", "The buyer takes it over to her own teapot.", ["granny", "silk bag"]), ("l4", "In goes the whole bag, and nobody opened it.", ["teapot", "silk bag"])]),
    "finds_first": ({"thing": "parcel", "cast": ["gent_flatcap"]}, "gold_square", [("l1", "A small dog trots up to a parcel.", ["dog", "parcel"]), ("l2", "It sniffs while its owner looks the other way.", ["dog", "gent_flatcap"]), ("l3", "Only now the man comes over to see.", ["gent_flatcap", "parcel"]), ("l4", "He bends down and looks at the wrapped parcel.", ["parcel", "gent_flatcap"])]),
}
WPM = 245
LINES = [("l1", "The porter lifted the hand lamp off the crate.", ["hero", "hand lamp"]), ("l2", "He passed it to the fireman beside him.", ["fireman", "hand lamp"]),
         ("l3", "The fireman stood it on the second crate.", ["crate 2", "hand lamp"]), ("l4", "Nobody had looked inside the hand lamp.", ["hand lamp", "fireman"])]


def timeline(lines: list, lead: float = .25, tail: float = .45, wpm: float = WPM) -> dict:
    """An estimated word timeline (picture only): one slot per word, a breath between the lines."""
    step, t, words = 60 / wpm, lead, []
    for lid, text, *_ in lines:
        for w in text.split():
            words.append({"i": len(words), "w": w, "t0": round(t, 3), "t1": round(t + step * .9, 3), "line": lid})
            t += step
        t += .12
    end = words[-1]["t1"]
    return {"dur": round(end, 3), "film_dur": round(end + tail, 2), "estimated": True, "lines": [{"id": i, "text": x} for i, x, *_ in lines], "words": words}


def resolve(look: dict) -> dict:
    """{axis: option id} -> the plan the film reads (the library's own numbers)."""
    lib = json.loads(LIB.read_text(encoding="utf-8"))
    return {ax: {"id": look[ax], "what": lib[ax][look[ax]]["what"], "p": lib[ax][look[ax]]["p"]} for ax in [*lib["axes"], "staging"] if look.get(ax)}


MODULES = ["sets/kitchen.js", "sets/fort_office.js", "sets/lab.js", "sets/barn.js", "sets/winter_farm.js", "sets/factory_yard.js", "sets/harbour.js", "sets/sea.js", "sets/desert_cave.js", "sets/desert_flora.js",
           "sets/desert_cave_layout.js", "sets/lab_kit.js", "sets/town_kit.js", "sets/town_square_demo.js", "props/guard_post.js"]


def setup(slug: str, look: dict, scene: dict | None = None, lines: list | None = None, meta: dict | None = None) -> Path:
    """episodes/<slug> with the look film, its lines, timeline, scene and plan."""
    ep, lines = WS / "episodes" / slug, lines or LINES
    if not (ep / "main.js").exists():
        subprocess.run(["node", "tools/new-episode.mjs", slug, "--with", ",".join(MODULES)], cwd=WS, check=True, capture_output=True)
    subprocess.run(["node", "../ours/tools/add-ours.mjs", slug, "--force"], cwd=WS, check=True, capture_output=True)
    shutil.copy(FILM, ep / "film.js")
    (ep / "look").mkdir(exist_ok=True)
    w = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    w(ep / "look" / "plan.json", resolve(look))
    w(ep / "lib" / "scene.json", scene or {"cast": ["hero", "fireman"], "prop": "lamp", "mirror": False})
    w(ep / "timeline.json", timeline(lines))
    name = (scene or {}).get("thing") or {"lamp": "hand lamp", "cashbox": "cash box"}.get((scene or {}).get("prop", "lamp"), (scene or {}).get("prop", "lamp"))
    w(ep / "lines.json", {"lines": [{"id": i, "text": t, "shows": s} for i, t, s in lines], "plant": {"line": "l1", "object": name}, "payoff": {"line": lines[-1][0], "object": name}, "models": [], **(meta or {})})
    return ep


def check(slug: str, scale: str = ".25") -> dict:
    """stagecheck --strict on the film -> {ok, findings, secs}."""
    qc, t = WS / "qc" / slug, time.time()
    qc.mkdir(parents=True, exist_ok=True)
    r = node(["../ours/tools/stagecheck.mjs", f"episodes/{slug}/index.html", "--q", f"s={scale}", "--strict", "--json", f"qc/{slug}/stagecheck.json"])
    out = r.stdout + r.stderr
    (qc / "stagecheck.log").write_text(out, encoding="utf-8")
    fails = re.findall(r"^FAIL (.*)$", out, re.MULTILINE)
    fails = fails or ([] if r.returncode == 0 and "STAGECHECK: pass" in out else [out.strip()[-300:]])
    for cmd, bad in ((["tools/framecheck.mjs", f"episodes/{slug}/index.html"], "a frame is badly framed"), (["--import", "../ours/tools/undrawn.mjs", "tools/render.mjs", f"episodes/{slug}/index.html", "--q", f"s={scale}", "--camcheck", "--strict"], "frame barely changes")):
        r, tool = node(cmd), next(Path(x) for x in cmd if x.startswith("tools/"))   # the two camera checks of the animatic stage
        out = r.stdout + r.stderr
        (qc / f"{tool.stem}.log").write_text(out, encoding="utf-8")   # the camera check runs in render.mjs: render.log
        hit = next((x for x in out.splitlines() if "barely changes" in x), None)
        if r.returncode or hit:
            fails.append(f"{tool.name}{' camcheck' if '--camcheck' in cmd else ''}: {(hit or out.strip().splitlines()[-1] if out.strip() else bad)[:230]}")
    return {"ok": not fails, "findings": fails, "secs": round(time.time() - t)}


def node(args: list[str], tries: int = 4) -> subprocess.CompletedProcess:
    """A workspace tool; a page that did not get READY in time (a busy PC) is tried again."""
    for n in range(tries):
        r = subprocess.run(["node", *args], check=False, cwd=WS, capture_output=True, text=True, encoding="utf-8", errors="replace")
        out = r.stdout + r.stderr
        if "timeout waiting for READY" not in out or "SyntaxError" in out or n == tries - 1:      # broken code is never late
            break
    return r


def stills(slug: str, times: str, scale: str = ".5", sub: str = "look") -> None:
    r = node(["tools/render.mjs", f"episodes/{slug}/index.html", "--q", f"s={scale}", "--stills", times, "--dir", f"qc/{slug}/{sub}"])
    if r.returncode:
        raise RuntimeError(f"stills of {slug}: {(r.stdout + r.stderr)[-400:]}")


def prove(names: list[str]) -> int:
    lib = json.loads(LIB.read_text(encoding="utf-8"))
    todo = [(ax, o) for ax in [*lib["axes"], "staging"] for o in lib[ax] if not names or ax in names or f"{ax}:{o}" in names]
    pf = WS / "qc" / "look-film" / "proof.json"
    pf.parent.mkdir(parents=True, exist_ok=True)
    proof, bad = json.loads(pf.read_text(encoding="utf-8")) if pf.exists() else {}, 0
    for ax, o in todo:
        look = dict(BASE, **{ax: o})
        if o in ("long_lens", "low_hero"):
            look["light"] = "country_day"          # the library's "never": these two are outdoor framings
        if o.startswith("crane"):
            look["framing"] = "eye_normal"         # a crane starts or ends at the eyes
        if o == "grey_harbour":
            look["framing"] = "high_view"          # at eye height the picture is mostly colourless sky (lookcheck): the library keeps this light above the eyes
        scene, light, lines = STAGES.get(o, (None, None, None)) if ax == "staging" else (None, None, None)
        if light:
            look["light"] = light
        setup("look-film", look, scene, lines)
        r = check("look-film")
        proof[f"{ax}:{o}"] = {"look": look, **r}
        pf.write_text(json.dumps(proof, indent=1), encoding="utf-8")
        bad += not r["ok"]
        print("ok  " if r["ok"] else "FAIL", f"{ax}:{o}", f"{r['secs']}s", *[x[:170] for x in r["findings"][:4]], sep=" | ", flush=True)
    return 1 if bad else 0


VIEWS = {"high": ("high_view", "wide_close"), "level": ("eye_normal", "long_lens"), "low": ("low_hero", "low_hero")}     # the two framings each anchor is filmed in (pipeline/look.py ANCHOR_VIEW)


def frames(names: list[str]) -> int:
    """The look frames (sz/ours/look_frames/<light>.<view>.jpg): the style anchor of every film planned in that light and camera height (how much sky or floor is in the picture decides its
    brightness). Two framings, moves and casts each; all stills together must pass the pack's lookcheck, and the still that fits both films best is the anchor: a film may be 20 %
    brighter or darker than it. names: light or light.view."""
    lib, bad = json.loads(LIB.read_text(encoding="utf-8")), 0
    (OURS / "look_frames").mkdir(exist_ok=True)
    never = lambda light, fr: any(light in c.get("light", []) and fr in c.get("framing", []) for c in lib["never"])
    for light in lib["light"]:
        for view, pair in VIEWS.items():
            if never(light, pair[0]) or (names and light not in names and f"{light}.{view}" not in names):
                continue
            out = WS / "qc" / "look-film" / "frame"
            shutil.rmtree(out, ignore_errors=True)
            second = pair[0] if never(light, pair[1]) else pair[1]
            for n, (fr, cam, scene) in enumerate(((pair[0], "push_in", None), (second, "pull_reveal", {"cast": ["engineer", "guard"], "prop": "bucket", "mirror": False}))):
                setup("look-film", dict(BASE, light=light, framing=fr, camera=cam), scene)
                stills("look-film", "1.3,2.3,3.5,4.4,5.3,6.2,7.3,8.4,9.4", ".5&nocap=1", f"frame/{n}")
            st = [p.relative_to(WS).as_posix() for p in sorted(out.glob("*/t*.jpg"))]
            r = node(["tools/lookcheck.mjs", *st])
            num = [[float(x) for x in m] for m in re.findall(r"jpg\s+median ([\d.]+) p95 ([\d.]+) clipped [\d.]+% sat ([\d.]+) local ([\d.]+)", r.stdout)]
            med = [x[0] for x in num]
            print("ok  " if r.returncode == 0 else "FAIL", f"{light}.{view}", "medians", med, next((x for x in r.stdout.splitlines() if x.startswith("MEAN")), ""), flush=True)
            bad += r.returncode != 0
            if r.returncode == 0:
                films = [[sum(c) / len(c) for c in zip(*num[k:k + 9])] for k in (0, 9)]      # lookcheck compares a film's mean with its anchor: the still both films fit best
                use = lambda f, x: max(abs(f[0] / x[0] - 1) / 0.2, (1 - f[1] / x[1]) / 0.15, (1 - f[2] / x[2]) / 0.2, (f[2] / x[2] - 1) / 0.25, (1 - f[3] / x[3]) / 0.3)      # lookcheck.mjs's own limits
                far = [max(use(f, x) for f in films) for x in num]
                pick = far.index(min(far))
                print(f"     anchor still {pick}, the two films use {min(far) * 100:.0f} % of the allowed distance", flush=True)
                shutil.copy(WS / st[pick], OURS / "look_frames" / f"{light}.{view}.jpg")
    return 1 if bad else 0


def record(names: list[str]) -> int:
    """proof.json -> the library's `worked` runs (the worked example of every option, or only of the named <axis>:<option>) and LOOK_LIBRARY.md. An option whose last run failed stops it."""
    lib, proof = json.loads(LIB.read_text(encoding="utf-8")), json.loads((WS / "qc" / "look-film" / "proof.json").read_text(encoding="utf-8"))
    bad = [f"{ax}:{o}" for ax in [*lib["axes"], "staging"] for o in lib[ax] if (not names or f"{ax}:{o}" in names) and not proof.get(f"{ax}:{o}", {}).get("ok")]
    if bad:
        print("not proven:", ", ".join(bad))
        return 1
    for ax in [*lib["axes"], "staging"]:
        for o, v in lib[ax].items():
            if names and f"{ax}:{o}" not in names:
                continue
            look = proof[f"{ax}:{o}"]["look"]
            v["worked"] = {"look": look, "checks": "stagecheck --strict, framecheck, camcheck --strict", "run": "python sz/ours/tools/look_film.py run look-demo " + " ".join(f"{k}={x}" for k, x in look.items() if x != BASE.get(k))}
    LIB.write_text(json.dumps(lib, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (OURS / "LOOK_LIBRARY.md").write_text(markdown(lib), encoding="utf-8")
    print(f"{sum(len(lib[ax]) for ax in lib['axes'])} options recorded")
    return 0


def markdown(lib: dict) -> str:
    out = ["# LOOK LIBRARY: every film gets its own look", "", "<!-- written by sz/ours/tools/look_film.py record from look_library.json; do not edit by hand -->", "",
           "Free-model films read alike because each of them is filmed the safe way. Measured on the films of 1-8 December 2026 (1f4 report): the camera stands square in front in 36 % of",
           "the free films' shots against 8 % of Claude's, holds or barely drifts 63 % of the time against 48 %, with 18 camera keys a film against 27; nine moves in ten are the same arc.",
           "(Their spread from film to film is NOT smaller than Claude's: the sameness is the default inside every film.) The cure is choice, not looser rules: every option here passed",
           "`stagecheck --strict` (the hand and staging rules of free work), `framecheck` and `render --camcheck --strict` (heads at most 18 %, nobody seen from behind, no locked-off second, a push",
           "in the first second) on the look film, so a model may take any of them without risking the hands. Every light also passed the pack's `lookcheck`.", "",
           "## How a film gets its look", "",
           "1. **LOOK PLAN** (`python -m pipeline.look plan <episode>`; `director.run_step` does it by itself for free work): code reads the script's `mood` and `niche`, ranks the options,",
           "   leaves out what the last 10 films used (`sz/ours/look_history.json`) and writes three looks. A model may choose one of the three by number; it never invents a number.",
           "   The plan is `<episode>/look/plan.json`. A free film shares at most 2 of the 5 axes with any of the last 10, a Claude film at most 3, and no film repeats a whole combination.",
           "   A light (with its place) rests for three films, a camera move for two.",
           "   Its **staging** (who stands where, who moves, what the hands do: `sz/ours/lib/stagings.js`) comes from the script's own words: an option is offered only when the script says",
           "   everything it needs, and it rests for three films. When nothing else tells the story, the plan says so (`only`) and the staging may come again.",
           "   Its style anchor is the proven look frame of that light and camera height: `sz_rules.py <episode> look-auto --anchor look_frames/<light>.<high|level|low>.jpg`.",
           "2. **Film it** with `sz/ours/lib/look.js`: `place(ctx, light)`, `camera(plan, place, …)`, `body(plan)`, `clock(plan, dur, beats)`. The look film",
           "   (`sz/ours/tests/look_film/film.js`) is the worked use of all four.",
           "3. **NOVELTY GATE** (`director.look_evidence`): at the look step the plan, at the rough step the measured film (camera path, light, motion, framing, pacing) is compared with the",
           "   last 10 films. Too close = a fix that names the axes to change (`plan --again`). It never loosens a hand, staging or quality rule. Free work must stay further apart.",
           "   The staging is measured as well (people, animals, how far apart, how high, how far they go, how often the thing changes hands) and is a rule of its own: it is not part of the",
           "   distance of the other axes, so a new staging never makes up for a light or a camera that is too close.",
           "4. A final that passes goes into the history.", "", "## What each category may take", "", "| category | camera | framing | light | motion | pacing |", "|---|---|---|---|---|---|"]
    for n, c in lib["categories"].items():
        out.append(f"| {n} | " + " | ".join(", ".join(c[ax]) for ax in lib["axes"]) + " |")
    out += ["", "Never together: " + "; ".join(" with ".join(f"{ax} {'/'.join(v)}" for ax, v in r.items()) for r in lib["never"]) + " (no room for that camera indoors; a low camera that cranes is no low camera)."]
    for ax, title in (("camera", "Camera moves"), ("framing", "Lens and framing"), ("light", "Light and place"), ("motion", "How people move"), ("pacing", "Pacing"), ("staging", "Staging")):
        out += ["", f"## {title}", "", "| option | what it is | taken from | moods | worked run |", "|---|---|---|---|---|"]
        for o, v in lib[ax].items():
            w = {k: x for k, x in v["worked"]["look"].items() if x != BASE.get(k)}
            out.append(f"| `{o}`{' (off: ' + v['off'] + ')' if v.get('off') else ''} | {v['what']} | {v['from']} | {', '.join(v['moods'])} | {', '.join(f'{k}={x}' for k, x in w.items()) or 'the base look'} |")
    out += ["", "A staging needs these words in the script: " + "; ".join(f"`{o}` " + (" and ".join("one of " + "/".join(n.split()) for n in v["needs"]) or "nothing") for o, v in lib["staging"].items()) + "."]
    out += ["", "Base look of the worked runs: " + ", ".join(f"{k}={x}" for k, x in BASE.items()) + ". Re-run one: `python sz/ours/tools/look_film.py run look-demo <what is in the last column>`.", "",
            "## Adding an option", "", "Add it to `look_library.json` with numbers (`p`), its source (`from`) and moods, name it in the categories, then `look_film.py prove <axis>:<option>` and `look_film.py record`.",
            "An option that fails one of the three checks does not go in: fix its numbers or leave it out. A new light also needs `look_film.py frames <light>`.", "",
            "One move lasts up to about 11 s. A longer film is a chain of shots: each shot takes the plan's move again from its own start, or one sentence's own action; the light stays.", ""]
    return "\n".join(out)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "merge":          # proof.json files and look frames of shards made elsewhere (test-freellm.yml)
        pf = WS / "qc" / "look-film" / "proof.json"
        pf.parent.mkdir(parents=True, exist_ok=True)
        proof = {}
        for x in sorted(Path(a[1]).rglob("proof.json")):
            proof.update(json.loads(x.read_text(encoding="utf-8")))
        pf.write_text(json.dumps(proof, indent=1), encoding="utf-8")
        for x in Path(a[1]).rglob("look_frames/*.jpg"):
            shutil.copy(x, OURS / "look_frames" / x.name)
        print(len(proof), "proofs,", sum(v["ok"] for v in proof.values()), "ok;", len(list((OURS / "look_frames").glob("*.jpg"))), "look frames")
        sys.exit(0)
    if a and a[0] == "frames":
        sys.exit(frames(a[1:]))
    if a and a[0] == "record":
        sys.exit(record(a[1:]))
    if a and a[0] == "prove":
        sys.exit(prove(a[1:]))
    if len(a) > 1 and a[0] == "run":
        pick = dict(x.split("=") for x in a[2:] if "=" in x and not x.startswith("--"))
        scene, _, lines = STAGES.get(pick.get("staging"), (None, None, None))
        setup(a[1], dict(BASE, **pick), scene, lines)
        s = next((x.split("=")[1] for x in a[2:] if x.startswith("--still=")), None)
        if s:
            stills(a[1], s)
        if "--nocheck" not in a:
            print(json.dumps(check(a[1]), indent=1))
        sys.exit(0)
    print(__doc__)
    sys.exit(2)
