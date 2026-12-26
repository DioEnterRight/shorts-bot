#!/usr/bin/env python3
"""Split the model library into English (sz/ours/lib/en) and Hindi (sz/ours/lib/hi). Task 1g3 part A.

    python sz/ours/tools/lib_split.py plan     list, sort and trace every item -> sz/ours/lib/SPLIT_PLAN.json and .md
    python sz/ours/tools/lib_split.py apply    git mv the files, rewrite the references, write lib/en|hi/INDEX.json
    python sz/ours/tools/lib_split.py sync     after the split: put every module saved in sz/ours/models/INDEX.json into its own library's table
    (--root <dir> works on another checkout)

What moves: only files sz/ours owns (props -> lib/en/props, cast with its proofs -> lib/hi/cast; a Hindi prop -> lib/hi/props).
Everything else is listed by reference: SZ pack files and the kit's library (its renderer reads it where it lies).
sz/ours/models/ (INDEX.json, glb/, proof/) stays: pipeline/director.py builds those paths itself and is not to be edited here.
Sorting: a recorded Indian marker -> hi, otherwise en ("the rest"). A file nothing explains is "unsure" and stops `apply`;
sz/ours/lib/split_overrides.json ({id: {"lang": "en"|"hi", "reason": ...}}) settles it. `apply` re-plans from the live tree.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
KIT = ".claude/skills/animated-shorts-kit"
PACK = "sz/pack/plugin/skills/org-visual/engine"
KINDS = ("models", "props", "cast", "places", "terrain")
TERRAIN_KINDS = {"railway line", "test range"}
PLACE_KINDS = {"railway depot", "town", "laboratory", "war room"}
TERRAIN_SETS = ("alpine", "desert", "hill", "polder")
# Indian objects of the kit's thing kinds (the catalog gives them no region tag)
INDIAN_THINGS = set("almirah auto_rickshaw chai_glass charpai garland kadhai matka pooja_shelf rangoli sweets_counter tandoor tempo thela".split())
# Indian colour variants of things that are not Indian by themselves
INDIAN_VARIANTS = {f"blend/{v}" for v in ("bell__temple", "calendar__god", "cash__rupee", "clothesline__saree", "money_bag__rupee")}
# what counts towards parity: helper files and the parts of a bigger pack set do not, nor do old things that are only a checklist
PARTS = {"ours-helper", "pack-part"}
COUNTED = {"ready", "to rebuild"}
OWN_PLAN = ("sz/ours/lib/rebuild_decisions.json", "sz/ours/lib/SPLIT_PLAN", "sz/ours/lib/en/INDEX.json", "sz/ours/lib/hi/INDEX.json", "sz/ours/tools/lib_split.py", "tests/test_lib_split.py")
# never rewritten: other people's files, files under another writer, state, data, evidence and history
PROTECTED = re.compile(r"^(sz/pack/|data/|pipeline/director\.py|sz/ours/tools/sz_rules\.py|sz/ours/MISTAKES\.md|(STATE_NOW|LEDGER|HANDOFF|MEMORY|INSTRUCTIONS)\.md)|/proof/")
# files whose literal "sz/ours/props|cast" paths are rewritten
REWRITE = ("sz/ours/models/INDEX.json", "sz/ours/README.md", "sz/ours/MODEL_STANDARD.md", "sz/ours/CHARACTER_STANDARD.md", "sz/ours/models/MODELS.md",
           "sz/ours/tools/cast_lib.py", "sz/ours/tools/model_lib.py", "sz/ours/tools/cast_lint.mjs", "sz/ours/tools/add-ours.mjs", "tests/test_cast_in.py")
# tests that build their own made-up tree with these paths
OWN_TREE = ("tests/test_model_library.py",)
# paths built from pieces: (file, old, new); each old text must still be there, else `apply` refuses
COMPOSED = (
    ("sz/ours/tools/cast_lib.py", 'OURS / "cast"', 'OURS / "lib" / "hi" / "cast"'),
    ("sz/ours/tools/cast_lib.py", 'OURS / "props"', 'OURS / "lib" / "en" / "props"'),
    ("sz/ours/tools/cast_lint.mjs", "join(OURS, 'cast'", "join(OURS, 'lib', 'hi', 'cast'"),
    ("sz/ours/tools/add-ours.mjs", "for (const dir of ['lib', 'props', 'cast']) { const src = path.join(OURS, dir);",
     "for (const [dir, from] of [['lib', 'lib'], ['props', 'lib/en/props'], ['props', 'lib/hi/props'], ['cast', 'lib/hi/cast']]) { const src = path.join(OURS, from);"),
    (f"{KIT}/brains/free-en/SKILL.md", "models/INDEX.json", "lib/en/INDEX.json"),  # each skill reads only its own library
    (f"{KIT}/brains/free-hi/SKILL.md", "models/INDEX.json", "lib/hi/INDEX.json"),
)
CODE = (".py", ".mjs", ".js", ".ts", ".tsx", ".sh", ".yml", ".yaml")
OLD_PATH = re.compile(r"sz/ours/(props|cast)(?![\w-])")
BUILT_PATH = re.compile(r"""(OURS|ours)\b[^\n]{0,12}['"](props|cast)['"]""")


