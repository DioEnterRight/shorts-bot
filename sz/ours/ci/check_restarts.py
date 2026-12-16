"""Audit a ticket against saved <label>-00.shard.json and .manifest.jsonl pairs, offline.

Run python sz/ours/ci/check_restarts.py PROOF_DIR [--ticket PATH].
The runner records both raw hashes but only the comparison result for the scene key.
A reduced-resolution run is only evidence at its own settings.
"""
import argparse
import json
from pathlib import Path
import re


def frames(spec):
    result = {}
    for part in spec.split(","):
        if not re.fullmatch(r"[0-9]+(?:-[0-9]+)?", part):
            raise ValueError(f"invalid frame range {part}")
        ends = part.split("-")
        a, b = int(ends[0]), int(ends[-1])
        if b < a:
            raise ValueError(f"reversed frame range {part}")
        for f in range(a, b + 1):
            if f in result:
                raise ValueError(f"repeated frame {f}")
            result[f] = part
    return result


def verify(request, shard, rows):
    base, restart = frames(request["frames"]), frames(request["jump"])
    if not restart.keys() <= base.keys() or max(base) - min(base) + 1 != len(base):
        raise ValueError("restart needs one continuous baseline covering every comparison")
    if not request.get("single") or request.get("cache"):
        raise ValueError("restart needs one uncached job")
    for field in ("label", "arm", "q"):
        if shard.get(field) != request[field]:
            raise ValueError(f"unexpected {field}")
    if shard.get("page") != f"episodes/{request['film']}/index.html":
        raise ValueError("wrong film")
    jump = shard.get("jump") or {}
    if shard.get("stopped") or jump.get("not_compared"):
        raise ValueError(shard.get("stopped") or jump["not_compared"])
    if shard.get("errors") or shard.get("missing") or shard.get("done") != len(base):
        raise ValueError("incomplete or errored baseline")
    cpu = shard["host"]["cpu"]
    manifest = {r["frame"]: r for r in rows}
    if not cpu or len(rows) != len(base) or manifest.keys() != base.keys():
        raise ValueError("missing CPU or incomplete baseline manifest")
    for row in rows:
        if row.get("cpu") != cpu or not all(re.fullmatch("[a-f0-9]{64}", row.get(k, "")) for k in ("raw_sha", "key")):
            raise ValueError(f"CPU or digest mismatch at {row['frame']}")
    records = jump["frames"]
    if len(records) != len(restart) or {j["frame"] for j in records} != restart.keys():
        raise ValueError("restart coverage is incomplete or duplicated")
    for j in records:
        f = j["frame"]
        if (j["part"] != restart[f] or j["raw_equal"] is not True or j["key_equal"] is not True
                or not j["raw"] == j["raw_full_run"] == manifest[f]["raw_sha"]):
            raise ValueError(f"restart mismatch at frame {f}")
    if jump["equal"] != len(restart) or jump["compared"] != len(restart):
        raise ValueError("summary disagrees with frame evidence")
    return len(records)


def audit(ticket, folder):
    results = []
    for req in ticket["renders"]:
        if not req.get("jump"):
            continue
        stem = req["label"] + "-00"
        result = {k: req[k] for k in ("label", "arm", "q", "frames", "jump")}
        try:
            shard = json.loads((folder / (stem + ".shard.json")).read_text(encoding="utf-8-sig"))
            rows = [json.loads(line) for line in (folder / (stem + ".manifest.jsonl")).read_text(encoding="utf-8-sig").splitlines() if line.strip()]
            result["verified"] = verify(req, shard, rows)
        except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
            result["failure"] = str(exc)
        results.append(result)
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--ticket", type=Path, default=Path(__file__).with_name("render_ticket.json"))
    args = parser.parse_args()
    report = audit(json.loads(args.ticket.read_text(encoding="utf-8-sig")), args.folder)
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if report and all(r.get("verified") for r in report) else 1)
