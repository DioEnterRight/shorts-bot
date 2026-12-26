#!/usr/bin/env python3
"""The strict gate over cast_lib's judge calls (renders come from cast_lib.py as before).

    python sz/ours/tools/cast_round.py judge <id> <rough|mid|final>
    python sz/ours/tools/cast_round.py prop-judge <prop>
    python sz/ours/tools/cast_round.py bat-judge                     the two-hand bat grip (its proof: bat_lib.py)
    python sz/ours/tools/cast_round.py measure <id> [--prop p]       hand_measure on the cast fixture -> <item's proof>/hand_measure.json
    python sz/ours/tools/cast_round.py measure-prop <p> [--who id]   the same for a hand prop (default holder: kurta)
    python sz/ours/tools/cast_round.py prop-sheets <p> [--who id]    the pictures of a prop with its own file (cast_lib.py prop does those of in_props.js)
    python sz/ours/tools/cast_round.py status                        one line per character and prop

Strict pass = no failed machine row, every grip crop "ok", the judge's own verdict "pass", no finding above "note", and the director did not object.
A stage is judged only when the newest verdict of every earlier stage is a strict pass on the current files. rounds.json beside the item's proof
counts the judged rounds that did not pass strictly ("fix rounds"): at MAX_ROUNDS the item is judged no more. No answer from the judge = no round.
A character's mid and a prop are judged only with a passing hand_measure.json of the same person and prop, stamped with the bytes on disk now.
"""
from __future__ import annotations

import contextlib
import functools
import io
import json
import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cast_lib

director = cast_lib.director
HERE = Path(__file__).resolve().parent
HAND_FILE = "hand_measure.json"
OWN_PROP_FACTS: dict[str, str] = {   # hand props with a file of their own (props/<name>.js of the Hindi or the English library): name -> the facts the judge reads literally
    "key_ring": "A bunch of old keys on a steel ring, as a shopkeeper or caretaker in India carries: five keys, each of a different make, and a plain brass tag without lettering. "
                "The fist closes round the top of the ring, the keys hang under it and swing. Built 1.5x real size.",
    "topi_cap": "A white cotton topi (a boat-shaped cap) taken off the head and held in the hand by its back end, level, hollow, with a folded band. As big as the one the man wears. "
                "It is picked up from and set down on a small wooden stand on a crate (two pegs in front, two taller dowels behind). "
                "In the first picture the same man stands twice: with the cap on, and bare-headed with the cap in his hand.",
    "himachali_cap": "A flat wool Himachali cap with a woven patterned band across the front, taken off the head and held in the hand by its rim, hollow, lined. As big as the one the man wears. "
                     "In the first picture the same man stands twice: with the cap on, and bare-headed with the cap in his hand.",
    "farmer_hat": "A wide field hat woven from bamboo strips, taken off the head and held in the hand by its rim, hollow. As big as the one the farmer wears. "
                  "It is picked up from and set down on a small wooden stand on a crate: it leans, its low edge on the board between two pegs, its sides on the pins of two posts. "
                  "In the first picture the same man stands twice: with the hat on, and bare-headed with the hat in his hand.",
    "barber_scissors": "A pair of barber's scissors: two slim steel blades a little open, a brass screw, two finger rings lined in red, a small finger rest behind one ring. "
                       "Carried closed in the fist by the two shanks: the rings show behind the fist, the blades in front. Built 1.5x real size. "
                       "(In the test room a patch of window sun lies on the edge of the second crate; the shadow of the fist falls in it.)",
    "samosa_tongs": "A sweet seller's long steel tongs with one hot samosa held between the tips: a fat three-cornered pastry of golden crust. "
                    "The fist closes round the two arms, the samosa is in front of it. Set down, the samosa's foot stands on the crate. Built 1.5x real size.",
    "note_fold": "A small stack of nine plain play-money notes in three colours, folded once in the middle: a frame, waves and empty ovals, no number, no picture, no lettering. "
                 "The fist closes over the fold, the two halves hang down under it. Set down, the stack stands like a small tent. Built 1.5x real size.",
    "shop_slate": "A shop's blank writing slate: dark slate with old chalk dust in a worn brick-red wooden frame with an arched top, a hand slot under the arch, a fold-out leg behind and a stick of chalk on a "
                  "string. Nothing is written on it. The fist closes round the bar over the slot, the board hangs under it. Built 1.3x real size.",
}
OWN_PROP_VIEWS = {   # name -> (the demo's query, its stills) for rough_views.jpg
    "key_ring": ("m=props/key_ring", "0,1,2,7,8"),
    "topi_cap": ("m=props/in_hats&who=topi", "0,1,2,3,4"),
    "himachali_cap": ("m=props/in_hats&who=himachali", "0,1,2,3,4"),
    "farmer_hat": ("m=props/in_hats&who=farmer", "0,1,2,3,4"),
    "barber_scissors": ("m=props/barber_scissors", "0,1,2,3,4"),
    "samosa_tongs": ("m=props/samosa_tongs", "0,1,2,3,4"),
    "note_fold": ("m=props/note_fold", "0,1,2,3,4"),
    "shop_slate": ("m=props/shop_slate", "0,1,2,3,4"),
}
OWN_FILM = {"topi_cap": "hat_fixture/topi", "farmer_hat": "hat_fixture"}   # props filmed in a film of their own (sz/ours/tests/<folder>), not in the cast fixture
PROP_QUESTIONS = [   # the words of cast_lib.prop_judge
    "Is it at once readable as what the FACTS say? Name any part that is missing, floats, passes through another part or shows a hole.",
    "Is it the right size in the hand of the figure (a held prop is a little over real size)?",
    "Does the person take it, walk with it and set it down the way a person does, with nothing passing through the body or the crates?",
]


