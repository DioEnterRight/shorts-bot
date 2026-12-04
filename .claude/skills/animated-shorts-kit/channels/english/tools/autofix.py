#!/usr/bin/env python3
"""Deterministic repairs BEFORE the model repair loop. Free models fail mostly on mechanics, not story: a markdown fence
around the JSON, a trailing comma, 'Push' instead of 'push', an emphasis word that is not in the caption, a sound name
that does not exist, an overlay pointing at a word the beat never says. Everything with ONE obvious repair is repaired
here and printed as a FIX line; only real story/maths problems are left for the repair packet.

usage: python3 tools/autofix.py <ideas|script|publish|judge> <file.json|raw reply.txt> [--out fixed.json]
       (reads a raw model reply too: extracts the JSON object; exits 0, prints FIX lines; the validator decides)
Never touches: the voice line's words, numbers, the ledger amounts, the story - those are the model's and the validator's."""

import difflib
import json
import pathlib
import re
import sys
import unicodedata

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from common import PROFILES, PUNCT, schema, tokens  # noqa: E402

DISCLAIMER = "Kalpanik business kahani · aankde udaharan"
SYN = {  # common free-model synonyms -> the vocabulary (both skills; unknown keys are ignored)
    "smiling": "smile",
    "happy": "smile",
    "laughing": "laugh",
    "shocked": "shock",
    "surprised": "shock",
    "angry": "angry",
    "arms up": "arms_up",
    "cheer": "arms_up",
    "celebrate": "arms_up",
    "hands on hips": "hand_hip",
    "thinking": "head_scratch",
    "crossed arms": "arms_crossed",
    "talking": "talk",
    "pointing": "point",
    "waving": "wave",
    "walking": "walk",
    "standing": "idle",
    "close-up": "CU",
    "closeup": "CU",
    "close up": "CU",
    "medium": "MS",
    "medium shot": "MS",
    "wide": "WS",
    "wide shot": "WS",
    "full shot": "FS",
    "extreme close-up": "ECU",
    "medium close-up": "MCU",
    "zoom in": "push",
    "zoom out": "pull",
    "dolly in": "push",
    "dolly out": "pull",
    "push in": "push",
    "pull back": "pull",
    "evening": "dusk",
    "morning": "day",
    "noon": "day",
    "afternoon": "day",
    "indoor": "interior",
    "inside": "interior",
    "crossfade": "dissolve",
    "fade": "dissolve",
    "hard cut": "cut",
}


def extract_json(text):
    """the first complete JSON object in a model reply (fences, prose, trailing commas, smart quotes tolerated)"""
    t = text.strip().lstrip("﻿")
    t = re.sub(r"^```(?:json)?\s*|\s*```\s*$", "", t, flags=re.M)
    t = t.replace("“", '"').replace("”", '"').replace("‘", "'").replace("’", "'")
    start = t.find("{")
    if start < 0:
        raise ValueError("no JSON object in the reply")
    depth, inq, esc = 0, False, False
    for i in range(start, len(t)):
        c = t[i]
        if inq:
            esc = (c == "\\") and not esc
            if c == '"' and not esc:
                inq = False
            continue
        if c == '"':
            inq = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                t = t[start : i + 1]
                break
    t = re.sub(r",\s*([}\]])", r"\1", t)  # trailing commas
    t = re.sub(r"//[^\n\"]*\n", "\n", t)  # line comments outside strings (best effort)
    return json.loads(t)


def closest(v, options, fixes, where, cutoff=0.6):
    if v in options:
        return v
    s = str(v).strip()
    low = {str(o).lower(): o for o in options}
    for cand in (s, s.lower(), s.lower().replace(" ", "_"), s.lower().replace("-", "_"), SYN.get(s.lower(), "")):
        if cand in options:
            fixes.append(f"{where}: {v!r} -> {cand!r}")
            return cand
        if str(cand).lower() in low:
            fixes.append(f"{where}: {v!r} -> {low[str(cand).lower()]!r}")
            return low[str(cand).lower()]
    m = difflib.get_close_matches(s.lower(), list(low), 1, cutoff)
    if m:
        fixes.append(f"{where}: {v!r} -> {low[m[0]]!r}")
        return low[m[0]]
    return v