def read(root: Path, rel: str, default=None):
    p = root / rel
    return json.loads(p.read_text(encoding="utf-8")) if p.is_file() else default


def git(root: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True, text=True, encoding="utf-8").stdout


def tracked(root: Path) -> list[str]:
    return [f for f in git(root, "ls-files", "-z").split("\0") if f]


def item(kind: str, source: str, name: str, path: str, lang: str, why: str) -> dict:
    return {"id": f"{source}:{name}", "name": name, "kind": kind, "source": source, "path": path, "lang": lang, "why": why}


def rest(indian: str) -> tuple[str, str]:
    return ("hi", indian) if indian else ("en", "no Indian marker: the rest")


def saved(root: Path, e: dict) -> bool:
    """A pack module is ready as shipped; ours once `model_lib.py save` wrote its GLB (refused without the director's pass)."""
    return str(e.get("module", "")).startswith("sz/pack/") or bool(e.get("glb") and (root / str(e["glb"])).is_file())


def ours_items(root: Path, files: list[str]) -> list[dict]:
    """The model table and the files of sz/ours/props and sz/ours/cast."""
    out, lang_of = [], {}
    for e in (read(root, "sz/ours/models/INDEX.json") or {}).get("entries", []):
        t = e.get("tags") or {}
        region, what = str(t.get("region", "")), str(t.get("kind", ""))
        kind = "terrain" if what in TERRAIN_KINDS else "places" if what in PLACE_KINDS else "props" if e.get("held") else "models"
        lang, why = ("hi", f"region {region}") if region.lower() == "india" else ("en", f"region {region}: the rest") if region else ("unsure", "no region tag")
        mod = e.get("module", "")
        out.append({**item(kind, "pack" if mod.startswith("sz/pack/") else "ours", e["id"], mod, lang, why), "tags": t, "saved": saved(root, e),
                    **({"replaces": e["replaces"]} if e.get("replaces") else {})})
        lang_of[mod] = lang
    props = [f for f in files if f.startswith("sz/ours/props/")]
    spread = True
    while spread:  # a helper file goes where the file that imports it goes
        spread = False
        for f in [f for f in props if f in lang_of]:
            for dep in re.findall(r"""from\s*['"]\./([^'"]+\.js)['"]""", (root / f).read_text(encoding="utf-8")):
                d = f"sz/ours/props/{dep}"
                if d in props and d not in lang_of:
                    lang_of[d], spread = lang_of[f], True
    have = {i["path"] for i in out}
    for f in props:
        if f not in have:
            lang = lang_of.get(f, "unsure")
            out.append(item("props", "ours-helper", Path(f).stem, f, lang, "imported by a sorted module" if f in lang_of else "no INDEX entry and no importer"))
    for f in files:
        if f.startswith("sz/ours/cast/") and f.endswith(".js") and "/proof/" not in f:
            stem = Path(f).stem
            indian = "Indian cast (in_ / cast_in)" if stem.startswith(("in_", "cast_in")) else ""
            out.append(item("cast", "ours", stem, f, "hi" if indian else "unsure", indian or "cast file without an in_ name"))
    return out


