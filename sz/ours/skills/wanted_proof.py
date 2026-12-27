"""Does the judge know the script? The same odd picture (a red box with a see-through band and a golden ball in it) is read twice as a look picture: once the line says that we see inside, once it does not. The first
must pass, the second must be caught.   python sz/ours/skills/wanted_proof.py <the picture of smoke.py: org/ws/qc/smoke/inside/t2.00.jpg> <result.json>"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from concurrent.futures import ThreadPoolExecutor

from pipeline import director

SAID = "Inside the plain red box hides a small golden ball."
WANT = {"id": "i1", "what": "see-inside", "who": "the red box", "line": "l1", "to": None, "proof": "Inside the plain red box", "looks": "a clear band across the box shows the golden ball in it", "said": SAID}


def read(case: tuple) -> dict:
    name, line, wanted, pic = case
    packet = {"episode": "box", "step": "look", "film_sha": "f1", "files": [pic], "grips": [], "style_refs": [], "lines": [{"id": "l1", "text": line, "shows": ["red box"]}], "needs": None, "questions": [],
              "machine": {"verdict": "pass", "fixes": []}, "ev": {}, "gaps": True, **({"intended": wanted} if wanted else {})}
    v = director.judge(packet, {"verdict": "pass", "fixes": []})
    about = [f for f in v.get("fixes") or [] if f.get("about") == "gap" or "gap" in str(f.get("kind")) or "see" in str(f.get("what")).lower()]
    return {"case": name, "verdict": v.get("verdict"), "judge": v.get("judge"), "gap_faults": [f.get("what") for f in about], "all": [f.get("what") for f in v.get("fixes") or []], "intended": ((v.get("answer") or {}).get("intended"))}


if __name__ == "__main__":
    pic = str(Path(sys.argv[1]).resolve())
    with ThreadPoolExecutor(2) as pool:
        got = list(pool.map(read, [("the line wants it", SAID, [WANT], pic), ("no line wants it", "A plain red box stands on the counter all day.", None, pic)]))
    Path(sys.argv[2]).write_text(json.dumps(got, ensure_ascii=False, indent=1), encoding="utf-8")
    ok = not got[0]["gap_faults"] and bool(got[1]["gap_faults"])
    print(json.dumps(got, ensure_ascii=False)[:1800], "\nWANTED", "PASSED" if ok else "FAILED")
    raise SystemExit(not ok)
