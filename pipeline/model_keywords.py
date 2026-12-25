"""Dio's keywords for making and judging models (sz/ours/MODEL_KEYWORDS.md): a menu, never a checklist. The maker picks the few a model needs and notes them
(entry "keywords": [{"k", "where"}]); the judge checks only those. A keyword nobody picked is no fault.

  python -m pipeline.model_keywords judge "<keyword>=<where>; <keyword>=<where>" <still> [<still> ...]     single stills of ONE model; one Opus call; exit 0 = passes
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

FILE = Path(__file__).resolve().parents[1] / "sz" / "ours" / "MODEL_KEYWORDS.md"
FILM_ONLY = ("CAMERA AND PICTURE", "SPEED")      # judged on the film, never on a bare model


def menu() -> dict:
    """{keyword: {group, what, api, refuse}} from the file's table."""
    out, group = {}, ""
    for row in FILE.read_text(encoding="utf-8").splitlines():
        c = [x.strip() for x in row.strip().strip("|").split(" | ")] if row.startswith("| ") else []
        if (m := re.match(r"\| \*\*(.+?)\*\* \|", row)):
            group = m.group(1)
        elif group and len(c) == 4:
            out[c[0]] = {"group": group, "what": c[1], "api": c[2], "refuse": c[3]}
    return out


def picked(entry: dict) -> list[dict]:
    """The keywords a model notes, as [{"k", "where"}]."""
    return [k if isinstance(k, dict) else {"k": str(k), "where": ""} for k in entry.get("keywords") or []]


def problems(entry: dict) -> list[str]:
    """Words that are not in the menu, and picks without a place. No list at all is no problem: an older model has none."""
    known = {k.lower() for k in menu()}
    return [f"{p.get('k')!r} is not in sz/ours/MODEL_KEYWORDS.md" for p in picked(entry) if str(p.get("k", "")).lower() not in known] + [
        f"{p['k']}: say where on the model it is used" for p in picked(entry) if str(p.get("k", "")).lower() in known and not str(p.get("where") or "").strip()]


def maker_packet(film: bool = True) -> str:
    """The menu for a maker's brief, short enough for the free models."""
    rows, group = [], ""
    for k, v in menu().items():
        if not film and v["group"] in FILM_ONLY:
            continue
        if v["group"] != group:
            group = v["group"]
            rows.append(f"{group}:")
        rows.append(f"- {k}: {v['what']} [{v['api']}]; wrong when {v['refuse']}")
    return ("MODEL KEYWORDS, a menu and not a checklist (owner: \"Only which are needed, that keywords only\"). For every model you build: 1. pick only the few keywords the real thing needs, never one that "
            "does not belong on it; 2. note them with their place in the model's entry in lines.json \"models\": \"keywords\": [{\"k\": \"clearcoat\", \"where\": \"the bonnet\"}]; 3. look at your picture: is any "
            "\"wrong when\" of YOUR keywords true? Repair it first. What moves on the real thing is its own part.\n" + "\n".join(rows))


def questions(entry: dict) -> list[str]:
    """What the judge is asked about this model: its own picked keywords, nothing else of the menu."""
    m = {k.lower(): (k, v) for k, v in menu().items()}
    mine = [(m[p["k"].lower()], p.get("where")) for p in picked(entry) if str(p.get("k", "")).lower() in m]
    out = [f"{k} ({where or 'the model'}): it should give {v['what']}. Wrong when: {v['refuse']}. Is it right?" for (k, v), where in mine if v["group"] not in FILM_ONLY]
    return out + ["Did the maker add a whole part, a motion or a surface effect that such a thing never has? Name it. (A small slip in a texture or a print is not meant.)"] if out else []


ASK = """You judge one 3D model for an animated series from its stills. Open EVERY picture. The maker picked these keywords for it. Judge only them, each in its place, as a viewer sees it.
The pictures have the size a viewer sees on a phone. Simple real things may stay simple. Something else you would have liked is no fault. One word per keyword:
yes = right. weak = it is there, but could be stronger; you would not send the model back for it. no = the "wrong when" is plainly true for the place as a whole and a viewer notices it at once.
unseen = no picture shows the place.
{rows}
x. Did the maker add a whole part, a motion or a surface effect that such a thing never has (glowing wood, chrome on cloth, a second handle)? A small slip in a texture, a print or a seam is not meant: that is "no".
Reply with ONLY JSON: {{"answers": {{"k1": "yes|weak|no|unseen", ...}}, "x": "yes|no", "faults": [{{"about": "k1 or x", "file": "<picture>", "where": "<part>", "what": "<what is wrong>", "fix": "<the change>"}}]}}"""


def judge(entry: dict, files: list, call=None) -> dict:
    """-> {ok, answers: {keyword: word}, faults}. "weak" and "unseen" do not refuse, they are told; no answer is never a pass. The first version (yes or no, sharp pictures) refused the pack's
    own crate for a print on its inside and the register that Dio had approved (proof/2026-12-25_model_keywords/v1)."""
    import shutil
    import tempfile

    from PIL import Image

    from pipeline.judge_quality import WIDTH, _parse, ask_opus

    bad = problems(entry)
    qs = questions(entry)
    if bad or not qs or not files:
        return {"ok": False, "why": "; ".join(bad) or "no keywords noted for this model, or no stills"}
    names = [p["k"] for p in picked(entry) if menu()[next(k for k in menu() if k.lower() == p["k"].lower())]["group"] not in FILM_ONLY]
    tmp = Path(tempfile.mkdtemp(prefix="keywords_"))
    try:
        for f in files:
            with Image.open(f) as im:
                im.convert("RGB").resize((WIDTH, round(im.height * WIDTH / im.width))).save(tmp / f"{Path(f).stem}.jpg", quality=90)
        small = sorted(map(str, tmp.glob("*.jpg")))
        j = _parse((call or ask_opus)(ASK.format(rows="\n".join(f"k{i}. {q}" for i, q in enumerate(qs[:-1], 1))) + "\n\nFILES: " + ", ".join(Path(f).name for f in small), small))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    said = j.get("answers") if isinstance(j.get("answers"), dict) else {}
    ans = {n: str(said.get(f"k{i}", "")).strip().lower() for i, n in enumerate(names, 1)}
    if any(a not in ("yes", "weak", "no", "unseen") for a in ans.values()) or str(j.get("x", "")).lower() not in ("yes", "no"):
        return {"ok": False, "why": "the judge did not answer every keyword", "answers": ans}
    return {"ok": "no" not in ans.values() and str(j["x"]).lower() == "no", "answers": ans, "extra": str(j["x"]).lower(), "faults": [f for f in j.get("faults") or [] if isinstance(f, dict)]}


def main(argv: list[str]) -> int:
    if len(argv) < 3 or argv[0] != "judge":
        print(__doc__)
        return 2
    entry = {"keywords": [dict(zip(("k", "where"), (x.strip() for x in (p + "=").split("=")[:2]), strict=True)) for p in argv[1].split(";") if p.strip()]}
    res = judge(entry, argv[2:])
    print(json.dumps(res, ensure_ascii=False, indent=1))
    return int(not res["ok"])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