def pack_items(root: Path, files: list[str], listed: set, names: set) -> list[dict]:
    """SZ pack sets and costumes the model table does not list (referenced only). A set file another set builds from is a part of it, not a place."""
    out, part = [], set()
    for f in files:
        if f.startswith(f"{PACK}/sets/") and f.endswith(".js") and not f.endswith("_demo.js"):
            text = (root / f).read_text(encoding="utf-8", errors="ignore")
            part |= set(re.findall(r"""(?:from\s*|import\(\s*)['"]\./([A-Za-z0-9_]+)\.js""", text)) - {Path(f).stem}
    for f in files:
        stem = Path(f).stem
        if not f.endswith(".js") or stem.endswith(("_demo", "_layout", "_kit")) or f in listed or stem in names:
            continue
        if f.startswith(f"{PACK}/sets/"):
            source, why = ("pack-part", "a part another pack set builds in") if stem in part else ("pack", "SZ pack (English library)")
            out.append(item("terrain" if stem.startswith(TERRAIN_SETS) else "places", source, stem, f, "en", why))
        elif f.startswith(f"{PACK}/cast/") and stem.startswith("costumes"):
            out.append(item("cast", "pack", stem, f, "en", "SZ pack (English library)"))
    return out


def kit_items(root: Path, files: list[str]) -> list[dict]:
    """The kit library: Blender catalog, KayKit models, made models, places and characters (referenced only)."""
    out, seen = [], set()
    for f in sorted(f for f in files if f.startswith(f"{KIT}/blender/catalog/") and f.endswith(".json") and not f.endswith("thing_models.json")):
        for m in read(root, f, []):
            fam = m.get("family", "")
            lang, why = rest("India catalog" if fam == "india" or m["name"].startswith("blend/in_") else
                             "tagged india" if "india" in m.get("tags", []) else f"Indian object: {m['thing']}" if m.get("thing") in INDIAN_THINGS else
                             "Indian variant" if m["name"] in INDIAN_VARIANTS else "")
            kind = "terrain" if fam == "nature" else "props" if fam in ("things", "street") else "models"
            seen.add(m["name"])
            out.append({**item(kind, "kit-blender", m["name"], f"{KIT}/code/public/models/{m.get('file', '')}", lang, why),
                        "thing": m.get("thing", ""), "variant": "variant" in m})
    models = f"{KIT}/code/public/models"
    for name, rel in (read(root, f"{models}/index.json") or {}).items():
        if not name.startswith("blend/") and name not in seen:
            kind = "models" if re.search(r"/(building|car_|ship|boat)", name) else "props"
            out.append(item(kind, "kit-kaykit", name, f"{models}/{rel}", *rest("")))
    made_by = {}
    log = root / "data" / "missing_models.jsonl"
    for line in log.read_text(encoding="utf-8").splitlines() if log.is_file() else []:
        row = json.loads(line)
        made_by.setdefault(str(row.get("then", "")).removeprefix("made/"), str(row.get("video", "")))
    for f in files:
        if f.startswith("data/made_models/"):
            stem = Path(f).stem
            out.append(item("props", "made", f"made/{stem}", f, *rest("made for a Hindi video" if "-hi-" in made_by.get(stem, "") else "")))
    env = f"{KIT}/library/environments"
    for file, source in (("places.json", "kit-place"), ("spots.json", "kit-spot")):
        for name, p in (read(root, f"{env}/{file}") or {}).items():
            if not name.startswith("_"):
                world = p.get("world", "") if isinstance(p, dict) else ""
                lang, why = ("unsure", "world both: used by both languages") if world == "both" else rest("world hi" if world == "hi" else "")
                out.append(item("places", source, name, f"{env}/{file}", lang, why))
    chars = f"{KIT}/library/characters/characters.json"
    for c in read(root, chars, []):
        lang = c.get("language")
        out.append(item("cast", "kit-character", c["id"], chars, lang if lang in ("en", "hi") else "unsure", f"language {lang}"))
    return out


