"""Live golden check of the director's judges (opt-in, never in CI: it calls the real models and costs tokens).

The golden films judged by a LIVE judge, twice each, on the rough step (the picture step whose evidence is the animatic stage:
key stills, the 4 fps strip, every grip crop):
- green-test (GOOD: its machine rows pass; it must pass or get named fixes),
- train-robbery (BAD: it must be rejected).
Both judges are always called directly with the step's real packet (run_step would stop train-robbery at its machine rows and
never ask a model, so its verdict would carry no sight proof). Each run's RAW answer is kept (no stable() merge between runs, so a
fix -> pass flip shows), with the sight number the image showed next to the number the judge copied.

    python sz/ours/tests/live_golden.py <proof dir> [--judge claude|free] [--films green-test,train-robbery] [--runs 2]

Writes <proof dir>/golden_<judge>_<film>_run<n>.json and golden_<judge>_summary.json; exit 0 when both runs of every film agree
and train-robbery is rejected and green-test passes or has named fixes.
"""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import director

WS = ROOT / "sz" / "ws"
STEP = "rough"


def evidence(ep: Path) -> dict:
    """The rough step's evidence from the episode's last animatic run (qc/<slug>/rules.json), as the golden fixture builds it;
    green-test walks script and look first in the fixture, train-robbery skipped them (its real history)."""
    qc = director.qc_dir(ep)
    rules = json.loads((qc / "rules.json").read_text(encoding="utf-8"))["rows"] if (qc / "rules.json").exists() else []
    ev = director.evidence(ep, STEP, rules)
    ev["done_steps"] = ["script", "look"] if ep.name == "green-test" else []
    return ev


def one(ep: Path, who: str, n: int, out: Path) -> dict:
    ev = evidence(ep)
    machine = director.machine_verdict(ev)
    pk = director.step_packet(ep, STEP, ev, machine)
    calls = {"claude": director.ask_claude, "free": director.ask_free}
    res = director.judge(pk, machine, claude=calls["claude"] if who == "claude" else None, free=calls["free"] if who == "free" else None,
                         store=None, primary=who)
    ans = res.get("answer") or {}
    rec = {"film": ep.name, "run": n, "judge_asked": who, "judge": res.get("judge"), "verdict": res["verdict"], "film_sha": pk["film_sha"],
           "input_key": director.input_key(pk), "sight_shown": pk.get("sight"), "sight_answered": ans.get("sight"),
           "machine_verdict": machine["verdict"], "fix_kinds": sorted({f["kind"] for f in res["fixes"]}), "named_fixes": len(res["fixes"]),
           "hands": ans.get("hands"), "answers": ans.get("answers"), "files": [Path(f).name for f in pk["files"]], "errors": res.get("errors"),
           "result": res}
    (out / f"golden_{who}_{ep.name}_run{n}.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    return rec


def main() -> int:
    a = argparse.ArgumentParser()
    a.add_argument("out")
    a.add_argument("--judge", default="claude", choices=("claude", "free"))
    a.add_argument("--films", default="green-test,train-robbery")
    a.add_argument("--runs", type=int, default=2)
    args = a.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    summary, ok = {}, True
    for film in args.films.split(","):
        ep = WS / "episodes" / film
        runs = [one(ep, args.judge, n, out) for n in range(1, args.runs + 1)]
        same = len({(r["verdict"], tuple(r["fix_kinds"]), json.dumps(r["hands"], sort_keys=True)) for r in runs}) == 1
        seen = all(r["judge"] != "none" and r["sight_shown"] and r["sight_answered"] == r["sight_shown"] for r in runs)
        want = all(r["verdict"] == "reject" for r in runs) if film == "train-robbery" else all(
            r["verdict"] == "pass" or (r["verdict"] in ("fix", "reject") and r["named_fixes"] and all(f.get("fix") for f in r["result"]["fixes"])) for r in runs)
        summary[film] = {"verdicts": [r["verdict"] for r in runs], "judges": [r["judge"] for r in runs], "same_verdict_and_fixes": same,
                         "sight_proved": seen, "expected": want, "sights": [(r["sight_shown"], r["sight_answered"]) for r in runs],
                         "hands": [r["hands"] for r in runs], "fix_kinds": [r["fix_kinds"] for r in runs]}
        ok = ok and same and seen and want
    (out / f"golden_{args.judge}_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
