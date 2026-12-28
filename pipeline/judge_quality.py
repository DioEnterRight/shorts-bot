"""Is a model BUILT as well as the pack's own? (1f5; Dio, 24 Dec: models passed every check and still looked stiff, boxy and plain.)

Asked "is ours as good as these references?", the judge said no to everything, the pack's own models too: it looks for faults in whatever is called ours
(blind_q1.json: 3 of 3 pack models refused). So nobody is told what is ours: our pictures and real engine renders of the pack's modules (models/quality_refs/place or
/prop) go to the judge shuffled, all in one size, under neutral names, and every picture gets its numbers. Two rounds, each in another order, are averaged.

  passes = no picture of the model is under FLOOR          (one weak side is what a viewer sees; the references only keep the judge's scale steady)
FLOOR comes from Opus on 24 Dec (score_s3_opus.json): every pack picture 2.83 or more, and each model of ours that must fail has a picture at 2.2 or less. Sonnet could not
tell the clock from the pack (score_s2.json), so this judge is Opus. "life" counts only for a place: a prop alone on a stage has none. Small sample: see JUDGE.md.

HOW FAR TO TRUST IT (hard set, 25 Dec, judge/hard/RESULT.md): an adviser, not a gate. It refused 9 of 26 good models (plain things: a hoist, a notice board, a stove, paper)
and passed 1 of 7 rejected ones (the park bench). Two clearer wordings gained nothing; known bad pictures beside it moved good and bad up alike. None was kept.
"""

from __future__ import annotations

import json
import random
import re
import shutil
import tempfile
from pathlib import Path

from PIL import Image

REFS = Path(__file__).resolve().parents[1] / "sz" / "ours" / "models" / "quality_refs"
KEYS = ("design", "shape", "surface", "detail", "life", "light")
FLOOR, NEAR, ROUNDS, MOST, WIDTH, MODEL = 2.6, .3, 2, 8, 405, "opus"      # MOST: pictures of the model per round (the references come on top)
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
        names = {f"p{i:02d}.jpg": f for i, f in enumerate(src, 1)}
        for n, f in names.items():      # one size for all: a sharper picture is no better model
            with Image.open(f) as im:
                im.convert("RGB").resize((WIDTH, round(im.height * WIDTH / im.width))).save(tmp / n, quality=90)
        j = _parse(call(ASK + f"\n\nROUND {seed.rsplit('|', 1)[-1]}, FILES: " + ", ".join(names), [str(tmp / n) for n in names]))      # the round is named: a skill keeps an answer by its words
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    ok = lambda v: isinstance(v, dict) and all(type(v.get(k)) in (int, float) and 1 <= v[k] <= 5 for k in KEYS)
    return {f: j[n] for n, f in names.items()} if all(ok(j.get(n)) for n in names) else {}


def verdict(rounds: list[dict], files: list, refs: list, place: bool = True) -> dict:
    """The numbers of the rounds -> {ok, ours, refs, pictures, below: the measures furthest under the references, weakest: the judge's words for the lowest pictures}."""
    keys = [k for k in KEYS if place or k != "life"]

    def pic(f, ks=keys):
        return sum(r[str(f)][k] for r in rounds for k in ks) / len(rounds) / len(ks)

    def mean(v):
        return sum(v) / len(v)

    order = sorted(files, key=pic)
    gap = {k: mean([pic(f, [k]) for f in files]) - mean([pic(f, [k]) for f in refs]) for k in keys}
    return {"ok": pic(order[0]) >= FLOOR - 1e-9, "ours": round(mean([pic(f) for f in files]), 2), "refs": round(mean([pic(f) for f in refs]), 2),
            "pictures": {Path(str(f)).name: round(pic(f), 2) for f in order}, "below": sorted(keys, key=lambda k: gap[k])[:3],
            "weakest": [f"{Path(str(f)).name}: {rounds[0][str(f)].get('weakest', '')}" for f in order[:3] if pic(f) < FLOOR]}


def ask_opus(prompt: str, files: list[str]) -> str:
    from pipeline import brain

    return brain._call_claude(prompt + "\n\nOpen each with the Read tool, several in one turn:\n" + "\n".join(files), "Read", len(files) + 10, None, str(Path(files[0]).parent), 1800, MODEL, None)