def count_uses(root: Path, files: list[str], items: list[dict]) -> None:
    """A proxy for "used by scripts", by name (items sharing a name share the count): mentions in plans, videos, places and episode files (not in the catalogs themselves)."""
    where = re.compile(rf"^(data/.*\.jsonl?|prompts/.*\.json|{re.escape(KIT)}/(code/src/(videos|engine/kits/places)/|library/environments/(places|spots)\.json)"
                       r"|sz/ws/episodes/|sz/ours/(tests|sound/films)/)")
    text = "\n".join((root / f).read_text(encoding="utf-8", errors="ignore") for f in files
                     if where.match(f) and f.endswith((".json", ".jsonl", ".ts", ".tsx", ".js")))
    names = {i["name"]: 0 for i in items}
    # folder/name anywhere; a bare word (a place "bank", a set "town") only as a quoted value, else plain English counts
    for slash, quoted in re.findall(r"""\b([A-Za-z0-9_]+/[A-Za-z0-9_]+)|["']([A-Za-z0-9_]+)["']""", text):
        if (slash or quoted) in names:
            names[slash or quoted] += 1
    things = {}
    for k in re.findall(r"""(?:thing["']?\s*[:=]\s*["']|\bthing/)([a-z0-9_]+)""", text):
        things[k] = things.get(k, 0) + 1
    for i in items:
        own = i["source"] in ("kit-place", "kit-spot")  # its own definition is one mention
        i["uses"] = max(names[i["name"]] - own, 0) + (things.get(i.get("thing", ""), 0) if i["source"] == "kit-blender" else 0)


def decide(items: list[dict], decisions: dict) -> None:
    """Rebuild or drop for every non-Indian old model, prop, place and terrain of the owner's kit. `decisions` ({name: reason}, from
    rebuild_decisions.json) drops what the SZ pack already has. Status: ready | to rebuild | dropped | checklist (old Indian: 1g4 builds new, ports nothing)."""
    for i in items:
        old = i["kind"] != "cast" and (i["source"].startswith("kit-") or i["source"] == "made")
        i["status"] = "checklist" if old and i["lang"] == "hi" else "ready" if i.pop("saved", True) else "to rebuild"
    base = {}  # the colour variant of each thing that is rebuilt: the most used, else the first
    for i in items:
        if i.get("variant") and (i["thing"] not in base or i["uses"] > base[i["thing"]]["uses"]):
            base[i["thing"]] = i
    for i in items:
        if i["lang"] != "en" or i["kind"] == "cast" or not (i["source"].startswith("kit-") or i["source"] == "made"):
            continue
        if i.get("variant") and base[i["thing"]] is not i:
            i["action"], i["reason"] = "drop", f"colour variant of {base[i['thing']]['name']}: one rebuild takes the colour as a setting"
        elif i["name"] in decisions:
            i["action"], i["reason"] = "drop", decisions[i["name"]]
        elif i["uses"]:
            i["action"], i["reason"] = "rebuild", f"scripts name it {i['uses']}x; to MODEL_STANDARD, never used as-is"
        else:
            i["action"], i["reason"] = "drop", "no recorded use (proxy count); build it new if a script needs it"
        i["status"] = "to rebuild" if i["action"] == "rebuild" else "dropped"


