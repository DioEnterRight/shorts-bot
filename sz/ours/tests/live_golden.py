"""Live golden check of the director's judges (opt-in, never in CI: it calls the real models and costs tokens).

The golden films judged by a LIVE judge, twice each, on the rough step (the picture step whose evidence is the animatic stage:
key stills, the 4 fps strip, every grip crop):
- green-test (GOOD: its machine rows pass; it must pass or get named fixes),
- train-robbery (BAD: it must be rejected).
Both judges are always called directly with the step's real packet (run_step would stop train-robbery at its machine rows and
never ask a model, so its verdict would carry no sight proof). Each run's RAW answer is kept (no stable() merge between runs, so a
fix -> pass flip shows), with the sight number the image showed next to the number the judge copied.

    python sz/ours/tests/live_golden.py <proof dir> [--judge claude|free] [--films green-test,train-robbery] [--runs 2] [--blind [--informed <summary.json>]]

--blind (1f3): the judge sees no machine verdict or fixes, no episode name, no mistakes log and no film paths (director.judge
blind=True), so its verdict is its own; train-robbery must then be rejected on the judge's answer alone ("judge_only": its answer
replayed through director.judge with the machine rows taken as passed: the rule set counts its named problems), not by the machine
rows. Its raw word (judge_said) is kept in the summary. --replay re-scores recorded run files that way, with no model call. --informed compares
each film with an informed run's summary and writes every disagreement (verdict, what the judge said, grips not ok) to
golden_<judge>_blind_disagreements.json.

Writes <proof dir>/golden_<judge>_<film>_run<n>.json and golden_<judge>_<films>_summary.json (verdicts, sight numbers, the grips each run
called not ok); exit 0 when both runs of every film give the same verdict, every answer proves it saw the images, train-robbery is
rejected and green-test passes or has named fixes.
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


def judge_only(pk: dict, answer: dict, who: str, blind: bool) -> str:
    """The verdict of the judge's answer alone: replayed through director.judge (an injected callable, no tokens) with the machine rows
    taken as passed. The recorded answer's judge:blocking copies of its own findings are dropped first (judge() adds them again)."""
    raw = dict(answer, fixes=[f for f in answer.get("fixes") or [] if not (isinstance(f, dict) and f.get("kind") == "judge:blocking")])
    call = lambda p, f: json.dumps(raw)
    clean = {"verdict": "pass", "fixes": [], "problems": 0, "strict": who == "free"}
    pk = dict(pk, ev=dict(pk.get("ev") or {}, rules=[], stagecheck={"findings": []}, done_steps=["script", "look"], needs=[], modules=[], years=[]))
    return director.judge(pk, clean, claude=call if who == "claude" else None, free=call if who == "free" else None, store=None, primary=who, blind=blind)["verdict"]


def one(ep: Path, who: str, n: int, out: Path, blind: bool = False) -> dict:
    ev = evidence(ep)
    machine = director.machine_verdict(ev)
    pk = director.step_packet(ep, STEP, ev, machine)
    calls = {"claude": director.ask_claude, "free": director.ask_free}
    res = director.judge(pk, machine, claude=calls["claude"] if who == "claude" else None, free=calls["free"] if who == "free" else None,
                         store=None, primary=who, blind=blind)
    ans = res.get("answer") or {}
    rec = {"film": ep.name, "run": n, "judge_asked": who, "judge": res.get("judge"), "verdict": res["verdict"], "film_sha": pk["film_sha"],
           "input_key": director.input_key(pk, blind), "blind": blind, "sight_shown": pk.get("sight"), "sight_answered": ans.get("sight"),
           "machine_verdict": machine["verdict"], "fix_kinds": sorted({f["kind"] for f in res["fixes"]}), "named_fixes": len(res["fixes"]),
           # what the model itself said (train-robbery's machine rows already reject it, so the combined verdict alone proves nothing)
           "judge_said": ans.get("verdict"), "judge_findings": len([f for f in res["fixes"] if f["kind"].startswith(("judge", "hands:"))]),
           "hands": ans.get("hands"), "answers": ans.get("answers"), "files": [Path(f).name for f in pk["files"]], "errors": res.get("errors"),
           "result": res, "judge_only": judge_only(pk, ans, who, blind) if ans else None}
    (out / f"golden_{who}{'_blind' if blind else ''}_{ep.name}_run{n}.json").write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    return rec


