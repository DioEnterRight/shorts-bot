"""How many GitHub machines are busy now, over all sessions, and which run holds them. Exit 1 when no new proof may start: 15 or more in all, or more than 4 proof runs of this job (HANDOVER_FOUR_SKILLS.md).
  python sz/ours/skills/machines.py"""
import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

R, ALL, OWN = os.environ.get("REPO", "DioEnterRight/shorts-bot"), 15, 4


def get(path: str) -> dict:
    return json.loads(subprocess.run(["gh", "api", f"repos/{R}/actions/{path}"], capture_output=True, text=True, encoding="utf-8", check=True).stdout)


def main() -> int:
    runs = [r for s in ("in_progress", "queued") for r in get(f"runs?status={s}&per_page=100")["workflow_runs"] if s == "in_progress" or r["created_at"] > max(x["created_at"] for x in get("runs?per_page=100")["workflow_runs"])[:8]]
    with ThreadPoolExecutor(8) as pool:
        jobs = list(pool.map(lambda r: [j["name"] for j in get(f"runs/{r['id']}/jobs?per_page=100")["jobs"] if j["status"] == "in_progress"], runs))
    for r, j in sorted(zip(runs, jobs), key=lambda x: -len(x[1])):
        print(f"{len(j):2} {r['id']} {r['name'][:30]} | {r['head_branch']} {r['head_sha'][:8]} | {', '.join(n[:28] for n in j) or 'waits'}")
    busy, own = sum(map(len, jobs)), sum(r["name"] == "Skill proof" for r in runs)
    print(f"{busy} machines busy, {own} proof runs")
    return int(busy >= ALL or own > OWN)


if __name__ == "__main__":
    raise SystemExit(main())
