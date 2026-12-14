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


def _block(text: str, name: str) -> str:
    a, b = text.index(f"<!-- packet:{name} -->"), text.index(f"<!-- /packet:{name} -->")
    return text[a + len(f"<!-- packet:{name} -->"):b].strip()


def rules_packet(lang: str = "en") -> str:
    """The <!-- packet:sz-rules --> block of sz/ours/RULES_PACKET.md; a Hindi episode (lang "hi") gets the sz-rules-hi block too."""
    text = PACKET.read_text(encoding="utf-8")
    out = _block(text, "sz-rules")
    return out + "\n\n" + _block(text, "sz-rules-hi") if lang == "hi" else out


def run(episode: Path | str, upto: str, timeout: int = 7200, only: bool = False) -> tuple[bool, dict]:
    """Run sz_rules.py --upto <stage> (only=True: --stage <stage>, that stage alone); returns (all rules passed,
    {"rows": [{stage, rule, ok, detail, evidence}], "log": text})."""
    if upto not in STAGES:
        raise ValueError(f"unknown stage {upto}")
    with tempfile.TemporaryDirectory() as td:
        rep = Path(td) / "rules.json"
        p = subprocess.run([sys.executable, str(RULES), str(episode), "--stage" if only else "--upto", upto, "--json", str(rep)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, check=False)
        data = json.loads(rep.read_text(encoding="utf-8")) if rep.exists() else {"rows": []}
    data["log"] = (p.stdout or "") + (p.stderr or "")
    return p.returncode == 0, data


def render_ok(episode: Path | str, script: Path | str = RULES, runner=subprocess.run, director_ok=None) -> tuple[bool, str]:
    """Before any full render of an episode (render_hosts.rules_gate, the Make's render path): Gate B (sz_rules.py <ep>
    --assert gate-b: hook passed, film unchanged since) AND the director's passes for script, look, rough and mid, the mid
    pass for the current film (no step is ever skipped). Returns (ok, why)."""
    if not Path(script).exists():
        return False, f"rules gate {script} not installed"
    r = runner([sys.executable, str(script), str(episode), "--assert", "gate-b"], capture_output=True, text=True,
               encoding="utf-8", errors="replace", check=False)
    out = ((r.stdout or "") + (r.stderr or ""))[-600:]
    if r.returncode != 0:
        return False, out
    if director_ok is None:
        from pipeline import director

        director_ok = lambda ep: director.passed_upto(Path(ep), "mid")
    ok, why = director_ok(episode)
    return ok, (out + "\n" + why).strip()[-800:]


def post_ok(meta: dict) -> tuple[bool, str]:
    """Before posting (publish.py): a Segment Zero video posts only with the director's passed final for its film; any other
    video is not this gate's business."""
    from pipeline import director

    return director.post_allowed(meta)


def failures(report: dict) -> list[str]:
    """One line per failing rule, for a repair prompt."""
    return [f"[{r['stage']}] {r['rule']}: {r['detail']}" for r in report.get("rows", []) if not r.get("ok")]
