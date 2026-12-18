"""Build the director's golden fixtures (tests/fixtures/director/*.json) from real evidence; run from the repo root.

train_robbery.json (BAD: every judge must reject it, with named fixes): the 2026-12-13 one-off as it is in sz/ws/episodes/train-robbery
  rows = sz_rules story + voice (run 2026-12-14 on the episode) + animatic, sound, final, publish (the 2026-12-13 run, proof logs; the
  'staging + proofs' row carries the 2026-12-14 stagecheck line); stagecheck = 2026-12-14 run with the hand rules (round sacks, hand-jump);
  needs = what lines.json declares (nothing); years = what the story names (1963); modules = what film.js imports (props/express.js).
green_rough.json (GOOD: it passes when the judge sees nothing wrong): the green test episode through the animatic stage
  (sz/ours/tests/green_episode.sh, 2026-12-14): rows = qc/green-test/rules.json, stagecheck = its stagecheck.json, grips = its grip crops
  (file names only), checker_r3 = the real round-3 checker answer (2026-12-13, parcel read as unheld: a hand finding).
  Since 1f3 (2026-12-15) it is the FIXED film (green_episode/film.js with the current lib/staging.js; its rules.json, stagecheck.json and
  grips.json copied to proof/2026-12-15_director1f3/green/).
green_1f2.json (BAD on machine rows alone): the frozen 14 Dec film (green_1f2/, `green_episode.sh 1f2`): the 1f2 rows with the staging row
  failing and the 1f3 stagecheck of that film (hand-in-surface, take-jump, hand-snap, hand-absent).
green_rough_1f2_old.json: the 1f2 green fixture as it was (no 1f3 rules), with claude_work_1f2_verdicts.json (the 1f2 director's verdicts
  on it and on train_robbery.json): Claude's work must still get exactly those.

    python sz/ours/tests/director_fixtures.py
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import director

LOCAL = Path("C:/Users/Asus/shorts-bot-local/proof")
OLD, NEW, NEW3 = LOCAL / "2026-12-13_szrules", LOCAL / "2026-12-14_director1f", LOCAL / "2026-12-15_director1f3" / "green"
WS = ROOT / "sz" / "ws"
OUT = ROOT / "tests" / "fixtures" / "director"


def log_rows(path: Path) -> list[dict]:
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^(ok  |FAIL) (\w+)\s+(.+?)\s{2,}(.*?)(?:\s+\[(.+)\])?$", line)
        if m:
            rows.append({"stage": m.group(2), "rule": m.group(3).strip(), "ok": m.group(1) == "ok  ", "detail": m.group(4).strip()[:300], "evidence": m.group(5) or ""})
    return rows


def slim_sc(sc: dict) -> dict:
    return {"findings": [{"rule": f.get("rule"), "t": f.get("t"), "who": f.get("who"), "msg": re.sub(r"\s+", " ", f.get("msg", ""))[:200]} for f in sc["findings"]],
            "cuts": sc.get("cuts", [])}


def train():
    ep = WS / "episodes" / "train-robbery"
    sc = json.loads((NEW / "train" / "stagecheck.json").read_text(encoding="utf-8"))
    line = [x for x in (NEW / "train" / "stagecheck.log").read_text(encoding="utf-8").splitlines() if x.startswith("STAGECHECK")][-1]
    anim = log_rows(OLD / "train" / "rules_animatic.log")
    for r in anim:
        if r["rule"] == "staging + proofs":
            r["detail"] = line
    rows = (json.loads((NEW / "train" / "rules_story.json").read_text(encoding="utf-8"))["rows"]
            + json.loads((NEW / "train" / "rules_voice.json").read_text(encoding="utf-8"))["rows"] + anim
            + log_rows(OLD / "train" / "rules_sound_final_publish.txt"))
    return {"about": __doc__.split("\n\n")[1].split("green_rough.json")[0].strip(), "step": "final", "round": 0, "done_steps": [],
            "rules": rows, "stagecheck": slim_sc(sc), "needs": director.needs_of(ep), "modules": director.modules_of(ep), "direct": director.modules_of(ep, direct=True), "years": director.story_years(ep)}


def green():
    ep = WS / "episodes" / "green-test"
    qc = NEW3
    grips = json.loads((qc / "grips.json").read_text(encoding="utf-8"))
    return {"about": "green test episode, rough step (good fixture): " + __doc__.split("green_rough.json")[1].split("\n\n")[0].strip(),
            "step": "rough", "round": 0, "done_steps": ["script", "look"],
            "rules": json.loads((qc / "rules.json").read_text(encoding="utf-8"))["rows"],
            "stagecheck": slim_sc(json.loads((qc / "stagecheck.json").read_text(encoding="utf-8"))),
            "needs": director.needs_of(ep), "modules": director.modules_of(ep), "direct": director.modules_of(ep, direct=True), "years": director.story_years(ep),
            "grips": [{**{k: g[k] for k in ("t", "prop", "moment", "hands")}, "file": Path(g["file"]).name} for g in grips],
            "checker_r3": json.loads((OLD / "green" / "verdict_animatic_r3.json").read_text(encoding="utf-8"))}


def green_1f2():
    old = json.loads((OUT / "green_rough_1f2_old.json").read_text(encoding="utf-8"))
    sc = json.loads((NEW3 / "stagecheck_1f2.json").read_text(encoding="utf-8"))
    line = [x for x in (NEW3 / "stagecheck_1f2.log").read_text(encoding="utf-8").splitlines() if x.startswith("STAGECHECK")][-1]
    rows = [dict(r, ok=False, detail=line) if r["rule"] == "staging + proofs" else r for r in old["rules"]]
    return {"about": "the frozen 14 Dec green film (green_1f2/) with the 1f3 rules: bad on machine rows alone", "step": "rough", "round": 0, "done_steps": ["script", "look"],
            "rules": rows, "stagecheck": slim_sc(sc), "needs": old["needs"], "modules": old["modules"], "direct": old["direct"], "years": old["years"], "grips": old["grips"]}


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in (("train_robbery.json", train), ("green_rough.json", green), ("green_1f2.json", green_1f2)):
        d = fn()
        (OUT / name).write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(name, len(d["rules"]), "rows,", len(d["stagecheck"]["findings"]), "stagecheck findings, film.js imports", d["direct"], d["years"], d["needs"])