def blocks(f) -> bool:
    """Does this finding stop the item? The director's closed fields decide (judge_rules.sort_finding; what nobody can sort stops it too). An answer saved before
    these fields existed has no "about": it keeps the rule it was given under (only a note does not stop it)."""
    if isinstance(f, dict) and not f.get("about"):
        return str(f.get("severity", "blocking")).strip().lower() != "note"
    return director.judge_rules.sort_finding(f, asked=True) not in ("note", "ok")


def strict(record: dict | None, grip_ids: list[str] | tuple = ()) -> dict:
    """A director record (director_<stage>.json) -> {"verdict": "pass" | "fix", "reasons": [...]}."""
    record = record or {}
    answer, fixes = record.get("answer"), record.get("fixes") or []
    if not answer:
        return {"verdict": "fix", "reasons": ["judge: no answer"]}
    out = [f"machine: {f.get('kind')} {f.get('what', '')}" for f in fixes if str(f.get("kind", "")).startswith(("cast:", "stagecheck:"))]
    hands = answer.get("hands") or {}
    hands = hands if isinstance(hands, dict) else {"hands": hands}
    for gid in sorted({*grip_ids, *hands}):
        word = str(hands.get(gid, "missing")).strip().lower()
        if word != "ok":
            out.append(f"grip {gid}: {word}")
    out += [f"grip: {f.get('what', '')}" for f in fixes if str(f.get("kind", "")).startswith("hands:")]
    if record.get("stage") == "mid" and not record.get("grips"):
        out.append("grip: no grip crop was judged")
    raw = str(answer.get("verdict", "missing")).strip().lower()
    if raw != "pass":
        out.append(f"raw verdict: {raw}")
    findings = answer.get("findings") or []
    findings = findings if isinstance(findings, list) else [findings]
    out += [f"finding: {f.get('what', '') if isinstance(f, dict) else f}" for f in findings if blocks(f)]
    if not out and record.get("verdict") != "pass":   # raw "fixes", an earlier fix on the same images, no evidence: never looser than the director
        out.append(f"director: {record.get('verdict')}" + "".join(f"; {f.get('what', '')}" for f in fixes))
    return {"verdict": "fix" if out else "pass", "reasons": out}


def proof_dir(item: str, is_prop: bool) -> Path:
    return cast_lib.PROOF / "props" / item if is_prop else cast_lib.proof_of(item)


def stored(pf: Path, stage: str, sha: str) -> str:
    """The newest verdict of one stage as it counts now: "-" (never judged), "stale" (other files), "pass" or "fix"."""
    record = director.load_json(pf / f"director_{stage}.json")
    if not record:
        return "-"
    if record.get("sha") != sha:
        return "stale"
    rows = (director.load_json(pf / "grips.json") or {}).get("grips") or [] if stage == "mid" else []
    return strict(record, [g["id"] for g in director.grips_of({"grips": rows})])["verdict"]


