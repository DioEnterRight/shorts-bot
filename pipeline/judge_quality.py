"""Is a model BUILT as well as the pack's own? (1f5; Dio, 24 Dec: models passed every check and still looked stiff, boxy and plain.)

Asked "is ours as good as these references?", the judge said no to everything, the pack's own models too: it looks for faults in whatever is called ours
(blind_q1.json: 3 of 3 pack models refused). So nobody is told what is ours: our pictures and real engine renders of the pack's modules (models/quality_refs) go to the
judge shuffled, under neutral names, and every picture gets six numbers. Code compares them. Two rounds, each in another order, are averaged.

  passes = the model's mean is at most BELOW under the references' mean AND no picture of it is under FLOOR
Both numbers come from score_s1.json (24 Dec, six rounds, Claude): the five pack pictures against three models of ours that must fail. That is a small sample: see JUDGE.md.
"""

from __future__ import annotations

import json
import random
import re
import shutil
import tempfile
from pathlib import Path

REFS = Path(__file__).resolve().parents[1] / "sz" / "ours" / "models" / "quality_refs"
KEYS = ("design", "shape", "surface", "detail", "life", "light")
BELOW, FLOOR, ROUNDS, MOST = .6, 2.9, 2, 8      # MOST: pictures of the model per round (the references come on top)
ASK = """You compare renders of 3D models from different makers, all for the same animated series. The subjects differ; judge only how well each thing is BUILT, not how
interesting it is or how it is framed. Open EVERY picture first. Then give each picture six whole numbers from 1 to 5 (use the whole range, compare the pictures with each other):
design: a designed thing with a recognisable outline (5) or boxes stuck together (1)
shape: curves, tapers, mouldings, bevelled edges that catch light (5) or raw boxes and straight frames (1)
surface: each material reads as itself, with grain, wear and the right gloss (5) or flat or stretched colour (1)
detail: big, middle and small forms, nothing large left bare (5) or bare and repeated (1)
life: looks used and placed by people (5) or copied, lined up, empty (1)
light: light shapes the thing, contact shadows ground it (5) or evenly lit and pasted on (1)
An empty stage outside the thing is no fault. Reply with ONLY JSON: {"<file>": {"design": n, "shape": n, "surface": n, "detail": n, "life": n, "light": n, "weakest": "<where: what -> change>"}, ...}"""


def _parse(raw) -> dict:
    m = re.search(r"\{.*\}", str(raw or ""), re.DOTALL)
    try:
        j = json.loads(m.group()) if m else {}
    except ValueError:
        return {}
    return j if isinstance(j, dict) else {}


def score_round(files: list, refs: list, call, seed: str) -> dict:
    """One blind round -> {picture path: {six numbers, "weakest"}}; {} when a picture has no full set of numbers (never a guess). call(prompt, files) -> text."""
    src = [str(f) for f in [*files, *refs]]
    random.Random(seed).shuffle(src)
    tmp = Path(tempfile.mkdtemp(prefix="look_"))
    try:
        names = {f"p{i:02d}{Path(f).suffix.lower()}": f for i, f in enumerate(src, 1)}
        for n, f in names.items():
            shutil.copyfile(f, tmp / n)
        j = _parse(call(ASK + "\n\nFILES: " + ", ".join(names), [str(tmp / n) for n in names]))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    ok = lambda v: isinstance(v, dict) and all(type(v.get(k)) in (int, float) and 1 <= v[k] <= 5 for k in KEYS)
    return {f: j[n] for n, f in names.items()} if all(ok(j.get(n)) for n in names) else {}


def verdict(rounds: list[dict], files: list, refs: list) -> dict:
    """The numbers of the rounds -> {ok, ours, refs, lowest, below: the keys furthest under the references, weakest: the judge's words}."""
    mean = lambda v: sum(v) / len(v)
    pic = lambda f, keys=KEYS: mean([r[str(f)][k] for r in rounds for k in keys])
    ours, them = mean([pic(f) for f in files]), mean([pic(f) for f in refs])
    low = min(files, key=pic)
    gap = {k: mean([pic(f, (k,)) for f in files]) - mean([pic(f, (k,)) for f in refs]) for k in KEYS}
    order = sorted(files, key=pic)
    return {"ok": ours >= them - BELOW - 1e-9 and pic(low) >= FLOOR - 1e-9, "ours": round(ours, 2), "refs": round(them, 2), "lowest": [Path(str(low)).name, round(pic(low), 2)],
            "below": sorted(KEYS, key=lambda k: gap[k])[:3], "gap": {k: round(v, 2) for k, v in gap.items()}, "weakest": [f"{Path(str(f)).name}: {rounds[0][str(f)].get('weakest', '')}" for f in order[:3]]}


def check(files: list, call, refs: list | None = None, rounds: int = ROUNDS) -> dict:
    """The quality of one model from its pictures. No full answer in a round = one more try, then ok False with "why" (nobody vouched for it: never a pass)."""
    refs = refs or sorted(REFS.glob("*.jpg"))
    files = list(files)
    if not files or not refs:
        return {"ok": False, "why": "no pictures of the model or no reference pictures"}
    if len(files) > MOST:      # evenly over the angles
        files = [files[round(i * (len(files) - 1) / (MOST - 1))] for i in range(MOST)]
    got: list[dict] = []
    for n in range(rounds + 1):
        if len(got) < rounds:
            try:
                r = score_round(files, refs, call, f"{Path(str(files[0])).name}|{n}")
            except Exception as e:  # noqa: BLE001 - a judge that fails gives no numbers
                print(f"quality: no numbers ({str(e)[:120]})")
                r = {}
            got += [r] if r else []
    return verdict(got, files, refs) if len(got) == rounds else {"ok": False, "why": "the judge did not give every picture its numbers"}


def fixes(res: dict) -> list[dict]:
    """A result under the level -> the director's fixes (step model): the three measures furthest under the pack, and the judge's weakest places."""
    if res.get("ok"):
        return []
    if res.get("why"):
        return [{"kind": "quality:unanswered", "about": "model", "what": res["why"], "where": "quality", "fix": "ask the quality judge again"}]
    head = {"kind": "quality:level", "about": "model", "where": f"lowest picture {res['lowest'][0]} ({res['lowest'][1]})", "fix": "build it at the level of sz/ours/models/quality_refs: first " + ", ".join(res["below"]),
            "what": f"built below the pack's own models: {res['ours']} of 5 against {res['refs']} (at most {BELOW} under it, no picture under {FLOOR}); weakest in {', '.join(res['below'])}"}
    return [head] + [{"kind": "quality:weakest", "about": "model", "what": w, "where": w.split(":")[0], "fix": w.split("->")[-1].strip()} for w in res["weakest"]]


def main(argv: list[str]) -> int:
    """python -m pipeline.judge_quality <picture> [picture ...]: the pictures of ONE model (its angles; stills, no sheets). Costs two Claude calls."""
    from pipeline import director

    res = check(argv, lambda p, f: director.ask_claude(p, f, cwd=str(Path(f[0]).parent)))
    print(json.dumps(dict(res, fixes=fixes(res)), ensure_ascii=False, indent=1))
    return int(not res["ok"])


if __name__ == "__main__":
    import sys

    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