def check(files: list, place: bool, call=ask_opus, refs: list | None = None, rounds: int = ROUNDS) -> dict:
    """The quality of one model from its pictures. No full answer in a round = one more try, then ok False with "why" (nobody vouched for it: never a pass)."""
    refs = refs or sorted((REFS / ("place" if place else "prop")).glob("*.jpg"))
    files = list(files)
    if not files or not refs:
        return {"ok": False, "why": "no pictures of the model or no reference pictures"}
    if len(files) > MOST:      # evenly over the angles
        files = [files[round(i * (len(files) - 1) / (MOST - 1))] for i in range(MOST)]
    got: list[dict] = []
    first = rounds
    tries, spare = 0, 1      # one round may fail
    while len(got) < rounds and tries < rounds + spare:
        try:
            r = score_round(files, refs, call, f"{Path(str(files[0])).name}|{tries}")
        except Exception as e:  # noqa: BLE001 - a judge that fails gives no numbers
            print(f"quality: no numbers ({str(e)[:120]})")
            r = {}
        tries += 1
        got += [r] if r else []
        if len(got) == rounds == first and abs(min(verdict(got, files, refs, place)["pictures"].values()) - FLOOR) <= NEAR:
            rounds *= 2      # a score moves about .3 between runs: so near the line it is asked twice as often
    return verdict(got, files, refs, place) if len(got) == rounds else {"ok": False, "why": "the judge did not give every picture its numbers"}


ASK_PAIR = """Two pictures, A and B, show the same subject by two makers for the same animated series. Open both. Judge only how well it is BUILT and made to look: design and
outline, shapes and edges, materials, detail, signs of use, light. Not the exact camera or which is prettier in taste. Which one is better, and by how much?
clear = a viewer sees it at once on a phone. slight = you must look twice. equal = no real difference in level.
Then name the three biggest things the weaker one lacks, most important first: where, what is missing, the change that closes the gap. None when equal.
Reply with ONLY JSON: {"better": "A|B|equal", "by": "clear|slight|equal", "gaps": ["<where: what is missing -> change>", "...", "..."]}"""


def reaches(ours, target, call=ask_opus, rounds: int = ROUNDS) -> dict:
    """Does our picture reach the picture the owner wants (same subject, same view)? Asked blind as A and B, each round the other way round.
    -> {ok, says: per round "target clear" ..., gaps: the three biggest}. Not ok = the target is clearly better in any round, or no answer."""
    says, gaps = [], []
    for n in range(rounds):
        order = [ours, target] if (n + sum(Path(str(ours)).name.encode())) % 2 else [target, ours]      # each round the other way round
        tmp = Path(tempfile.mkdtemp(prefix="look_"))
        try:
            for name, f in zip("AB", order, strict=True):
                with Image.open(f) as im:
                    im.convert("RGB").resize((WIDTH, round(im.height * WIDTH / im.width))).save(tmp / f"{name}.jpg", quality=90)
            j = _parse(call(ASK_PAIR, [str(tmp / "A.jpg"), str(tmp / "B.jpg")]))
        except Exception as e:  # noqa: BLE001 - no answer is never a pass
            print(f"quality: no comparison ({str(e)[:120]})")
            j = {}
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        better, by = str(j.get("better", "")).strip().upper(), str(j.get("by", "")).strip().lower()
        if better not in ("A", "B", "EQUAL") or by not in ("clear", "slight", "equal"):
            return {"ok": False, "why": "the judge did not compare the picture with the target"}
        who = "equal" if "EQUAL" in (better, by.upper()) else "ours" if order["AB".index(better)] is ours else "target"
        says.append("equal" if who == "equal" else f"{who} {by}")
        if who == "target" and not gaps:
            gaps = [str(g) for g in j.get("gaps") or []][:3]
    return {"ok": "target clear" not in says, "says": says, "gaps": gaps}


ASK_BETTER = """Each picture shows TWO versions of the SAME kind of thing side by side, left and right, for an animated series. Leave out what it stands on, the framing, the light and small extras lying about.
Which is BUILT with more care? Look at: does the outline look like the real thing; are edges rounded and joints made, or raw boxes and tubes pushed into each other; does each material read as itself, with grain, wear and the
right gloss, or as one flat colour; are the parts there that the real thing has.
clear = a viewer sees the difference in care at once on a phone. slight = you must look twice. equal = no real difference. Two pictures can be the same version: then say equal.
Open every picture. Reply with ONLY JSON: {"<file>": {"better": "left|right|equal", "by": "clear|slight|equal", "why": "<up to 12 words about the weaker one>"}, ...}"""