def rounds(pf: Path) -> list[dict]:
    f = pf / "rounds.json"
    return json.loads(f.read_text(encoding="utf-8"))["rounds"] if f.exists() else []   # an unreadable count stops the tool, it never restarts at 0


def fix_rounds(pf: Path) -> int:
    return sum(r["verdict"] != "pass" for r in rounds(pf))


def prop_module(prop: str) -> Path:
    """The file a hand prop is built in: cast/in_props.js, or props/<prop>.js of its library (the fixture looks them up in that order)."""
    if prop in cast_lib.PROP_FACTS:
        return cast_lib.CAST / "in_props.js"
    f = cast_lib.own_prop(prop)
    if not f.is_file():
        raise SystemExit(f"{prop}: no such hand prop (neither in cast/in_props.js nor props/{prop}.js of a library)")
    return f


def film_of(prop: str) -> tuple[Path, ...]:
    """The film a hand prop is measured, sheeted and judged in: the cast fixture, or the prop's own (a hat is carried level and set down on a stand)."""
    if prop not in OWN_FILM:
        return cast_lib.FIXTURE
    return tuple(cast_lib.OURS / "tests" / OWN_FILM[prop] / f.name for f in cast_lib.FIXTURE)


@contextlib.contextmanager
def filmed(prop: str):
    """While this runs, cast_lib's grip episode carries the film of this prop. cast_lib.bench copies the cast fixture in every time, so the prop's own goes in after it."""
    if prop not in OWN_FILM:
        yield
        return
    real = cast_lib.bench

    def bench(slug: str) -> None:
        real(slug)
        if slug == cast_lib.GRIP:
            episode = cast_lib.WS / "episodes" / slug
            episode.mkdir(parents=True, exist_ok=True)
            for f in film_of(prop):
                shutil.copy2(f, episode / f.name)

    cast_lib.bench = bench
    try:
        yield
    finally:
        cast_lib.bench = real


def sources(module: Path) -> list[Path]:
    """A prop's own file and every file of ours it imports by a relative path: a thin wrapper must go stale when what it wraps changes.
    Only what the prop is built from: a demo's `await import(...)` of the whole cast is not (the holder's costume has its own place in hand_sha)."""
    found, todo = [], [module.resolve()]
    while todo:
        f = todo.pop(0)
        if f in found or not f.is_file() or not f.is_relative_to(cast_lib.OURS.resolve()):
            continue
        found.append(f)
        todo += [(f.parent / m).resolve() for m in re.findall(r"""\bfrom\s*['"](\.[^'"]+)['"]""", f.read_text(encoding="utf-8"))]
    return found


def prop_sha(name: str) -> str:
    """The stamp of a prop's verdict: the file(s) it is built in and the film it is shown in."""
    if name in cast_lib.PROP_FACTS:
        return cast_lib.bytes_sha(prop_module(name), *cast_lib.FIXTURE)
    return cast_lib.bytes_sha(*sources(prop_module(name)), *film_of(name))


def hand_sha(who: str, prop: str) -> str:
    """The stamp of a hand measurement: costume, shared kit, the prop's film, the prop, and the tool and its limits."""
    module = prop_module(prop)
    built = [module] if prop in cast_lib.PROP_FACTS else sources(module)
    return cast_lib.bytes_sha(cast_lib.source(cast_lib.lint_row(who)["file"]), cast_lib.kit_of(cast_lib.lint_row(who)["file"]), *film_of(prop), *built, HERE / "hand_measure.mjs", HERE / "hand_rules.mjs")


def hand_times(prop: str | None = None) -> list[float]:
    """When a hand must hold the prop, from its film's own keys (rest, take, set down): the take, two moments of the carry, the set-down."""
    film = film_of(prop)[0]
    keys = re.findall(r"\{ *t: *([\d.]+), *(rest|hand):", film.read_text(encoding="utf-8"))
    if [k for _, k in keys] != ["rest", "hand", "rest"]:
        raise SystemExit(f"{film.name}: its track keys are no longer rest, hand, rest: hand_times() in cast_round.py must follow it")
    take, down = float(keys[1][0]), float(keys[2][0])
    times = [round(t, 2) for t in (take, take + 1.0, take + 2.0, down - .3)]
    if times != sorted(set(times)):
        raise SystemExit(f"{film.name}: the carry from {take} to {down} s is too short for hand_times() in cast_round.py")
    return times


