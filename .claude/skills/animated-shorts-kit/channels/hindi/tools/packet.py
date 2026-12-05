#!/usr/bin/env python3
"""Build ONE self-contained prompt (task packet) for any model — Claude or a free model — from the skill's files.

  python3 tools/packet.py <task> --ref R1|R2|R3|R5 [--input FILE] [--beats A-B]
  tasks: ideas, plan, lines, dress, publish, judge, repair

No 'lite' mode: a small model gets FEWER tasks per call (plan first, then lines/dress in beat chunks with --beats),
never fewer rules. Every packet carries the Roman lock, the voice-line rule, the chosen reference's numbers and its
measured beat rhythm, plus only the specialist blocks that task needs.
Directives in prompts/<task>.md:
  {{block:NAME}}    a <!-- packet:NAME --> block of profiles/style.md; NAME 'story' / 'overlays' resolve by family
  {{reference}}     the chosen reference merged with its family (compact JSON)
  {{blueprint}}     the reference's measured beat windows (slot, seconds, overlays) + shot rhythm summary
  {{library}}       sets, roles, light, shots, moves, poses, expressions, sfx, overlay limits
  {{schema:NAME}}   schemas/NAME.schema.json (minified)
  {{example:NAME}}  schemas/examples/NAME_<R1 for hi_card refs | R5 for hi_headline> .json, cut to --beats if given
  {{mistakes}}      MISTAKES.md - every mistake made so far + the judge's first checklist (placed at the top)
  {{input}} {{beats}}
Fails fast on any unknown directive or missing file. Size goes to stderr.
"""

import json
import re
import sys
from pathlib import Path

from common import PROFILES, SKILL, ref

TASKS = ["ideas", "plan", "lines", "dress", "publish", "judge", "repair"]