def beside(left, right, to: Path, h: int = 640, w: int = 520) -> None:
    """Two pictures as one, equally high, nobody named."""
    ims = []
    for f in (left, right):
        with Image.open(f) as im:
            i = im.convert("RGB").resize((round(im.width * h / im.height), h))
        ims.append(i if i.width <= w else i.crop(((i.width - w) // 2, 0, (i.width + w) // 2, h)))
    s = Image.new("RGB", (ims[0].width + 24 + ims[1].width, h), "white")
    s.paste(ims[0], (0, 0))
    s.paste(ims[1], (ims[0].width + 24, 0))
    s.save(to, quality=90)


def better(pairs: list[tuple], call=ask_opus) -> dict:
    """Is the new model clearly better built than the old one of the SAME thing? pairs = (new, old) pictures, two are enough; each is shown both ways round, in one call.
    -> says "clear" = done; "slight" = better, but not at a glance: look yourself or build another round; "no" = equal or worse: not done; "" = no full answer (never a pass).
    Tried on 26 December 2026 on ten sets of our models (proof 2026-12-26_old_new_judge): the direction was right in every picture, the same version was always called equal; "clear" is strict.
    Different things (a stool against a bus) it cannot compare: a trial with good and with poor anchors did not separate them."""
    with tempfile.TemporaryDirectory(prefix="better_") as td:
        key, files = {}, []
        for i, (new, old) in enumerate(pairs):
            for left in ((True, False) if i % 2 else (False, True)):
                f = Path(td) / f"p{len(files) + 1}.jpg"
                beside(new if left else old, old if left else new, f)
                key[f.name] = "left" if left else "right"
                files.append(str(f))
        try:
            j = _parse(call(ASK_BETTER + "\n\nFILES: " + ", ".join(key), files))
        except Exception as e:  # noqa: BLE001 - no answer is never a pass
            print(f"quality: no comparison ({str(e)[:120]})")
            j = {}
    seen, why = [], []
    for name, side in key.items():
        v = j.get(name) or {}
        b, by = str(v.get("better", "")).strip().lower(), str(v.get("by", "")).strip().lower()
        if b not in ("left", "right", "equal") or by not in ("clear", "slight", "equal"):
            return {"says": "", "why": "the judge did not compare every picture"}
        seen.append("equal" if "equal" in (b, by) else f"{'new' if b == side else 'old'} {by}")
        if v.get("why") and v["why"] not in why:
            why.append(str(v["why"]))
    n = sum(s.startswith("new") for s in seen)
    says = "no" if n <= len(seen) / 2 or any(s.startswith("old") for s in seen) else "clear" if seen.count("new clear") > len(seen) / 2 else "slight"
    return {"says": says, "pictures": seen, "weaker": why[:3]}


def target_fixes(res: dict, picture: str) -> list[dict]:
    if res.get("ok"):
        return []
    if res.get("why"):
        return [{"kind": "quality:unanswered", "about": "model", "what": res["why"], "where": picture, "fix": "ask the quality judge again"}]
    return [{"kind": "quality:target", "about": "model", "what": g, "where": picture, "fix": g.split("->")[-1].strip()} for g in res["gaps"] or ["the picture the owner wants is clearly better"]]


def fixes(res: dict) -> list[dict]:
    """A result under the level -> the director's fixes (step model): the three measures furthest under the pack, and the judge's weakest places."""
    if res.get("ok"):
        return []
    if res.get("why"):
        return [{"kind": "quality:unanswered", "about": "model", "what": res["why"], "where": "quality", "fix": "ask the quality judge again"}]
    low, n = next(iter(res["pictures"].items()))
    head = {"kind": "quality:level", "about": "model", "where": low, "fix": "build it at the level of sz/ours/models/quality_refs: first " + ", ".join(res["below"]),
            "what": f"built below the pack's own models: {low} has {n} of 5, every picture needs {FLOOR} (this model {res['ours']}, the pack {res['refs']}); weakest in {', '.join(res['below'])}"}
    return [head] + [{"kind": "quality:weakest", "about": "model", "what": w, "where": w.split(":")[0], "fix": w.split("->")[-1].strip()} for w in res["weakest"]]


def main(argv: list[str]) -> int:
    """python -m pipeline.judge_quality place|prop <picture> [picture ...]      the pictures of ONE model (its angles; single stills, no sheets). Two Opus calls.
    python -m pipeline.judge_quality target <ours> <wanted> [<ours> <wanted> ...]   each picture against the owner's picture of the same view. Two Opus calls a pair.
    python -m pipeline.judge_quality better <new> <old> [<new> <old>]                 the new model beside its old version (old_model.py draws that one). One Opus call.
    Exit 0 = passes (better: only "clear")."""
    if len(argv) < 2 or argv[0] not in ("place", "prop", "target", "better") or (argv[0] in ("target", "better") and len(argv) % 2 == 0):
        print(main.__doc__)
        return 2
    if argv[0] == "better":
        res = better(list(zip(argv[1::2], argv[2::2], strict=True)))
        print(json.dumps(res, ensure_ascii=False, indent=1))
        return int(res["says"] != "clear")
    if argv[0] == "target":
        pairs = [(a, b, reaches(a, b)) for a, b in zip(argv[1::2], argv[2::2], strict=True)]
        print(json.dumps([dict(r, ours=a, target=b, fixes=target_fixes(r, Path(a).name)) for a, b, r in pairs], ensure_ascii=False, indent=1))
        return int(not all(r["ok"] for *_, r in pairs))
    res = check(argv[1:], argv[0] == "place")
    print(json.dumps(dict(res, fixes=fixes(res)), ensure_ascii=False, indent=1))
    return int(not res["ok"])


if __name__ == "__main__":
    import sys

    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