def strip_marks(s):
    """Roman screen text: drop diacritics (ā -> a), keep ASCII + ₹-free punctuation"""
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def by_schema(v, s, fixes, where="$"):
    """walk the doc with its schema: enum -> closest member, number -> clamp, too-long array -> trim; returns new value"""
    if "$ref" in s:
        s = schema(s["$ref"].replace(".schema.json", ""))
    if "enum" in s and v not in s["enum"] and isinstance(v, (str, int, float)):
        v = closest(v, s["enum"], fixes, where)
    t = s.get("type")
    if t == "integer" and isinstance(v, float) and v.is_integer():
        v = int(v)
    if t in ("number", "integer") and isinstance(v, str) and re.fullmatch(r"-?[\d,]+(\.\d+)?", v.strip()):
        v = float(v.replace(",", "")) if "." in v else int(v.replace(",", ""))
        fixes.append(f"{where}: number written as text")
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        lo, hi = s.get("minimum"), s.get("maximum")
        if lo is not None and v < lo:
            fixes.append(f"{where}: {v} -> {lo}")
            v = lo
        if hi is not None and v > hi:
            fixes.append(f"{where}: {v} -> {hi}")
            v = hi
    if isinstance(v, list):
        if "maxItems" in s and len(v) > s["maxItems"]:
            fixes.append(f"{where}: {len(v)} items -> {s['maxItems']}")
            v = v[: s["maxItems"]]
        if "items" in s:
            v = [by_schema(x, s["items"], fixes, f"{where}[{i}]") for i, x in enumerate(v)]
    if isinstance(v, dict) and "properties" in s:
        for k, sub in s["properties"].items():
            if k in v:
                v[k] = by_schema(v[k], sub, fixes, f"{where}.{k}")
    return v


def word_ref(at, words, fixes, where):
    """'word:X' that is not a word of the beat -> the closest word of the beat, else 'start'"""
    if not isinstance(at, str) or not at.startswith("word:"):
        return at
    w = at[5:].strip(PUNCT)
    if w in words:
        return at
    m = difflib.get_close_matches(w.lower(), [x.lower() for x in words], 1, 0.6)
    if m:
        orig = next(x for x in words if x.lower() == m[0])
        fixes.append(f"{where}: {at!r} -> 'word:{orig}'")
        return f"word:{orig}"
    fixes.append(f"{where}: {at!r} is not said in this beat -> 'start'")
    return "start"


