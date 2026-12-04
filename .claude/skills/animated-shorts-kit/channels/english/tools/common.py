"""Shared helpers for the English skill tools: paths, profile access, a small JSON-schema subset, text helpers.
Standard library only."""

import json
import re
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
PROFILES = json.loads((SKILL / "profiles" / "profiles.json").read_text(encoding="utf-8"))
DEV = re.compile(r"[ऀ-ॿ]")
LATIN = re.compile(r"[A-Za-z]")
PUNCT = " \t\n,.!?।;:\"'“”‘’()…—–-"
FPS = PROFILES["frame"]["fps"]


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def schema(name):
    return load(SKILL / "schemas" / f"{name}.schema.json")


def ref(rid):
    """Reference profile merged with its family rules -> one dict."""
    r = PROFILES["references"][rid]
    return {**PROFILES["families"][r["family"]], **r, "id": rid}


def tokens(text):
    return [t.strip(PUNCT) for t in (text or "").split() if t.strip(PUNCT)]


def rupees(text):
    """Every ₹ amount in a text as an int (Indian or western grouping; '₹2 lakh' -> 200000)."""
    out = []
    for m in re.finditer(r"₹\s?(\d[\d,]*)(\s*(लाख|lakh))?", text or ""):
        v = int(m.group(1).replace(",", ""))
        out.append(v * 100000 if m.group(3) else v)
    return out


def numbers(text):
    """Integers >= 10 written with digits (commas removed)."""
    return {int(x.replace(",", "")) for x in re.findall(r"\d[\d,]*", text or "") if len(x.replace(",", "")) > 1}


def f2s(f):
    return round(f / FPS, 3)


def s2f(s):
    return int(round(s * FPS))


class Report:
    def __init__(self):
        self.errors, self.warnings = [], []

    def e(self, code, msg, beat=None):
        self.errors.append(f"E {code}{'' if beat is None else f' beat {beat}'}: {msg}")

    def w(self, code, msg, beat=None):
        self.warnings.append(f"W {code}{'' if beat is None else f' beat {beat}'}: {msg}")

    def codes(self):
        return {x.split()[1].rstrip(":") for x in self.errors}


TYPES = {"object": dict, "array": list, "string": str, "boolean": bool, "null": type(None)}


def _is(v, t):
    if t == "integer":
        return isinstance(v, int) and not isinstance(v, bool)
    if t == "number":
        return isinstance(v, (int, float)) and not isinstance(v, bool)
    return isinstance(v, TYPES[t])


def check_schema(v, s, rep, where="$"):
    """Subset of JSON Schema: type, enum, required, properties, items, min/maxItems, min/maxLength, pattern,
    minimum/maximum, $ref (file in schemas/)."""
    if "$ref" in s:
        s = schema(s["$ref"].replace(".schema.json", ""))
    t = s.get("type")
    if t and not any(_is(v, x) for x in (t if isinstance(t, list) else [t])):
        rep.e("schema", f"{where} should be {t}, got {type(v).__name__}")
        return
    if "enum" in s and v not in s["enum"]:
        rep.e("schema", f"{where} = {v!r} not in {s['enum']}")
    if isinstance(v, str):
        if len(v) < s.get("minLength", 0):
            rep.e("schema", f"{where} shorter than {s['minLength']} chars")
        if len(v) > s.get("maxLength", 10**9):
            rep.e("schema", f"{where} longer than {s['maxLength']} chars ({len(v)})")
        if "pattern" in s and not re.search(s["pattern"], v):
            rep.e("schema", f"{where} = {v!r} does not match {s['pattern']}")
    if _is(v, "number") and (v < s.get("minimum", -(10**18)) or v > s.get("maximum", 10**18)):
        rep.e("schema", f"{where} = {v} outside {s.get('minimum')}..{s.get('maximum')}")
    if isinstance(v, list):
        if len(v) < s.get("minItems", 0) or len(v) > s.get("maxItems", 10**9):
            rep.e("schema", f"{where} has {len(v)} items, allowed {s.get('minItems', 0)}..{s.get('maxItems', 'any')}")
        if "items" in s:
            for i, x in enumerate(v):
                check_schema(x, s["items"], rep, f"{where}[{i}]")
    if isinstance(v, dict):
        for k in s.get("required", []):
            if k not in v:
                rep.e("schema", f"{where} missing required field '{k}'")
        for k, sub in s.get("properties", {}).items():
            if k in v:
                check_schema(v[k], sub, rep, f"{where}.{k}")