def rules_say(f: Path) -> tuple[int, str]:
    """tools/hand_rules.mjs on a stored measurement, so the verdict is by the limits as they are now, not by a stored word."""
    return cast_lib.run("node", str(HERE / "hand_rules.mjs"), str(f), cwd=HERE)


def measure(who: str, prop: str, pf: Path) -> bool:
    """hand_measure on the cast fixture at hand_times() -> pf/hand_measure.json with the stamp of the bytes it measured."""
    times = hand_times(prop)
    prop_module(prop)
    cast_lib.lint([])
    sha = hand_sha(who, prop)   # the bytes as they were when the run began
    with filmed(prop):
        cast_lib.bench(cast_lib.GRIP)
    raw = cast_lib.WS / "qc" / cast_lib.GRIP / f"{who}_{prop}_hand.json"
    raw.parent.mkdir(parents=True, exist_ok=True)
    for f in (raw, pf / HAND_FILE):   # exit 1 means a failed grip or a crash: only a file written by this run is a result
        f.unlink(missing_ok=True)
    rc, log = cast_lib.run("node", "../ours/tools/hand_measure.mjs", f"episodes/{cast_lib.GRIP}/index.html", "--q", f"s=.25&who={who}&prop={prop}",
                           "--t", ",".join(str(t) for t in times), "--json", str(raw), timeout=3600)
    print(log.strip()[-3000:])
    if not raw.exists():
        raise SystemExit(f"{who} with {prop}: hand_measure wrote no result (exit {rc})")
    pf.mkdir(parents=True, exist_ok=True)
    (pf / HAND_FILE).write_text(json.dumps({"who": who, "prop": prop, "sha": sha, "times": times, **json.loads(raw.read_text(encoding="utf-8"))}, indent=1) + "\n", encoding="utf-8")
    return rc == 0


def hand_gate(item: str, pf: Path, is_prop: bool) -> None:
    """Refuse the judge call unless this item's grip was measured, on these bytes, and passes."""
    crops = director.load_json(pf / "grips.json") or {}
    who, prop = (crops.get("who"), item) if is_prop else (item, crops.get("prop"))
    data = director.load_json(pf / HAND_FILE)
    again = f"run: cast_round.py {'measure-prop ' + item if is_prop else 'measure ' + item}"

    def no(why: str):
        raise SystemExit(f"{item}: judge refused, {why} ({again})")

    if not data:
        no(f"{HAND_FILE} is missing")
    if data.get("plant"):
        no(f"{HAND_FILE} is a planted-fault run ({data['plant']})")
    if not who or not prop or (crops.get("who"), crops.get("prop")) != (who, prop) or (data.get("who"), data.get("prop")) != (who, prop):
        no(f"{HAND_FILE} measured {data.get('who')} with {data.get('prop')}, the grip crops are of {crops.get('who')} with {crops.get('prop')}")
    cast_lib.lint([])
    if data.get("sha") != hand_sha(who, prop):
        no(f"{HAND_FILE} is stale: the costume, kit, fixture, prop or measure tool changed since")
    if not set(hand_times(prop)) <= {r.get("t") for r in [*data.get("grips", []), *data.get("missing", [])]}:
        no(f"{HAND_FILE} does not cover {hand_times(prop)} s")
    rc, log = rules_say(pf / HAND_FILE)
    if rc:
        no("the hand measure fails:\n" + "\n".join(ln for ln in log.splitlines() if ln.startswith(("FAIL", "HAND")))[-1500:] + "\n")


def own_prop_sheets(name: str, who: str) -> bool:
    """cast_lib.prop for a prop with its own file: the views of its own demo, then the cast fixture with a character (stagecheck, grip crops, strip)."""
    pf, (q, times) = proof_dir(name, True), OWN_PROP_VIEWS[name]
    prop_module(name)
    cast_lib.lint([])
    cast_lib.bench(cast_lib.BENCH)
    st = cast_lib.stills(cast_lib.BENCH, f"{q}&s=1", times, cast_lib.WS / "qc" / cast_lib.BENCH / f"prop_{name}")
    cast_lib.tile([[(f, (0, .1, 1, .9), 480) for f in st]], pf / "rough_views.jpg")
    with filmed(name):
        ok = cast_lib.grips(who, name, pf)
        strip = cast_lib.fixture(who, name, "s=1", cast_lib.PHASES, "strip")
    cast_lib.tile([[(f, (0, .12, 1, .86), 330) for f in strip[:6]], [(f, (0, .12, 1, .86), 330) for f in strip[6:]]], pf / "mid_strip.jpg")
    return ok


