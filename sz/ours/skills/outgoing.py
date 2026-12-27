#!/usr/bin/env python3
"""Reads what a push would add to the public repository and stops it when a private word is in it.

    python sz/ours/skills/outgoing.py [base]        base: origin/wip/four-skills unless named

Keys, mail addresses and a person's own folder are found everywhere. The maker's list of private names lies only on their PC (build.OWN); where it is missing, this says so.
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as B  # noqa: E402

PRIVATE = re.compile(r"\b(?:ghp_|gho_|github_pat_|hf_|AIza|sk-ant-|sk-|xox[bp]-)\w{10,}|(?i:\b[\w.+-]+@(?:gmail|googlemail|outlook|hotmail|yahoo|icloud|proton)\.\w+)|(?i:[A-Z]:[/\\]Users[/\\]\w+[/\\])\w")


def found(diff: str) -> list[str]:
    where, out = "", []
    for line in diff.splitlines():
        if line.startswith("+++ "):
            where = line[6:]
        elif line.startswith("+") and (PRIVATE.search(line) or B.OWN_NAMES.search(line)):
            out.append(where)       # the place only: the word itself would land in a public log
    return out


if __name__ == "__main__":
    base = sys.argv[1] if len(sys.argv) > 1 else "origin/wip/four-skills"
    bad = found(subprocess.run(["git", "log", "-p", "--no-color", "--no-ext-diff", f"{base}..HEAD"], capture_output=True, text=True, encoding="utf-8", errors="replace", check=True).stdout)
    print(f"{len(bad)} private words" + "".join(f"\n  {x}" for x in sorted(set(bad))) + ("" if B.OWN.exists() else "\nthe list of private names is not on this machine: write no names of people into the repository"))
    sys.exit(bool(bad))