def main() -> int:
    a = argparse.ArgumentParser()
    a.add_argument("out")
    a.add_argument("--judge", default="claude", choices=("claude", "free"))
    a.add_argument("--films", default="green-test,train-robbery")
    a.add_argument("--runs", type=int, default=2)
    a.add_argument("--preflight", action="store_true", help="build each film's packet, print what the judge would see, call no model")
    a.add_argument("--blind", action="store_true", help="no machine fixes, episode name or MISTAKES where: in the judge's prompt")
    a.add_argument("--informed", help="an informed run's summary.json to compare the blind runs with (disagreements are logged)")
    a.add_argument("--replay", action="store_true", help="re-score the recorded run files of <out> (judge_only), no model call")
    args = a.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    summary, ok = {}, True
    if args.replay:   # the recorded answers re-scored with today's director, no tokens
        tag = f"{args.judge}{'_blind' if args.blind else ''}"
        rep = {}
        for film in args.films.split(","):
            ep = WS / "episodes" / film
            ev = evidence(ep)
            pk = director.step_packet(ep, STEP, ev, director.machine_verdict(ev))
            for n in range(1, args.runs + 1):
                f = out / f"golden_{tag}_{film}_run{n}.json"
                if f.exists():
                    r = json.loads(f.read_text(encoding="utf-8"))
                    rep.setdefault(film, []).append({"run": n, "judge_said": r.get("judge_said"), "verdict": r.get("verdict"),
                                                     "judge_only": judge_only(pk, r["result"].get("answer") or {}, args.judge, args.blind)})
        (out / f"golden_{tag}_replay.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
        print(json.dumps(rep, ensure_ascii=False))
        return 0
    for film in args.films.split(","):
        ep = WS / "episodes" / film
        if args.preflight:
            ev = evidence(ep)
            m = director.machine_verdict(ev)
            pk = director.step_packet(ep, STEP, ev, m)
            files = pk["files"] + pk["style_refs"]
            print(json.dumps({"film": film, "machine": m["verdict"], "missing": pk.get("missing"), "film_sha": pk["film_sha"], "sight": pk.get("sight"),
                              "images": len(files), "kb": sum(Path(f).stat().st_size for f in files if Path(f).exists()) // 1024,
                              "grips": len(pk["grips"]), "rows": len(ev["rules"])}))
            continue
        runs = [one(ep, args.judge, n, out, args.blind) for n in range(1, args.runs + 1)]
        same = len({r["verdict"] for r in runs}) == 1   # the verdict must not flip; the wording of the fixes may differ
        bad = [sorted(k for k, w in (r["hands"] or {}).items() if w != "ok") for r in runs]
        flipped = sorted(set().union(*map(set, bad)) - set.intersection(*map(set, bad))) if bad else []   # ok in one run, not ok in another
        seen = all(r["judge"] != "none" and r["sight_shown"] and r["sight_answered"] == r["sight_shown"] for r in runs)
        want = all(r["verdict"] == "reject" and (not args.blind or r["judge_only"] == "reject") for r in runs) if film == "train-robbery" else all(
            r["verdict"] == "pass" or (r["verdict"] in ("fix", "reject") and r["named_fixes"] and all(f.get("fix") for f in r["result"]["fixes"])) for r in runs)
        summary[film] = {"verdicts": [r["verdict"] for r in runs], "judges": [r["judge"] for r in runs], "same_verdict": same,
                         "same_fix_kinds": len({tuple(r["fix_kinds"]) for r in runs}) == 1, "grips_not_ok": bad,
                         "grips_not_ok_in_every_run": sorted(set.intersection(*map(set, bad))) if bad else [], "grips_flipped_across_ok": flipped,
                         "judge_said": [r["judge_said"] for r in runs], "judge_only": [r["judge_only"] for r in runs], "judge_findings": [r["judge_findings"] for r in runs],
                         "sight_proved": seen, "expected": want, "sights": [(r["sight_shown"], r["sight_answered"]) for r in runs],
                         "hands": [r["hands"] for r in runs], "fix_kinds": [r["fix_kinds"] for r in runs]}
        ok = ok and same and seen and want
    if args.preflight:
        return 0
    tag = f"{args.judge}{'_blind' if args.blind else ''}"
    (out / f"golden_{tag}_{args.films.replace(',', '+')}_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1), encoding="utf-8")
    if args.informed:   # blind vs informed: every disagreement, logged (not a failure by itself: it shows what the machine fixes steered)
        inf = json.loads(Path(args.informed).read_text(encoding="utf-8"))
        disagree = {}
        for film, b in summary.items():
            i = inf.get(film)
            if not i:
                continue
            d = {k: {"informed": i.get(k), "blind": b.get(k)} for k in ("verdicts", "judge_said", "grips_not_ok_in_every_run") if i.get(k) != b.get(k)}
            if d:
                disagree[film] = d
        (out / f"golden_{args.judge}_blind_disagreements.json").write_text(json.dumps({"informed": args.informed, "disagree": disagree}, ensure_ascii=False, indent=1), encoding="utf-8")
        print("disagreements:", json.dumps(disagree, ensure_ascii=False))
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