def references(root: Path, files: list[str], moves: list[dict]) -> list[dict]:
    """Every line that names a moved path, and what `apply` does with it."""
    moved = {m["from"] for m in moves}
    stems = {Path(m["from"]).name for m in moves if m["from"].endswith(".js")}
    out = []
    for f in files:
        if f.startswith(OWN_PLAN) or not f.endswith((*CODE, ".json", ".jsonl", ".md", ".txt")):
            continue
        for n, line in enumerate((root / f).read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            literal, built = OLD_PATH.search(line), f.endswith(CODE) and BUILT_PATH.search(line)
            composed = any(c[0] == f and c[1] in line for c in COMPOSED)
            imported = f.endswith(CODE) and any(s in line for s in stems) and re.search(r"\b(import|from)\b", line)
            if not (literal or built or composed or imported):
                continue
            comment = line.lstrip().startswith(("//", "#", "*", '"""'))
            if PROTECTED.search(f):
                how = "protected: left as it is"
            elif f in OWN_TREE and "ROOT" not in line:
                how = "kept: the test's own made-up tree"
            elif composed or (literal and f in REWRITE):
                how = "rewrite"
            elif f in moved or f.startswith("sz/ours/tests/") or comment:
                how = "kept: comment, or a hash-bound file whose imports are episode-relative"
            elif not (literal or built):
                how = "kept: relative or episode-relative import"
            elif f.endswith(CODE):
                how = "MANUAL: no rewrite rule"
            else:
                how = "kept: text/history"
            out.append({"file": f, "line": n, "text": line.strip()[:120], "how": how})
    return out


def build_plan(root: Path = ROOT) -> dict:
    files = tracked(root)
    items = ours_items(root, files)
    items += pack_items(root, files, {i["path"] for i in items}, {i["name"] for i in items}) + kit_items(root, files)
    over = read(root, "sz/ours/lib/split_overrides.json") or {}
    for i in items:
        if i["id"] in over:
            i["lang"], i["why"] = over[i["id"]]["lang"], "override: " + over[i["id"]]["reason"]
    count_uses(root, files, items)
    decide(items, read(root, "sz/ours/lib/rebuild_decisions.json") or {})
    lang_of = {i["path"]: i["lang"] for i in items if i["source"].startswith("ours")}
    moves = []
    for f in files:
        if f.startswith("sz/ours/cast/"):
            moves.append({"from": f, "to": f.replace("sz/ours/cast/", "sz/ours/lib/hi/cast/", 1)})
        elif f.startswith("sz/ours/props/") and lang_of.get(f) in ("en", "hi"):
            moves.append({"from": f, "to": f.replace("sz/ours/props/", f"sz/ours/lib/{lang_of[f]}/props/", 1)})
    refs = references(root, files, moves)
    blocked = [f"unsure: {i['id']} ({i['why']})" for i in items if i["lang"] == "unsure"]
    blocked += [f"manual reference: {r['file']}:{r['line']}" for r in refs if r["how"].startswith("MANUAL")]
    if moves:
        blocked += [f"rewrite rule no longer fits: {f} has no `{old[:60]}`" for f, old, _ in COMPOSED
                    if f in files and old not in (root / f).read_text(encoding="utf-8")]
    return {"head": git(root, "rev-parse", "HEAD").strip(), "parity": parity(items), "blocked": blocked, "moves": moves, "references": refs, "items": items}


def parity(items: list[dict]) -> dict:
    """Per kind: the English count to match (ready + to rebuild), how much of it is ready, the Hindi count (ready only) and the gap."""
    rows = {}
    for k in KINDS:
        n = {lang: [i["status"] for i in items if i["kind"] == k and i["lang"] == lang and i["source"] not in PARTS and i["status"] in COUNTED] for lang in ("en", "hi")}
        rows[k] = {"en": len(n["en"]), "en_ready": n["en"].count("ready"), "hi": n["hi"].count("ready")}
        rows[k]["gap"] = rows[k]["en"] - rows[k]["hi"]
    return rows


def current_parity(root: Path = ROOT) -> dict:
    """The gap now: from the two libraries' own tables once the split is done, else from the plan of the live tree."""
    tables = [read(root, f"sz/ours/lib/{lang}/INDEX.json") for lang in ("en", "hi")]
    if not all(tables):
        return build_plan(root)["parity"]
    return parity([{**e, "lang": lang} for lang, t in zip(("en", "hi"), tables) for e in t["entries"]])


def markdown(plan: dict) -> str:
    out = ["# Library split plan (written by `python sz/ours/tools/lib_split.py plan`; do not edit)", "",
           f"Planned at {plan['head'][:8]}; `apply` plans again from the live tree. Helpers in sz/ours/lib/*.js are code, not items, and stay.",
           "sz/ours/models/ (INDEX.json, glb, proof) stays where director.py reads it. Kit and SZ pack files are listed by reference, never moved.", "",
           "| kind | en (to match) | en ready | hi ready | gap |", "|---|---|---|---|---|",]
    out += [f"| {k} | {r['en']} | {r['en_ready']} | {r['hi']} | {r['gap']} |" for k, r in plan["parity"].items()]
    out += ["", f"## Blocks `apply`: {len(plan['blocked'])}", *[f"- {b}" for b in plan["blocked"]], "", f"## Moves ({len(plan['moves'])} files)"]
    out += [f"- `{m['from']}` -> `{m['to']}`" for m in plan["moves"] if "/proof/" not in m["from"]]
    out += [f"- plus {sum('/proof/' in m['from'] for m in plan['moves'])} cast proof files, same rule", "", "## References", "", "| file | lines | what apply does |",
            "|---|---|---|"]
    seen = {}
    for r in plan["references"]:
        seen.setdefault((r["file"], r["how"]), []).append(str(r["line"]))
    proofs = sum(1 for f, _ in seen if "/proof/" in f)
    out += [f"| {f} | {', '.join(n[:8])}{' …' if len(n) > 8 else ''} | {how} |" for (f, how), n in sorted(seen.items()) if "/proof/" not in f]
    out += [f"| {proofs} proof files | | protected: evidence, left as it is |"] if proofs else []
    old = sorted((i for i in plan["items"] if "action" in i), key=lambda i: (-i["uses"], i["id"]))
    builds = [i for i in old if i["action"] == "rebuild"]
    out += ["", f"## Old non-Indian models, props, places, terrain: {len(builds)} rebuild, {len(old) - len(builds)} drop",
            "\"Uses\" counts name mentions in plans, videos, places and episode files (a proxy: posted videos keep no plan).", "",
            "### Rebuild, most used first", "", "| item | kind | source | uses |", "|---|---|---|---|"]
    out += [f"| {i['name']} | {i['kind']} | {i['source']} | {i['uses']} |" for i in builds]
    drops = {}
    for i in (i for i in old if i["action"] == "drop"):
        why = "colour variant of another thing, which takes the colour as a setting" if i["reason"].startswith("colour") else i["reason"]
        drops.setdefault((why, i["source"], i["kind"]), []).append(i["name"])
    out += ["", "### Drop, by reason"]
    for (why, source, kind), names in sorted(drops.items()):
        out += ["", f"**{source} {kind} ({len(names)}): {why}**", "", ", ".join(names)]
    return "\n".join(out) + "\n"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


def plan_cmd(root: Path) -> int:
    plan = build_plan(root)
    write(root / "sz/ours/lib/SPLIT_PLAN.json", json.dumps(plan, indent=1, ensure_ascii=False) + "\n")
    write(root / "sz/ours/lib/SPLIT_PLAN.md", markdown(plan))
    print(json.dumps(plan["parity"]))
    print(f"{len(plan['items'])} items, {len(plan['moves'])} files to move, {len(plan['blocked'])} blocking")
    return 0


def apply_cmd(root: Path) -> int:
    if git(root, "status", "--porcelain").strip():
        print("REFUSED: the tree is dirty; commit first")
        return 2
    plan = build_plan(root)
    if plan["blocked"]:
        print("REFUSED:", *plan["blocked"][:30], sep="\n  ")
        return 2
    if not plan["moves"]:
        print("REFUSED: nothing to move (already split?)")
        return 2
    for m in plan["moves"]:
        (root / m["to"]).parent.mkdir(parents=True, exist_ok=True)
        git(root, "mv", m["from"], m["to"])
    moved = {m["from"]: m["to"] for m in plan["moves"]}
    for rel in sorted({r["file"] for r in plan["references"] if r["how"] == "rewrite"} | {c[0] for c in COMPOSED if (root / c[0]).is_file()}):
        p = root / moved.get(rel, rel)
        text = p.read_bytes().decode("utf-8")  # bytes: line endings stay as they are
        for f, old, new in COMPOSED:
            if f == rel:
                text = text.replace(old, new)
        if rel in REWRITE:
            for old, new in moved.items():
                text = re.sub(rf"{re.escape(old)}(?![\w-])", new, text)
            text = re.sub(r"sz/ours/cast(?![\w-])", "sz/ours/lib/hi/cast", text)
            text = re.sub(r"sz/ours/props(?![\w-])", "sz/ours/lib/en/props", text)
        p.write_bytes(text.encode("utf-8"))
    for lang in ("en", "hi"):
        entries = [{k: v for k, v in {**i, "path": moved.get(i["path"], i["path"])}.items() if k not in ("lang", "why", "variant")}
                   for i in plan["items"] if i["lang"] == lang and i["status"] != "dropped"]
        about = (f"The {'Hindi' if lang == 'hi' else 'English'} library. Only this language's skill reads it. Use only status ready; to rebuild = old, not usable "
                 "as it is; checklist = old, only a list of what to build new. Dropped things and their reasons: SPLIT_PLAN.md.")
        write(root / f"sz/ours/lib/{lang}/INDEX.json", json.dumps({"about": about, "entries": entries}, indent=1, ensure_ascii=False) + "\n")
        git(root, "add", f"sz/ours/lib/{lang}/INDEX.json")
    git(root, "add", "-u")
    left = [m["from"] for m in plan["moves"] if (root / m["from"]).exists()]
    for rel in REWRITE:
        p = root / rel
        text = p.read_text(encoding="utf-8") if p.is_file() else ""
        if OLD_PATH.search(text) or (rel.endswith(CODE) and re.search(r"""OURS / ["'](props|cast)["']""", text)):
            left.append(f"old path still in {rel}")
    if left:
        print("FAILED after the move:", *left, sep="\n  ")
        return 1
    print(f"split done: {len(plan['moves'])} files moved; review `git diff --cached`, run the tests, commit")
    return 0


def sync_cmd(root: Path) -> int:
    """New and changed modules of ours go into the table of the library they lie in; the old thing a rebuilt one replaces leaves it."""
    tables = {lang: read(root, f"sz/ours/lib/{lang}/INDEX.json") for lang in ("en", "hi")}
    if not all(tables.values()):
        print("REFUSED: not split yet")
        return 2
    now = [i for i in ours_items(root, tracked(root)) if i["source"] == "ours"]
    for lang, t in tables.items():
        home = f"sz/ours/lib/{lang}/"
        mine = [i for i in now if i["path"].startswith(home)]
        wrong = [i["name"] for i in mine if i["lang"] != lang]
        if wrong:
            print(f"REFUSED: in lib/{lang} but tagged for the other library: {', '.join(wrong)}")
            return 2
        rows = {i["id"]: {**{k: v for k, v in i.items() if k not in ("lang", "why", "saved")}, "status": "ready" if i.get("saved", True) else "to rebuild"} for i in mine}
        gone = {n for i in mine if i.get("saved") for n in i.get("replaces", [])}
        t["entries"] = [rows.pop(e["id"], e) for e in t["entries"] if e["name"] not in gone or e["id"] in rows] + list(rows.values())
        write(root / f"sz/ours/lib/{lang}/INDEX.json", json.dumps(t, indent=1, ensure_ascii=False) + "\n")
    print(json.dumps(current_parity(root)))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=("plan", "apply", "sync"))
    ap.add_argument("--root", type=Path, default=ROOT)
    a = ap.parse_args(argv)
    return {"plan": plan_cmd, "apply": apply_cmd, "sync": sync_cmd}[a.cmd](a.root.resolve())


if __name__ == "__main__":
    sys.exit(main())
