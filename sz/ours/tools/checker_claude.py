#!/usr/bin/env python3
"""Independent checker through the Claude Code CLI, for SZ_CHECKER_CMD (sz_rules.py review): a fresh `claude -p` process that gets only
the packet path (sz_rules.checker_prompt) and the Read tool, with the user's settings only (no project skills, hooks or memory of the film).
    SZ_CHECKER_CMD="python ../ours/tools/checker_claude.py" python ../ours/tools/sz_rules.py episodes/<slug> review --for animatic
Prints the checker's raw answer on stdout; sz_rules keeps it as qc/<slug>/checker_<stage>_raw.txt."""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sz_rules


def main() -> int:
    packet = Path(sys.argv[1]).resolve()
    p = subprocess.run(["claude", "-p", "--output-format", "text", "--allowedTools", "Read", "--setting-sources", "user", "--disable-slash-commands",
                        "--max-turns", "40"], input=sz_rules.checker_prompt(packet), capture_output=True, text=True, encoding="utf-8", errors="replace",
                       cwd=str(packet.parents[3]), check=False, timeout=1800)
    sys.stdout.write(p.stdout)
    if p.returncode:
        sys.stderr.write(p.stderr[-2000:])
    return p.returncode


if __name__ == "__main__":
    sys.exit(main())
