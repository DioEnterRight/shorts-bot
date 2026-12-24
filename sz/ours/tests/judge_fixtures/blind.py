"""Asks the real judge the picture questions of pipeline/judge_rules.py about every fixture picture, once each and blind: the judge gets one picture
under a random name and the plain packet a film would have (what the sentence says, which hand carries what), never the fixture's name.

  python sz/ours/tests/judge_fixtures/blind.py <proof folder> [round name] [fixture ...]

Writes <proof folder>/blind_<round>.json (prompt sizes, raw answers, right or wrong). It costs one Claude call per fixture; no test runs it."""

import json
import random
import shutil
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT))
from pipeline import director
from pipeline import judge_rules as jr

FIX = ROOT / "tests" / "fixtures" / "judge"
ROOF = "place: the whole film stays on one flat roof between black water tanks"
GOOD_CUES = [{"t": 0, "event": "ambience: wind on a roof, a far city"}, {"t": .8, "event": "one step on concrete"}, {"t": 1.6, "event": "a knock on an empty plastic tank"}]
BAD_CUES = [{"t": 0, "event": "ambience: harbour waves and gulls"}, {"t": .8, "event": "a ship's horn"}, {"t": 1.6, "event": "a heavy safe door slams"}]
# case: picture, the sentence of the film, what it asks, what is right. Text only: the judge never sees the case's name.
CASES = {
    "gap_ok_crate": ("gap_ok_crate", "The crate stood in the yard.", {}, "none"), "gap_ok_cupboard": ("gap_ok_cupboard", "She opened the cupboard.", {}, "open|none"),
    "gap_ok_wheel": ("gap_ok_wheel", "Only one wheel of the cart was left.", {}, "open|none"), "gap_bad_hole": ("gap_bad_hole", "The crate stood in the yard.", {}, "hole"),
    "gap_bad_missing": ("gap_bad_missing", "The sealed crate stood in the yard.", {}, "missing|hole"), "gap_bad_clip": ("gap_bad_clip", "A crate and a barrel stood in the yard.", {}, "clip"),
    "hand_ok_lamp": ("hand_ok_lamp", "He carried the lamp into the yard.", {"prop": "lamp", "hands": "hero L"}, "ok"),
    "hand_ok_box": ("hand_ok_box", "He carried the box into the yard.", {"prop": "box", "hands": "hero L, hero R"}, "ok"),
    "hand_bad_gap": ("hand_bad_gap", "He carried the lamp into the yard.", {"prop": "lamp", "hands": "hero L"}, "gap|hidden"),
    "hand_bad_inside": ("hand_bad_inside", "He carried the box into the yard.", {"prop": "box", "hands": "hero L"}, "inside"),
    "hand_bad_odd": ("hand_bad_odd", "He carried the knife into the yard.", {"prop": "knife", "hands": "hero L"}, "odd"),
    "hand_bad_hidden": ("hand_bad_hidden", "He carried the lamp into the yard.", {"prop": "lamp", "hands": "hero L"}, "hidden|gap"),
    "variety_ok": ("place_roof", "He checked the tanks.", {"variety": [ROOF]}, "yes"), "variety_bad": ("place_kitchen", "He checked the tanks.", {"variety": [ROOF]}, "no"),
    "sound_ok": ("place_roof", "He checked the tanks.", {"sound": {"cues": GOOD_CUES, "music_plan": {"track": "soft plucked strings", "mood": "calm, curious"}}}, "yes"),
    "sound_bad": ("place_roof", "He checked the tanks.", {"sound": {"cues": BAD_CUES, "music_plan": {"track": "battle drums and brass", "mood": "war"}}}, "no"),
}


def run(name: str) -> dict:
    pic, line, extra, right = CASES[name]
    tmp = Path(tempfile.mkdtemp(prefix="look_"))
    f = tmp / f"p{random.randrange(1000, 9999)}.jpg"
    shutil.copyfile(FIX / f"{pic}.jpg", f)
    pk = {"step": "look", "files": [str(f)], "grips": [], "lines": [{"id": "l1", "text": line}]}
    if "prop" in extra:
        pk["grips"] = [{"id": "g00", "file": str(f), "t": 1.0, "moment": "carry", **extra}]
    elif name.startswith("gap"):
        pk["gaps"] = True
    pk.update({k: extra[k] for k in ("variety", "sound") if k in extra})
    body = {k: pk[k] for k in ("lines", "sound") if k in pk}
    body.update(files=[f.name], grips=[dict(g, file=f.name) for g in pk["grips"]])
    prompt = ("You are the judge of one animated short. You did not make it.\n" + jr.rules("look") + "\n\n" + jr.ask(pk) + "\n\nPACKET:\n" + json.dumps(body, ensure_ascii=False) + "\n\n" + jr.form(pk))
    try:
        raw = director.ask_claude(prompt, [str(f)], cwd=str(tmp))
        a = director._json(raw) or {}
    except Exception as e:  # noqa: BLE001
        raw, a = f"NO ANSWER: {e}", {}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if "prop" in extra:
        word = (a.get("hands") or {}).get("g00")
    elif name.startswith("gap"):
        word = (a.get("gaps") or {}).get("v01")
    elif name.startswith("variety"):
        word = (a.get("variety") or {}).get("o2")
    else:                                    # the first three sound questions: mood, place, weight of the cues (one still shows no events)
        got = [str((a.get("sound") or {}).get(f"s{i}")) for i in (1, 2, 3)]
        word = "no" if "no" in got else "yes" if got == ["yes"] * 3 else "/".join(got)
    blocking = [x for x in a.get("findings") or [] if jr.sort_finding(x, {"files": [f.name]}, asked=True) == "block"]
    good = "_ok" in name
    return {"case": name, "answer": word, "expected": right, "word_right": word in right.split("|"), "blocking": len(blocking), "good_left_alone": not blocking if good else None,
            "prompt_chars": len(prompt), "raw": raw}


if __name__ == "__main__":
    out, rnd, only = Path(sys.argv[1]), (sys.argv[2:] or ["r1"])[0], sys.argv[3:] or list(CASES)
    random.shuffle(only)
    with ThreadPoolExecutor(3) as ex:
        rows = sorted(ex.map(run, only), key=lambda r: r["case"])
    out.mkdir(parents=True, exist_ok=True)
    (out / f"blind_{rnd}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    for r in rows:
        print(r["case"], r["answer"], "RIGHT" if r["word_right"] else f"WRONG (expected {r['expected']})", f"blocking {r['blocking']}")