def own_prop_judge(name: str) -> dict:
    """cast_lib.prop_judge for a prop with its own file: its facts, its stamp."""
    pf = proof_dir(name, True)
    for f in ("rough_views.jpg", "mid_strip.jpg"):
        if not (pf / f).exists():
            raise SystemExit(f"{name}: judge refused, {f} is missing from its proof folder")
    return cast_lib.judge(name, "mid", pf=pf, questions=PROP_QUESTIONS, text=OWN_PROP_FACTS[name], sha=prop_sha(name))


BAT_FACTS = ("A boy off to street cricket (red cap worn back to front, sky-blue tee, navy shorts) with a real wooden street-cricket bat: long handle with a ribbed red rubber grip and blue binding, sloping "
             "shoulders, flat face, tape round the toe, scuffs, no lettering. A right-hander: left hand at the top of the handle, right hand close under it. He carries the bat in one hand, takes his stance, "
             "taps the ground, lifts the bat back, drives a taped tennis ball and holds the finish. The ball is bowled from the right, drags a short trail while it flies, meets the face and flies back to the right. "
             "The cells of the strip carry their film frame, 30 frames a second: cells with neighbouring numbers lie 1/30 s apart, the hit is marked.")
BAT_QUESTIONS = [
    "rough_views.jpg: stance, contact and finish from three angles. Is it at once readable as a boy batting, and does the bat read as a cricket bat? Name any part that floats, passes through the body or shows a hole.",
    "Hands: do both hands close round the handle, together and in a right-hander's order, the way a real batter holds a bat, in every view?",
    "mid_strip.jpg: carry, stance, taps, backlift, stride, contact, finish: does the drive read as one real cricket stroke, the ball met by the face, with no pop and nothing passing through the body?",
]