def fix_script(doc, fixes):
    lang = doc.get("lang") or ("hi" if "family" in doc or str(doc.get("reference", "")).startswith("R") else "en")
    doc = by_schema(doc, schema("script"), fixes)
    roles = {c.get("role") for c in doc.get("cast", []) if isinstance(c, dict)}
    lim = PROFILES.get("overlay_limits", {})
    sfx_ok = PROFILES.get("sfx", [])
    for i, s in enumerate(doc.get("scenes") or doc.get("beats") or [], 1):
        if not isinstance(s, dict):
            continue
        W = f"beat {i}"
        if lang == "hi" and isinstance(s.get("caption"), str):
            c2 = strip_marks(s["caption"])
            if c2 != s["caption"]:
                fixes.append(f"{W} caption: diacritics removed")
                s["caption"] = c2
        words = [w.strip(PUNCT) for w in tokens(s.get("caption") if lang == "hi" else s.get("line", ""))]
        if s.get("emphasis") is not None and str(s["emphasis"]).strip(PUNCT) not in words and words:
            e = difflib.get_close_matches(str(s["emphasis"]).lower(), [w.lower() for w in words], 1, 0.6)
            new = next((w for w in words if w.lower() == e[0]), None) if e else max(words, key=len)
            fixes.append(f"{W} emphasis {s['emphasis']!r} -> {new!r}")
            s["emphasis"] = new
        if isinstance(s.get("people"), list):
            keep = [p for p in s["people"] if p in roles]
            if keep != s["people"]:
                fixes.append(f"{W} people: dropped {[p for p in s['people'] if p not in roles]} (not in the cast)")
                s["people"] = keep
        people = set(s.get("people") or [])
        acts = []
        for j, a in enumerate(s.get("acting") or []):
            if not isinstance(a, dict):
                continue
            if a.get("who") not in people:
                fixes.append(f"{W} acting {j + 1}: {a.get('who')!r} is not in this shot -> dropped")
                continue
            a["at"] = word_ref(a.get("at", "start"), words, fixes, f"{W} acting {j + 1}")
            acts.append(a)
        keep, seen = [], set()
        for a in acts:  # acting policy: a start pose + at most ONE change per person per beat (the first on a word)
            k = (a.get("who"), a.get("at") == "start")
            if k in seen:
                fixes.append(f"{W} acting: extra re-pose of {a.get('who')} dropped (max 1 change per person per beat)")
                continue
            seen.add(k)
            keep.append(a)
        acts = keep
        if "acting" in s:
            s["acting"] = acts
        sfx = []
        for j, x in enumerate(s.get("sfx") or []):
            if not (isinstance(x, list) and len(x) == 2):
                fixes.append(f"{W} sfx {j + 1}: not [time, name] -> dropped")
                continue
            name = closest(x[1], sfx_ok, fixes, f"{W} sfx {j + 1}") if sfx_ok else x[1]
            if sfx_ok and name not in sfx_ok:
                fixes.append(f"{W} sfx {j + 1}: unknown sound {x[1]!r} -> dropped")
                continue
            sfx.append([word_ref(x[0], words, fixes, f"{W} sfx {j + 1}"), name])
        if "sfx" in s:
            s["sfx"] = sfx
        for j, c in enumerate(s.get("camera") or []):
            if isinstance(c, dict):
                c["at"] = word_ref(c.get("at", "start"), words, fixes, f"{W} camera {j + 1}")
        ovs = []
        for j, o in enumerate(s.get("overlays") or []):
            if not isinstance(o, dict):
                continue
            o["at"] = word_ref(o.get("at", "start"), words, fixes, f"{W} overlay {j + 1}")
            for f, mx in lim.get(o.get("kind"), {}).items():
                if f in o and isinstance(o[f], str) and len(o[f]) > mx:
                    cut = o[f][:mx].rsplit(" ", 1)[0] if " " in o[f][:mx] else o[f][:mx]
                    fixes.append(f"{W} overlay {j + 1}: {o['kind']}.{f} trimmed to {len(cut)} chars")
                    o[f] = cut
            for f in ("head", "value", "text", "label", "title", "pre", "sub"):
                if isinstance(o.get(f), str):
                    o[f] = strip_marks(o[f]) if lang == "hi" else o[f]
            ovs.append(o)
        if "overlays" in s:
            s["overlays"] = ovs
        if isinstance(s.get("props"), list):  # optional 3D props: [{thing, color, label}] (things.json); bad ones dropped
            kinds = set(PROFILES.get("library", {}).get("things", []))
            keep = []
            for j, p in enumerate(s["props"][:3]):
                if isinstance(p, dict) and kinds:
                    p["thing"] = closest(p.get("thing", ""), sorted(kinds), fixes, f"{W} prop {j + 1}")
                    if p["thing"] in kinds:
                        if p.get("label"):
                            p["label"] = re.sub(r"[^A-Za-z0-9 &+\-.,!%/]", "", strip_marks(str(p["label"]))).upper()[:18]
                        keep.append(p)
                        continue
                fixes.append(f"{W} prop {j + 1}: unknown thing -> dropped")
            s["props"] = keep
    if lang == "hi":
        for f in ("title", "description"):
            if isinstance(doc.get(f), str):
                doc[f] = strip_marks(doc[f])
        for i, sc_ in enumerate(doc.get("scenes") or [], 1):  # the channel uses no disclaimer / corner tag: drop one if a model adds it
            if isinstance(sc_, dict) and any(o.get("kind") == "disclaimer" for o in sc_.get("overlays", []) if isinstance(o, dict)):
                sc_["overlays"] = [o for o in sc_["overlays"] if not (isinstance(o, dict) and o.get("kind") == "disclaimer")]
                fixes.append(f"beat {i}: disclaimer tag removed")
    return doc


def fix_publish(doc, fixes):
    doc = by_schema(doc, schema("publish"), fixes)
    tags = doc.get("hashtags")
    if isinstance(tags, list):
        t2 = []
        for t in tags:
            t = "#" + re.sub(r"[^\w]", "", str(t).lstrip("#"))
            if t != "#" and t.lower() not in [x.lower() for x in t2]:
                t2.append(t)
        if t2 and t2[0].lower() != "#animation":
            t2 = ["#animation"] + [x for x in t2 if x.lower() != "#animation"]
            fixes.append("hashtags: #animation moved first")
        doc["hashtags"] = t2
    return doc


def main(argv):
    kind, path = argv[1], pathlib.Path(argv[2])
    out = pathlib.Path(argv[argv.index("--out") + 1]) if "--out" in argv else path.with_suffix(".json")
    raw = path.read_text(encoding="utf-8")
    fixes = []
    try:
        doc = json.loads(raw)
    except json.JSONDecodeError:
        doc = extract_json(raw)
        fixes.append("reply: JSON extracted from the model's text")
    if kind == "script":
        doc = fix_script(doc, fixes)
    elif kind == "publish":
        doc = fix_publish(doc, fixes)
    else:
        doc = by_schema(doc, schema(kind), fixes)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    for f in fixes:
        print("FIX", f)
    print(f"autofix: {len(fixes)} fix(es) -> {out}")


if __name__ == "__main__":
    main(sys.argv)
