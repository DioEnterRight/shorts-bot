#!/usr/bin/env python3
"""The strict gate over cast_lib's judge calls (renders come from cast_lib.py as before).

    python sz/ours/tools/cast_round.py judge <id> <rough|mid|final>
    python sz/ours/tools/cast_round.py prop-judge <prop>
    python sz/ours/tools/cast_round.py status                        one line per character and prop

Strict pass = no failed machine row, every grip crop "ok", the judge's own verdict "pass", no finding above "note", and the director did not object.
A stage is judged only when the newest verdict of every earlier stage is a strict pass on the current files. rounds.json beside the item's proof
counts the judged rounds that did not pass strictly ("fix rounds"): at MAX_ROUNDS the item is judged no more. No answer from the judge = no round.
"""
from __future__ import annotations

import contextlib
import functools
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cast_lib

director = cast_lib.director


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
    out += [f"finding: {f.get('what', '') if isinstance(f, dict) else f}" for f in findings if director.blocking(f)]
    if not out and record.get("verdict") != "pass":   # raw "fixes", an earlier fix on the same images, no evidence: never looser than the director
        out.append(f"director: {record.get('verdict')}" + "".join(f"; {f.get('what', '')}" for f in fixes))
    return {"verdict": "fix" if out else "pass", "reasons": out}


def proof_dir(item: str, is_prop: bool) -> Path:
    return cast_lib.PROOF / "props" / item if is_prop else cast_lib.PROOF / item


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
    real = director.judge
    if claude or free:
        director.judge = functools.partial(real, claude=claude, free=free)
    try:
        record = cast_lib.prop_judge(item) if is_prop else cast_lib.judge(item, stage)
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
    for name in cast_lib.PROP_FACTS:
        pf = proof_dir(name, True)
        was = stored(pf, "mid", cast_lib.bytes_sha(cast_lib.CAST / "in_props.js", *cast_lib.FIXTURE))
        lines.append(f"prop {name:<12}{was}  fix rounds {fix_rounds(pf)}/{cast_lib.MAX_ROUNDS}")
    return lines


def main(argv: list[str]) -> int:
    if argv == ["status"]:
        print("\n".join(status()))
        return 0
    if len(argv) == 3 and argv[0] == "judge" and argv[2] in cast_lib.STAGES:
        return 0 if judge(argv[1], argv[2])["verdict"] == "pass" else 1
    if len(argv) == 2 and argv[0] == "prop-judge":
        return 0 if judge(argv[1], "mid", is_prop=True)["verdict"] == "pass" else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
