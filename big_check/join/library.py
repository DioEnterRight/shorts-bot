"""Helper of the join (only on wip/join-dry): joins the model library of wip/lib-en-lead into the four skills' line.
  1. git merge origin/wip/lib-en-lead          (stops at its clashes)
  2. python big_check/join/library.py tables   the three INDEX.json joined entry by entry (a change of the library session wins)
  3. files under lib/en/props that clash: git checkout --theirs; proofs of corner_grocery and sz/ours/ci: --ours; model_probe.mjs: keep both sides; git add -A
  4. the old pack name -> ORG in every joined text file; git commit
  5. git worktree add --detach <folder> origin/wip/lib-en-lead; python big_check/join/library.py proofs <folder>     only comments changed, so each proof gets the model's new fingerprint"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, ".")
TABLES = ("sz/ours/lib/en/INDEX.json", "sz/ours/lib/hi/INDEX.json", "sz/ours/models/INDEX.json")
SHAS = ("import json,sys;sys.path.insert(0,'.');from pathlib import Path;from pipeline import director as d;"
        "print(json.dumps({e['id']:[d.module_sha(e) if Path(e['module']).exists() else None, d.hands_sha(e['id'])] for e in d.library()}))")


def tables() -> None:
    for f in TABLES:
        base, ours, theirs = (json.loads(subprocess.check_output(["git", "show", f":{n}:{f}"])) for n in (1, 2, 3))
        b, o, t = ({e.get("id") or e.get("name"): e for e in j["entries"]} for j in (base, ours, theirs))
        out = []
        for i in dict.fromkeys([*o, *t]):
            if i in o and i in t:
                out.append(t[i] if o[i] == b.get(i) or t[i] != b.get(i) else o[i])
            elif i not in b or (o.get(i) or t.get(i)) != b[i]:      # new on one side; an untouched entry the other side took out stays out
                out.append(o.get(i) or t.get(i))
        Path(f).write_text(json.dumps({**ours, "entries": out}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        print(f, len(o), "+", len(t), "->", len(out))


def shas(folder: str) -> dict:
    return json.loads(subprocess.check_output([sys.executable, "-c", SHAS], cwd=folder, text=True).splitlines()[-1])


def proofs(old_folder: str) -> None:
    old = shas(old_folder)
    for n in (0, 1):      # the module first: its fingerprint stands inside the hands proof
        new, moved = shas("."), 0
        for i, was in old.items():
            now = new.get(i, [None, None])[n]
            if was[n] and now and was[n] not in ("none", now):
                for f in (Path("sz/ours/models/proof") / i).rglob("*.json"):
                    if was[n] in (t := f.read_text(encoding="utf-8")):
                        f.write_text(t.replace(was[n], now), encoding="utf-8", newline="\n")
                        moved += 1
        print(("module", "hands")[n], moved, "proof files")


if __name__ == "__main__":
    tables() if sys.argv[1] == "tables" else proofs(sys.argv[2])