def bat_judge(claude=None, free=None) -> dict:
    """The two-hand bat grip (bat_lib.py check and sheet made its proof): one strict round under the same count as every item."""
    import bat_lib

    pf = bat_lib.JUDGE
    data = director.load_json(pf / "grips.json") or {}
    if data.get("sha") != bat_lib.sha() or not data.get("stagecheck_pass"):
        raise SystemExit("cricket_bat: judge refused, its sheets are missing, stale or their checks failed (run: bat_lib.py check, then sheet)")
    if fix_rounds(pf) >= cast_lib.MAX_ROUNDS:
        raise SystemExit(f"cricket_bat: {cast_lib.MAX_ROUNDS} fix rounds used, not saved")
    real = director.judge
    if claude or free:
        director.judge = functools.partial(real, claude=claude, free=free)
    try:
        record = cast_lib.judge("cricket_bat", "mid", pf=pf, questions=BAT_QUESTIONS, text=BAT_FACTS, sha=data["sha"])
    finally:
        director.judge = real
    result = {"stage": "mid", **strict(record, [g["id"] for g in director.grips_of({"grips": data["grips"]})]), "director": record["verdict"], "judge": record.get("judge"), "sha": record["sha"], "director_round": record["round"]}
    if record.get("answer"):
        (pf / "rounds.json").write_text(json.dumps({"rounds": [*rounds(pf), result]}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"cricket_bat: STRICT {result['verdict']}, fix rounds {fix_rounds(pf)}/{cast_lib.MAX_ROUNDS}" + "".join(f"\n  - {r}" for r in result["reasons"]))
    return result


def judge(item: str, stage: str, is_prop: bool = False, claude=None, free=None) -> dict:
    """One judged round through cast_lib. claude / free: stand-ins for the model calls (tests); neither = the director's own judges."""
    pf = proof_dir(item, is_prop)
    if fix_rounds(pf) >= cast_lib.MAX_ROUNDS:
        raise SystemExit(f"{item}: {cast_lib.MAX_ROUNDS} fix rounds used, not saved (round {cast_lib.MAX_ROUNDS + 1} refused)")
    if not is_prop and stage != "rough":
        cast_lib.lint([])   # files_sha reads the lint file
        for prev in cast_lib.STAGES[: cast_lib.STAGES.index(stage)]:
            was = stored(pf, prev, cast_lib.files_sha(item, prev))
            if was != "pass":
                raise SystemExit(f"{item}: {stage} refused, the newest {prev} verdict is '{was}' (needs a strict pass on the current files)")
    own = is_prop and item not in cast_lib.PROP_FACTS
    if own and item not in OWN_PROP_FACTS:
        raise SystemExit(f"{item}: judge refused, no facts for it (add them to OWN_PROP_FACTS in cast_round.py)")
    if is_prop or stage == "mid":
        if is_prop:
            prop_module(item)   # an unknown prop is named as that, not as a missing measurement
        hand_gate(item, pf, is_prop)
    real = director.judge
    if claude or free:
        director.judge = functools.partial(real, claude=claude, free=free)
    try:
        record = (own_prop_judge(item) if own else cast_lib.prop_judge(item)) if is_prop else cast_lib.judge(item, stage)
    finally:
        director.judge = real
        if not is_prop:
            cast_lib.lint([])   # cast_lib.judge narrowed the lint file to this one character
    rows = (director.load_json(pf / "grips.json") or {}).get("grips") or [] if record["stage"] == "mid" else []
    result = {"stage": record["stage"], **strict(record, [g["id"] for g in director.grips_of({"grips": rows})]), "director": record["verdict"],
              "judge": record.get("judge"), "sha": record["sha"], "director_round": record["round"]}
    if record.get("answer"):
        (pf / "rounds.json").write_text(json.dumps({"rounds": [*rounds(pf), result]}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{item} {result['stage']}: STRICT {result['verdict']} (director {result['director']}), fix rounds {fix_rounds(pf)}/{cast_lib.MAX_ROUNDS}"
          + "".join(f"\n  - {r}" for r in result["reasons"]))
    return result


def status() -> list[str]:
    with contextlib.redirect_stdout(io.StringIO()):
        cast = cast_lib.lint([])["cast"]
    lines = []
    for cid in cast:
        pf = proof_dir(cid, False)
        cells = "  ".join(f"{s} {stored(pf, s, cast_lib.files_sha(cid, s))}" for s in cast_lib.STAGES)
        lines.append(f"{cid:<14}{cells}  fix rounds {fix_rounds(pf)}/{cast_lib.MAX_ROUNDS}")
    for name in [*cast_lib.PROP_FACTS, *OWN_PROP_FACTS]:
        pf = proof_dir(name, True)
        was = stored(pf, "mid", prop_sha(name))
        lines.append(f"prop {name:<12}{was}  fix rounds {fix_rounds(pf)}/{cast_lib.MAX_ROUNDS}")
    return lines


def main(argv: list[str]) -> int:
    if argv == ["bat-judge"]:
        return 0 if bat_judge()["verdict"] == "pass" else 1
    if argv == ["status"]:
        print("\n".join(status()))
        return 0
    if len(argv) in (2, 4) and argv[0] == "measure" and argv[2:3] in ([], ["--prop"]):
        item, pf = argv[1], proof_dir(argv[1], False)
        prop = argv[3] if argv[2:] else (director.load_json(pf / "grips.json") or {}).get("prop") or "br_handlamp"
        return 0 if measure(item, prop, pf) else 1
    if len(argv) in (2, 4) and argv[0] == "measure-prop" and argv[2:3] in ([], ["--who"]):
        return 0 if measure(argv[3] if argv[2:] else "kurta", argv[1], proof_dir(argv[1], True)) else 1
    if len(argv) in (2, 4) and argv[0] == "prop-sheets" and argv[2:3] in ([], ["--who"]) and argv[1] in OWN_PROP_VIEWS:
        return 0 if own_prop_sheets(argv[1], argv[3] if argv[2:] else "kurta") else 1
    if len(argv) == 3 and argv[0] == "judge" and argv[2] in cast_lib.STAGES:
        return 0 if judge(argv[1], argv[2])["verdict"] == "pass" else 1
    if len(argv) == 2 and argv[0] == "prop-judge":
        return 0 if judge(argv[1], "mid", is_prop=True)["verdict"] == "pass" else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