def blocks():
    text = (SKILL / "profiles" / "style.md").read_text(encoding="utf-8")
    return {m.group(1): m.group(2).strip() for m in re.finditer(r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", text, re.DOTALL)}


def compact(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"))


def clean(v):
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items() if not k.startswith("_") and not k.startswith("basis")}
    if isinstance(v, list):
        return [clean(x) for x in v]
    return v


def blueprint(rid):
    bp = json.loads((SKILL / "blueprints" / f"{rid}.json").read_text(encoding="utf-8"))
    R = ref(rid)
    rows = [f"{b['t0']:.1f}-{b['t1']:.1f}s {b['slot']}: {b['purpose']}" + (f" [{', '.join(b['overlays'])}]" if b["overlays"] else "") for b in bp["beats"]]
    cams = {}
    for s in bp["shots"]:
        cams[s["camera"]] = cams.get(s["camera"], 0) + 1
    return (
        f"{R['title']} ({rid}) runs {R['duration_s']} s; hook {R['hook_s']} s; payoff at {R['payoff_at_s']} s; moral from {R['moral_from_s']} s; "
        f"{R['shots']['n']} shots, median {R['shots']['median_s']} s; camera shots {cams}.\nBeat windows of the reference (copy the RHYTHM, never the story):\n"
        + "\n".join(rows)
    )


def mistakes_for(task):
    """MISTAKES.md, compact (free models drown in long briefs): one line per mistake = its id + the rule.
    The judge also gets the full checklist; writers/directors get only the rules."""
    import re as _re

    text = (SKILL / "MISTAKES.md").read_text(encoding="utf-8")
    rules, cur = [], None
    for ln in text.splitlines():
        m = _re.match(r"- (M\d{2}) (.*)", ln)
        if m:
            cur = [m.group(1), m.group(2)]
            rules.append(cur)
        elif cur and ln.startswith("  ") and not ln.strip().startswith(("CODE", "JUDGE")):
            cur[1] += " " + ln.strip()
        elif not ln.strip() or ln.startswith("#"):
            cur = None
    lines = [f"{i}: {r.split('->', 1)[1].strip() if '->' in r else r}" for i, r in rules]
    out = "Mistakes already made on this channel - never repeat them:\n" + "\n".join(lines)
    if task == "judge":
        out += "\n\n" + text[text.index("## JUDGE CHECKLIST") :].strip()
    return out


def selfcheck():
    """the master skill's rules for free models (00_MASTER_SKILL.md section 12), placed LAST in every packet: small models
    follow what they read last"""
    text = (SKILL.parent.parent / "references" / "00_MASTER_SKILL.md").read_text(encoding="utf-8")
    sec = text[text.index("## 12. Rules for free models") : text.index("## 13.")].strip()
    return "---\n" + sec.replace("## 12. Rules for free models (read before every reply)", "FINAL RULES - check every one before you reply:")


def build(task, rid, text="", beats=None):
    if task not in TASKS:
        raise SystemExit(f"unknown task {task}; use {TASKS}")
    if rid not in PROFILES["references"]:
        raise SystemExit(f"unknown reference {rid}; use {list(PROFILES['references'])}")
    R = ref(rid)
    fam = R["family"]
    B = blocks()
    tpl = (SKILL / "prompts" / f"{task}.md").read_text(encoding="utf-8")
    ex_id = "R1" if fam == "hi_card" else "R5"

    def sub(m):
        kind, arg = m.group(1), m.group(2)
        if kind == "block":
            name = {"story": f"{fam}_story", "overlays": f"{fam}_overlays"}.get(arg, arg)
            if name not in B:
                raise SystemExit(f"no packet block '{name}'")
            return B[name]
        if kind == "reference":
            keep = {k: v for k, v in R.items() if k not in ("references", "weak_spots_never_copy")}
            keep["never_copy"] = R["weak_spots_never_copy"]
            return compact(clean({**keep, "channel": PROFILES["channel"], "tts": PROFILES["tts"]}))
        if kind == "blueprint":
            return blueprint(rid)
        if kind == "library":
            L = dict(PROFILES["library"])
            return compact({**L, "sfx": PROFILES["sfx"], "overlay_limits": PROFILES["overlay_limits"], "slots": PROFILES["slots"]})
        if kind == "schema":
            return compact(json.loads((SKILL / "schemas" / f"{arg}.schema.json").read_text(encoding="utf-8")))
        if kind == "example":
            p = SKILL / "schemas" / "examples" / f"{arg}_{ex_id}.json"
            if not p.exists():
                raise SystemExit(f"missing example {p.name}")
            doc = json.loads(p.read_text(encoding="utf-8"))
            if beats and isinstance(doc, dict) and "scenes" in doc:
                a, b = beats
                doc = {**doc, "scenes": doc["scenes"][a - 1 : b], "_note": f"example beats {a}-{b} only"}
            return compact(doc)
        raise SystemExit(f"unknown directive {kind}")

    out = re.sub(r"\{\{(block|reference|blueprint|library|schema|example)(?::([^}]+))?\}\}", sub, tpl)
    out = out.replace("{{mistakes}}", mistakes_for(task))  # read FIRST by every role
    out = out.replace("{{input}}", text.strip() or "(none)")
    out = out.rstrip() + "\n\n" + selfcheck() + "\n"
    out = out.replace("{{beats}}", f"{beats[0]}-{beats[1]}" if beats else "all")
    left = re.findall(r"\{\{[^}]*\}\}", out)
    if left:
        raise SystemExit(f"unresolved directives: {left}")
    return out


def tokens_estimate(s):
    dev = sum(1 for c in s if "ऀ" <= c <= "ॿ")
    return int(dev / 1.5 + (len(s) - dev) / 3.6)


if __name__ == "__main__":
    a = sys.argv
    if len(a) < 2 or a[1] in ("-h", "--help"):
        print(__doc__)
        sys.exit(2)
    opt = dict(zip(a[2::2], a[3::2]))
    txt = Path(opt["--input"]).read_text(encoding="utf-8") if "--input" in opt else ""
    bt = tuple(int(x) for x in opt["--beats"].split("-")) if "--beats" in opt else None
    p = build(a[1], opt.get("--ref", "R1"), txt, bt)
    sys.stdout.write(p + "\n")
    print(f"[packet] {a[1]} {opt.get('--ref', 'R1')} chars={len(p)} ~tokens={tokens_estimate(p)}", file=sys.stderr)
