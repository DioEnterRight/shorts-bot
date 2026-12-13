"""Segment Zero rules gate for the bot: the pipeline's handle on sz/ours/tools/sz_rules.py.

The bot's Claude calls never load the pack's skills (brain.BOT_ISOLATION), so the rules reach the bot two ways:
- rules_packet(): the compact rules block for any prompt that writes a Segment Zero episode (lines.json, design.md, film.js);
- run(episode, upto): every rule of the stages up to `upto` as machine checks; the Make stops on a failing stage.

    ok, report = sz_gate.run(ep_dir, "animatic")      # story, voice, look, animatic
    if not ok: repair from report["rows"] (each failing rule says what to fix), at most 3 rounds, then give up loudly
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RULES = ROOT / "sz" / "ours" / "tools" / "sz_rules.py"
PACKET = ROOT / "sz" / "ours" / "RULES_PACKET.md"
STAGES = ("story", "voice", "look", "animatic", "hook", "sound", "final", "publish")


def rules_packet() -> str:
    """The block between <!-- packet:sz-rules --> markers of sz/ours/RULES_PACKET.md."""
    text = PACKET.read_text(encoding="utf-8")
    a, b = text.index("<!-- packet:sz-rules -->"), text.index("<!-- /packet:sz-rules -->")
    return text[a + len("<!-- packet:sz-rules -->"):b].strip()


def run(episode: Path | str, upto: str, timeout: int = 7200) -> tuple[bool, dict]:
    """Run sz_rules.py --upto <stage>; returns (all rules passed, {"rows": [{stage, rule, ok, detail, evidence}], "log": text})."""
    if upto not in STAGES:
        raise ValueError(f"unknown stage {upto}")
    with tempfile.TemporaryDirectory() as td:
        rep = Path(td) / "rules.json"
        p = subprocess.run([sys.executable, str(RULES), str(episode), "--upto", upto, "--json", str(rep)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
        data = json.loads(rep.read_text(encoding="utf-8")) if rep.exists() else {"rows": []}
    data["log"] = (p.stdout or "") + (p.stderr or "")
    return p.returncode == 0, data


def failures(report: dict) -> list[str]:
    """One line per failing rule, for a repair prompt."""
    return [f"[{r['stage']}] {r['rule']}: {r['detail']}" for r in report.get("rows", []) if not r.get("ok")]
